#!/usr/bin/env bash
set -euo pipefail

repo=kmeng/3d-magic-house
registry=https://registry.npmjs.org
pending=refs/magic-house/pending-release
die() { echo "$*" >&2; exit 1; }

cd "$(git rev-parse --show-toplevel)"
root=$PWD
[[ $(git branch --show-current) == main ]] || die "请在 main 分支运行。"
[[ -z $(git status --porcelain) ]] || die "请先提交或收起工作区改动。"
origin=$(git remote get-url --push origin)
case "${origin%.git}" in
  "https://github.com/$repo"|"git@github.com:$repo"|"ssh://git@github.com/$repo") ;;
  *) die "origin 推送地址与 $repo 不匹配。" ;;
esac
gh auth status --hostname github.com
npm whoami --registry="$registry"
git fetch --tags origin main
git merge --ff-only FETCH_HEAD
head=$(git rev-parse HEAD)
base=$(git rev-parse --verify --quiet "$pending" || true)
base=${base:-$head}
version=$(git show "$base:package.json" | node -e '
  const p = JSON.parse(require("fs").readFileSync(0, "utf8"))
  if (!/^\d+\.\d+\.\d+$/.test(p.version)) throw Error("Expected a stable package version")
  const [major, minor, patch] = p.version.split(".")
  console.log([major, minor, Number(patch) + 1].join("."))
')
tag=v$version
echo "发布目标 $tag"

tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
# Prepare in isolation so a failed install, version bump or test leaves main clean.
git clone --quiet --no-local "$root" "$tmp/source"
cd "$tmp/source"
if git show-ref --verify --quiet "refs/tags/$tag"; then
  release=$(git rev-parse "$tag^{commit}")
  [[ $(git rev-parse "$release^") == "$base" && ($head == "$base" || $head == "$release") ]] ||
    die "$tag 与待发布提交不匹配。"
  git checkout --quiet --detach "$release"
else
  [[ $head == "$base" ]] || die "待发布期间 main 已改变，请先核对发布状态。"
  git checkout --quiet --detach "$base"
  old=$(node -p "require('./package.json').version")
  npm version patch --no-git-tag-version
  git log --no-merges --format='- %s' "v$old..$base" > "$tmp/notes"
  [[ -s "$tmp/notes" ]] || echo '- Maintenance release.' > "$tmp/notes"
  node --input-type=module - "$version" "$tmp/notes" <<'JS'
import fs from 'node:fs'
const [version, file] = process.argv.slice(2)
const log = fs.readFileSync('CHANGELOG.md', 'utf8')
const first = log.indexOf('\n')
fs.writeFileSync('CHANGELOG.md', log.slice(0, first + 1) + '\n## ' + version + '\n\n' +
  fs.readFileSync(file, 'utf8').trimEnd() + '\n' + log.slice(first + 1))
JS
  git add package.json package-lock.json CHANGELOG.md
  git commit -m "Release $version"
  git tag "$tag"
  release=$(git rev-parse HEAD)
fi
[[ $(node -p "require('./package.json').version") == "$version" ]] || die "版本与标签不一致。"
pkg=$(node -p "require('./package.json').name")
npm ci
npm test
archive=$(npm pack --silent --pack-destination "$tmp")
integrity=$(node -e 'const fs=require("fs"), c=require("crypto"); console.log("sha512-"+c.createHash("sha512").update(fs.readFileSync(process.argv[1])).digest("base64"))' "$tmp/$archive")

# Record the source commit before the first external write. Keep it across failures.
if ! git -C "$root" show-ref --verify --quiet "$pending"; then
  git -C "$root" update-ref "$pending" "$base" ""
fi
[[ $(git -C "$root" rev-parse "$pending") == "$base" ]] || die "另一项发布正在进行。"
git push --atomic "$origin" "$release:refs/heads/main" "refs/tags/$tag"
git -C "$root" fetch --tags origin main
git -C "$root" merge --ff-only FETCH_HEAD

view() { npm view "$@" --registry="$registry" --prefer-online; }
versions=$(view "$pkg" versions --json)
if ! node -e 'process.exit(JSON.parse(process.argv[1]).includes(process.argv[2]) ? 0 : 1)' "$versions" "$version"; then
  npm publish "$tmp/$archive" --access public --tag latest --registry="$registry"
fi

# npm may acknowledge publication before public metadata becomes visible.
verified=false
for ((i=0; i<36; i++)); do
  latest=$(view "$pkg" dist-tags.latest || true)
  if [[ $latest == "$version" ]]; then
    remote_integrity=$(view "$pkg@$version" dist.integrity)
    [[ $remote_integrity == "$integrity" ]] || die "npm 包校验值与已测试的发布包不一致。"
    verified=true
    break
  fi
  sleep 5
done
[[ $verified == true ]] || die "npm latest 尚未指向 $version；请重跑同一命令复核。"

if gh release view "$tag" --repo "$repo" >/dev/null 2>&1; then
  gh release edit "$tag" --repo "$repo" --latest
else
  awk -v heading="## $version" '$0 == heading {show=1; next} /^## / && show {exit} show' CHANGELOG.md > "$tmp/notes"
  gh release create "$tag" --repo "$repo" --verify-tag --latest --title "$pkg $version" --notes-file "$tmp/notes"
fi
[[ $(gh api "repos/$repo/releases/latest" --jq .tag_name) == "$tag" ]] || die "GitHub Latest 与 $tag 不一致。"
[[ $(view "$pkg" dist-tags.latest) == "$version" ]] || die "npm latest 已改变。"
git -C "$root" update-ref -d "$pending" "$base"
echo "发布完成：npm $pkg@$version (latest)，GitHub $tag (Latest)。"

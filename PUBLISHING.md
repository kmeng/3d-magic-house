# 发布到 GitHub

这个目录已经是"仓库就绪"的状态：README（英文 + 中文）、LICENSE、.gitignore、package.json 元数据都在，运行时数据（`data/state.json`、`data/printer.json`）已被忽略。

## 1. 先看一眼要提交什么

```sh
cd /path/to/3d-magic-house
git status --short          # 只应该有源码和文档，不应该出现 data/state.json、data/printer.json
```

如果 `data/printer.json` 出现在列表里，说明 `.gitignore` 没生效——**别提交**，那里面有访问码。

## 2. 初始化并提交

```sh
git init
git add .
git commit -m "feat: 3D magic house — five-step print workshop for kids"
```

## 3. 建远程仓库并推送

有 `gh`（GitHub CLI）：

```sh
gh repo create 3d-magic-house --public --source=. --remote=origin --push
```

没有 `gh`：先去 GitHub 网页建一个空仓库（不要勾 README / .gitignore），然后：

```sh
git remote add origin git@github.com:<你的账号>/3d-magic-house.git
git branch -M main
git push -u origin main
```

## 4. 推上去之后建议补两处

- `package.json` 加 `"repository": "github:<你的账号>/3d-magic-house"`（如果打算发 npm 也一并加 `"homepage"`）。
- LICENSE 里的版权人现在是 `挖宝的瓦力`，想换成真名就改那一行。

## 5. 可选：截图

README 里目前没有截图。你可以在面板上截图（「3D 视图」和「打印机」两块最值得拍），放进 `docs/` 后在 README 里加：

```markdown
![The 3D view](docs/panel.png)
```

## 6. 一键发布补丁版本

在源码仓库的 `main` 分支提交改动，确认 `origin` 指向本项目，使用有发布权限的 GitHub CLI 和 npm 账号登录，然后运行：

```sh
npm run release
```

脚本在临时检出目录中递增最后一位版本号，更新锁文件与变更记录，运行 `npm ci` 和完整测试。通过后原子推送 main 和版本标签，发布已打包的 npm 文件，核对线上包完整性，创建 GitHub Release 并设为 Latest。最后重新读取 GitHub 与 npm 的 latest。

若推送或发布中断，在同一个源码仓库再次运行同一命令。脚本利用本地 Git 引用 `refs/magic-house/pending-release` 记住本次发布的起点，在双端核验成功后清除。成功后再次执行会开始下一个补丁版本。

## 注意

- 这个目录现在在另一个 vault 里面。**如果之后把它搬走**，已经装好的插件会失效（它是指向绝对路径的软链）。搬完在应用里删掉旧插件、重新 Add plugin 指向新路径即可。
- 不要提交 `data/state.json`：那是孩子自己的清单。插件缺这个文件时会从空清单开始，这正是新用户想要的状态。

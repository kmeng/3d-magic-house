# 3D magic house · 3D魔法屋

[![npm](https://img.shields.io/npm/v/dsh-3d-magic-house)](https://www.npmjs.com/package/dsh-3d-magic-house)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A five-step 3D-printing workshop for a child, as a [DeepSeek Harness](https://github.com/deepseek-ai/dsh) plugin. It lives in the left sidebar and walks a kid from *"what should I make"* to *"look, it's done, I got a star"* on a **Bambu Lab P2S**.

> ⚠️ The panel is a workshop, not a slicer. It never slices, never starts a print, and never talks to Bambu's cloud.

[中文说明 →](README.zh.md)

## The five steps

| | Step | What actually happens |
| --- | --- | --- |
| 1 | **Ideas** | Spin a wheel of *subject × job × limit* (dinosaur / it must glow / smaller than a hand), or pick one of ten curated kid-sized projects. Every card carries difficulty, rough time, rough grams, and three steps. |
| 2 | **Sizing** | A hand-written 3D view of the 256 mm build volume. Drag to rotate, scroll to zoom, choose box / cylinder / sphere / cone / ring, set length × width × height. Volume, a solid-PLA weight guess, and an oversized warning update live. The size is saved onto the project. |
| 3 | **Queue** | The project board: idea → design → printing → done, one click per stage. Done earns a star. Plus a six-item pre-print checklist and four safety rules. |
| 4 | **Print** | LAN address + serial + access code, then live progress, remaining minutes, layer count, nozzle / bed / chamber temperatures and the current job name. **Read-only.** |
| 5 | **Stars** | The finished-print list with dates and the star total. |

Anything in step 1 or 2 can be handed to a conversation with one click: the prompt is built from the card or from the exact 3D dimensions, so the model starts from "256 × 256 × 256 mm, 0.4 mm nozzle, PLA" instead of guessing.

## Install

The plugin is a plain directory — no build step, no dependencies.

**From the app:** Plugins → **Add plugin** → pick this directory. The entry appears in the left sidebar as **Magic house / 3D魔法屋**.

**From npm:** the same package is published as [`dsh-3d-magic-house`](https://www.npmjs.com/package/dsh-3d-magic-house) — add that package name the same way.

Nothing else is required: the bundle declares no dependencies and has no build step. A saved printer configuration reconnects on the next start.

## Connect the printer (LAN only)

On the printer screen: **Settings → Network → LAN Only mode**. Note the **IP** and **serial number** on that page, tap **Access Code** and copy the code. Enter all three in step 4.

- Transport: MQTT over TLS on port 8883, user `bblp`, topic `device/<serial>/report`.
- The only thing ever published is one `pushall` status request. There is no code path that starts, pauses, cancels or rewrites a print.
- Firmware newer than early 2025 may reject unsigned commands; status pushes usually still arrive. If nothing arrives, enable **Developer mode** too.
- The access code is stored in plain text in `data/printer.json` with `0600` permissions. It is never returned by a route and never printed by a tool. Delete the file to forget it.

## Privacy

- The panel talks only to the printer on your own network, and to the plugin's own host routes.
- No Bambu account, no cloud, no third-party request, no telemetry.
- The 3D view renders with a few hundred lines of JavaScript on a 2D canvas: no three.js, no CDN, no network.

## Data

| File | Contents |
| --- | --- |
| `data/ideas.json` | Shipped idea cards and the spin word lists (edit freely). |
| `data/state.json` | The board: projects, stages, stars, checklist, the project in progress. Created at runtime, git-ignored. |
| `data/printer.json` | LAN address, serial, access code (`0600`). Created at runtime, git-ignored. |

Both are plain JSON. Back them up or edit them by hand.

## The agent side

The host half registers the `magic_house` tool:

`read` · `ideas` · `printer` · `add` · `status` · `remove`

So a child can ask "打到哪了" (how far along is it) or say "帮我把今天的乌龟存钱罐记下来" (remember today's turtle bank), and the panel reflects the same board. The printer address and access code are only ever entered in the panel — they are deliberately not parameters of the tool.

## Layout

```
index.js              host: same-origin routes + the magic_house tool + JSON storage
lib/mqtt-lite.js      dependency-free MQTT 3.1.1 client (TLS, subscribe, keepalive, reconnect)
lib/printer-link.js   printer config, connection lifecycle, report merging
client.js             sidebar entry + panel + the 3D renderer (plain JS, only `react`)
data/ideas.json       idea cards and spin words
locale/{en,zh}.json   Plugin Manager title and description
icon.svg              plugin icon
test/                 the checks below: `npm test`
```

## Tests

```sh
npm test
```

Four suites, no dependencies: an MQTT client driven against a local TLS "printer" it starts itself (handshake, subscribe, chunked reports, a rejected access code, an unreachable socket), the printer link (config validation, delta merging, payload splitting, credentials at `0600`, reload), and the panel rendered under a small React shim in both a healthy and a route-down world. The 3D scene is asserted through a recording canvas: it must paint faces, recompute volume, and flag an oversized design.

The suite simulates the printer so it runs anywhere. Separately, the transport and the link have been run against a real P2S in LAN-only mode and read live progress, layer counts, nozzle/bed temperatures and the job name — so the protocol fields below are not guesses.

## Notes for contributors

- One `connection.fetch.register` per path. A second registration for the same path throws, and that throw also disposes the effect that owns the first — the panel then gets a plain-text `not found` and shows a JSON error.
- Use `requestBody: 'buffered'`. A streamed GET body is not a valid `Request`.
- `socket.setTimeout` is an inactivity timeout, not a handshake deadline: use a one-shot timer cleared on CONNACK, or an idle-but-healthy connection dies between reports.
- Printer reports can arrive as several JSON documents back to back (sometimes NUL-separated, because one MQTT message caps at 16 KB). Split by brace balance, ignoring braces inside strings.

## License

MIT. See [LICENSE](LICENSE).

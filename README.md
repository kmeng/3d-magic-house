# 3D dream foundry · 3D造梦工场

[![npm](https://img.shields.io/npm/v/dsh-3d-magic-house)](https://www.npmjs.com/package/dsh-3d-magic-house)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A five-step 3D-printing workshop for a child, as a [DeepSeek Harness](https://github.com/deepseek-ai/dsh) plugin. It lives in the left sidebar and walks a kid from *"what should I make"* to *"look, it's done, I got a star"* on a **Bambu Lab P2S**.

![Overview](docs/overview.png)

> ⚠️ The panel is a workshop, not a slicer. It never slices, never starts a print, and never talks to Bambu's cloud.

[中文说明 →](README.zh.md)

## Jumpy, the pet

The overview page is home to **Jumpy** (跳跳). It has arms, legs, eyebrows and five faces: dancing while a job runs, asleep when the printer idles, dozing when paused, dizzy with `!` over its head when the printer reports an error, and cheering with confetti when a print finishes. Every fresh report throws it an extra kick, it blinks, its eyes follow your pointer and it leaps with sparkles when you poke it. A **Bigger / Smaller** button enlarges it to 1.75×.

Its dance is driven by the printer's own **speed mode** (`spd_mag`: silent 50, standard 100, sport 124–166), falling back to how fast progress is moving. Faster prints beat faster and jump higher; the choreography picks from six moves — bounce, sway, wiggle, jump, spin, tiptoe — biased by speed, and each move brings its own face (`^^` eyes, a grin, a tongue out, star eyes, an open mouth) plus drifting music notes. So it keeps changing instead of looping.

Under the pet, a **rhythm strip** makes the link visible: the beat pips march on every beat that moves the body, a bar fills with the printer's speed mode, and the live rate reads `N Hz`.

There is no accelerometer involved — macOS exposes none to a browser page — so the shake is derived from the printer's own telemetry (state, progress, layer changes) rather than the desk's actual vibration. Motion respects `prefers-reduced-motion`.

## AI modelling, colours, materials, STL

Pressing **让 AI 帮我建模** on an idea card (or the idea wheel) no longer leaves the panel. It creates the project, opens **Design** and asks the host to model the idea:

- The host asks the configured model for a **parametric spec** (1–4 primitives, positions, colours, material) with a strict JSON contract, validates and clamps it into the build volume, and falls back to a local composer when no model route is available or the answer is unusable. The result carries a badge saying which path ran.
- The call uses the model's **least reasoning effort**: a chat-tuned high effort spends the whole output budget thinking and returns no text at all, which would silently degrade every model into the local composer. A `max-tokens` answer with no visible text is retried once with a much larger cap.
![The AI result](docs/ai.png)

The parts assemble in front of you: each part grows in while a scan plane climbs the build chamber.
- Pick a part, then pick its **colour** from the palette; pick the **material** (PLA / PETG / TPU / ABS).
- **Download STL** writes a real binary STL of exactly those parts — drag it into Bambu Studio, choose the filament, slice and print. The model, its colours and material are stored on the project.

## Five pages, one job each

The panel is split the way slicers and printer hosts split their work — Bambu Studio puts setup, preview and monitoring on separate tabs, OctoPrint gives state, files and temperature their own pages. Here each tab is one step of the flow, the tab still needing work is marked, and the last page is remembered.

| Page | What actually happens |
| --- | --- |
| **Overview** | Dashboard: the project in progress, a live progress ring with nozzle/bed readouts, the next step to take, and the finished prints with the star total. |
| **Ideas** | Spin a wheel of *subject × job × limit* (dinosaur / it must glow / smaller than a hand), or pick one of ten curated kid-sized projects, filterable by difficulty. Every card carries rough time, rough grams, three steps **and a suggested shape and size** — pressing *Start this one* creates the project, makes it the current one and opens Design with that size already seeded. |
| **Design** | A hand-written 3D view, framed on the model and expandable to most of the window. Drag to rotate, scroll to zoom, choose box / cylinder / sphere / cone / ring, set length × width × height; volume, a solid-PLA weight guess and an oversized warning update live, and *Use this size* stores it on the project. When the current project came from an idea card, the card's three steps sit above the viewport. While a job runs, the printed height is drawn as a glowing plane. |
| **Projects** | The board: idea → design → printing → done, one click per stage, Done earning a star. Plus the six-item pre-print checklist and four safety rules. |
| **Printer** | LAN address + serial + access code, then a read-only device console: progress ring, remaining minutes, layer count, nozzle / bed / chamber temperatures and the job name. |

Anything in step 1 or 2 can be handed to a conversation with one click: the prompt is built from the card or from the exact 3D dimensions, so the model starts from "256 × 256 × 256 mm, 0.4 mm nozzle, PLA" instead of guessing.

![Design page](docs/design.png)

## Install

The plugin is a plain directory — no build step, no dependencies.

**From the app:** Plugins → **Add plugin** → pick this directory. The entry appears in the left sidebar as **Dream foundry / 3D造梦工场**.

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
client.js             sidebar entry + five pages + the 3D renderer (plain JS, only `react`)
data/ideas.json       idea cards and spin words
locale/{en,zh}.json   Plugin Manager title and description
icon.svg              plugin icon
docs/                 the preview images above
test/                 the checks below: `npm test`
```

The page screenshots in this README are rendered from the panel's own components and stylesheet in a
headless browser; the data in them is a fixture, not a live printer.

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

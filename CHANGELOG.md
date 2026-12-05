# Changelog

## 0.8.7

- Refresh bilingual README with Jumpy dance demo
- Default to 3MF, rediscover printers, and expand Jumpy's dance

## 0.8.6

- Keep idea-card modelling in its project, validate sizes and repair magnet blanks

## 0.8.5

- Preview and save cached community STL models within Projects

## 0.8.4

- Keep primary button labels readable on hover

## 0.8.3

- Animate Jumpy the red panda with 48 illustrated frames
- Add freeform model creation, expressive pet motions and community STL contributions
- Automate patch releases and verify npm and GitHub latest

## 0.8.2

- Added printable models for all ten idea cards and shared solid geometry for preview and STL export.
- Fixed the adjustment panel and added natural-language edits for keychain lettering, hole diameter and corner radius.

## 0.8.1

- **「让 AI 再改一版」 now works on any open project**, not only right after a run: it rebuilds the
  idea from the project (title, note, the idea card's steps and size) and reuses that project instead
  of adding a duplicate.
- A stored model remembers where it came from (`specSource`), so reopening a project no longer labels
  a model result as "built locally".

## 0.8.0

- **Fixed: AI modelling silently fell back to the local composer.** The request inherited the chat's
  reasoning effort, so the model spent the whole output budget thinking and the stream finished with
  `max-tokens` before a single visible token — which is why every idea came back as the generic
  "cylinder + box + sphere" statue. The generator now resolves the model's **least** reasoning effort
  through `resolveModelInfo`, asks for a realistic output cap, and retries once with a much larger cap
  when an answer finishes on `max-tokens` with no text. The fallback message names the cause.
- The `magic_house` tool gains **`action="design"`**: an agent can now ask for a parametric model in
  the conversation and get back the source (model or local), the material and every part with its
  size, position and colour.

## 0.7.0

- A **rhythm strip** under Jumpy makes the link visible: the beat pips march on every beat that moves
  the body, a speed bar fills from the printer's speed mode (silent 50 → ludicrous 166), and the live
  beat rate is printed as `N Hz`. The caption now names the mode too (`跟着打印的节奏在抖 · 狂飙`).
- The strip is drawn in the pet's own frame, so it can never drift out of sync, and its text follows
  the theme ink of the card it sits on.

## 0.6.0

- Jumpy's dance is driven by the printer's **speed mode** (`spd_mag` / `spd_lvl`, now read from the
  reports), falling back to the progress rate when the printer does not report one. Faster prints
  beat faster and jump higher, and the strength is smoothed so one report cannot jerk the body.
- Six dance moves — bounce, sway, wiggle, jump, spin, tiptoe — picked with speed-biased weights and
  re-picked every few beats, so the choreography keeps changing instead of looping.
- Each move carries its own expression (`^^` eyes, grin, tongue, star eyes, open mouth), plus
  beat-synced blush, drifting music notes and tiptoe lifts, instead of one fixed dancing face.

## 0.5.0

- **In-panel AI modelling.** 「让 AI 帮我建模」 on an idea card (and on the idea wheel) no longer
  opens a chat: it creates the project, opens Design and asks the host for a parametric spec. The
  host puts a strict JSON contract in front of the configured model, validates and clamps the answer
  into the build volume, and falls back to a local composer when there is no model route or the answer
  is unusable — the result says which path ran.
- The parts **assemble in the viewport**: each part grows in while a scan plane climbs the chamber.
- **Colour and material** per part: pick a part, pick its colour, pick PLA / PETG / TPU / ABS.
- **Download STL** writes a real binary STL of the assembly, ready for Bambu Studio. The spec rides
  along on the project, so reopening it shows the same model.
- The pet is now **跳跳 / Jumpy**: arms, legs, eyebrows and five moods (dance, idle, doze, dizzy,
  celebrate), plus a **Bigger / Smaller** button that scales it to 1.75×.
- Fixed the ideas grid overlapping the footer (grid items had `height: 100%` inside a flex column).

## 0.4.0

- Renamed to **3D 造梦工场 / 3D dream foundry** (the package id and repo stay `dsh-3d-magic-house`).
- **Ideas → Design is now one click with its context.** Every idea card ships a suggested shape and
  size; starting a card creates the project already in *design*, makes it the current one, and opens
  the design page with the card's steps pinned above the viewport. The card button now says
  「开始做这个 / Start this one」.
- The 3D viewport is taller (540 px, 360 px on narrow screens) and gets an **expand** control
  (up to 74 vh). The canvas now measures its wrapper, so the box and the drawing agree.
- The print-progress plane is softer and hugs the model instead of floating around it.
- Fixed: on the Ideas page the last row of cards overlapped the page footer, hiding the footer text
  (grid items had `height: 100%` inside a flex column).

## 0.3.0

- The overview page now has **Doudou**, a pet that dances while a job runs and sleeps when it
  does not. Its shake is driven by the printer's own reports — each new report is a kick, and faster
  progress shakes harder — because macOS exposes no accelerometer to a page. It blinks, follows the
  pointer and hops when poked, and respects `prefers-reduced-motion`.
- The printer snapshot poll dropped from 4 s to 2 s so the pet (and the console) react quickly.

## 0.2.0

- The panel is now **five pages** behind a tab bar — Overview, Ideas, Design, Projects, Printer —
  instead of one long scroll. The last page is remembered, the tab that still needs work is marked,
  and each tab follows the same five-step order as before.
- Overview page: dashboard with the project in progress, a live progress ring, the next step and the
  finished list.
- Design page: the 3D view now auto-frames the design itself, progress is drawn as one glowing plane
  instead of a second solid, and volume / weight / fit sit in a HUD strip.
- Printer page: device console with a radial progress ring, temperature bars with target ticks,
  layer and job metrics, and a read-only footer.
- Ideas page: difficulty filter, equal-height cards with bottom-anchored actions, and adding a card
  now jumps straight to Design.
- Visual pass: monospace numerals and kickers, corner brackets, a masked micro-grid background,
  viewport scanline and HUD corners, a pulsing status dot and tab ticks. All motion respects
  `prefers-reduced-motion`.
- The render suite now drives every page: navigation, per-page content, canvas painting on Design,
  the live console on Printer, and an all-routes-down fallback.

## 0.1.0

First public version.

- Left-sidebar entry **3D magic house / 3D魔法屋** with a five-step workshop:
  ideas → sizing → queue → print → stars.
- Idea spinner (subject × job × limit) and ten curated kid-sized project cards.
- Dependency-free 3D view of the 256 mm build volume with box/cylinder/sphere/cone/ring,
  live volume, solid-PLA weight guess, oversize warning, and a progress sketch while printing.
- Project board with idea → design → printing → done, one star per finished print,
  an in-progress project shared by every step, and a six-item pre-print checklist.
- Bambu Lab P2S over LAN: MQTT over TLS (8883, user `bblp`), read-only status, automatic reconnect.
  The access code is stored in `data/printer.json` with `0600` permissions.
- `magic_house` agent tool: `read`, `ideas`, `printer`, `add`, `status`, `remove`.
- One-click handoff of an idea or an exact 3D size to a new conversation.
- Verified against a real P2S over LAN: status reads (progress, layers, temperatures, job name).
- `npm test`: four dependency-free suites (MQTT over a local TLS printer, the link, and the panel in a React shim).
- Published to npm as `dsh-3d-magic-house`, and submitted to the awesome-dsh-plugin catalog.

# Changelog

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

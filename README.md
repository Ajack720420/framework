# Babylon Traversal + Combat Framework

Portable starter framework for a third-person Babylon.js game:

- Character traversal (camera-relative movement)
- Animation retargeting + state machine
- Basic combat hooks (HP + stamina as MP)
- Main menu + pause menu + visual settings
- HUD (HP/MP bars)

## Quickstart

```powershell
npm install
npm run dev
```

If you want to swap assets without code edits:

- `config/sharedPaths.ts`
- `config/game/default.game.ts`
- `config/archetypes/*.ts`
- `config/animations/mixamo.default.ts`

## Controls (default)

| Action     | Key               |
| ---------- | ----------------- |
| Move       | WASD / Arrow keys |
| Jump       | Space             |
| Sprint     | Shift             |
| Attack     | F                 |
| Pause/Menu | Esc               |
| Debug HUD  | F3                |

Mouse buttons are reserved for camera orbit/zoom.

## Assets

Put assets under `public/assets/` and update `config/sharedPaths.ts`.

If assets are missing, the framework spawns placeholder meshes so the project still runs.

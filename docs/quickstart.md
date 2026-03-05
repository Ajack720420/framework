# Quickstart

## 1) Install and run

```powershell
npm install
npm run dev
```

Or use `RUN.bat`.

## 2) Change game without code edits

Edit these files:

- `config/game/default.game.ts`
- `config/archetypes/*.ts`
- `config/animations/mixamo.default.ts`
- `config/camera/presets.ts`
- `config/input/profiles.ts`

## 3) Core runtime

- `src/Main.ts`: framework bootstrap from `GameConfig`
- `src/AssetLoader.ts`: GLB loading + material fixes + retarget helper
- `src/PlayerController.ts`: locomotion/combat animation state machine
- `src/SceneManager.ts`: world + static physics

## 4) Dev controls

- `F3`: toggle debug HUD
- `P`: pause sim
- `O`: single frame step
- `Esc`: pause menu / resume

## 4.1) Gameplay controls (default)

- Move: `WASD` (or arrow keys)
- Jump: `Space`
- Sprint: `Shift`
- Attack: `F`
- Mouse buttons: camera orbit/zoom only (no actions bound)

## 4.2) Menus + settings

- Main menu appears on boot.
- Visual settings apply instantly and persist via `localStorage`.

## 5) Build check

```powershell
npm run build
```

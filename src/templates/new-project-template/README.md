# New Project Template

1. Copy this folder into your new repo.
2. Replace only config files first:
   - `config/game/default.game.ts`
   - `config/archetypes/*.ts`
   - `config/animations/*.ts`
3. Keep service/runtime files unchanged unless you need new mechanics.

## Recommended first edits

- Swap `modelPath` values in archetypes.
- Update animation paths in animation registry.
- Set `player` and `world.buildings` placements.
- Tune `cameraPreset` and `inputProfile`.

## Validation pass

Run:

```powershell
npm run build
```

The framework validates config and animation set references before scene boot.

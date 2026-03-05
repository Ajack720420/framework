# Troubleshooting

## White screen

1. Open browser devtools console.
2. Check for `Framework bootstrap failed` logs.
3. Verify your absolute paths are accessible to Vite via `/@fs/`.

## Character under map

- Confirm `world.groundY` in `default.game.ts`.
- Spawn safety uses ray projection; ensure ground meshes are pickable.

## Animation missing

- Check `config/animations/mixamo.default.ts` path.
- Fallback chain should include safe states (`RUN -> WALK -> IDLE`).

## Snapback on movement

- Ensure locomotion states are listed in `inPlaceStates`.
- `PlayerController` strips root motion tracks for root transform.

## Camera feels constrained

- Increase `maxRadius` and widen `minBeta/maxBeta` in `config/camera/presets.ts`.
- Tune `yawFollow` and `blendSec` per preset.

## Build errors

```powershell
npm run build
```

Fix TypeScript errors first, then rerun.

# Config Reference

## GameConfig (`config/game/default.game.ts`)

- `world.groundSize`, `world.groundY`
- `world.buildings[]`: world mesh paths + placements
- `world.ambienceAudioPath`
- `player`, `npcs[]`, `vehicles[]`: spawn descriptors
- `cameraPreset`: default camera mode
- `inputProfile`: action map profile

## CharacterArchetype (`config/archetypes/*.ts`)

- `modelPath`: supports absolute Windows path or relative path
- `animationSetId`: links into animation registry
- `movement`: walk/run/accel/jump/gravity tuning
- `camera`: per-archetype camera tuning
- `combat` and `ai`: optional runtime modules
- `targetHeightMeters`: force consistent 6ft scaling via loader

## AnimationSet (`config/animations/*.ts`)

- `stateMap`: animation file per state
- `fallback`: missing-state resolution chain
- `inPlaceStates`: states with root translation stripped

## InputProfile (`config/input/profiles.ts`)

Action-based bindings:

- `move_forward`, `move_back`, `move_left`, `move_right`
- `jump`, `sprint`, `attack_light`
- pointer actions like `aim`

## Camera presets (`config/camera/presets.ts`)

- `gta_default`
- `combat_aim`
- `vehicle_follow`
- `dialogue`

Runtime blending is handled by `CameraService`.

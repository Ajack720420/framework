import { CharacterArchetype } from "../../src/types/framework";
import { AbsolutePaths } from "../sharedPaths";

export const playerHumanoidArchetype: CharacterArchetype = {
  id: "player_humanoid",
  modelPath: AbsolutePaths.characters.PLAYER_HERO,
  animationSetId: "mixamo_humanoid_default",
  targetHeightMeters: 1.8288,
  movement: {
    walkSpeed: 4.4,
    runSpeed: 7.8,
    acceleration: 15,
    deceleration: 18,
    airControl: 5,
    gravity: -16,
    jumpVelocity: 6.6,
  },
  camera: {
    radius: 4,
    beta: 1.2,
    minBeta: 0.35,
    maxBeta: 1.45,
    minRadius: 2,
    maxRadius: 12,
    shoulderX: 0,
    shoulderY: 0,
    followYawLerp: 6,
    springLerp: 10,
    fov: 0.84,
  },
  combat: {
    maxHealth: 100,
    maxStamina: 100,
    lightAttack: {
      id: "fist_1",
      animationState: "MELEE_ATTACK",
      damage: 20,
      recoverySec: 0.45,
    },
    rangedAttack: {
      id: "rifle_burst_1",
      animationState: "RIFLE_FIRE",
      damage: 15,
      recoverySec: 0.2,
    },
  },
};

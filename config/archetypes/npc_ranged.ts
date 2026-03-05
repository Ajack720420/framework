import { CharacterArchetype } from "../../src/types/framework";
import { AbsolutePaths } from "../sharedPaths";

export const npcRangedArchetype: CharacterArchetype = {
  id: "npc_ranged",
  modelPath: AbsolutePaths.characters.RIVAL,
  animationSetId: "mixamo_humanoid_default",
  targetHeightMeters: 1.8288,
  movement: {
    walkSpeed: 3.6,
    runSpeed: 6,
    acceleration: 9,
    deceleration: 12,
    airControl: 4,
    gravity: -16,
    jumpVelocity: 5.8,
  },
  camera: {
    radius: 4,
    beta: 1.2,
    minBeta: 0.35,
    maxBeta: 1.45,
    minRadius: 2,
    maxRadius: 12,
    shoulderX: -100,
    shoulderY: 18,
    followYawLerp: 5,
    springLerp: 9,
    fov: 0.8,
  },
  combat: {
    maxHealth: 75,
    maxStamina: 100,
    lightAttack: {
      id: "npc_ranged_melee",
      animationState: "MELEE_ATTACK",
      damage: 8,
      recoverySec: 0.75,
    },
    rangedAttack: {
      id: "npc_ranged_shot",
      animationState: "RIFLE_FIRE",
      damage: 10,
      recoverySec: 0.3,
    },
  },
  ai: {
    patrolRadius: 18,
    aggroRadius: 28,
    attackRange: 20,
  },
};

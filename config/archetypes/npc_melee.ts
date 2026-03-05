import { CharacterArchetype } from "../../src/types/framework";
import { AbsolutePaths } from "../sharedPaths";

export const npcMeleeArchetype: CharacterArchetype = {
  id: "npc_melee",
  modelPath: AbsolutePaths.characters.SECONDARY_HERO,
  animationSetId: "mixamo_humanoid_default",
  targetHeightMeters: 1.8288,
  movement: {
    walkSpeed: 3.8,
    runSpeed: 6.2,
    acceleration: 10,
    deceleration: 14,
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
    shoulderX: 0,
    shoulderY: 0,
    followYawLerp: 5,
    springLerp: 9,
    fov: 0.84,
  },
  combat: {
    maxHealth: 80,
    maxStamina: 100,
    lightAttack: {
      id: "npc_melee_light",
      animationState: "MELEE_ATTACK",
      damage: 12,
      recoverySec: 0.65,
    },
    rangedAttack: {
      id: "npc_melee_none",
      animationState: "RIFLE_FIRE",
      damage: 0,
      recoverySec: 1,
    },
  },
  ai: {
    patrolRadius: 14,
    aggroRadius: 22,
    attackRange: 2.25,
  },
};

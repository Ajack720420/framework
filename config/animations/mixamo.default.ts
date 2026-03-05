import { AbsolutePaths } from "../sharedPaths";
import { AnimationSet } from "../../src/types/framework";

export const mixamoHumanoidSet: AnimationSet = {
  id: "mixamo_humanoid_default",
  stateMap: {
    IDLE: AbsolutePaths.animations.IDLE,
    WALK: AbsolutePaths.animations.WALK,
    RUN: AbsolutePaths.animations.RUN,
    JUMP: AbsolutePaths.animations.JUMP,
    STRAFE_LEFT: AbsolutePaths.animations.STRAFE_LEFT,
    STRAFE_RIGHT: AbsolutePaths.animations.STRAFE_RIGHT,
    FIGHT_IDLE: AbsolutePaths.animations.FIGHT_IDLE,
    MELEE_ATTACK: AbsolutePaths.animations.MELEE_ATTACK,
    RIFLE_AIM: AbsolutePaths.animations.RIFLE_AIM,
    RIFLE_FIRE: AbsolutePaths.animations.RIFLE_FIRE,
  },
  fallback: {
    RUN: ["WALK", "IDLE"],
    WALK: ["IDLE"],
    STRAFE_LEFT: ["WALK", "IDLE"],
    STRAFE_RIGHT: ["WALK", "IDLE"],
    JUMP: ["IDLE"],
    FIGHT_IDLE: ["IDLE"],
    MELEE_ATTACK: ["FIGHT_IDLE", "IDLE"],
    RIFLE_AIM: ["FIGHT_IDLE", "IDLE"],
    RIFLE_FIRE: ["RIFLE_AIM", "FIGHT_IDLE", "IDLE"],
  },
  inPlaceStates: ["IDLE", "WALK", "RUN", "STRAFE_LEFT", "STRAFE_RIGHT", "FIGHT_IDLE", "RIFLE_AIM"],
};

export const animationSetsById: Record<string, AnimationSet> = {
  [mixamoHumanoidSet.id]: mixamoHumanoidSet,
};

export const AbsolutePaths = {
  characters: {
    SECONDARY_HERO: "./assets/characters/secondary_hero.glb",
    PLAYER_HERO: "./assets/characters/player_hero.glb",
    RIVAL: "./assets/characters/rival.glb",
  },
  vehicles: {
    PRIMARY: "./assets/vehicles/primary_vehicle.glb",
  },
  animations: {
    IDLE: "./assets/animations/idle.glb",
    WALK: "./assets/animations/walk.glb",
    RUN: "./assets/animations/run.glb",
    JUMP: "./assets/animations/jump.glb",
    STRAFE_LEFT: "./assets/animations/strafe_left.glb",
    STRAFE_RIGHT: "./assets/animations/strafe_right.glb",
    FIGHT_IDLE: "./assets/animations/fight_idle.glb",
    MELEE_ATTACK: "./assets/animations/melee_attack.glb",
    RIFLE_AIM: "./assets/animations/rifle_aim.glb",
    RIFLE_FIRE: "./assets/animations/rifle_fire.glb",
  },
  buildings: {
    DOWNTOWN_1: "./assets/buildings/downtown_1.glb",
    DOWNTOWN_2: "./assets/buildings/downtown_2.glb",
    HOUSE_1: "./assets/buildings/house_1.glb",
    HOUSE_2: "./assets/buildings/house_2.glb",
  },
  audio: {
    CITY_AMBIENCE: "./assets/audio/city_ambience.mp3",
  },
} as const;

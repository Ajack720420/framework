import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "../../src/types/framework";
import { AbsolutePaths } from "../sharedPaths";

export const defaultGameConfig: GameConfig = {
  world: {
    groundSize: 350,
    groundY: 0,
    ambienceAudioPath: AbsolutePaths.audio.CITY_AMBIENCE,
    buildings: [
      {
        id: "downtown_1",
        path: AbsolutePaths.buildings.DOWNTOWN_1,
        position: new Vector3(0, 0, 0),
        rotationY: 0,
        staticPhysics: true,
      },
      {
        id: "downtown_2",
        path: AbsolutePaths.buildings.DOWNTOWN_2,
        position: new Vector3(42, 0, 4),
        rotationY: Math.PI * 0.5,
        staticPhysics: true,
      },
      {
        id: "house_1",
        path: AbsolutePaths.buildings.HOUSE_1,
        position: new Vector3(-22, 0, 28),
        rotationY: 0,
        staticPhysics: true,
      },
      {
        id: "house_2",
        path: AbsolutePaths.buildings.HOUSE_2,
        position: new Vector3(-48, 0, 14),
        rotationY: Math.PI * 0.12,
        staticPhysics: true,
      },
    ],
  },
  player: {
    id: "auraayo",
    archetypeId: "player_humanoid",
    position: new Vector3(0, 0, -35),
    rotationY: Math.PI,
  },
  npcs: [
    {
      id: "aurahana",
      archetypeId: "npc_melee",
      position: new Vector3(3.5, 0, -33.5),
      rotationY: Math.PI,
    },
    {
      id: "rayneaura",
      archetypeId: "npc_ranged",
      position: new Vector3(-3.5, 0, -31.5),
      rotationY: Math.PI,
    },
  ],
  vehicles: [
    {
      id: "vehicle_primary",
      path: AbsolutePaths.vehicles.PRIMARY,
      position: new Vector3(52, 0, -34),
      rotationY: Math.PI * 0.18,
    },
  ],
  cameraPreset: "gta_default",
  inputProfile: "keyboard_mouse_default",
};

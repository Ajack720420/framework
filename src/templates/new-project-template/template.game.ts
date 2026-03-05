import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "../../types/framework";

export const templateGameConfig: GameConfig = {
  world: {
    groundSize: 300,
    groundY: 0,
    buildings: [],
  },
  player: {
    id: "player",
    archetypeId: "player_humanoid",
    position: new Vector3(0, 0, 0),
  },
  npcs: [],
  vehicles: [],
  cameraPreset: "gta_default",
  inputProfile: "keyboard_mouse_default",
};

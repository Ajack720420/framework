import { InputProfile } from "../../src/types/framework";

export const inputProfilesById: Record<string, InputProfile> = {
  keyboard_mouse_default: {
    id: "keyboard_mouse_default",
    bindings: {
      move_forward: ["KeyW", "ArrowUp"],
      move_back: ["KeyS", "ArrowDown"],
      move_left: ["KeyA", "ArrowLeft"],
      move_right: ["KeyD", "ArrowRight"],
      jump: ["Space"],
      sprint: ["ShiftLeft", "ShiftRight"],
      attack_light: ["KeyF"],
    },
    pointerBindings: {
      aim: [],
    },
  },
};

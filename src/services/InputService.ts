import {
  KeyboardEventTypes,
  Nullable,
  Observer,
  PointerEventTypes,
  PointerInfo,
  Scene,
  Vector2,
} from "@babylonjs/core";
import { IInputService, InputAction, InputProfile, PointerAction } from "../types/framework";

export class InputService implements IInputService {
  private readonly heldCodes = new Set<string>();
  private readonly pressedActions = new Set<InputAction>();
  private readonly activePointerButtons = new Set<number>();
  private readonly keyboardObserver: Nullable<Observer<any>>;
  private readonly pointerObserver: Nullable<Observer<PointerInfo>>;

  public constructor(
    private readonly scene: Scene,
    private readonly profile: InputProfile,
  ) {
    this.keyboardObserver = this.scene.onKeyboardObservable.add((info) => {
      const evt = info.event;
      const code = evt.code;

      if (info.type === KeyboardEventTypes.KEYDOWN) {
        const wasHeld = this.heldCodes.has(code);
        this.heldCodes.add(code);

        if (!wasHeld) {
          for (const action of this.getActionList()) {
            if (this.profile.bindings[action].includes(code)) {
              this.pressedActions.add(action);
            }
          }
        }
        return;
      }

      if (info.type === KeyboardEventTypes.KEYUP) {
        this.heldCodes.delete(code);
      }
    });

    this.pointerObserver = this.scene.onPointerObservable.add((info) => {
      const evt = info.event as PointerEvent;
      if (!evt) {
        return;
      }

      if (info.type === PointerEventTypes.POINTERDOWN) {
        this.activePointerButtons.add(evt.button);
        return;
      }

      if (info.type === PointerEventTypes.POINTERUP) {
        this.activePointerButtons.delete(evt.button);
      }
    });
  }

  public getMoveAxis(): Vector2 {
    const forward = this.isActionActive("move_forward") ? 1 : 0;
    const back = this.isActionActive("move_back") ? 1 : 0;
    const right = this.isActionActive("move_right") ? 1 : 0;
    const left = this.isActionActive("move_left") ? 1 : 0;

    const axis = new Vector2(right - left, forward - back);
    if (axis.lengthSquared() > 1) {
      axis.normalize();
    }
    return axis;
  }

  public isActionActive(action: InputAction): boolean {
    const bindings = this.profile.bindings[action] ?? [];
    return bindings.some((code) => this.heldCodes.has(code));
  }

  public wasActionPressed(action: InputAction): boolean {
    return this.pressedActions.has(action);
  }

  public isPointerActionActive(action: PointerAction): boolean {
    const buttons = this.profile.pointerBindings[action] ?? [];
    return buttons.some((button) => this.activePointerButtons.has(button));
  }

  public endFrame(): void {
    this.pressedActions.clear();
  }

  public dispose(): void {
    if (this.keyboardObserver) {
      this.scene.onKeyboardObservable.remove(this.keyboardObserver);
    }
    if (this.pointerObserver) {
      this.scene.onPointerObservable.remove(this.pointerObserver);
    }

    this.heldCodes.clear();
    this.pressedActions.clear();
    this.activePointerButtons.clear();
  }

  private getActionList(): InputAction[] {
    return ["move_forward", "move_back", "move_left", "move_right", "jump", "sprint", "attack_light"];
  }
}

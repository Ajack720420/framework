import { Nullable, Observer, Scene } from "@babylonjs/core";

export type DebugSnapshot = {
  state: string;
  animation: string;
  velocity: string;
  grounded: boolean;
  cameraMode: string;
  health: number;
};

export class DebugHud {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly beforeRenderObserver: Nullable<Observer<Scene>>;
  private enabled = true;
  private simPaused = false;
  private frameStepRequested = false;

  public constructor(
    private readonly scene: Scene,
    private readonly getSnapshot: () => DebugSnapshot,
  ) {
    this.root = document.createElement("div");
    this.body = document.createElement("div");

    this.root.style.position = "fixed";
    this.root.style.left = "12px";
    this.root.style.top = "12px";
    this.root.style.background = "rgba(5,8,12,0.72)";
    this.root.style.color = "#d9f0ff";
    this.root.style.fontFamily = "Consolas, Menlo, monospace";
    this.root.style.fontSize = "12px";
    this.root.style.padding = "10px 12px";
    this.root.style.border = "1px solid rgba(140,180,220,0.35)";
    this.root.style.borderRadius = "8px";
    this.root.style.zIndex = "9999";
    this.root.style.minWidth = "260px";

    const title = document.createElement("div");
    title.textContent = "Debug HUD [F3]";
    title.style.fontWeight = "700";
    title.style.marginBottom = "6px";

    this.body.style.whiteSpace = "pre";

    this.root.appendChild(title);
    this.root.appendChild(this.body);
    document.body.appendChild(this.root);

    window.addEventListener("keydown", this.handleKeyDown);
    this.beforeRenderObserver = this.scene.onBeforeRenderObservable.add(() => this.update());
  }

  public isSimulationPaused(): boolean {
    return this.simPaused;
  }

  public consumeFrameStepRequest(): boolean {
    if (!this.frameStepRequested) {
      return false;
    }

    this.frameStepRequested = false;
    return true;
  }

  public dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    if (this.beforeRenderObserver) {
      this.scene.onBeforeRenderObservable.remove(this.beforeRenderObserver);
    }
    this.root.remove();
  }

  private readonly handleKeyDown = (evt: KeyboardEvent): void => {
    if (evt.code === "F3") {
      this.enabled = !this.enabled;
      this.root.style.display = this.enabled ? "block" : "none";
      return;
    }

    if (evt.code === "KeyP") {
      this.simPaused = !this.simPaused;
      return;
    }

    if (evt.code === "KeyO") {
      this.frameStepRequested = true;
    }
  };

  private update(): void {
    if (!this.enabled) {
      return;
    }

    const snap = this.getSnapshot();
    this.body.textContent = [
      `state: ${snap.state}`,
      `animation: ${snap.animation}`,
      `velocity: ${snap.velocity}`,
      `grounded: ${snap.grounded ? "yes" : "no"}`,
      `camera: ${snap.cameraMode}`,
      `health: ${snap.health.toFixed(0)}`,
      "controls: [P] pause sim, [O] frame step",
    ].join("\n");
  }
}

import { ArcRotateCamera, Engine, Scene } from "@babylonjs/core";

type MenuScreen = "hidden" | "main" | "pause" | "visual";
type VisualReturnScreen = "main" | "pause";

export interface VisualSettings {
  renderScalePercent: number;
  exposure: number;
  contrast: number;
  vignetteEnabled: boolean;
  ambienceVolume: number;
  cameraSensitivity: number;
  cameraFollowStrengthPercent: number;
  turnResponsivenessPercent: number;
}

export interface GameMenuUiOptions {
  engine: Engine;
  scene: Scene;
  camera: ArcRotateCamera;
  initialAmbienceVolume?: number;
  onAmbienceVolumeChange?: (volume: number) => void;
  onCameraSensitivityChange?: (value: number) => void;
  onCameraFollowStrengthChange?: (multiplier: number) => void;
  onTurnResponsivenessChange?: (multiplier: number) => void;
  onPauseChanged?: (paused: boolean) => void;
}

const SETTINGS_STORAGE_KEY = "framework.visualSettings.v1";

export class GameMenuUi {
  private readonly root: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly title: HTMLHeadingElement;
  private readonly subtitle: HTMLDivElement;

  private readonly mainMenu: HTMLDivElement;
  private readonly pauseMenu: HTMLDivElement;
  private readonly visualMenu: HTMLDivElement;

  private readonly mainStartButton: HTMLButtonElement;
  private readonly visualBackButton: HTMLButtonElement;

  private readonly renderScaleInput: HTMLInputElement;
  private readonly renderScaleValue: HTMLSpanElement;
  private readonly exposureInput: HTMLInputElement;
  private readonly exposureValue: HTMLSpanElement;
  private readonly contrastInput: HTMLInputElement;
  private readonly contrastValue: HTMLSpanElement;
  private readonly ambienceInput: HTMLInputElement;
  private readonly ambienceValue: HTMLSpanElement;
  private readonly vignetteInput: HTMLInputElement;
  private readonly cameraSensitivityInput: HTMLInputElement;
  private readonly cameraSensitivityValue: HTMLSpanElement;
  private readonly cameraFollowInput: HTMLInputElement;
  private readonly cameraFollowValue: HTMLSpanElement;
  private readonly turnResponseInput: HTMLInputElement;
  private readonly turnResponseValue: HTMLSpanElement;

  private activeScreen: MenuScreen = "main";
  private visualReturnScreen: VisualReturnScreen = "main";
  private hasStartedGame = false;
  private settings: VisualSettings;

  public constructor(private readonly options: GameMenuUiOptions) {
    this.root = document.createElement("div");
    this.panel = document.createElement("div");
    this.title = document.createElement("h1");
    this.subtitle = document.createElement("div");

    this.root.style.position = "fixed";
    this.root.style.inset = "0";
    this.root.style.display = "flex";
    this.root.style.alignItems = "center";
    this.root.style.justifyContent = "center";
    this.root.style.background = "radial-gradient(circle at 50% 10%, rgba(18,28,42,0.78), rgba(2,6,10,0.9))";
    this.root.style.backdropFilter = "blur(8px)";
    this.root.style.zIndex = "15000";
    this.root.style.pointerEvents = "auto";

    this.panel.style.width = "min(560px, 92vw)";
    this.panel.style.maxHeight = "84vh";
    this.panel.style.overflowY = "auto";
    this.panel.style.border = "1px solid rgba(180,205,232,0.28)";
    this.panel.style.borderRadius = "12px";
    this.panel.style.background = "rgba(8,14,20,0.92)";
    this.panel.style.boxShadow = "0 22px 72px rgba(0,0,0,0.42)";
    this.panel.style.padding = "22px";
    this.panel.style.color = "#eff6ff";
    this.panel.style.fontFamily = "Segoe UI, Tahoma, sans-serif";

    this.title.style.margin = "0";
    this.title.style.fontSize = "28px";
    this.title.style.fontWeight = "700";
    this.title.style.letterSpacing = "0.4px";

    this.subtitle.style.marginTop = "6px";
    this.subtitle.style.marginBottom = "18px";
    this.subtitle.style.color = "#b6c7da";
    this.subtitle.style.fontSize = "14px";

    this.panel.appendChild(this.title);
    this.panel.appendChild(this.subtitle);

    this.mainMenu = document.createElement("div");
    this.pauseMenu = document.createElement("div");
    this.visualMenu = document.createElement("div");
    this.mainMenu.style.display = "none";
    this.pauseMenu.style.display = "none";
    this.visualMenu.style.display = "none";

    this.mainStartButton = this.createButton("Start Game", () => this.startOrResumeFromMain(), true);
    const mainVisualButton = this.createButton("Visual Settings", () => this.openVisualMenu("main"));
    const mainControlsHint = this.createHint(
      "Move: WASD  |  Jump: Space  |  Sprint: Shift  |  Attack: F  |  Pause: Esc",
    );
    this.mainMenu.append(this.mainStartButton, mainVisualButton, mainControlsHint);

    const pauseResumeButton = this.createButton("Resume", () => this.resumeFromPause(), true);
    const pauseVisualButton = this.createButton("Visual Settings", () => this.openVisualMenu("pause"));
    const pauseMainButton = this.createButton("Main Menu", () => this.openMainMenuFromPause());
    this.pauseMenu.append(pauseResumeButton, pauseVisualButton, pauseMainButton);

    const visualBody = document.createElement("div");
    visualBody.style.display = "grid";
    visualBody.style.gridTemplateColumns = "1fr";
    visualBody.style.gap = "12px";
    visualBody.style.marginBottom = "12px";

    const renderScaleRow = this.createRangeRow("Render Scale", 50, 150, 5);
    this.renderScaleInput = renderScaleRow.input;
    this.renderScaleValue = renderScaleRow.value;
    visualBody.appendChild(renderScaleRow.root);

    const exposureRow = this.createRangeRow("Exposure", 60, 140, 1);
    this.exposureInput = exposureRow.input;
    this.exposureValue = exposureRow.value;
    visualBody.appendChild(exposureRow.root);

    const contrastRow = this.createRangeRow("Contrast", 60, 140, 1);
    this.contrastInput = contrastRow.input;
    this.contrastValue = contrastRow.value;
    visualBody.appendChild(contrastRow.root);

    const ambienceRow = this.createRangeRow("Ambience Volume", 0, 100, 1);
    this.ambienceInput = ambienceRow.input;
    this.ambienceValue = ambienceRow.value;
    visualBody.appendChild(ambienceRow.root);

    const cameraSensitivityRow = this.createRangeRow("Camera Sensitivity", 250, 1400, 10);
    this.cameraSensitivityInput = cameraSensitivityRow.input;
    this.cameraSensitivityValue = cameraSensitivityRow.value;
    visualBody.appendChild(cameraSensitivityRow.root);

    const cameraFollowRow = this.createRangeRow("Camera Follow", 0, 200, 5);
    this.cameraFollowInput = cameraFollowRow.input;
    this.cameraFollowValue = cameraFollowRow.value;
    visualBody.appendChild(cameraFollowRow.root);

    const turnResponseRow = this.createRangeRow("Turn Responsiveness", 50, 200, 5);
    this.turnResponseInput = turnResponseRow.input;
    this.turnResponseValue = turnResponseRow.value;
    visualBody.appendChild(turnResponseRow.root);

    const vignetteRow = document.createElement("label");
    vignetteRow.style.display = "flex";
    vignetteRow.style.alignItems = "center";
    vignetteRow.style.justifyContent = "space-between";
    vignetteRow.style.padding = "8px 10px";
    vignetteRow.style.borderRadius = "8px";
    vignetteRow.style.background = "rgba(255,255,255,0.04)";
    vignetteRow.style.border = "1px solid rgba(255,255,255,0.08)";

    const vignetteLabel = document.createElement("span");
    vignetteLabel.textContent = "Vignette";
    vignetteLabel.style.fontSize = "14px";
    vignetteLabel.style.fontWeight = "600";

    this.vignetteInput = document.createElement("input");
    this.vignetteInput.type = "checkbox";
    this.vignetteInput.addEventListener("change", () => {
      this.settings.vignetteEnabled = this.vignetteInput.checked;
      this.applySettings(this.settings, true);
    });

    vignetteRow.append(vignetteLabel, this.vignetteInput);
    visualBody.appendChild(vignetteRow);

    this.visualBackButton = this.createButton("Back", () => this.closeVisualMenu(), true);
    const visualDefaultsButton = this.createButton("Reset Defaults", () => this.resetVisualSettings());
    this.visualMenu.append(visualBody, this.visualBackButton, visualDefaultsButton);

    this.panel.append(this.mainMenu, this.pauseMenu, this.visualMenu);
    this.root.appendChild(this.panel);
    document.body.appendChild(this.root);

    this.wireVisualInputs();

    this.settings = this.loadSettings();
    this.syncInputsFromSettings();
    this.applySettings(this.settings, false);

    this.refreshMenu();
    window.addEventListener("keydown", this.handleKeyDown);
    this.emitPauseState();
  }

  public isSimulationPaused(): boolean {
    return this.activeScreen !== "hidden";
  }

  public dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    this.root.remove();
  }

  private readonly handleKeyDown = (evt: KeyboardEvent): void => {
    if (evt.code !== "Escape") {
      return;
    }

    if (this.activeScreen === "visual") {
      evt.preventDefault();
      this.closeVisualMenu();
      return;
    }

    if (!this.hasStartedGame) {
      return;
    }

    evt.preventDefault();
    if (this.activeScreen === "pause") {
      this.setScreen("hidden");
      return;
    }

    if (this.activeScreen === "hidden") {
      this.setScreen("pause");
    }
  };

  private startOrResumeFromMain(): void {
    this.hasStartedGame = true;
    this.setScreen("hidden");
  }

  private openMainMenuFromPause(): void {
    this.setScreen("main");
  }

  private resumeFromPause(): void {
    this.setScreen("hidden");
  }

  private openVisualMenu(from: VisualReturnScreen): void {
    this.visualReturnScreen = from;
    this.setScreen("visual");
  }

  private closeVisualMenu(): void {
    this.setScreen(this.visualReturnScreen);
  }

  private setScreen(next: MenuScreen): void {
    if (this.activeScreen === next) {
      return;
    }

    this.activeScreen = next;
    this.refreshMenu();
    this.emitPauseState();
  }

  private refreshMenu(): void {
    const titleText =
      this.activeScreen === "pause"
        ? "Paused"
        : this.activeScreen === "visual"
          ? "Visual Settings"
          : "Main Menu";

    this.title.textContent = titleText;
    this.subtitle.textContent =
      this.activeScreen === "visual"
        ? "Changes apply instantly and are saved for this browser."
        : this.activeScreen === "pause"
          ? "Press Esc to resume instantly."
          : "Press Start to enter the game world.";

    this.root.style.display = this.activeScreen === "hidden" ? "none" : "flex";
    this.mainMenu.style.display = this.activeScreen === "main" ? "grid" : "none";
    this.pauseMenu.style.display = this.activeScreen === "pause" ? "grid" : "none";
    this.visualMenu.style.display = this.activeScreen === "visual" ? "grid" : "none";

    this.mainStartButton.textContent = this.hasStartedGame ? "Resume Game" : "Start Game";
    this.visualBackButton.textContent =
      this.visualReturnScreen === "pause" ? "Back to Pause" : "Back to Main";
  }

  private wireVisualInputs(): void {
    this.renderScaleInput.addEventListener("input", () => {
      this.settings.renderScalePercent = Number(this.renderScaleInput.value);
      this.applySettings(this.settings, true);
      this.renderScaleValue.textContent = `${this.settings.renderScalePercent}%`;
    });

    this.exposureInput.addEventListener("input", () => {
      this.settings.exposure = Number(this.exposureInput.value) / 100;
      this.applySettings(this.settings, true);
      this.exposureValue.textContent = `${Math.round(this.settings.exposure * 100)}%`;
    });

    this.contrastInput.addEventListener("input", () => {
      this.settings.contrast = Number(this.contrastInput.value) / 100;
      this.applySettings(this.settings, true);
      this.contrastValue.textContent = `${Math.round(this.settings.contrast * 100)}%`;
    });

    this.ambienceInput.addEventListener("input", () => {
      this.settings.ambienceVolume = Number(this.ambienceInput.value) / 100;
      this.applySettings(this.settings, true);
      this.ambienceValue.textContent = `${Math.round(this.settings.ambienceVolume * 100)}%`;
    });

    this.cameraSensitivityInput.addEventListener("input", () => {
      this.settings.cameraSensitivity = Number(this.cameraSensitivityInput.value);
      this.applySettings(this.settings, true);
      this.cameraSensitivityValue.textContent = `${Math.round(this.settings.cameraSensitivity)}`;
    });

    this.cameraFollowInput.addEventListener("input", () => {
      this.settings.cameraFollowStrengthPercent = Number(this.cameraFollowInput.value);
      this.applySettings(this.settings, true);
      this.cameraFollowValue.textContent = `${Math.round(this.settings.cameraFollowStrengthPercent)}%`;
    });

    this.turnResponseInput.addEventListener("input", () => {
      this.settings.turnResponsivenessPercent = Number(this.turnResponseInput.value);
      this.applySettings(this.settings, true);
      this.turnResponseValue.textContent = `${Math.round(this.settings.turnResponsivenessPercent)}%`;
    });
  }

  private loadSettings(): VisualSettings {
    const defaultSettings: VisualSettings = {
      renderScalePercent: this.clamp(
        Math.round(100 / this.options.engine.getHardwareScalingLevel()),
        50,
        150,
      ),
      exposure: this.clamp(this.options.scene.imageProcessingConfiguration.exposure || 1, 0.6, 1.4),
      contrast: this.clamp(this.options.scene.imageProcessingConfiguration.contrast || 1, 0.6, 1.4),
      vignetteEnabled: Boolean(this.options.scene.imageProcessingConfiguration.vignetteEnabled),
      ambienceVolume: this.clamp(this.options.initialAmbienceVolume ?? 0.33, 0, 1),
      cameraSensitivity: 650,
      cameraFollowStrengthPercent: 100,
      turnResponsivenessPercent: 100,
    };

    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        return defaultSettings;
      }

      const parsed = JSON.parse(raw) as Partial<VisualSettings>;
      return {
        renderScalePercent: this.clamp(
          Math.round(parsed.renderScalePercent ?? defaultSettings.renderScalePercent),
          50,
          150,
        ),
        exposure: this.clamp(parsed.exposure ?? defaultSettings.exposure, 0.6, 1.4),
        contrast: this.clamp(parsed.contrast ?? defaultSettings.contrast, 0.6, 1.4),
        vignetteEnabled: parsed.vignetteEnabled ?? defaultSettings.vignetteEnabled,
        ambienceVolume: this.clamp(parsed.ambienceVolume ?? defaultSettings.ambienceVolume, 0, 1),
        cameraSensitivity: this.clamp(
          parsed.cameraSensitivity ?? defaultSettings.cameraSensitivity,
          250,
          1400,
        ),
        cameraFollowStrengthPercent: this.clamp(
          parsed.cameraFollowStrengthPercent ?? defaultSettings.cameraFollowStrengthPercent,
          0,
          200,
        ),
        turnResponsivenessPercent: this.clamp(
          parsed.turnResponsivenessPercent ?? defaultSettings.turnResponsivenessPercent,
          50,
          200,
        ),
      };
    } catch {
      return defaultSettings;
    }
  }

  private syncInputsFromSettings(): void {
    this.renderScaleInput.value = String(this.settings.renderScalePercent);
    this.renderScaleValue.textContent = `${this.settings.renderScalePercent}%`;

    this.exposureInput.value = String(Math.round(this.settings.exposure * 100));
    this.exposureValue.textContent = `${Math.round(this.settings.exposure * 100)}%`;

    this.contrastInput.value = String(Math.round(this.settings.contrast * 100));
    this.contrastValue.textContent = `${Math.round(this.settings.contrast * 100)}%`;

    this.ambienceInput.value = String(Math.round(this.settings.ambienceVolume * 100));
    this.ambienceValue.textContent = `${Math.round(this.settings.ambienceVolume * 100)}%`;

    this.vignetteInput.checked = this.settings.vignetteEnabled;

    this.cameraSensitivityInput.value = String(Math.round(this.settings.cameraSensitivity));
    this.cameraSensitivityValue.textContent = `${Math.round(this.settings.cameraSensitivity)}`;

    this.cameraFollowInput.value = String(Math.round(this.settings.cameraFollowStrengthPercent));
    this.cameraFollowValue.textContent = `${Math.round(this.settings.cameraFollowStrengthPercent)}%`;

    this.turnResponseInput.value = String(Math.round(this.settings.turnResponsivenessPercent));
    this.turnResponseValue.textContent = `${Math.round(this.settings.turnResponsivenessPercent)}%`;
  }

  private applySettings(next: VisualSettings, persist: boolean): void {
    this.settings = {
      renderScalePercent: this.clamp(Math.round(next.renderScalePercent), 50, 150),
      exposure: this.clamp(next.exposure, 0.6, 1.4),
      contrast: this.clamp(next.contrast, 0.6, 1.4),
      vignetteEnabled: Boolean(next.vignetteEnabled),
      ambienceVolume: this.clamp(next.ambienceVolume, 0, 1),
      cameraSensitivity: this.clamp(next.cameraSensitivity, 250, 1400),
      cameraFollowStrengthPercent: this.clamp(next.cameraFollowStrengthPercent, 0, 200),
      turnResponsivenessPercent: this.clamp(next.turnResponsivenessPercent, 50, 200),
    };

    this.options.engine.setHardwareScalingLevel(100 / this.settings.renderScalePercent);

    const imageFx = this.options.scene.imageProcessingConfiguration;
    imageFx.isEnabled = true;
    imageFx.exposure = this.settings.exposure;
    imageFx.contrast = this.settings.contrast;
    imageFx.vignetteEnabled = this.settings.vignetteEnabled;
    imageFx.vignetteWeight = 1.25;

    this.options.onAmbienceVolumeChange?.(this.settings.ambienceVolume);
    this.options.onCameraSensitivityChange?.(this.settings.cameraSensitivity);
    this.options.onCameraFollowStrengthChange?.(this.settings.cameraFollowStrengthPercent / 100);
    this.options.onTurnResponsivenessChange?.(this.settings.turnResponsivenessPercent / 100);

    if (persist) {
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
      } catch {
        // Ignore persistence failures (e.g. private browsing restrictions).
      }
    }
  }

  private resetVisualSettings(): void {
    this.settings = {
      renderScalePercent: 100,
      exposure: 1,
      contrast: 1,
      vignetteEnabled: false,
      ambienceVolume: this.clamp(this.options.initialAmbienceVolume ?? 0.33, 0, 1),
      cameraSensitivity: 650,
      cameraFollowStrengthPercent: 100,
      turnResponsivenessPercent: 100,
    };
    this.syncInputsFromSettings();
    this.applySettings(this.settings, true);
  }

  private emitPauseState(): void {
    const paused = this.isSimulationPaused();
    if (paused) {
      this.options.camera.detachControl();
    } else {
      this.options.camera.attachControl(this.options.engine.getRenderingCanvas(), true);
    }
    this.options.onPauseChanged?.(paused);
  }

  private createButton(label: string, onClick: () => void, primary = false): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.style.width = "100%";
    button.style.padding = "11px 12px";
    button.style.marginBottom = "10px";
    button.style.borderRadius = "8px";
    button.style.border = primary ? "1px solid #6bb5ff" : "1px solid rgba(176,206,236,0.35)";
    button.style.background = primary ? "#1f6ab5" : "rgba(255,255,255,0.06)";
    button.style.color = "#f2f8ff";
    button.style.fontSize = "15px";
    button.style.fontWeight = "600";
    button.style.cursor = "pointer";

    button.addEventListener("mouseenter", () => {
      button.style.filter = "brightness(1.1)";
    });
    button.addEventListener("mouseleave", () => {
      button.style.filter = "none";
    });
    button.addEventListener("click", onClick);
    return button;
  }

  private createHint(text: string): HTMLDivElement {
    const hint = document.createElement("div");
    hint.textContent = text;
    hint.style.marginTop = "8px";
    hint.style.color = "#a7bacf";
    hint.style.fontSize = "13px";
    return hint;
  }

  private createRangeRow(
    label: string,
    min: number,
    max: number,
    step: number,
  ): {
    root: HTMLDivElement;
    input: HTMLInputElement;
    value: HTMLSpanElement;
  } {
    const row = document.createElement("div");
    row.style.padding = "8px 10px";
    row.style.borderRadius = "8px";
    row.style.background = "rgba(255,255,255,0.04)";
    row.style.border = "1px solid rgba(255,255,255,0.08)";

    const top = document.createElement("div");
    top.style.display = "flex";
    top.style.alignItems = "center";
    top.style.justifyContent = "space-between";
    top.style.marginBottom = "8px";

    const text = document.createElement("span");
    text.textContent = label;
    text.style.fontSize = "14px";
    text.style.fontWeight = "600";

    const value = document.createElement("span");
    value.style.fontSize = "13px";
    value.style.color = "#bfd6ed";

    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.style.width = "100%";

    top.append(text, value);
    row.append(top, input);
    return { root: row, input, value };
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }
}

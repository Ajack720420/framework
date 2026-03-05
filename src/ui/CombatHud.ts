import { Nullable, Observer, Scene, Scalar } from "@babylonjs/core";

export interface CombatHudSnapshot {
  health: number;
  maxHealth: number;
  mana: number;
  maxMana: number;
}

export class CombatHud {
  private readonly root: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly mpFill: HTMLDivElement;
  private readonly hpText: HTMLSpanElement;
  private readonly mpText: HTMLSpanElement;
  private readonly beforeRenderObserver: Nullable<Observer<Scene>>;

  private displayedHpRatio = 1;
  private displayedMpRatio = 1;

  public constructor(
    private readonly scene: Scene,
    private readonly getSnapshot: () => CombatHudSnapshot,
  ) {
    this.root = document.createElement("div");
    this.hpFill = document.createElement("div");
    this.mpFill = document.createElement("div");
    this.hpText = document.createElement("span");
    this.mpText = document.createElement("span");

    this.root.style.position = "fixed";
    this.root.style.left = "20px";
    this.root.style.bottom = "22px";
    this.root.style.zIndex = "12000";
    this.root.style.pointerEvents = "none";
    this.root.style.width = "360px";
    this.root.style.padding = "14px";
    this.root.style.border = "1px solid rgba(174, 196, 255, 0.25)";
    this.root.style.borderRadius = "14px";
    this.root.style.background = "linear-gradient(145deg, rgba(8,10,24,0.88), rgba(9,20,30,0.88))";
    this.root.style.boxShadow = "0 18px 36px rgba(0,0,0,0.42)";
    this.root.style.fontFamily = "Trebuchet MS, Segoe UI, sans-serif";
    this.root.style.color = "#ecf4ff";

    const title = document.createElement("div");
    title.textContent = "COMMAND STATUS";
    title.style.fontSize = "12px";
    title.style.letterSpacing = "1.4px";
    title.style.fontWeight = "700";
    title.style.opacity = "0.86";
    title.style.marginBottom = "10px";

    const hpRow = this.createBarRow("HP", this.hpFill, this.hpText, "#f23f4a", "#ff9a4d");
    const mpRow = this.createBarRow("MP", this.mpFill, this.mpText, "#2f7dff", "#44d7ff");

    this.root.append(title, hpRow, mpRow);
    document.body.appendChild(this.root);

    this.beforeRenderObserver = this.scene.onBeforeRenderObservable.add(() => this.update());
    this.update(true);
  }

  public dispose(): void {
    if (this.beforeRenderObserver) {
      this.scene.onBeforeRenderObservable.remove(this.beforeRenderObserver);
    }
    this.root.remove();
  }

  private update(immediate = false): void {
    const snap = this.getSnapshot();
    const hpRatio = snap.maxHealth > 0 ? Scalar.Clamp(snap.health / snap.maxHealth, 0, 1) : 0;
    const mpRatio = snap.maxMana > 0 ? Scalar.Clamp(snap.mana / snap.maxMana, 0, 1) : 0;

    if (immediate) {
      this.displayedHpRatio = hpRatio;
      this.displayedMpRatio = mpRatio;
    } else {
      this.displayedHpRatio = Scalar.Lerp(this.displayedHpRatio, hpRatio, 0.2);
      this.displayedMpRatio = Scalar.Lerp(this.displayedMpRatio, mpRatio, 0.18);
    }

    this.hpFill.style.width = `${Math.round(this.displayedHpRatio * 100)}%`;
    this.mpFill.style.width = `${Math.round(this.displayedMpRatio * 100)}%`;

    this.hpText.textContent = `${Math.round(snap.health)} / ${Math.round(snap.maxHealth)}`;
    this.mpText.textContent = `${Math.round(snap.mana)} / ${Math.round(snap.maxMana)}`;
  }

  private createBarRow(
    label: string,
    fill: HTMLDivElement,
    value: HTMLSpanElement,
    leftColor: string,
    rightColor: string,
  ): HTMLDivElement {
    const row = document.createElement("div");
    row.style.marginBottom = "10px";

    const top = document.createElement("div");
    top.style.display = "flex";
    top.style.justifyContent = "space-between";
    top.style.alignItems = "center";
    top.style.marginBottom = "5px";

    const name = document.createElement("span");
    name.textContent = label;
    name.style.fontSize = "13px";
    name.style.fontWeight = "800";
    name.style.letterSpacing = "0.8px";

    value.style.fontSize = "12px";
    value.style.opacity = "0.9";
    value.style.fontWeight = "600";

    top.append(name, value);

    const track = document.createElement("div");
    track.style.height = "18px";
    track.style.borderRadius = "999px";
    track.style.overflow = "hidden";
    track.style.background = "rgba(255,255,255,0.09)";
    track.style.border = "1px solid rgba(255,255,255,0.16)";

    fill.style.height = "100%";
    fill.style.width = "100%";
    fill.style.borderRadius = "999px";
    fill.style.background = `linear-gradient(90deg, ${leftColor}, ${rightColor})`;
    fill.style.boxShadow = `0 0 18px ${leftColor}66 inset`;
    fill.style.transition = "width 90ms linear";
    track.appendChild(fill);

    row.append(top, track);
    return row;
  }
}

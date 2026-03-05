import { AnimationSet, GameConfig, IAssetValidationService } from "../types/framework";

export class AssetValidationService implements IAssetValidationService {
  public validateGameConfig(gameConfig: GameConfig): void {
    if (!gameConfig.player?.archetypeId) {
      throw new Error("GameConfig invalid: player.archetypeId is required.");
    }

    if (!Array.isArray(gameConfig.world?.buildings)) {
      throw new Error("GameConfig invalid: world.buildings must be an array.");
    }

    const allPaths: string[] = [];
    allPaths.push(...gameConfig.world.buildings.map((b) => b.path));
    allPaths.push(...gameConfig.vehicles.map((v) => v.path));
    if (gameConfig.world.ambienceAudioPath) {
      allPaths.push(gameConfig.world.ambienceAudioPath);
    }

    for (const path of allPaths) {
      this.assertAssetPath(path);
    }
  }

  public validateAnimationSet(animationSet: AnimationSet): void {
    const requiredStates = ["IDLE", "WALK", "RUN", "JUMP"] as const;
    for (const state of requiredStates) {
      const path = animationSet.stateMap[state];
      if (!path) {
        throw new Error(`AnimationSet ${animationSet.id} missing required state: ${state}`);
      }
      this.assertAssetPath(path);
    }

    for (const [state, chain] of Object.entries(animationSet.fallback)) {
      if (!chain || chain.length === 0) {
        continue;
      }

      if (chain.includes(state as any)) {
        throw new Error(
          `AnimationSet ${animationSet.id} has self-referencing fallback chain for state ${state}`,
        );
      }
    }

    for (const [state, path] of Object.entries(animationSet.stateMap)) {
      if (!path) {
        continue;
      }
      this.assertAssetPath(path, `Animation state ${state}`);
    }
  }

  private assertAssetPath(path: string, prefix = "Asset path"): void {
    if (!path || typeof path !== "string") {
      throw new Error(`${prefix} is missing.`);
    }

    const normalized = path.toLowerCase();
    const valid =
      normalized.endsWith(".glb") ||
      normalized.endsWith(".gltf") ||
      normalized.endsWith(".mp3") ||
      normalized.endsWith(".wav");

    if (!valid) {
      throw new Error(`${prefix} has unsupported extension: ${path}`);
    }

    const looksLikeWindowsAbsolute = /^[a-z]:\\/i.test(path);
    const looksLikeRelative = path.startsWith("./") || path.startsWith("../") || path.startsWith("/");

    if (!looksLikeWindowsAbsolute && !looksLikeRelative) {
      throw new Error(`${prefix} must be an absolute Windows path or project-relative path: ${path}`);
    }
  }
}

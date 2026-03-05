import { Engine, TransformNode } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import {
  animationSetsById,
  archetypesById,
  cameraPresetsById,
  defaultGameConfig,
  inputProfilesById,
} from "../config";
import { AssetLoader } from "./AssetLoader";
import { DebugHud } from "./debug/DebugHud";
import { PlayerController } from "./PlayerController";
import { SceneManager } from "./SceneManager";
import { CameraService } from "./services/CameraService";
import { CombatService } from "./services/CombatService";
import { EventBus } from "./services/EventBus";
import { InputService } from "./services/InputService";
import { SpawnService } from "./services/SpawnService";
import { CombatHud } from "./ui/CombatHud";
import { GameMenuUi } from "./ui/GameMenuUi";
import { AssetValidationService } from "./validation/AssetValidationService";
import { GameEvent, CharacterArchetype } from "./types/framework";

async function bootstrap(): Promise<void> {
  const canvas = ensureCanvas("renderCanvas");
  const engine = new Engine(canvas, true);

  const gameConfig = defaultGameConfig;
  const validator = new AssetValidationService();
  validator.validateGameConfig(gameConfig);

  const playerArchetype = requireArchetype(gameConfig.player.archetypeId);
  const playerAnimationSet = requireAnimationSet(playerArchetype.animationSetId);
  validator.validateAnimationSet(playerAnimationSet);

  const sceneManager = new SceneManager(engine, canvas);
  const { scene, camera, assetLoader } = await sceneManager.createScene(gameConfig.world);

  const events = new EventBus<GameEvent>();
  const spawnService = new SpawnService(scene);

  const inputProfile = inputProfilesById[gameConfig.inputProfile];
  if (!inputProfile) {
    throw new Error(`Input profile not found: ${gameConfig.inputProfile}`);
  }

  const input = new InputService(scene, inputProfile);
  const cameraService = new CameraService(camera, cameraPresetsById, gameConfig.cameraPreset);

  const vehicleRoots: TransformNode[] = [];
  for (const vehicleConfig of gameConfig.vehicles) {
    const vehicle = await assetLoader.loadStaticAsset(vehicleConfig.id, vehicleConfig.path);
    assetLoader.alignAssetToGround(vehicle.root, vehicle.meshes, gameConfig.world.groundY);
    vehicle.root.position.copyFrom(vehicleConfig.position);
    vehicle.root.rotationQuaternion = null;
    vehicle.root.rotation.y = vehicleConfig.rotationY ?? 0;
    spawnService.registerOccupied(vehicle.root.position, 3);
    vehicleRoots.push(vehicle.root);
  }

  const playerCharacter = await assetLoader.loadCharacter(gameConfig.player.id, playerArchetype.modelPath);
  playerCharacter.meshes.forEach((mesh) => {
    mesh.checkCollisions = false;
    mesh.isPickable = false;
  });
  const playerHeight = playerArchetype.targetHeightMeters ?? 1.8288;
  assetLoader.scaleCharacterToHeight(playerCharacter, playerHeight);
  assetLoader.alignAssetToGround(playerCharacter.root, playerCharacter.meshes, gameConfig.world.groundY);

  const playerSafeSpawn = spawnService.findSafeSpawn(gameConfig.player.position);
  playerCharacter.root.position.copyFrom(playerSafeSpawn);
  playerCharacter.root.rotationQuaternion = null;
  playerCharacter.root.rotation.y = gameConfig.player.rotationY ?? 0;
  spawnService.registerOccupied(playerSafeSpawn, 1.25);

  const npcHeads: string[] = [];
  for (const npcConfig of gameConfig.npcs) {
    const npcArchetype = requireArchetype(npcConfig.archetypeId);
    const npc = await assetLoader.loadCharacter(npcConfig.id, npcArchetype.modelPath);
    npc.meshes.forEach((mesh) => {
      mesh.checkCollisions = false;
      mesh.isPickable = false;
    });
    assetLoader.scaleCharacterToHeight(npc, npcArchetype.targetHeightMeters ?? 1.8288);
    assetLoader.alignAssetToGround(npc.root, npc.meshes, gameConfig.world.groundY);

    const npcSafeSpawn = spawnService.findSafeSpawn(npcConfig.position);
    npc.root.position.copyFrom(npcSafeSpawn);
    npc.root.rotationQuaternion = null;
    npc.root.rotation.y = npcConfig.rotationY ?? 0;

    spawnService.registerOccupied(npcSafeSpawn, 1.25);

    const head = AssetLoader.findHeadBoneName(npc.skeleton);
    if (head) {
      npcHeads.push(head);
    }
  }

  const animationSources = await assetLoader.loadAnimationSources(playerAnimationSet.stateMap);

  const combat = playerArchetype.combat
    ? new CombatService(gameConfig.player.id, playerArchetype.combat, events)
    : undefined;

  const controller = new PlayerController({
    id: gameConfig.player.id,
    scene,
    playerRoot: playerCharacter.root,
    playerSkeleton: playerCharacter.skeleton,
    skinnedMesh: playerCharacter.mainMesh,
    animationSources,
    animationSet: playerAnimationSet,
    movement: playerArchetype.movement,
    input,
    cameraService,
    events,
    combat,
    blendDurationSec: 0.2,
    headBoneNameHint: npcHeads[0],
    groundedY: gameConfig.world.groundY,
  });

  const ambience = gameConfig.world.ambienceAudioPath
    ? assetLoader.startAmbientAudio(gameConfig.world.ambienceAudioPath, 0.33)
    : null;

  const debugHud = new DebugHud(scene, () => controller.getDebugState());
  const combatHud = combat
    ? new CombatHud(scene, () => ({
        health: combat.getHealth(),
        maxHealth: combat.getMaxHealth(),
        mana: combat.getStamina(),
        maxMana: combat.getMaxStamina(),
      }))
    : null;

  const menuUi = new GameMenuUi({
    engine,
    scene,
    camera,
    initialAmbienceVolume: ambience ? 0.33 : 0,
    onAmbienceVolumeChange: (volume) => ambience?.setVolume(volume),
    onCameraSensitivityChange: (value) => cameraService.setUserSensitivity(value),
    onCameraFollowStrengthChange: (multiplier) => cameraService.setUserFollowStrength(multiplier),
    onTurnResponsivenessChange: (multiplier) => controller.setTurnResponsiveness(multiplier),
  });

  scene.onDisposeObservable.add(() => {
    input.dispose();
    controller.dispose();
    cameraService.dispose();
    debugHud.dispose();
    combatHud?.dispose();
    menuUi.dispose();
    ambience?.dispose();
    vehicleRoots.forEach((root) => root.dispose());
  });

  scene.render();
  engine.runRenderLoop(() => {
    const shouldFrameStep = debugHud.consumeFrameStepRequest();
    const blockedByMenu = menuUi.isSimulationPaused();
    if ((debugHud.isSimulationPaused() || blockedByMenu) && !shouldFrameStep) {
      return;
    }

    scene.render();
  });

  window.addEventListener("resize", () => engine.resize());
}

function requireArchetype(id: string): CharacterArchetype {
  const archetype = archetypesById[id];
  if (!archetype) {
    throw new Error(`Archetype not found: ${id}`);
  }
  return archetype;
}

function requireAnimationSet(id: string) {
  const animationSet = animationSetsById[id];
  if (!animationSet) {
    throw new Error(`Animation set not found: ${id}`);
  }
  return animationSet;
}

function ensureCanvas(canvasId: string): HTMLCanvasElement {
  const existing = document.getElementById(canvasId);
  if (existing instanceof HTMLCanvasElement) {
    applyCanvasInputGuards(existing);
    return existing;
  }

  const canvas = document.createElement("canvas");
  canvas.id = canvasId;
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  canvas.style.display = "block";
  canvas.style.touchAction = "none";

  document.body.style.margin = "0";
  document.body.style.overflow = "hidden";
  document.body.style.background = "#0c1118";
  applyCanvasInputGuards(canvas);
  document.body.appendChild(canvas);

  return canvas;
}

function applyCanvasInputGuards(canvas: HTMLCanvasElement): void {
  canvas.addEventListener("contextmenu", (evt) => evt.preventDefault());
}

bootstrap().catch((error) => {
  console.error("Framework bootstrap failed:", error);
});

import {
  AbstractMesh,
  ArcRotateCamera,
  Nullable,
  Scene,
  Skeleton,
  TransformNode,
  Vector2,
  Vector3,
} from "@babylonjs/core";

export type AnimationState =
  | "IDLE"
  | "WALK"
  | "RUN"
  | "JUMP"
  | "STRAFE_LEFT"
  | "STRAFE_RIGHT"
  | "FIGHT_IDLE"
  | "MELEE_ATTACK"
  | "RIFLE_AIM"
  | "RIFLE_FIRE";

export type CameraPresetId = "gta_default" | "combat_aim" | "vehicle_follow" | "dialogue";
export type InputProfileId = "keyboard_mouse_default";

export type WorldAssetConfig = {
  id: string;
  path: string;
  position: Vector3;
  rotationY?: number;
  staticPhysics?: boolean;
};

export type WorldConfig = {
  groundSize: number;
  groundY: number;
  buildings: WorldAssetConfig[];
  ambienceAudioPath?: string;
};

export type CharacterSpawnConfig = {
  id: string;
  archetypeId: string;
  position: Vector3;
  rotationY?: number;
};

export type VehicleSpawnConfig = {
  id: string;
  path: string;
  position: Vector3;
  rotationY?: number;
};

export type GameConfig = {
  world: WorldConfig;
  player: CharacterSpawnConfig;
  npcs: CharacterSpawnConfig[];
  vehicles: VehicleSpawnConfig[];
  cameraPreset: CameraPresetId;
  inputProfile: InputProfileId;
};

export type MovementTuning = {
  walkSpeed: number;
  runSpeed: number;
  acceleration: number;
  deceleration: number;
  airControl: number;
  gravity: number;
  jumpVelocity: number;
};

export type CameraTuning = {
  radius: number;
  beta: number;
  minBeta: number;
  maxBeta: number;
  minRadius: number;
  maxRadius: number;
  shoulderX: number;
  shoulderY: number;
  followYawLerp: number;
  springLerp: number;
  fov: number;
};

export type CombatAttackDefinition = {
  id: string;
  animationState: AnimationState;
  damage: number;
  recoverySec: number;
};

export type CombatTuning = {
  maxHealth: number;
  maxStamina: number;
  lightAttack: CombatAttackDefinition;
  rangedAttack: CombatAttackDefinition;
};

export type AiTuning = {
  patrolRadius: number;
  aggroRadius: number;
  attackRange: number;
};

export type CharacterArchetype = {
  id: string;
  modelPath: string;
  animationSetId: string;
  movement: MovementTuning;
  camera: CameraTuning;
  combat?: CombatTuning;
  ai?: AiTuning;
  targetHeightMeters?: number;
};

export type AnimationSet = {
  id: string;
  stateMap: Partial<Record<AnimationState, string>>;
  fallback: Partial<Record<AnimationState, AnimationState[]>>;
  inPlaceStates: AnimationState[];
};

export type CameraPreset = {
  id: CameraPresetId;
  radius: number;
  beta: number;
  shoulderX: number;
  shoulderY: number;
  fov: number;
  yawFollow: number;
  blendSec: number;
  minRadius: number;
  maxRadius: number;
  minBeta: number;
  maxBeta: number;
};

export type InputProfile = {
  id: InputProfileId;
  bindings: Record<InputAction, string[]>;
  pointerBindings: Record<PointerAction, number[]>;
};

export type InputAction =
  | "move_forward"
  | "move_back"
  | "move_left"
  | "move_right"
  | "jump"
  | "sprint"
  | "attack_light";
export type PointerAction = "aim";

export type GameEvent =
  | { type: "character_spawned"; id: string }
  | { type: "state_changed"; id: string; from: string; to: string }
  | { type: "damage_applied"; targetId: string; amount: number };

export type CharacterRuntime = {
  id: string;
  root: TransformNode;
  skeleton: Nullable<Skeleton>;
};

export interface ITraversalService {
  update(dt: number): void;
  setInput(moveAxis: Vector2, sprint: boolean, jumpPressed: boolean): void;
  setExternalLock(locked: boolean): void;
  getVelocity(): Vector3;
  getWorldPosition(): Vector3;
  isGrounded(): boolean;
}

export interface ICameraService {
  attachTarget(
    targetRoot: TransformNode,
    skeleton: Nullable<Skeleton>,
    headBoneName?: string,
    skinnedMesh?: Nullable<AbstractMesh>,
  ): void;
  setPreset(id: CameraPresetId): void;
  setAiming(enabled: boolean): void;
  update(dt: number, facingYaw: number, movementAxis: Vector2, velocity: Vector3): void;
  getCamera(): ArcRotateCamera;
}

export interface ICombatService {
  canAttack(nowSec: number): boolean;
  startMeleeAttack(nowSec: number): CombatAttackDefinition | null;
  startRangedAttack(nowSec: number): CombatAttackDefinition | null;
  applyDamage(targetId: string, amount: number): void;
}

export interface ISpawnService {
  findSafeSpawn(preferred: Vector3): Vector3;
  registerOccupied(position: Vector3, radius: number): void;
}

export interface IInputService {
  getMoveAxis(): Vector2;
  isActionActive(action: InputAction): boolean;
  wasActionPressed(action: InputAction): boolean;
  isPointerActionActive(action: PointerAction): boolean;
  endFrame(): void;
  dispose(): void;
}

export interface IAssetValidationService {
  validateGameConfig(gameConfig: GameConfig): void;
  validateAnimationSet(animationSet: AnimationSet): void;
}

export type SceneServices = {
  scene: Scene;
  camera: ArcRotateCamera;
};

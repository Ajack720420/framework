import {
  AbstractMesh,
  AnimationGroup,
  Bone,
  Nullable,
  Observer,
  Scalar,
  Scene,
  Skeleton,
  TransformNode,
  Vector2,
  Vector3,
} from "@babylonjs/core";
import { AssetLoader, LoadedAnimationSource } from "./AssetLoader";
import { EventBus } from "./services/EventBus";
import { CameraService } from "./services/CameraService";
import { CombatService } from "./services/CombatService";
import { TraversalService } from "./services/TraversalService";
import { AnimationSet, AnimationState, GameEvent, IInputService, MovementTuning } from "./types/framework";

interface BlendState {
  from: AnimationGroup;
  to: AnimationGroup;
  elapsed: number;
  duration: number;
}

export interface PlayerControllerOptions {
  id: string;
  scene: Scene;
  playerRoot: TransformNode;
  playerSkeleton: Nullable<Skeleton>;
  skinnedMesh: Nullable<AbstractMesh>;
  animationSources: Map<string, LoadedAnimationSource>;
  animationSet: AnimationSet;
  movement: MovementTuning;
  input: IInputService;
  cameraService: CameraService;
  events: EventBus<GameEvent>;
  combat?: CombatService;
  blendDurationSec?: number;
  headBoneNameHint?: string;
  groundedY?: number;
}

export class PlayerController {
  private readonly clips = new Map<AnimationState, AnimationGroup>();
  private readonly blendDurationSec: number;
  private readonly traversal: TraversalService;
  private readonly beforeRenderObserver: Nullable<Observer<Scene>>;
  private currentState: AnimationState = "IDLE";
  private currentGroup: Nullable<AnimationGroup> = null;
  private activeBlend: Nullable<BlendState> = null;
  private aiming = false;
  private attackLocked = false;
  private smoothedHorizontalSpeed = 0;

  public constructor(private readonly options: PlayerControllerOptions) {
    this.blendDurationSec = options.blendDurationSec ?? 0.2;

    this.traversal = new TraversalService(options.playerRoot, options.movement, options.scene);
    if (typeof options.groundedY === "number") {
      this.traversal.setGroundedY(options.groundedY);
    }

    const headBoneName = this.resolveHeadBoneName(options.headBoneNameHint);
    options.cameraService.attachTarget(
      options.playerRoot,
      options.playerSkeleton,
      headBoneName,
      options.skinnedMesh,
    );

    this.loadRetargetedClips();
    this.transitionTo("IDLE", true, true);

    this.options.events.emit({ type: "character_spawned", id: this.options.id });

    this.beforeRenderObserver = this.options.scene.onBeforeRenderObservable.add(() => this.update());
  }

  public dispose(): void {
    if (this.beforeRenderObserver) {
      this.options.scene.onBeforeRenderObservable.remove(this.beforeRenderObserver);
    }

    for (const clip of this.clips.values()) {
      clip.stop();
      clip.dispose();
    }
    this.clips.clear();
  }

  public setTurnResponsiveness(multiplier: number): void {
    this.traversal.setTurnResponsiveness(multiplier);
  }

  public getDebugState(): {
    state: string;
    animation: string;
    velocity: string;
    grounded: boolean;
    cameraMode: string;
    health: number;
  } {
    const velocity = this.traversal.getVelocity();
    return {
      state: this.currentState,
      animation: this.currentGroup?.name ?? "none",
      velocity: `${velocity.x.toFixed(2)}, ${velocity.y.toFixed(2)}, ${velocity.z.toFixed(2)}`,
      grounded: this.traversal.isGrounded(),
      cameraMode: this.aiming ? "combat_aim" : "gta_default",
      health: this.options.combat?.getHealth() ?? 100,
    };
  }

  private update(): void {
    const dt = this.options.scene.getEngine().getDeltaTime() / 1000;
    const nowSec = performance.now() / 1000;

    this.updateBlend(dt);
    this.options.combat?.update(dt);

    const inputAxis = this.options.input.getMoveAxis();
    const worldAxis = this.toCameraRelativeWorldAxis(inputAxis);

    const sprint = this.options.input.isActionActive("sprint");
    const jumpPressed = this.options.input.wasActionPressed("jump");

    this.aiming = this.options.input.isPointerActionActive("aim");
    this.options.cameraService.setAiming(this.aiming);

    this.traversal.setExternalLock(this.attackLocked);
    this.traversal.setInput(worldAxis, sprint, jumpPressed);
    this.traversal.update(dt);

    const velocity = this.traversal.getVelocity();
    const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
    const speedSmoothing = 1 - Math.exp(-8 * dt);
    this.smoothedHorizontalSpeed = Scalar.Lerp(this.smoothedHorizontalSpeed, horizontalSpeed, speedSmoothing);

    this.handleAttack(nowSec);

    if (!this.attackLocked) {
      const desired = this.resolveDesiredState(inputAxis, sprint);
      this.transitionTo(desired, this.isLoopedState(desired));
    }

    this.options.cameraService.update(dt, this.traversal.getFacingYaw(), inputAxis, velocity);
    this.updateLocomotionClipSpeed(dt);

    this.options.input.endFrame();
  }

  private handleAttack(nowSec: number): void {
    if (!this.options.input.wasActionPressed("attack_light") || this.attackLocked || !this.options.combat) {
      return;
    }

    const attack = this.aiming
      ? this.options.combat.startRangedAttack(nowSec)
      : this.options.combat.startMeleeAttack(nowSec);

    if (!attack) {
      return;
    }

    this.playOneShot(attack.animationState, () =>
      this.resolveDesiredState(this.options.input.getMoveAxis(), this.options.input.isActionActive("sprint")),
    );
  }

  private resolveDesiredState(inputAxis: Vector2, sprint: boolean): AnimationState {
    if (!this.traversal.isGrounded()) {
      return "JUMP";
    }

    if (this.aiming) {
      return "RIFLE_AIM";
    }

    if (inputAxis.lengthSquared() === 0) {
      return "IDLE";
    }

    const facingYaw = this.traversal.getFacingYaw();
    const facingForward = new Vector2(Math.sin(facingYaw), Math.cos(facingYaw));
    const facingRight = new Vector2(facingForward.y, -facingForward.x);

    const velocity = this.traversal.getVelocity();
    const planarVelocity = new Vector2(velocity.x, velocity.z);
    const moveBasis = planarVelocity.lengthSquared() > 0.0001 ? planarVelocity.normalize() : inputAxis;

    const localX = Vector2.Dot(moveBasis, facingRight);
    const localY = Vector2.Dot(moveBasis, facingForward);
    const lateralDominant =
      Math.abs(localX) > Math.abs(localY) &&
      this.smoothedHorizontalSpeed > this.options.movement.walkSpeed * 0.3;
    if (lateralDominant) {
      return localX < 0 ? "STRAFE_LEFT" : "STRAFE_RIGHT";
    }

    const runEnterSpeed = (this.options.movement.walkSpeed + this.options.movement.runSpeed) * 0.5;
    const isMovingFast = this.smoothedHorizontalSpeed >= runEnterSpeed;
    return sprint && isMovingFast ? "RUN" : "WALK";
  }

  private transitionTo(requestedState: AnimationState, loop: boolean, restart = false): void {
    const resolvedState = this.resolveAnimationStateWithFallback(requestedState);
    const next = this.clips.get(resolvedState);
    if (!next) {
      return;
    }

    if (!this.currentGroup) {
      this.startGroup(next, loop, true);
      next.setWeightForAllAnimatables(1);
      this.currentGroup = next;
      this.currentState = resolvedState;
      return;
    }

    if (this.currentState === resolvedState && !restart) {
      return;
    }

    if (this.currentGroup === next) {
      this.startGroup(next, loop, restart);
      next.setWeightForAllAnimatables(1);
      this.currentState = resolvedState;
      return;
    }

    if (this.activeBlend) {
      this.activeBlend.from.stop();
      this.activeBlend.from.setWeightForAllAnimatables(0);
      this.activeBlend.to.setWeightForAllAnimatables(1);
      this.activeBlend = null;
    }

    const previousState = this.currentState;

    this.startGroup(next, loop, restart);
    next.setWeightForAllAnimatables(0);

    const from = this.currentGroup;
    this.activeBlend = {
      from,
      to: next,
      elapsed: 0,
      duration: this.blendDurationSec,
    };

    this.currentGroup = next;
    this.currentState = resolvedState;

    this.options.events.emit({
      type: "state_changed",
      id: this.options.id,
      from: previousState,
      to: resolvedState,
    });
  }

  private playOneShot(state: AnimationState, fallback: () => AnimationState): void {
    const resolved = this.resolveAnimationStateWithFallback(state);
    const clip = this.clips.get(resolved);
    if (!clip) {
      return;
    }

    this.attackLocked = true;
    this.transitionTo(resolved, false, true);

    clip.onAnimationGroupEndObservable.addOnce(() => {
      this.attackLocked = false;
      const target = fallback();
      this.transitionTo(target, this.isLoopedState(target), true);
    });
  }

  private updateBlend(dt: number): void {
    if (!this.activeBlend) {
      return;
    }

    this.activeBlend.elapsed += dt;
    const t = Math.min(1, this.activeBlend.elapsed / Math.max(0.001, this.activeBlend.duration));
    this.activeBlend.from.setWeightForAllAnimatables(1 - t);
    this.activeBlend.to.setWeightForAllAnimatables(t);

    if (t >= 1) {
      this.activeBlend.from.stop();
      this.activeBlend.from.setWeightForAllAnimatables(0);
      this.activeBlend.to.setWeightForAllAnimatables(1);
      this.activeBlend = null;
    }
  }

  private startGroup(group: AnimationGroup, loop: boolean, restart: boolean): void {
    if (restart) {
      group.stop();
      group.reset();
    }

    if (!group.isPlaying) {
      group.start(loop, 1.0);
      return;
    }

    group.play(loop);
  }

  private loadRetargetedClips(): void {
    for (const [state, source] of this.options.animationSources) {
      const typedState = state as AnimationState;
      const clip = AssetLoader.retargetAnimationGroup(
        source.sourceGroup,
        this.options.playerRoot,
        this.options.playerSkeleton,
        this.options.playerRoot,
      );

      clip.name = `${this.options.id}_${typedState}`;
      clip.enableBlending = true;
      clip.blendingSpeed = 1 / Math.max(this.blendDurationSec, 0.001);
      this.sanitizeRetargetedClip(clip);
      this.stripRootMotionTracks(clip);

      if (this.options.animationSet.inPlaceStates.includes(typedState)) {
        this.makeClipInPlace(clip);
      }

      clip.setWeightForAllAnimatables(0);
      this.clips.set(typedState, clip);
    }
  }

  private stripRootMotionTracks(group: AnimationGroup): void {
    const rootMotionTracks = group.targetedAnimations.filter((track) => {
      if (!this.isRootMotionTrackTarget(track.target)) {
        return false;
      }

      const property = track.animation.targetProperty;
      return this.isRootMotionProperty(property);
    });

    for (const track of rootMotionTracks) {
      group.removeTargetedAnimation(track.animation);
    }
  }

  private sanitizeRetargetedClip(group: AnimationGroup): void {
    const removableTracks = group.targetedAnimations.filter((track) => {
      if (!track.target) {
        return true;
      }

      const property = track.animation.targetProperty;
      if (this.isScalingProperty(property)) {
        return true;
      }

      if (track.target instanceof Bone) {
        if (this.isTranslationProperty(property)) {
          return true;
        }
        return false;
      }

      if (track.target instanceof TransformNode) {
        if (this.isRootMotionTrackTarget(track.target)) {
          return false;
        }

        if (this.isSkeletonLinkedTransformNode(track.target)) {
          if (this.isTranslationProperty(property)) {
            return true;
          }
          return false;
        }

        return true;
      }

      return true;
    });

    for (const track of removableTracks) {
      group.removeTargetedAnimation(track.animation);
    }
  }

  private makeClipInPlace(group: AnimationGroup): void {
    for (const track of group.targetedAnimations) {
      if (track.animation.targetProperty !== "position") {
        continue;
      }

      if (!this.isRootMotionTrackTarget(track.target)) {
        continue;
      }

      const keys = track.animation.getKeys();
      if (!keys.length) {
        continue;
      }

      const first = keys[0].value;
      if (!first || typeof first !== "object" || !("x" in first) || !("z" in first)) {
        continue;
      }

      const baseX = (first as Vector3).x;
      const baseY = (first as Vector3).y;
      const baseZ = (first as Vector3).z;
      const lockY = true;

      for (const key of keys) {
        const value = key.value;
        if (!value || typeof value !== "object" || !("x" in value) || !("z" in value)) {
          continue;
        }

        (value as Vector3).x = baseX;
        if (lockY && "y" in value) {
          (value as Vector3).y = baseY;
        }
        (value as Vector3).z = baseZ;
      }

      track.animation.setKeys(keys);
    }
  }

  private isRootMotionTrackTarget(target: unknown): boolean {
    if (!(target instanceof TransformNode)) {
      return false;
    }

    if (target === this.options.playerRoot) {
      return true;
    }

    if (target.parent !== this.options.playerRoot) {
      return false;
    }

    return /root|armature|rig/i.test(target.name);
  }

  private isSkeletonLinkedTransformNode(node: TransformNode): boolean {
    if (!this.options.playerSkeleton) {
      return false;
    }

    return this.options.playerSkeleton.bones.some((bone) => bone.getTransformNode() === node);
  }

  private isScalingProperty(property: string): boolean {
    return property === "scaling" || property.startsWith("scaling.");
  }

  private isTranslationProperty(property: string): boolean {
    return property === "position" || property.startsWith("position.");
  }

  private isRootMotionProperty(property: string): boolean {
    return (
      this.isTranslationProperty(property) ||
      property === "rotation" ||
      property.startsWith("rotation.") ||
      property === "rotationQuaternion" ||
      property.startsWith("rotationQuaternion.")
    );
  }

  private updateLocomotionClipSpeed(dt: number): void {
    if (!this.currentGroup) {
      return;
    }

    let referenceSpeed: number | null = null;
    if (this.currentState === "WALK") {
      referenceSpeed = this.options.movement.walkSpeed;
    } else if (this.currentState === "RUN") {
      referenceSpeed = this.options.movement.runSpeed;
    } else if (this.currentState === "STRAFE_LEFT" || this.currentState === "STRAFE_RIGHT") {
      referenceSpeed = this.options.movement.walkSpeed;
    }

    if (!referenceSpeed || referenceSpeed <= 0.001) {
      return;
    }

    const desiredRatio = Scalar.Clamp(this.smoothedHorizontalSpeed / referenceSpeed, 0.8, 1.25);
    const lerpT = Math.min(1, dt * 8);
    this.currentGroup.speedRatio = Scalar.Lerp(this.currentGroup.speedRatio, desiredRatio, lerpT);
  }

  private resolveAnimationStateWithFallback(requested: AnimationState): AnimationState {
    if (this.clips.has(requested)) {
      return requested;
    }

    const visited = new Set<AnimationState>();
    const queue: AnimationState[] = [...(this.options.animationSet.fallback[requested] ?? [])];

    while (queue.length) {
      const state = queue.shift() as AnimationState;
      if (visited.has(state)) {
        continue;
      }

      visited.add(state);
      if (this.clips.has(state)) {
        return state;
      }

      const next = this.options.animationSet.fallback[state] ?? [];
      queue.push(...next);
    }

    return this.clips.has("IDLE") ? "IDLE" : requested;
  }

  private isLoopedState(state: AnimationState): boolean {
    return state !== "JUMP" && state !== "MELEE_ATTACK" && state !== "RIFLE_FIRE";
  }

  private resolveHeadBoneName(hint?: string): string | undefined {
    if (!this.options.playerSkeleton) {
      return undefined;
    }

    if (hint) {
      const exact = this.options.playerSkeleton.bones.find(
        (bone) => bone.name.toLowerCase() === hint.toLowerCase(),
      );
      if (exact) {
        return exact.name;
      }
    }

    return AssetLoader.findHeadBoneName(this.options.playerSkeleton);
  }

  private toCameraRelativeWorldAxis(inputAxis: Vector2): Vector2 {
    if (inputAxis.lengthSquared() === 0) {
      return Vector2.Zero();
    }

    const camera = this.options.cameraService.getCamera();
    const cameraForward = camera.getForwardRay().direction;
    cameraForward.y = 0;

    if (cameraForward.lengthSquared() < 0.00001) {
      return new Vector2(inputAxis.x, inputAxis.y);
    }

    cameraForward.normalize();
    const cameraRight = Vector3.Cross(Vector3.UpReadOnly, cameraForward).normalize();

    const world = cameraForward.scale(inputAxis.y).add(cameraRight.scale(inputAxis.x));
    if (world.lengthSquared() > 1) {
      world.normalize();
    }

    return new Vector2(world.x, world.z);
  }
}

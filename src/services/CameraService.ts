import {
  AbstractMesh,
  ArcRotateCamera,
  Nullable,
  Scalar,
  Skeleton,
  TransformNode,
  Vector2,
  Vector3,
} from "@babylonjs/core";
import { CameraPreset, CameraPresetId, ICameraService } from "../types/framework";

export class CameraService implements ICameraService {
  private targetRoot: Nullable<TransformNode> = null;
  private targetSkeleton: Nullable<Skeleton> = null;
  private targetSkinnedMesh: Nullable<AbstractMesh> = null;
  private headBoneName: string | undefined;
  private springTarget: TransformNode;
  private activePreset: CameraPreset;
  private targetPreset: CameraPreset;
  private presetBlendT = 1;
  private manualOrbitCooldownSec = 0;
  private readonly manualOrbitHoldSec = 0.85;
  private userFollowStrength = 1;
  private userSensitivity = 650;

  public constructor(
    private readonly camera: ArcRotateCamera,
    private readonly presetsById: Record<string, CameraPreset>,
    initialPresetId: CameraPresetId,
  ) {
    this.activePreset = this.getPreset(initialPresetId);
    this.targetPreset = this.activePreset;

    this.springTarget = new TransformNode("CameraSpringTarget", this.camera.getScene());
    this.springTarget.position.copyFromFloats(0, 1.5, 0);

    this.camera.lockedTarget = this.springTarget;
    this.applyPreset(this.activePreset, true);
    this.applyUserSensitivity(this.userSensitivity);
    this.camera.inertia = 0.82;
    this.camera.panningSensibility = 0;
    this.camera.wheelDeltaPercentage = 0.01;
    this.camera.checkCollisions = true;
    this.camera.collisionRadius = new Vector3(0.38, 0.42, 0.38);
    this.camera.minZ = 0.05;
  }

  public attachTarget(
    targetRoot: TransformNode,
    skeleton: Nullable<Skeleton>,
    headBoneName?: string,
    skinnedMesh?: Nullable<AbstractMesh>,
  ): void {
    this.targetRoot = targetRoot;
    this.targetSkeleton = skeleton;
    this.headBoneName = headBoneName;
    this.targetSkinnedMesh = skinnedMesh ?? null;
    this.springTarget.position.copyFrom(targetRoot.getAbsolutePosition());
    this.springTarget.position.y += 1.55;
  }

  public setPreset(id: CameraPresetId): void {
    if (this.targetPreset.id === id) {
      return;
    }

    const preset = this.getPreset(id);
    this.targetPreset = preset;
    this.presetBlendT = 0;
  }

  public setAiming(enabled: boolean): void {
    this.setPreset(enabled ? "combat_aim" : "gta_default");
  }

  public setUserFollowStrength(multiplier: number): void {
    if (!Number.isFinite(multiplier)) {
      return;
    }
    this.userFollowStrength = Math.min(2, Math.max(0, multiplier));
  }

  public setUserSensitivity(value: number): void {
    if (!Number.isFinite(value)) {
      return;
    }
    this.userSensitivity = Math.min(1400, Math.max(250, value));
    this.applyUserSensitivity(this.userSensitivity);
  }

  public update(dt: number, facingYaw: number, movementAxis: Vector2, velocity: Vector3): void {
    if (this.presetBlendT < 1) {
      const blendDuration = Math.max(0.001, this.targetPreset.blendSec);
      this.presetBlendT = Math.min(1, this.presetBlendT + dt / blendDuration);
      this.activePreset = this.lerpPreset(this.activePreset, this.targetPreset, this.presetBlendT);
      this.applyPreset(this.activePreset, false);
    }

    if (!this.targetRoot) {
      return;
    }

    const desired = this.targetRoot.getAbsolutePosition().clone();
    desired.y += 1.55;

    if (this.targetSkeleton?.bones.length && this.headBoneName) {
      const bone = this.targetSkeleton.bones.find(
        (item) => item.name.toLowerCase() === this.headBoneName?.toLowerCase(),
      );
      if (bone) {
        const absolute = this.targetSkinnedMesh
          ? bone.getAbsolutePosition(this.targetSkinnedMesh)
          : bone.getAbsolutePosition();
        const rootPos = this.targetRoot.getAbsolutePosition();
        const isReasonable = Vector3.DistanceSquared(absolute, rootPos) < 9;
        if (isReasonable) {
          desired.copyFrom(absolute);
          desired.y += 0.12;
        }
      }
    }

    const springAlpha = 1 - Math.exp(-this.activePreset.yawFollow * dt);
    this.springTarget.position.copyFrom(Vector3.Lerp(this.springTarget.position, desired, springAlpha));

    const manuallyOrbiting =
      Math.abs(this.camera.inertialAlphaOffset) > 0.00005 ||
      Math.abs(this.camera.inertialBetaOffset) > 0.00005;
    if (manuallyOrbiting) {
      this.manualOrbitCooldownSec = this.manualOrbitHoldSec;
    } else {
      this.manualOrbitCooldownSec = Math.max(0, this.manualOrbitCooldownSec - dt);
    }

    if (this.manualOrbitCooldownSec <= 0) {
      const desiredAlpha = facingYaw - Math.PI / 2;
      const moving = movementAxis.lengthSquared() > 0.0001;
      const followBlend = moving ? 0.62 : 0.18;
      const lookSpeed = this.activePreset.yawFollow * followBlend * this.userFollowStrength;
      this.camera.alpha = Scalar.LerpAngle(this.camera.alpha, desiredAlpha, Math.min(1, dt * lookSpeed));
    }

    const speed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
    const speedKick = Scalar.Clamp(speed / 8, 0, 1);
    const radiusTarget = this.activePreset.radius + speedKick * 0.8;
    this.camera.radius = Scalar.Lerp(this.camera.radius, radiusTarget, Math.min(1, dt * 5));
    this.camera.fov = Scalar.Lerp(
      this.camera.fov,
      this.activePreset.fov + speedKick * 0.05,
      Math.min(1, dt * 4),
    );

    this.camera.targetScreenOffset = Vector2.Lerp(
      this.camera.targetScreenOffset,
      new Vector2(this.activePreset.shoulderX, this.activePreset.shoulderY),
      Math.min(1, dt * 8),
    );
  }

  public getCamera(): ArcRotateCamera {
    return this.camera;
  }

  public dispose(): void {
    this.springTarget.dispose();
  }

  private getPreset(id: CameraPresetId): CameraPreset {
    const preset = this.presetsById[id];
    if (!preset) {
      throw new Error(`Camera preset not found: ${id}`);
    }

    return { ...preset };
  }

  private applyPreset(preset: CameraPreset, immediate: boolean): void {
    this.camera.lowerRadiusLimit = preset.minRadius;
    this.camera.upperRadiusLimit = preset.maxRadius;
    this.camera.lowerBetaLimit = preset.minBeta;
    this.camera.upperBetaLimit = preset.maxBeta;

    if (immediate) {
      this.camera.radius = preset.radius;
      this.camera.beta = preset.beta;
      this.camera.fov = preset.fov;
      this.camera.targetScreenOffset = new Vector2(preset.shoulderX, preset.shoulderY);
      return;
    }

    this.camera.beta = Scalar.Lerp(this.camera.beta, preset.beta, 0.2);
  }

  private lerpPreset(a: CameraPreset, b: CameraPreset, t: number): CameraPreset {
    return {
      ...a,
      radius: Scalar.Lerp(a.radius, b.radius, t),
      beta: Scalar.Lerp(a.beta, b.beta, t),
      shoulderX: Scalar.Lerp(a.shoulderX, b.shoulderX, t),
      shoulderY: Scalar.Lerp(a.shoulderY, b.shoulderY, t),
      fov: Scalar.Lerp(a.fov, b.fov, t),
      yawFollow: Scalar.Lerp(a.yawFollow, b.yawFollow, t),
      minRadius: Scalar.Lerp(a.minRadius, b.minRadius, t),
      maxRadius: Scalar.Lerp(a.maxRadius, b.maxRadius, t),
      minBeta: Scalar.Lerp(a.minBeta, b.minBeta, t),
      maxBeta: Scalar.Lerp(a.maxBeta, b.maxBeta, t),
      blendSec: b.blendSec,
      id: b.id,
    };
  }

  private applyUserSensitivity(value: number): void {
    this.camera.angularSensibilityX = value;
    this.camera.angularSensibilityY = value;
  }
}

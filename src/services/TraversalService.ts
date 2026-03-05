import { Quaternion, Ray, Scalar, Scene, TransformNode, Vector2, Vector3 } from "@babylonjs/core";
import { ITraversalService, MovementTuning } from "../types/framework";

export class TraversalService implements ITraversalService {
  private moveAxis = Vector2.Zero();
  private sprint = false;
  private jumpPressed = false;
  private velocity = Vector3.Zero();
  private worldPosition = Vector3.Zero();
  private grounded = true;
  private externalLock = false;
  private groundedY = 0;
  private facingYaw = 0;
  private turnResponsiveness = 1;
  private readonly modelYawOffset = Math.PI;
  private readonly groundProbeHeight = 1.8;
  private readonly groundProbeDistance = 8;
  private readonly groundSnapDistance = 0.35;
  private readonly maxFallSpeed = -55;
  private readonly groundProbeRay = new Ray(Vector3.Zero(), Vector3.Down(), 1);

  public constructor(
    private readonly actorRoot: TransformNode,
    private readonly tuning: MovementTuning,
    private readonly scene?: Scene,
  ) {
    this.worldPosition.copyFrom(this.actorRoot.position);
    this.groundedY = this.worldPosition.y;
    this.facingYaw = this.actorRoot.rotationQuaternion
      ? this.actorRoot.rotationQuaternion.toEulerAngles().y
      : this.actorRoot.rotation.y;
    this.actorRoot.rotationQuaternion = Quaternion.FromEulerAngles(
      0,
      this.facingYaw + this.modelYawOffset,
      0,
    );
  }

  public setGroundedY(y: number): void {
    this.groundedY = y;
    if (this.worldPosition.y < y) {
      this.worldPosition.y = y;
    }
  }

  public setInput(moveAxis: Vector2, sprint: boolean, jumpPressed: boolean): void {
    this.moveAxis = moveAxis;
    this.sprint = sprint;
    this.jumpPressed = jumpPressed;
  }

  public setExternalLock(locked: boolean): void {
    this.externalLock = locked;
  }

  public setTurnResponsiveness(multiplier: number): void {
    if (!Number.isFinite(multiplier)) {
      return;
    }
    this.turnResponsiveness = Math.min(2, Math.max(0.5, multiplier));
  }

  public update(dt: number): void {
    const hasMoveIntent = this.moveAxis.lengthSquared() > 0;
    const targetSpeed = hasMoveIntent ? (this.sprint ? this.tuning.runSpeed : this.tuning.walkSpeed) : 0;

    const desiredHorizontal = new Vector3(this.moveAxis.x * targetSpeed, 0, this.moveAxis.y * targetSpeed);
    const horizontalVelocity = new Vector3(this.velocity.x, 0, this.velocity.z);

    const accel = this.grounded
      ? hasMoveIntent
        ? this.tuning.acceleration
        : this.tuning.deceleration
      : this.tuning.airControl;

    const lerpK = 1 - Math.exp(-Math.max(0.001, accel) * dt);
    horizontalVelocity.copyFrom(Vector3.Lerp(horizontalVelocity, desiredHorizontal, lerpK));

    this.velocity.x = horizontalVelocity.x;
    this.velocity.z = horizontalVelocity.z;

    if (this.jumpPressed && this.grounded && !this.externalLock) {
      this.velocity.y = this.tuning.jumpVelocity;
      this.grounded = false;
    }

    if (!this.grounded) {
      this.velocity.y = Math.max(this.maxFallSpeed, this.velocity.y + this.tuning.gravity * dt);
    }

    if (!this.externalLock) {
      this.worldPosition.addInPlace(this.velocity.scale(dt));
      if (hasMoveIntent) {
        const desiredYaw = Math.atan2(this.moveAxis.x, this.moveAxis.y);
        const yawDelta = Math.abs(Scalar.DeltaAngle(this.facingYaw, desiredYaw));
        const baseTurnRate = this.sprint ? 18 : 22;
        const sharpTurnBoost = Scalar.Lerp(1, 1.85, Math.min(1, yawDelta / (Math.PI * 0.75)));
        this.facingYaw = Scalar.LerpAngle(
          this.facingYaw,
          desiredYaw,
          Math.min(1, dt * baseTurnRate * sharpTurnBoost * this.turnResponsiveness),
        );
      }
    } else {
      this.velocity.x *= Math.max(0, 1 - dt * 10);
      this.velocity.z *= Math.max(0, 1 - dt * 10);
    }

    const sampledGroundY = this.sampleGroundY();
    if (sampledGroundY !== null) {
      this.groundedY = sampledGroundY;
    }

    const groundY = sampledGroundY ?? this.groundedY;
    const groundDelta = this.worldPosition.y - groundY;
    const shouldSnapToGround =
      groundDelta <= 0 || (this.velocity.y <= 0 && groundDelta <= this.groundSnapDistance);

    if (shouldSnapToGround) {
      this.worldPosition.y = groundY;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    this.actorRoot.position.copyFrom(this.worldPosition);
    if (!this.actorRoot.rotationQuaternion) {
      this.actorRoot.rotationQuaternion = Quaternion.Identity();
    }

    Quaternion.FromEulerAnglesToRef(
      0,
      this.facingYaw + this.modelYawOffset,
      0,
      this.actorRoot.rotationQuaternion,
    );
  }

  public teleport(position: Vector3, rotationY = 0): void {
    this.worldPosition.copyFrom(position);
    this.facingYaw = rotationY;
    this.velocity.setAll(0);
    this.actorRoot.position.copyFrom(position);
    this.actorRoot.rotationQuaternion = Quaternion.FromEulerAngles(0, rotationY + this.modelYawOffset, 0);
    this.grounded = true;
  }

  public getVelocity(): Vector3 {
    return this.velocity.clone();
  }

  public getWorldPosition(): Vector3 {
    return this.worldPosition.clone();
  }

  public getFacingYaw(): number {
    return this.facingYaw;
  }

  public isGrounded(): boolean {
    return this.grounded;
  }

  private sampleGroundY(): number | null {
    if (!this.scene) {
      return null;
    }

    this.groundProbeRay.origin.set(
      this.worldPosition.x,
      this.worldPosition.y + this.groundProbeHeight,
      this.worldPosition.z,
    );
    this.groundProbeRay.length = this.groundProbeDistance + this.groundProbeHeight;

    const hit = this.scene.pickWithRay(
      this.groundProbeRay,
      (mesh) => mesh.checkCollisions || mesh.name === "WorldGround",
    );

    if (!hit?.pickedPoint) {
      return null;
    }

    return hit.pickedPoint.y;
  }
}

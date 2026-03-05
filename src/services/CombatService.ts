import { ICombatService, CombatAttackDefinition, CombatTuning, GameEvent } from "../types/framework";
import { EventBus } from "./EventBus";

export class CombatService implements ICombatService {
  private health: number;
  private stamina: number;
  private nextAttackAllowedAt = 0;
  private readonly staminaRegenPerSec = 22;
  private readonly meleeStaminaCost = 16;
  private readonly rangedStaminaCost = 9;

  public constructor(
    private readonly ownerId: string,
    private readonly tuning: CombatTuning,
    private readonly events: EventBus<GameEvent>,
  ) {
    this.health = tuning.maxHealth;
    this.stamina = tuning.maxStamina;
  }

  public canAttack(nowSec: number): boolean {
    return nowSec >= this.nextAttackAllowedAt;
  }

  public update(dt: number): void {
    if (dt <= 0) {
      return;
    }

    this.stamina = Math.min(this.tuning.maxStamina, this.stamina + this.staminaRegenPerSec * dt);
  }

  public startMeleeAttack(nowSec: number): CombatAttackDefinition | null {
    if (!this.canAttack(nowSec) || this.stamina < this.meleeStaminaCost) {
      return null;
    }

    const attack = this.tuning.lightAttack;
    this.stamina = Math.max(0, this.stamina - this.meleeStaminaCost);
    this.nextAttackAllowedAt = nowSec + attack.recoverySec;
    return attack;
  }

  public startRangedAttack(nowSec: number): CombatAttackDefinition | null {
    if (!this.canAttack(nowSec) || this.stamina < this.rangedStaminaCost) {
      return null;
    }

    const attack = this.tuning.rangedAttack;
    this.stamina = Math.max(0, this.stamina - this.rangedStaminaCost);
    this.nextAttackAllowedAt = nowSec + attack.recoverySec;
    return attack;
  }

  public applyDamage(targetId: string, amount: number): void {
    if (targetId === this.ownerId) {
      this.health = Math.max(0, this.health - amount);
    }

    this.events.emit({
      type: "damage_applied",
      targetId,
      amount,
    });
  }

  public getHealth(): number {
    return this.health;
  }

  public getMaxHealth(): number {
    return this.tuning.maxHealth;
  }

  public getStamina(): number {
    return this.stamina;
  }

  public getMaxStamina(): number {
    return this.tuning.maxStamina;
  }
}

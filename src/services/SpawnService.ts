import { Ray, Scene, Vector3 } from "@babylonjs/core";
import { ISpawnService } from "../types/framework";

interface Occupancy {
  position: Vector3;
  radius: number;
}

export class SpawnService implements ISpawnService {
  private readonly occupied: Occupancy[] = [];

  public constructor(private readonly scene: Scene) {}

  public registerOccupied(position: Vector3, radius: number): void {
    this.occupied.push({ position: position.clone(), radius });
  }

  public findSafeSpawn(preferred: Vector3): Vector3 {
    const candidates = this.buildCandidates(preferred);

    for (const candidate of candidates) {
      const grounded = this.projectToGround(candidate);
      if (!grounded) {
        continue;
      }

      if (!this.isOccupied(grounded, 1.0)) {
        return grounded;
      }
    }

    return preferred.clone();
  }

  private projectToGround(position: Vector3): Vector3 | null {
    const rayOrigin = new Vector3(position.x, position.y + 200, position.z);
    const ray = new Ray(rayOrigin, Vector3.Down(), 500);
    const hit = this.scene.pickWithRay(ray, (mesh) => mesh.checkCollisions || mesh.name === "WorldGround");

    if (!hit?.pickedPoint) {
      return null;
    }

    return new Vector3(position.x, hit.pickedPoint.y, position.z);
  }

  private isOccupied(position: Vector3, radius: number): boolean {
    return this.occupied.some(
      (entry) => Vector3.DistanceSquared(entry.position, position) < (entry.radius + radius) ** 2,
    );
  }

  private buildCandidates(preferred: Vector3): Vector3[] {
    const list = [preferred.clone()];
    const offsets = [1.5, 3, 4.5];

    for (const r of offsets) {
      list.push(new Vector3(preferred.x + r, preferred.y, preferred.z));
      list.push(new Vector3(preferred.x - r, preferred.y, preferred.z));
      list.push(new Vector3(preferred.x, preferred.y, preferred.z + r));
      list.push(new Vector3(preferred.x, preferred.y, preferred.z - r));
      list.push(new Vector3(preferred.x + r, preferred.y, preferred.z + r));
      list.push(new Vector3(preferred.x + r, preferred.y, preferred.z - r));
      list.push(new Vector3(preferred.x - r, preferred.y, preferred.z + r));
      list.push(new Vector3(preferred.x - r, preferred.y, preferred.z - r));
    }

    return list;
  }
}

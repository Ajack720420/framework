import HavokPhysics from "@babylonjs/havok";
import {
  AbstractMesh,
  ArcRotateCamera,
  Color4,
  Engine,
  HavokPlugin,
  HemisphericLight,
  MeshBuilder,
  PhysicsAggregate,
  PhysicsShapeType,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { AssetLoader } from "./AssetLoader";
import { WorldConfig } from "./types/framework";

export interface SceneBootstrap {
  scene: Scene;
  camera: ArcRotateCamera;
  assetLoader: AssetLoader;
}

export class SceneManager {
  public constructor(
    private readonly engine: Engine,
    private readonly canvas: HTMLCanvasElement,
  ) {}

  public async createScene(worldConfig: WorldConfig): Promise<SceneBootstrap> {
    const scene = new Scene(this.engine);
    scene.clearColor = new Color4(0.71, 0.82, 0.96, 1);
    scene.collisionsEnabled = true;

    const camera = new ArcRotateCamera("ThirdPersonCamera", Math.PI / 2, 1.2, 4, Vector3.Zero(), scene);
    camera.attachControl(this.canvas, true);

    const light = new HemisphericLight("MainHemiLight", new Vector3(0.2, 1, -0.1), scene);
    light.intensity = 1.1;

    await this.enableHavokPhysics(scene);

    const assetLoader = new AssetLoader(scene);
    await this.createGround(scene, worldConfig.groundSize, worldConfig.groundY);
    await this.loadBuildings(scene, assetLoader, worldConfig);

    return { scene, camera, assetLoader };
  }

  private async enableHavokPhysics(scene: Scene): Promise<void> {
    const havokInstance = await HavokPhysics({
      locateFile: (fileName) => (fileName.endsWith(".wasm") ? "/havok/HavokPhysics.wasm" : fileName),
    });
    const plugin = new HavokPlugin(true, havokInstance);
    scene.enablePhysics(new Vector3(0, -9.81, 0), plugin);
  }

  private async createGround(scene: Scene, size: number, groundY: number): Promise<void> {
    const ground = MeshBuilder.CreateGround("WorldGround", { width: size, height: size }, scene);
    ground.position.y = groundY;
    ground.checkCollisions = true;
    ground.isVisible = true;
    ground.isPickable = true;

    const groundMaterial = new StandardMaterial("WorldGroundMaterial", scene);
    groundMaterial.diffuseColor.set(0.18, 0.2, 0.23);
    groundMaterial.specularColor.set(0.02, 0.02, 0.02);
    ground.material = groundMaterial;

    new PhysicsAggregate(ground, PhysicsShapeType.MESH, { mass: 0, restitution: 0.02, friction: 1 }, scene);
  }

  private async loadBuildings(
    scene: Scene,
    assetLoader: AssetLoader,
    worldConfig: WorldConfig,
  ): Promise<void> {
    for (const buildingConfig of worldConfig.buildings) {
      const building = await assetLoader.loadStaticAsset(buildingConfig.id, buildingConfig.path);
      building.root.position.copyFrom(buildingConfig.position);
      building.root.rotationQuaternion = null;
      building.root.rotation.y = buildingConfig.rotationY ?? 0;
      assetLoader.alignAssetToGround(building.root, building.meshes, worldConfig.groundY);

      if (buildingConfig.staticPhysics ?? true) {
        this.attachStaticPhysics(scene, building.meshes);
      }
    }
  }

  private attachStaticPhysics(scene: Scene, meshes: AbstractMesh[]): void {
    for (const mesh of meshes) {
      if (mesh.getTotalVertices() === 0) {
        continue;
      }

      mesh.isPickable = true;
      mesh.checkCollisions = true;

      new PhysicsAggregate(
        mesh,
        PhysicsShapeType.MESH,
        { mass: 0, restitution: 0.02, friction: 0.95 },
        scene,
      );
    }
  }
}

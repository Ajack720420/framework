import {
  AbstractMesh,
  AnimationGroup,
  AssetContainer,
  BaseTexture,
  Bone,
  Color3,
  Material,
  MultiMaterial,
  Node,
  Nullable,
  PBRMaterial,
  Scene,
  SceneLoader,
  Skeleton,
  Sound,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import "@babylonjs/loaders/glTF";

export interface LoadedCharacterAsset {
  id: string;
  path: string;
  container: AssetContainer;
  root: TransformNode;
  meshes: AbstractMesh[];
  skeleton: Nullable<Skeleton>;
  mainMesh: Nullable<AbstractMesh>;
}

export interface LoadedStaticAsset {
  id: string;
  path: string;
  container: AssetContainer;
  root: TransformNode;
  meshes: AbstractMesh[];
}

export interface LoadedAnimationSource {
  state: string;
  path: string;
  container: AssetContainer;
  sourceGroup: AnimationGroup;
}

export class AssetLoader {
  public constructor(private readonly scene: Scene) {}

  public static toFileUrl(path: string): string {
    const normalized = path.replace(/\\/g, "/");

    if (normalized.startsWith("/") || normalized.startsWith("./") || normalized.startsWith("../")) {
      return normalized;
    }

    if (/^[a-z]:\//i.test(normalized)) {
      if (typeof window !== "undefined" && /^https?:$/i.test(window.location.protocol)) {
        return encodeURI(`/@fs/${normalized}`);
      }
      return encodeURI(`file:///${normalized}`);
    }

    return normalized;
  }

  public async loadCharacter(id: string, path: string): Promise<LoadedCharacterAsset> {
    const container = await this.loadContainer(path);
    container.addAllToScene();

    const meshes = container.meshes.filter((mesh) => mesh.getTotalVertices() > 0);
    meshes.forEach((mesh) => this.applyHunyuanMaterialFixes(mesh));

    let root = this.ensureRoot(container.rootNodes, `${id}_ROOT`);
    let skeleton: Nullable<Skeleton> = container.skeletons.length ? container.skeletons[0] : null;
    let mainMesh: Nullable<AbstractMesh> = meshes.length ? meshes[0] : null;

    if (!meshes.length) {
      const placeholder = this.createPlaceholderCharacter(id);
      root = placeholder.root;
      skeleton = placeholder.skeleton;
      mainMesh = placeholder.mainMesh;
      container.rootNodes.push(root);
      container.meshes.push(...placeholder.meshes);
    }

    return { id, path, container, root, meshes, skeleton, mainMesh };
  }

  public async loadStaticAsset(id: string, path: string): Promise<LoadedStaticAsset> {
    const container = await this.loadContainer(path);
    container.addAllToScene();

    const meshes = container.meshes.filter((mesh) => mesh.getTotalVertices() > 0);
    meshes.forEach((mesh) => this.applyHunyuanMaterialFixes(mesh));

    let root = this.ensureRoot(container.rootNodes, `${id}_ROOT`);
    if (!meshes.length) {
      const placeholder = this.createPlaceholderStatic(id);
      root = placeholder.root;
      container.rootNodes.push(root);
      container.meshes.push(...placeholder.meshes);
      meshes.push(...placeholder.meshes);
    }
    return { id, path, container, root, meshes };
  }

  public async loadAnimationSource(state: string, path: string): Promise<LoadedAnimationSource> {
    const container = await this.loadContainer(path);

    if (container.animationGroups.length === 0) {
      const empty = new AnimationGroup(`${state}_EMPTY`, this.scene);
      container.animationGroups.push(empty);
    }

    return {
      state,
      path,
      container,
      sourceGroup: container.animationGroups[0],
    };
  }

  public async loadAnimationSources(
    stateMap: Partial<Record<string, string>>,
  ): Promise<Map<string, LoadedAnimationSource>> {
    const entries = Object.entries(stateMap).filter((entry): entry is [string, string] => Boolean(entry[1]));
    const loaded = await Promise.all(entries.map(([state, path]) => this.loadAnimationSource(state, path)));
    const map = new Map<string, LoadedAnimationSource>();
    loaded.forEach((item) => map.set(item.state, item));
    return map;
  }

  public startAmbientAudio(path: string, volume = 0.35): Sound {
    return new Sound("cityAmbience", AssetLoader.toFileUrl(path), this.scene, undefined, {
      autoplay: true,
      loop: true,
      spatialSound: false,
      volume,
    });
  }

  public scaleAssetToHeight(root: TransformNode, meshes: AbstractMesh[], targetHeightMeters: number): void {
    const bounds = this.computeWorldBounds(meshes);
    if (!bounds) {
      return;
    }

    const currentHeight = bounds.max.y - bounds.min.y;
    if (currentHeight <= 0.0001) {
      return;
    }

    const uniformScale = targetHeightMeters / currentHeight;
    root.scaling.scaleInPlace(uniformScale);
  }

  public scaleCharacterToHeight(character: LoadedCharacterAsset, targetHeightMeters: number): void {
    const skeletonHeight = this.computeSkeletonHeight(character.skeleton, character.mainMesh);

    if (skeletonHeight && skeletonHeight > 0.0001) {
      const uniformScale = targetHeightMeters / skeletonHeight;
      character.root.scaling.scaleInPlace(uniformScale);
      return;
    }

    this.scaleAssetToHeight(character.root, character.meshes, targetHeightMeters);
  }

  public alignAssetToGround(root: TransformNode, meshes: AbstractMesh[], groundY = 0): void {
    const bounds = this.computeWorldBounds(meshes);
    if (!bounds) {
      return;
    }

    root.position.y += groundY - bounds.min.y;
  }

  public computeWorldBounds(meshes: AbstractMesh[]): { min: Vector3; max: Vector3 } | null {
    let min: Nullable<Vector3> = null;
    let max: Nullable<Vector3> = null;

    for (const mesh of meshes) {
      if (mesh.getTotalVertices() <= 0) {
        continue;
      }

      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      const meshMin = box.minimumWorld;
      const meshMax = box.maximumWorld;

      if (!min || !max) {
        min = meshMin.clone();
        max = meshMax.clone();
        continue;
      }

      min.minimizeInPlace(meshMin);
      max.maximizeInPlace(meshMax);
    }

    if (!min || !max) {
      return null;
    }

    return { min, max };
  }

  public applyHunyuanMaterialFixes(mesh: AbstractMesh): void {
    if (!mesh.material) {
      return;
    }

    if (mesh.material instanceof MultiMaterial) {
      mesh.material.subMaterials.forEach((sub) => this.patchMaterial(sub));
      return;
    }

    this.patchMaterial(mesh.material);
  }

  public static findHeadBoneName(skeleton: Nullable<Skeleton>): string | undefined {
    if (!skeleton) {
      return undefined;
    }

    const preferred = skeleton.bones.find((bone) => /head/i.test(bone.name));
    return preferred?.name;
  }

  public static retargetAnimationGroup(
    sourceGroup: AnimationGroup,
    targetRoot: TransformNode,
    targetSkeleton: Nullable<Skeleton>,
    targetNodeFallback: Nullable<Node> = null,
  ): AnimationGroup {
    const nodeLookup = AssetLoader.buildNodeLookup(targetRoot);
    const boneLookup = new Map<string, Bone>();
    const linkedNodeLookup = new Map<string, TransformNode>();

    if (targetSkeleton) {
      for (const bone of targetSkeleton.bones) {
        const normalized = AssetLoader.normalizeName(bone.name);
        boneLookup.set(normalized, bone);
        const linkedNode = bone.getTransformNode();
        if (linkedNode) {
          linkedNodeLookup.set(normalized, linkedNode);
        }
      }
    }

    const converted = sourceGroup.clone(
      `${sourceGroup.name}_RETARGET`,
      (oldTarget) => {
        if (!oldTarget) {
          return targetNodeFallback;
        }

        if (oldTarget instanceof Bone) {
          const match = boneLookup.get(AssetLoader.normalizeName(oldTarget.name));
          return match ?? null;
        }

        const name = (oldTarget as Node).name;
        if (typeof name !== "string") {
          return null;
        }

        const normalized = AssetLoader.normalizeName(name);
        const byLinkedNode = linkedNodeLookup.get(normalized);
        if (byLinkedNode) {
          return byLinkedNode;
        }

        const byNode = nodeLookup.get(normalized);
        if (byNode) {
          return byNode;
        }

        const byBone = boneLookup.get(normalized);
        if (byBone) {
          return byBone;
        }

        if (AssetLoader.looksLikeRootMotionName(name)) {
          const byNode = nodeLookup.get(normalized);
          if (byNode) {
            return byNode;
          }
          return targetNodeFallback;
        }

        return null;
      },
      true,
      true,
    );

    if (!converted) {
      throw new Error(`Failed to retarget animation group ${sourceGroup.name}`);
    }

    const orphanedTracks = converted.targetedAnimations.filter((track) => !track.target);
    for (const track of orphanedTracks) {
      converted.removeTargetedAnimation(track.animation);
    }

    converted.enableBlending = true;
    return converted;
  }

  private async loadContainer(path: string): Promise<AssetContainer> {
    try {
      return await SceneLoader.LoadAssetContainerAsync("", AssetLoader.toFileUrl(path), this.scene);
    } catch (error) {
      console.warn("AssetLoader: failed to load asset, using placeholder:", path, error);
      return new AssetContainer(this.scene);
    }
  }

  private ensureRoot(rootNodes: Node[], fallbackName: string): TransformNode {
    if (rootNodes.length === 1 && rootNodes[0] instanceof TransformNode) {
      return rootNodes[0];
    }

    const syntheticRoot = new TransformNode(fallbackName, this.scene);
    for (const node of rootNodes) {
      node.parent = syntheticRoot;
    }
    return syntheticRoot;
  }

  private createPlaceholderCharacter(id: string): {
    root: TransformNode;
    meshes: AbstractMesh[];
    skeleton: Nullable<Skeleton>;
    mainMesh: Nullable<AbstractMesh>;
  } {
    const root = new TransformNode(`${id}_PLACEHOLDER_ROOT`, this.scene);

    const body = MeshBuilder.CreateCapsule(
      `${id}_PLACEHOLDER_BODY`,
      { height: 1.8, radius: 0.32 },
      this.scene,
    );
    body.parent = root;
    body.position.y = 0.9;
    body.isPickable = false;
    body.checkCollisions = false;

    const mat = new StandardMaterial(`${id}_PLACEHOLDER_MAT`, this.scene);
    mat.diffuseColor = new Color3(0.7, 0.78, 0.9);
    mat.specularColor = new Color3(0.04, 0.04, 0.05);
    body.material = mat;

    return { root, meshes: [body], skeleton: null, mainMesh: body };
  }

  private createPlaceholderStatic(id: string): { root: TransformNode; meshes: AbstractMesh[] } {
    const root = new TransformNode(`${id}_PLACEHOLDER_ROOT`, this.scene);

    const mesh = MeshBuilder.CreateBox(`${id}_PLACEHOLDER`, { size: 2.5 }, this.scene);
    mesh.parent = root;
    mesh.position.y = 1.25;
    mesh.isPickable = true;
    mesh.checkCollisions = true;

    const mat = new StandardMaterial(`${id}_PLACEHOLDER_MAT`, this.scene);
    mat.diffuseColor = new Color3(0.22, 0.25, 0.28);
    mat.specularColor = new Color3(0.02, 0.02, 0.02);
    mesh.material = mat;

    return { root, meshes: [mesh] };
  }

  private computeSkeletonHeight(
    skeleton: Nullable<Skeleton>,
    referenceMesh: Nullable<AbstractMesh>,
  ): number | null {
    if (!skeleton || skeleton.bones.length === 0) {
      return null;
    }

    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const bone of skeleton.bones) {
      const position = referenceMesh ? bone.getAbsolutePosition(referenceMesh) : bone.getAbsolutePosition();
      minY = Math.min(minY, position.y);
      maxY = Math.max(maxY, position.y);
    }

    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
      return null;
    }

    return maxY - minY;
  }

  private patchMaterial(material: Nullable<Material>): void {
    if (!material) {
      return;
    }

    const anyMaterial = material as unknown as {
      metalness?: number;
      metallic?: number;
      roughness?: number;
      [key: string]: unknown;
    };

    const metalness =
      typeof anyMaterial.metalness === "number"
        ? anyMaterial.metalness
        : typeof anyMaterial.metallic === "number"
          ? anyMaterial.metallic
          : undefined;

    if (typeof metalness === "number" && metalness > 0.7) {
      anyMaterial.metalness = 0.1;
      anyMaterial.metallic = 0.1;
      anyMaterial.roughness = 0.6;

      if (material instanceof PBRMaterial) {
        material.metallic = 0.1;
        material.roughness = 0.6;
      }
    }

    this.forceFlipY(material);
  }

  private forceFlipY(material: Material): void {
    const textureProps = [
      "albedoTexture",
      "ambientTexture",
      "bumpTexture",
      "detailMap",
      "diffuseTexture",
      "emissiveTexture",
      "lightmapTexture",
      "metallicTexture",
      "opacityTexture",
      "reflectionTexture",
      "reflectivityTexture",
      "refractionTexture",
      "specularTexture",
    ];

    const maybeMaterial = material as unknown as Record<string, unknown>;

    for (const prop of textureProps) {
      const value = maybeMaterial[prop];
      if (value instanceof BaseTexture) {
        const tex = value as unknown as { flipY?: boolean };
        if (typeof tex.flipY === "boolean") {
          tex.flipY = false;
        }
      }
    }

    if (material instanceof StandardMaterial) {
      if (material.diffuseTexture) {
        const tex = material.diffuseTexture as unknown as { flipY?: boolean };
        if (typeof tex.flipY === "boolean") {
          tex.flipY = false;
        }
      }
      if (material.bumpTexture) {
        const tex = material.bumpTexture as unknown as { flipY?: boolean };
        if (typeof tex.flipY === "boolean") {
          tex.flipY = false;
        }
      }
    }
  }

  private static buildNodeLookup(root: TransformNode): Map<string, Node> {
    const lookup = new Map<string, Node>();
    lookup.set(AssetLoader.normalizeName(root.name), root);

    for (const node of root.getDescendants(false)) {
      if ("name" in node && typeof node.name === "string") {
        lookup.set(AssetLoader.normalizeName(node.name), node);
      }
    }

    return lookup;
  }

  private static normalizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/^mixamorig[:._-]?/i, "")
      .replace(/[\s._-]+/g, "");
  }

  private static looksLikeRootMotionName(name: string): boolean {
    const normalized = AssetLoader.normalizeName(name);
    return (
      normalized === "root" ||
      normalized === "armature" ||
      normalized === "hips" ||
      normalized === "pelvis" ||
      normalized.endsWith("root")
    );
  }
}

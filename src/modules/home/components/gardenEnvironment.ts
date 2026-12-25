import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { createPbrLibrary, type PbrUpgradeHandle } from './pbrMaterials'

export interface GardenEnvironmentConfig {
  groundY: number
  maxAniso?: number
  manager?: THREE.LoadingManager
  pbr?: PbrUpgradeHandle
  onAssetError?: (url: string, err: unknown) => void
}

export interface GardenEnvironmentOptions {
  terrainVisible: boolean
  grassColor: string
  grassRoughness: number
  grassRepeat: number
  roadVisible: boolean
  roadColor: string
  treesVisible: boolean
  bigTreesVisible: boolean
  palmsVisible: boolean
  islandTreesVisible: boolean
  smallTreesVisible: boolean
  treesScale: number
  treesTint: string
  shrubsVisible: boolean
  shrubsScale: number
  fernsVisible: boolean
  potsVisible: boolean
  diyasVisible: boolean
  diyaIntensity: number
}

export interface GardenEnvironmentHandle {
  cull: (camera: THREE.Camera, sun: THREE.DirectionalLight, fill: THREE.DirectionalLight) => void
  update: (time: number) => void
  setOptions: (opts: Partial<GardenEnvironmentOptions>) => void
  dispose: () => void
}

/** Deterministic PRNG so forest scatter stays reproducible across reloads. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Sun azimuth direction matching settled visible Three.js Sky sun `(72.5, 25.2, -46.2)`. */
const SUN_ANGLE = Math.atan2(-46.2, 72.5)

/**
 * Shared height function for both the rolling horizon terrain mesh and tree grounding.
 * Flat (`0.0`) inside `R <= 62m` so the GLB lawn, road, and near garden sit completely flush;
 * gently rises into rolling tropical hills toward the atmospheric horizon (`R = 62..260m`).
 */
function sampleTerrainHeight(x: number, z: number, groundY: number): number {
  const r = Math.hypot(x, z)
  if (r <= 72) return groundY - 0.015
  const ramp = THREE.MathUtils.smoothstep(r, 72, 235)
  const angle = Math.atan2(z, x)
  let dSun = Math.abs(angle - SUN_ANGLE)
  if (dSun > Math.PI) dSun = Math.PI * 2 - dSun
  // Keep a gentle saddle valley along the sun ray so the rising sun clears the hills cleanly.
  const sunSaddle = THREE.MathUtils.lerp(0.32, 1.0, THREE.MathUtils.smoothstep(dSun, 0.14, 0.58))
  const wave =
    Math.sin(x * 0.017 + 0.6) * Math.cos(z * 0.015 - 0.4) * 5.2 +
    Math.sin(x * 0.031 - z * 0.024) * 2.4 +
    Math.cos(r * 0.022) * 1.4 +
    4.6
  return groundY - 0.015 + Math.max(0, wave) * ramp * sunSaddle
}

/** Distance from point (px, pz) to line segment (ax, az)-(bx, bz). */
function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax
  const vz = bz - az
  const lenSq = vx * vx + vz * vz
  const t = lenSq > 0 ? THREE.MathUtils.clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1) : 0
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t))
}

/**
 * Real ready-made distant mountain range (Innerscene "Mountain range", CC0 public domain,
 * `/models/mountain-range.glb`, 6 km painted alpine terrain) repeated in a ring around
 * the estate beyond the procedural terrain plane so the horizon reads as real mountains.
 */
const MOUNTAIN_ASSET_URL = '/models/mountain-range.glb'
// Closer, taller alpine ring enclosing the horizon while keeping foothills >= 150m from estate
// and the optical sun corridor (azimuth ~327°, elev 16.7°) cleanly above Tile 7's ridge.
const MOUNTAIN_TILES: Array<{ ang: number; mid: number; scale: number }> = [
  { ang: 0.15, mid: 515, scale: 0.128 },
  { ang: 0.94, mid: 525, scale: 0.132 },
  { ang: 1.72, mid: 505, scale: 0.126 },
  { ang: 2.51, mid: 530, scale: 0.134 },
  { ang: 3.29, mid: 515, scale: 0.128 },
  { ang: 4.08, mid: 520, scale: 0.124 },
  { ang: 4.86, mid: 495, scale: 0.134 },
  { ang: 5.65, mid: 520, scale: 0.118 },
]

interface FloraPrototype {
  name: string
  parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }>
  localScale: THREE.Vector3
  bottomY: number
}

/**
 * Extracts real sculpted multi-primitive botanical prototypes directly from `gltfRoot`,
 * preserving their exact GLB geometries, wind-patched PBR materials, and world proportions.
 */
function extractPrototype(gltfRoot: THREE.Object3D, nodeName: string): FloraPrototype | null {
  gltfRoot.updateWorldMatrix(true, true)
  let target: THREE.Object3D | null = null
  // The source GLB duplicates meshes with Blender-style suffixes ("Big tree.003"),
  // so prefer an exact name match and otherwise fall back to the base name.
  gltfRoot.traverse((o) => {
    if (!target && o.name === nodeName) target = o
  })
  if (!target) {
    // GLTFLoader sanitises node names ('Big tree' -> 'Big_tree') and the source GLB
    // duplicates meshes with suffixes ('Big_tree.003'), so match on a normalised key.
    const norm = (n: string) => n.replace(/\.\d+$/, '').replace(/[\s_]+/g, ' ').trim().toLowerCase()
    const want = norm(nodeName)
    gltfRoot.traverse((o) => {
      if (!target && norm(o.name) === want) target = o
    })
  }
  if (!target) return null
  const found: THREE.Object3D = target

  const parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material }> = []
  const invTarget = new THREE.Matrix4().copy(found.matrixWorld).invert()
  const relMat = new THREE.Matrix4()
  const worldScale = new THREE.Vector3()
  found.getWorldScale(worldScale)

  let minY = Infinity
  found.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const geo = child.geometry
    const mat = Array.isArray(child.material) ? child.material[0] : child.material
    if (!geo || !mat) return
    parts.push({ geometry: geo, material: mat })

    if (!geo.boundingBox) geo.computeBoundingBox()
    if (geo.boundingBox) {
      relMat.multiplyMatrices(invTarget, child.matrixWorld)
      const bb = geo.boundingBox.clone().applyMatrix4(relMat)
      if (bb.min.y < minY) minY = bb.min.y
    }
  })

  if (parts.length === 0) return null
  return {
    name: nodeName,
    parts,
    localScale: worldScale,
    bottomY: Number.isFinite(minY) ? minY : 0,
  }
}

interface Placement {
  x: number
  y: number
  z: number
  yaw: number
  sx: number
  sy: number
  sz: number
}

function createRealInstancedGroup(
  parent: THREE.Group,
  proto: FloraPrototype,
  placements: Placement[],
  castShadow: boolean,
  trackInst: (m: THREE.InstancedMesh) => THREE.InstancedMesh,
  outMeshes?: THREE.InstancedMesh[],
): THREE.InstancedMesh[] {
  if (placements.length === 0) return []
  const dummy = new THREE.Object3D()
  const created: THREE.InstancedMesh[] = []

  for (const part of proto.parts) {
    const im = trackInst(new THREE.InstancedMesh(part.geometry, part.material, placements.length))
    im.castShadow = castShadow
    im.receiveShadow = true
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i]
      const sy = proto.localScale.y * p.sy
      dummy.position.set(p.x, p.y - proto.bottomY * sy, p.z)
      dummy.rotation.set(0, p.yaw, 0)
      dummy.scale.set(
        proto.localScale.x * p.sx,
        sy,
        proto.localScale.z * p.sz,
      )
      dummy.updateMatrix()
      im.setMatrixAt(i, dummy.matrix)
    }
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    parent.add(im)
    created.push(im)
    if (outMeshes) outMeshes.push(im)
  }
  return created
}

function rescaleInstancedGroup(
  meshes: THREE.InstancedMesh[],
  proto: FloraPrototype | null,
  placements: Placement[],
  scaleMul: number,
): void {
  if (!proto || meshes.length === 0 || placements.length === 0) return
  const dummy = new THREE.Object3D()
  for (const im of meshes) {
    im.count = placements.length
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i]
      const sy = proto.localScale.y * p.sy * scaleMul
      dummy.position.set(p.x, p.y - proto.bottomY * sy, p.z)
      dummy.rotation.set(0, p.yaw, 0)
      dummy.scale.set(
        proto.localScale.x * p.sx * scaleMul,
        sy,
        proto.localScale.z * p.sz * scaleMul,
      )
      dummy.updateMatrix()
      im.setMatrixAt(i, dummy.matrix)
    }
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
  }
}

export function createGardenEnvironment(
  scene: THREE.Scene,
  gltfRoot: THREE.Object3D,
  _windTime: { value: number },
  cfg: GardenEnvironmentConfig,
): GardenEnvironmentHandle {
  const groundY = cfg.groundY
  const aniso = Math.max(1, Math.min(8, cfg.maxAniso ?? 4))
  const ownsPbr = !cfg.pbr
  const pbr = cfg.pbr ?? createPbrLibrary(aniso, cfg.manager)

  const group = new THREE.Group()
  group.name = 'aarambika-garden-env'
  scene.add(group)

  let disposed = false
  const ownGeos: THREE.BufferGeometry[] = []
  const ownMats: THREE.Material[] = []
  const ownClones: THREE.Texture[] = []
  const instanced: THREE.InstancedMesh[] = []

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownGeos.push(g)
    return g
  }
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownMats.push(m)
    return m
  }
  const trackInst = (m: THREE.InstancedMesh): THREE.InstancedMesh => {
    instanced.push(m)
    return m
  }
  const tiledClone = (src: THREE.Texture, rx: number, ry: number): THREE.Texture => {
    const tex = src.clone()
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(rx, ry)
    tex.anisotropy = aniso
    if (tex.image) tex.needsUpdate = true
    ownClones.push(tex)
    return tex
  }

  // ==================== 1. Seamless Rolling Horizon Terrain (Unified with GLB Lawn Grass PBR) ====================
  const grassSet = pbr.getSet('grass')
  let lawn: THREE.MeshStandardMaterial | undefined
  gltfRoot.traverse((o) => {
    if (lawn || !(o instanceof THREE.Mesh)) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    lawn = mats.find(m => m instanceof THREE.MeshStandardMaterial && m.name === 'Lawn grass' && m.map)
  })

  const terrainGeo = trackGeo(new THREE.PlaneGeometry(840, 840, 128, 128))
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCol = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i)
    const z = tPos.getZ(i)
    const r = Math.hypot(x, z)
    tPos.setY(i, sampleTerrainHeight(x, z, groundY))
    // Subtle lush emerald variation that fades to exact 1.0 across the GLB lawn boundary so no seam shows.
    const patchFade = THREE.MathUtils.smoothstep(r, 56, 115)
    const patch =
      (Math.sin(x * 0.043 + 1.7) * Math.cos(z * 0.037 - 0.8) * 0.5 +
        Math.sin(x * 0.11 - z * 0.07 + 0.3) * 0.25 +
        Math.sin(x * 0.019 + z * 0.021) * 0.25) *
      patchFade
    const lum = 0.94 + patch * 0.06
    const tintR = lum * (1 - patch * 0.02)
    const tintG = lum * (1 + patch * 0.02)
    const tintB = lum * (1 - patch * 0.01)
    tCol[i * 3] = THREE.MathUtils.lerp(1.0, tintR, patchFade)
    tCol[i * 3 + 1] = THREE.MathUtils.lerp(1.0, tintG, patchFade)
    tCol[i * 3 + 2] = THREE.MathUtils.lerp(1.0, tintB, patchFade)
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3))
  // Compute normals strictly from the smooth rolling terrain BEFORE the hidden interior tuck
  // so no artificial bevel crease catches sunlight along the GLB lawn perimeter.
  terrainGeo.computeVertexNormals()
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i)
    const z = tPos.getZ(i)
    const tx = THREE.MathUtils.smoothstep(49 - Math.abs(x + 0.75), 0, 12)
    const tz = THREE.MathUtils.smoothstep(38 - Math.abs(z - 4.25), 0, 12)
    const tuck = tx * tz
    if (tuck > 0) tPos.setY(i, tPos.getY(i) - 0.04 * tuck)
  }
  tPos.needsUpdate = true

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      // Neutral base; FacadeExperience tints terrain + GLB lawn together with `grassColor`.
      color: '#ffffff',
      vertexColors: true,
      map: tiledClone(lawn?.map ?? grassSet.map, 200, 200),
      normalMap: tiledClone(lawn?.normalMap ?? grassSet.normalMap, 200, 200),
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: tiledClone(lawn?.roughnessMap ?? grassSet.roughnessMap, 200, 200),
      roughness: 1.0,
      metalness: 0,
      envMapIntensity: 0.42,
    }),
  )
  // Dual-scale rotated world-space blend: matches GLB lawn's ~2.05m tile 1:1 near the border
  // and blends rotated macro samples far out to eliminate visible tiling grids and moiré.
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = _windTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrainWorldPos;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vTerrainWorldPos;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 tDetailUv = vTerrainWorldPos.xz / 2.05;
          vec2 tMacroUv = mat2(0.8, -0.6, 0.6, 0.8) * (vTerrainWorldPos.xz / 14.5) + vec2(0.37, 0.19);
          vec2 tFarUv = mat2(-0.5, -0.866, 0.866, -0.5) * (vTerrainWorldPos.xz / 37.0) + vec2(0.11, 0.63);
          float tDist = length(vTerrainWorldPos.xz);
          vec3 tDetail = texture2D(map, tDetailUv).rgb;
          vec3 tMacro = texture2D(map, tMacroUv).rgb;
          vec3 tFar = texture2D(map, tFarUv).rgb;
          vec3 tGrass = mix(tDetail, tMacro, smoothstep(42.0, 125.0, tDist) * 0.48);
          tGrass = mix(tGrass, tFar, smoothstep(95.0, 260.0, tDist) * 0.32);
          float outerFade = smoothstep(55.0, 150.0, tDist);
          float sunSide = clamp(dot(normalize(vTerrainWorldPos.xz + vec2(0.001)), normalize(vec2(74.0, -48.0))) * 0.5 + 0.5, 0.0, 1.0);
          float coolTint = outerFade * mix(0.45, 1.0, sunSide);
          tGrass *= mix(vec3(1.0), vec3(0.76, 0.88, 0.82), coolTint);
          float gPulse = max(0.0, sin(vTerrainWorldPos.x * 0.06 + vTerrainWorldPos.z * 0.045 + uTime * 0.45));
          float gGust = gPulse * gPulse * gPulse;
          tGrass *= 0.96 + gGust * 0.085;
          diffuseColor.rgb *= tGrass;
        #endif`,
      )
  }
  terrainMat.customProgramCacheKey = () => 'terrain-grass-dual-v3'
  const terrain = new THREE.Mesh(terrainGeo, terrainMat)
  terrain.receiveShadow = true
  group.add(terrain)

  // Real ready-made alpine mountain range ring beyond the terrain plane (CC0 GLB,
  // lit with its baked normal map and soft aerial fill so ridges catch sunrise relief).
  const mountainsGroup = new THREE.Group()
  mountainsGroup.name = 'aarambika-mountain-range'
  group.add(mountainsGroup)
  // A sphere around an entire ridge often contains the camera. Test its
  // local box instead. These static background tiles cast no shadows.
  const projectionView = new THREE.Matrix4()
  const localClip = new THREE.Matrix4()
  const frustum = new THREE.Frustum()
  const cull = (camera: THREE.Camera, sun: THREE.DirectionalLight, fill: THREE.DirectionalLight) => {
    camera.updateMatrixWorld()
    projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projectionView)
    // A plant outside the shot can still cast a visible shadow.
    for (const light of [sun, fill]) {
      if (light.castShadow && (light.shadow.autoUpdate || light.shadow.needsUpdate)) {
        light.updateMatrixWorld()
        light.shadow.updateMatrices(light)
      }
    }
    for (const batch of plants) batch(frustum, sun, fill)
    if (!mountainsGroup.visible) return
    for (const tile of mountainsGroup.children) {
      frustum.setFromProjectionMatrix(localClip.multiplyMatrices(projectionView, tile.matrixWorld))
      for (const part of tile.children) {
        if (part instanceof THREE.Mesh) part.visible = frustum.intersectsBox(part.geometry.boundingBox)
      }
    }
  }
  const mountainRng = mulberry32(7741)
  new GLTFLoader(cfg.manager)
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(MOUNTAIN_ASSET_URL)
    .then((gltf) => {
      if (disposed) {
        gltf.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          o.geometry.dispose()
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose()
        })
        return
      }
      gltf.scene.updateMatrixWorld(true)
      // Reuse GLB geometry & normal map with a lit fog-free PBR material + soft emissive lift
      // so shadowed flanks keep atmospheric depth instead of crushing black.
      const paintedCache = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>()
      const parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }> = []
      gltf.scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const src = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial
        let painted = paintedCache.get(src)
        if (!painted) {
          const tint = src.color ? src.color.clone() : new THREE.Color('#ffffff')
          tint.setRGB(tint.r * 1.04, tint.g * 1.03, tint.b * 0.98)
          painted = trackMat(
            new THREE.MeshStandardMaterial({
              map: src.map ?? null,
              normalMap: src.normalMap ?? null,
              normalScale: new THREE.Vector2(1.0, 1.0),
              color: tint,
              emissive: new THREE.Color('#cfc9be'),
              emissiveMap: src.map ?? null,
              emissiveIntensity: 0.34,
              roughness: 0.95,
              metalness: 0,
              envMapIntensity: 0.65,
              side: THREE.FrontSide,
              fog: false,
              toneMapped: true,
            }),
          )
          paintedCache.set(src, painted)
          for (const tex of [src.map, src.normalMap, src.roughnessMap, src.metalnessMap, src.aoMap]) {
            if (tex) ownClones.push(tex)
          }
          ownMats.push(src)
        }
        if (!ownGeos.includes(o.geometry)) ownGeos.push(o.geometry)
        o.geometry.computeBoundingBox()
        parts.push({ geometry: o.geometry, material: painted })
      })
      // Arrange full 6 km tiles in a ring so crest lines run around the horizon; lower baseY
      // keeps the flat skirt safely buried beneath the terrain plane with zero z-fighting.
      const baseY = groundY - 24
      MOUNTAIN_TILES.forEach((tile, i) => {
        const holder = new THREE.Group()
        for (const part of parts) {
          const mesh = new THREE.Mesh(part.geometry, part.material)
          mesh.matrixAutoUpdate = false
          holder.add(mesh)
        }
        const r = tile.mid + (mountainRng() - 0.5) * 40
        const s = tile.scale * (0.96 + mountainRng() * 0.08)
        holder.scale.setScalar(s)
        holder.position.set(Math.cos(tile.ang) * r, baseY, Math.sin(tile.ang) * r)
        // Alternate tiles are turned half a turn so the repeated range never reads as a clone.
        const flip = i % 2 === 1 ? Math.PI : 0
        holder.rotation.y = -(tile.ang + Math.PI / 2) + flip + (mountainRng() - 0.5) * 0.16
        holder.updateMatrixWorld(true)
        holder.traverse((o) => {
          if (o instanceof THREE.Mesh) o.updateMatrix()
        })
        mountainsGroup.add(holder)
      })
    })
    .catch((err) => cfg.onAssetError?.(MOUNTAIN_ASSET_URL, err))

  // Extend the GLB road strip smoothly left & right, conforming to terrain height so hills never bury it.
  const roadSet = pbr.getSet('cobblestone')
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4f5252',
      map: tiledClone(roadSet.map, 18, 1),
      normalMap: tiledClone(roadSet.normalMap, 18, 1),
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: tiledClone(roadSet.roughnessMap, 18, 1),
      roughness: 1.0,
      metalness: 0,
      envMapIntensity: 0.45,
    }),
  )
  const buildRoadStrip = (centerX: number, centerZ: number) => {
    const geo = trackGeo(new THREE.PlaneGeometry(118, 1.15, 32, 1))
    geo.rotateX(-Math.PI / 2)
    const rPos = geo.attributes.position
    for (let i = 0; i < rPos.count; i++) {
      const wx = rPos.getX(i) + centerX
      const wz = rPos.getZ(i) + centerZ
      const wy = Math.max(groundY + 0.025, sampleTerrainHeight(wx, wz, groundY) + 0.04)
      rPos.setY(i, wy)
    }
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, roadMat)
    mesh.position.set(centerX, 0, centerZ)
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const leftRoad = buildRoadStrip(-111.5, 14.585)
  const rightRoad = buildRoadStrip(110.2, 14.585)

  // ==================== 2. Real Sculpted Flora Instanced from aarambika-concept.glb ====================
  const rng = mulberry32(20260425)

  const protoBigTree = extractPrototype(gltfRoot, 'Big tree')
  const protoPalm = extractPrototype(gltfRoot, 'Coconut palm')
  const protoIslandTree = extractPrototype(gltfRoot, 'Island tree')
  const protoSmallTree = extractPrototype(gltfRoot, 'Tree small')
  const protoShrub02 = extractPrototype(gltfRoot, 'shrub_02')
  const protoShrub03 = extractPrototype(gltfRoot, 'shrub_03')
  const protoSorrel = extractPrototype(gltfRoot, 'shrub_sorrel_01')
  const protoTropical = extractPrototype(gltfRoot, 'Tropical plant')
  const protoGrassBermuda = extractPrototype(gltfRoot, 'grass_bermuda_01')
  const protoGrassMedium = extractPrototype(gltfRoot, 'grass_medium_02')

  const isTreeSafe = (x: number, z: number, minPad = 0): boolean => {
    // Keep pavilion & stone pavers apron completely clear.
    if (x > -15.5 - minPad && x < 11.2 + minPad && z > -6.5 - minPad && z < 16.5 + minPad) {
      return false
    }
    // Keep the road corridor completely clear.
    if (z > 12.6 - minPad && z < 16.8 + minPad) return false
    // Avoid stacking right on top of the GLB's existing sculpted vegetation core.
    if (x > -20.2 && x < 24.8 && z > -13.2 && z < 14.2) return false
    // Keep aerial camera descent corridor clear (from pulled-back [-21,56] down to settled [-12.6,19.5]).
    if (distToSegment(x, z, -21, 56, -12.6, 19.5) < 6.8 + minPad) return false
    // Keep settled hero sightline from camera to pavilion/gable crystal clear.
    if (distToSegment(x, z, -12.6, 19.5, -1.5, 6.0) < 6.2 + minPad) return false
    return true
  }

  const sunScaleFactor = (x: number, z: number): number => {
    const ang = Math.atan2(z, x)
    let dSun = Math.abs(ang - SUN_ANGLE)
    if (dSun > Math.PI) dSun = Math.PI * 2 - dSun
    // Lower trees softly inside the sun ray corridor so the real optical sun sits clearly above the treeline.
    return THREE.MathUtils.lerp(0.62, 1.0, THREE.MathUtils.smoothstep(dSun, 0.14, 0.42))
  }

  const bigTreeSpots: Placement[] = []
  const palmSpots: Placement[] = []
  const islandTreeSpots: Placement[] = []
  const smallTreeSpots: Placement[] = []

  // Hand-curated framing groves close around the estate (zero line-of-sight blocking).
  const framingPalms: Array<[number, number, number]> = [
    [-23.5, 8.8, 1.12],
    [-28.2, 4.2, 1.05],
    [-26.8, 21.6, 1.15],
    [-31.4, 24.8, 1.08],
    [-25.4, -12.2, 1.18],
    [-19.8, -16.8, 1.06],
    [27.4, 6.8, 0.86],
    [32.2, 11.2, 0.9],
    [28.6, 18.8, 0.92],
    [35.4, 21.4, 0.96],
    [22.5, -18.4, 1.08],
    [34.0, -9.5, 1.02],
    [-34.5, 8.2, 1.1],
    [-38.2, -6.5, 1.14],
    [40.5, 2.4, 0.98],
    [29.0, 29.5, 0.95],
  ]
  for (const [x, z, s] of framingPalms) {
    const f = sunScaleFactor(x, z) * s
    palmSpots.push({
      x,
      y: sampleTerrainHeight(x, z, groundY),
      z,
      yaw: rng() * Math.PI * 2,
      sx: f,
      sy: f * (0.94 + rng() * 0.16),
      sz: f,
    })
  }

  const framingBigTrees: Array<[number, number, number]> = [
    [-26.4, 10.6, 0.92],
    [-33.0, 2.5, 1.04],
    [-30.8, 20.4, 0.95],
    [-24.2, -16.5, 1.06],
    [-15.2, -21.0, 0.98],
    [-4.0, -24.5, 1.05],
    [9.5, -24.0, 0.88],
    [28.5, 19.6, 0.72],
    [35.5, 11.8, 0.78],
    [22.5, -22.5, 0.94],
    [37.2, -14.0, 0.96],
    [-39.5, -14.5, 1.04],
    [-42.0, 26.5, 0.98],
    [42.5, 24.0, 0.9],
  ]
  for (const [x, z, s] of framingBigTrees) {
    const f = sunScaleFactor(x, z) * s
    bigTreeSpots.push({
      x,
      y: sampleTerrainHeight(x, z, groundY),
      z,
      yaw: rng() * Math.PI * 2,
      sx: f,
      sy: f * (0.92 + rng() * 0.16),
      sz: f,
    })
  }

  // Dense natural tropical forest belt wrapping the estate out to R = 232m.
  // Far scatter relies mostly on the lighter existing GLB broadleaf prototypes so
  // the horizon reads as continuous woodland without exploding the triangle budget.
  let attempts = 0
  const maxAttempts = 13000
  const treeCaps = { big: 84, palm: 340, island: 230, small: 66 }
  const totalScattered = () =>
    bigTreeSpots.length + palmSpots.length + islandTreeSpots.length + smallTreeSpots.length
  const addScatter = (kind: keyof typeof treeCaps, x: number, y: number, z: number, yaw: number, s: number): boolean => {
    const spots = kind === 'big' ? bigTreeSpots
      : kind === 'palm' ? palmSpots
      : kind === 'island' ? islandTreeSpots
      : smallTreeSpots
    if (spots.length >= treeCaps[kind]) return false
    spots.push({ x, y, z, yaw, sx: s, sy: s * (0.9 + rng() * 0.24), sz: s })
    return true
  }
  const nearOrder: Array<Array<keyof typeof treeCaps>> = [
    ['palm', 'island', 'big', 'small'],
    ['island', 'palm', 'big', 'small'],
    ['island', 'big', 'palm', 'small'],
    ['big', 'island', 'palm', 'small'],
    ['small', 'island', 'palm', 'big'],
  ]
  const farOrder: Array<Array<keyof typeof treeCaps>> = [
    ['palm', 'island', 'big'],
    ['palm', 'big', 'island'],
    ['island', 'palm', 'big'],
  ]
  while (attempts < maxAttempts && totalScattered() < 720) {
    attempts++
    // Band 1 packs the forest right beyond the lawn, band 2 builds the mid-distance
    // woodland, band 3 thins into the misted horizon grove.
    const band = rng()
    const r = band < 0.46
      ? 27 + rng() * 78
      : band < 0.8
        ? 105 + rng() * 62
        : 167 + rng() * 80
    const ang = rng() * Math.PI * 2
    const x = Math.cos(ang) * r
    const z = Math.sin(ang) * r
    if (!isTreeSafe(x, z, r < 34 ? 1.0 : 0.0)) continue

    // Keep the close south foreground lawn open so the approach path breathes cleanly.
    if (z > 16.5 && z < 26 && x > -16 && x < 18) continue

    const y = sampleTerrainHeight(x, z, groundY)
    const sf = sunScaleFactor(x, z)
    const yaw = rng() * Math.PI * 2
    const roll = rng()
    // Scale distant trees up so the canopy still reads as a woodland line in the haze.
    const stretch = 1 + THREE.MathUtils.smoothstep(r, 85, 240) * 0.85
    const baseScale = (0.92 + rng() * 0.5) * sf * stretch
    const order = r >= 150
      ? farOrder[Math.floor(roll * farOrder.length)]
      : nearOrder[Math.floor(roll * nearOrder.length)]
    for (const kind of order) {
      if (addScatter(kind, x, y, z, yaw, baseScale)) break
    }
  }

  const bigTreesGroup = new THREE.Group()
  const palmsGroup = new THREE.Group()
  const islandTreesGroup = new THREE.Group()
  const smallTreesGroup = new THREE.Group()
  const shrubsGroup = new THREE.Group()
  const fernsGroup = new THREE.Group()
  const potsGroup = new THREE.Group()
  const diyasGroup = new THREE.Group()
  group.add(
    bigTreesGroup,
    palmsGroup,
    islandTreesGroup,
    smallTreesGroup,
    shrubsGroup,
    fernsGroup,
    potsGroup,
    diyasGroup,
  )

  const bigTreeMeshes: THREE.InstancedMesh[] = []
  const palmMeshes: THREE.InstancedMesh[] = []
  const islandTreeMeshes: THREE.InstancedMesh[] = []
  const smallTreeMeshes: THREE.InstancedMesh[] = []
  const shrub02Meshes: THREE.InstancedMesh[] = []
  const shrub03Meshes: THREE.InstancedMesh[] = []
  const sorrelMeshes: THREE.InstancedMesh[] = []
  const tropicalMeshes: THREE.InstancedMesh[] = []

  if (protoBigTree) createRealInstancedGroup(bigTreesGroup, protoBigTree, bigTreeSpots, true, trackInst, bigTreeMeshes)
  if (protoPalm) createRealInstancedGroup(palmsGroup, protoPalm, palmSpots, true, trackInst, palmMeshes)
  if (protoIslandTree) createRealInstancedGroup(islandTreesGroup, protoIslandTree, islandTreeSpots, true, trackInst, islandTreeMeshes)
  if (protoSmallTree) createRealInstancedGroup(smallTreesGroup, protoSmallTree, smallTreeSpots, true, trackInst, smallTreeMeshes)

  // Real sculpted understory shrubs & tropical plants lining road verges & garden borders.
  const shrub02Spots: Placement[] = []
  const shrub03Spots: Placement[] = []
  const sorrelSpots: Placement[] = []
  const tropicalSpots: Placement[] = []

  const addUnderstory = (x: number, z: number, scale: number) => {
    const y = sampleTerrainHeight(x, z, groundY)
    const yaw = rng() * Math.PI * 2
    const pick = rng()
    const item: Placement = { x, y, z, yaw, sx: scale, sy: scale * (0.88 + rng() * 0.26), sz: scale }
    if (pick < 0.28) shrub02Spots.push(item)
    else if (pick < 0.56) shrub03Spots.push(item)
    else if (pick < 0.8) sorrelSpots.push(item)
    else tropicalSpots.push(item)
  }

  // Organic road-verge beds (left & right of the main entrance).
  for (let i = 0; i < 95; i++) {
    const leftSide = i < 32
    const x = leftSide
      ? THREE.MathUtils.lerp(-38, -19.2, rng())
      : THREE.MathUtils.lerp(3.6, 34, rng())
    const z = THREE.MathUtils.lerp(15.65, 22.8, Math.pow(rng(), 0.7))
    if (distToSegment(x, z, -24, 44, -12.6, 19.5) < 4.5) continue
    addUnderstory(x, z, 0.9 + rng() * 0.65)
  }

  // Scatter a handful around the apron flanks & outer edge of the existing lawn.
  for (const [bx, bz] of [
    [-16.8, 12.6], [-18.2, 11.4], [-14.2, 13.0], [8.8, 12.8], [10.4, 12.1], [12.8, 12.7],
    [-4.8, 16.0], [2.0, 16.0],
  ]) {
    for (let j = 0; j < 2; j++) {
      addUnderstory(bx + (rng() - 0.5) * 2.2, bz + (rng() - 0.5) * 1.4, 0.85 + rng() * 0.45)
    }
  }

  if (protoShrub02) createRealInstancedGroup(shrubsGroup, protoShrub02, shrub02Spots, false, trackInst, shrub02Meshes)
  if (protoShrub03) createRealInstancedGroup(shrubsGroup, protoShrub03, shrub03Spots, false, trackInst, shrub03Meshes)
  if (protoSorrel) createRealInstancedGroup(shrubsGroup, protoSorrel, sorrelSpots, false, trackInst, sorrelMeshes)
  if (protoTropical) createRealInstancedGroup(shrubsGroup, protoTropical, tropicalSpots, false, trackInst, tropicalMeshes)

  // ==================== 2b. Real Meadow Ground Cover (mid-distance grass & scrub) ====================
  // Fills the open terrain between the lawn edge and the forest belt with instanced
  // GLB grass clumps and low scrub, so the middle distance reads as living meadow
  // rather than bare ground. Cheap prototypes only (268–1790 tris per instance).
  const meadowGroup = new THREE.Group()
  meadowGroup.name = 'aarambika-meadow-cover'
  group.add(meadowGroup)
  const meadowGrassSpots: Placement[] = []
  const meadowMediumSpots: Placement[] = []
  const meadowShrubSpots: Placement[] = []
  const meadowSorrelSpots: Placement[] = []
  const meadowCaps = { grass: 1800, medium: 420, shrub: 300, sorrel: 300 }
  const meadowTotal = () =>
    meadowGrassSpots.length + meadowMediumSpots.length + meadowShrubSpots.length + meadowSorrelSpots.length
  let coverAttempts = 0
  while (coverAttempts < 14000 && meadowTotal() < 2820) {
    coverAttempts++
    const band = rng()
    const r = band < 0.55
      ? 28 + rng() * 94
      : band < 0.85
        ? 122 + rng() * 65
        : 187 + rng() * 80
    const ang = rng() * Math.PI * 2
    const x = Math.cos(ang) * r
    const z = Math.sin(ang) * r
    if (!isTreeSafe(x, z, 0.6)) continue
    // Keep the south lawn approach open in the same way as the tree scatter.
    if (z > 16.5 && z < 26 && x > -16 && x < 18) continue
    const y = sampleTerrainHeight(x, z, groundY)
    const yaw = rng() * Math.PI * 2
    // Grow cover toward the horizon so clumps still read at distance.
    const stretch = 1 + THREE.MathUtils.smoothstep(r, 70, 200) * 0.55
    const roll = rng()
    if (roll < 0.64) {
      if (meadowGrassSpots.length >= meadowCaps.grass) continue
      const s = (1.5 + rng() * 1.5) * stretch
      meadowGrassSpots.push({ x, y, z, yaw, sx: s, sy: s * (0.85 + rng() * 0.4), sz: s })
    } else if (roll < 0.78) {
      if (meadowMediumSpots.length >= meadowCaps.medium) continue
      const s = (1.4 + rng() * 1.4) * stretch
      meadowMediumSpots.push({ x, y, z, yaw, sx: s, sy: s * (0.85 + rng() * 0.4), sz: s })
    } else if (roll < 0.9) {
      if (meadowShrubSpots.length >= meadowCaps.shrub) continue
      const s = (2.2 + rng() * 2.6) * stretch
      meadowShrubSpots.push({ x, y, z, yaw, sx: s, sy: s * (0.85 + rng() * 0.35), sz: s })
    } else {
      if (meadowSorrelSpots.length >= meadowCaps.sorrel) continue
      const s = (1.8 + rng() * 2.2) * stretch
      meadowSorrelSpots.push({ x, y, z, yaw, sx: s, sy: s * (0.85 + rng() * 0.35), sz: s })
    }
  }
  const meadowGrassMeshes: THREE.InstancedMesh[] = []
  const meadowMediumMeshes: THREE.InstancedMesh[] = []
  const meadowShrubMeshes: THREE.InstancedMesh[] = []
  const meadowSorrelMeshes: THREE.InstancedMesh[] = []
  if (protoGrassBermuda) createRealInstancedGroup(meadowGroup, protoGrassBermuda, meadowGrassSpots, false, trackInst, meadowGrassMeshes)
  if (protoGrassMedium) createRealInstancedGroup(meadowGroup, protoGrassMedium, meadowMediumSpots, false, trackInst, meadowMediumMeshes)
  if (protoShrub03) createRealInstancedGroup(meadowGroup, protoShrub03, meadowShrubSpots, false, trackInst, meadowShrubMeshes)
  if (protoSorrel) createRealInstancedGroup(meadowGroup, protoSorrel, meadowSorrelSpots, false, trackInst, meadowSorrelMeshes)

  // Snapshot just the static vegetation batches. Props loaded below have their
  // own transforms. Keep the source matrices intact when packing visible rows.
  const plants = instanced.map(mesh => {
    const matrices = mesh.instanceMatrix
    const capacity = matrices.count
    const source = new Float32Array(capacity * 16)
    const bounds = Array.from({ length: capacity }, () => new THREE.Sphere())
    const matrix = new THREE.Matrix4()
    const indices = new Int32Array(capacity).fill(-1)
    let version = -1
    let shadowCount = 0
    let count = 0
    let changed = false
    // Pack casters first. Both passes share one upload, but the shadow
    // pass skips distant plants outside the lights' projection.
    if (mesh.castShadow) {
      mesh.onBeforeShadow = () => { mesh.count = shadowCount }
      mesh.onAfterShadow = () => { mesh.count = count }
    }
    const append = (i: number) => {
      if (indices[count] !== i) {
        indices[count] = i
        matrices.array.set(source.subarray(i * 16, i * 16 + 16), count * 16)
        changed = true
      }
      count++
    }
    const casting = new Uint8Array(capacity)
    matrices.setUsage(THREE.DynamicDrawUsage)
    return (view: THREE.Frustum, sun: THREE.DirectionalLight, fill: THREE.DirectionalLight) => {
      if (!mesh.parent?.visible) return
      // Studio rescaling writes every original placement again.
      if (version !== matrices.version) {
        source.set(matrices.array)
        indices.fill(-1)
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
        for (let i = 0; i < capacity; i++) {
          matrix.fromArray(source, i * 16)
          bounds[i].copy(mesh.geometry.boundingSphere!)
          bounds[i].radius += 0.4 // conservative margin for vertex wind
          bounds[i].applyMatrix4(matrix)
        }
        version = matrices.version
      }
      const shadow = mesh.castShadow && sun.castShadow && (sun.shadow.autoUpdate || sun.shadow.needsUpdate)
      const fillShadow = mesh.castShadow && fill.castShadow && (fill.shadow.autoUpdate || fill.shadow.needsUpdate)
      count = 0
      changed = false
      if (shadow || fillShadow) {
        for (let i = 0; i < capacity; i++) {
          casting[i] = Number((shadow && sun.shadow.getFrustum().intersectsSphere(bounds[i]))
            || (fillShadow && fill.shadow.getFrustum().intersectsSphere(bounds[i])))
          if (casting[i]) append(i)
        }
      }
      shadowCount = count
      for (let i = 0; i < capacity; i++) {
        if (shadowCount && casting[i]) continue
        if (view.intersectsSphere(bounds[i])) append(i)
      }
      mesh.count = count
      if (changed) {
        matrices.needsUpdate = true
        version = matrices.version
      }
    }
  })

  // ==================== 3. Real Downloaded Poly Haven 3D Props (Async GLTF Load) ====================
  const propLoader = new GLTFLoader(cfg.manager)
  const flameMaterials: THREE.MeshStandardMaterial[] = []
  const disposePropScene = (root: THREE.Object3D) => {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      for (const m of mats) {
        for (const v of Object.values(m)) {
          if (v instanceof THREE.Texture) v.dispose()
        }
        m.dispose()
      }
    })
  }

  const potSpots: Array<[number, number, number]> = [
    [-12.2, 13.6, 1.48],
    [7.3, 13.6, 1.48],
    [-5.2, 15.9, 1.32],
    [2.4, 15.9, 1.32],
  ]

  // Load real scanned tropical ferns (used both as ground clusters AND planted inside ceramic pots).
  propLoader.load(
    '/models/props/fern_02/fern_02.gltf',
    (gltf) => {
      if (disposed) {
        disposePropScene(gltf.scene)
        return
      }
      const root = gltf.scene
      root.updateWorldMatrix(true, true)
      const bb = new THREE.Box3().setFromObject(root)
      const bottomY = Number.isFinite(bb.min.y) ? bb.min.y : 0

      // Collect unique mesh parts (fern_02 has 4 rich botanical clump variations).
      const meshes: THREE.Mesh[] = []
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.computeBoundingBox()
          const mat = o.material
          if (mat instanceof THREE.MeshStandardMaterial) {
            if (mat.map) mat.map.anisotropy = aniso
            mat.alphaTest = 0.45
            mat.transparent = false
            mat.depthWrite = true
            mat.side = THREE.DoubleSide
            mat.envMapIntensity = 0.68
            mat.needsUpdate = true
          }
          meshes.push(o)
        }
      })

      const fernPlacements: Placement[] = []
      // Planted lushly inside each ceramic pot rim (`height ~ 0.44m`).
      for (const [px, pz, ps] of potSpots) {
        fernPlacements.push({
          x: px,
          y: groundY + 0.30 * ps,
          z: pz,
          yaw: rng() * Math.PI * 2,
          sx: 0.92 * (ps / 1.48),
          sy: 1.05 * (ps / 1.48),
          sz: 0.92 * (ps / 1.48),
        })
      }
      // Natural fern clusters along garden borders, road verges & flanking framing palms.
      for (let i = 0; i < 42; i++) {
        const left = i < 16
        const x = left
          ? THREE.MathUtils.lerp(-29, -18.8, rng())
          : THREE.MathUtils.lerp(3.2, 24, rng())
        const z = THREE.MathUtils.lerp(15.7, 21.8, rng())
        if (distToSegment(x, z, -24, 44, -12.6, 19.5) < 4.2) continue
        const s = 1.15 + rng() * 0.9
        fernPlacements.push({
          x,
          y: sampleTerrainHeight(x, z, groundY),
          z,
          yaw: rng() * Math.PI * 2,
          sx: s,
          sy: s * (0.9 + rng() * 0.25),
          sz: s,
        })
      }

      const dummy = new THREE.Object3D()
      meshes.forEach((mesh, mIdx) => {
        const subset = fernPlacements.filter((_, idx) => idx % meshes.length === mIdx)
        if (subset.length === 0) return
        const im = trackInst(new THREE.InstancedMesh(mesh.geometry, mesh.material, subset.length))
        im.castShadow = true
        im.receiveShadow = true
        subset.forEach((p, i) => {
          dummy.position.set(p.x, p.y - bottomY * p.sy, p.z)
          dummy.rotation.set(0, p.yaw, 0)
          dummy.scale.set(p.sx, p.sy, p.sz)
          dummy.updateMatrix()
          im.setMatrixAt(i, dummy.matrix)
        })
        im.instanceMatrix.needsUpdate = true
        im.computeBoundingSphere()
        fernsGroup.add(im)
        ownGeos.push(mesh.geometry)
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        ownMats.push(...mats)
      })
    },
    undefined,
    (err) => cfg.onAssetError?.('/models/props/fern_02/fern_02.gltf', err),
  )

  // Load real scanned ceramic planter pots flanking the pavilion apron & arrival entry.
  propLoader.load(
    '/models/props/ceramic_pot/ceramic_pot.gltf',
    (gltf) => {
      if (disposed) {
        disposePropScene(gltf.scene)
        return
      }
      const root = gltf.scene
      root.updateWorldMatrix(true, true)
      const bb = new THREE.Box3().setFromObject(root)
      const bottomY = Number.isFinite(bb.min.y) ? bb.min.y : 0

      let mesh: THREE.Mesh | null = null
      root.traverse((o) => {
        if (!mesh && o instanceof THREE.Mesh) mesh = o
      })
      if (!mesh) return
      const potMesh: THREE.Mesh = mesh
      if (potMesh.material instanceof THREE.MeshStandardMaterial) {
        if (potMesh.material.map) potMesh.material.map.anisotropy = aniso
        potMesh.material.envMapIntensity = 0.72
      }
      const im = trackInst(new THREE.InstancedMesh(potMesh.geometry, potMesh.material, potSpots.length))
      im.castShadow = true
      im.receiveShadow = true
      const dummy = new THREE.Object3D()
      potSpots.forEach(([x, z, s], i) => {
        dummy.position.set(x, groundY - bottomY * s, z)
        dummy.rotation.set(0, i * 0.85, 0)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        im.setMatrixAt(i, dummy.matrix)
      })
      im.instanceMatrix.needsUpdate = true
      im.computeBoundingSphere()
      potsGroup.add(im)
      ownGeos.push(potMesh.geometry)
      const mats = Array.isArray(potMesh.material) ? potMesh.material : [potMesh.material]
      ownMats.push(...mats)
    },
    undefined,
    (err) => cfg.onAssetError?.('/models/props/ceramic_pot/ceramic_pot.gltf', err),
  )

  // Load real scanned brass diya lanterns flanking the apron steps & road approach verge.
  const lanternSpots: Array<[number, number]> = [
    [-10.4, 13.7],
    [5.6, 13.7],
    [-6.2, 15.8],
    [-3.8, 15.8],
    [1.2, 15.8],
    [3.6, 15.8],
  ]

  propLoader.load(
    '/models/props/brass_diya_lantern/brass_diya_lantern.gltf',
    (gltf) => {
      if (disposed) {
        disposePropScene(gltf.scene)
        return
      }
      const root = gltf.scene
      root.updateWorldMatrix(true, true)
      const bb = new THREE.Box3().setFromObject(root)
      const bottomY = Number.isFinite(bb.min.y) ? bb.min.y : 0
      const scale = 2.05

      const parts: Array<{ mesh: THREE.Mesh; rel: THREE.Matrix4 }> = []
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const mat = o.material
        if (mat instanceof THREE.MeshStandardMaterial) {
          if (mat.map) mat.map.anisotropy = aniso
          if (/flame/i.test(mat.name)) {
            mat.emissive.set('#ffaa42')
            mat.emissiveIntensity = 2.35
            flameMaterials.push(mat)
          } else if (/glass/i.test(mat.name)) {
            mat.envMapIntensity = 1.2
          } else {
            mat.envMapIntensity = 1.15
          }
          mat.needsUpdate = true
        }
        parts.push({ mesh: o, rel: o.matrixWorld.clone() })
      })

      const dummy = new THREE.Object3D()
      const instMat = new THREE.Matrix4()
      for (const { mesh, rel } of parts) {
        const im = trackInst(new THREE.InstancedMesh(mesh.geometry, mesh.material, lanternSpots.length))
        im.castShadow = true
        im.receiveShadow = true
        lanternSpots.forEach(([x, z], i) => {
          dummy.position.set(x, groundY - bottomY * scale, z)
          dummy.rotation.set(0, (i % 2 === 0 ? 0.3 : -0.45), 0)
          dummy.scale.setScalar(scale)
          dummy.updateMatrix()
          instMat.multiplyMatrices(dummy.matrix, rel)
          im.setMatrixAt(i, instMat)
        })
        im.instanceMatrix.needsUpdate = true
        im.computeBoundingSphere()
        diyasGroup.add(im)
        ownGeos.push(mesh.geometry)
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        ownMats.push(...mats)
      }
    },
    undefined,
    (err) => cfg.onAssetError?.('/models/props/brass_diya_lantern/brass_diya_lantern.gltf', err),
  )

  let diyaBaseIntensity = 2.3
  let lastTreeScale = 1.0
  let lastShrubScale = 1.0
  let lastTreeTint = '#ffffff'
  let lastGrassRepeat = 68

  const setOptions = (opts: Partial<GardenEnvironmentOptions>) => {
    if (opts.terrainVisible !== undefined) {
      terrain.visible = opts.terrainVisible
      mountainsGroup.visible = opts.terrainVisible
      meadowGroup.visible = opts.terrainVisible
    }
    if (opts.grassColor !== undefined) terrainMat.color.set(opts.grassColor)
    if (opts.grassRoughness !== undefined) terrainMat.roughness = opts.grassRoughness
    if (opts.grassRepeat !== undefined && opts.grassRepeat !== lastGrassRepeat) {
      lastGrassRepeat = opts.grassRepeat
      for (const tex of [terrainMat.map, terrainMat.normalMap, terrainMat.roughnessMap]) {
        if (tex) {
          tex.repeat.set(opts.grassRepeat, opts.grassRepeat)
          if (tex.image) tex.needsUpdate = true
        }
      }
    }
    if (opts.roadVisible !== undefined) {
      leftRoad.visible = opts.roadVisible
      rightRoad.visible = opts.roadVisible
    }
    if (opts.roadColor !== undefined) roadMat.color.set(opts.roadColor)

    const allTrees = opts.treesVisible ?? true
    if (opts.treesVisible !== undefined || opts.bigTreesVisible !== undefined) {
      bigTreesGroup.visible = allTrees && (opts.bigTreesVisible ?? bigTreesGroup.visible)
    }
    if (opts.treesVisible !== undefined || opts.palmsVisible !== undefined) {
      palmsGroup.visible = allTrees && (opts.palmsVisible ?? palmsGroup.visible)
    }
    if (opts.treesVisible !== undefined || opts.islandTreesVisible !== undefined) {
      islandTreesGroup.visible = allTrees && (opts.islandTreesVisible ?? islandTreesGroup.visible)
    }
    if (opts.treesVisible !== undefined || opts.smallTreesVisible !== undefined) {
      smallTreesGroup.visible = allTrees && (opts.smallTreesVisible ?? smallTreesGroup.visible)
    }
    if (opts.shrubsVisible !== undefined) shrubsGroup.visible = opts.shrubsVisible
    if (opts.fernsVisible !== undefined) fernsGroup.visible = opts.fernsVisible
    if (opts.potsVisible !== undefined) potsGroup.visible = opts.potsVisible
    if (opts.diyasVisible !== undefined) diyasGroup.visible = opts.diyasVisible
    if (opts.diyaIntensity !== undefined) diyaBaseIntensity = opts.diyaIntensity

    if (opts.treesScale !== undefined && Math.abs(opts.treesScale - lastTreeScale) > 0.001) {
      lastTreeScale = opts.treesScale
      rescaleInstancedGroup(bigTreeMeshes, protoBigTree, bigTreeSpots, lastTreeScale)
      rescaleInstancedGroup(palmMeshes, protoPalm, palmSpots, lastTreeScale)
      rescaleInstancedGroup(islandTreeMeshes, protoIslandTree, islandTreeSpots, lastTreeScale)
      rescaleInstancedGroup(smallTreeMeshes, protoSmallTree, smallTreeSpots, lastTreeScale)
    }
    if (opts.shrubsScale !== undefined && Math.abs(opts.shrubsScale - lastShrubScale) > 0.001) {
      lastShrubScale = opts.shrubsScale
      rescaleInstancedGroup(shrub02Meshes, protoShrub02, shrub02Spots, lastShrubScale)
      rescaleInstancedGroup(shrub03Meshes, protoShrub03, shrub03Spots, lastShrubScale)
      rescaleInstancedGroup(sorrelMeshes, protoSorrel, sorrelSpots, lastShrubScale)
      rescaleInstancedGroup(tropicalMeshes, protoTropical, tropicalSpots, lastShrubScale)
    }
    if (opts.treesTint !== undefined && opts.treesTint !== lastTreeTint) {
      lastTreeTint = opts.treesTint
      const c = new THREE.Color(opts.treesTint)
      for (const im of [...bigTreeMeshes, ...palmMeshes, ...islandTreeMeshes, ...smallTreeMeshes]) {
        for (let i = 0; i < im.instanceMatrix.count; i++) im.setColorAt(i, c)
        if (im.instanceColor) im.instanceColor.needsUpdate = true
      }
    }
  }

  const update = (time: number) => {
    const flicker = diyaBaseIntensity + Math.sin(time * 3.1) * 0.16 + Math.sin(time * 7.4 + 1.2) * 0.08
    for (const fm of flameMaterials) fm.emissiveIntensity = Math.max(0, flicker)
  }

  const dispose = () => {
    disposed = true
    scene.remove(group)
    for (const im of instanced) im.dispose()
    for (const g of ownGeos) g.dispose()
    for (const m of ownMats) m.dispose()
    for (const t of ownClones) t.dispose()
    if (ownsPbr) pbr.dispose()
  }

  return { update, cull, setOptions, dispose }
}

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { createPbrLibrary, type PbrUpgradeHandle } from './pbrMaterials'

export interface GardenEnvironmentConfig {
  groundY: number
  maxAniso?: number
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
  if (r <= 62) return groundY - 0.05
  const ramp = THREE.MathUtils.smoothstep(r, 62, 185)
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
  return groundY - 0.05 + Math.max(0, wave) * ramp * sunSaddle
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

interface MountainRingSpec {
  radius: number
  depth: number
  peakHeight: number
  baseY: number
  seed: number
  baseColor: string
  peakColor: string
  segments?: number
  rows?: number
}

/**
 * Procedural distant mountain ring (polar heightfield) built purely from geometry —
 * no external assets. Heights peak along the ring's mid-radius with deterministic
 * ridged silhouettes and a lower pass along the sunrise azimuth so the sun stays visible.
 */
function createMountainRingGeometry(spec: MountainRingSpec): THREE.BufferGeometry {
  const segments = spec.segments ?? 256
  const rows = spec.rows ?? 12
  const rnd = mulberry32(spec.seed)
  // Rounded peaks around the ring give natural overlapping ridge lines instead of
  // spiky cusps; a couple of low, wide bumps keep the saddles from looking empty.
  const peaks: Array<{ ang: number; width: number; amp: number }> = []
  for (let i = 0; i < 22; i++) {
    peaks.push({
      ang: (i / 22) * Math.PI * 2 + (rnd() - 0.5) * 0.24,
      width: 0.1 + rnd() * 0.17,
      amp: 0.45 + rnd() * 0.55,
    })
  }
  const heightFactor = (ang: number): number => {
    let v = 0.16 + 0.08 * Math.sin(ang * 3 + spec.seed) + 0.04 * Math.sin(ang * 7 - spec.seed * 0.5)
    for (const p of peaks) {
      let d = Math.abs(ang - p.ang)
      if (d > Math.PI) d = Math.PI * 2 - d
      const g = Math.exp(-(d * d) / (2 * p.width * p.width))
      if (g * p.amp > v) v = g * p.amp
    }
    let dSun = Math.abs(ang - SUN_ANGLE)
    if (dSun > Math.PI) dSun = Math.PI * 2 - dSun
    const sunPass = THREE.MathUtils.lerp(0.16, 1.0, THREE.MathUtils.smoothstep(dSun, 0.18, 0.66))
    return Math.min(1, v) * sunPass
  }

  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const baseC = new THREE.Color(spec.baseColor)
  const peakC = new THREE.Color(spec.peakColor)
  const sunC = new THREE.Color('#f0c896')
  const c = new THREE.Color()
  const cols = segments + 1
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const radial = spec.radius + (t - 0.5) * spec.depth
    // Skew the crest slightly toward the outer edge so the inner slope is a long,
    // readable rise from the forest belt instead of a wall.
    const crestT = Math.pow(t, 0.82)
    const ridge = Math.pow(Math.sin(Math.PI * crestT), 1.15)
    for (let col = 0; col < cols; col++) {
      const ang = (col / segments) * Math.PI * 2
      const detail = 0.93 + 0.07 * Math.sin(ang * 17 + t * 4.1 + spec.seed * 0.001)
      const h = spec.peakHeight * heightFactor(ang) * ridge * detail
      positions.push(Math.cos(ang) * radial, spec.baseY + h, Math.sin(ang) * radial)
      const elevation = THREE.MathUtils.clamp(h / (spec.peakHeight * 0.72), 0, 1)
      c.copy(baseC).lerp(peakC, elevation)
      let dSun = Math.abs(ang - SUN_ANGLE)
      if (dSun > Math.PI) dSun = Math.PI * 2 - dSun
      c.lerp(sunC, THREE.MathUtils.smoothstep(dSun, 0.2, 1.0) * 0.05)
      colors.push(c.r, c.g, c.b)
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < segments; col++) {
      const a = row * cols + col
      const b = a + 1
      const d = a + cols
      const e = d + 1
      indices.push(a, d, b, b, d, e)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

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
  gltfRoot.traverse((o) => {
    if (!target && o.name === nodeName) target = o
  })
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
  const pbr = cfg.pbr ?? createPbrLibrary(aniso)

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
    tex.repeat.set(rx, ry)
    tex.anisotropy = aniso
    if (tex.image) tex.needsUpdate = true
    ownClones.push(tex)
    return tex
  }

  // ==================== 1. Seamless Rolling Horizon Terrain (Real Poly Haven Grass PBR) ====================
  const grassSet = pbr.getSet('grass')
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(840, 840, 64, 64))
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i)
    const z = tPos.getZ(i)
    tPos.setY(i, sampleTerrainHeight(x, z, groundY))
  }
  terrainGeo.computeVertexNormals()

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      // Gentle tint matching the GLB Lawn grass (#94a17c) so the lawn edge dissolves seamlessly.
      color: '#9aa780',
      map: tiledClone(grassSet.map, 68, 68),
      normalMap: tiledClone(grassSet.normalMap, 68, 68),
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: tiledClone(grassSet.roughnessMap, 68, 68),
      roughness: 1.0,
      metalness: 0,
      envMapIntensity: 0.38,
    }),
  )
  const terrain = new THREE.Mesh(terrainGeo, terrainMat)
  terrain.receiveShadow = true
  group.add(terrain)

  // Layered hazy mountain ranges filling the distant horizon (procedural, fog-independent).
  const mountainsGroup = new THREE.Group()
  mountainsGroup.name = 'aarambika-mountain-ranges'
  group.add(mountainsGroup)
  const mountainSpecs: MountainRingSpec[] = [
    {
      radius: 252, depth: 120, peakHeight: 31, baseY: groundY - 5, seed: 4411,
      baseColor: '#c2b096', peakColor: '#5f7059', segments: 240, rows: 16,
    },
    {
      radius: 360, depth: 150, peakHeight: 54, baseY: groundY - 6, seed: 8823,
      baseColor: '#cdbba2', peakColor: '#8b9583', segments: 256, rows: 16,
    },
    {
      radius: 470, depth: 170, peakHeight: 86, baseY: groundY - 8, seed: 1297,
      baseColor: '#d7c6ae', peakColor: '#acb1a4', segments: 256, rows: 16,
    },
  ]
  for (const spec of mountainSpecs) {
    const geo = trackGeo(createMountainRingGeometry(spec))
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        side: THREE.DoubleSide,
        depthWrite: true,
        toneMapped: true,
      }),
    )
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    mountainsGroup.add(mesh)
  }

  // Extend the GLB road strip smoothly left & right toward the forested horizon.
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
  const roadGeo = trackGeo(new THREE.PlaneGeometry(118, 1.15, 16, 1))
  roadGeo.rotateX(-Math.PI / 2)
  const leftRoad = new THREE.Mesh(roadGeo, roadMat)
  leftRoad.position.set(-111.5, groundY + 0.025, 14.585)
  leftRoad.receiveShadow = true
  group.add(leftRoad)
  const rightRoad = new THREE.Mesh(roadGeo, roadMat)
  rightRoad.position.set(110.2, groundY + 0.025, 14.585)
  rightRoad.receiveShadow = true
  group.add(rightRoad)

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

  const isTreeSafe = (x: number, z: number, minPad = 0): boolean => {
    // Keep pavilion & stone pavers apron completely clear.
    if (x > -15.5 - minPad && x < 11.2 + minPad && z > -6.5 - minPad && z < 16.5 + minPad) {
      return false
    }
    // Keep the road corridor completely clear.
    if (z > 12.6 - minPad && z < 16.8 + minPad) return false
    // Avoid stacking right on top of the GLB's existing sculpted vegetation core.
    if (x > -20.2 && x < 24.8 && z > -13.2 && z < 14.2) return false
    // Keep aerial camera descent corridor clear (from ~[-24,42] down to settled [-12.6,19.5]).
    if (distToSegment(x, z, -24, 44, -12.6, 19.5) < 6.8 + minPad) return false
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
  const maxAttempts = 6000
  const treeCaps = { big: 56, palm: 150, island: 150, small: 34 }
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
    ['island', 'palm', 'big'],
    ['palm', 'island', 'big'],
    ['island', 'big', 'palm'],
  ]
  while (attempts < maxAttempts && totalScattered() < 390) {
    attempts++
    // Concentrate the belt close to the estate where the aerial camera actually sees
    // it, then thin out into the misted outer woodland.
    const band = rng()
    const r = band < 0.52
      ? 27 + rng() * 78
      : band < 0.84
        ? 105 + rng() * 70
        : 175 + rng() * 65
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
    // Scale distant trees up slightly so the canopy still reads from the aerial view.
    const stretch = 1 + THREE.MathUtils.smoothstep(r, 85, 230) * 0.5
    const baseScale = (0.92 + rng() * 0.5) * sf * stretch
    const order = r >= 135
      ? farOrder[Math.floor(roll * farOrder.length)]
      : nearOrder[Math.floor(roll * nearOrder.length)]
    for (const kind of order) {
      if (addScatter(kind, x, y, z, yaw, baseScale)) break
    }
  }

  {
    const all = [...bigTreeSpots, ...palmSpots, ...islandTreeSpots, ...smallTreeSpots]
    const bands = [0, 0, 0, 0, 0]
    for (const p of all) {
      const rr = Math.hypot(p.x, p.z)
      bands[rr < 60 ? 0 : rr < 105 ? 1 : rr < 150 ? 2 : rr < 200 ? 3 : 4]++
    }
    console.log('[garden-debug] trees ' + JSON.stringify({
      attempts,
      big: bigTreeSpots.length,
      palm: palmSpots.length,
      island: islandTreeSpots.length,
      small: smallTreeSpots.length,
      bands,
    }))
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
  if (protoIslandTree) createRealInstancedGroup(islandTreesGroup, protoIslandTree, islandTreeSpots, false, trackInst, islandTreeMeshes)
  if (protoSmallTree) createRealInstancedGroup(smallTreesGroup, protoSmallTree, smallTreeSpots, true, trackInst, smallTreeMeshes)
  console.log('[garden-debug] built ' + JSON.stringify({
    big: bigTreeMeshes.map(m => [m.count, m.visible, m.parent?.name, m.frustumCulled]),
    palm: palmMeshes.map(m => [m.count, m.visible, m.parent?.name]),
    island: islandTreeMeshes.map(m => [m.count, m.parent?.name]),
    small: smallTreeMeshes.map(m => [m.count, m.parent?.name]),
    sampleFar: palmSpots.slice(12, 16).map(p => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +p.sx.toFixed(2)]),
    sampleIslandFar: islandTreeSpots.slice(5, 9).map(p => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +p.sx.toFixed(2)]),
  }))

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

  // ==================== 3. Real Downloaded Poly Haven 3D Props (Async GLTF Load) ====================
  const propLoader = new GLTFLoader()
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
        for (let i = 0; i < im.count; i++) im.setColorAt(i, c)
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

  return { update, setOptions, dispose }
}

import * as THREE from 'three'
import { createPbrLibrary, type PbrUpgradeHandle } from './pbrMaterials'

export interface GardenEnvironmentConfig {
  groundY: number
  maxAniso?: number
  pbr?: PbrUpgradeHandle
}

export interface GardenEnvironmentHandle {
  update: (time: number) => void
  dispose: () => void
}

/** Deterministic PRNG so layouts stay reproducible across reloads. */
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

/** Curved tapered palm trunk extending from Y=0 to Y=1 (scaled per instance). */
function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.11, 0.24, 1, 8, 12, false)
  geo.translate(0, 0.5, 0)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const bend = y * y * 0.22
    const ring = 1 + Math.sin(y * Math.PI * 24) * 0.045
    pos.setX(i, pos.getX(i) * ring + bend)
    pos.setZ(i, pos.getZ(i) * ring)
  }
  geo.computeVertexNormals()
  return geo
}

/** Arching ribbed coconut/areca palm frond starting at origin along +X. */
function createPalmFrondGeometry(): THREE.BufferGeometry {
  const segs = 10
  const length = 3.25
  const maxWidth = 0.62
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const x = t * length
    const archY = Math.sin(t * Math.PI * 0.85) * 0.62 - t * t * 1.18
    const width = Math.sin(Math.pow(t, 0.72) * Math.PI) * maxWidth
    const droop = width * 0.24

    // Left leaflet edge, center spine rib, right leaflet edge
    positions.push(x, archY - droop, -width)
    positions.push(x, archY + 0.03, 0)
    positions.push(x, archY - droop, width)

    uvs.push(0, t, 0.5, t, 1, t)
  }

  for (let i = 0; i < segs; i++) {
    const r = i * 3
    const n = (i + 1) * 3
    // Left wing
    indices.push(r, r + 1, n, n, r + 1, n + 1)
    // Right wing
    indices.push(r + 1, r + 2, n + 1, n + 1, r + 2, n + 2)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Carved Bali stone pagoda lantern profile via LatheGeometry (total height ~0.94m). */
function createStoneLanternBodyGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.26, 0.09),
    new THREE.Vector2(0.2, 0.13),
    new THREE.Vector2(0.14, 0.17),
    new THREE.Vector2(0.125, 0.44),
    new THREE.Vector2(0.18, 0.48),
    new THREE.Vector2(0.22, 0.51),
    new THREE.Vector2(0.22, 0.54),
    new THREE.Vector2(0.16, 0.55),
    new THREE.Vector2(0.16, 0.69),
    // Overhanging pagoda eaves
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.34, 0.75),
    new THREE.Vector2(0.21, 0.84),
    new THREE.Vector2(0.1, 0.9),
    new THREE.Vector2(0.06, 0.93),
    new THREE.Vector2(0.0, 0.97),
  ]
  const geo = new THREE.LatheGeometry(pts, 8)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted Bali terracotta planter urn profile via LatheGeometry (height ~0.68m). */
function createPlanterUrnGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.24, 0.05),
    new THREE.Vector2(0.17, 0.1),
    new THREE.Vector2(0.19, 0.16),
    new THREE.Vector2(0.32, 0.34),
    new THREE.Vector2(0.37, 0.49),
    new THREE.Vector2(0.33, 0.6),
    new THREE.Vector2(0.4, 0.66),
    new THREE.Vector2(0.39, 0.7),
    new THREE.Vector2(0.3, 0.68),
    new THREE.Vector2(0.28, 0.58),
    new THREE.Vector2(0.0, 0.56),
  ]
  const geo = new THREE.LatheGeometry(pts, 14)
  geo.computeVertexNormals()
  return geo
}

/** Gently organic flattened slate slab geometry for stepping stones. */
function createSlateStoneGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.48, 0.52, 0.065, 7, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const wobble = 1 + Math.sin(ang * 2.0 + 0.6) * 0.14 + Math.cos(ang * 3.0) * 0.07
    pos.setX(i, x * wobble * 1.15)
    pos.setZ(i, z * wobble * 0.88)
  }
  geo.translate(0, 0.032, 0)
  geo.computeVertexNormals()
  return geo
}

/** Adds subtle wind sway synced to FacadeExperience's shared `windTime` uniform. */
function patchFoliageWind(
  mat: THREE.MeshStandardMaterial,
  windTime: { value: number },
  amp: number,
  speed: number,
  key: string,
) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEnvWindTime = windTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uEnvWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 ewBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float ewReach = clamp(length(position.xz) * 0.35 + max(position.y, 0.0) * 0.45, 0.0, 1.0);
         float ewPhase = uEnvWindTime * ${speed.toFixed(2)} + ewBase.x * 0.43 + ewBase.z * 0.37;
         float ewSway = sin(ewPhase) * 0.72 + sin(ewPhase * 2.15 + 1.3) * 0.28;
         transformed.x += ewSway * ${(amp * 0.8).toFixed(4)} * ewReach * ewReach;
         transformed.y += cos(ewPhase * 1.1) * ${(amp * 0.45).toFixed(4)} * ewReach;
         transformed.z += sin(ewPhase * 0.85 + 1.1) * ${(amp * 0.55).toFixed(4)} * ewReach * ewReach;`,
      )
  }
  mat.customProgramCacheKey = () => `env-wind-${key}`
}

export function createGardenEnvironment(
  scene: THREE.Scene,
  windTime: { value: number },
  cfg: GardenEnvironmentConfig,
): GardenEnvironmentHandle {
  const groundY = cfg.groundY
  const ownsPbr = !cfg.pbr
  const pbr = cfg.pbr ?? createPbrLibrary(cfg.maxAniso ?? 4)

  const group = new THREE.Group()
  group.name = 'aarambika-garden-env'
  scene.add(group)

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const instanced: THREE.InstancedMesh[] = []
  const clonedTextures: THREE.Texture[] = []

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g)
    return g
  }
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m)
    return m
  }
  const trackInst = (m: THREE.InstancedMesh): THREE.InstancedMesh => {
    instanced.push(m)
    group.add(m)
    return m
  }
  const tiledClone = (src: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture => {
    const tex = src.clone()
    tex.repeat.set(rx, ry)
    tex.needsUpdate = true
    clonedTextures.push(tex)
    return tex
  }

  const rng = mulberry32(20260412)
  const dummy = new THREE.Object3D()
  const color = new THREE.Color()

  const barkSet = pbr.getSet('bark')
  const leafSet = pbr.getSet('tropicalLeaf')
  const stoneSet = pbr.getSet('sandstone')
  const slateSet = pbr.getSet('slate')
  const terraSet = pbr.getSet('terracotta')
  const grassSet = pbr.getSet('grass')

  // 1. Expansive horizon ground apron so the estate never looks like a floating patch from Y=34.
  const apronGeo = trackGeo(new THREE.CircleGeometry(178, 56))
  apronGeo.rotateX(-Math.PI / 2)
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5f6d46',
      map: tiledClone(grassSet.map, 34, 34),
      normalMap: tiledClone(grassSet.normalMap, 34, 34),
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: tiledClone(grassSet.roughnessMap, 34, 34),
      roughness: 1.0,
      metalness: 0,
      envMapIntensity: 0.35,
    }),
  )
  const apron = new THREE.Mesh(apronGeo, apronMat)
  apron.position.y = groundY - 0.055
  apron.receiveShadow = true
  group.add(apron)

  // 2. Additional tall coconut / areca palms strictly in safe framing zones.
  const palmSpots: Array<[number, number, number, number]> = [
    // Left framing grove (X [-30..-16.5], Z [2..12.5] & [-30..-23.5], Z [17..28])
    [-20.8, 10.6, 9.8, 0.5],
    [-25.4, 8.2, 10.9, -0.35],
    [-28.2, 4.6, 9.2, 0.9],
    [-19.2, 4.1, 8.6, 0.25],
    [-26.2, 20.8, 10.2, 1.3],
    [-28.8, 25.4, 11.1, 0.8],
    // Back-left depth
    [-24.2, -11.8, 10.4, -0.6],
    [-18.8, -15.4, 9.6, 0.15],
    [-29.6, -15.8, 11.0, 0.45],
    // Right lower garden depth (capped <= 8.2 so golden sun sky pocket stays unobstructed!)
    [25.2, 6.4, 7.6, 2.3],
    [29.8, 10.8, 8.1, 2.8],
    [26.6, 17.6, 7.8, 2.0],
    [33.8, 19.4, 8.0, 3.3],
    [34.2, 4.2, 7.1, 2.55],
  ]

  const palmTrunkGeo = trackGeo(createPalmTrunkGeometry())
  const palmTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9c8670',
      map: barkSet.map,
      normalMap: barkSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: barkSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.42,
    }),
  )
  const palmTrunks = trackInst(new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmSpots.length))
  palmTrunks.castShadow = true
  palmTrunks.receiveShadow = true

  const frondGeo = trackGeo(createPalmFrondGeometry())
  const frondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: leafSet.map,
      normalMap: leafSet.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: leafSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.72,
      side: THREE.DoubleSide,
    }),
  )
  patchFoliageWind(frondMat, windTime, 0.16, 1.35, 'palm-frond')

  const frondsPerPalm = 11
  const palmFronds = trackInst(
    new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * frondsPerPalm),
  )
  palmFronds.castShadow = true
  palmFronds.receiveShadow = true

  const palmLeafPalette = ['#4b6935', '#5a783d', '#3e5930', '#668443']
  let fi = 0
  palmSpots.forEach(([x, z, height, yaw], i) => {
    const scaleXZ = 0.85 + height * 0.025
    dummy.position.set(x, groundY - 0.05, z)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(scaleXZ, height, scaleXZ)
    dummy.updateMatrix()
    palmTrunks.setMatrixAt(i, dummy.matrix)
    color.set(i % 2 === 0 ? '#d8ccbe' : '#c6b6a2')
    palmTrunks.setColorAt(i, color)

    // Crown tip matches trunk bend (x = +0.22 * scaleXZ rotated by yaw).
    const bendOffset = 0.22 * scaleXZ
    const tipX = x + Math.cos(yaw) * bendOffset
    const tipZ = z - Math.sin(yaw) * bendOffset
    const tipY = groundY + height - 0.08

    for (let f = 0; f < frondsPerPalm; f++) {
      const fYaw = (f / frondsPerPalm) * Math.PI * 2 + (rng() - 0.5) * 0.28
      const tier = f % 3
      const pitch = tier === 0 ? 0.42 : tier === 1 ? 0.14 : -0.1
      const frondScale = (0.78 + rng() * 0.34) * (height / 9.2)
      dummy.position.set(tipX, tipY + tier * 0.05, tipZ)
      dummy.rotation.set(0, fYaw, pitch)
      dummy.scale.set(frondScale, frondScale, frondScale * (0.9 + rng() * 0.22))
      dummy.updateMatrix()
      palmFronds.setMatrixAt(fi, dummy.matrix)
      color.set(palmLeafPalette[Math.floor(rng() * palmLeafPalette.length)])
      palmFronds.setColorAt(fi, color)
      fi++
    }
  })
  palmTrunks.instanceMatrix.needsUpdate = true
  if (palmTrunks.instanceColor) palmTrunks.instanceColor.needsUpdate = true
  palmFronds.instanceMatrix.needsUpdate = true
  if (palmFronds.instanceColor) palmFronds.instanceColor.needsUpdate = true

  // 3. Layered broadleaf tropical canopy trees.
  const canopyTrees: Array<[number, number, number, number]> = [
    // Left framing grove
    [-22.6, 5.8, 7.6, 3.1],
    [-28.4, 9.6, 8.2, 3.4],
    [-27.2, 22.8, 7.8, 3.0],
    [-31.8, 17.6, 8.5, 3.5],
    // Back-left depth
    [-21.2, -12.6, 8.4, 3.5],
    [-27.8, -19.2, 9.2, 3.8],
    [-16.4, -18.8, 8.0, 3.3],
    // Right lower garden depth (capped low so sky pocket above right roof stays wide open)
    [24.4, 11.4, 5.9, 2.7],
    [28.6, 15.8, 6.4, 2.9],
    [32.4, 9.2, 6.8, 3.0],
    [36.2, 16.4, 7.2, 3.1],
    [24.0, 21.8, 5.4, 2.5],
    [30.2, 23.6, 6.1, 2.8],
  ]

  const treeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.34, 1, 7, 4))
  treeTrunkGeo.translate(0, 0.5, 0)
  const treeTrunks = trackInst(new THREE.InstancedMesh(treeTrunkGeo, palmTrunkMat, canopyTrees.length))
  treeTrunks.castShadow = true
  treeTrunks.receiveShadow = true

  const lobeGeo = trackGeo(new THREE.IcosahedronGeometry(1, 2))
  const lobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: leafSet.map,
      normalMap: leafSet.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: leafSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.56,
    }),
  )
  patchFoliageWind(lobeMat, windTime, 0.08, 0.95, 'canopy-lobe')

  const lobesPerTree = 8
  const treeLobes = trackInst(
    new THREE.InstancedMesh(lobeGeo, lobeMat, canopyTrees.length * lobesPerTree),
  )
  treeLobes.castShadow = true
  treeLobes.receiveShadow = true

  const canopyPalette = ['#3e5c31', '#4c6c39', '#5a7a42', '#354f2a', '#698548']
  let li = 0
  canopyTrees.forEach(([x, z, h, spread], i) => {
    const trunkH = h * 0.56
    const trunkR = 0.72 + spread * 0.14
    dummy.position.set(x, groundY - 0.05, z)
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08)
    dummy.scale.set(trunkR, trunkH, trunkR)
    dummy.updateMatrix()
    treeTrunks.setMatrixAt(i, dummy.matrix)
    color.set('#b8a898')
    treeTrunks.setColorAt(i, color)

    for (let l = 0; l < lobesPerTree; l++) {
      const top = l === 0
      const ang = (l / (lobesPerTree - 1)) * Math.PI * 2 + rng() * 0.55
      const rad = top ? 0.15 : spread * (0.34 + rng() * 0.28)
      const ly = trunkH + (top ? h * 0.26 : h * (0.04 + rng() * 0.2))
      const sx = spread * (top ? 0.56 : 0.42 + rng() * 0.2)
      const sy = h * (top ? 0.22 : 0.16 + rng() * 0.08)
      const sz = spread * (top ? 0.52 : 0.38 + rng() * 0.2)
      dummy.position.set(x + Math.cos(ang) * rad, groundY + ly, z + Math.sin(ang) * rad)
      dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4)
      dummy.scale.set(sx, sy, sz)
      dummy.updateMatrix()
      treeLobes.setMatrixAt(li, dummy.matrix)
      // Slightly warmer, sunlit top crowns; deeper shaded lower lobes.
      const base = new THREE.Color(canopyPalette[Math.floor(rng() * canopyPalette.length)])
      base.multiplyScalar(top ? 1.12 : 0.84 + (ly / h) * 0.26)
      treeLobes.setColorAt(li, base)
      li++
    }
  })
  treeTrunks.instanceMatrix.needsUpdate = true
  if (treeTrunks.instanceColor) treeTrunks.instanceColor.needsUpdate = true
  treeLobes.instanceMatrix.needsUpdate = true
  if (treeLobes.instanceColor) treeLobes.instanceColor.needsUpdate = true

  // 4. Foreground verge shrubs/hedges & tropical fern rosettes (strictly clear of road & camera sightline).
  const shrubSpots: Array<[number, number, number, number]> = [
    // Left verge (X [-29..-18.5], Z [15.9..23.5])
    [-19.2, 16.3, 0.82, 0.68],
    [-20.4, 16.8, 0.96, 0.84],
    [-22.0, 16.2, 0.74, 0.6],
    [-23.6, 17.2, 1.05, 0.9],
    [-25.4, 16.4, 0.88, 0.76],
    [-27.2, 17.6, 1.12, 0.92],
    [-22.8, 19.6, 0.92, 0.74],
    [-24.6, 21.8, 1.05, 0.86],
    [-28.2, 20.2, 1.18, 0.98],
    [-26.2, 23.2, 0.94, 0.78],
    // Right foreground verge (X [-3.5..20], Z [16.0..24.5], open around stepping-stone path X ~ -3..-0.5)
    [3.8, 16.2, 0.78, 0.62],
    [5.1, 16.5, 0.95, 0.8],
    [6.3, 16.1, 0.7, 0.56],
    [8.2, 16.3, 0.84, 0.68],
    [10.8, 16.3, 0.98, 0.82],
    [12.4, 16.7, 0.86, 0.72],
    [14.2, 16.2, 0.76, 0.6],
    [16.8, 16.6, 1.04, 0.88],
    [18.8, 16.4, 0.9, 0.74],
    [20.4, 17.2, 1.08, 0.92],
    [4.4, 18.8, 0.84, 0.66],
    [6.2, 19.4, 0.92, 0.74],
    [8.6, 20.2, 0.98, 0.8],
    [11.6, 21.4, 1.08, 0.88],
    [15.4, 21.8, 0.96, 0.78],
    [17.8, 20.4, 1.12, 0.92],
    [2.6, 22.6, 0.76, 0.62],
    [4.2, 23.4, 0.88, 0.72],
    // Left side of stepping-stone arrival path (well behind/right of camera settle!)
    [-6.6, 16.4, 0.76, 0.58],
    [-8.0, 16.2, 0.68, 0.52],
    [-6.2, 22.6, 0.86, 0.68],
    [-8.2, 23.4, 0.96, 0.76],
    [-10.4, 24.4, 1.02, 0.8],
    // Grounding apron flank & side borders
    [-17.4, 12.6, 0.95, 0.86],
    [-18.8, 11.4, 1.1, 0.94],
    [-16.4, 9.8, 0.88, 0.76],
    [8.6, 12.8, 0.84, 0.72],
    [10.2, 12.2, 0.98, 0.82],
    [12.4, 12.9, 0.76, 0.6],
    [21.6, 12.4, 1.04, 0.88],
    [22.4, 16.6, 1.08, 0.9],
  ]

  const shrubGeo = trackGeo(new THREE.IcosahedronGeometry(0.68, 1))
  const shrubs = trackInst(new THREE.InstancedMesh(shrubGeo, lobeMat, shrubSpots.length))
  shrubs.castShadow = true
  shrubs.receiveShadow = true
  shrubSpots.forEach(([x, z, r, h], i) => {
    dummy.position.set(x, groundY + h * 0.42, z)
    dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3)
    dummy.scale.set(r * (0.95 + rng() * 0.25), h, r * (0.88 + rng() * 0.25))
    dummy.updateMatrix()
    shrubs.setMatrixAt(i, dummy.matrix)
    color.set(canopyPalette[Math.floor(rng() * canopyPalette.length)])
    color.multiplyScalar(0.88 + rng() * 0.22)
    shrubs.setColorAt(i, color)
  })
  shrubs.instanceMatrix.needsUpdate = true
  if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true

  // 5. Warm Bali carved stone pathway lanterns with flickering amber inner cores.
  const lanternSpots: Array<[number, number]> = [
    [-18.2, 15.85],
    [-5.8, 15.85],
    [3.0, 15.85],
    [9.6, 15.85],
    [16.2, 15.85],
    [-3.8, 17.6],
    [0.8, 17.8],
    [-4.4, 20.4],
    [0.0, 20.6],
  ]

  const stoneBodyGeo = trackGeo(createStoneLanternBodyGeometry())
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a8967c',
      map: stoneSet.map,
      normalMap: stoneSet.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: stoneSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.62,
    }),
  )
  const lanternBodies = trackInst(
    new THREE.InstancedMesh(stoneBodyGeo, stoneMat, lanternSpots.length),
  )
  lanternBodies.castShadow = true
  lanternBodies.receiveShadow = true

  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.16, 0.042))
  const lanternPillars = trackInst(
    new THREE.InstancedMesh(pillarGeo, stoneMat, lanternSpots.length * 4),
  )

  const coreGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.145, 8))
  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffd28a',
      emissive: '#ffaa48',
      emissiveIntensity: 1.9,
      roughness: 0.35,
      metalness: 0.0,
    }),
  )
  const lanternCores = trackInst(
    new THREE.InstancedMesh(coreGeo, coreMat, lanternSpots.length),
  )

  const corners: Array<[number, number]> = [
    [-0.125, -0.125],
    [0.125, -0.125],
    [-0.125, 0.125],
    [0.125, 0.125],
  ]
  lanternSpots.forEach(([x, z], i) => {
    const yaw = (i % 3) * 0.18
    dummy.position.set(x, groundY, z)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.setScalar(1.0)
    dummy.updateMatrix()
    lanternBodies.setMatrixAt(i, dummy.matrix)

    dummy.position.set(x, groundY + 0.62, z)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.setScalar(1.0)
    dummy.updateMatrix()
    lanternCores.setMatrixAt(i, dummy.matrix)

    corners.forEach(([cx, cz], c) => {
      const rx = cx * Math.cos(yaw) - cz * Math.sin(yaw)
      const rz = cx * Math.sin(yaw) + cz * Math.cos(yaw)
      dummy.position.set(x + rx, groundY + 0.62, z + rz)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.setScalar(1.0)
      dummy.updateMatrix()
      lanternPillars.setMatrixAt(i * 4 + c, dummy.matrix)
    })
  })
  lanternBodies.instanceMatrix.needsUpdate = true
  lanternPillars.instanceMatrix.needsUpdate = true
  lanternCores.instanceMatrix.needsUpdate = true

  // 6. Natural slate stepping-stone arrival path & secondary right garden path.
  const steppingStones: Array<[number, number, number]> = [
    // Main curved arrival path (-2.5, 22.8) -> (-1.0, 15.55)
    [-1.05, 15.65, 1.05],
    [-1.35, 16.55, 0.96],
    [-1.72, 17.45, 1.08],
    [-2.02, 18.35, 0.94],
    [-2.18, 19.25, 1.04],
    [-2.26, 20.15, 0.98],
    [-2.42, 21.05, 1.06],
    [-2.62, 21.95, 0.96],
    [-2.8, 22.85, 1.0],
    // Secondary side garden path curving right from road edge
    [7.2, 16.1, 0.88],
    [8.25, 16.65, 0.82],
    [9.4, 17.15, 0.92],
    [10.65, 17.6, 0.84],
    [11.95, 18.0, 0.9],
    [13.3, 18.4, 0.85],
    [14.65, 18.85, 0.88],
  ]

  const slateGeo = trackGeo(createSlateStoneGeometry())
  const slateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: slateSet.map,
      normalMap: slateSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: slateSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.65,
    }),
  )
  const slateMesh = trackInst(new THREE.InstancedMesh(slateGeo, slateMat, steppingStones.length))
  slateMesh.receiveShadow = true
  slateMesh.castShadow = true
  const slatePalette = ['#7d7c75', '#8a867c', '#6e6d68', '#968f82']
  steppingStones.forEach(([x, z, s], i) => {
    dummy.position.set(x, groundY + 0.004, z)
    dummy.rotation.set(0, rng() * Math.PI * 2, 0)
    dummy.scale.set(s * (0.94 + rng() * 0.16), 1.0, s * (0.9 + rng() * 0.18))
    dummy.updateMatrix()
    slateMesh.setMatrixAt(i, dummy.matrix)
    color.set(slatePalette[i % slatePalette.length])
    slateMesh.setColorAt(i, color)
  })
  slateMesh.instanceMatrix.needsUpdate = true
  if (slateMesh.instanceColor) slateMesh.instanceColor.needsUpdate = true

  // 7. Carved terracotta planter urns flanking apron & arrival path with lush foliage rosettes.
  const urnSpots: Array<[number, number, number]> = [
    [-12.2, 13.6, 1.05],
    [7.3, 13.6, 1.05],
    [-5.2, 15.9, 0.94],
    [2.4, 15.9, 0.94],
    [-4.8, 21.8, 0.88],
    [0.6, 21.8, 0.88],
  ]

  const urnGeo = trackGeo(createPlanterUrnGeometry())
  const urnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a36044',
      map: terraSet.map,
      normalMap: terraSet.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: terraSet.roughnessMap,
      roughness: 1.0,
      envMapIntensity: 0.55,
    }),
  )
  const urns = trackInst(new THREE.InstancedMesh(urnGeo, urnMat, urnSpots.length))
  urns.castShadow = true
  urns.receiveShadow = true

  const soilGeo = trackGeo(new THREE.CircleGeometry(0.28, 12))
  soilGeo.rotateX(-Math.PI / 2)
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3a2b20',
      roughness: 0.95,
      envMapIntensity: 0.25,
    }),
  )
  const urnSoil = trackInst(new THREE.InstancedMesh(soilGeo, soilMat, urnSpots.length))

  const rosetteFrondsPerUrn = 7
  const urnPlants = trackInst(
    new THREE.InstancedMesh(frondGeo, frondMat, urnSpots.length * rosetteFrondsPerUrn),
  )
  urnPlants.castShadow = true
  urnPlants.receiveShadow = true

  let ui = 0
  urnSpots.forEach(([x, z, s], i) => {
    dummy.position.set(x, groundY, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    urns.setMatrixAt(i, dummy.matrix)

    dummy.position.set(x, groundY + 0.62 * s, z)
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    urnSoil.setMatrixAt(i, dummy.matrix)

    for (let f = 0; f < rosetteFrondsPerUrn; f++) {
      const fYaw = (f / rosetteFrondsPerUrn) * Math.PI * 2 + rng() * 0.22
      const fScale = (0.28 + rng() * 0.1) * s
      dummy.position.set(x, groundY + 0.64 * s, z)
      dummy.rotation.set(0, fYaw, 0.72 + rng() * 0.28)
      dummy.scale.set(fScale, fScale * 1.15, fScale * 1.15)
      dummy.updateMatrix()
      urnPlants.setMatrixAt(ui, dummy.matrix)
      color.set(f % 2 === 0 ? '#5b7c3e' : '#466634')
      urnPlants.setColorAt(ui, color)
      ui++
    }
  })
  urns.instanceMatrix.needsUpdate = true
  urnSoil.instanceMatrix.needsUpdate = true
  urnPlants.instanceMatrix.needsUpdate = true
  if (urnPlants.instanceColor) urnPlants.instanceColor.needsUpdate = true

  // 8. Distant forested horizon treeline ring (dips lower in sun azimuth for clear solar glow).
  const sunAngle = Math.atan2(-46.2, 72.5) // matches settled sun (72.5, 25.2, -46.2)
  const ringCount = 96
  const treelineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0,
      envMapIntensity: 0.35,
    }),
  )
  const treelineGeo = trackGeo(new THREE.IcosahedronGeometry(1, 1))
  const treeline = trackInst(new THREE.InstancedMesh(treelineGeo, treelineMat, ringCount))
  treeline.receiveShadow = false
  treeline.castShadow = false

  const distantPalette = ['#364d30', '#3f5734', '#476139', '#2e4429', '#4f663c']
  for (let i = 0; i < ringCount; i++) {
    const baseAngle = (i / ringCount) * Math.PI * 2 + (rng() - 0.5) * 0.05
    const inner = i % 2 === 0
    const dist = inner ? 49 + rng() * 10 : 62 + rng() * 14
    const x = Math.cos(baseAngle) * dist
    const z = Math.sin(baseAngle) * dist

    // Measure angular proximity to the visible golden sun corridor.
    let dAng = Math.abs(baseAngle - sunAngle)
    if (dAng > Math.PI) dAng = Math.PI * 2 - dAng
    const sunDip = THREE.MathUtils.smoothstep(dAng, 0.14, 0.52)

    const h = THREE.MathUtils.lerp(4.6 + rng() * 2.2, (inner ? 7.0 : 9.4) + rng() * 3.8, sunDip)
    const rx = (inner ? 4.4 : 6.2) + rng() * 2.4
    const rz = (inner ? 4.2 : 5.8) + rng() * 2.2

    dummy.position.set(x, groundY + h * 0.38, z)
    dummy.rotation.set(0, rng() * Math.PI * 2, 0)
    dummy.scale.set(rx, h * 0.56, rz)
    dummy.updateMatrix()
    treeline.setMatrixAt(i, dummy.matrix)

    color.set(distantPalette[Math.floor(rng() * distantPalette.length)])
    color.multiplyScalar(inner ? 0.94 : 1.06)
    treeline.setColorAt(i, color)
  }
  treeline.instanceMatrix.needsUpdate = true
  if (treeline.instanceColor) treeline.instanceColor.needsUpdate = true

  // 9. Subtle golden morning pollen / dust motes drifting in the backlit sunlight.
  const moteCount = 190
  const motePositions = new Float32Array(moteCount * 3)
  const moteSeeds = new Float32Array(moteCount * 3)
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = THREE.MathUtils.lerp(-18, 24, rng())
    motePositions[i * 3 + 1] = THREE.MathUtils.lerp(0.8, 10.5, rng())
    motePositions[i * 3 + 2] = THREE.MathUtils.lerp(3, 28, rng())
    moteSeeds[i * 3] = rng() * Math.PI * 2
    moteSeeds[i * 3 + 1] = 0.6 + rng() * 1.1
    moteSeeds[i * 3 + 2] = 0.5 + rng() * 0.9
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry())
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3))
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 3))

  const moteMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uTime: windTime },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec3 aSeed;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float t = uTime * 0.32 * aSeed.y + aSeed.x;
          p.x += sin(t * 0.8 + p.z * 0.14) * 0.85;
          p.y += sin(t * 1.15 + aSeed.x) * 0.45;
          p.z += cos(t * 0.7 + p.x * 0.12) * 0.65;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(1.0, -mv.z);
          gl_PointSize = clamp((36.0 * aSeed.z) / dist, 1.4, 5.2);
          vAlpha = (0.28 + 0.32 * sin(uTime * 1.4 * aSeed.y + aSeed.x * 3.0)) * smoothstep(2.0, 6.0, dist);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          if (r > 1.0) discard;
          float glow = pow(1.0 - r, 2.2);
          gl_FragColor = vec4(1.0, 0.87, 0.62, glow * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  const motes = new THREE.Points(moteGeo, moteMat)
  motes.frustumCulled = false
  group.add(motes)

  // Recompute instanced bounds so frustum culling never clips distributed props during sky descent.
  for (const im of instanced) im.computeBoundingSphere()

  const update = (time: number) => {
    // Subtle warm organic breathing flicker on Bali stone pathway lanterns.
    coreMat.emissiveIntensity =
      1.88 + Math.sin(time * 2.6) * 0.1 + Math.sin(time * 6.1 + 1.4) * 0.05
  }

  const dispose = () => {
    scene.remove(group)
    for (const im of instanced) im.dispose()
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    for (const t of clonedTextures) t.dispose()
    if (ownsPbr) pbr.dispose()
  }

  return { update, dispose }
}

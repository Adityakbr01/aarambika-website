import * as THREE from 'three'

export type PbrKind =
  | 'teak'
  | 'sandstone'
  | 'terracotta'
  | 'plaster'
  | 'tropicalLeaf'
  | 'grass'
  | 'slate'
  | 'bark'
  | 'asphalt'
  | 'brass'

export interface PbrTextureSet {
  map: THREE.CanvasTexture
  normalMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

export interface PbrUpgradeHandle {
  getSet: (kind: PbrKind) => PbrTextureSet
  dispose: () => void
}

const TEX_SIZE = 256

/** Fast deterministic PRNG (mulberry32). */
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

function hash2Periodic(ix: number, iy: number, px: number, py: number, seed: number): number {
  const x = ((ix % px) + px) % px
  const y = ((iy % py) + py) % py
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Seamless tileable value noise over [0..1)^2 with integer period (px, py). */
function tileNoise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px
  const y = v * py
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const n00 = hash2Periodic(ix, iy, px, py, seed)
  const n10 = hash2Periodic(ix + 1, iy, px, py, seed)
  const n01 = hash2Periodic(ix, iy + 1, px, py, seed)
  const n11 = hash2Periodic(ix + 1, iy + 1, px, py, seed)
  const nx0 = n00 + (n10 - n00) * sx
  const nx1 = n01 + (n11 - n01) * sx
  return nx0 + (nx1 - nx0) * sy
}

function tileFbm(
  u: number,
  v: number,
  basePx: number,
  basePy: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let px = basePx
  let py = basePy
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u, v, px, py, seed + i * 31) * amp
    norm += amp
    amp *= 0.5
    px *= 2
    py *= 2
  }
  return sum / norm
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n)
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable for PBR textures')
  return [canvas, ctx]
}

function makeTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = colorSpace
  tex.anisotropy = maxAniso
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/**
 * Generates seamless tileable albedo variation, Sobel height-to-normal,
 * and roughness CanvasTextures from a heightfield sampler in [0..1].
 */
function buildTextureSet(
  kind: PbrKind,
  maxAniso: number,
): PbrTextureSet {
  const size = TEX_SIZE
  const height = new Float32Array(size * size)
  const rough = new Float32Array(size * size)
  const tintR = new Float32Array(size * size)
  const tintG = new Float32Array(size * size)
  const tintB = new Float32Array(size * size)

  const rng = mulberry32(kind.charCodeAt(0) * 997 + kind.length * 131)
  const seed = Math.floor(rng() * 10000)

  let normalStrength = 2.0

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const idx = y * size + x

      let h = 0.5
      let r = 0.75
      let cr = 0.94
      let cg = 0.94
      let cb = 0.94

      switch (kind) {
        case 'teak': {
          normalStrength = 2.4
          const warp = tileFbm(u, v, 4, 2, 3, seed) * 0.14
          const grain = Math.sin((u * 14 + warp * 10) * Math.PI * 2) * 0.5 + 0.5
          const fibers = tileFbm(u, v, 32, 4, 3, seed + 7)
          const pore = tileNoise(u, v, 64, 8, seed + 19)
          const plankEdge = Math.min(Math.abs((u * 4) % 1), 1 - Math.abs((u * 4) % 1))
          const seam = plankEdge < 0.025 ? plankEdge / 0.025 : 1
          h = (grain * 0.42 + fibers * 0.44 + (pore > 0.82 ? -0.22 : 0.05)) * (0.55 + 0.45 * seam)
          r = THREE.MathUtils.clamp(0.44 + (1 - grain) * 0.14 + (1 - seam) * 0.18 + fibers * 0.1, 0.4, 0.72)
          const lum = (0.84 + grain * 0.11 + fibers * 0.05) * (0.72 + 0.28 * seam)
          cr = lum * 1.02
          cg = lum * 0.98
          cb = lum * 0.93
          break
        }
        case 'sandstone': {
          normalStrength = 2.6
          const rows = 4
          const cols = 2
          const rowF = v * rows
          const rowIdx = Math.floor(rowF)
          const rowLocal = rowF - rowIdx
          const uShift = (rowIdx % 2) * 0.5
          const colF = (u + uShift) * cols
          const colLocal = colF - Math.floor(colF)
          const jointH = Math.min(rowLocal, 1 - rowLocal)
          const jointV = Math.min(colLocal, 1 - colLocal) * 0.55
          const joint = Math.min(jointH, jointV)
          const mortar = joint < 0.04 ? joint / 0.04 : 1
          const macro = tileFbm(u, v, 6, 6, 4, seed)
          const grit = tileNoise(u, v, 48, 48, seed + 29)
          const blockTone = 0.9 + (hash2Periodic(Math.floor(colF), rowIdx, cols, rows, seed + 5) - 0.5) * 0.14
          h = (macro * 0.65 + grit * 0.35) * (0.35 + 0.65 * mortar)
          r = THREE.MathUtils.clamp(0.76 + (1 - macro) * 0.11 + (1 - mortar) * 0.1 + grit * 0.06, 0.74, 0.95)
          const lum = blockTone * (0.88 + macro * 0.1 + grit * 0.04) * (0.74 + 0.26 * mortar)
          cr = lum * 1.02
          cg = lum * 0.99
          cb = lum * 0.94
          break
        }
        case 'terracotta': {
          normalStrength = 1.9
          const macro = tileFbm(u, v, 6, 6, 4, seed)
          const grain = tileNoise(u, v, 40, 40, seed + 13)
          const speckle = tileNoise(u, v, 64, 64, seed + 41)
          h = macro * 0.55 + grain * 0.35 + (speckle > 0.9 ? 0.16 : 0)
          r = THREE.MathUtils.clamp(0.72 + (1 - macro) * 0.12 + grain * 0.08, 0.68, 0.9)
          const lum = 0.87 + macro * 0.12 + (speckle > 0.9 ? -0.06 : 0)
          cr = lum * 1.03
          cg = lum * 0.97
          cb = lum * 0.93
          break
        }
        case 'plaster': {
          normalStrength = 1.35
          const trowel = tileFbm(u, v, 5, 5, 4, seed)
          const fine = tileNoise(u, v, 32, 32, seed + 17)
          const sweep = Math.sin((u * 3 + v * 2 + trowel * 1.8) * Math.PI * 2) * 0.5 + 0.5
          h = trowel * 0.6 + sweep * 0.22 + fine * 0.18
          r = THREE.MathUtils.clamp(0.79 + (1 - trowel) * 0.1 + fine * 0.06, 0.76, 0.94)
          const lum = 0.92 + trowel * 0.07 + sweep * 0.02
          cr = lum
          cg = lum * 0.995
          cb = lum * 0.98
          break
        }
        case 'tropicalLeaf': {
          normalStrength = 1.85
          const distCenter = Math.abs(u - 0.5) * 2
          const midrib = Math.exp(-distCenter * distCenter * 220)
          const veinPhase = (v * 14 - distCenter * 3.8) * Math.PI * 2
          const veins = Math.pow(Math.max(0, Math.cos(veinPhase)), 8) * (1 - distCenter * 0.5)
          const cell = tileFbm(u, v, 10, 10, 3, seed)
          h = 0.42 + midrib * 0.42 + veins * 0.22 + (cell - 0.5) * 0.16
          r = THREE.MathUtils.clamp(0.42 + veins * 0.1 + (1 - cell) * 0.12 - midrib * 0.06, 0.36, 0.66)
          const lum = 0.88 + midrib * 0.12 + veins * 0.06 + (cell - 0.5) * 0.09
          cr = lum * 0.98
          cg = lum * 1.03
          cb = lum * 0.93
          break
        }
        case 'grass': {
          normalStrength = 1.7
          const patch = tileFbm(u, v, 6, 6, 4, seed)
          const blades = tileNoise(u, v, 48, 48, seed + 23)
          const micro = tileNoise(u, v, 64, 64, seed + 53)
          h = patch * 0.45 + blades * 0.4 + micro * 0.15
          r = THREE.MathUtils.clamp(0.8 + (1 - blades) * 0.14 + patch * 0.06, 0.78, 0.96)
          const lum = 0.84 + patch * 0.16 + (blades - 0.5) * 0.08
          cr = lum * 0.97
          cg = lum * 1.02
          cb = lum * 0.92
          break
        }
        case 'slate': {
          normalStrength = 2.8
          const strata = tileFbm(u, v, 5, 10, 4, seed)
          const crack = Math.abs(tileFbm(u, v, 4, 4, 3, seed + 37) - 0.5)
          const fissure = crack < 0.025 ? crack / 0.025 : 1
          const mica = tileNoise(u, v, 64, 64, seed + 71)
          h = (strata * 0.72 + mica * 0.28) * (0.4 + 0.6 * fissure)
          r = THREE.MathUtils.clamp(0.6 + (1 - strata) * 0.22 + (1 - fissure) * 0.14 - (mica > 0.92 ? 0.18 : 0), 0.54, 0.9)
          const lum = (0.84 + strata * 0.14 + (mica > 0.92 ? 0.08 : 0)) * (0.68 + 0.32 * fissure)
          cr = lum * 0.98
          cg = lum * 0.99
          cb = lum * 1.02
          break
        }
        case 'bark': {
          normalStrength = 3.2
          const warp = tileFbm(u, v, 4, 4, 3, seed) * 0.18
          const furrow = Math.sin((u * 11 + warp * 8) * Math.PI * 2) * 0.5 + 0.5
          const crossRing = Math.sin((v * 18 + tileNoise(u, v, 6, 8, seed + 9) * 0.8) * Math.PI * 2) * 0.5 + 0.5
          const roughNoise = tileFbm(u, v, 16, 16, 3, seed + 43)
          h = furrow * 0.55 + crossRing * 0.2 + roughNoise * 0.25
          r = THREE.MathUtils.clamp(0.84 + (1 - furrow) * 0.1 + roughNoise * 0.06, 0.82, 0.97)
          const lum = 0.78 + furrow * 0.18 + crossRing * 0.06
          cr = lum * 1.02
          cg = lum * 0.97
          cb = lum * 0.92
          break
        }
        case 'asphalt': {
          normalStrength = 1.9
          const base = tileFbm(u, v, 8, 8, 3, seed)
          const agg = tileNoise(u, v, 64, 64, seed + 11)
          const fine = tileNoise(u, v, 32, 32, seed + 29)
          h = base * 0.3 + agg * 0.5 + fine * 0.2
          r = THREE.MathUtils.clamp(0.82 + agg * 0.13 + (1 - base) * 0.04, 0.8, 0.96)
          const lum = 0.86 + agg * 0.12 - (1 - base) * 0.06
          cr = lum
          cg = lum
          cb = lum * 1.01
          break
        }
        case 'brass': {
          normalStrength = 0.95
          const streak = tileNoise(u, v, 4, 64, seed)
          const patina = tileFbm(u, v, 6, 6, 3, seed + 15)
          h = 0.5 + (streak - 0.5) * 0.38 + (patina - 0.5) * 0.18
          r = THREE.MathUtils.clamp(0.24 + patina * 0.12 + streak * 0.06, 0.2, 0.42)
          const lum = 0.9 + (streak - 0.5) * 0.08 + patina * 0.05
          cr = lum * 1.02
          cg = lum * 0.99
          cb = lum * 0.93
          break
        }
      }

      height[idx] = h
      rough[idx] = r
      tintR[idx] = cr
      tintG[idx] = cg
      tintB[idx] = cb
    }
  }

  const [albedoCanvas, albedoCtx] = makeCanvas(size)
  const [normalCanvas, normalCtx] = makeCanvas(size)
  const [roughCanvas, roughCtx] = makeCanvas(size)

  const albedoImg = albedoCtx.createImageData(size, size)
  const normalImg = normalCtx.createImageData(size, size)
  const roughImg = roughCtx.createImageData(size, size)

  const sampleH = (px: number, py: number): number => {
    const wx = ((px % size) + size) % size
    const wy = ((py % size) + size) % size
    return height[wy * size + wx]
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x
      const p = idx * 4

      // Near-white micro-variation albedo so existing material colors stay true.
      albedoImg.data[p] = clampByte(tintR[idx] * 255)
      albedoImg.data[p + 1] = clampByte(tintG[idx] * 255)
      albedoImg.data[p + 2] = clampByte(tintB[idx] * 255)
      albedoImg.data[p + 3] = 255

      // Sobel height-to-normal with periodic border wrap.
      const tl = sampleH(x - 1, y - 1)
      const t = sampleH(x, y - 1)
      const tr = sampleH(x + 1, y - 1)
      const l = sampleH(x - 1, y)
      const r = sampleH(x + 1, y)
      const bl = sampleH(x - 1, y + 1)
      const b = sampleH(x, y + 1)
      const br = sampleH(x + 1, y + 1)

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength
      const dz = 1.0
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz)

      normalImg.data[p] = clampByte((-dx * invLen * 0.5 + 0.5) * 255)
      normalImg.data[p + 1] = clampByte((-dy * invLen * 0.5 + 0.5) * 255)
      normalImg.data[p + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255)
      normalImg.data[p + 3] = 255

      // Roughness map (green channel used by Three.js MeshStandardMaterial).
      const rv = clampByte(rough[idx] * 255)
      roughImg.data[p] = rv
      roughImg.data[p + 1] = rv
      roughImg.data[p + 2] = rv
      roughImg.data[p + 3] = 255
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0)
  normalCtx.putImageData(normalImg, 0, 0)
  roughCtx.putImageData(roughImg, 0, 0)

  return {
    map: makeTexture(albedoCanvas, THREE.SRGBColorSpace, maxAniso),
    normalMap: makeTexture(normalCanvas, THREE.NoColorSpace, maxAniso),
    roughnessMap: makeTexture(roughCanvas, THREE.NoColorSpace, maxAniso),
  }
}

export function createPbrLibrary(maxAniso: number): PbrUpgradeHandle {
  const aniso = Math.max(1, Math.min(8, maxAniso))
  const cache = new Map<PbrKind, PbrTextureSet>()
  const getSet = (kind: PbrKind): PbrTextureSet => {
    let set = cache.get(kind)
    if (!set) {
      set = buildTextureSet(kind, aniso)
      cache.set(kind, set)
    }
    return set
  }
  const dispose = () => {
    for (const set of cache.values()) {
      set.map.dispose()
      set.normalMap.dispose()
      set.roughnessMap.dispose()
    }
    cache.clear()
  }
  return { getSet, dispose }
}

const GLAZING_RE = /glass|glazing/i
const BARK_RE = /\bbark\b/i
const LEAF_RE = /\b(leaves|leaf|fern|shrub|sorrel|anthurium|iceplant|periwinkle|searsia|grass blades)\b/i
const COURSED_STONE_RE = /^(warm limestone|sandstone trim|coursed stone\s*\d+)$/i

/**
 * Upgrades all MeshStandardMaterials inside the loaded GLB with cached procedural
 * PBR maps, calibrated roughness/metalness, anisotropy, and environment reflection.
 * Automatically guards against UV-less primitives (e.g. Coconut palm meshes) so
 * WebGL never samples missing TEXCOORD_0 attributes.
 */
export function upgradeGltfPbr(
  root: THREE.Object3D,
  envMap: THREE.Texture | null,
  maxAniso: number,
): PbrUpgradeHandle {
  const lib = createPbrLibrary(maxAniso)
  const aniso = Math.max(1, Math.min(8, maxAniso))

  // Detect which materials are ever used on a mesh with valid UVs.
  const hasUvByMat = new Map<THREE.Material, boolean>()
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const meshHasUv = Boolean(o.geometry.getAttribute('uv'))
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      const prev = hasUvByMat.get(m)
      hasUvByMat.set(m, prev === undefined ? meshHasUv : prev && meshHasUv)
    }
  })

  const applyMissingMaps = (
    m: THREE.MeshStandardMaterial,
    kind: PbrKind,
    normalScale: number,
    canSampleUv: boolean,
    includeAlbedo: boolean,
  ) => {
    if (!canSampleUv) return
    const set = lib.getSet(kind)
    if (includeAlbedo && !m.map) m.map = set.map
    if (!m.normalMap) {
      m.normalMap = set.normalMap
      m.normalScale.set(normalScale, normalScale)
    }
    if (!m.roughnessMap) {
      m.roughnessMap = set.roughnessMap
      m.roughness = 1.0
    }
  }

  for (const [mat, canSampleUv] of hasUvByMat.entries()) {
    if (!(mat instanceof THREE.MeshStandardMaterial)) continue
    const name = mat.name

    // Upgrade anisotropy on any existing GLB texture maps.
    if (mat.map) mat.map.anisotropy = Math.max(mat.map.anisotropy, aniso)
    if (mat.normalMap) mat.normalMap.anisotropy = Math.max(mat.normalMap.anisotropy, aniso)
    if (mat.roughnessMap) mat.roughnessMap.anisotropy = Math.max(mat.roughnessMap.anisotropy, aniso)

    // Keep glazing reflections owned by FacadeExperience.tsx's reflectGarden().
    if (name === 'Honey glass') {
      mat.emissive.set('#ff9c38')
      mat.emissiveIntensity = 0.85
      mat.roughness = 0.22
      mat.metalness = 0.05
      mat.envMapIntensity = 1.15
      if (envMap && !mat.envMap) mat.envMap = envMap
      mat.needsUpdate = true
      continue
    }
    if (GLAZING_RE.test(name)) continue

    if (envMap && !mat.envMap) mat.envMap = envMap

    if (name === 'Dark teak') {
      // Preserve authored GLB maps & FacadeExperience color tint.
      mat.envMapIntensity = 0.9
      mat.normalScale.set(0.85, 0.85)
    } else if (name === 'Ivory plaster') {
      mat.envMapIntensity = 0.55
      mat.normalScale.set(0.45, 0.45)
    } else if (name === 'Weathered roof tiles') {
      mat.envMapIntensity = 0.65
      mat.normalScale.set(0.75, 0.75)
    } else if (name === 'Stone pavers') {
      mat.envMapIntensity = 0.75
      mat.normalScale.set(0.65, 0.65)
    } else if (name === 'Lawn grass') {
      mat.envMapIntensity = 0.42
      mat.normalScale.set(0.55, 0.55)
    } else if (COURSED_STONE_RE.test(name)) {
      applyMissingMaps(mat, 'sandstone', 0.7, canSampleUv, true)
      mat.envMapIntensity = 0.62
    } else if (name === 'Carved lattice') {
      applyMissingMaps(mat, 'teak', 0.65, canSampleUv, true)
      mat.envMapIntensity = 0.82
    } else if (name === 'Aged brass') {
      applyMissingMaps(mat, 'brass', 0.35, canSampleUv, true)
      mat.metalness = 0.88
      mat.envMapIntensity = 1.25
    } else if (name === 'Fired terracotta') {
      applyMissingMaps(mat, 'terracotta', 0.62, canSampleUv, true)
      mat.envMapIntensity = 0.52
    } else if (name === 'Road') {
      applyMissingMaps(mat, 'asphalt', 0.55, canSampleUv, true)
      mat.envMapIntensity = 0.45
    } else if (name === 'Garden soil') {
      applyMissingMaps(mat, 'asphalt', 0.78, canSampleUv, false)
      mat.envMapIntensity = 0.28
    } else if (name === 'Palm bark') {
      // UV-less in GLB: scalar PBR only.
      mat.roughness = 0.9
      mat.envMapIntensity = 0.4
    } else if (name === 'Palm shade' || name === 'Palm leaf' || name === 'Palm light') {
      // UV-less in GLB: waxy tropical cuticle specular response only.
      mat.roughness = 0.48
      mat.envMapIntensity = 0.8
    } else if (BARK_RE.test(name)) {
      applyMissingMaps(mat, 'bark', 0.8, canSampleUv, false)
      mat.envMapIntensity = 0.4
    } else if (LEAF_RE.test(name) || name.startsWith('Garden ')) {
      applyMissingMaps(mat, 'tropicalLeaf', 0.35, canSampleUv, false)
      mat.envMapIntensity = 0.72
      if (!mat.roughnessMap) mat.roughness = 0.52
    }

    mat.needsUpdate = true
  }

  return lib
}

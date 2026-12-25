import * as THREE from 'three'

export type PbrKind =
  | 'grass'
  | 'sandstone'
  | 'teak'
  | 'plaster'
  | 'roofTiles'
  | 'cobblestone'

export interface PbrTextureSet {
  map: THREE.Texture
  normalMap: THREE.Texture
  roughnessMap: THREE.Texture
}

export interface PbrUpgradeHandle {
  getSet: (kind: PbrKind) => PbrTextureSet
  dispose: () => void
}

const PBR_PATHS: Record<PbrKind, { diff: string; nor: string; rough: string }> = {
  // Real CC0 lush meadow grass (ambientCG "Grass 004", 1K PBR), colour-graded to
  // match the GLB lawn's vivid green so the terrain blends into the lawn edge.
  grass: {
    diff: '/textures/pbr/grass_ground_Diffuse.jpg',
    nor: '/textures/pbr/grass_ground_nor_gl.jpg',
    rough: '/textures/pbr/grass_ground_Rough.jpg',
  },
  sandstone: {
    diff: '/textures/pbr/sandstone_blocks_04_Diffuse.jpg',
    nor: '/textures/pbr/sandstone_blocks_04_nor_gl.jpg',
    rough: '/textures/pbr/sandstone_blocks_04_Rough.jpg',
  },
  teak: {
    diff: '/textures/pbr/dark_wood_Diffuse.jpg',
    nor: '/textures/pbr/dark_wood_nor_gl.jpg',
    rough: '/textures/pbr/dark_wood_Rough.jpg',
  },
  plaster: {
    diff: '/textures/pbr/plastered_wall_Diffuse.jpg',
    nor: '/textures/pbr/plastered_wall_nor_gl.jpg',
    rough: '/textures/pbr/plastered_wall_Rough.jpg',
  },
  roofTiles: {
    diff: '/textures/pbr/clay_roof_tiles_02_Diffuse.jpg',
    nor: '/textures/pbr/clay_roof_tiles_02_nor_gl.jpg',
    rough: '/textures/pbr/clay_roof_tiles_02_Rough.jpg',
  },
  cobblestone: {
    diff: '/textures/pbr/cobblestone_floor_04_Diffuse.jpg',
    nor: '/textures/pbr/cobblestone_floor_04_nor_gl.jpg',
    rough: '/textures/pbr/cobblestone_floor_04_Rough.jpg',
  },
}

function configureTexture(
  tex: THREE.Texture,
  colorSpace: THREE.ColorSpace,
  aniso: number,
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = colorSpace
  tex.anisotropy = aniso
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  // Do NOT set needsUpdate=true before TextureLoader finishes decoding the JPG.
  return tex
}

/**
 * Loads real CC0 1K photographic PBR texture sets (Poly Haven + ambientCG) from `/textures/pbr/`.
 * Each set is cached and loaded at most once, with a clean `dispose()` handle.
 */
export function createPbrLibrary(maxAniso: number, manager?: THREE.LoadingManager): PbrUpgradeHandle {
  const aniso = Math.max(1, Math.min(8, maxAniso))
  const loader = new THREE.TextureLoader(manager)
  const cache = new Map<string, THREE.Texture>()
  const load = (url: string, space: THREE.ColorSpace = THREE.NoColorSpace) => {
    let texture = cache.get(url)
    if (!texture) {
      texture = configureTexture(loader.load(url), space, aniso)
      cache.set(url, texture)
    }
    return texture
  }

  // GLB materials often supply their own albedo. Only request missing channels.
  const getSet = (kind: PbrKind): PbrTextureSet => {
    const p = PBR_PATHS[kind]
    return {
      get map() { return load(p.diff, THREE.SRGBColorSpace) },
      get normalMap() { return load(p.nor) },
      get roughnessMap() { return load(p.rough) },
    }
  }

  const dispose = () => {
    for (const texture of cache.values()) texture.dispose()
    cache.clear()
  }

  return { getSet, dispose }
}

const GLAZING_RE = /glass|glazing/i
const BARK_RE = /\bbark\b/i
const LEAF_RE = /\b(leaves|leaf|fern|shrub|sorrel|anthurium|iceplant|periwinkle|searsia|grass blades)\b/i
const COURSED_STONE_RE = /^(warm limestone|sandstone trim|coursed stone\s*\d+)$/i

/**
 * Upgrades GLB MeshStandardMaterials using real CC0 Poly Haven 1K photographic PBR maps,
 * calibrated roughness/metalness, anisotropy, and environment reflection.
 * Preserves authored GLB diffuse maps and FacadeExperience tints, and guards UV-less
 * meshes (Coconut palm bark/shade/leaf/light) against missing TEXCOORD_0 warnings.
 */
export function upgradeGltfPbr(
  root: THREE.Object3D,
  envMap: THREE.Texture | null,
  maxAniso: number,
  manager?: THREE.LoadingManager,
): PbrUpgradeHandle {
  const lib = createPbrLibrary(maxAniso, manager)
  const aniso = Math.max(1, Math.min(8, maxAniso))
  const ownedClones: THREE.Texture[] = []

  const cloned = (src: THREE.Texture, rx: number, ry: number): THREE.Texture => {
    if (rx === 1 && ry === 1) return src
    const tex = src.clone()
    tex.repeat.set(rx, ry)
    if (tex.image) tex.needsUpdate = true
    ownedClones.push(tex)
    return tex
  }

  // Track which materials are used exclusively on meshes with valid UVs.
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

  const applyRealMaps = (
    m: THREE.MeshStandardMaterial,
    kind: PbrKind,
    normalScale: number,
    canSampleUv: boolean,
    opts: { albedo?: boolean; rx?: number; ry?: number } = {},
  ) => {
    if (!canSampleUv) return
    const set = lib.getSet(kind)
    const rx = opts.rx ?? 1
    const ry = opts.ry ?? 1
    if (opts.albedo && !m.map) m.map = cloned(set.map, rx, ry)
    if (!m.normalMap) {
      m.normalMap = cloned(set.normalMap, rx, ry)
      m.normalScale.set(normalScale, normalScale)
    }
    if (!m.roughnessMap) {
      m.roughnessMap = cloned(set.roughnessMap, rx, ry)
      m.roughness = 1.0
    }
  }

  for (const [mat, canSampleUv] of hasUvByMat.entries()) {
    if (!(mat instanceof THREE.MeshStandardMaterial)) continue
    const name = mat.name

    // Raise anisotropy on every existing GLB texture.
    if (mat.map) mat.map.anisotropy = Math.max(mat.map.anisotropy, aniso)
    if (mat.normalMap) mat.normalMap.anisotropy = Math.max(mat.normalMap.anisotropy, aniso)
    if (mat.roughnessMap) mat.roughnessMap.anisotropy = Math.max(mat.roughnessMap.anisotropy, aniso)

    // Keep honey lantern glass warmly glowing.
    if (name === 'Honey glass') {
      mat.emissive.set('#ff9c38')
      mat.emissiveIntensity = 0.9
      mat.roughness = 0.22
      mat.metalness = 0.05
      mat.envMapIntensity = 1.15
      if (envMap && !mat.envMap) mat.envMap = envMap
      mat.needsUpdate = true
      continue
    }
    // Preserve FacadeExperience's custom reflectGarden() setup for architectural glazing.
    if (GLAZING_RE.test(name)) continue

    if (envMap && !mat.envMap) mat.envMap = envMap

    if (name === 'Dark teak') {
      applyRealMaps(mat, 'teak', 0.85, canSampleUv, { rx: 2, ry: 2 })
      mat.envMapIntensity = 0.9
      mat.normalScale.set(0.85, 0.85)
    } else if (name === 'Ivory plaster') {
      applyRealMaps(mat, 'plaster', 0.5, canSampleUv, { rx: 2, ry: 2 })
      mat.envMapIntensity = 0.58
      mat.normalScale.set(0.5, 0.5)
    } else if (name === 'Weathered roof tiles') {
      applyRealMaps(mat, 'roofTiles', 0.8, canSampleUv, { rx: 2, ry: 2 })
      mat.envMapIntensity = 0.68
      mat.normalScale.set(0.8, 0.8)
    } else if (name === 'Stone pavers') {
      applyRealMaps(mat, 'cobblestone', 0.72, canSampleUv, { rx: 2, ry: 2 })
      mat.envMapIntensity = 0.76
      mat.normalScale.set(0.72, 0.72)
    } else if (name === 'Lawn grass') {
      applyRealMaps(mat, 'grass', 0.55, canSampleUv, { rx: 8, ry: 8 })
      mat.envMapIntensity = 0.42
      mat.normalScale.set(0.55, 0.55)
    } else if (COURSED_STONE_RE.test(name)) {
      applyRealMaps(mat, 'sandstone', 0.82, canSampleUv, { albedo: true, rx: 2, ry: 2 })
      mat.envMapIntensity = 0.62
    } else if (name === 'Carved lattice') {
      applyRealMaps(mat, 'teak', 0.72, canSampleUv, { albedo: true, rx: 2, ry: 2 })
      mat.envMapIntensity = 0.82
    } else if (name === 'Aged brass') {
      mat.metalness = 0.9
      mat.roughness = 0.28
      mat.envMapIntensity = 1.3
    } else if (name === 'Fired terracotta') {
      applyRealMaps(mat, 'roofTiles', 0.62, canSampleUv, { albedo: true, rx: 2, ry: 2 })
      mat.envMapIntensity = 0.54
    } else if (name === 'Road') {
      applyRealMaps(mat, 'cobblestone', 0.6, canSampleUv, { albedo: true, rx: 14, ry: 2 })
      mat.envMapIntensity = 0.48
    } else if (name === 'Garden soil') {
      applyRealMaps(mat, 'grass', 0.65, canSampleUv, { rx: 3, ry: 3 })
      mat.envMapIntensity = 0.28
    } else if (name === 'Palm bark') {
      // UV-less in GLB: scalar PBR only.
      mat.roughness = 0.9
      mat.envMapIntensity = 0.42
    } else if (name === 'Palm shade' || name === 'Palm leaf' || name === 'Palm light') {
      // UV-less in GLB: matte foliage roughness avoids milky specular washout.
      mat.roughness = 0.68
      mat.envMapIntensity = 0.45
    } else if (BARK_RE.test(name)) {
      mat.envMapIntensity = 0.42
      if (!mat.roughnessMap) mat.roughness = 0.9
    } else if (LEAF_RE.test(name) || name.startsWith('Garden ')) {
      mat.envMapIntensity = 0.74
      if (!mat.roughnessMap) mat.roughness = 0.52
    }

    mat.needsUpdate = true
  }

  return {
    getSet: lib.getSet,
    dispose: () => {
      for (const tex of ownedClones) tex.dispose()
      lib.dispose()
    },
  }
}

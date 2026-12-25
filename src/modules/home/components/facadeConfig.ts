/**
 * Saved 3D environment & camera configuration for the hero FacadeExperience.
 * Adjust values live using the floating `lil-gui` controller, click "Copy JSON Config"
 * (or "Save" to persist in localStorage), and paste any finalized preset right here.
 */

export type ToneMappingName = 'ACESFilmic' | 'Neutral' | 'Reinhard' | 'Linear'
export type CameraMode = 'auto' | 'scroll' | 'orbit'

export interface FacadeConfig {
  // Persistence
  autoSave: boolean

  mode: CameraMode
  overrideScroll: boolean
  scrollPreview: number

  // Camera
  fov: number
  fovEnd: number
  fovMobile: number
  fovMobileEnd: number
  camStartX: number
  camStartY: number
  camStartZ: number
  camEndX: number
  camEndY: number
  camEndZ: number
  targetX: number
  targetY: number
  targetZ: number
  targetEndX: number
  targetEndY: number
  targetEndZ: number
  autoDuration: number
  autoHold: number
  autoLoop: boolean
  autoRotate: boolean
  autoRotateSpeed: number

  // Sky, Sun & Clouds (Official Three.js Sky.js)
  skyTurbidity: number
  skyRayleigh: number
  skyMieCoefficient: number
  skyMieDirectionalG: number
  skyShowSunDisc: boolean
  skySunGlow: number
  skyMaxRadiance: number
  cloudScale: number
  cloudSpeed: number
  cloudCoverage: number
  cloudDensity: number
  cloudElevation: number
  flyCloudsVisible: boolean
  flyCloudsOpacity: number

  // Atmosphere, Fog & Post-FX
  dawnColor: string
  duskColor: string
  skyZenithColor: string
  skyHorizonColor: string
  skyGroundColor: string
  skyGlowColor: string
  cloudLitColor: string
  cloudShadowColor: string
  fogEnabled: boolean
  fogColor: string
  fogNear: number
  fogFar: number
  exposure: number
  toneMapping: ToneMappingName
  envIntensity: number
  bloomEnabled: boolean
  bloomThreshold: number
  bloomIntensity: number
  bloomRadius: number

  // Sun / Key Light
  sunColor: string
  sunIntensity: number
  sunStartX: number
  sunEndX: number
  sunStartY: number
  sunEndY: number
  sunStartZ: number
  sunEndZ: number
  sunZ: number
  shadows: boolean
  shadowBias: number
  shadowNormalBias: number

  // Hemisphere, Ambient & Facade Fill
  hemiSkyColor: string
  hemiGroundColor: string
  hemiIntensity: number
  ambientColor: string
  ambientIntensity: number
  fillColor: string
  fillIntensity: number
  fillX: number
  fillY: number
  fillZ: number

  // Wind & Living Scene
  windEnabled: boolean
  windSpeed: number
  birdsVisible: boolean

  // Terrain, Grass & Road
  terrainVisible: boolean
  grassColor: string
  grassRoughness: number
  grassRepeat: number
  glbGrassBladesVisible: boolean
  roadVisible: boolean
  roadColor: string

  // Trees, Shrubs & Props
  treesVisible: boolean
  bigTreesVisible: boolean
  palmsVisible: boolean
  islandTreesVisible: boolean
  smallTreesVisible: boolean
  treesScale: number
  treesTint: string
  glbTreesVisible: boolean
  shrubsVisible: boolean
  shrubsScale: number
  fernsVisible: boolean
  potsVisible: boolean
  diyasVisible: boolean
  diyaIntensity: number

  // Model Transform
  modelX: number
  modelY: number
  modelZ: number
  modelRotY: number
  modelScale: number
}

export const FACADE_STORAGE_KEY = 'aarambika:facade-config:v11'

export const DEFAULT_FACADE_CONFIG: FacadeConfig = {
  autoSave: true,

  mode: 'auto',
  overrideScroll: false,
  scrollPreview: 0,

  // Opening FOV + opening look-at elevation frame the full building, entrance, apron
  // and front compound unclipped while showcasing the closer mountain ring below the header.
  fov: 60,
  fovEnd: 37.92,
  fovMobile: 68,
  fovMobileEnd: 35,
  camStartX: -21,
  camStartY: 22,
  camStartZ: 54,
  camEndX: -12.57,
  camEndY: 1.95,
  camEndZ: 19.45,
  targetX: -1.5,
  targetY: 11.0,
  targetZ: 3.5,
  targetEndX: -2,
  targetEndY: 1.95,
  targetEndZ: 5.9,
  autoDuration: 8.2,
  autoHold: 3,
  autoLoop: false,
  autoRotate: false,
  autoRotateSpeed: 1.8,

  skyTurbidity: 3.4,
  skyRayleigh: 1.45,
  skyMieCoefficient: 0.012,
  skyMieDirectionalG: 0.99,
  skyShowSunDisc: true,
  skySunGlow: 80,
  skyMaxRadiance: 4.5,
  cloudScale: 0.00091,
  cloudSpeed: 0.000018,
  cloudCoverage: 0.48,
  cloudDensity: 0.56,
  cloudElevation: 0.05,
  flyCloudsVisible: true,
  flyCloudsOpacity: 0.22,

  dawnColor: '#dfccb6',
  duskColor: '#d9b898',
  skyZenithColor: '#6d96c4',
  skyHorizonColor: '#ffe6c7',
  skyGroundColor: '#c8a381',
  skyGlowColor: '#ffc072',
  cloudLitColor: '#fff2df',
  cloudShadowColor: '#8099c6',
  fogEnabled: true,
  // Haze starts beyond the mid-ground meadow so the lawn and far hills stay green;
  // only the horizon tree line and distant hills soften into warm mist.
  fogColor: '#d8d8cc',
  fogNear: 220,
  fogFar: 950,
  exposure: 0.92,
  toneMapping: 'ACESFilmic',
  envIntensity: 0.68,
  bloomEnabled: true,
  bloomThreshold: 1.6,
  bloomIntensity: 0.14,
  bloomRadius: 0.4,

  sunColor: '#ffba70',
  sunIntensity: 3.7,
  sunStartX: 74,
  sunEndX: 72.5,
  sunStartY: 26.5,
  sunEndY: 29,
  sunStartZ: -48,
  sunEndZ: -46.2,
  sunZ: -46.2,
  shadows: true,
  shadowBias: -0.0002,
  shadowNormalBias: 0.025,

  hemiSkyColor: '#ffe6cc',
  hemiGroundColor: '#6b5442',
  hemiIntensity: 1.05,
  ambientColor: '#ffffff',
  ambientIntensity: 0,
  fillColor: '#ffd0a0',
  fillIntensity: 2.35,
  fillX: 24,
  fillY: 21,
  fillZ: 34,

  windEnabled: true,
  windSpeed: 3,
  birdsVisible: true,

  terrainVisible: true,
  grassColor: '#8f9c88',
  grassRoughness: 1,
  grassRepeat: 68,
  glbGrassBladesVisible: true,
  roadVisible: true,
  roadColor: '#4f5252',

  treesVisible: true,
  bigTreesVisible: true,
  palmsVisible: true,
  islandTreesVisible: true,
  smallTreesVisible: true,
  treesScale: 1,
  treesTint: '#ffffff',
  glbTreesVisible: true,
  shrubsVisible: true,
  shrubsScale: 1,
  fernsVisible: true,
  potsVisible: true,
  diyasVisible: true,
  diyaIntensity: 2.3,

  modelX: -0.75,
  modelY: 0,
  modelZ: 4.25,
  modelRotY: 0,
  modelScale: 0.8,
}

export function loadFacadeConfig(): FacadeConfig {
  try {
    const raw = localStorage.getItem(FACADE_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_FACADE_CONFIG }
    const parsed = JSON.parse(raw) as Partial<FacadeConfig>
    return { ...DEFAULT_FACADE_CONFIG, ...parsed }
  } catch {
    return { ...DEFAULT_FACADE_CONFIG }
  }
}

export function saveFacadeConfig(cfg: FacadeConfig): void {
  try {
    localStorage.setItem(FACADE_STORAGE_KEY, JSON.stringify(cfg, null, 2))
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function clearFacadeConfig(): void {
  try {
    localStorage.removeItem(FACADE_STORAGE_KEY)
  } catch {
    // Ignore
  }
}

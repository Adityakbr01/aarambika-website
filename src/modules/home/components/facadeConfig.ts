/**
 * Saved 3D environment & camera configuration for the hero FacadeExperience.
 * Adjust values live using the floating `lil-gui` controller, click "Copy JSON Config"
 * (or "Save" to persist in localStorage), and paste any finalized preset right here.
 */

export type ToneMappingName = 'ACESFilmic' | 'Neutral' | 'Reinhard' | 'Linear'
export type CameraMode = 'auto' | 'scroll' | 'orbit'

export interface FacadeConfig {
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

  // Sky & Atmosphere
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

  // Hemisphere & Ambient Fill
  hemiSkyColor: string
  hemiGroundColor: string
  hemiIntensity: number
  ambientColor: string
  ambientIntensity: number
  fillColor: string
  fillIntensity: number

  // Model Transform
  modelX: number
  modelY: number
  modelZ: number
  modelRotY: number
  modelScale: number
}

export const FACADE_STORAGE_KEY = 'aarambika:facade-config:v6'

export const DEFAULT_FACADE_CONFIG: FacadeConfig = {
  mode: 'auto',
  overrideScroll: false,
  scrollPreview: 0,

  fov: 52,
  fovEnd: 37.92,
  fovMobile: 46,
  fovMobileEnd: 35,
  camStartX: -24.0,
  camStartY: 34.0,
  camStartZ: 44.0,
  camEndX: -12.57,
  camEndY: 1.95,
  camEndZ: 19.45,
  targetX: -1.0,
  targetY: 3.0,
  targetZ: 2.0,
  targetEndX: -2.0,
  targetEndY: 1.95,
  targetEndZ: 5.9,
  autoDuration: 8.2,
  autoHold: 3,
  autoLoop: false,
  autoRotate: false,
  autoRotateSpeed: 1.8,

  dawnColor: '#f2d3b3',
  duskColor: '#e6b089',
  skyZenithColor: '#6d96c4',
  skyHorizonColor: '#ffe6c7',
  skyGroundColor: '#c8a381',
  skyGlowColor: '#ffc072',
  cloudLitColor: '#fff2df',
  cloudShadowColor: '#a2b2cf',
  fogEnabled: true,
  fogColor: '#e8c8a8',
  fogNear: 62,
  fogFar: 235,
  exposure: 1.02,
  toneMapping: 'ACESFilmic',

  sunColor: '#ffba70',
  sunIntensity: 3.7,
  sunStartX: 74.0,
  sunEndX: 72.5,
  sunStartY: 23.0,
  sunEndY: 25.2,
  sunStartZ: -48.0,
  sunEndZ: -46.2,
  sunZ: -46.2,
  shadows: true,
  shadowBias: -0.0002,
  shadowNormalBias: 0.025,

  hemiSkyColor: '#ffe6cc',
  hemiGroundColor: '#6b5442',
  hemiIntensity: 1.38,
  ambientColor: '#ffffff',
  ambientIntensity: 0,
  fillColor: '#ffd0a0',
  fillIntensity: 3.14,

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

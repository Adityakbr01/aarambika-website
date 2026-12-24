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

export const FACADE_STORAGE_KEY = 'aarambika:facade-config:v5'

export const DEFAULT_FACADE_CONFIG: FacadeConfig = {
  mode: 'auto',
  overrideScroll: false,
  scrollPreview: 0,

  fov: 36,
  fovEnd: 32,
  fovMobile: 35,
  fovMobileEnd: 35,
  camStartX: 7,
  camStartY: 10,
  camStartZ: 52,
  camEndX: -3,
  camEndY: 6,
  camEndZ: 43,
  targetX: -3,
  targetY: 7,
  targetZ: 1.5,
  targetEndX: -2.5,
  targetEndY: 7,
  targetEndZ: 4,
  autoDuration: 6,
  autoHold: 3,
  autoLoop: false,
  autoRotate: false,
  autoRotateSpeed: 1.8,

  dawnColor: '#f2d3b3',
  duskColor: '#e6b089',
  skyZenithColor: '#3877a6',
  skyHorizonColor: '#ffe2be',
  skyGroundColor: '#c8a381',
  skyGlowColor: '#ffbe74',
  cloudLitColor: '#fff1df',
  cloudShadowColor: '#a9b6cf',
  fogEnabled: true,
  fogColor: '#e8c8a8',
  fogNear: 60,
  fogFar: 210,
  exposure: 1.02,
  toneMapping: 'ACESFilmic',

  sunColor: '#ffb56b',
  sunIntensity: 3.6,
  sunStartX: 10,
  sunEndX: 12,
  sunStartY: 8,
  sunEndY: 8.5,
  sunZ: -47,
  shadows: true,
  shadowBias: -0.0002,
  shadowNormalBias: 0.08,

  hemiSkyColor: '#ffe6cc',
  hemiGroundColor: '#6b5442',
  hemiIntensity: 1.2,
  ambientColor: '#ffffff',
  ambientIntensity: 0,
  fillColor: '#ffd0a0',
  fillIntensity: 1.35,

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

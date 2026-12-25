import { useEffect, useRef, useState } from 'react'
import { damp2 } from 'maath/easing'
import type { SceneProps } from './CinematicHome'
import { gardenBirds } from './gardenBirds'
import { createGardenEnvironment, type GardenEnvironmentHandle } from './gardenEnvironment'
import { upgradeGltfPbr, type PbrUpgradeHandle } from './pbrMaterials'
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { porchLanterns } from './porchLanterns'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import GUI from 'lil-gui'
import {
  clearFacadeConfig,
  DEFAULT_FACADE_CONFIG,
  loadFacadeConfig,
  saveFacadeConfig,
  type FacadeConfig,
  type ToneMappingName,
} from './facadeConfig'

const POST_TONE = {
  ACESFilmic: ToneMappingMode.ACES_FILMIC,
  Neutral: ToneMappingMode.NEUTRAL,
  Reinhard: ToneMappingMode.REINHARD,
  Linear: ToneMappingMode.LINEAR,
}

const TONE_MAP: Record<ToneMappingName, THREE.ToneMapping> = {
  ACESFilmic: THREE.ACESFilmicToneMapping,
  Neutral: THREE.NeutralToneMapping,
  Reinhard: THREE.ReinhardToneMapping,
  Linear: THREE.LinearToneMapping,
}

type WindKind = 'grass' | 'fern' | 'tree' | 'shrub'

const WIND_KIND_BY_MATERIAL: Record<string, WindKind> = {
  'Lawn grass': 'grass',
  Fern: 'fern',
  'Tree small leaves': 'tree',
  'Island leaves': 'tree',
  'Big tree leaves': 'tree',
  'Tropical leaves': 'shrub',
  'Palm shade': 'tree',
  'Palm leaf': 'tree',
  'Palm light': 'tree',
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const SKY_FRAGMENT = /* glsl */ `
uniform sampler2D uCloud;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uGlow;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uSunDir;
uniform float uTime;
varying vec3 vDir;

float skyHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), f.x),
    mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float skyFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * skyNoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  vec3 sunDir = normalize(uSunDir);
  float t = pow(smoothstep(0.0, 0.62, max(d.y, 0.0)), 0.6);
  vec3 col = mix(uHorizon, uZenith, t);
  float sd = max(dot(d, sunDir), 0.0);

  // Soft drifting clouds, lit warm toward the low sun.
  vec2 cuv = d.xz / (max(d.y, 0.0) * 1.4 + 0.22) * 0.55;
  cuv += vec2(uTime * 0.006, uTime * 0.0025);
  float n = skyFbm(cuv * 1.6 + vec2(3.1, 1.7));
  float n2 = skyFbm(cuv * 3.6 + vec2(-2.0, 5.4));
  float cloud = smoothstep(0.46, 0.76, n * 0.74 + n2 * 0.34);
  cloud *= smoothstep(0.03, 0.2, d.y);
  float sunSide = clamp(pow(sd, 2.2) * 1.15 + 0.2, 0.0, 1.0);
  vec3 cloudCol = mix(uCloudShade, uCloudLit, sunSide);
  col = mix(col, cloudCol, cloud * 0.18);

  // Warm horizon band and multi-stage golden sun halo + crisp photographic disc.
  col += uGlow * (exp(-abs(d.y) * 7.5) * 0.22 + pow(sd, 22.0) * 0.34);
  // Two banks at different elevations and wind speeds around the dome.
  vec2 uv = vec2(atan(d.x, -d.z) / 3.141593, d.y);
  vec4 farBank = texture2D(uCloud, vec2(uv.x*4. + .66 + uTime*.0018, uv.y*4.4 + .06));
  vec4 nearBank = texture2D(uCloud, vec2(.22 - uv.x*2.8 - uTime*.003, uv.y*2.1 + .015));
  float cover = (1. - (1. - farBank.a)*(1. - nearBank.a)) * smoothstep(.0,.075,d.y);
  vec3 light = mix(uCloudShade, uCloudLit, .28 + .66 * pow(sd, 4.));
  col = mix(col, light * (.48 + .68 * max(farBank.r, nearBank.r)), cover*.34);
  float disc = smoothstep(0.99895, 0.99940, sd);
  vec3 sunCore = vec3(1.0, 0.88, 0.64) * 5.8 * disc;
  col += (uGlow * pow(sd, 360.0) * 1.15 + sunCore) * (1.0 - cover * 0.45);
  col = mix(uGround, col, smoothstep(-.12, .01, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`

const CLOUD_DECK_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const CLOUD_DECK_FRAGMENT = /* glsl */ `
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec3 uGlow;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uOpacity;
uniform float uSeed;
uniform float uSpeed;
varying vec2 vUv;
varying vec3 vWorldPos;

float cHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float cNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x),
    mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float cFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * cNoise(p);
    p = p * 2.07 + vec2(11.3, 7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 centered = (vUv - 0.5) * 2.0;
  float radial = 1.0 - smoothstep(0.18, 0.98, length(centered * vec2(0.92, 1.1)));
  vec2 p = centered * 2.15 + vec2(uSeed * 3.7 + uTime * uSpeed, uSeed * 1.9 + uTime * uSpeed * 0.35);
  float n = cFbm(p);
  float nDetail = cFbm(p * 2.3 + vec2(4.2, -2.6));
  float density = smoothstep(0.38, 0.78, n * 0.72 + nDetail * 0.32) * radial;
  if (density < 0.008) discard;

  vec3 viewDir = normalize(vWorldPos - cameraPosition);
  float sunAlign = max(dot(viewDir, normalize(uSunDir)), 0.0);
  float silverLining = pow(sunAlign, 5.0) * (1.0 - density * 0.45);
  float heightShade = clamp(0.45 + n * 0.55 + (1.0 - vUv.y) * 0.14, 0.0, 1.0);
  vec3 col = mix(uCloudShade, uCloudLit, heightShade);
  col += uGlow * silverLining * 0.55;

  // Smoothly fade near camera so fly-through never hard-clips or whites out the lens.
  float camDist = length(vWorldPos - cameraPosition);
  float nearFade = smoothstep(3.0, 10.5, camDist);
  float alpha = density * uOpacity * nearFade;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`

export function FacadeExperience({ onReady, onProgress }: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLElement>(null)
  const guiRef = useRef<GUI | null>(null)
  const onProgressRef = useRef(onProgress)
  const [failed, setFailed] = useState(false)
  const [panelOpen, setPanelOpen] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('studio'),
  )
  const [orbitActive, setOrbitActive] = useState(() => loadFacadeConfig().mode === 'orbit')
  const [toast, setToast] = useState<string | null>(null)

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2200)
  }

  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  useEffect(() => { if (failed) onReady?.(null) }, [failed, onReady])

  useEffect(() => {
    const el = host.current
    const root = section.current
    if (!el || !root) return

    let disposed = false
    let raf = 0
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch {
      queueMicrotask(() => {
        if (!disposed) setFailed(true)
      })
      return
    }

    const cfg: FacadeConfig = loadFacadeConfig()
    let autoSave = true

    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = TONE_MAP[cfg.toneMapping] ?? THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = cfg.exposure
    renderer.shadowMap.enabled = cfg.shadows
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.domElement.style.opacity = '0'
    let presented = false
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 260)
    // Keep the direct MSAA path on small screens and GPUs without floating-point targets.
    const post = el.clientWidth >= 960 && renderer.extensions.has('EXT_color_buffer_float')
    const composer = post ? new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType, multisampling: Math.min(4, renderer.capabilities.maxSamples),
    }) : null
    const tone = composer ? new ToneMappingEffect({ mode: POST_TONE[cfg.toneMapping] }) : null
    if (composer && tone) {
      renderer.toneMapping = THREE.NoToneMapping
      composer.addPass(new RenderPass(scene, camera))
      const bloom = new BloomEffect({ luminanceThreshold: 1.15, intensity: .38, mipmapBlur: true, radius: .62 })
      composer.addPass(new EffectPass(camera, bloom, tone))
    }
    const glazing = new Set<THREE.MeshStandardMaterial>()
    const reflectGarden = (m: THREE.MeshStandardMaterial) => {
      m.envMap = scene.environment
      m.envMapRotation.set(.055, -2.52, 0)
      m.envMapIntensity = 1.05
      m.roughness = .055
      m.color.set(m.name === 'Gable warm glazing' ? '#b4977e' : '#835433')
      m.needsUpdate = true
    }
    new HDRLoader().load('/models/spruit_sunrise_1k.hdr', texture => {
      if (disposed) return texture.dispose()
      texture.mapping = THREE.EquirectangularReflectionMapping
      scene.environment = texture
      scene.environmentIntensity = .68
      scene.environmentRotation.y = 1.7
      glazing.forEach(reflectGarden)
    })
    const sky = new THREE.Color(cfg.dawnColor)
    const dawn = new THREE.Color(cfg.dawnColor)
    const dusk = new THREE.Color(cfg.duskColor)
    scene.background = sky

    const fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar)
    scene.fog = cfg.fogEnabled ? fog : null

    // Shared wind + cloud drift clock
    const windTime = { value: 0 }

    // Golden-hour sky dome: zenith blue fading to a warm horizon band, drifting clouds and a low sun disc.
    const clouds = new THREE.TextureLoader().load('/images/cloud2-soft.avif')
    clouds.wrapS = THREE.MirroredRepeatWrapping
    const skyUniforms = {
      uCloud: { value: clouds },
      uZenith: { value: new THREE.Color(cfg.skyZenithColor) },
      uHorizon: { value: new THREE.Color(cfg.skyHorizonColor) },
      uGround: { value: new THREE.Color(cfg.skyGroundColor) },
      uGlow: { value: new THREE.Color(cfg.skyGlowColor) },
      uCloudLit: { value: new THREE.Color(cfg.cloudLitColor) },
      uCloudShade: { value: new THREE.Color(cfg.cloudShadowColor) },
      uSunDir: { value: new THREE.Vector3(cfg.sunStartX, cfg.sunStartY, cfg.sunStartZ).normalize() },
      uTime: windTime,
    }
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(200, 32, 16),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    )
    skyDome.frustumCulled = false
    scene.add(skyDome)

    // Layered procedural fBM fly-through cloud decks (upper sea of clouds + mid break-through wisps).
    const cloudGroup = new THREE.Group()
    const cloudGeo = new THREE.PlaneGeometry(1, 1)
    const cloudMaterials: THREE.ShaderMaterial[] = []
    const cloudDeckDefs: Array<[number, number, number, number, number, number, number, number, number]> = [
      // [x, y, z, width, height, rotX, opacity, seed, speed]
      // Upper wispy deck (camera starts above at Y=34.0)
      [-28, 29.5, 42, 46, 26, -1.42, 0.56, 1.1, 0.012],
      [-8, 30.2, 34, 52, 28, -1.46, 0.48, 2.3, 0.010],
      [14, 28.8, 26, 48, 24, -1.40, 0.44, 3.7, 0.009],
      [-36, 27.6, 24, 44, 24, -1.48, 0.50, 4.9, 0.011],
      [-14, 27.2, 16, 42, 22, -1.44, 0.42, 6.2, 0.013],
      [-24, 31.2, 50, 56, 30, -1.45, 0.60, 7.4, 0.008],
      [4, 29.8, 46, 48, 26, -1.43, 0.46, 8.8, 0.010],
      // Mid break-through deck ringing the descent path (clean pocket along camera center)
      [-31, 22.8, 36, 34, 18, -1.25, 0.52, 10.2, 0.014],
      [-6, 23.4, 34, 32, 16, -1.22, 0.48, 11.6, 0.013],
      [-30, 19.6, 24, 30, 16, -1.18, 0.46, 12.9, 0.015],
      [6, 20.5, 24, 36, 18, -1.20, 0.44, 14.1, 0.012],
      [-28, 17.2, 38, 28, 15, -1.12, 0.42, 15.5, 0.016],
      [-1, 18.0, 40, 32, 16, -1.16, 0.40, 16.8, 0.013],
      [-29, 24.5, 16, 34, 18, -1.30, 0.48, 18.3, 0.011],
      [14, 19.2, 18, 38, 18, -1.24, 0.40, 19.7, 0.010],
      [-16, 21.8, 46, 38, 18, -1.32, 0.50, 21.1, 0.012],
    ]
    for (const [cx, cy, cz, cw, ch, rotX, op, seed, speed] of cloudDeckDefs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_DECK_VERTEX,
        fragmentShader: CLOUD_DECK_FRAGMENT,
        uniforms: {
          uCloudLit: skyUniforms.uCloudLit,
          uCloudShade: skyUniforms.uCloudShade,
          uGlow: skyUniforms.uGlow,
          uSunDir: skyUniforms.uSunDir,
          uTime: windTime,
          uOpacity: { value: op },
          uSeed: { value: seed },
          uSpeed: { value: speed },
        },
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      })
      cloudMaterials.push(mat)
      const mesh = new THREE.Mesh(cloudGeo, mat)
      mesh.position.set(cx, cy, cz)
      mesh.scale.set(cw, ch, 1)
      mesh.rotation.set(rotX, 0, seed * 0.45)
      mesh.renderOrder = 2
      cloudGroup.add(mesh)
    }
    scene.add(cloudGroup)

    // Distant wispy horizon cloud banks reusing existing transparent PNG assets (keep sun pocket clear).
    const texLoader = new THREE.TextureLoader()
    const cloudsBack = texLoader.load('/images/clouds-back.png')
    const cloudsFront = texLoader.load('/images/clouds-front.png')
    const horizonCloudMats: THREE.MeshBasicMaterial[] = []
    const horizonBanks: Array<[THREE.Texture, number, number, number, number, number, number]> = [
      [cloudsBack, -58, 22, -98, 118, 46, 0.42],
      [cloudsFront, -96, 17, -42, 108, 42, 0.36],
      [cloudsBack, -18, 28, -118, 112, 44, 0.34],
      [cloudsFront, 96, 16, 48, 104, 40, 0.30],
    ]
    for (const [tex, hx, hy, hz, hw, hh, op] of horizonBanks) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(cfg.cloudLitColor).lerp(new THREE.Color(cfg.cloudShadowColor), 0.35),
        transparent: true,
        opacity: op,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      })
      horizonCloudMats.push(mat)
      const bank = new THREE.Mesh(cloudGeo, mat)
      bank.position.set(hx, hy, hz)
      bank.scale.set(hw, hh, 1)
      bank.lookAt(0, hy * 0.65, 18)
      bank.renderOrder = 1
      scene.add(bank)
    }

    const fly = gardenBirds(scene)
    const gaze = new THREE.Vector2()
    const pointer = new THREE.Vector2()
    const track = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const rect = el.getBoundingClientRect()
      pointer.set(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height)
    }
    const reset = () => pointer.set(0, 0)
    const stage = root.parentElement!
    stage.addEventListener('pointermove', track)
    stage.addEventListener('pointerleave', reset)

    const hemi = new THREE.HemisphereLight(cfg.hemiSkyColor, cfg.hemiGroundColor, cfg.hemiIntensity)
    scene.add(hemi)

    const ambient = new THREE.AmbientLight(cfg.ambientColor, cfg.ambientIntensity)
    scene.add(ambient)

    // Warm front-left fill so the facade glows while the visible sun sits low behind the house.
    const fill = new THREE.DirectionalLight(cfg.fillColor, cfg.fillIntensity)
    fill.position.set(24, 21, 34)
    fill.castShadow = cfg.shadows
    fill.shadow.mapSize.set(1024, 1024)
    Object.assign(fill.shadow.camera, { left: -17, right: 17, top: 14, bottom: -17, near: 1, far: 85 })
    fill.shadow.camera.updateProjectionMatrix()
    fill.shadow.normalBias = .032
    fill.shadow.radius = 3
    fill.shadow.autoUpdate = false
    fill.shadow.needsUpdate = true
    scene.add(fill)

    const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity)
    sun.position.set(cfg.sunStartX, cfg.sunStartY, cfg.sunStartZ)
    sun.castShadow = cfg.shadows
    const shadowSize = el.clientWidth < 820 ? 1024 : 2048
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    Object.assign(sun.shadow.camera, {
      left: -24,
      right: 24,
      top: 18,
      bottom: -15,
      near: 1,
      far: 160,
    })
    sun.shadow.bias = cfg.shadowBias
    sun.shadow.normalBias = cfg.shadowNormalBias
    sun.shadow.radius = 2.4
    sun.shadow.camera.updateProjectionMatrix()
    scene.add(sun)

    // Interactive OrbitControls (active when mode === 'orbit')
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.target.set(cfg.targetX, cfg.targetY, cfg.targetZ)
    controls.enabled = cfg.mode === 'orbit'
    controls.autoRotate = cfg.autoRotate
    controls.autoRotateSpeed = cfg.autoRotateSpeed
    controls.update()

    // Sky-to-facade centripetal CatmullRomCurve3 descent starting above the cloud deck.
    const posPoints = [
      new THREE.Vector3(cfg.camStartX, cfg.camStartY, cfg.camStartZ),
      new THREE.Vector3(-20.5, 22.5, 36.0),
      new THREE.Vector3(-16.8, 12.0, 29.0),
      new THREE.Vector3(-14.2, 5.2, 23.2),
      new THREE.Vector3(cfg.camEndX, cfg.camEndY, cfg.camEndZ),
    ]
    const tgtPoints = [
      new THREE.Vector3(cfg.targetX, cfg.targetY, cfg.targetZ),
      new THREE.Vector3(-1.5, 3.8, 3.2),
      new THREE.Vector3(-1.8, 3.2, 4.4),
      new THREE.Vector3(-2.0, 2.4, 5.3),
      new THREE.Vector3(cfg.targetEndX, cfg.targetEndY, cfg.targetEndZ),
    ]
    const posCurve = new THREE.CatmullRomCurve3(posPoints, false, 'centripetal', 0.5)
    const tgtCurve = new THREE.CatmullRomCurve3(tgtPoints, false, 'centripetal', 0.5)
    const curvePos = new THREE.Vector3()
    const curveTgt = new THREE.Vector3()

    const applyEnvironment = () => {
      dawn.set(cfg.dawnColor)
      dusk.set(cfg.duskColor)
      skyUniforms.uZenith.value.set(cfg.skyZenithColor)
      skyUniforms.uHorizon.value.set(cfg.skyHorizonColor)
      skyUniforms.uGround.value.set(cfg.skyGroundColor)
      skyUniforms.uGlow.value.set(cfg.skyGlowColor)
      skyUniforms.uCloudLit.value.set(cfg.cloudLitColor)
      skyUniforms.uCloudShade.value.set(cfg.cloudShadowColor)
      horizonCloudMats.forEach((m) =>
        m.color.copy(skyUniforms.uCloudLit.value).lerp(skyUniforms.uCloudShade.value, 0.35),
      )
      posPoints[0].set(cfg.camStartX, cfg.camStartY, cfg.camStartZ)
      posPoints[4].set(cfg.camEndX, cfg.camEndY, cfg.camEndZ)
      tgtPoints[0].set(cfg.targetX, cfg.targetY, cfg.targetZ)
      tgtPoints[4].set(cfg.targetEndX, cfg.targetEndY, cfg.targetEndZ)
      posCurve.updateArcLengths()
      tgtCurve.updateArcLengths()
      fog.color.set(cfg.fogColor)
      fog.near = cfg.fogNear
      fog.far = cfg.fogFar
      scene.fog = cfg.fogEnabled ? fog : null

      if (tone) tone.mode = POST_TONE[cfg.toneMapping]
      else renderer.toneMapping = TONE_MAP[cfg.toneMapping] ?? THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = cfg.exposure
      renderer.shadowMap.enabled = cfg.shadows

      sun.color.set(cfg.sunColor)
      sun.intensity = cfg.sunIntensity
      sun.castShadow = cfg.shadows
      sun.shadow.bias = cfg.shadowBias
      sun.shadow.normalBias = cfg.shadowNormalBias

      hemi.color.set(cfg.hemiSkyColor)
      hemi.groundColor.set(cfg.hemiGroundColor)
      hemi.intensity = cfg.hemiIntensity

      ambient.color.set(cfg.ambientColor)
      ambient.intensity = cfg.ambientIntensity

      fill.castShadow = cfg.shadows
      fill.shadow.needsUpdate = true
      fill.color.set(cfg.fillColor)
      fill.intensity = cfg.fillIntensity

      controls.enabled = cfg.mode === 'orbit'
      controls.autoRotate = cfg.autoRotate
      controls.autoRotateSpeed = cfg.autoRotateSpeed
      controls.target.set(cfg.targetX, cfg.targetY, cfg.targetZ)
      setOrbitActive(cfg.mode === 'orbit')

      const mobile = el.clientWidth < 700
      camera.fov = mobile ? cfg.fovMobile : cfg.fov
      camera.updateProjectionMatrix()

      if (model) {
        model.position.set(cfg.modelX, cfg.modelY, cfg.modelZ)
        model.rotation.y = THREE.MathUtils.degToRad(cfg.modelRotY)
        model.scale.set(.805,1,.718).multiplyScalar(cfg.modelScale)
      }

      if (autoSave) saveFacadeConfig(cfg)
    }

    // Wind reaction: vertex-driven sway for the lawn (traveling gust ripples + normal shimmer) and ferns (bending).
    const windStart = performance.now()
    const windPatched = new WeakSet<THREE.Material>()
    const patchWind = (mat: THREE.Material, kind: WindKind) => {
      if (windPatched.has(mat)) return
      windPatched.add(mat)
      const normalsByKind: Record<WindKind, string> = {
        grass: `float gPhase=position.x*0.34+position.z*0.19+uTime*1.35;
             float gGust=pow(max(0.0,sin(position.x*0.06+position.z*0.045+uTime*0.45)),3.0);
             objectNormal.x+=cos(gPhase)*0.22*(0.3+gGust);
             objectNormal.z+=cos(gPhase)*0.12*(0.3+gGust);
             objectNormal=normalize(objectNormal);`,
        fern: `float fH=clamp((position.y-0.70)/0.55,0.0,1.0);
             float fBend=fH*fH;
             float fPhase=uTime*1.7+position.x*0.85+position.z*0.65;
             float fPhase2=uTime*2.9+position.x*2.1-position.z*1.6;
             float fSway=sin(fPhase)*0.6+sin(fPhase2)*0.25+0.35*sin(uTime*0.55+position.x*0.12+position.z*0.09);`,
        tree: `float tH=clamp(position.y/5.5,0.0,1.0);
             vec4 tWp=modelMatrix*vec4(position,1.0);
             float tPh=uTime*1.15+tWp.x*0.42+tWp.z*0.36;
             float tPh2=uTime*2.4+tWp.x*1.25-tWp.z*1.05;
             float tSway=sin(tPh)*0.6+sin(tPh2)*0.3+0.3*sin(uTime*0.42+tWp.x*0.11+tWp.z*0.09);
             objectNormal.x+=cos(tPh)*0.18*tH;
             objectNormal.z+=cos(tPh2)*0.12*tH;
             objectNormal=normalize(objectNormal);`,
        shrub: `float sH=clamp(position.y/0.6,0.0,1.0);
             vec4 sWp=modelMatrix*vec4(position,1.0);
             float sPh=uTime*2.1+sWp.x*1.7+sWp.z*1.35;
             float sPh2=uTime*3.4+sWp.x*3.1-sWp.z*2.6;
             float sSway=sin(sPh)*0.6+sin(sPh2)*0.3;`,
      }
      const motionByKind: Record<WindKind, string> = {
        grass: `float gPhase2=position.x*0.92-position.z*0.57+uTime*2.4;
             float gWave=sin(gPhase)*0.6+sin(gPhase2)*0.28;
             transformed.y+=gWave*(0.03+gGust*0.07);`,
        fern: `transformed.x+=fSway*0.06*fBend;
             transformed.z+=sin(fPhase*0.9+1.3)*0.04*fBend;
             transformed.y-=abs(fSway)*fSway*0.012*fBend;`,
        tree: `float tBend=tH*tH;
             transformed.x+=tSway*0.15*tBend;
             transformed.z+=sin(tPh*0.8+1.7)*0.09*tBend;
             transformed.y-=abs(tSway)*tSway*0.02*tBend;`,
        shrub: `float sBend=sH*sH;
             transformed.x+=sSway*0.045*sBend;
             transformed.z+=sin(sPh*0.9+1.1)*0.03*sBend;
             transformed.y-=abs(sSway)*sSway*0.008*sBend;`,
      }
      const normals = normalsByKind[kind]
      const motion = motionByKind[kind]
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = windTime
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normals}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\n${motion}`)
      }
      mat.customProgramCacheKey = () => `wind-${kind}`
      mat.needsUpdate = true
    }

    let swing: ReturnType<typeof porchLanterns> | undefined
    let model: THREE.Object3D | undefined
    let pbrHandle: PbrUpgradeHandle | undefined
    let gardenEnv: GardenEnvironmentHandle | undefined
    let autoStart = performance.now()
    let lastPct = -1
    const draco = new DRACOLoader()
    draco.setDecoderPath('/draco/')
    draco.preload()
    const gltfLoader = new GLTFLoader()
    gltfLoader.setDRACOLoader(draco)
    gltfLoader.load(
      '/models/aarambika-concept.glb',
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true
            o.receiveShadow = true
            const mats = Array.isArray(o.material) ? o.material : [o.material]
            mats.forEach((m) => {
              if (m instanceof THREE.MeshStandardMaterial) {
                if (m.name === 'Dark teak') m.color.setRGB(2.3, 3.6, 5)
                if (m.name === 'Weathered roof tiles') m.color.setRGB(.86,.76,.73)
                if (m.name === 'Ivory plaster') m.color.setRGB(2.1,1.84,1.49)
                if (/glass|glazing/i.test(m.name)) {
                  glazing.add(m)
                  if (scene.environment) reflectGarden(m)
                }
                if (m.name.startsWith('Garden ') && m.transparent) {
                  m.transparent = false
                  m.depthWrite = true
                  m.alphaTest = .45
                }
                if (m.name === 'Lawn grass') m.color.set('#94a17c')
                if (m.name === 'Grass blades') m.side = THREE.DoubleSide
                if (m.map) m.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
              }
              const kind = WIND_KIND_BY_MATERIAL[m.name]
              if (kind) patchWind(m, kind)
            })
          }
        })
        if (!disposed) {
          model = gltf.scene
          model.position.set(cfg.modelX, cfg.modelY, cfg.modelZ)
          model.rotation.y = THREE.MathUtils.degToRad(cfg.modelRotY)
          model.scale.set(.805,1,.718).multiplyScalar(cfg.modelScale)
          const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy())
          pbrHandle = upgradeGltfPbr(model, scene.environment, maxAniso)
          gardenEnv = createGardenEnvironment(scene, windTime, { groundY: 0, maxAniso, pbr: pbrHandle })
          swing = porchLanterns(model)
          scene.add(model)
          autoStart = performance.now()
        }
      },
      event => {
        if (disposed) return
        if (event.total > 0) {
          const p = Math.min(1, Math.max(0, event.loaded / event.total))
          stage.parentElement?.style.setProperty('--download', String(p))
          const pct = Math.round(p * 100)
          if (pct !== lastPct) {
            lastPct = pct
            onProgressRef.current?.(p)
          }
        } else {
          onProgressRef.current?.(null)
        }
      },
      () => {
        if (!disposed) setFailed(true)
      },
    )

    // ==================== Build lil-gui Studio Controller ====================
    const gui = new GUI({ title: 'Facade 3D Environment' })
    guiRef.current = gui
    gui.hide()

    const saveActions = {
      autoSave: true,
      saveNow: () => {
        saveFacadeConfig(cfg)
        notify('Saved to browser storage')
      },
      copyJSON: () => {
        const json = JSON.stringify(cfg, null, 2)
        navigator.clipboard
          ?.writeText(json)
          .then(() => notify('Copied JSON config!'))
          .catch(() => notify('Clipboard blocked — use Download JSON'))
      },
      downloadJSON: () => {
        const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'aarambika-facade-config.json'
        a.click()
        URL.revokeObjectURL(url)
        notify('Downloaded JSON config')
      },
      captureAsStart: () => {
        cfg.camStartX = Number(camera.position.x.toFixed(2))
        cfg.camStartY = Number(camera.position.y.toFixed(2))
        cfg.camStartZ = Number(camera.position.z.toFixed(2))
        cfg.targetX = Number(controls.target.x.toFixed(2))
        cfg.targetY = Number(controls.target.y.toFixed(2))
        cfg.targetZ = Number(controls.target.z.toFixed(2))
        gui.controllersRecursive().forEach((c) => c.updateDisplay())
        applyEnvironment()
        notify('Captured Orbit camera as Start')
      },
      captureAsEnd: () => {
        cfg.camEndX = Number(camera.position.x.toFixed(2))
        cfg.camEndY = Number(camera.position.y.toFixed(2))
        cfg.camEndZ = Number(camera.position.z.toFixed(2))
        cfg.targetEndX = Number(controls.target.x.toFixed(2))
        cfg.targetEndY = Number(controls.target.y.toFixed(2))
        cfg.targetEndZ = Number(controls.target.z.toFixed(2))
        gui.controllersRecursive().forEach((c) => c.updateDisplay())
        applyEnvironment()
        notify('Captured Orbit camera as End')
      },
      resetDefaults: () => {
        Object.assign(cfg, DEFAULT_FACADE_CONFIG)
        clearFacadeConfig()
        gui.controllersRecursive().forEach((c) => c.updateDisplay())
        applyEnvironment()
        notify('Reset to defaults')
      },
    }

    const onChange = () => applyEnvironment()

    const fCam = gui.addFolder('Camera & Mode')
    fCam.add(cfg, 'mode', ['auto', 'scroll', 'orbit']).name('Camera Mode').onChange(onChange)
    fCam.add(cfg, 'overrideScroll').name('Manual Scrub').onChange(onChange)
    fCam.add(cfg, 'scrollPreview', 0, 1, 0.01).name('Scrub Progress').onChange(onChange)
    fCam.add(cfg, 'autoDuration', 4, 60, 1).name('Cinematic Duration (s)').onChange(onChange)
    fCam.add(cfg, 'autoHold', 0, 15, 0.5).name('End Hold (s)').onChange(onChange)
    fCam.add(cfg, 'autoLoop').name('Loop (Ping-Pong)').onChange(onChange)
    fCam.add(cfg, 'fov', 20, 80, 1).name('Desktop FOV Start').onChange(onChange)
    fCam.add(cfg, 'fovEnd', 20, 80, 1).name('Desktop FOV End').onChange(onChange)
    fCam.add(cfg, 'fovMobile', 20, 90, 1).name('Mobile FOV Start').onChange(onChange)
    fCam.add(cfg, 'fovMobileEnd', 20, 90, 1).name('Mobile FOV End').onChange(onChange)
    fCam.add(cfg, 'camStartX', -60, 60, 0.5).name('Start X').onChange(onChange)
    fCam.add(cfg, 'camStartY', -10, 60, 0.5).name('Start Y').onChange(onChange)
    fCam.add(cfg, 'camStartZ', 5, 90, 0.5).name('Start Z').onChange(onChange)
    fCam.add(cfg, 'camEndX', -60, 60, 0.5).name('End X').onChange(onChange)
    fCam.add(cfg, 'camEndY', -10, 60, 0.5).name('End Y').onChange(onChange)
    fCam.add(cfg, 'camEndZ', 5, 90, 0.5).name('End Z').onChange(onChange)
    fCam.add(cfg, 'targetX', -30, 30, 0.5).name('LookAt Start X').onChange(onChange)
    fCam.add(cfg, 'targetY', -10, 20, 0.5).name('LookAt Start Y').onChange(onChange)
    fCam.add(cfg, 'targetZ', -30, 30, 0.5).name('LookAt Start Z').onChange(onChange)
    fCam.add(cfg, 'targetEndX', -30, 30, 0.5).name('LookAt End X').onChange(onChange)
    fCam.add(cfg, 'targetEndY', -10, 20, 0.5).name('LookAt End Y').onChange(onChange)
    fCam.add(cfg, 'targetEndZ', -30, 30, 0.5).name('LookAt End Z').onChange(onChange)
    fCam.add(cfg, 'autoRotate').name('Orbit Auto-Rotate').onChange(onChange)
    fCam.add(cfg, 'autoRotateSpeed', 0.1, 4, 0.1).name('Rotate Speed').onChange(onChange)
    fCam.add(saveActions, 'captureAsStart').name('Use Orbit → Start')
    fCam.add(saveActions, 'captureAsEnd').name('Use Orbit → End')

    const fSky = gui.addFolder('Sky & Atmosphere')
    fSky.addColor(cfg, 'dawnColor').name('Dawn Sky').onChange(onChange)
    fSky.addColor(cfg, 'duskColor').name('Dusk Sky').onChange(onChange)
    fSky.addColor(cfg, 'skyZenithColor').name('Sky Zenith').onChange(onChange)
    fSky.addColor(cfg, 'skyHorizonColor').name('Sky Horizon').onChange(onChange)
    fSky.addColor(cfg, 'skyGroundColor').name('Sky Ground Haze').onChange(onChange)
    fSky.addColor(cfg, 'skyGlowColor').name('Sun Glow').onChange(onChange)
    fSky.addColor(cfg, 'cloudLitColor').name('Cloud Lit').onChange(onChange)
    fSky.addColor(cfg, 'cloudShadowColor').name('Cloud Shade').onChange(onChange)
    fSky.add(cfg, 'fogEnabled').name('Fog Enabled').onChange(onChange)
    fSky.addColor(cfg, 'fogColor').name('Fog Color').onChange(onChange)
    fSky.add(cfg, 'fogNear', 5, 120, 1).name('Fog Near').onChange(onChange)
    fSky.add(cfg, 'fogFar', 30, 300, 1).name('Fog Far').onChange(onChange)
    fSky.add(cfg, 'toneMapping', ['ACESFilmic', 'Neutral', 'Reinhard', 'Linear']).name('Tone Mapping').onChange(onChange)
    fSky.add(cfg, 'exposure', 0.25, 2.5, 0.02).name('Exposure').onChange(onChange)
    fSky.close()

    const fLight = gui.addFolder('Lighting')
    fLight.addColor(cfg, 'sunColor').name('Sun Color').onChange(onChange)
    fLight.add(cfg, 'sunIntensity', 0, 8, 0.05).name('Sun Intensity').onChange(onChange)
    fLight.add(cfg, 'sunStartX', -100, 100, 0.5).name('Sun Start X').onChange(onChange)
    fLight.add(cfg, 'sunEndX', -100, 100, 0.5).name('Sun End X').onChange(onChange)
    fLight.add(cfg, 'sunStartY', 2, 50, 0.5).name('Sun Start Y').onChange(onChange)
    fLight.add(cfg, 'sunEndY', 2, 50, 0.5).name('Sun End Y').onChange(onChange)
    fLight.add(cfg, 'sunStartZ', -90, 40, 0.5).name('Sun Start Z').onChange(onChange)
    fLight.add(cfg, 'sunEndZ', -90, 40, 0.5).name('Sun End Z').onChange(onChange)
    fLight.add(cfg, 'shadows').name('Shadows').onChange(onChange)
    fLight.add(cfg, 'shadowBias', -0.005, 0.005, 0.0001).name('Shadow Bias').onChange(onChange)
    fLight.add(cfg, 'shadowNormalBias', 0, 0.5, 0.01).name('Normal Bias').onChange(onChange)
    fLight.addColor(cfg, 'hemiSkyColor').name('Hemi Sky').onChange(onChange)
    fLight.addColor(cfg, 'hemiGroundColor').name('Hemi Ground').onChange(onChange)
    fLight.add(cfg, 'hemiIntensity', 0, 4, 0.05).name('Hemi Intensity').onChange(onChange)
    fLight.addColor(cfg, 'ambientColor').name('Ambient Color').onChange(onChange)
    fLight.add(cfg, 'ambientIntensity', 0, 2, 0.05).name('Ambient Intensity').onChange(onChange)
    fLight.addColor(cfg, 'fillColor').name('Facade Fill Color').onChange(onChange)
    fLight.add(cfg, 'fillIntensity', 0, 4, 0.05).name('Facade Fill Intensity').onChange(onChange)
    fLight.close()

    const fModel = gui.addFolder('Model Transform')
    fModel.add(cfg, 'modelX', -30, 30, 0.25).name('Pos X').onChange(onChange)
    fModel.add(cfg, 'modelY', -20, 20, 0.25).name('Pos Y').onChange(onChange)
    fModel.add(cfg, 'modelZ', -30, 30, 0.25).name('Pos Z').onChange(onChange)
    fModel.add(cfg, 'modelRotY', -180, 180, 1).name('Rotate Y°').onChange(onChange)
    fModel.add(cfg, 'modelScale', 0.2, 3, 0.02).name('Scale').onChange(onChange)
    fModel.close()

    const fSave = gui.addFolder('Save & Export')
    fSave
      .add(saveActions, 'autoSave')
      .name('Auto-Save')
      .onChange((v: boolean) => {
        autoSave = v
      })
    fSave.add(saveActions, 'saveNow').name('Save to Browser')
    fSave.add(saveActions, 'copyJSON').name('Copy JSON Config')
    fSave.add(saveActions, 'downloadJSON').name('Download JSON')
    fSave.add(saveActions, 'resetDefaults').name('Reset Defaults')

    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight || 1
      if (composer) composer.setSize(w, h)
      else renderer.setSize(w, h)
      // Shift the horizon down while keeping the vertical pillars parallel.
      const shift = w < 700 ? .095 : .188
      if (w) camera.setViewOffset(w,h,0,-h*shift,w,h)
      camera.fov = w < 700 ? cfg.fovMobile : cfg.fov
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    // Cinematic progress: 0 = start pose, 1 = end pose. Plays automatically on landing.
    const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
    const autoProgress = (now: number) => {
      const duration = Math.max(1, cfg.autoDuration)
      const hold = Math.max(0, cfg.autoHold)
      const t = Math.max(0, (now - autoStart) / 1000)
      if (cfg.autoLoop) {
        const cycle = 2 * (duration + hold)
        const ct = ((t % cycle) + cycle) % cycle
        if (ct < duration) return easeInOut(ct / duration)
        if (ct < duration + hold) return 1
        if (ct < 2 * duration + hold) return 1 - easeInOut((ct - duration - hold) / duration)
        return 0
      }
      return easeInOut(Math.min(1, t / duration))
    }

    const hero = root.closest('.hero')
    let previous = performance.now()
    let lastSun = -1
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)

      if (!model) return
      const r = (hero ?? root).getBoundingClientRect()
      if (r.bottom <= 0 || r.top >= innerHeight || document.querySelector('dialog[open]')) {
        previous = now
        return
      }
      const travel = hero && !reduced ? THREE.MathUtils.clamp(-r.top / Math.max(1, r.height - el.clientHeight), 0, 1) : 0
      const elapsed = (now - previous) / 1000
      const delta = Math.min(.05, elapsed)
      previous = now
      if (!reduced) damp2(gaze, pointer, .35, delta)
      let p = 0
      if (cfg.mode === 'scroll') {
        p = cfg.overrideScroll ? cfg.scrollPreview : reduced ? 0.35 : travel
      } else if (cfg.mode === 'auto') {
        if (reduced) p = 1
        else if (cfg.overrideScroll) p = cfg.scrollPreview
        else p = autoProgress(now)
      }

      if (cfg.mode === 'orbit') {
        controls.update()
      } else {
        const mobile = el.clientWidth < 700
        const settleWeight = 0.25 + 0.75 * p
        const extra = Math.max(0, 1.65 - camera.aspect)
        const zOffset = extra * 6.2 * settleWeight
        posCurve.getPoint(p, curvePos)
        tgtCurve.getPoint(p, curveTgt)
        camera.position.set(
          curvePos.x + gaze.x * 0.52 - extra * 1.6 * settleWeight + travel * 2.4,
          curvePos.y + gaze.y * 0.24,
          curvePos.z + zOffset - travel * 3.25,
        )
        camera.lookAt(
          curveTgt.x + extra * 1.05 * settleWeight,
          curveTgt.y,
          curveTgt.z + extra * 1.65 * settleWeight,
        )
        const fov = THREE.MathUtils.lerp(
          mobile ? cfg.fovMobile : cfg.fov,
          mobile ? cfg.fovMobileEnd : cfg.fovEnd,
          p,
        )
        if (Math.abs(camera.fov - fov) > 0.001) {
          camera.fov = fov
          camera.updateProjectionMatrix()
        }
      }

      sky.lerpColors(dawn, dusk, p)
      sun.position.set(
        THREE.MathUtils.lerp(cfg.sunStartX, cfg.sunEndX, p),
        THREE.MathUtils.lerp(cfg.sunStartY, cfg.sunEndY, p),
        THREE.MathUtils.lerp(cfg.sunStartZ, cfg.sunEndZ, p),
      )
      skyDome.position.copy(camera.position)
      skyUniforms.uSunDir.value.copy(sun.position).normalize()
      if (!reduced) {
        windTime.value = (now - windStart) / 1000
        fly.update(Math.min(elapsed,.2))
        gardenEnv?.update(windTime.value)
      }
      // Once the sun settles, reuse the shadow atlas for the static architecture.
      sun.shadow.autoUpdate = !hero || p !== lastSun
      lastSun = p
      if (!reduced) swing?.(delta, windTime.value, gaze.x)
      if (composer) composer.render(delta)
      else renderer.render(scene, camera)
      if (!presented) {
        presented = true
        stage.parentElement?.style.setProperty('--download', '1')
        onProgressRef.current?.(1)
        renderer.domElement.style.opacity = '1'
        // Start sky dive right as the sanctuary doors part so users never miss the descent.
        autoStart = performance.now() + 350
        onReady?.({ release: (x,y) => fly.release(camera,x,y) })
      }
    }
    draw(performance.now())

    // Keyboard shortcut: Ctrl+Shift+G toggles the controller panel
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        setPanelOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      observer.disconnect()
      stage.removeEventListener('pointermove', track)
      stage.removeEventListener('pointerleave', reset)

      gardenEnv?.dispose()
      pbrHandle?.dispose()
      clouds.dispose()
      cloudsBack.dispose()
      cloudsFront.dispose()
      cloudGeo.dispose()
      cloudMaterials.forEach((m) => m.dispose())
      horizonCloudMats.forEach((m) => m.dispose())
      draco.dispose()
      controls.dispose()
      gui.destroy()
      guiRef.current = null
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          if (o instanceof THREE.InstancedMesh) o.dispose()
          o.geometry.dispose()
          const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach((m) => {
            for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose()
            m.dispose()
          })
        }
      })
      scene.environment?.dispose()
      sun.shadow.dispose()
      fill.shadow.dispose()
      composer?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [onReady])

  // Toggle panel visibility cleanly whenever panelOpen changes
  useEffect(() => {
    const gui = guiRef.current
    if (!gui) return
    if (panelOpen) gui.show()
    else gui.hide()
  }, [panelOpen, onReady])

  return (
    <section
      ref={section}
      aria-label="Aarambika 3D cinematic view"
      style={{ position: 'absolute', inset: 0, padding: 0, overflow: 'hidden' }}
    >
      <div
        ref={host}
        aria-hidden={!orbitActive}
        data-lenis-prevent={orbitActive || undefined}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: orbitActive ? 'auto' : 'none',
          cursor: orbitActive ? 'grab' : 'default',
          background: failed ? "url('/images/hero-sunrise.jpg') center / cover" : 'transparent',
        }}
      />

      {panelOpen && toast && (
        <div className="facade-ctrl-toast" role="status">
          {toast}
        </div>
      )}
    </section>
  )
}

import styles from './FacadeExperience.module.css'
import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { damp2 } from 'maath/easing'
import type { SceneProps } from './CinematicHome'
import { gardenBirds } from './gardenBirds'
import { createGardenEnvironment, type GardenEnvironmentHandle } from './gardenEnvironment'
import { upgradeGltfPbr, type PbrUpgradeHandle } from './pbrMaterials'
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { porchLanterns } from './porchLanterns'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type GUI from 'lil-gui'
import {
  clearFacadeConfig,
  DEFAULT_FACADE_CONFIG,
  loadFacadeConfig,
  saveFacadeConfig,
  type FacadeConfig,
  type ToneMappingName,
} from './facadeConfig'

// The reference frames the pavilion at this point on the original flight.
const OPENING_PROGRESS = 0.6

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

export function FacadeExperience({ onReady, onProgress }: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLElement>(null)
  const toggleStudio = useRef<((open: boolean) => void) | null>(null)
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

  useEffect(() => { if (failed) onReady?.(false) }, [failed, onReady])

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
    let saveToastTimer = 0
    const scheduleAutoSave = () => {
      if (!cfg.autoSave) return
      saveFacadeConfig(cfg)
      window.clearTimeout(saveToastTimer)
      saveToastTimer = window.setTimeout(() => notify('Auto-saved'), 450)
    }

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
    const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 2000)
    // Keep the direct MSAA path on small screens and GPUs without floating-point targets.
    const post = el.clientWidth >= 960 && renderer.extensions.has('EXT_color_buffer_float')
    const composer = post ? new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType, multisampling: Math.min(4, renderer.capabilities.maxSamples),
    }) : null
    const tone = composer ? new ToneMappingEffect({ mode: POST_TONE[cfg.toneMapping] }) : null
    const bloom = composer
      ? new BloomEffect({
          luminanceThreshold: cfg.bloomThreshold,
          intensity: cfg.bloomEnabled ? cfg.bloomIntensity : 0,
          mipmapBlur: true,
          radius: cfg.bloomRadius,
        })
      : null
    if (composer && tone && bloom) {
      renderer.toneMapping = THREE.NoToneMapping
      composer.addPass(new RenderPass(scene, camera))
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
    // Start the camera only after all first-frame dependencies have settled.
    let assetsReady = false
    const manager = new THREE.LoadingManager(() => { assetsReady = true })
    new HDRLoader(manager).load('/models/spruit_sunrise_1k.hdr', texture => {
      if (disposed) return texture.dispose()
      texture.mapping = THREE.EquirectangularReflectionMapping
      scene.environment = texture
      scene.environmentIntensity = cfg.envIntensity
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

    // Official Three.js physical Preetham Rayleigh+Mie Sky with Beer-powder clouds & optical solar disc.
    const skyObj = new Sky()
    // Sky writes far-plane depth. Draw after opaque geometry so depth testing
    // can reject covered pixels before running the atmospheric shader.
    skyObj.renderOrder = 1000
    skyObj.scale.setScalar(1400)
    // Expose live uniforms for solar disc intensity & HDR clamp so Bloom gives a clean halo, never a whiteout.
    skyObj.material.fragmentShader = skyObj.material.fragmentShader
      .replace(
        'uniform float time;',
        'uniform float time;\n\t\tuniform float uSunGlow;\n\t\tuniform float uMaxRadiance;',
      )
      .replace(
        'vec3 sundiscColor = ( 760.0 * sundisc ) * min( vSunE * Fex, 80.0 );',
        'vec3 sundiscColor = ( uSunGlow * sundisc ) * min( vSunE * Fex, vec3( 1.2 ) );',
      )
      .replace(
        'gl_FragColor = vec4( texColor, 1.0 );',
        'texColor = min( texColor, vec3( uMaxRadiance ) );\n\t\t\tgl_FragColor = vec4( texColor, 1.0 );',
      )
    skyObj.material.needsUpdate = true
    const skyUniforms = skyObj.material.uniforms
    skyUniforms.uSunGlow = { value: cfg.skySunGlow }
    skyUniforms.uMaxRadiance = { value: cfg.skyMaxRadiance }
    skyUniforms.turbidity.value = cfg.skyTurbidity
    skyUniforms.rayleigh.value = cfg.skyRayleigh
    skyUniforms.mieCoefficient.value = cfg.skyMieCoefficient
    skyUniforms.mieDirectionalG.value = cfg.skyMieDirectionalG
    skyUniforms.cloudScale.value = cfg.cloudScale
    skyUniforms.cloudSpeed.value = cfg.cloudSpeed
    skyUniforms.cloudCoverage.value = cfg.cloudCoverage
    skyUniforms.cloudDensity.value = cfg.cloudDensity
    skyUniforms.cloudElevation.value = cfg.cloudElevation
    skyUniforms.showSunDisc.value = cfg.skyShowSunDisc ? 1 : 0
    const sunDir = new THREE.Vector3(cfg.sunStartX, cfg.sunStartY, cfg.sunStartZ).normalize()
    skyUniforms.sunPosition.value.copy(sunDir).multiplyScalar(450000)
    scene.add(skyObj)

    // Real painted alpha cloud wisps placed softly along the Y=24 aerial descent path (distance-faded).
    const texLoader = new THREE.TextureLoader()
    const cloudsBack = texLoader.load('/images/clouds-back.png')
    const cloudsFront = texLoader.load('/images/clouds-front.png')
    const cloudGeo = new THREE.PlaneGeometry(1, 1)
    const flyClouds: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseOpacity: number; baseX: number; speed: number }> = []
    const cloudCardDefs: Array<[THREE.Texture, number, number, number, number, number, number, number]> = [
      // [tex, x, y, z, width, height, opacity, driftSpeed]
      // Flank the high sky softly outside the direct opening camera sightline so the
      // pavilion, meadow and closer mountains stay crisp without a cream veil.
      [cloudsBack, -44, 28.0, 26, 36, 14, 0.18, 0.16],
      [cloudsFront, 12, 29.0, 22, 32, 13, 0.16, -0.14],
      [cloudsBack, -38, 24.5, 18, 28, 11, 0.14, 0.12],
      [cloudsFront, 16, 25.0, 16, 28, 11, 0.12, -0.11],
    ]
    for (const [tex, cx, cy, cz, cw, ch, op, speed] of cloudCardDefs) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(cfg.cloudLitColor).lerp(new THREE.Color(cfg.cloudShadowColor), 0.2),
        transparent: true,
        opacity: op,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(cloudGeo, mat)
      mesh.position.set(cx, cy, cz)
      mesh.scale.set(cw, ch, 1)
      mesh.renderOrder = 2
      scene.add(mesh)
      flyClouds.push({ mesh, mat, baseOpacity: op, baseX: cx, speed })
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
    fill.position.set(cfg.fillX, cfg.fillY, cfg.fillZ)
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
      left: -56,
      right: 56,
      top: 46,
      bottom: -42,
      near: 1,
      far: 200,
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

    // Aerial-to-facade centripetal CatmullRomCurve3 descent keeping horizon, sun & forest in frame.
    const posPoints = [
      new THREE.Vector3(cfg.camStartX, cfg.camStartY, cfg.camStartZ),
      new THREE.Vector3(-18.9, 17.0, 44.5),
      new THREE.Vector3(-16.5, 11.4, 34.8),
      new THREE.Vector3(-14.2, 5.8, 26.2),
      new THREE.Vector3(cfg.camEndX, cfg.camEndY, cfg.camEndZ),
    ]
    const tgtPoints = [
      new THREE.Vector3(cfg.targetX, cfg.targetY, cfg.targetZ),
      new THREE.Vector3(-1.6, 8.7, 4.1),
      new THREE.Vector3(-1.75, 6.2, 4.7),
      new THREE.Vector3(-1.9, 3.7, 5.3),
      new THREE.Vector3(cfg.targetEndX, cfg.targetEndY, cfg.targetEndZ),
    ]
    const posCurve = new THREE.CatmullRomCurve3(posPoints, false, 'centripetal', 0.5)
    const tgtCurve = new THREE.CatmullRomCurve3(tgtPoints, false, 'centripetal', 0.5)
    const curvePos = new THREE.Vector3()
    const curveTgt = new THREE.Vector3()

    const applyEnvironment = () => {
      dawn.set(cfg.dawnColor)
      dusk.set(cfg.duskColor)
      skyUniforms.turbidity.value = cfg.skyTurbidity
      skyUniforms.rayleigh.value = cfg.skyRayleigh
      skyUniforms.mieCoefficient.value = cfg.skyMieCoefficient
      skyUniforms.mieDirectionalG.value = cfg.skyMieDirectionalG
      skyUniforms.showSunDisc.value = cfg.skyShowSunDisc ? 1 : 0
      skyUniforms.uSunGlow.value = cfg.skySunGlow
      skyUniforms.uMaxRadiance.value = cfg.skyMaxRadiance
      skyUniforms.cloudScale.value = cfg.cloudScale
      skyUniforms.cloudSpeed.value = cfg.cloudSpeed
      skyUniforms.cloudCoverage.value = cfg.cloudCoverage
      skyUniforms.cloudDensity.value = cfg.cloudDensity
      skyUniforms.cloudElevation.value = cfg.cloudElevation

      if (bloom) {
        bloom.luminanceMaterial.threshold = cfg.bloomThreshold
        bloom.intensity = cfg.bloomEnabled ? cfg.bloomIntensity : 0
        if (bloom.mipmapBlurPass) bloom.mipmapBlurPass.radius = cfg.bloomRadius
      }
      scene.environmentIntensity = cfg.envIntensity

      const lit = new THREE.Color(cfg.cloudLitColor).lerp(new THREE.Color(cfg.cloudShadowColor), 0.2)
      flyClouds.forEach((c) => {
        c.mat.color.copy(lit)
        c.mesh.visible = cfg.flyCloudsVisible
      })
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
      fill.position.set(cfg.fillX, cfg.fillY, cfg.fillZ)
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

      glbTreeMeshes.forEach((m) => { m.visible = cfg.glbTreesVisible })
      glbGrassMeshes.forEach((m) => { m.visible = cfg.glbGrassBladesVisible })
      glbLawnMats.forEach((mat) => {
        mat.color.set(cfg.grassColor)
        mat.roughness = cfg.grassRoughness
      })

      gardenEnv?.setOptions({
        terrainVisible: cfg.terrainVisible,
        grassColor: cfg.grassColor,
        grassRoughness: cfg.grassRoughness,
        grassRepeat: cfg.grassRepeat,
        roadVisible: cfg.roadVisible,
        roadColor: cfg.roadColor,
        treesVisible: cfg.treesVisible,
        bigTreesVisible: cfg.bigTreesVisible,
        palmsVisible: cfg.palmsVisible,
        islandTreesVisible: cfg.islandTreesVisible,
        smallTreesVisible: cfg.smallTreesVisible,
        treesScale: cfg.treesScale,
        treesTint: cfg.treesTint,
        shrubsVisible: cfg.shrubsVisible,
        shrubsScale: cfg.shrubsScale,
        fernsVisible: cfg.fernsVisible,
        potsVisible: cfg.potsVisible,
        diyasVisible: cfg.diyasVisible,
        diyaIntensity: cfg.diyaIntensity,
      })

      scheduleAutoSave()
    }

    // Wind reaction: vertex-driven sway for the lawn (traveling gust ripples + normal shimmer) and ferns (bending).
    const windPatched = new WeakSet<THREE.Material>()
    const patchWind = (mat: THREE.Material, kind: WindKind) => {
      if (windPatched.has(mat)) return
      windPatched.add(mat)
      const normalsByKind: Record<WindKind, string> = {
        grass: `float gPhase=position.x*0.34+position.z*0.19+uTime*1.35;
             float gPulse=max(0.0,sin(position.x*0.06+position.z*0.045+uTime*0.45));
             float gGust=gPulse*gPulse*gPulse;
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
    const glbTreeMeshes: THREE.Mesh[] = []
    const glbGrassMeshes: THREE.Mesh[] = []
    const glbLawnMats: THREE.MeshStandardMaterial[] = []
    let autoStart = performance.now()
    let lastPct = -1
    const draco = new DRACOLoader()
    draco.setDecoderPath('/draco/')
    draco.preload()
    const gltfLoader = new GLTFLoader(manager)
    gltfLoader.setDRACOLoader(draco)
    gltfLoader.load(
      '/models/aarambika-concept.glb',
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.castShadow = true
            o.receiveShadow = true
            if (/big tree|coconut palm|courtyard tree|island tree|tree small|tropical plant|shrub_|periwinkle/i.test(o.name)) {
              glbTreeMeshes.push(o)
            }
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
                if (m.name === 'Lawn grass') {
                  m.color.set(cfg.grassColor)
                  m.roughness = cfg.grassRoughness
                  glbLawnMats.push(m)
                }
                if (m.name === 'Grass blades') {
                  m.side = THREE.DoubleSide
                  glbGrassMeshes.push(o)
                }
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
          scene.add(model)
          model.updateMatrixWorld(true)
          const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          pbrHandle = upgradeGltfPbr(model, scene.environment, maxAniso, manager)
          gardenEnv = createGardenEnvironment(scene, model, windTime, { groundY: 0, maxAniso, manager, pbr: pbrHandle })
          glbTreeMeshes.forEach((m) => { m.visible = cfg.glbTreesVisible })
          glbGrassMeshes.forEach((m) => { m.visible = cfg.glbGrassBladesVisible })
          gardenEnv.setOptions({
            terrainVisible: cfg.terrainVisible,
            grassColor: cfg.grassColor,
            grassRoughness: cfg.grassRoughness,
            grassRepeat: cfg.grassRepeat,
            roadVisible: cfg.roadVisible,
            roadColor: cfg.roadColor,
            treesVisible: cfg.treesVisible,
            bigTreesVisible: cfg.bigTreesVisible,
            palmsVisible: cfg.palmsVisible,
            islandTreesVisible: cfg.islandTreesVisible,
            smallTreesVisible: cfg.smallTreesVisible,
            treesScale: cfg.treesScale,
            treesTint: cfg.treesTint,
            shrubsVisible: cfg.shrubsVisible,
            shrubsScale: cfg.shrubsScale,
            fernsVisible: cfg.fernsVisible,
            potsVisible: cfg.potsVisible,
            diyasVisible: cfg.diyasVisible,
            diyaIntensity: cfg.diyaIntensity,
          })
          swing = porchLanterns(model)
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

    let studio: GUI | undefined
    let opening = false
    let requested = false
    toggleStudio.current = (open) => {
      requested = open
      if (studio) {
        studio.show(open)
        return
      }
      if (!open || opening) return
      opening = true
      import('lil-gui').then(({ default: GUI }) => {
        if (disposed || !requested) return
        const gui = new GUI({ title: 'Aarambika 3D Studio' })
        studio = gui

        const saveActions = {
          replayIntro: () => {
            cfg.mode = 'auto'
            cfg.overrideScroll = false
            autoStart = performance.now()
            gui.controllersRecursive().forEach((c) => c.updateDisplay())
            applyEnvironment()
            notify('Replaying aerial intro')
          },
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
          importJSON: () => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = 'application/json'
            input.onchange = async () => {
              const file = input.files?.[0]
              if (!file) return
              try {
                const parsed = JSON.parse(await file.text()) as Partial<FacadeConfig>
                Object.assign(cfg, DEFAULT_FACADE_CONFIG, parsed)
                gui.controllersRecursive().forEach((c) => c.updateDisplay())
                applyEnvironment()
                saveFacadeConfig(cfg)
                notify('Imported & saved config!')
              } catch {
                notify('Invalid JSON config file')
              }
            }
            input.click()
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

        const fCam = gui.addFolder('Camera & Motion')
        fCam.add(cfg, 'mode', ['auto', 'scroll', 'orbit']).name('Camera Mode').onChange(onChange)
        fCam.add(cfg, 'overrideScroll').name('Manual Scrub').onChange(onChange)
        fCam.add(cfg, 'scrollPreview', 0, 1, 0.01).name('Scrub Progress').onChange(onChange)
        fCam.add(saveActions, 'replayIntro').name('Replay Aerial Intro')
        fCam.add(cfg, 'autoDuration', 2, 40, 0.5).name('Intro Duration (s)').onChange(onChange)
        fCam.add(cfg, 'autoHold', 0, 15, 0.5).name('End Hold (s)').onChange(onChange)
        fCam.add(cfg, 'autoLoop').name('Loop (Ping-Pong)').onChange(onChange)
        fCam.add(cfg, 'fov', 20, 80, 1).name('Desktop FOV Start').onChange(onChange)
        fCam.add(cfg, 'fovEnd', 20, 80, 1).name('Desktop FOV End').onChange(onChange)
        fCam.add(cfg, 'fovMobile', 20, 90, 1).name('Mobile FOV Start').onChange(onChange)
        fCam.add(cfg, 'fovMobileEnd', 20, 90, 1).name('Mobile FOV End').onChange(onChange)
        fCam.add(cfg, 'camStartX', -60, 60, 0.5).name('Start X').onChange(onChange)
        fCam.add(cfg, 'camStartY', 1, 60, 0.5).name('Start Y').onChange(onChange)
        fCam.add(cfg, 'camStartZ', 5, 90, 0.5).name('Start Z').onChange(onChange)
        fCam.add(cfg, 'camEndX', -60, 60, 0.5).name('End X').onChange(onChange)
        fCam.add(cfg, 'camEndY', 0.5, 40, 0.25).name('End Y').onChange(onChange)
        fCam.add(cfg, 'camEndZ', 5, 90, 0.5).name('End Z').onChange(onChange)
        fCam.add(cfg, 'targetX', -30, 30, 0.5).name('LookAt Start X').onChange(onChange)
        fCam.add(cfg, 'targetY', -5, 25, 0.5).name('LookAt Start Y').onChange(onChange)
        fCam.add(cfg, 'targetZ', -30, 30, 0.5).name('LookAt Start Z').onChange(onChange)
        fCam.add(cfg, 'targetEndX', -30, 30, 0.5).name('LookAt End X').onChange(onChange)
        fCam.add(cfg, 'targetEndY', -5, 25, 0.25).name('LookAt End Y').onChange(onChange)
        fCam.add(cfg, 'targetEndZ', -30, 30, 0.5).name('LookAt End Z').onChange(onChange)
        fCam.add(cfg, 'autoRotate').name('Orbit Auto-Rotate').onChange(onChange)
        fCam.add(cfg, 'autoRotateSpeed', 0.1, 4, 0.1).name('Rotate Speed').onChange(onChange)
        fCam.add(saveActions, 'captureAsStart').name('Use Orbit → Start')
        fCam.add(saveActions, 'captureAsEnd').name('Use Orbit → End')
        fCam.close()

        const fSky = gui.addFolder('Sky, Sun & Clouds')
        fSky.add(cfg, 'skyShowSunDisc').name('Show Sun Disc').onChange(onChange)
        fSky.add(cfg, 'skySunGlow', 0, 80, 0.5).name('Sun Intensity').onChange(onChange)
        fSky.add(cfg, 'skyMaxRadiance', 1, 16, 0.25).name('Sky HDR Clamp').onChange(onChange)
        fSky.add(cfg, 'skyTurbidity', 1, 20, 0.2).name('Turbidity (Haze)').onChange(onChange)
        fSky.add(cfg, 'skyRayleigh', 0, 4, 0.05).name('Rayleigh Scatter').onChange(onChange)
        fSky.add(cfg, 'skyMieCoefficient', 0, 0.02, 0.0005).name('Mie Glow').onChange(onChange)
        fSky.add(cfg, 'skyMieDirectionalG', 0, 0.99, 0.01).name('Mie Focus').onChange(onChange)
        fSky.add(cfg, 'cloudCoverage', 0, 1, 0.02).name('Cloud Coverage').onChange(onChange)
        fSky.add(cfg, 'cloudDensity', 0, 1, 0.02).name('Cloud Density').onChange(onChange)
        fSky.add(cfg, 'cloudElevation', 0.05, 1, 0.02).name('Cloud Height').onChange(onChange)
        fSky.add(cfg, 'cloudScale', 0.00005, 0.001, 0.00002).name('Cloud Scale').onChange(onChange)
        fSky.add(cfg, 'cloudSpeed', 0, 0.0001, 0.000002).name('Cloud Speed').onChange(onChange)
        fSky.add(cfg, 'flyCloudsVisible').name('Aerial Mist Clouds').onChange(onChange)
        fSky.add(cfg, 'flyCloudsOpacity', 0, 1.5, 0.05).name('Mist Cloud Opacity').onChange(onChange)
        fSky.addColor(cfg, 'cloudLitColor').name('Mist Cloud Lit').onChange(onChange)
        fSky.addColor(cfg, 'cloudShadowColor').name('Mist Cloud Shade').onChange(onChange)
        fSky.close()

        const fLight = gui.addFolder('Lighting & Shadows')
        fLight.addColor(cfg, 'sunColor').name('Sun Color').onChange(onChange)
        fLight.add(cfg, 'sunIntensity', 0, 8, 0.05).name('Sun Intensity').onChange(onChange)
        fLight.add(cfg, 'sunStartX', -120, 120, 0.5).name('Sun Start X').onChange(onChange)
        fLight.add(cfg, 'sunEndX', -120, 120, 0.5).name('Sun End X').onChange(onChange)
        fLight.add(cfg, 'sunStartY', 2, 70, 0.5).name('Sun Start Y').onChange(onChange)
        fLight.add(cfg, 'sunEndY', 2, 70, 0.5).name('Sun End Y').onChange(onChange)
        fLight.add(cfg, 'sunStartZ', -120, 40, 0.5).name('Sun Start Z').onChange(onChange)
        fLight.add(cfg, 'sunEndZ', -120, 40, 0.5).name('Sun End Z').onChange(onChange)
        fLight.add(cfg, 'shadows').name('Shadows').onChange(onChange)
        fLight.add(cfg, 'shadowBias', -0.005, 0.005, 0.0001).name('Shadow Bias').onChange(onChange)
        fLight.add(cfg, 'shadowNormalBias', 0, 0.5, 0.01).name('Normal Bias').onChange(onChange)
        fLight.addColor(cfg, 'hemiSkyColor').name('Hemi Sky').onChange(onChange)
        fLight.addColor(cfg, 'hemiGroundColor').name('Hemi Ground').onChange(onChange)
        fLight.add(cfg, 'hemiIntensity', 0, 4, 0.05).name('Hemi Intensity').onChange(onChange)
        fLight.addColor(cfg, 'ambientColor').name('Ambient Color').onChange(onChange)
        fLight.add(cfg, 'ambientIntensity', 0, 2, 0.05).name('Ambient Intensity').onChange(onChange)
        fLight.addColor(cfg, 'fillColor').name('Fill Color').onChange(onChange)
        fLight.add(cfg, 'fillIntensity', 0, 5, 0.05).name('Fill Intensity').onChange(onChange)
        fLight.add(cfg, 'fillX', -60, 60, 1).name('Fill X').onChange(onChange)
        fLight.add(cfg, 'fillY', 2, 60, 1).name('Fill Y').onChange(onChange)
        fLight.add(cfg, 'fillZ', -60, 60, 1).name('Fill Z').onChange(onChange)
        fLight.close()

        const fPost = gui.addFolder('Post-FX, Fog & Mood')
        fPost.add(cfg, 'bloomEnabled').name('Bloom Enabled').onChange(onChange)
        fPost.add(cfg, 'bloomThreshold', 0.4, 4.0, 0.05).name('Bloom Threshold').onChange(onChange)
        fPost.add(cfg, 'bloomIntensity', 0, 1.0, 0.02).name('Bloom Intensity').onChange(onChange)
        fPost.add(cfg, 'bloomRadius', 0, 1.0, 0.02).name('Bloom Radius').onChange(onChange)
        fPost.add(cfg, 'toneMapping', ['ACESFilmic', 'Neutral', 'Reinhard', 'Linear']).name('Tone Mapping').onChange(onChange)
        fPost.add(cfg, 'exposure', 0.25, 2.5, 0.02).name('Exposure').onChange(onChange)
        fPost.add(cfg, 'envIntensity', 0, 2.5, 0.05).name('HDRI Reflections').onChange(onChange)
        fPost.add(cfg, 'fogEnabled').name('Fog Enabled').onChange(onChange)
        fPost.addColor(cfg, 'fogColor').name('Fog Color').onChange(onChange)
        fPost.add(cfg, 'fogNear', 5, 300, 1).name('Fog Near').onChange(onChange)
        fPost.add(cfg, 'fogFar', 30, 800, 5).name('Fog Far').onChange(onChange)
        fPost.addColor(cfg, 'dawnColor').name('Dawn BG').onChange(onChange)
        fPost.addColor(cfg, 'duskColor').name('Dusk BG').onChange(onChange)
        fPost.close()

        const fNature = gui.addFolder('Trees & Grass')
        fNature.add(cfg, 'windEnabled').name('Wind Enabled').onChange(onChange)
        fNature.add(cfg, 'windSpeed', 0, 3, 0.05).name('Wind Speed').onChange(onChange)
        fNature.add(cfg, 'birdsVisible').name('Birds Visible').onChange(onChange)
        fNature.add(cfg, 'terrainVisible').name('Horizon Terrain').onChange(onChange)
        fNature.addColor(cfg, 'grassColor').name('Grass Color').onChange(onChange)
        fNature.add(cfg, 'grassRoughness', 0.2, 1.2, 0.02).name('Grass Roughness').onChange(onChange)
        fNature.add(cfg, 'grassRepeat', 16, 140, 2).name('Grass Tiling').onChange(onChange)
        fNature.add(cfg, 'glbGrassBladesVisible').name('Grass Blades (GLB)').onChange(onChange)
        fNature.add(cfg, 'roadVisible').name('Road Extension').onChange(onChange)
        fNature.addColor(cfg, 'roadColor').name('Road Color').onChange(onChange)
        fNature.add(cfg, 'treesVisible').name('Forest Trees (All)').onChange(onChange)
        fNature.add(cfg, 'bigTreesVisible').name('Big Canopy Trees').onChange(onChange)
        fNature.add(cfg, 'palmsVisible').name('Coconut Palms').onChange(onChange)
        fNature.add(cfg, 'islandTreesVisible').name('Island Trees').onChange(onChange)
        fNature.add(cfg, 'smallTreesVisible').name('Small Trees').onChange(onChange)
        fNature.add(cfg, 'treesScale', 0.4, 1.8, 0.05).name('Forest Tree Scale').onChange(onChange)
        fNature.addColor(cfg, 'treesTint').name('Forest Tree Tint').onChange(onChange)
        fNature.add(cfg, 'glbTreesVisible').name('Core Trees (GLB)').onChange(onChange)
        fNature.add(cfg, 'shrubsVisible').name('Shrubs & Hedges').onChange(onChange)
        fNature.add(cfg, 'shrubsScale', 0.4, 1.8, 0.05).name('Shrub Scale').onChange(onChange)
        fNature.close()

        const fProps = gui.addFolder('Ferns, Pots & Diyas')
        fProps.add(cfg, 'fernsVisible').name('Ferns (Poly Haven)').onChange(onChange)
        fProps.add(cfg, 'potsVisible').name('Ceramic Pots').onChange(onChange)
        fProps.add(cfg, 'diyasVisible').name('Brass Diyas').onChange(onChange)
        fProps.add(cfg, 'diyaIntensity', 0, 6, 0.1).name('Diya Flame Glow').onChange(onChange)
        fProps.close()

        const fModel = gui.addFolder('Pavilion Model')
        fModel.add(cfg, 'modelX', -30, 30, 0.25).name('Pos X').onChange(onChange)
        fModel.add(cfg, 'modelY', -20, 20, 0.25).name('Pos Y').onChange(onChange)
        fModel.add(cfg, 'modelZ', -30, 30, 0.25).name('Pos Z').onChange(onChange)
        fModel.add(cfg, 'modelRotY', -180, 180, 1).name('Rotate Y°').onChange(onChange)
        fModel.add(cfg, 'modelScale', 0.2, 3, 0.02).name('Scale').onChange(onChange)
        fModel.close()

        const fSave = gui.addFolder('Save & Export')
        fSave
          .add(cfg, 'autoSave')
          .name('Auto-Save Config')
          .onChange(() => {
            saveFacadeConfig(cfg)
            notify(cfg.autoSave ? 'Auto-save ON' : 'Auto-save OFF')
          })
        fSave.add(saveActions, 'saveNow').name('Save Now')
        fSave.add(saveActions, 'copyJSON').name('Copy JSON')
        fSave.add(saveActions, 'downloadJSON').name('Download JSON')
        fSave.add(saveActions, 'importJSON').name('Import JSON')
        fSave.add(saveActions, 'resetDefaults').name('Reset Defaults')
      }).catch(() => {
        if (!disposed) notify('Studio failed to load. Close and retry.')
      }).finally(() => { opening = false })
    }

    let lastViewW = 0
    let lastViewH = 0
    let lastShift = 0
    let currentShift = 0
    const applyViewOffset = (shift: number, force = false): boolean => {
      const w = el.clientWidth
      const h = el.clientHeight || 1
      if (!w) return false
      if (!force && Math.abs(shift - lastShift) <= 0.0005 && w === lastViewW && h === lastViewH) return false
      lastViewW = w
      lastViewH = h
      lastShift = shift
      camera.aspect = w / h
      if (shift < 0.0005) camera.clearViewOffset()
      else camera.setViewOffset(w, h, 0, -h * shift, w, h)
      return true
    }

    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight || 1
      if (composer) composer.setSize(w, h)
      else renderer.setSize(w, h)
      camera.aspect = w / h
      camera.fov = w < 700 ? cfg.fovMobile : cfg.fov
      applyViewOffset(currentShift, true)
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

    const hero = root.closest('[data-hero]')
    let previous = performance.now()
    let lastSun = -1
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)

      if (!model || !assetsReady) return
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
        // Enter at the pavilion overlook, retaining the original lens, lighting
        // and curve for the remaining approach. Studio scrub still spans 0-1.
        else p = THREE.MathUtils.lerp(OPENING_PROGRESS, 1, presented ? autoProgress(now) : 0)
      }

      if (cfg.mode === 'orbit') {
        currentShift = 0
        if (applyViewOffset(0)) camera.updateProjectionMatrix()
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
        // Portrait needs the full opening lens to keep both ends of the roof
        // in frame. Blend back to the authored close-up as the camera settles.
        const portrait = THREE.MathUtils.smoothstep(1 - camera.aspect, 0, 0.55)
        const lensProgress = cfg.mode === 'auto' && !cfg.overrideScroll && mobile
          ? THREE.MathUtils.lerp(p, (p - OPENING_PROGRESS) / (1 - OPENING_PROGRESS), portrait)
          : p
        const fov = THREE.MathUtils.lerp(
          mobile ? cfg.fovMobile : cfg.fov,
          mobile ? cfg.fovMobileEnd : cfg.fovEnd,
          lensProgress,
        )
        // Opening aerial hero (p=0) keeps shift=0 so nothing drops off the bottom edge;
        // settled eye-level (p=1) shifts the horizon down to keep architectural verticals parallel.
        const shift = THREE.MathUtils.lerp(0, mobile ? 0.095 : 0.14, p)
        currentShift = shift
        const projChanged = applyViewOffset(shift)
        if (Math.abs(camera.fov - fov) > 0.001 || projChanged) {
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
      sunDir.copy(sun.position).normalize()
      skyObj.position.copy(camera.position)
      skyUniforms.sunPosition.value.copy(sunDir).multiplyScalar(450000)
      skyUniforms.time.value = windTime.value
      const altitudeFade = THREE.MathUtils.smoothstep(camera.position.y, 4.5, 11.5)
      for (const fc of flyClouds) {
        if (!cfg.flyCloudsVisible || altitudeFade === 0) {
          fc.mesh.visible = false
          continue
        }
        fc.mesh.position.x = fc.baseX + Math.sin(windTime.value * 0.04) * fc.speed * 18
        fc.mesh.lookAt(camera.position)
        const dist = camera.position.distanceTo(fc.mesh.position)
        const nearFade = THREE.MathUtils.smoothstep(dist, 4.5, 16.0)
        fc.mat.opacity = fc.baseOpacity * cfg.flyCloudsOpacity * nearFade * altitudeFade
        fc.mesh.visible = fc.mat.opacity > 0.008
      }
      if (!reduced) {
        if (cfg.windEnabled) {
          windTime.value += delta * cfg.windSpeed
        }
        if (cfg.birdsVisible) fly.update(Math.min(elapsed, .2))
        gardenEnv?.update(windTime.value)
      }
      fly.setVisible?.(cfg.birdsVisible)
      // Once the sun settles, reuse the shadow atlas for the static architecture.
      sun.shadow.autoUpdate = !hero || p !== lastSun
      lastSun = p
      if (!reduced) swing?.(delta, windTime.value, gaze.x)
      gardenEnv?.cull(camera, sun, fill)
      if (composer) composer.render(delta)
      else renderer.render(scene, camera)
      if (!presented) {
        presented = true
        stage.parentElement?.style.setProperty('--download', '1')
        onProgressRef.current?.(1)
        renderer.domElement.style.opacity = '1'
        // Start sky dive right as the sanctuary doors part so users never miss the descent.
        autoStart = performance.now() + 350
        onReady?.(true)
      }
    }
    // Stop the frame loop completely when the hero leaves the viewport.
    const visibility = new IntersectionObserver(([entry]) => {
      if (disposed) return
      cancelAnimationFrame(raf)
      if (entry.isIntersecting) {
        previous = performance.now()
        raf = requestAnimationFrame(draw)
      }
    })
    visibility.observe(hero ?? root)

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
      manager.abort()
      cancelAnimationFrame(raf)
      window.clearTimeout(saveToastTimer)
      window.removeEventListener('keydown', onKey)
      visibility.disconnect()
      observer.disconnect()
      stage.removeEventListener('pointermove', track)
      stage.removeEventListener('pointerleave', reset)

      gardenEnv?.dispose()
      pbrHandle?.dispose()
      cloudsBack.dispose()
      cloudsFront.dispose()
      cloudGeo.dispose()
      flyClouds.forEach((c) => c.mat.dispose())
      draco.dispose()
      controls.dispose()
      studio?.destroy()
      toggleStudio.current = null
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
    toggleStudio.current?.(panelOpen)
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

      <button
        type="button"
        className={styles.facadeCtrlToggle}
        aria-pressed={panelOpen}
        aria-label={panelOpen ? 'Close 3D Studio controls' : 'Open 3D Studio controls'}
        onClick={() => setPanelOpen((v) => !v)}
      >
        <SlidersHorizontal size={13} aria-hidden="true" />
        <span>{panelOpen ? 'Close Studio' : 'Studio'}</span>
      </button>

      {panelOpen && toast && (
        <div className={styles.facadeCtrlToast} role="status">
          {toast}
        </div>
      )}
    </section>
  )
}

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { STAGES, type Stage } from '../../../shared/content/journey'
import { journeyState } from '../../../shared/lib/scroll'
import { clamp } from '../../../shared/lib/utils'

const CAMERA_FOV = 42
const CAMERA_DISTANCE = 5.6
const STAGE_GAP = 11
const TWO_PI = Math.PI * 2

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform sampler2D uMapA;
  uniform sampler2D uMapB;
  uniform float uMix;
  uniform float uImageAspect;
  uniform float uAltAspect;
  uniform float uViewAspect;
  uniform vec2 uFocus;
  uniform vec2 uAltFocus;
  uniform float uZoom;
  uniform vec2 uPan;
  uniform float uDawn;
  uniform float uDusk;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  vec2 coverUv(vec2 uv, float imageAspect, float viewAspect) {
    vec2 ratio = vec2(
      min(viewAspect / imageAspect, 1.0),
      min(imageAspect / viewAspect, 1.0)
    );
    return vec2((uv.x - 0.5) * ratio.x + 0.5, (uv.y - 0.5) * ratio.y + 0.5);
  }

  vec3 sampleCover(sampler2D tex, vec2 uv, float imageAspect, vec2 focus) {
    vec2 base = coverUv(uv, imageAspect, uViewAspect);
    vec2 imageUv = vec2(base.x, 1.0 - base.y);
    imageUv = (imageUv - focus) / uZoom + focus + uPan;
    return texture2D(tex, vec2(imageUv.x, 1.0 - imageUv.y)).rgb;
  }

  void main() {
    vec3 a = sampleCover(uMapA, vUv, uImageAspect, uFocus);
    vec3 b = sampleCover(uMapB, vUv, uAltAspect, uAltFocus);
    vec3 col = mix(a, b, clamp(uMix, 0.0, 1.0));

    // Gentle contrast lift, then warm dawn and golden-hour grades.
    col = pow(max(col, 0.0), vec3(1.035));
    col = mix(col, col * vec3(1.04, 0.99, 0.92) + vec3(0.022, 0.014, 0.0), uDawn);

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 dusk = col * vec3(1.07, 0.75, 0.57) + vec3(0.075, 0.04, 0.014) * (1.0 - lum * 0.55);
    dusk = mix(col, dusk, 0.16);
    col = mix(col, dusk, uDusk);

    // Soft vignette and a breath of film grain.
    float vig = smoothstep(1.0, 0.26, distance(vUv, vec2(0.5, 0.48)));
    col *= mix(0.78, 1.0, vig);
    float grain = fract(sin(dot(vUv * vec2(1024.0, 768.0) + uTime * 0.03, vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * 0.016;

    gl_FragColor = vec4(col, uOpacity);
  }
`

function StagePlane({ stage, index }: { stage: Stage; index: number }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const materialRef = useRef<THREE.ShaderMaterial>(null)
  const { size } = useThree()

  const urls = useMemo(() => {
    const list = [stage.image]
    if (stage.alternateImage) list.push(stage.alternateImage)
    return list
  }, [stage.image, stage.alternateImage])

  const textures = useTexture(urls) as THREE.Texture[]
  const texA = textures[0]
  const texB = textures[1] ?? textures[0]

  const material = useMemo(() => {
    const aspectOf = (texture: THREE.Texture, fallback: number) => {
      const image = texture.image as { width?: number; height?: number } | undefined
      return image?.width && image?.height ? image.width / image.height : fallback
    }
    const imageAspect = aspectOf(texA, 1.5)
    const altAspect = aspectOf(texB, imageAspect)
    for (const texture of [texA, texB]) {
      texture.colorSpace = THREE.SRGBColorSpace
      texture.wrapS = THREE.ClampToEdgeWrapping
      texture.wrapT = THREE.ClampToEdgeWrapping
      texture.anisotropy = 4
    }
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uMapA: { value: texA },
        uMapB: { value: texB },
        uMix: { value: 0 },
        uImageAspect: { value: imageAspect },
        uAltAspect: { value: altAspect },
        uViewAspect: { value: 1 },
        uFocus: { value: new THREE.Vector2(stage.focus[0], stage.focus[1]) },
        uAltFocus: {
          value: new THREE.Vector2(
            stage.alternateFocus?.[0] ?? stage.focus[0],
            stage.alternateFocus?.[1] ?? stage.focus[1],
          ),
        },
        uZoom: { value: stage.zoom },
        uPan: { value: new THREE.Vector2(stage.panX, stage.panY) },
        uDawn: { value: stage.dawn },
        uDusk: { value: stage.dusk },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
    })
  }, [stage, texA, texB])

  useEffect(() => () => material.dispose(), [material])

  const baseHeight = 2 * CAMERA_DISTANCE * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))
  const baseWidth = baseHeight * (size.width / Math.max(size.height, 1))

  useFrame(({ camera, clock }) => {
    const mesh = meshRef.current
    const mat = materialRef.current
    if (!mesh || !mat) return

    const viewAspect = size.width / Math.max(size.height, 1)
    const dist = camera.position.z - mesh.position.z
    mesh.visible = dist > 0.25

    // The plane covers the lens at its resting distance; scaling by distance / resting
    // distance keeps every approach and retreat seamless.
    const cover = Math.max(1, dist / CAMERA_DISTANCE) * 1.035
    mesh.scale.set(baseWidth * cover, baseHeight * cover, 1)

    const u = mat.uniforms
    u.uViewAspect.value = viewAspect
    u.uTime.value = clock.elapsedTime
    u.uOpacity.value = THREE.MathUtils.smoothstep(dist, 0.3, 1.75)

    const isActive = journeyState.stage === index
    const pointerWeight = isActive ? 1 : 0
    const panX =
      stage.panX +
      journeyState.pointerX * 0.012 * pointerWeight +
      (stage.key === 'gate' ? -0.05 * journeyState.entranceMix : 0)
    const panY = stage.panY - journeyState.pointerY * 0.009 * pointerWeight
    u.uPan.value.set(panX, panY)

    // Spaces: 0 = hall, 1 = rooftop garden.
    if (stage.key === 'spaces') {
      u.uMix.value = THREE.MathUtils.smoothstep(journeyState.spaceMix, 0.02, 0.98)
    }
    // Dining: daylight blends into evening over the back half of the chapter.
    if (stage.key === 'dining') {
      const local = journeyState.stageProgress[index] ?? 0
      u.uMix.value = THREE.MathUtils.smoothstep(local, 0.38, 0.86)
    }
  })

  return (
    <mesh
      ref={meshRef}
      position={[0, 0, -index * STAGE_GAP]}
      renderOrder={STAGES.length - index}
      frustumCulled={false}
    >
      <planeGeometry args={[1, 1]} />
      <primitive object={material} ref={materialRef} attach="material" />
    </mesh>
  )
}

function CameraRig() {
  const { camera } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const smooth = 1 - Math.exp(-dt * 4.2)
    const smoothMix = 1 - Math.exp(-dt * 3.2)

    // A long jump (anchor navigation or restored scroll) lands directly instead of replaying the trip.
    if (Math.abs(journeyState.targetP - journeyState.currentP) > 2.2) {
      journeyState.currentP = journeyState.targetP
    }
    journeyState.currentP += (journeyState.targetP - journeyState.currentP) * smooth
    journeyState.spaceMix += (journeyState.spaceTarget - journeyState.spaceMix) * smoothMix
    journeyState.entranceMix += (journeyState.entranceTarget - journeyState.entranceMix) * smoothMix

    const p = clamp(journeyState.currentP, 0, STAGES.length - 1)
    const gateWeight = Math.max(0, 1 - Math.abs(p - 1))
    const entranceOffset = -0.62 * journeyState.entranceMix * gateWeight

    const px = journeyState.pointerX
    const py = journeyState.pointerY
    camera.position.set(px * 0.14 + entranceOffset, -py * 0.075, CAMERA_DISTANCE - p * STAGE_GAP)
    target.set(px * 0.055 + entranceOffset * 0.55, -py * 0.035, camera.position.z - 10)
    camera.lookAt(target)
  })

  return null
}

function Motes({ count }: { count: number }) {
  const pointsRef = useRef<THREE.Points>(null)
  const { geo, material, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const seedArray: number[] = []
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TWO_PI
      const radius = 1.4 + Math.random() * 4.6
      positions[i * 3] = Math.cos(angle) * radius
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5.2
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.2
      seedArray.push(Math.random() * TWO_PI, 0.25 + Math.random() * 0.75, Math.random() * TWO_PI)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const pointsMaterial = new THREE.PointsMaterial({
      color: new THREE.Color('#e8c88e'),
      size: 0.032,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { geo: geometry, material: pointsMaterial, seeds: seedArray }
  }, [count])

  useEffect(
    () => () => {
      geo.dispose()
      material.dispose()
    },
    [geo, material],
  )

  useFrame(({ camera, clock }) => {
    const points = pointsRef.current
    if (!points) return
    points.position.set(camera.position.x, camera.position.y, camera.position.z - 3.4)
    const attr = geo.getAttribute('position') as THREE.BufferAttribute
    const t = clock.elapsedTime
    for (let i = 0; i < count; i += 1) {
      const phase = seeds[i * 3]
      const speed = seeds[i * 3 + 1]
      const baseY = Math.sin(phase * 7.13) * 0.5 * 5.2
      const x = attr.getX(i) + Math.sin(t * 0.18 * speed + phase) * 0.0018
      const y = baseY + Math.sin(t * 0.34 * speed + phase) * 0.45
      attr.setX(i, x)
      attr.setY(i, y)
    }
    attr.needsUpdate = true
    material.opacity = 0.52 + Math.sin(t * 0.4) * 0.08
  })

  return (
    <points
      ref={pointsRef}
      geometry={geo}
      material={material}
      renderOrder={STAGES.length + 20}
      frustumCulled={false}
    />
  )
}

function SceneContent() {
  const { size } = useThree()
  const isSmall = size.width < 768

  return (
    <>
      <CameraRig />
      {STAGES.map((stage, index) => (
        <Suspense key={stage.key} fallback={null}>
          <StagePlane stage={stage} index={index} />
        </Suspense>
      ))}
      <Motes count={isSmall ? 26 : 56} />
    </>
  )
}

interface JourneyCanvasProps {
  active: boolean
}

export default function JourneyCanvas({ active }: JourneyCanvasProps) {
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      journeyState.pointerX = (event.clientX / window.innerWidth) * 2 - 1
      journeyState.pointerY = (event.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [])

  return (
    <Canvas
      className="journey__canvas"
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      gl={{
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
      }}
      camera={{ fov: CAMERA_FOV, near: 0.05, far: 160, position: [0, 0, CAMERA_DISTANCE] }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.toneMapping = THREE.NoToneMapping
        gl.setClearColor(0x000000, 0)
      }}
    >
      <SceneContent />
    </Canvas>
  )
}

import {
  BufferGeometry, Float32BufferAttribute, Mesh, PerspectiveCamera, Scene,
  ShaderMaterial, SRGBColorSpace, TextureLoader, WebGLRenderer,
} from 'three'
import { FACADE, HALL } from '../../../constant/site'

// A photographic stage, not a survey. Vertices lie on rays from the original
// camera. Planar roof, walls and floor meet at the vanishing lines in the still.
function stage(src: string, aspect: number) {
  const positions: number[] = []
  const projection: number[] = []
  const indices: number[] = []
  const segments = 96
  for (let row = 0; row <= segments; row++) {
    for (let col = 0; col <= segments; col++) {
      const u = col / segments
      const v = row / segments
      const x = 2 * u - 1
      const y = 2 * v - 1
      let depth: number
      if (src === HALL) {
        // Intersect four planes of a room and its rear wall.
        depth = Math.min(2.85, 0.95 / Math.abs(x), 1.05 / Math.abs(y + 0.09))
      } else if (src === FACADE) {
        // The two elevations converge at the nearest corner column.
        const wall = 1.04 + Math.abs(x + 0.2) * 0.28
        const roof = 1.09 + Math.abs(x - 0.38) * 0.14 + y * 0.38
        depth = Math.min(Math.max(wall, roof), 1.6 + 0.74 * y)
      } else {
        depth = Math.min(2.3, 1 / Math.max(0.01, -y + 0.14), 1.47 / Math.abs(x))
      }
      positions.push(x * aspect * depth, y * depth, -depth * 2)
      const s = src === FACADE ? (28 + u * 1544) / 1600 : u
      const t = src === FACADE ? 1 - (28 + (1-v) * 1000) / 1328 : v
      projection.push(s * depth, t * depth, depth)
      const i = row * (segments + 1) + col
      if (row && col) indices.push(i-segments-2, i-segments-1, i, i, i-1, i-segments-2)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('photo', new Float32BufferAttribute(projection, 3))
  geo.setIndex(indices)
  return geo
}

export function createCamera() {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  const scene = new Scene()
  const camera = new PerspectiveCamera(53, 1, 0.1, 10)
  const loader = new TextureLoader()
  const material = new ShaderMaterial({
    uniforms: { frame: { value: null } },
    vertexShader: `
      attribute vec3 photo;
      varying vec3 projected;
      void main() {
        projected = photo;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D frame;
      varying vec3 projected;
      void main() {
        gl_FragColor = texture2D(frame, projected.xy / projected.z);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new BufferGeometry(), material)
  scene.add(mesh)
  let current = ''
  let ready = false
  let disposed = false
  let previousWidth = 0
  let previousHeight = 0
  let host: HTMLElement | null = null
  const loaded = new Map<string, ReturnType<typeof loader.load>>()
  let pose = [0,0,0]
  const draw = () => {
    if (!host || disposed || !ready || document.hidden || document.querySelector('.request[open],.lightbox[open]')) return
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    const aspect = current === FACADE ? 1.544 : 16/9
    if (w !== previousWidth || h !== previousHeight) {
      previousWidth = w
      previousHeight = h
      renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
      renderer.setSize(w, h, false)
    }
    const [travel, pan, tilt] = pose
    camera.aspect = w / h
    camera.fov = 360 / Math.PI * Math.atan(0.5 * Math.min(1, aspect / camera.aspect))
    camera.zoom = 1.006 + travel * 0.12 + Math.abs(pan) * 0.13 + Math.abs(tilt) * 0.14
    camera.position.set(pan * 0.52 + travel * 0.14, tilt * 0.38 - travel * 0.09, -travel * 0.38)
    camera.lookAt(pan * 0.22 + travel * 0.31, tilt * 0.15 + travel * (current === HALL ? 0.26 : -0.08), -3)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    if (canvas.parentElement !== host) host.appendChild(canvas)
  }
  function lost() { ready = false; canvas.remove() }
  canvas.addEventListener('webglcontextlost', lost)
  return {
    show(target: HTMLElement, src: string, travel: number, pan = 0, tilt = 0) {
      host = target
      pose = [travel, pan, tilt]
      if (src !== current) {
        current = src
        canvas.remove()
        mesh.geometry.dispose()
        mesh.geometry = stage(src, src === FACADE ? 1.544 : 16/9)
        ready = loaded.has(src)
        if (!ready) {
          const texture = loader.load(src, map => {
            if (disposed) { map.dispose(); return }
            loaded.set(src, map)
            if (current === src) {
              material.uniforms.frame.value = map
              ready = true
              draw()
            }
          })
          texture.colorSpace = SRGBColorSpace
        } else material.uniforms.frame.value = loaded.get(src)
      }
      draw()
    },
    dispose() {
      disposed = true
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.remove()
      for (const texture of loaded.values()) texture.dispose()
      mesh.geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}

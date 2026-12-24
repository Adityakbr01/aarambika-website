import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
export function FacadeExperience() {
  const host = useRef<HTMLDivElement>(null), section = useRef<HTMLElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = host.current, root = section.current
    if (!el || !root) return
    let disposed = false, raf = 0
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { setFailed(true); return }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 150)
    const sky = new THREE.Color(), dawn = new THREE.Color(0xc9dbe3), dusk = new THREE.Color(0xd9b49a)
    scene.background = sky
    scene.add(new THREE.HemisphereLight(0xe3f2ff, 0x685442, 1.8))
    const sun = new THREE.DirectionalLight(0xffd4a3, 3)
    sun.position.set(-10, 20, 15); scene.add(sun)
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 28, bottom: -28, near: 1, far: 80 }); sun.shadow.bias = -0.0002; sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.08
    renderer.domElement.style.opacity = '0'
    let model: THREE.Object3D | undefined
    new GLTFLoader().load('/models/aarambika-concept.glb', gltf => {
      gltf.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true } })
      if (!disposed) { model = gltf.scene; scene.add(model); renderer.domElement.style.opacity = '1' }
    }, undefined, () => { if (!disposed) setFailed(true) })
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight || 1
      renderer.setSize(w, h); camera.aspect = w / h
      camera.fov = w < h ? 65 : 42; camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize); observer.observe(el); resize()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const r = (root.closest('.hero') ?? root).getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) return
      const p = reduced ? .35 : THREE.MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1)
      const mobile = el.clientWidth < 700
      camera.position.set(-20 + 14*p, 8 - 2*p, (mobile ? 58 : 46) - (mobile ? 14 : 17)*p)
      camera.lookAt(0, 3, 5)
      sky.lerpColors(dawn, dusk, p); sun.position.set(-10 + 20*p, 20 - 8*p, 15)
      renderer.render(scene, camera)
    }
    draw()
    return () => {
      disposed = true; cancelAnimationFrame(raf); observer.disconnect()
      scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
         const mats = Array.isArray(o.material) ? o.material : [o.material]
          mats.forEach(m => m.dispose())
        }
      })
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [])
  return <section ref={section} aria-label="Reference-based 3D concept of Aarambika" style={{position:'absolute',inset:0,padding:0,overflow:'hidden'}}><div ref={host} aria-hidden="true" style={{position:'absolute',inset:0,background:failed ? "url('/images/ref-facade.jpeg') center / cover" : '#c9dbe3'}} /><small style={{position:'absolute',right:'1rem',bottom:'1rem',color:'white',background:'rgba(0,0,0,.6)',padding:'.3rem .5rem',pointerEvents:'none'}}>Reference-based 3D concept</small></section>
}

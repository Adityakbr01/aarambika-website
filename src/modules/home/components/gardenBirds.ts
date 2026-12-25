import * as THREE from 'three'
import { shaderMaterial } from '@pmndrs/vanilla/core/shaderMaterial'

const FlightMaterial = shaderMaterial({ time: 0 }, /* glsl */ `
  uniform float time;
  void main() {
    vec3 p = position;
    float seed = instanceMatrix[3].x;
    float glide = smoothstep(-.55,.45,sin(time * 1.7 + seed));
    float phase = time * (19. + sin(seed)*2.) + seed;
    float span = abs(p.z);
    float angle = .14 + glide * (.85*sin(phase - span*1.6));
    p.y += span*sin(angle);
    p.z *= cos(angle);
    vec4 bird = instanceMatrix * vec4(p,1.);
    bird.y += .34*sin(time*1.3+seed*.12) + .06*cos(phase)*glide;
    bird.z += .6*sin(time*.6+seed*.07);
    gl_Position = projectionMatrix * modelViewMatrix * bird;
  }
`, /* glsl */ `
  void main() {
    gl_FragColor = vec4(.082,.067,.055,1.);
    #include <colorspace_fragment>
  }
`)

export function gardenBirds(scene: THREE.Scene) {
  // Broad shoulders, tapered wingtips and a forked tail, in local flight coordinates.
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    .34,0,0, .08,.075,0, .08,-.07,0, -.26,0,0, -.43,0,.1, -.43,0,-.1,
    .12,.02,.24, -.11,.02,.34, -.28,0,.64,
    .12,.02,-.24, -.11,.02,-.34, -.28,0,-.64,
  ],3))
  geometry.setIndex([0,1,2, 1,2,3, 3,4,5, 1,6,3, 3,6,7, 7,6,8, 1,9,3, 3,9,10, 10,9,11])
  const material = new FlightMaterial({ side: THREE.DoubleSide })
  const flock = new THREE.InstancedMesh(geometry, material, 8)
  scene.add(flock)
  const random = THREE.MathUtils.randFloat
  let speed = 0
  let wait = 0
  function launch(first: boolean) {
    const direction = first || Math.random() < .5 ? 1 : -1
    speed = direction * random(4.3,7.2)
    flock.count = THREE.MathUtils.randInt(3,8)
    // Cross behind the canopy, perpendicular to the photographed line of sight.
    flock.rotation.y = -.66
    flock.position.set(16, first ? random(17.3,18.6) : random(9.8,19), -17)
    flock.translateX(-direction * (first ? 10 : 48))
    const bird = new THREE.Object3D()
    for (let i=0; i<flock.count; i++) {
      bird.position.set(-direction * (i*1.32 + Math.random()), random(-1,1), random(-3,3))
      bird.rotation.y = (direction < 0 ? Math.PI : 0) + random(-.67,.67)
      bird.scale.setScalar(random(.56,.92))
      bird.updateMatrix()
      flock.setMatrixAt(i,bird.matrix)
    }
    flock.instanceMatrix.needsUpdate = true
    flock.computeBoundingSphere()
    flock.visible = true
  }
  launch(true)
  // A separate near flock leaves the distant birds on their original flight path.
  const nearby = new THREE.InstancedMesh(geometry, material, 6)
  nearby.visible = false
  nearby.frustumCulled = false
  scene.add(nearby)
  const origin = new THREE.Vector3()
  const bird = new THREE.Object3D()
  const paths = Array.from({length: 6}, () => new THREE.Vector3())
  let age = 0
  function release(camera: THREE.PerspectiveCamera, x: number, y: number) {
    origin.set(x,y,.5).unproject(camera).sub(camera.position).normalize()
      .multiplyScalar(6).add(camera.position)
    const direction = x > 0 ? -1 : 1
    paths.forEach((path,i) => {
      path.set(direction * random(.8,3.8), 1.4 + i*.46, random(-4,-1.5))
        .applyQuaternion(camera.quaternion)
    })
    age = 0
    nearby.visible = true
  }
  let enabled = true
  function setVisible(v: boolean) {
    enabled = v
    if (!v) {
      flock.visible = false
      nearby.visible = false
    } else if (wait <= 0) {
      flock.visible = true
    }
  }
  function update(dt: number) {
    if (!enabled) return
    if (nearby.visible) {
      age += dt
      paths.forEach((path,i) => {
        const t = Math.max(0,age-i*.035)
        bird.position.copy(origin).addScaledVector(path,t)
        bird.position.y += t*t*.83
        bird.rotation.set(0,Math.atan2(-path.z,path.x),.45)
        bird.scale.setScalar(.21*Math.min(1,t*12))
        bird.updateMatrix()
        nearby.setMatrixAt(i,bird.matrix)
      })
      nearby.instanceMatrix.needsUpdate = true
      if (age > 4) nearby.visible = false
    }
    material.time += dt
    if (!flock.visible) {
      wait -= dt
      if (wait <= 0) launch(false)
      return
    }
    flock.translateX(speed*dt)
    if (Math.abs(flock.position.x-16)>54) {
      flock.visible = false
      wait = random(1,6)
    }
  }
  return { update, release, setVisible }
}

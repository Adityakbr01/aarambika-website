import * as THREE from 'three'
import { Body, DistanceConstraint, Sphere, Vec3, World } from 'cannon-es'

// The group is in Blender's exported local coordinates, so the rig follows studio edits.
export function porchLanterns(model: THREE.Object3D) {
  const world = new World({ gravity: new Vec3(0, -9.81, 0) })
  const metal = new THREE.MeshStandardMaterial({ color: 0xb68042, metalness: .78, roughness: .28 })
  const silk = new THREE.MeshStandardMaterial({ emissive: 0xffa448, emissiveIntensity: .62 })
  const shade = new THREE.CylinderGeometry(.16, .19, .48, 12)
  const rim = new THREE.CylinderGeometry(.2, .2, .052, 12)
  const cord = new THREE.CylinderGeometry(.012, .012, .4, 6)
  const length = .64
  const lights = [-6.8, -2.35, 2.35, 6.8].map(x => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 4.46, 8.15)
    const lamp = new THREE.Mesh(shade, silk)
    lamp.position.y = -length
    pivot.add(lamp)
    for (const y of [-length + .25, -length - .25]) {
      const band = new THREE.Mesh(rim, metal)
      band.position.y = y
      pivot.add(band)
    }
    const string = new THREE.Mesh(cord, metal)
    string.position.y = -.2
    pivot.add(string)
    model.add(pivot)
    const anchor = new Body({ mass: 0, position: new Vec3(x, 0, 0) })
    const bob = new Body({ mass: 1, shape: new Sphere(.15), position: new Vec3(x, -length, 0), linearDamping: .6 })
    world.addBody(anchor)
    world.addBody(bob)
    world.addConstraint(new DistanceConstraint(anchor, bob, length))
    return { pivot, bob, x }
  })
  return (delta: number, time: number, pointer: number) => {
    for (const { bob, x } of lights) bob.force.x = Math.sin(time * 1.7 + x) * .32 + pointer * .9
    world.step(1 / 60, delta, 3)
    for (const { pivot, bob, x } of lights) pivot.rotation.z = Math.atan2(bob.position.x - x, -bob.position.y)
  }
}

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const CONFETTI_COUNT = 160

/**
 * Çinko ve Tombala kutlamalarında tüm oyuncuların ekranında patlayan 3D konfeti
 * (Tek draw-call InstancedMesh ile 60 FPS)
 */
export function Confetti3D({ burstKey = 0 }) {
  const meshRef = useRef()
  const activeRef = useRef(false)
  const ageRef = useRef(0)

  const particles = useMemo(() => {
    const colors = ['#f6c453', '#e0483e', '#2ea86e', '#3b82c4', '#fff2d6', '#f28b30']
    return Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      scale: new THREE.Vector3(0.08 + Math.random() * 0.08, 0.04 + Math.random() * 0.04, 0.01),
      color: new THREE.Color(colors[i % colors.length]),
    }))
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useEffect(() => {
    if (!burstKey) return
    activeRef.current = true
    ageRef.current = 0

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      const angle = Math.random() * Math.PI * 2
      const spread = 0.6 + Math.random() * 3.8
      p.pos.set((Math.random() - 0.5) * 1.4, 0.35 + Math.random() * 0.6, 0.6 + (Math.random() - 0.5) * 1.0)
      p.vel.set(
        Math.cos(angle) * spread,
        3.6 + Math.random() * 3.8,
        Math.sin(angle) * spread
      )
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      p.rotVel.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      )
    }

    if (meshRef.current) {
      meshRef.current.visible = true
      particles.forEach((p, idx) => {
        meshRef.current.setColorAt(idx, p.color)
      })
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
    }
  }, [burstKey, particles])

  useFrame((_, delta) => {
    if (!activeRef.current || !meshRef.current) return
    const dt = Math.min(delta, 0.05)
    ageRef.current += dt

    if (ageRef.current > 4.6) {
      activeRef.current = false
      meshRef.current.visible = false
      return
    }

    const fade = ageRef.current > 3.4 ? Math.max(0, 1 - (ageRef.current - 3.4) / 1.2) : 1

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      // Hava sürtünmesi + yerçekimi + süzülme salınımı
      p.vel.x *= 1 - dt * 1.15
      p.vel.z *= 1 - dt * 1.15
      p.vel.y -= 5.2 * dt

      p.pos.addScaledVector(p.vel, dt)
      p.pos.x += Math.sin(ageRef.current * 5 + i) * dt * 0.45

      if (p.pos.y < 0.03) {
        p.pos.y = 0.03
        p.vel.multiplyScalar(0.3)
      }

      p.rot.x += p.rotVel.x * dt
      p.rot.y += p.rotVel.y * dt
      p.rot.z += p.rotVel.z * dt

      dummy.position.copy(p.pos)
      dummy.rotation.copy(p.rot)
      dummy.scale.set(p.scale.x * fade, p.scale.y * fade, p.scale.z * fade)
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    }

    meshRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[null, null, CONFETTI_COUNT]} visible={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.35} metalness={0.35} />
    </instancedMesh>
  )
}

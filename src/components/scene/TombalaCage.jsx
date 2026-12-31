import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Gerçekçi 3D Pirinç Tombala Küresi ve içinde dönen ahşap taşlar
 * (Tek draw-call InstancedMesh ile mobil 60 FPS uyumlu)
 */
export function TombalaCage({ position = [-1.65, 0, -2.35], drawTrigger = 0, isAutoDrawing = false }) {
  const drumRef = useRef()
  const crankRef = useRef()
  const ballsRef = useRef()
  const spinVelocityRef = useRef(0.35)
  const lastTriggerRef = useRef(drawTrigger)

  // Küre içindeki 34 ahşap/fildişi tombala taşı
  const balls = useMemo(() => {
    const list = []
    const palette = ['#edd2a4', '#e6be82', '#f3dfc0', '#d9a767', '#c83b2b']
    for (let i = 0; i < 34; i++) {
      const r = 0.22 + Math.random() * 0.44
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      list.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta) - 0.16,
        z: r * Math.cos(phi),
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.2,
        color: new THREE.Color(palette[i % palette.length]),
      })
    }
    return list
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)

    // Yeni sayı çekildiğinde küreye hızlı dönüş ivmesi ver
    if (drawTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = drawTrigger
      spinVelocityRef.current = 9.5
    }

    const baseSpeed = isAutoDrawing ? 1.35 : 0.42
    spinVelocityRef.current = THREE.MathUtils.lerp(spinVelocityRef.current, baseSpeed, dt * 2.1)

    if (drumRef.current) {
      drumRef.current.rotation.x += spinVelocityRef.current * dt
    }
    if (crankRef.current) {
      crankRef.current.rotation.x += spinVelocityRef.current * dt
    }

    // Küre içindeki taşların yuvarlanma/çalkalanma hareketi
    if (ballsRef.current) {
      const t = clock.getElapsedTime()
      const energy = Math.min(1, (spinVelocityRef.current - 0.35) / 5.5)
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]
        const tumble = energy * 0.48
        const angle = t * b.speed * (0.4 + energy * 2.4) + b.phase
        const bx = b.x * (0.85 + energy * 0.2)
        const by = Math.max(-0.56, b.y + Math.sin(angle) * (0.04 + tumble))
        const bz = b.z * Math.cos(angle * 0.5) - b.y * Math.sin(angle * 0.2) * energy

        dummy.position.set(bx, by, bz)
        dummy.rotation.set(angle, angle * 0.7, 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        ballsRef.current.setMatrixAt(i, dummy.matrix)
        ballsRef.current.setColorAt(i, b.color)
      }
      ballsRef.current.instanceMatrix.needsUpdate = true
      if (ballsRef.current.instanceColor) ballsRef.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <group position={position}>
      {/* Ahşap Alt Kaide */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.16, 1.35]} />
        <meshStandardMaterial color="#3c1e10" roughness={0.5} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <boxGeometry args={[1.95, 0.04, 1.2]} />
        <meshStandardMaterial color="#6e3a1f" roughness={0.44} metalness={0.12} />
      </mesh>

      {/* Sol & Sağ Pirinç A-Çerçeve Destek Kolları */}
      {[-0.92, 0.92].map((xPos, idx) => (
        <group key={idx} position={[xPos, 0.18, 0]}>
          <mesh position={[0, 0.58, -0.22]} rotation={[0.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 1.26, 12]} />
            <meshStandardMaterial color="#caa04b" roughness={0.28} metalness={0.85} />
          </mesh>
          <mesh position={[0, 0.58, 0.22]} rotation={[-0.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 1.26, 12]} />
            <meshStandardMaterial color="#caa04b" roughness={0.28} metalness={0.85} />
          </mesh>
          <mesh position={[0, 1.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.14, 14]} />
            <meshStandardMaterial color="#d8b25e" roughness={0.24} metalness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Dönen Pirinç Kafes Küresi */}
      <group ref={drumRef} position={[0, 1.33, 0]}>
        {/* Merkez mil */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 2.08, 12]} />
          <meshStandardMaterial color="#b98a3a" roughness={0.3} metalness={0.85} />
        </mesh>

        {/* Ekvator ve meridyen pirinç halkaları */}
        {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((rotY, i) => (
          <mesh key={`meridian-${i}`} rotation={[0, rotY, 0]} castShadow>
            <torusGeometry args={[0.78, 0.024, 10, 32]} />
            <meshStandardMaterial color="#d9ae55" roughness={0.26} metalness={0.88} />
          </mesh>
        ))}

        {/* Enlem halkaları */}
        {[-0.45, 0, 0.45].map((yOff, i) => {
          const rad = Math.sqrt(Math.max(0.05, 0.78 * 0.78 - yOff * yOff))
          return (
            <mesh key={`lat-${i}`} position={[0, yOff, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[rad, 0.02, 8, 30]} />
              <meshStandardMaterial color="#c99a42" roughness={0.3} metalness={0.85} />
            </mesh>
          )
        })}

        {/* Taş çıkış kapağı küçük pirinç çerçevesi */}
        <mesh position={[0, 0, 0.78]}>
          <torusGeometry args={[0.17, 0.024, 8, 20]} />
          <meshStandardMaterial color="#f0ca72" roughness={0.2} metalness={0.92} />
        </mesh>

        {/* İçeride yuvarlanan tombala topları/taşları */}
        <instancedMesh ref={ballsRef} args={[null, null, balls.length]}>
          <sphereGeometry args={[0.095, 10, 10]} />
          <meshStandardMaterial roughness={0.42} metalness={0.05} />
        </instancedMesh>
      </group>

      {/* Sağ Çevirme Kolu (Ahşap tutamaçlı) */}
      <group ref={crankRef} position={[1.08, 1.33, 0]}>
        <mesh position={[0, 0.16, 0]} castShadow>
          <boxGeometry args={[0.05, 0.36, 0.05]} />
          <meshStandardMaterial color="#caa04b" roughness={0.28} metalness={0.85} />
        </mesh>
        <mesh position={[0.14, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.052, 0.044, 0.28, 14]} />
          <meshStandardMaterial color="#5c2c16" roughness={0.5} metalness={0.08} />
        </mesh>
      </group>

      {/* Ön Pirinç Taş Oluk Kanalı */}
      <mesh position={[0, 0.34, 0.72]} rotation={[0.38, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.04, 0.62]} />
        <meshStandardMaterial color="#c99a42" roughness={0.3} metalness={0.84} />
      </mesh>
    </group>
  )
}

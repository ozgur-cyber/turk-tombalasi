import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

function seeded(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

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

  // Küre içindeki 42 gerçekçi renkli parlak tombala topu
  const balls = useMemo(() => {
    const list = []
    const palette = ['#c82828', '#1c5fb8', '#1b7a4a', '#d4860a', '#7c248f', '#f4ebd9']
    for (let i = 0; i < 42; i++) {
      const r = 0.16 + seeded(i * 5 + 1) * 0.48
      const theta = seeded(i * 5 + 2) * Math.PI * 2
      const phi = Math.acos(2 * seeded(i * 5 + 3) - 1)
      list.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta) - 0.18,
        z: r * Math.cos(phi),
        phase: seeded(i * 5 + 4) * Math.PI * 2,
        speed: 1.8 + seeded(i * 5 + 5) * 2.6,
        color: new THREE.Color(palette[i % palette.length]),
      })
    }
    return list
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  // Sabit top renklerini GPU'ya tek seferde yükle
  useEffect(() => {
    if (!ballsRef.current) return
    for (let i = 0; i < balls.length; i++) {
      ballsRef.current.setColorAt(i, balls[i].color)
    }
    if (ballsRef.current.instanceColor) ballsRef.current.instanceColor.needsUpdate = true
  }, [balls])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)

    // Yeni sayı çekildiğinde küreye güçlü dönüş ivmesi ver
    if (drawTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = drawTrigger
      spinVelocityRef.current = 11.2
    }

    const baseSpeed = isAutoDrawing ? 1.45 : 0.42
    spinVelocityRef.current = THREE.MathUtils.lerp(spinVelocityRef.current, baseSpeed, dt * 1.9)

    if (drumRef.current) {
      drumRef.current.rotation.x += spinVelocityRef.current * dt
    }
    if (crankRef.current) {
      crankRef.current.rotation.x += spinVelocityRef.current * dt
    }

    // Küre içindeki topların gerçekçi yerçekimli çalkalanma/savrulma hareketi
    if (ballsRef.current) {
      const t = clock.getElapsedTime()
      const energy = Math.min(1, (spinVelocityRef.current - 0.35) / 6.2)
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]
        const angle = t * b.speed * (0.45 + energy * 3.1) + b.phase
        const swirl = 0.06 + energy * 0.56
        // Yavaşken tabanda toplanır, hızlanınca kafes içinde yukarı savrulur
        const baseY = THREE.MathUtils.lerp(-0.46 + (i % 4) * 0.11, b.y + 0.12, energy)
        const bx = THREE.MathUtils.clamp(b.x * (0.82 + energy * 0.28) + Math.cos(angle * 0.9) * energy * 0.14, -0.58, 0.58)
        const by = THREE.MathUtils.clamp(baseY + Math.sin(angle) * swirl, -0.58, 0.56)
        const bz = THREE.MathUtils.clamp(b.z * Math.cos(angle * 0.55) + Math.sin(angle * 0.7) * swirl * 0.55, -0.58, 0.58)

        dummy.position.set(bx, by, bz)
        dummy.rotation.set(angle * 1.3, angle * 0.9, angle * 0.5)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        ballsRef.current.setMatrixAt(i, dummy.matrix)
      }
      ballsRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group position={position}>
      {/* Pirinç köşe ayakları */}
      {[
        [-0.92, -0.56],
        [0.92, -0.56],
        [-0.92, 0.56],
        [0.92, 0.56],
      ].map(([fx, fz], i) => (
        <mesh key={`foot-${i}`} position={[fx, 0.025, fz]} castShadow>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshStandardMaterial color="#cfa24a" roughness={0.25} metalness={0.88} />
        </mesh>
      ))}

      {/* Ahşap Alt Kaide (çift kademeli ceviz) */}
      <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.12, 0.14, 1.38]} />
        <meshStandardMaterial color="#3c1e10" roughness={0.45} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[1.94, 0.04, 1.2]} />
        <meshStandardMaterial color="#6e3a1f" roughness={0.4} metalness={0.12} />
      </mesh>
      {/* Ön pirinç plaket şeridi */}
      <mesh position={[0, 0.095, 0.696]}>
        <boxGeometry args={[0.72, 0.06, 0.012]} />
        <meshStandardMaterial color="#dbb35b" roughness={0.24} metalness={0.9} />
      </mesh>

      {/* Sol & Sağ Pirinç A-Çerçeve Destek Kolları */}
      {[-0.92, 0.92].map((xPos, idx) => (
        <group key={idx} position={[xPos, 0.19, 0]}>
          <mesh position={[0, 0.58, -0.22]} rotation={[0.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.044, 0.055, 1.26, 14]} />
            <meshStandardMaterial color="#cfa44d" roughness={0.24} metalness={0.88} />
          </mesh>
          <mesh position={[0, 0.58, 0.22]} rotation={[-0.28, 0, 0]} castShadow>
            <cylinderGeometry args={[0.044, 0.055, 1.26, 14]} />
            <meshStandardMaterial color="#cfa44d" roughness={0.24} metalness={0.88} />
          </mesh>
          {/* Pirinç yatak burcu & dekoratif topuz */}
          <mesh position={[0, 1.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.092, 0.092, 0.15, 16]} />
            <meshStandardMaterial color="#e0ba64" roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh position={[0, 1.27, 0]}>
            <sphereGeometry args={[0.062, 12, 12]} />
            <meshStandardMaterial color="#ecc978" roughness={0.2} metalness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Dönen Pirinç Kafes Küresi */}
      <group ref={drumRef} position={[0, 1.34, 0]}>
        {/* Merkez mil */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 2.12, 12]} />
          <meshStandardMaterial color="#bf913e" roughness={0.26} metalness={0.88} />
        </mesh>

        {/* Ekvator ve meridyen pirinç halkaları */}
        {[0, Math.PI / 6, Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3, (5 * Math.PI) / 6].map((rotY, i) => (
          <mesh key={`meridian-${i}`} rotation={[0, rotY, 0]} castShadow>
            <torusGeometry args={[0.78, 0.021, 10, 36]} />
            <meshStandardMaterial color="#dfb459" roughness={0.22} metalness={0.9} />
          </mesh>
        ))}

        {/* Enlem halkaları */}
        {[-0.48, 0, 0.48].map((yOff, i) => {
          const rad = Math.sqrt(Math.max(0.05, 0.78 * 0.78 - yOff * yOff))
          return (
            <mesh key={`lat-${i}`} position={[0, yOff, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[rad, 0.019, 8, 32]} />
              <meshStandardMaterial color="#cfa047" roughness={0.26} metalness={0.88} />
            </mesh>
          )
        })}

        {/* Top çıkış kapağı parlak pirinç çerçevesi */}
        <mesh position={[0, 0, 0.78]}>
          <torusGeometry args={[0.175, 0.026, 10, 24]} />
          <meshStandardMaterial color="#f5d27d" roughness={0.18} metalness={0.94} />
        </mesh>

        {/* İçeride yuvarlanan parlak 3D tombala topları */}
        <instancedMesh ref={ballsRef} args={[null, null, balls.length]}>
          <sphereGeometry args={[0.105, 14, 14]} />
          <meshPhysicalMaterial roughness={0.18} metalness={0.05} clearcoat={0.9} clearcoatRoughness={0.1} />
        </instancedMesh>
      </group>

      {/* Sağ Çevirme Kolu (Ahşap tutamaç + pirinç bilezik) */}
      <group ref={crankRef} position={[1.09, 1.34, 0]}>
        <mesh position={[0, 0.16, 0]} castShadow>
          <boxGeometry args={[0.05, 0.36, 0.05]} />
          <meshStandardMaterial color="#cfa44d" roughness={0.24} metalness={0.88} />
        </mesh>
        <mesh position={[0.14, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.056, 0.044, 0.28, 16]} />
          <meshStandardMaterial color="#5c2c16" roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0.285, 0.32, 0]}>
          <sphereGeometry args={[0.056, 12, 12]} />
          <meshStandardMaterial color="#e0ba64" roughness={0.22} metalness={0.9} />
        </mesh>
      </group>

      {/* Ön Pirinç Taş Oluk Kanalı (yan korkuluklu) */}
      <group position={[0, 0.34, 0.72]} rotation={[0.38, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.036, 0.64]} />
          <meshStandardMaterial color="#cfa047" roughness={0.26} metalness={0.86} />
        </mesh>
        <mesh position={[-0.2, 0.035, 0]}>
          <boxGeometry args={[0.03, 0.05, 0.64]} />
          <meshStandardMaterial color="#e2bc67" roughness={0.24} metalness={0.88} />
        </mesh>
        <mesh position={[0.2, 0.035, 0]}>
          <boxGeometry args={[0.03, 0.05, 0.64]} />
          <meshStandardMaterial color="#e2bc67" roughness={0.24} metalness={0.88} />
        </mesh>
      </group>
    </group>
  )
}

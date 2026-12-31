import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getWoodTableTextures } from './textures'

function seeded(seed) {
  const x = Math.sin(seed * 91.3 + 17.7) * 43758.5453123
  return x - Math.floor(x)
}

/**
 * Sıcak yılbaşı akşamı ahşap masası:
 * - Masif ceviz masa & kadife yılbaşı örtüsü
 * - Çift katmanlı alevli pirinç şamdanlar
 * - Çam dalları, parlak yılbaşı topları ve yedek pul kasesi
 * - Tek draw-call arka plan yılbaşı peri ışıkları
 */
export function HolidayTable() {
  const wood = useMemo(() => getWoodTableTextures(), [])
  const candleLightLeftRef = useRef()
  const candleLightRightRef = useRef()
  const flameLeftRef = useRef()
  const flameRightRef = useRef()
  const bokehRef = useRef()

  const bokehData = useMemo(() => {
    const items = []
    const colors = ['#ffcf7d', '#ff9b54', '#f7b267', '#ffdca8', '#e66750']
    for (let i = 0; i < 32; i++) {
      items.push({
        x: (seeded(i * 6 + 1) - 0.5) * 18,
        y: 0.65 + seeded(i * 6 + 2) * 5.2,
        z: -5.2 - seeded(i * 6 + 3) * 4.5,
        scale: 0.055 + seeded(i * 6 + 4) * 0.13,
        speed: 0.4 + seeded(i * 6 + 5) * 0.7,
        phase: seeded(i * 6 + 6) * Math.PI * 2,
        color: new THREE.Color(colors[i % colors.length]),
      })
    }
    return items
  }, [])

  // Yedek ahşap kasedeki renkli tombala pulları
  const bowlChips = useMemo(() => {
    const colors = ['#f5b041', '#e04f44', '#2e8f62', '#347ab8', '#f5b041', '#e04f44', '#f39c12']
    return colors.map((color, i) => ({
      color,
      x: Math.cos(i * 1.15) * (0.06 + (i % 3) * 0.05),
      y: 0.13 + i * 0.016,
      z: Math.sin(i * 1.15) * (0.06 + (i % 2) * 0.05),
      rx: (seeded(i * 3 + 10) - 0.5) * 0.35,
      rz: (seeded(i * 3 + 11) - 0.5) * 0.35,
    }))
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  // Sabit bokeh renklerini GPU'ya tek seferde yükle
  useEffect(() => {
    if (!bokehRef.current) return
    for (let i = 0; i < bokehData.length; i++) {
      bokehRef.current.setColorAt(i, bokehData[i].color)
    }
    if (bokehRef.current.instanceColor) bokehRef.current.instanceColor.needsUpdate = true
  }, [bokehData])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    // Doğal sıcak mum ışığı titremesi
    if (candleLightLeftRef.current) {
      candleLightLeftRef.current.intensity = 2.8 + Math.sin(t * 7.2) * 0.22 + Math.sin(t * 13.4) * 0.12
    }
    if (candleLightRightRef.current) {
      candleLightRightRef.current.intensity = 2.1 + Math.cos(t * 6.8) * 0.18 + Math.sin(t * 11.9) * 0.1
    }
    if (flameLeftRef.current) {
      flameLeftRef.current.scale.y = 1 + Math.sin(t * 9.5) * 0.09
      flameLeftRef.current.rotation.z = Math.sin(t * 5.2) * 0.08
    }
    if (flameRightRef.current) {
      flameRightRef.current.scale.y = 1 + Math.cos(t * 8.4) * 0.09
      flameRightRef.current.rotation.z = Math.cos(t * 4.8) * 0.08
    }

    // Yılbaşı arka plan sıcak peri ışıkları
    if (bokehRef.current) {
      for (let i = 0; i < bokehData.length; i++) {
        const b = bokehData[i]
        dummy.position.set(
          b.x + Math.sin(t * 0.25 + b.phase) * 0.15,
          b.y + Math.sin(t * b.speed + b.phase) * 0.12,
          b.z
        )
        const pulse = b.scale * (0.85 + 0.22 * Math.sin(t * b.speed * 1.8 + b.phase))
        dummy.scale.setScalar(pulse)
        dummy.updateMatrix()
        bokehRef.current.setMatrixAt(i, dummy.matrix)
      }
      bokehRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Masif Ceviz Ahşap Masa Yüzeyi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 22]} />
        <meshStandardMaterial
          map={wood.map}
          bumpMap={wood.bumpMap}
          bumpScale={0.038}
          roughness={0.5}
          metalness={0.08}
        />
      </mesh>

      {/* Masa ortasından geçen sıcak yılbaşı kadife örtü şeridi */}
      <mesh position={[0, 0.008, -2.55]} receiveShadow>
        <boxGeometry args={[18, 0.015, 2.55]} />
        <meshStandardMaterial color="#5c1618" roughness={0.86} metalness={0.03} />
      </mesh>
      {/* Örtünün ince altın simli kenar biyeleri */}
      <mesh position={[0, 0.017, -1.29]}>
        <boxGeometry args={[18, 0.006, 0.045]} />
        <meshStandardMaterial color="#d4a652" roughness={0.32} metalness={0.75} />
      </mesh>
      <mesh position={[0, 0.017, -3.81]}>
        <boxGeometry args={[18, 0.006, 0.045]} />
        <meshStandardMaterial color="#d4a652" roughness={0.32} metalness={0.75} />
      </mesh>

      {/* Sol Arka Pirinç Şamdan, Çift Katmanlı Alevli Mum & Yılbaşı Süsleri */}
      <group position={[-4.55, 0, -2.85]}>
        {/* Pirinç şamdan kaidesi */}
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.31, 0.4, 0.12, 24]} />
          <meshStandardMaterial color="#c49440" roughness={0.28} metalness={0.86} />
        </mesh>
        <mesh position={[0, 0.135, 0]}>
          <torusGeometry args={[0.26, 0.025, 10, 24]} />
          <meshStandardMaterial color="#dfb660" roughness={0.24} metalness={0.9} />
        </mesh>
        {/* Krem balmumu gövde */}
        <mesh position={[0, 0.49, 0]} castShadow>
          <cylinderGeometry args={[0.195, 0.21, 0.72, 22]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.7} metalness={0.02} />
        </mesh>
        {/* Fitil */}
        <mesh position={[0, 0.87, 0]}>
          <cylinderGeometry args={[0.01, 0.012, 0.05, 8]} />
          <meshStandardMaterial color="#211610" roughness={0.9} />
        </mesh>
        {/* Çift katmanlı sıcak mum alevi */}
        <group ref={flameLeftRef} position={[0, 0.96, 0]}>
          <mesh>
            <coneGeometry args={[0.068, 0.23, 12]} />
            <meshStandardMaterial
              color="#ffb74d"
              emissive="#ff8c1a"
              emissiveIntensity={3.6}
              transparent
              opacity={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <coneGeometry args={[0.035, 0.13, 10]} />
            <meshStandardMaterial
              color="#fff9e2"
              emissive="#fff2ba"
              emissiveIntensity={5.0}
              roughness={0.1}
            />
          </mesh>
        </group>

        {/* Şamdan dibinde parlak kırmızı & altın yılbaşı topları + çam dalları */}
        <mesh position={[0.48, 0.19, 0.34]} castShadow>
          <sphereGeometry args={[0.19, 20, 20]} />
          <meshPhysicalMaterial color="#b91c1c" roughness={0.14} metalness={0.45} clearcoat={0.9} />
        </mesh>
        <mesh position={[0.18, 0.14, 0.56]} castShadow>
          <sphereGeometry args={[0.14, 18, 18]} />
          <meshPhysicalMaterial color="#e0aa3e" roughness={0.16} metalness={0.78} clearcoat={0.8} />
        </mesh>
        {[-0.25, 0.1, 0.45].map((ang, i) => (
          <mesh
            key={`pine-l-${i}`}
            position={[0.38 + i * 0.12, 0.05, 0.28 + i * 0.1]}
            rotation={[Math.PI / 2 - 0.18, 0, ang]}
            castShadow
          >
            <coneGeometry args={[0.09, 0.46, 7]} />
            <meshStandardMaterial color="#1f4d32" roughness={0.78} metalness={0.04} />
          </mesh>
        ))}
      </group>

      {/* Sağ Arka Pirinç Şamdan, Kırmızı Mum & Yılbaşı Topları */}
      <group position={[4.55, 0, -2.95]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.36, 0.1, 24]} />
          <meshStandardMaterial color="#c49440" roughness={0.28} metalness={0.86} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.195, 0.52, 22]} />
          <meshStandardMaterial color="#a92623" roughness={0.62} metalness={0.04} />
        </mesh>
        <mesh position={[0, 0.64, 0]}>
          <cylinderGeometry args={[0.009, 0.011, 0.045, 8]} />
          <meshStandardMaterial color="#211610" roughness={0.9} />
        </mesh>
        <group ref={flameRightRef} position={[0, 0.72, 0]}>
          <mesh>
            <coneGeometry args={[0.058, 0.19, 12]} />
            <meshStandardMaterial
              color="#ffb74d"
              emissive="#ff8c1a"
              emissiveIntensity={3.4}
              transparent
              opacity={0.85}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.015, 0]}>
            <coneGeometry args={[0.03, 0.11, 10]} />
            <meshStandardMaterial
              color="#fff9e2"
              emissive="#fff2ba"
              emissiveIntensity={4.8}
              roughness={0.1}
            />
          </mesh>
        </group>

        {/* Sağ yılbaşı topu & çam dalı */}
        <mesh position={[-0.44, 0.16, 0.34]} castShadow>
          <sphereGeometry args={[0.16, 18, 18]} />
          <meshPhysicalMaterial color="#1d6b45" roughness={0.16} metalness={0.55} clearcoat={0.85} />
        </mesh>
        <mesh position={[-0.36, 0.05, 0.48]} rotation={[Math.PI / 2 - 0.15, 0, -0.6]} castShadow>
          <coneGeometry args={[0.085, 0.44, 7]} />
          <meshStandardMaterial color="#1d4a30" roughness={0.78} />
        </mesh>
      </group>

      {/* Sağ Ön Ahşap Yedek Pul Kasesi (otantik yılbaşı masası detayı) */}
      <group position={[3.65, 0, 0.85]}>
        <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.28, 0.22, 24, 1, false]} />
          <meshStandardMaterial color="#4a2413" roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.215, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 0.42, 24]} />
          <meshStandardMaterial color="#6e3a1f" roughness={0.4} metalness={0.12} />
        </mesh>
        {bowlChips.map((c, idx) => (
          <mesh
            key={`bowl-chip-${idx}`}
            position={[c.x, c.y, c.z]}
            rotation={[c.rx, idx * 0.7, c.rz]}
            castShadow
          >
            <cylinderGeometry args={[0.13, 0.135, 0.036, 18]} />
            <meshStandardMaterial color={c.color} roughness={0.28} metalness={0.12} />
          </mesh>
        ))}
      </group>

      {/* Çift Sıcak Mum Titreşim Işığı */}
      <pointLight
        ref={candleLightLeftRef}
        position={[-4.2, 1.4, -2.55]}
        color="#ffad5c"
        intensity={2.8}
        distance={11}
        decay={2}
      />
      <pointLight
        ref={candleLightRightRef}
        position={[4.2, 1.15, -2.65]}
        color="#ffb56b"
        intensity={2.1}
        distance={10}
        decay={2}
      />

      {/* Arka Plan Yılbaşı Peri Işıkları (Tek Draw Call InstancedMesh) */}
      <instancedMesh ref={bokehRef} args={[null, null, bokehData.length]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial transparent opacity={0.58} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

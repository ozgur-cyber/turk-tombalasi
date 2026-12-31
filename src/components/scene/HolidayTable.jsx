import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getWoodTableTextures } from './textures'

/**
 * Sıcak yılbaşı akşamı ahşap masası, loş mum ışıkları ve arka plan bokeh ışıkları
 */
export function HolidayTable() {
  const wood = useMemo(() => getWoodTableTextures(), [])
  const candleLightRef = useRef()
  const flameLeftRef = useRef()
  const flameRightRef = useRef()
  const bokehRef = useRef()

  const bokehData = useMemo(() => {
    const items = []
    const colors = ['#ffcf7d', '#ff9b54', '#f7b267', '#ffdca8', '#e66750']
    for (let i = 0; i < 28; i++) {
      items.push({
        x: (Math.random() - 0.5) * 18,
        y: 0.6 + Math.random() * 5.2,
        z: -5.4 - Math.random() * 4.5,
        scale: 0.06 + Math.random() * 0.13,
        speed: 0.4 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        color: new THREE.Color(colors[i % colors.length]),
      })
    }
    return items
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    // Hafif doğal mum titremesi
    if (candleLightRef.current) {
      candleLightRef.current.intensity = 2.6 + Math.sin(t * 7.2) * 0.2 + Math.sin(t * 13.4) * 0.12
    }
    if (flameLeftRef.current) {
      flameLeftRef.current.scale.y = 1 + Math.sin(t * 9.5) * 0.08
      flameLeftRef.current.rotation.z = Math.sin(t * 5.2) * 0.08
    }
    if (flameRightRef.current) {
      flameRightRef.current.scale.y = 1 + Math.cos(t * 8.4) * 0.08
      flameRightRef.current.rotation.z = Math.cos(t * 4.8) * 0.08
    }

    // Yılbaşı arka plan sıcak bokeh ışıkları
    if (bokehRef.current) {
      for (let i = 0; i < bokehData.length; i++) {
        const b = bokehData[i]
        dummy.position.set(
          b.x + Math.sin(t * 0.25 + b.phase) * 0.15,
          b.y + Math.sin(t * b.speed + b.phase) * 0.12,
          b.z
        )
        const pulse = b.scale * (0.85 + 0.2 * Math.sin(t * b.speed * 1.8 + b.phase))
        dummy.scale.setScalar(pulse)
        dummy.updateMatrix()
        bokehRef.current.setMatrixAt(i, dummy.matrix)
        bokehRef.current.setColorAt(i, b.color)
      }
      bokehRef.current.instanceMatrix.needsUpdate = true
      if (bokehRef.current.instanceColor) bokehRef.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <group>
      {/* Masif Ceviz Ahşap Masa Yüzeyi */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 20]} />
        <meshStandardMaterial
          map={wood.map}
          bumpMap={wood.bumpMap}
          bumpScale={0.035}
          roughness={0.56}
          metalness={0.06}
        />
      </mesh>

      {/* Masa ortasından geçen sıcak yılbaşı kadife örtü şeridi (arka kısımda) */}
      <mesh position={[0, 0.008, -2.55]} receiveShadow>
        <boxGeometry args={[18, 0.015, 2.55]} />
        <meshStandardMaterial color="#5c1618" roughness={0.88} metalness={0.02} />
      </mesh>
      {/* Örtünün ince altın simli kenar biyeleri */}
      <mesh position={[0, 0.016, -1.29]}>
        <boxGeometry args={[18, 0.006, 0.04]} />
        <meshStandardMaterial color="#c99b49" roughness={0.38} metalness={0.68} />
      </mesh>
      <mesh position={[0, 0.016, -3.81]}>
        <boxGeometry args={[18, 0.006, 0.04]} />
        <meshStandardMaterial color="#c99b49" roughness={0.38} metalness={0.68} />
      </mesh>

      {/* Sol Arka Pirinç Şamdan & Sıcak Mum */}
      <group position={[-4.5, 0, -2.85]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.38, 0.12, 20]} />
          <meshStandardMaterial color="#b98a3b" roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.21, 0.72, 20]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.75} metalness={0.02} />
        </mesh>
        <mesh ref={flameLeftRef} position={[0, 0.94, 0]}>
          <coneGeometry args={[0.065, 0.22, 10]} />
          <meshStandardMaterial
            color="#fff0b8"
            emissive="#ff9b26"
            emissiveIntensity={3.5}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Sağ Arka Pirinç Şamdan & Kısa Mum */}
      <group position={[4.55, 0, -2.95]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.1, 20]} />
          <meshStandardMaterial color="#b98a3b" roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.19, 0.52, 20]} />
          <meshStandardMaterial color="#a92623" roughness={0.68} metalness={0.04} />
        </mesh>
        <mesh ref={flameRightRef} position={[0, 0.72, 0]}>
          <coneGeometry args={[0.055, 0.19, 10]} />
          <meshStandardMaterial
            color="#fff0b8"
            emissive="#ff9b26"
            emissiveIntensity={3.2}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Sıcak Mum Titreşim Işığı */}
      <pointLight
        ref={candleLightRef}
        position={[-4.2, 1.35, -2.6]}
        color="#ffad5c"
        intensity={2.6}
        distance={11}
        decay={2}
      />

      {/* Arka Plan Yılbaşı Peri Işıkları (Tek Draw Call InstancedMesh) */}
      <instancedMesh ref={bokehRef} args={[null, null, bokehData.length]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial transparent opacity={0.55} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getStoneNumberTexture, getTrayFeltTexture } from './textures'

const TRAY_COLS = 5
const TRAY_ROWS = 3
const MAX_TRAY_STONES = TRAY_COLS * TRAY_ROWS // Masa üstündeki tablada son 15 taş görünür

/**
 * Tekil 3D ahşap tombala taşı (üst ve alt yüzeyde net sayı dokulu silindir pul/taş)
 */
function WoodenStoneMesh({ number, radius = 0.24, height = 0.09, ...props }) {
  const faceTex = useMemo(() => getStoneNumberTexture(number), [number])
  const materials = useMemo(() => {
    const sideMat = new THREE.MeshStandardMaterial({
      color: '#cfa064',
      roughness: 0.48,
      metalness: 0.06,
    })
    const capMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.36,
      metalness: 0.05,
    })
    return [sideMat, capMat, capMat]
  }, [faceTex])

  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose())
    }
  }, [materials])

  return (
    <mesh castShadow receiveShadow material={materials} {...props}>
      <cylinderGeometry args={[radius, radius, height, 28]} />
    </mesh>
  )
}

/**
 * Tabladaki bir slotun dünya koordinatını hesaplar
 */
function getTraySlotWorldPos(slotIndex, trayPos) {
  const col = slotIndex % TRAY_COLS
  const row = Math.floor(slotIndex / TRAY_COLS)
  const spacingX = 0.5
  const spacingZ = 0.48
  const startX = -((TRAY_COLS - 1) * spacingX) / 2
  const startZ = -((TRAY_ROWS - 1) * spacingZ) / 2

  return new THREE.Vector3(
    trayPos[0] + startX + col * spacingX,
    trayPos[1] + 0.14,
    trayPos[2] + startZ + row * spacingZ
  )
}

/**
 * Çekilen taşın küreden fırlayıp kameraya yakınlaşarak dönmesi
 * ve ardından masa üstündeki ahşap/çuha tablaya yerleşmesi animasyonu
 */
export function DrawnStoneShowcase({
  drawnNumbers = [],
  currentNumber = null,
  drawTrigger = 0,
  cagePosition = [-1.65, 0, -2.35],
  trayPosition = [1.55, 0, -2.25],
}) {
  const trayFelt = useMemo(() => getTrayFeltTexture(), [])
  const heroGroupRef = useRef()
  const haloRef = useRef()
  const animRef = useRef({
    active: false,
    elapsed: 0,
    number: null,
    targetPos: new THREE.Vector3(),
  })

  const [flyingNumber, setFlyingNumber] = useState(null)
  const [settledCount, setSettledCount] = useState(drawnNumbers.length)

  // Yeni sayı çekildiğinde fırlatma + sergileme + tablaya inme sekansını başlat
  useEffect(() => {
    if (!currentNumber || drawTrigger === 0) {
      setFlyingNumber(null)
      setSettledCount(drawnNumbers.length)
      animRef.current.active = false
      return
    }

    const visibleList = drawnNumbers.slice(-MAX_TRAY_STONES)
    const slotIdx = Math.max(0, visibleList.length - 1)
    const target = getTraySlotWorldPos(slotIdx, trayPosition)

    setFlyingNumber(currentNumber)
    // Uçan taş yerleşene kadar son taşı tablada gizle
    setSettledCount(Math.max(0, drawnNumbers.length - 1))

    animRef.current = {
      active: true,
      elapsed: 0,
      number: currentNumber,
      targetPos: target,
    }
  }, [currentNumber, drawTrigger])

  // Eğer oda sıfırlanırsa tabloyu temizle
  useEffect(() => {
    if (drawnNumbers.length === 0) {
      setFlyingNumber(null)
      setSettledCount(0)
      animRef.current.active = false
    }
  }, [drawnNumbers.length])

  const startPos = useMemo(
    () => new THREE.Vector3(cagePosition[0], cagePosition[1] + 0.55, cagePosition[2] + 0.9),
    [cagePosition]
  )
  const showcasePos = useMemo(() => new THREE.Vector3(0.0, 2.25, 1.35), [])
  const tmpVec = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const anim = animRef.current
    if (!anim.active || !heroGroupRef.current) return

    anim.elapsed += Math.min(delta, 0.05)
    const t = anim.elapsed

    // Faz 1 (0 -> 0.55s): Küreden kavisle kameraya doğru fırlama
    if (t < 0.55) {
      const p = t / 0.55
      const ease = 1 - Math.pow(1 - p, 3)
      tmpVec.lerpVectors(startPos, showcasePos, ease)
      tmpVec.y += Math.sin(p * Math.PI) * 0.95
      heroGroupRef.current.position.copy(tmpVec)

      // Havada döne döne gelip kameraya dönme
      heroGroupRef.current.rotation.set(
        THREE.MathUtils.lerp(0.2, 1.18, ease),
        THREE.MathUtils.lerp(Math.PI * 2.5, 0, ease),
        THREE.MathUtils.lerp(0.5, 0, ease)
      )
      const s = THREE.MathUtils.lerp(0.65, 2.15, ease)
      heroGroupRef.current.scale.setScalar(s)

      if (haloRef.current) {
        haloRef.current.visible = p > 0.55
        haloRef.current.scale.setScalar(1 + (p - 0.55) * 0.6)
        haloRef.current.material.opacity = Math.max(0, (p - 0.55) * 0.7)
      }
      return
    }

    // Faz 2 (0.55 -> 1.85s): Kamera önünde net sergileme & zarif dönüş
    if (t < 1.85) {
      const p = (t - 0.55) / 1.3
      heroGroupRef.current.position.set(
        showcasePos.x,
        showcasePos.y + Math.sin(p * Math.PI * 2) * 0.05,
        showcasePos.z
      )
      // Sayının her zaman rahat okunması için hafif 3D sallanma + parlama
      heroGroupRef.current.rotation.set(
        1.18 + Math.sin(p * Math.PI * 2) * 0.08,
        Math.sin(p * Math.PI * 2) * 0.28,
        Math.cos(p * Math.PI) * 0.06
      )
      heroGroupRef.current.scale.setScalar(2.15)

      if (haloRef.current) {
        haloRef.current.visible = true
        haloRef.current.scale.setScalar(1.25 + p * 0.55)
        haloRef.current.material.opacity = Math.max(0, 0.45 * (1 - p))
      }
      return
    }

    // Faz 3 (1.85 -> 2.45s): Masa üstündeki tablaya süzülerek yerleşme
    if (t < 2.45) {
      const p = (t - 1.85) / 0.6
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      tmpVec.lerpVectors(showcasePos, anim.targetPos, ease)
      tmpVec.y += Math.sin(p * Math.PI) * 0.65
      heroGroupRef.current.position.copy(tmpVec)
      heroGroupRef.current.rotation.set(
        THREE.MathUtils.lerp(1.18, 0.06, ease),
        THREE.MathUtils.lerp(0, Math.PI * 2, ease),
        0
      )
      const s = THREE.MathUtils.lerp(2.15, 0.88, ease)
      heroGroupRef.current.scale.setScalar(s)

      if (haloRef.current) haloRef.current.visible = false
      return
    }

    // Animasyon bitti: taş tablaya oturdu
    anim.active = false
    setFlyingNumber(null)
    setSettledCount(drawnNumbers.length)
  })

  // Tablada gösterilecek yerleşik son taşlar
  const settledWindow = useMemo(() => {
    const slice = drawnNumbers.slice(0, settledCount)
    return slice.slice(-MAX_TRAY_STONES)
  }, [drawnNumbers, settledCount])

  return (
    <group>
      {/* Masa Üstü Ahşap & Bordo Çuha Taş Tablası */}
      <group position={trayPosition}>
        {/* Dış ceviz çerçeve */}
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.95, 0.11, 1.82]} />
          <meshStandardMaterial color="#3c1e10" roughness={0.5} metalness={0.08} />
        </mesh>
        {/* İç bordo kadife/çuha zemin */}
        <mesh position={[0, 0.108, 0]} receiveShadow>
          <boxGeometry args={[2.68, 0.02, 1.58]} />
          <meshStandardMaterial map={trayFelt} roughness={0.86} metalness={0.02} />
        </mesh>
        {/* Pirinç köşe rozetleri */}
        {[
          [-1.36, -0.8],
          [1.36, -0.8],
          [-1.36, 0.8],
          [1.36, 0.8],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.115, cz]}>
            <cylinderGeometry args={[0.045, 0.045, 0.015, 12]} />
            <meshStandardMaterial color="#d4a74e" roughness={0.28} metalness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Tablaya Yerleşmiş Çekilen Taşlar */}
      {settledWindow.map((num, idx) => {
        const pos = getTraySlotWorldPos(idx, trayPosition)
        const isLatest = num === currentNumber && !flyingNumber
        return (
          <group
            key={`tray-stone-${num}`}
            position={[pos.x, pos.y + (isLatest ? 0.02 : 0), pos.z]}
            rotation={[0.06, ((num * 37) % 10 - 5) * 0.03, 0]}
          >
            <WoodenStoneMesh number={num} radius={0.21} height={0.075} />
            {isLatest && (
              <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.22, 0.265, 24]} />
                <meshBasicMaterial color="#f5c76b" transparent opacity={0.75} />
              </mesh>
            )}
          </group>
        )
      })}

      {/* Yeni Çekilen ve Kameraya Uçan Hero 3D Tombala Taşı */}
      {flyingNumber !== null && (
        <group ref={heroGroupRef} position={[startPos.x, startPos.y, startPos.z]}>
          <WoodenStoneMesh number={flyingNumber} radius={0.24} height={0.09} />
          <mesh ref={haloRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <ringGeometry args={[0.26, 0.31, 32]} />
            <meshBasicMaterial color="#ffd57a" transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  )
}

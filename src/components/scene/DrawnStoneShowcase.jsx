import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getTombalaBallTexture, getTrayFeltTexture } from './textures'

const TRAY_COLS = 5
const TRAY_ROWS = 3
const MAX_TRAY_BALLS = TRAY_COLS * TRAY_ROWS // Masa üstündeki tablada son 15 top görünür

/**
 * Gerçekçi 3D Parlak Numaralı Tombala Topu (SphereGeometry + Clearcoat + Gerçek Sayı)
 */
function TombalaBallMesh({ number, radius = 0.22, ...props }) {
  const ballTex = useMemo(() => getTombalaBallTexture(number), [number])

  return (
    <mesh castShadow receiveShadow {...props}>
      <sphereGeometry args={[radius, 36, 28]} />
      <meshPhysicalMaterial
        map={ballTex}
        roughness={0.16}
        metalness={0.04}
        clearcoat={1.0}
        clearcoatRoughness={0.08}
        reflectivity={0.9}
      />
    </mesh>
  )
}

/**
 * Tabladaki bir top yuvasının dünya koordinatını hesaplar
 */
function getTraySlotWorldPos(slotIndex, trayPos) {
  const col = slotIndex % TRAY_COLS
  const row = Math.floor(slotIndex / TRAY_COLS)
  const spacingX = 0.51
  const spacingZ = 0.49
  const startX = -((TRAY_COLS - 1) * spacingX) / 2
  const startZ = -((TRAY_ROWS - 1) * spacingZ) / 2

  return new THREE.Vector3(
    trayPos[0] + startX + col * spacingX,
    trayPos[1] + 0.285,
    trayPos[2] + startZ + row * spacingZ
  )
}

/**
 * Çekilen 3D numaralı tombala topunun küreden fırlayıp gerçekçi dönme ivmesiyle
 * kameraya yakınlaşması, sayıyı net şekilde döndürerek göstermesi ve ardından
 * masa üstündeki yuvalı tablaya zıplayarak yerleşmesi animasyonu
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
  const ballSpinRef = useRef()
  const haloRef = useRef()
  const animRef = useRef({
    active: false,
    elapsed: 0,
    number: null,
    targetPos: new THREE.Vector3(),
  })

  const [flyingNumber, setFlyingNumber] = useState(null)
  const [settledCount, setSettledCount] = useState(drawnNumbers.length)

  // Yeni sayı çekildiğinde fırlatma + gerçekçi dönerek sergileme + tablaya sekerek yerleşme
  useEffect(() => {
    if (!currentNumber || drawTrigger === 0) {
      setFlyingNumber(null)
      setSettledCount(drawnNumbers.length)
      animRef.current.active = false
      return
    }

    const visibleList = drawnNumbers.slice(-MAX_TRAY_BALLS)
    const slotIdx = Math.max(0, visibleList.length - 1)
    const target = getTraySlotWorldPos(slotIdx, trayPosition)

    setFlyingNumber(currentNumber)
    setSettledCount(Math.max(0, drawnNumbers.length - 1))

    animRef.current = {
      active: true,
      elapsed: 0,
      number: currentNumber,
      targetPos: target,
    }
  }, [currentNumber, drawTrigger])

  // Oda sıfırlanırsa tablayı temizle
  useEffect(() => {
    if (drawnNumbers.length === 0) {
      setFlyingNumber(null)
      setSettledCount(0)
      animRef.current.active = false
    }
  }, [drawnNumbers.length])

  // Kürenin ön oluk kanalından çıkış noktası
  const chuteStartPos = useMemo(
    () => new THREE.Vector3(cagePosition[0], cagePosition[1] + 0.56, cagePosition[2] + 0.55),
    [cagePosition]
  )
  const chuteExitPos = useMemo(
    () => new THREE.Vector3(cagePosition[0], cagePosition[1] + 0.42, cagePosition[2] + 1.08),
    [cagePosition]
  )
  const showcasePos = useMemo(() => new THREE.Vector3(0.0, 2.32, 1.38), [])
  const tmpVec = useMemo(() => new THREE.Vector3(), [])

  // Tabladaki 15 top yuvasının yerel koordinatları
  const trayCupOffsets = useMemo(() => {
    const cups = []
    const spacingX = 0.51
    const spacingZ = 0.49
    const startX = -((TRAY_COLS - 1) * spacingX) / 2
    const startZ = -((TRAY_ROWS - 1) * spacingZ) / 2
    for (let r = 0; r < TRAY_ROWS; r++) {
      for (let c = 0; c < TRAY_COLS; c++) {
        cups.push([startX + c * spacingX, startZ + r * spacingZ])
      }
    }
    return cups
  }, [])

  useFrame((_, delta) => {
    const anim = animRef.current
    if (!anim.active || !heroGroupRef.current || !ballSpinRef.current) return

    anim.elapsed += Math.min(delta, 0.05)
    const t = anim.elapsed

    // Faz 0 (0 -> 0.22s): Top pirinç oluktan yuvarlanarak çıkar
    if (t < 0.22) {
      const p = t / 0.22
      const ease = p * p
      tmpVec.lerpVectors(chuteStartPos, chuteExitPos, ease)
      heroGroupRef.current.position.copy(tmpVec)
      heroGroupRef.current.scale.setScalar(THREE.MathUtils.lerp(0.65, 0.82, ease))
      ballSpinRef.current.rotation.set(p * Math.PI * 2.2, p * Math.PI * 0.8, p * 0.4)
      if (haloRef.current) haloRef.current.visible = false
      return
    }

    // Faz 1 (0.22 -> 0.82s): Oluktan kavisle kameraya fırlama & hızlı çok eksenli gerçekçi dönüş
    if (t < 0.82) {
      const p = (t - 0.22) / 0.6
      const ease = 1 - Math.pow(1 - p, 3)
      tmpVec.lerpVectors(chuteExitPos, showcasePos, ease)
      tmpVec.y += Math.sin(p * Math.PI) * 1.05
      heroGroupRef.current.position.copy(tmpVec)

      const s = THREE.MathUtils.lerp(0.82, 2.55, ease)
      heroGroupRef.current.scale.setScalar(s)

      // Top havada hızla dönerek gerçek sayısını parlatır, sonra kameraya kilitlenmeye hazırlanır
      const spinEase = 1 - Math.pow(1 - p, 2.4)
      const rotY = THREE.MathUtils.lerp(Math.PI * 4.0, Math.PI * 0.35, spinEase)
      const rotX = THREE.MathUtils.lerp(Math.PI * 2.4, -0.62 + 0.35, spinEase)
      const rotZ = THREE.MathUtils.lerp(0.9, 0.14, spinEase)
      ballSpinRef.current.rotation.set(rotX, rotY, rotZ)

      if (haloRef.current) {
        haloRef.current.visible = p > 0.55
        haloRef.current.scale.setScalar(1.0 + (p - 0.55) * 0.8)
        haloRef.current.material.opacity = Math.max(0, (p - 0.55) * 0.65)
      }
      return
    }

    // Faz 2 (0.82 -> 2.22s): Kamera önünde doğal sönümlü dönme & gerçek sayının net kilitlenmesi
    if (t < 2.22) {
      const p = (t - 0.82) / 1.4
      heroGroupRef.current.position.set(
        showcasePos.x,
        showcasePos.y + Math.sin(p * Math.PI * 2) * 0.045,
        showcasePos.z
      )
      heroGroupRef.current.scale.setScalar(2.55)

      // Gerçekçi atalet sönümlemesi: ilk 0.45 sn yavaşlayıp hafif sallanarak tam sayı yüzünde durur
      const settle = Math.exp(-p * 5.2)
      const rotY = Math.PI * 0.35 * settle * Math.cos(p * Math.PI * 3.2) + Math.sin(p * Math.PI * 2) * 0.14
      const rotX = -0.62 + 0.35 * settle + Math.sin(p * Math.PI * 2) * 0.06
      const rotZ = 0.14 * settle * Math.cos(p * Math.PI * 2.5)
      ballSpinRef.current.rotation.set(rotX, rotY, rotZ)

      if (haloRef.current) {
        haloRef.current.visible = true
        haloRef.current.scale.setScalar(1.32 + p * 0.45)
        haloRef.current.material.opacity = Math.max(0, 0.46 * (1 - p))
      }
      return
    }

    // Faz 3 (2.22 -> 2.9s): Tabladaki yuvasına kavisle iniş + gerçekçi hafif sekme
    if (t < 2.9) {
      const p = (t - 2.22) / 0.68
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      tmpVec.lerpVectors(showcasePos, anim.targetPos, ease)
      // İlk kavis + iniş sonunda mikro sekme
      const mainArc = p < 0.82 ? Math.sin((p / 0.82) * Math.PI) * 0.72 : 0
      const bounce = p >= 0.82 ? Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.11 : 0
      tmpVec.y += mainArc + bounce
      heroGroupRef.current.position.copy(tmpVec)

      const s = THREE.MathUtils.lerp(2.55, 0.9, ease)
      heroGroupRef.current.scale.setScalar(s)

      // İnerken bir tam tur dönüp sayı madalyonu yukarı bakacak şekilde (-0.82) yuvasına oturur
      ballSpinRef.current.rotation.set(
        THREE.MathUtils.lerp(-0.62, -0.82, ease),
        THREE.MathUtils.lerp(0, Math.PI * 2, ease),
        0
      )

      if (haloRef.current) haloRef.current.visible = false
      return
    }

    // Animasyon bitti: top yuvasına oturdu
    anim.active = false
    setFlyingNumber(null)
    setSettledCount(drawnNumbers.length)
  })

  // Tablada gösterilecek yerleşik son 15 top
  const settledWindow = useMemo(() => {
    const slice = drawnNumbers.slice(0, settledCount)
    if (flyingNumber !== null && drawnNumbers.length > MAX_TRAY_BALLS) {
      return slice.slice(-(MAX_TRAY_BALLS - 1))
    }
    return slice.slice(-MAX_TRAY_BALLS)
  }, [drawnNumbers, settledCount, flyingNumber])

  return (
    <group>
      {/* Masa Üstü Ahşap, Bordo Çuha & Yuvalı Tombala Top Tablası */}
      <group position={trayPosition}>
        {/* Dış ceviz çerçeve */}
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.02, 0.11, 1.9]} />
          <meshStandardMaterial color="#3c1e10" roughness={0.46} metalness={0.08} />
        </mesh>
        {/* Üst pirinç iç çerçeve */}
        <mesh position={[0, 0.114, -0.84]}>
          <boxGeometry args={[2.8, 0.012, 0.032]} />
          <meshStandardMaterial color="#d4a74e" roughness={0.26} metalness={0.86} />
        </mesh>
        <mesh position={[0, 0.114, 0.84]}>
          <boxGeometry args={[2.8, 0.012, 0.032]} />
          <meshStandardMaterial color="#d4a74e" roughness={0.26} metalness={0.86} />
        </mesh>
        <mesh position={[-1.385, 0.114, 0]}>
          <boxGeometry args={[0.032, 0.012, 1.7]} />
          <meshStandardMaterial color="#d4a74e" roughness={0.26} metalness={0.86} />
        </mesh>
        <mesh position={[1.385, 0.114, 0]}>
          <boxGeometry args={[0.032, 0.012, 1.7]} />
          <meshStandardMaterial color="#d4a74e" roughness={0.26} metalness={0.86} />
        </mesh>
        {/* İç bordo kadife/çuha zemin */}
        <mesh position={[0, 0.108, 0]} receiveShadow>
          <boxGeometry args={[2.72, 0.02, 1.62]} />
          <meshStandardMaterial map={trayFelt} roughness={0.88} metalness={0.02} />
        </mesh>
        {/* 15 Top için oyuk çuha yuvaları ve ince pirinç halkalar */}
        {trayCupOffsets.map(([cx, cz], idx) => (
          <group key={`cup-${idx}`} position={[cx, 0.121, cz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.165, 22]} />
              <meshStandardMaterial color="#230709" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.162, 0.185, 22]} />
              <meshStandardMaterial color="#b88c3b" roughness={0.32} metalness={0.82} />
            </mesh>
          </group>
        ))}
        {/* Pirinç köşe rozetleri */}
        {[
          [-1.385, -0.84],
          [1.385, -0.84],
          [-1.385, 0.84],
          [1.385, 0.84],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.122, cz]}>
            <cylinderGeometry args={[0.048, 0.048, 0.018, 16]} />
            <meshStandardMaterial color="#e0b861" roughness={0.24} metalness={0.88} />
          </mesh>
        ))}
      </group>

      {/* Tablaya Yerleşmiş Gerçekçi 3D Numaralı Tombala Topları */}
      {settledWindow.map((num, idx) => {
        const pos = getTraySlotWorldPos(idx, trayPosition)
        const isLatest = num === currentNumber && !flyingNumber
        return (
          <group
            key={`tray-ball-${num}`}
            position={[pos.x, pos.y + (isLatest ? 0.025 : 0), pos.z]}
          >
            <TombalaBallMesh
              number={num}
              radius={0.198}
              rotation={[-0.82, ((num * 19) % 10 - 5) * 0.018, 0]}
            />
            {isLatest && (
              <mesh position={[0, -0.155, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.2, 0.245, 28]} />
                <meshBasicMaterial color="#ffd570" transparent opacity={0.85} />
              </mesh>
            )}
          </group>
        )
      })}

      {/* Yeni Çekilen, Döne Döne Kameraya Fırlayan 3D Tombala Topu */}
      {flyingNumber !== null && (
        <group ref={heroGroupRef} position={[chuteStartPos.x, chuteStartPos.y, chuteStartPos.z]}>
          <group ref={ballSpinRef}>
            <TombalaBallMesh number={flyingNumber} radius={0.22} />
          </group>
          <mesh ref={haloRef} position={[0, -0.1, -0.2]} rotation={[-0.62, 0, 0]} visible={false}>
            <ringGeometry args={[0.24, 0.3, 36]} />
            <meshBasicMaterial color="#ffd97d" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  )
}

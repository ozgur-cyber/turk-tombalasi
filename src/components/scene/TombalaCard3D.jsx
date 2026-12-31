import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CARD_COLORS } from '../../lib/tombalaLogic'
import {
  CARD_LAYOUT_METRICS,
  createTombalaCardTexture,
  getCardboardBumpTexture,
  getCardCellLocalTransform,
} from './textures'

/**
 * Kartın üstüne düşüp oturan 3D ahşap/plastik pul (taş) animasyonu
 */
function TombalaChip3D({ x, y, color, number, shouldDrop }) {
  const chipRef = useRef()
  const stateRef = useRef({
    z: shouldDrop ? 0.88 : 0.058,
    vz: 0,
    settled: !shouldDrop,
  })

  // Her pula çok hafif organik doğal açı/konum farkı ver (elde dizilmiş hissi)
  const jitter = useMemo(() => {
    const seed = (number * 73) % 100
    return {
      dx: ((seed % 11) - 5) * 0.004,
      dy: (((seed * 7) % 11) - 5) * 0.004,
      rotZ: ((seed % 20) - 10) * 0.03,
    }
  }, [number])

  useFrame((_, delta) => {
    const s = stateRef.current
    if (s.settled || !chipRef.current) return

    const dt = Math.min(delta, 0.05)
    // Yerçekimi + tek mikro sekme
    s.vz -= 13.5 * dt
    s.z += s.vz * dt

    const restZ = 0.058
    if (s.z <= restZ) {
      s.z = restZ
      if (Math.abs(s.vz) > 0.75) {
        s.vz = -s.vz * 0.28
      } else {
        s.vz = 0
        s.settled = true
      }
    }

    chipRef.current.position.z = s.z
    // Düşerken hafif salınım, oturunca düz
    const heightRatio = Math.max(0, (s.z - restZ) / 0.85)
    chipRef.current.rotation.x = Math.PI / 2 + heightRatio * 0.35
    chipRef.current.rotation.y = jitter.rotZ + heightRatio * 0.5
  })

  return (
    <group position={[x + jitter.dx, y + jitter.dy, 0]}>
      <group
        ref={chipRef}
        position={[0, 0, stateRef.current.z]}
        rotation={[Math.PI / 2, jitter.rotZ, 0]}
      >
        {/* Ana pul gövdesi (parlak yarı saydam reçine/plastik pul + pahlı kenar) */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.198, 0.218, 0.062, 28]} />
          <meshPhysicalMaterial
            color={color}
            roughness={0.2}
            metalness={0.08}
            clearcoat={0.75}
            clearcoatRoughness={0.18}
            transparent
            opacity={0.93}
          />
        </mesh>
        {/* Üst parlak oyma kenar çemberi */}
        <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.145, 0.186, 28]} />
          <meshStandardMaterial
            color="#fff2cf"
            roughness={0.25}
            metalness={0.45}
            transparent
            opacity={0.65}
          />
        </mesh>
        {/* Merkez küçük yıldız/halka rozeti */}
        <mesh position={[0, 0.033, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.055, 0.088, 20]} />
          <meshStandardMaterial
            color="#ffe5a3"
            roughness={0.3}
            metalness={0.5}
            transparent
            opacity={0.45}
          />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Klasik Türk Tombalası 3D Kartı (kırmızı, mavi, yeşil, sarı seçenekli, kabartmalı karton)
 */
export function TombalaCard3D({
  cardMatrix,
  cardColor = 'red',
  extraCardColors = [],
  markedNumbers = [],
  drawnNumbers = [],
  completedRows = [],
  onCellTap,
  invalidTapSignal = null, // { number, id }
  position = [0, 0.26, 1.38],
  rotation = [-1.06, 0, 0],
}) {
  const cardGroupRef = useRef()
  const [hoveredNum, setHoveredNum] = useState(null)
  const [flashInvalidNum, setFlashInvalidNum] = useState(null)
  const shakeRef = useRef(0)

  const readyPulseMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    []
  )

  useEffect(() => {
    return () => {
      readyPulseMat.dispose()
    }
  }, [readyPulseMat])

  // Kart içeriği imzası: Firestore snapshot'ı yeni dizi referansı döndürse bile
  // aynı kartta işaretlenen yeni pullar havadan düşme animasyonuyla iner
  const matrixSignature = useMemo(() => JSON.stringify(cardMatrix || []), [cardMatrix])
  const initialMarkedRef = useRef(new Set(markedNumbers))
  const prevSigRef = useRef(matrixSignature)
  if (prevSigRef.current !== matrixSignature) {
    prevSigRef.current = matrixSignature
    initialMarkedRef.current = new Set(markedNumbers)
  }

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [])

  const palette = CARD_COLORS[cardColor] || CARD_COLORS.red
  const cardboardBump = useMemo(() => getCardboardBumpTexture(), [])

  const cardFaceTexture = useMemo(
    () => createTombalaCardTexture(cardMatrix, cardColor),
    [matrixSignature, cardColor]
  )

  useEffect(() => {
    return () => {
      cardFaceTexture.dispose()
    }
  }, [cardFaceTexture])

  // Hatalı dokunuşta hafif kart sarsıntısı ve kısa kırmızı uyarı parıltısı
  useEffect(() => {
    if (!invalidTapSignal?.number) return
    setFlashInvalidNum(invalidTapSignal.number)
    shakeRef.current = 1.0
    const timer = setTimeout(() => setFlashInvalidNum(null), 520)
    return () => clearTimeout(timer)
  }, [invalidTapSignal])

  useFrame(({ clock }, delta) => {
    if (cardGroupRef.current) {
      if (shakeRef.current > 0.01) {
        shakeRef.current = Math.max(0, shakeRef.current - delta * 4.2)
        cardGroupRef.current.position.x =
          position[0] + Math.sin(shakeRef.current * Math.PI * 6) * 0.085 * shakeRef.current
      } else if (cardGroupRef.current.position.x !== position[0]) {
        cardGroupRef.current.position.x = position[0]
      }
    }
    readyPulseMat.opacity = 0.16 + Math.sin(clock.getElapsedTime() * 4.2) * 0.1
  })

  // 6 yüzlü karton materyal dizisi (+Z yüzü kartın önü)
  const boxMaterials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#ead8be',
      roughness: 0.82,
      metalness: 0.04,
    })
    const backMat = new THREE.MeshStandardMaterial({
      color: palette.deep,
      roughness: 0.82,
      metalness: 0.02,
    })
    const frontMat = new THREE.MeshStandardMaterial({
      map: cardFaceTexture,
      bumpMap: cardboardBump,
      bumpScale: 0.018,
      roughness: 0.64,
      metalness: 0.03,
    })
    return [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]
  }, [cardFaceTexture, cardboardBump, palette.deep])

  useEffect(() => {
    return () => {
      boxMaterials.forEach((m) => m.dispose())
    }
  }, [boxMaterials])

  const markedSet = useMemo(() => new Set(markedNumbers), [markedNumbers])
  const drawnSet = useMemo(() => new Set(drawnNumbers), [drawnNumbers])

  // Tıklanabilir 15 hücrenin koordinat listesi
  const interactiveCells = useMemo(() => {
    const cells = []
    if (!Array.isArray(cardMatrix)) return cells
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 9; c++) {
        const val = cardMatrix[r]?.[c]
        if (typeof val === 'number') {
          const t = getCardCellLocalTransform(r, c)
          cells.push({ row: r, col: c, number: val, ...t })
        }
      }
    }
    return cells
  }, [matrixSignature])

  const { width, height, thickness } = CARD_LAYOUT_METRICS

  return (
    <group ref={cardGroupRef} position={position} rotation={rotation}>
      {/* 2 veya 3 kartla oynarken altından hafifçe görünen gerçek 3D kart destesi */}
      {extraCardColors.slice(0, 2).map((colKey, idx) => {
        const backPalette = CARD_COLORS[colKey] || CARD_COLORS.blue
        const dir = idx === 0 ? 1 : -1
        return (
          <mesh
            key={`stack-card-${idx}`}
            position={[dir * 0.14 * (idx + 1), -0.09 * (idx + 1), -thickness * (idx + 1.15)]}
            rotation={[0, 0, dir * -0.032 * (idx + 1)]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[width, height, thickness * 0.85]} />
            <meshStandardMaterial color={backPalette.primary} roughness={0.68} metalness={0.04} />
          </mesh>
        )
      })}

      {/* Ana Karton Gövde */}
      <mesh castShadow receiveShadow material={boxMaterials}>
        <boxGeometry args={[width, height, thickness]} />
      </mesh>

      {/* Köşelerde ince pirinç karton tutucu rozetler */}
      {[
        [-width / 2 + 0.09, height / 2 - 0.09],
        [width / 2 - 0.09, height / 2 - 0.09],
        [-width / 2 + 0.09, -height / 2 + 0.09],
        [width / 2 - 0.09, -height / 2 + 0.09],
      ].map(([cx, cy], idx) => (
        <mesh
          key={`corner-${idx}`}
          position={[cx, cy, thickness / 2 + 0.004]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.036, 0.04, 0.008, 12]} />
          <meshStandardMaterial color="#dfb55f" roughness={0.28} metalness={0.85} />
        </mesh>
      ))}

      {/* Tamamlanan Çinko Satırı için Sıcak Altın Işıltı Şeridi */}
      {completedRows.map((rowIndex) => {
        const sample = getCardCellLocalTransform(rowIndex, 4)
        return (
          <mesh
            key={`complete-row-${rowIndex}`}
            position={[0, sample.y, thickness / 2 + 0.004]}
          >
            <planeGeometry args={[width * 0.945, sample.cellH * 0.94]} />
            <meshBasicMaterial
              color="#ffd670"
              transparent
              opacity={0.2}
              depthWrite={false}
            />
          </mesh>
        )
      })}

      {/* 15 Sayı Hücresi için Etkileşimli Dokunma Katmanı + 3D Pullar */}
      {interactiveCells.map((cell) => {
        const isMarked = markedSet.has(cell.number)
        const isReadyToMark = !isMarked && drawnSet.has(cell.number)
        const isHovered = hoveredNum === cell.number && !isMarked
        const isFlashingInvalid = flashInvalidNum === cell.number

        return (
          <group key={`cell-${cell.number}`}>
            {/* Çekilmiş ama henüz kapatılmamış sayı için yumuşak altın çağrı parıltısı */}
            {isReadyToMark && (
              <mesh position={[cell.x, cell.y, thickness / 2 + 0.005]} material={readyPulseMat}>
                <planeGeometry args={[cell.cellW * 0.9, cell.cellH * 0.9]} />
              </mesh>
            )}

            {/* Hassas Raycast Dokunma Yüzeyi */}
            <mesh
              position={[cell.x, cell.y, thickness / 2 + 0.008]}
              onPointerOver={(e) => {
                e.stopPropagation()
                setHoveredNum(cell.number)
                document.body.style.cursor = isMarked ? 'default' : 'pointer'
              }}
              onPointerOut={(e) => {
                e.stopPropagation()
                setHoveredNum((prev) => (prev === cell.number ? null : prev))
                document.body.style.cursor = 'auto'
              }}
              onClick={(e) => {
                e.stopPropagation()
                if (onCellTap) onCellTap(cell.number)
              }}
            >
              <planeGeometry args={[cell.cellW * 0.95, cell.cellH * 0.95]} />
              <meshBasicMaterial
                color={isFlashingInvalid ? '#ef4444' : '#f5c76b'}
                transparent
                opacity={isFlashingInvalid ? 0.42 : isHovered ? 0.22 : 0.001}
                depthWrite={false}
              />
            </mesh>

            {/* 3D Düşen Pul (Sayı işaretlendiğinde) */}
            {isMarked && (
              <TombalaChip3D
                x={cell.x}
                y={cell.y}
                color={palette.chipColor}
                number={cell.number}
                shouldDrop={!initialMarkedRef.current.has(cell.number)}
              />
            )}
          </group>
        )
      })}
    </group>
  )
}

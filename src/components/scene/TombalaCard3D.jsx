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
        {/* Ana pul gövdesi (hafif parlak sıcak plastik/ahşap pul) */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.205, 0.215, 0.058, 24]} />
          <meshStandardMaterial
            color={color}
            roughness={0.28}
            metalness={0.14}
            transparent
            opacity={0.94}
          />
        </mesh>
        {/* Üst hafif oyma halka detayı */}
        <mesh position={[0, 0.031, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.115, 0.165, 24]} />
          <meshStandardMaterial
            color="#fff4d6"
            roughness={0.35}
            metalness={0.35}
            transparent
            opacity={0.55}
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
  markedNumbers = [],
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

  // İlk yüklenen işaretli sayılar düşmeden direkt yerde başlasın;
  // sonradan işaretlenenler havadan pul düşme animasyonuyla insin
  const initialMarkedRef = useRef(new Set(markedNumbers))
  const prevMatrixRef = useRef(cardMatrix)
  if (prevMatrixRef.current !== cardMatrix) {
    prevMatrixRef.current = cardMatrix
    initialMarkedRef.current = new Set(markedNumbers)
  }

  const palette = CARD_COLORS[cardColor] || CARD_COLORS.red
  const cardboardBump = useMemo(() => getCardboardBumpTexture(), [])

  const cardFaceTexture = useMemo(
    () => createTombalaCardTexture(cardMatrix, cardColor),
    [cardMatrix, cardColor]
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

  useFrame((_, delta) => {
    if (!cardGroupRef.current) return
    if (shakeRef.current > 0.01) {
      shakeRef.current = Math.max(0, shakeRef.current - delta * 4.2)
      cardGroupRef.current.position.x =
        position[0] + Math.sin(shakeRef.current * Math.PI * 6) * 0.085 * shakeRef.current
    } else if (cardGroupRef.current.position.x !== position[0]) {
      cardGroupRef.current.position.x = position[0]
    }
  })

  // 6 yüzlü karton materyal dizisi (+Z yüzü kartın önü)
  const boxMaterials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#ead8be',
      roughness: 0.85,
      metalness: 0.02,
    })
    const backMat = new THREE.MeshStandardMaterial({
      color: palette.deep,
      roughness: 0.82,
      metalness: 0.02,
    })
    const frontMat = new THREE.MeshStandardMaterial({
      map: cardFaceTexture,
      bumpMap: cardboardBump,
      bumpScale: 0.014,
      roughness: 0.68,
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
  }, [cardMatrix])

  const { width, height, thickness } = CARD_LAYOUT_METRICS

  return (
    <group ref={cardGroupRef} position={position} rotation={rotation}>
      {/* Ana Karton Gövde */}
      <mesh castShadow receiveShadow material={boxMaterials}>
        <boxGeometry args={[width, height, thickness]} />
      </mesh>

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
              opacity={0.18}
              depthWrite={false}
            />
          </mesh>
        )
      })}

      {/* 15 Sayı Hücresi için Etkileşimli Dokunma Katmanı + 3D Pullar */}
      {interactiveCells.map((cell) => {
        const isMarked = markedSet.has(cell.number)
        const isHovered = hoveredNum === cell.number && !isMarked
        const isFlashingInvalid = flashInvalidNum === cell.number

        return (
          <group key={`cell-${cell.number}`}>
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
                opacity={isFlashingInvalid ? 0.42 : isHovered ? 0.2 : 0.001}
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

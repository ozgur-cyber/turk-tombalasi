import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const BALL_COUNT = 38
const BALL_RADIUS = 0.108
const CAGE_RADIUS = 0.78
const INNER_LIMIT = CAGE_RADIUS - BALL_RADIUS - 0.028 // Toplar pirinç tellerden asla taşmaz
const GRAVITY = 13.5

function seeded(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

/**
 * Tek fizik adımı: gerçek yerçekimi (-Y), küresel kafes duvarı sürtünmesi/kepçe kaldırması
 * ve tüm toplar arası 3D sert-cisim çarpışma çözümü.
 */
function stepBallPhysics(balls, omega, dt) {
  const minDist = BALL_RADIUS * 2
  const minDistSq = minDist * minDist

  // 1. Yerçekimi ve entegrasyon (dünya ekseninde her zaman -Y aşağı)
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]
    b.vy -= GRAVITY * dt

    // Hava direnci
    const drag = Math.max(0, 1 - 0.35 * dt)
    b.vx *= drag
    b.vy *= drag
    b.vz *= drag

    b.x += b.vx * dt
    b.y += b.vy * dt
    b.z += b.vz * dt

    // Topun yuvarlanma açısını hızına göre güncelle
    b.rx += (b.vz / BALL_RADIUS) * dt
    b.rz -= (b.vx / BALL_RADIUS) * dt
    b.ry += omega * 0.15 * dt
  }

  // 2. Top-top çarpışma ve üst üste binmeyi önleme (2 iterasyon -> sıfır iç içe geçme)
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dz = b.z - a.z
        const distSq = dx * dx + dy * dy + dz * dz

        if (distSq < minDistSq && distSq > 1e-8) {
          const dist = Math.sqrt(distSq)
          const nx = dx / dist
          const ny = dy / dist
          const nz = dz / dist
          const overlap = (minDist - dist) * 0.5

          a.x -= nx * overlap
          a.y -= ny * overlap
          a.z -= nz * overlap
          b.x += nx * overlap
          b.y += ny * overlap
          b.z += nz * overlap

          if (iter === 0) {
            const rvx = b.vx - a.vx
            const rvy = b.vy - a.vy
            const rvz = b.vz - a.vz
            const velAlongNormal = rvx * nx + rvy * ny + rvz * nz

            if (velAlongNormal < 0) {
              const restitution = 0.24
              const jImp = -(1 + restitution) * velAlongNormal * 0.5
              a.vx -= jImp * nx
              a.vy -= jImp * ny
              a.vz -= jImp * nz
              b.vx += jImp * nx
              b.vy += jImp * ny
              b.vz += jImp * nz

              // Hafif sürtünme sönümlemesi (durağanken yığın sabitlenir)
              const tx = rvx - velAlongNormal * nx
              const ty = rvy - velAlongNormal * ny
              const tz = rvz - velAlongNormal * nz
              a.vx += tx * 0.08
              a.vy += ty * 0.08
              a.vz += tz * 0.08
              b.vx -= tx * 0.08
              b.vy -= ty * 0.08
              b.vz -= tz * 0.08
            }
          }
        }
      }
    }

    // 3. Küresel kafes iç yüzeyi sınırı + dönen kafes sürtünmesi ve kepçe kaldırma
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]
      const rSq = b.x * b.x + b.y * b.y + b.z * b.z
      if (rSq > INNER_LIMIT * INNER_LIMIT) {
        const r = Math.sqrt(rSq)
        const nx = b.x / r
        const ny = b.y / r
        const nz = b.z / r

        b.x = nx * INNER_LIMIT
        b.y = ny * INNER_LIMIT
        b.z = nz * INNER_LIMIT

        if (iter === 0) {
          // Dışa giden normal hızı sönümleyerek yansıt
          const vn = b.vx * nx + b.vy * ny + b.vz * nz
          if (vn > 0) {
            const wallBounce = 0.22
            b.vx -= (1 + wallBounce) * vn * nx
            b.vy -= (1 + wallBounce) * vn * ny
            b.vz -= (1 + wallBounce) * vn * nz
          }

          // Dönen kafes duvarının teğetsel hızı: omega (X ekseni) x r = (0, -omega*z, +omega*y)
          if (Math.abs(omega) > 0.05) {
            const wallVy = -omega * b.z
            const wallVz = omega * b.y
            const grip = Math.min(0.42, 0.12 + Math.abs(omega) * 0.03)
            b.vy += (wallVy - b.vy) * grip
            b.vz += (wallVz - b.vz) * grip
            // Küre içindeki pirinç karıştırıcı kanatların hafif yan savurması
            b.vx += (seeded(i * 13 + Math.floor(Math.abs(omega) * 10)) - 0.5) * Math.abs(omega) * 0.06
          } else {
            // Kafes durgunken duvar sürtünmesi topları tabanda sakinleştirir
            b.vx *= 0.86
            b.vy *= 0.86
            b.vz *= 0.86
          }
        }
      }
    }
  }
}

/**
 * Gerçekçi 3D Pirinç Tombala Küresi ve içinde GERÇEK YERÇEKİMİYLE duran / yuvarlanan toplar
 * (Toplar dönen kafesin dışında, dünya yerçekimi ekseninde simüle edilir)
 */
export function TombalaCage({ position = [-1.65, 0, -2.35], drawTrigger = 0, isAutoDrawing = false }) {
  const drumRef = useRef()
  const crankRef = useRef()
  const ballsRef = useRef()
  const spinVelocityRef = useRef(0)
  const lastTriggerRef = useRef(drawTrigger)

  // Toplar ilk karede kafesin tabanına gerçek yerçekimiyle yerleşmiş başlar
  const balls = useMemo(() => {
    const palette = ['#c82828', '#1c5fb8', '#1b7a4a', '#d4860a', '#7c248f', '#f4ebd9']
    const list = []
    for (let i = 0; i < BALL_COUNT; i++) {
      const layer = Math.floor(i / 10)
      const angle = (i % 10) * ((Math.PI * 2) / 10) + layer * 0.55
      const rad = 0.08 + ((i % 3) * 0.17) + seeded(i * 7 + 1) * 0.08
      list.push({
        x: Math.cos(angle) * rad,
        y: -0.45 + layer * 0.19 + seeded(i * 7 + 2) * 0.04,
        z: Math.sin(angle) * rad,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: seeded(i * 7 + 3) * Math.PI * 2,
        ry: seeded(i * 7 + 4) * Math.PI * 2,
        rz: seeded(i * 7 + 5) * Math.PI * 2,
        color: new THREE.Color(palette[i % palette.length]),
      })
    }
    // Açılışta doğal taban yığını oluşması için 45 hızlı yerçekimi adımı ön-hesapla
    for (let s = 0; s < 45; s++) {
      stepBallPhysics(list, 0, 1 / 60)
    }
    return list
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  // Sabit top renklerini ve başlangıç matrislerini GPU'ya tek seferde yükle
  useEffect(() => {
    if (!ballsRef.current) return
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(b.rx, b.ry, b.rz)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      ballsRef.current.setMatrixAt(i, dummy.matrix)
      ballsRef.current.setColorAt(i, b.color)
    }
    ballsRef.current.instanceMatrix.needsUpdate = true
    if (ballsRef.current.instanceColor) ballsRef.current.instanceColor.needsUpdate = true
  }, [balls, dummy])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.033)

    // Yeni sayı çekildiğinde kafese güçlü dönme ivmesi ver
    if (drawTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = drawTrigger
      spinVelocityRef.current = 11.5
    }

    // Durgunken kafes yavaşlayıp durur ve toplar yerçekimiyle tabana çöker;
    // otomatik çekilişte hafifçe dönmeye devam eder
    const targetSpeed = isAutoDrawing ? 2.4 : 0
    spinVelocityRef.current = THREE.MathUtils.lerp(spinVelocityRef.current, targetSpeed, dt * 1.75)
    if (!isAutoDrawing && Math.abs(spinVelocityRef.current) < 0.03) {
      spinVelocityRef.current = 0
    }

    const omega = spinVelocityRef.current
    if (drumRef.current) {
      drumRef.current.rotation.x += omega * dt
    }
    if (crankRef.current) {
      crankRef.current.rotation.x += omega * dt
    }

    // 2 alt-adımlı gerçek yerçekimi ve çarpışma simülasyonu
    const subDt = dt * 0.5
    stepBallPhysics(balls, omega, subDt)
    stepBallPhysics(balls, omega, subDt)

    if (ballsRef.current) {
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i]
        dummy.position.set(b.x, b.y, b.z)
        dummy.rotation.set(b.rx, b.ry, b.rz)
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

      {/* Dönen Pirinç Kafes Küresi (yalnızca metal kafes ve iç karıştırıcı kanatlar döner) */}
      <group ref={drumRef} position={[0, 1.34, 0]}>
        {/* Merkez mil */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 2.12, 12]} />
          <meshStandardMaterial color="#bf913e" roughness={0.26} metalness={0.88} />
        </mesh>

        {/* Ekvator ve meridyen pirinç halkaları */}
        {[0, Math.PI / 6, Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3, (5 * Math.PI) / 6].map((rotY, i) => (
          <mesh key={`meridian-${i}`} rotation={[0, rotY, 0]} castShadow>
            <torusGeometry args={[CAGE_RADIUS, 0.021, 10, 36]} />
            <meshStandardMaterial color="#dfb459" roughness={0.22} metalness={0.9} />
          </mesh>
        ))}

        {/* Enlem halkaları */}
        {[-0.48, 0, 0.48].map((yOff, i) => {
          const rad = Math.sqrt(Math.max(0.05, CAGE_RADIUS * CAGE_RADIUS - yOff * yOff))
          return (
            <mesh key={`lat-${i}`} position={[0, yOff, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[rad, 0.019, 8, 32]} />
              <meshStandardMaterial color="#cfa047" roughness={0.26} metalness={0.88} />
            </mesh>
          )
        })}

        {/* İç karıştırıcı pirinç kanatçıklar (kafes dönünce topları yukarı taşır) */}
        {[0, Math.PI].map((ang, i) => (
          <mesh
            key={`scoop-${i}`}
            position={[0, Math.sin(ang) * 0.66, Math.cos(ang) * 0.66]}
            rotation={[ang, 0, 0]}
          >
            <boxGeometry args={[0.68, 0.09, 0.018]} />
            <meshStandardMaterial color="#d8ae54" roughness={0.26} metalness={0.88} />
          </mesh>
        ))}

        {/* Top çıkış kapağı parlak pirinç çerçevesi */}
        <mesh position={[0, 0, CAGE_RADIUS]}>
          <torusGeometry args={[0.175, 0.026, 10, 24]} />
          <meshStandardMaterial color="#f5d27d" roughness={0.18} metalness={0.94} />
        </mesh>
      </group>

      {/* Dünya yerçekimi (-Y) ile kafes tabanında biriken ve dönünce savrulup düşen gerçekçi 3D toplar */}
      <group position={[0, 1.34, 0]}>
        <instancedMesh ref={ballsRef} args={[null, null, balls.length]} castShadow receiveShadow>
          <sphereGeometry args={[BALL_RADIUS, 16, 14]} />
          <meshPhysicalMaterial
            roughness={0.16}
            metalness={0.04}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
          />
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

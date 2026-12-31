import { Component, Suspense, useEffect, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HolidayTable } from './HolidayTable'
import { TombalaCage } from './TombalaCage'
import { DrawnStoneShowcase } from './DrawnStoneShowcase'
import { TombalaCard3D } from './TombalaCard3D'
import { Confetti3D } from './Confetti3D'

const CARD_POS = [0, 0.48, 1.38]
const CARD_ROT = [-1.22, 0, 0]

/**
 * Mobil dikey, yatay ve masaüstü ekranlara göre kamerayı trigonometrik olarak çerçeveler.
 * 5.2 birim genişliğindeki 9 sütunlu tombala kartı her telefon genişliğinde kenarlardan taşmadan sığar,
 * masaüstünde de alt kontrol çubuğunun üstünde temiz bir pencereye oturur.
 */
function ResponsiveCameraRig({ mode = 'lobby', showCard = true }) {
  const { camera, size } = useThree()
  const targetPos = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    const isPortrait = aspect < 0.85

    if (mode === 'lobby') {
      camera.fov = isPortrait ? 52 : 42
    } else if (isPortrait) {
      camera.fov = 52
    } else {
      camera.fov = 40
    }
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, mode])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const aspect = size.width / Math.max(1, size.height)
    const isPortrait = aspect < 0.85
    const vFovRad = THREE.MathUtils.degToRad(camera.fov)
    const tanHalfFov = Math.tan(vFovRad / 2)

    if (mode === 'lobby') {
      targetPos.set(Math.sin(t * 0.22) * 0.7, 3.6, isPortrait ? 6.8 : 5.2)
      lookTarget.set(0, 0.75, -1.65)
    } else if (!showCard) {
      // Yönetici kartını gizlediğinde küre ve tablaya yakınlaş
      const minDist = 6.2 / Math.max(0.25, 2 * tanHalfFov * aspect)
      const d = Math.max(4.6, minDist)
      targetPos.set(0, d * 0.72, -2.0 + d * 0.75)
      lookTarget.set(0, 0.7, -2.1)
    } else if (isPortrait) {
      // 9 sütunlu kart (genişlik 5.2) + %12 kenar payı = 5.85 birim yatay görünür genişlik garantisi
      const requiredWidth = 5.85
      const neededDist = requiredWidth / (2 * tanHalfFov * aspect)
      const dist = Math.max(7.4, neededDist)
      // Kamerayı kart merkezine göre açılı konumlandır; hem küre+tabla hem tam kart rahat sığsın
      const camY = 0.48 + dist * 0.72
      const camZ = 1.38 + dist * 0.68
      targetPos.set(0, camY, camZ)
      lookTarget.set(0, 0.22, -0.05)
    } else {
      // Masaüstü & yatay tablet: hem pirinç küre tam sığsın hem kart alt HUD üstünde net dursun
      const requiredWidth = 8.4
      const neededDist = requiredWidth / (2 * tanHalfFov * aspect)
      const dist = Math.max(8.5, neededDist)
      targetPos.set(0, 0.45 + dist * 0.72, 1.45 + dist * 0.66)
      lookTarget.set(0, 0.35, 0.25)
    }

    const dt = Math.min(delta, 0.05)
    camera.position.lerp(targetPos, dt * 4.0)
    camera.lookAt(lookTarget)
  })

  return null
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-gradient-to-b from-[#2b170d] via-[#1c0f08] to-[#120905] flex items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-2xl bg-black/50 border border-amber-500/25 p-5 text-amber-100">
            <p className="font-semibold mb-1">3D sahne bu cihazda başlatılamadı</p>
            <p className="text-sm text-amber-200/75">
              Tarayıcı WebGL desteğini etkinleştirerek tekrar deneyebilirsiniz.
            </p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export function TombalaScene({
  mode = 'lobby',
  showCard = false,
  cardMatrix = null,
  cardColor = 'red',
  extraCardColors = [],
  markedNumbers = [],
  completedRows = [],
  drawnNumbers = [],
  currentNumber = null,
  drawTrigger = 0,
  isAutoDrawing = false,
  celebrationKey = 0,
  onCellTap,
  invalidTapSignal = null,
}) {
  return (
    <SceneErrorBoundary>
      <div className="fixed inset-0 z-0 select-none touch-none">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 5.4, 5.9], fov: 44, near: 0.1, far: 55 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
        >
          {/* Sıcak loş yılbaşı odası arka planı ve derinlik sisi */}
          <color attach="background" args={['#150b07']} />
          <fog attach="fog" args={['#150b07', 14, 34]} />

          {/* Optimize Sıcak Yılbaşı Işıklandırması */}
          <ambientLight intensity={0.46} color="#ffe3be" />
          <hemisphereLight args={['#ffd9a6', '#2a140a', 0.6]} />

          {/* Ana sıcak masa lambası (yumuşak gölgeler, mobil uyumlu 1024 gölge haritası) */}
          <spotLight
            position={[0.8, 7.8, 3.2]}
            angle={0.78}
            penumbra={0.68}
            intensity={54}
            color="#ffdfae"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-bias={-0.0004}
            shadow-radius={3}
          />

          {/* Kart, pullar ve uçan taş için ön sıcak dolgu ışığı */}
          <pointLight position={[0, 3.8, 3.8]} intensity={7.5} distance={15} color="#ffe8c9" />

          {/* Arka soğuk kış gecesi kenar vurgu ışığı (pirinç kürede ve süslerde parlaklık verir) */}
          <directionalLight position={[-4.5, 4.5, -6]} intensity={0.75} color="#8ab4e6" />

          <Suspense fallback={null}>
            <HolidayTable />

            <TombalaCage
              position={[-1.65, 0, -2.35]}
              drawTrigger={drawTrigger}
              isAutoDrawing={isAutoDrawing}
            />

            <DrawnStoneShowcase
              drawnNumbers={drawnNumbers}
              currentNumber={currentNumber}
              drawTrigger={drawTrigger}
              cagePosition={[-1.65, 0, -2.35]}
              trayPosition={[1.55, 0, -2.25]}
            />

            {mode === 'game' && showCard && cardMatrix && (
              <TombalaCard3D
                cardMatrix={cardMatrix}
                cardColor={cardColor}
                extraCardColors={extraCardColors}
                markedNumbers={markedNumbers}
                drawnNumbers={drawnNumbers}
                completedRows={completedRows}
                onCellTap={onCellTap}
                invalidTapSignal={invalidTapSignal}
                position={CARD_POS}
                rotation={CARD_ROT}
              />
            )}

            <Confetti3D burstKey={celebrationKey} />
          </Suspense>

          <ResponsiveCameraRig mode={mode} showCard={showCard} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  )
}

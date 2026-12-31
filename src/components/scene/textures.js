import * as THREE from 'three'
import { CARD_COLORS } from '../../lib/tombalaLogic'

const stoneTextureCache = new Map()
let cachedWoodTextures = null
let cachedCardboardBump = null
let cachedTrayTexture = null

/**
 * Sıcak yılbaşı ahşap masa dokusu (ceviz/kestane ahşap + kabartma haritası)
 */
export function getWoodTableTextures() {
  if (cachedWoodTextures) return cachedWoodTextures

  const size = 1024
  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = size
  colorCanvas.height = size
  const ctx = colorCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  // Zengin sıcak ceviz taban rengi
  const baseGrad = ctx.createLinearGradient(0, 0, size, size)
  baseGrad.addColorStop(0, '#4f2c1a')
  baseGrad.addColorStop(0.5, '#5d341f')
  baseGrad.addColorStop(1, '#3f2113')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, size, size)

  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)

  // Ahşap tahta birleşim çizgileri (5 geniş masif tahta)
  const plankCount = 5
  const plankH = size / plankCount
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH
    const shade = (p % 2 === 0 ? 1 : -1) * 8
    ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0}, ${shade > 0 ? 200 : 0}, ${shade > 0 ? 140 : 0}, 0.04)`
    ctx.fillRect(0, y0, size, plankH)

    // İnce tahta birleşim oluğu
    ctx.fillStyle = 'rgba(22, 10, 4, 0.42)'
    ctx.fillRect(0, y0, size, 2.5)
    bCtx.fillStyle = '#202020'
    bCtx.fillRect(0, y0, size, 3)

    // Ahşap damarları
    for (let g = 0; g < 68; g++) {
      const gy = y0 + Math.random() * plankH
      const waveAmp = 2 + Math.random() * 6
      const waveFreq = 0.004 + Math.random() * 0.008
      const phase = Math.random() * Math.PI * 2
      const dark = Math.random() > 0.35

      ctx.beginPath()
      bCtx.beginPath()
      for (let x = 0; x <= size; x += 32) {
        const yy = gy + Math.sin(x * waveFreq + phase) * waveAmp
        if (x === 0) {
          ctx.moveTo(x, yy)
          bCtx.moveTo(x, yy)
        } else {
          ctx.lineTo(x, yy)
          bCtx.lineTo(x, yy)
        }
      }
      ctx.strokeStyle = dark
        ? `rgba(28, 13, 6, ${0.08 + Math.random() * 0.14})`
        : `rgba(175, 112, 66, ${0.05 + Math.random() * 0.09})`
      ctx.lineWidth = 1 + Math.random() * 2.4
      ctx.stroke()

      bCtx.strokeStyle = dark ? 'rgba(40,40,40,0.22)' : 'rgba(215,215,215,0.16)'
      bCtx.lineWidth = 1.2
      bCtx.stroke()
    }
  }

  // Sıcak orta masa aydınlık vinyeti
  const vig = ctx.createRadialGradient(
    size * 0.5,
    size * 0.52,
    size * 0.12,
    size * 0.5,
    size * 0.5,
    size * 0.72
  )
  vig.addColorStop(0, 'rgba(255, 198, 128, 0.08)')
  vig.addColorStop(0.65, 'rgba(0, 0, 0, 0)')
  vig.addColorStop(1, 'rgba(15, 7, 3, 0.45)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, size, size)

  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(1.4, 1.4)
  map.anisotropy = 4

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(1.4, 1.4)

  cachedWoodTextures = { map, bumpMap }
  return cachedWoodTextures
}

/**
 * Hafif kabartmalı karton dokusu (tüm tombala kartlarında paylaşılır)
 */
export function getCardboardBumpTexture() {
  if (cachedCardboardBump) return cachedCardboardBump
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)

  // İnce karton lifleri
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const v = 110 + Math.floor(Math.random() * 38)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(x, y, 2, 1.5)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 2)
  cachedCardboardBump = tex
  return tex
}

export function getBallColorHex(num) {
  if (num <= 18) return '#c82828' // Kırmızı (1-18)
  if (num <= 36) return '#1c5fb8' // Mavi (19-36)
  if (num <= 54) return '#1b7a4a' // Yeşil (37-54)
  if (num <= 72) return '#d4860a' // Altın Sarı (55-72)
  return '#7c248f' // Bordo/Mor (73-90)
}

/**
 * 1-90 arası gerçekçi 3D parlak Tombala Topu küre dokusu (equirectangular 512x256, cache'lenir).
 * İki zıt yüzdeki (u=0.25 ve u=0.75) beyaz madalyonlarda net gerçek sayılar bulunur.
 */
export function getTombalaBallTexture(num) {
  if (stoneTextureCache.has(num)) return stoneTextureCache.get(num)

  const w = 512
  const h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  const baseColor = getBallColorHex(num)

  // Parlak renkli top gövdesi (hafif kutup derinliğiyle)
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, h)
  bodyGrad.addColorStop(0, '#1a0f0c')
  bodyGrad.addColorStop(0.14, baseColor)
  bodyGrad.addColorStop(0.5, baseColor)
  bodyGrad.addColorStop(0.86, baseColor)
  bodyGrad.addColorStop(1, '#1a0f0c')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(0, 0, w, h)

  // Kutuplara yakın ince altın/krem yarış şeritleri (gerçek piyango/tombala topu hissi)
  ctx.fillStyle = 'rgba(255, 245, 224, 0.88)'
  ctx.fillRect(0, 26, w, 9)
  ctx.fillRect(0, h - 35, w, 9)

  ctx.fillStyle = 'rgba(255, 214, 120, 0.55)'
  ctx.fillRect(0, 38, w, 3)
  ctx.fillRect(0, h - 41, w, 3)

  // Ekvatorda iki zıt yüz (u=0.25 -> +Z ön yüz, u=0.75 -> -Z arka yüz): UV dikişinden uzak, bozulmasız daire
  const centers = [w * 0.25, w * 0.75]
  const cy = h * 0.5
  const medR = 66
  const str = String(num)
  const needsUnderline = [6, 9, 19, 61, 66, 68, 69, 89].includes(num)

  for (const cx of centers) {
    // Dış ince altın halka
    ctx.beginPath()
    ctx.arc(cx, cy, medR + 7, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 232, 178, 0.92)'
    ctx.fill()

    // Koyu gölge kontur
    ctx.beginPath()
    ctx.arc(cx, cy, medR + 2.5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(20, 10, 6, 0.55)'
    ctx.fill()

    // Parlak krem-beyaz sayı madalyonu
    const medGrad = ctx.createRadialGradient(cx - 14, cy - 16, 6, cx, cy, medR)
    medGrad.addColorStop(0, '#ffffff')
    medGrad.addColorStop(0.78, '#f8f2e4')
    medGrad.addColorStop(1, '#dfd2b8')
    ctx.beginPath()
    ctx.arc(cx, cy, medR, 0, Math.PI * 2)
    ctx.fillStyle = medGrad
    ctx.fill()

    // İç renkli ince çerçeve
    ctx.beginPath()
    ctx.arc(cx, cy, medR - 8, 0, Math.PI * 2)
    ctx.strokeStyle = baseColor
    ctx.lineWidth = 4
    ctx.stroke()

    // Gerçek net sayı
    ctx.font = `800 ${str.length === 1 ? 82 : 70}px "Plus Jakarta Sans", system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#1b100b'
    ctx.fillText(str, cx, cy + (needsUnderline ? -2 : 2))

    // 6 ve 9 ters okuma karışıklığını önleyen alt çizgi
    if (needsUnderline) {
      ctx.fillStyle = baseColor
      ctx.fillRect(cx - 24, cy + 34, 48, 6)
    }
  }

  // Küçük yan süs noktaları (u=0.5 ve u=0/1 ekvatorda)
  for (const sx of [0, w * 0.5, w]) {
    ctx.beginPath()
    ctx.arc(sx, cy, 13, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 244, 218, 0.85)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(sx, cy, 7, 0, Math.PI * 2)
    ctx.fillStyle = baseColor
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  stoneTextureCache.set(num, tex)
  return tex
}

/**
 * Klasik Türk Tombala kartı (3x9) yüksek çözünürlüklü 3D karton yüzey dokusu
 */
export function createTombalaCardTexture(cardMatrix, colorKey = 'red') {
  const palette = CARD_COLORS[colorKey] || CARD_COLORS.red
  const width = 1024
  const height = 460

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  // Dış karton kenar dolgusu
  ctx.fillStyle = palette.primary
  ctx.fillRect(0, 0, width, height)

  // Hafif sıcak kağıt dokusu gradyanı
  const sheen = ctx.createLinearGradient(0, 0, width, height)
  sheen.addColorStop(0, 'rgba(255, 245, 225, 0.14)')
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)')
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.16)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, width, height)

  // İnce dış altın/krem çerçeve çizgisi
  ctx.strokeStyle = 'rgba(255, 242, 214, 0.55)'
  ctx.lineWidth = 4
  ctx.strokeRect(12, 12, width - 24, height - 24)

  // Üst klasik başlık şeridi
  ctx.fillStyle = palette.headerText
  ctx.font = '700 24px "Fraunces", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('✦  KLASİK TÜRK TOMBALASI  ✦', width / 2, 38)

  // 3x9 Izgara alanı (TombalaCard3D içindeki raycast koordinatlarıyla birebir örtüşür!)
  const padX = 28
  const padTop = 64
  const padBottom = 26
  const gridW = width - padX * 2
  const gridH = height - padTop - padBottom
  const cellW = gridW / 9
  const cellH = gridH / 3

  // Izgara arka plan gölgesi
  ctx.fillStyle = palette.deep
  ctx.fillRect(padX - 4, padTop - 4, gridW + 8, gridH + 8)

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 9; c++) {
      const val = cardMatrix?.[r]?.[c]
      const x = padX + c * cellW
      const y = padTop + r * cellH
      const inset = 3

      if (typeof val === 'number') {
        // Sayılı krem karton hücre
        ctx.fillStyle = palette.cellBg
        ctx.fillRect(x + inset, y + inset, cellW - inset * 2, cellH - inset * 2)

        // Hafif iç çerçeve kabartması
        ctx.strokeStyle = 'rgba(130, 95, 65, 0.22)'
        ctx.lineWidth = 2
        ctx.strokeRect(x + inset + 3, y + inset + 3, cellW - inset * 2 - 6, cellH - inset * 2 - 6)

        // Sayı
        ctx.fillStyle = palette.text
        ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(val), x + cellW / 2, y + cellH / 2 + 2)
      } else {
        // Klasik renkli desenli boş kutu
        ctx.fillStyle = palette.blankBg
        ctx.fillRect(x + inset, y + inset, cellW - inset * 2, cellH - inset * 2)

        // Geleneksel ince baklava/çapraz doku
        ctx.save()
        ctx.beginPath()
        ctx.rect(x + inset, y + inset, cellW - inset * 2, cellH - inset * 2)
        ctx.clip()

        ctx.strokeStyle = palette.blankPattern
        ctx.lineWidth = 3
        const step = 18
        for (let d = -cellH; d < cellW + cellH; d += step) {
          ctx.beginPath()
          ctx.moveTo(x + d, y)
          ctx.lineTo(x + d + cellH, y + cellH)
          ctx.stroke()

          ctx.beginPath()
          ctx.moveTo(x + d + cellH, y)
          ctx.lineTo(x + d, y + cellH)
          ctx.stroke()
        }

        // Ortada küçük zarif yıldız/elmas süsü
        ctx.fillStyle = 'rgba(255, 245, 224, 0.24)'
        ctx.beginPath()
        const mx = x + cellW / 2
        const my = y + cellH / 2
        ctx.moveTo(mx, my - 11)
        ctx.lineTo(mx + 11, my)
        ctx.lineTo(mx, my + 11)
        ctx.lineTo(mx - 11, my)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // Hücre ayırıcı çizgi
      ctx.strokeStyle = palette.border
      ctx.lineWidth = 3
      ctx.strokeRect(x, y, cellW, cellH)
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/**
 * Masa üstündeki çekilen taşların dizildiği ahşap/keçe tabla dokusu
 */
export function getTrayFeltTexture() {
  if (cachedTrayTexture) return cachedTrayTexture
  const w = 512
  const h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  // Koyu bordo yılbaşı çuhası
  const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.65)
  g.addColorStop(0, '#5e1a1b')
  g.addColorStop(1, '#3b0e10')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // İnce çuha dokusu
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,170,0.04)' : 'rgba(0,0,0,0.07)'
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2)
  }

  // Altın çerçeve şeridi
  ctx.strokeStyle = 'rgba(232, 186, 102, 0.45)'
  ctx.lineWidth = 4
  ctx.strokeRect(10, 10, w - 20, h - 20)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  cachedTrayTexture = tex
  return tex
}

export const CARD_LAYOUT_METRICS = {
  width: 5.2,
  height: 2.34,
  thickness: 0.06,
  // Texture içindeki pad oranlarıyla birebir uyumlu UV -> 3D koordinat oranları
  padLeftFrac: 28 / 1024,
  padRightFrac: 28 / 1024,
  padTopFrac: 64 / 460,
  padBottomFrac: 26 / 460,
}

/**
 * Bir (row, col) hücresinin kartın yerel 3D koordinatındaki merkezini ve boyutunu verir
 */
export function getCardCellLocalTransform(row, col) {
  const { width, height, padLeftFrac, padRightFrac, padTopFrac, padBottomFrac } = CARD_LAYOUT_METRICS
  const gridW = width * (1 - padLeftFrac - padRightFrac)
  const gridH = height * (1 - padTopFrac - padBottomFrac)
  const cellW = gridW / 9
  const cellH = gridH / 3

  const startX = -width / 2 + width * padLeftFrac
  const startY = height / 2 - height * padTopFrac

  const x = startX + (col + 0.5) * cellW
  const y = startY - (row + 0.5) * cellH

  return { x, y, cellW, cellH }
}

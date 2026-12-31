// Klasik Türk Tombalası (1-90) Kuralları, Kart Üretici ve Doğrulama Motoru

export const CARD_COLORS = {
  red: {
    id: 'red',
    label: 'Kırmızı',
    primary: '#b92b27',
    deep: '#7c1816',
    accent: '#e04f44',
    cellBg: '#fff9ef',
    blankBg: '#b92b27',
    blankPattern: '#9e211e',
    border: '#7d1917',
    text: '#23130d',
    headerText: '#fff6e8',
    chipColor: '#f5b041',
    swatch: '#c0392b',
  },
  blue: {
    id: 'blue',
    label: 'Mavi',
    primary: '#1f5b8f',
    deep: '#133a5e',
    accent: '#347ab8',
    cellBg: '#f6faff',
    blankBg: '#1f5b8f',
    blankPattern: '#184975',
    border: '#133b60',
    text: '#102235',
    headerText: '#f4f9ff',
    chipColor: '#f39c12',
    swatch: '#2471a3',
  },
  green: {
    id: 'green',
    label: 'Yeşil',
    primary: '#1f6e4a',
    deep: '#12472f',
    accent: '#2e8f62',
    cellBg: '#f7fbf6',
    blankBg: '#1f6e4a',
    blankPattern: '#18573a',
    border: '#134930',
    text: '#12261c',
    headerText: '#f2fff7',
    chipColor: '#e74c3c',
    swatch: '#1e8449',
  },
  yellow: {
    id: 'yellow',
    label: 'Sarı',
    primary: '#c98a18',
    deep: '#8a5b08',
    accent: '#e0a52d',
    cellBg: '#fffdf4',
    blankBg: '#c98a18',
    blankPattern: '#ad730f',
    border: '#8c5c09',
    text: '#2b1d08',
    headerText: '#fffaf0',
    chipColor: '#c0392b',
    swatch: '#d4ac0d',
  },
}

export const CARD_COLOR_LIST = Object.values(CARD_COLORS)

export const COLUMN_RANGES = [
  [1, 9],
  [10, 19],
  [20, 29],
  [30, 39],
  [40, 49],
  [50, 59],
  [60, 69],
  [70, 79],
  [80, 90],
]

function shuffle(array) {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Klasik Türk Tombalası kurallarına tam uygun 3x9 kart üretir:
 * - 3 satır x 9 sütun
 * - Her satırda tam 5 sayı, 4 boş kutu (toplam 15 sayı)
 * - Her sütunda en az 1 sayı (1-9, 10-19, ..., 80-90)
 * - Sütun içindeki sayılar yukarıdan aşağıya artan sıralı
 */
export function generateTombalaCard() {
  // 9 sütuna toplam 15 sayı dağıt (her sütun en az 1, gerçekçi klasik dağılım)
  const colCounts = new Array(9).fill(1)
  const useTriple = Math.random() < 0.35

  if (useTriple) {
    // 1 sütun 3 sayı, 4 sütun 2 sayı, 4 sütun 1 sayı (3 + 8 + 4 = 15)
    const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8])
    colCounts[order[0]] = 3
    for (let i = 1; i <= 4; i++) colCounts[order[i]] = 2
  } else {
    // 6 sütun 2 sayı, 3 sütun 1 sayı (12 + 3 = 15)
    const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8])
    for (let i = 0; i < 6; i++) colCounts[order[i]] = 2
  }

  // Her satırın tam 5 sayı alması için satır kapasitesi takibi
  const rowRemaining = [5, 5, 5]
  const gridFlags = [
    new Array(9).fill(false),
    new Array(9).fill(false),
    new Array(9).fill(false),
  ]

  // Önce 3'lü, sonra 2'li, sonra 1'li sütunları rastgele sıra ile yerleştir
  const colsByCount = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).sort(
    (a, b) => colCounts[b] - colCounts[a]
  )

  for (const col of colsByCount) {
    const count = colCounts[col]
    const rowIndices = shuffle([0, 1, 2]).sort((a, b) => rowRemaining[b] - rowRemaining[a])
    for (let k = 0; k < count; k++) {
      const r = rowIndices[k]
      gridFlags[r][col] = true
      rowRemaining[r] -= 1
    }
  }

  // Her sütuna kendi aralığından benzersiz sayılar seç ve küçükten büyüğe sırala
  const matrix = [
    new Array(9).fill(null),
    new Array(9).fill(null),
    new Array(9).fill(null),
  ]

  for (let col = 0; col < 9; col++) {
    const [min, max] = COLUMN_RANGES[col]
    const pool = []
    for (let n = min; n <= max; n++) pool.push(n)

    const activeRows = []
    for (let r = 0; r < 3; r++) {
      if (gridFlags[r][col]) activeRows.push(r)
    }

    const picked = shuffle(pool)
      .slice(0, activeRows.length)
      .sort((a, b) => a - b)

    activeRows.forEach((r, idx) => {
      matrix[r][col] = picked[idx]
    })
  }

  return matrix
}

/**
 * Karttaki tüm sayıları düz dizi olarak döndürür.
 */
export function getCardNumbers(cardMatrix) {
  if (!Array.isArray(cardMatrix)) return []
  const nums = []
  for (const row of cardMatrix) {
    if (!Array.isArray(row)) continue
    for (const val of row) {
      if (typeof val === 'number') nums.push(val)
    }
  }
  return nums
}

/**
 * Oyuncunun karttaki bir sayıyı işaretleyip işaretleyemeyeceğini doğrular.
 * Hatalı veya henüz çekilmemiş sayıların işaretlenmesini engeller.
 */
export function validateMarkAttempt(cardMatrix, drawnNumbers, targetNumber) {
  const cardNums = getCardNumbers(cardMatrix)
  if (!cardNums.includes(targetNumber)) {
    return { valid: false, reason: 'Bu sayı kartınızda bulunmuyor.' }
  }
  if (!Array.isArray(drawnNumbers) || !drawnNumbers.includes(targetNumber)) {
    return {
      valid: false,
      reason: `${targetNumber} henüz çekilmedi! Sadece çekilen sayıları kapatabilirsiniz.`,
    }
  }
  return { valid: true, reason: null }
}

/**
 * Kartın güncel durumunu YALNIZCA gerçekten çekilmiş VE işaretlenmiş sayılara göre hesaplar.
 */
export function evaluateCardProgress(cardMatrix, markedNumbers = [], drawnNumbers = []) {
  const drawnSet = new Set(drawnNumbers)
  const validMarkedSet = new Set(markedNumbers.filter((n) => drawnSet.has(n)))

  const rowStatuses = (cardMatrix || []).map((row, rowIndex) => {
    const rowNumbers = (row || []).filter((v) => typeof v === 'number')
    const markedInRow = rowNumbers.filter((n) => validMarkedSet.has(n))
    const drawnInRow = rowNumbers.filter((n) => drawnSet.has(n))
    return {
      rowIndex,
      total: rowNumbers.length,
      markedCount: markedInRow.length,
      drawnCount: drawnInRow.length,
      isComplete: rowNumbers.length === 5 && markedInRow.length === 5,
      missingToComplete: Math.max(0, 5 - markedInRow.length),
    }
  })

  const completedRows = rowStatuses.filter((r) => r.isComplete).length
  const totalMarked = validMarkedSet.size
  const totalMissed = getCardNumbers(cardMatrix).filter(
    (n) => drawnSet.has(n) && !validMarkedSet.has(n)
  ).length

  return {
    rowStatuses,
    completedRows,
    totalMarked,
    totalMissed,
    validMarkedNumbers: Array.from(validMarkedSet),
    hasFirstCinkoReady: completedRows >= 1,
    hasSecondCinkoReady: completedRows >= 2,
    hasTombalaReady: completedRows === 3 && totalMarked === 15,
  }
}

/**
 * Çinko / Tombala ilanının kurallara uygunluğunu doğrular.
 * Erken veya sahte ilanları kesin olarak engeller.
 */
export function validateClaim(claimType, room, player) {
  if (!room || !player) {
    return { valid: false, reason: 'Oyun bilgisi bulunamadı.' }
  }
  if (!player.is_playing) {
    return { valid: false, reason: 'Kartla oyuna dahil değilsiniz.' }
  }

  const progress = evaluateCardProgress(
    player.card_matrix,
    player.marked_numbers,
    room.drawn_numbers
  )

  if (claimType === 'first_cinko') {
    if (room.first_cinko_winner) {
      return {
        valid: false,
        reason: `1. Çinko zaten ${room.first_cinko_winner.playerName} tarafından kazanıldı.`,
      }
    }
    if (progress.completedRows < 1) {
      const minMissing = Math.min(...progress.rowStatuses.map((r) => r.missingToComplete))
      return {
        valid: false,
        reason: `Henüz 1. Çinko tamamlanmadı! En yakın satır için ${minMissing} sayı daha gerekli.`,
      }
    }
    return { valid: true, progress }
  }

  if (claimType === 'second_cinko') {
    if (room.second_cinko_winner) {
      return {
        valid: false,
        reason: `2. Çinko zaten ${room.second_cinko_winner.playerName} tarafından kazanıldı.`,
      }
    }
    if (progress.completedRows < 2) {
      const sortedMissing = progress.rowStatuses
        .map((r) => r.missingToComplete)
        .sort((a, b) => a - b)
      const needed = sortedMissing[0] + sortedMissing[1]
      return {
        valid: false,
        reason: `Henüz 2. Çinko tamamlanmadı! İki satırın dolması için ${needed} işaretli sayı daha gerekli.`,
      }
    }
    return { valid: true, progress }
  }

  if (claimType === 'tombala') {
    if (room.tombala_winner) {
      return {
        valid: false,
        reason: `TOMBALA zaten ${room.tombala_winner.playerName} tarafından kazanıldı.`,
      }
    }
    if (!progress.hasTombalaReady) {
      const missing = 15 - progress.totalMarked
      return {
        valid: false,
        reason: `Henüz TOMBALA tamamlanmadı! Kartınızda ${missing} çekilmiş sayı daha kapanmalı.`,
      }
    }
    return { valid: true, progress }
  }

  return { valid: false, reason: 'Geçersiz ilan türü.' }
}

/**
 * 1-90 arasından henüz çekilmemiş rastgele bir sayı çeker.
 */
export function drawNextNumber(drawnNumbers = []) {
  const drawnSet = new Set(drawnNumbers)
  const remaining = []
  for (let n = 1; n <= 90; n++) {
    if (!drawnSet.has(n)) remaining.push(n)
  }
  if (remaining.length === 0) return null
  return remaining[Math.floor(Math.random() * remaining.length)]
}

/**
 * 4 haneli kolay okunur sayısal oda kodu üretir (1000-9999).
 */
export function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000))
}

/**
 * Sayıyı Türkçe metne çevirir (Web Speech API telaffuzu için net ve doğal).
 */
export function numberToTurkishWords(num) {
  const ones = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
  const tens = [
    '',
    'on',
    'yirmi',
    'otuz',
    'kırk',
    'elli',
    'altmış',
    'yetmiş',
    'seksen',
    'doksan',
  ]
  if (num < 1 || num > 90) return String(num)
  const t = Math.floor(num / 10)
  const o = num % 10
  return [tens[t], ones[o]].filter(Boolean).join(' ')
}

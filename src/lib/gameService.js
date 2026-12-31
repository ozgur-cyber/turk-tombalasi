import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db, ensureAnonymousAuth, isFirebaseConfigured } from './firebase'
import {
  drawNextNumber,
  evaluateCardProgress,
  generateRoomCode,
  generateTombalaCard,
  validateClaim,
  validateMarkAttempt,
} from './tombalaLogic'

const SESSION_KEY = 'turk_tombalasi_firebase_session_v1'

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// Firestore iç içe dizileri desteklemediği için 3x9 kartı 27 elemanlı düz diziye çevirir
function flattenCardMatrix(matrix) {
  const flat = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 9; c++) {
      const v = matrix?.[r]?.[c]
      flat.push(typeof v === 'number' ? v : null)
    }
  }
  return flat
}

function unflattenCardCells(cells) {
  if (!Array.isArray(cells) || cells.length !== 27) return generateTombalaCard()
  return [cells.slice(0, 9), cells.slice(9, 18), cells.slice(18, 27)]
}

function fromFirestoreRoom(docId, data) {
  if (!data) return null
  return {
    id: docId,
    code: data.code || docId,
    host_id: data.hostUid,
    status: data.status || 'waiting',
    drawn_numbers: Array.isArray(data.drawnNumbers) ? data.drawnNumbers : [],
    current_number: typeof data.currentNumber === 'number' ? data.currentNumber : null,
    auto_draw: Boolean(data.autoDraw),
    auto_draw_interval: data.autoDrawInterval || 5,
    first_cinko_winner: data.firstCinkoWinner || null,
    second_cinko_winner: data.secondCinkoWinner || null,
    tombala_winner: data.tombalaWinner || null,
    last_event: data.lastEvent || null,
    isDemo: false,
  }
}

function fromFirestorePlayer(docId, data) {
  if (!data) return null
  return {
    id: data.id || docId,
    room_id: data.roomId,
    name: data.name || 'Oyuncu',
    is_host: Boolean(data.isHost),
    is_playing: data.isPlaying !== false,
    card_color: data.cardColor || 'red',
    card_matrix: unflattenCardCells(data.cardCells),
    marked_numbers: Array.isArray(data.markedNumbers) ? data.markedNumbers : [],
    has_first_cinko: Boolean(data.hasFirstCinko),
    has_second_cinko: Boolean(data.hasSecondCinko),
    has_tombala: Boolean(data.hasTombala),
    joined_at: data.joinedAt || 0,
  }
}

export function saveLocalSession(session) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY)
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    }
  } catch {
    // Private browsing storage errors can be ignored
  }
}

export function loadLocalSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// ============================================================================
// YEREL DEMO / PRATİK MOTORU (Firebase ayarları eklenmeden önce test için)
// ============================================================================
const demoState = {
  room: null,
  players: [],
  listeners: new Set(),
}

function notifyDemoListeners() {
  const roomSnap = demoState.room ? { ...demoState.room } : null
  const playersSnap = demoState.players.map((p) => ({ ...p }))
  demoState.listeners.forEach((cb) => cb(roomSnap, playersSnap))
}

export function createDemoRoom({ playerName, cardColor = 'red', cardMatrix = null }) {
  const roomId = makeUuid()
  const hostId = makeUuid()
  const code = generateRoomCode()

  const hostPlayer = {
    id: hostId,
    room_id: roomId,
    name: playerName.trim() || 'Ev Sahibi',
    is_host: true,
    is_playing: true,
    card_color: cardColor,
    card_matrix: cardMatrix || generateTombalaCard(),
    marked_numbers: [],
    has_first_cinko: false,
    has_second_cinko: false,
    has_tombala: false,
    joined_at: Date.now(),
  }

  const botColors = ['blue', 'green', 'yellow'].filter((c) => c !== cardColor)
  const demoBots = [
    {
      id: makeUuid(),
      room_id: roomId,
      name: 'Ayşe (Aile)',
      is_host: false,
      is_playing: true,
      card_color: botColors[0] || 'blue',
      card_matrix: generateTombalaCard(),
      marked_numbers: [],
      has_first_cinko: false,
      has_second_cinko: false,
      has_tombala: false,
      joined_at: Date.now() + 100,
      _isBot: true,
    },
    {
      id: makeUuid(),
      room_id: roomId,
      name: 'Kerem (Aile)',
      is_host: false,
      is_playing: true,
      card_color: botColors[1] || 'green',
      card_matrix: generateTombalaCard(),
      marked_numbers: [],
      has_first_cinko: false,
      has_second_cinko: false,
      has_tombala: false,
      joined_at: Date.now() + 200,
      _isBot: true,
    },
  ]

  demoState.room = {
    id: roomId,
    code,
    host_id: hostId,
    status: 'waiting',
    drawn_numbers: [],
    current_number: null,
    auto_draw: false,
    auto_draw_interval: 5,
    first_cinko_winner: null,
    second_cinko_winner: null,
    tombala_winner: null,
    last_event: null,
    isDemo: true,
  }
  demoState.players = [hostPlayer, ...demoBots]
  notifyDemoListeners()

  return {
    room: { ...demoState.room },
    player: { ...hostPlayer },
    players: demoState.players.map((p) => ({ ...p })),
  }
}

function advanceDemoBots(drawnNum) {
  if (!demoState.room) return
  let changed = false
  for (const bot of demoState.players) {
    if (!bot._isBot || !bot.is_playing) continue
    const flat = bot.card_matrix.flat()
    if (flat.includes(drawnNum) && !bot.marked_numbers.includes(drawnNum)) {
      bot.marked_numbers = [...bot.marked_numbers, drawnNum]
      changed = true

      const progress = evaluateCardProgress(
        bot.card_matrix,
        bot.marked_numbers,
        demoState.room.drawn_numbers
      )

      if (progress.hasTombalaReady && !demoState.room.tombala_winner) {
        const winner = { playerId: bot.id, playerName: bot.name, claimedAt: new Date().toISOString() }
        bot.has_tombala = true
        demoState.room.tombala_winner = winner
        demoState.room.status = 'finished'
        demoState.room.auto_draw = false
        demoState.room.last_event = {
          id: makeUuid(),
          type: 'tombala',
          playerId: bot.id,
          playerName: bot.name,
          timestamp: Date.now(),
        }
      } else if (progress.hasSecondCinkoReady && !demoState.room.second_cinko_winner) {
        const winner = { playerId: bot.id, playerName: bot.name, claimedAt: new Date().toISOString() }
        bot.has_second_cinko = true
        demoState.room.second_cinko_winner = winner
        demoState.room.last_event = {
          id: makeUuid(),
          type: 'second_cinko',
          playerId: bot.id,
          playerName: bot.name,
          timestamp: Date.now(),
        }
      } else if (progress.hasFirstCinkoReady && !demoState.room.first_cinko_winner) {
        const winner = { playerId: bot.id, playerName: bot.name, claimedAt: new Date().toISOString() }
        bot.has_first_cinko = true
        demoState.room.first_cinko_winner = winner
        demoState.room.last_event = {
          id: makeUuid(),
          type: 'first_cinko',
          playerId: bot.id,
          playerName: bot.name,
          timestamp: Date.now(),
        }
      }
    }
  }
  if (changed) notifyDemoListeners()
}

// ============================================================================
// FIREBASE CLOUD FIRESTORE + ANONYMOUS AUTH CANLI ÇOK OYUNCULU SERVİS
// ============================================================================

export async function createRoom({ playerName, cardColor = 'red', cardMatrix = null }) {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Firebase bağlantı bilgileri henüz tanımlı değil. Demo Masası ile hemen deneyebilir veya Firebase ayarlarını ekleyebilirsiniz.'
    )
  }

  const cleanName = playerName.trim()
  if (!cleanName) throw new Error('Lütfen adınızı girin.')

  const user = await ensureAnonymousAuth()
  if (!user) throw new Error('Firebase anonim oturum başlatılamadı.')

  // Benzersiz 4 haneli oda kodu bul
  let chosenCode = null
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateRoomCode()
    const snap = await getDoc(doc(db, 'rooms', candidate))
    if (!snap.exists()) {
      chosenCode = candidate
      break
    }
  }

  if (!chosenCode) {
    throw new Error('Oda kodu üretilemedi. Lütfen tekrar deneyin.')
  }

  const now = Date.now()
  const roomDocData = {
    code: chosenCode,
    hostUid: user.uid,
    status: 'waiting',
    drawnNumbers: [],
    currentNumber: null,
    autoDraw: false,
    autoDrawInterval: 5,
    firstCinkoWinner: null,
    secondCinkoWinner: null,
    tombalaWinner: null,
    lastEvent: null,
    createdAt: now,
    updatedAt: now,
  }

  const matrix = cardMatrix || generateTombalaCard()
  const playerDocData = {
    id: user.uid,
    roomId: chosenCode,
    name: cleanName,
    isHost: true,
    isPlaying: true,
    cardColor,
    cardCells: flattenCardMatrix(matrix),
    markedNumbers: [],
    hasFirstCinko: false,
    hasSecondCinko: false,
    hasTombala: false,
    joinedAt: now,
  }

  // Önce odayı, ardından yönetici oyuncuyu kaydet (güvenlik kuralı odanın varlığını doğrular)
  await setDoc(doc(db, 'rooms', chosenCode), roomDocData)
  await setDoc(doc(db, 'rooms', chosenCode, 'players', user.uid), playerDocData)

  saveLocalSession({ roomId: chosenCode, playerId: user.uid, code: chosenCode })

  const room = fromFirestoreRoom(chosenCode, roomDocData)
  const player = fromFirestorePlayer(user.uid, playerDocData)
  return { room, player, players: [player] }
}

export async function joinRoom({ roomCode, playerName, cardColor = 'blue', cardMatrix = null }) {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Çok oyunculu odaya katılmak için Firebase ayarları gerekli. Şimdilik Demo Masası açabilirsiniz.'
    )
  }

  const cleanCode = String(roomCode || '').trim().toUpperCase()
  const cleanName = playerName.trim()

  if (cleanCode.length !== 4) {
    throw new Error('Lütfen 4 haneli oda kodunu girin.')
  }
  if (!cleanName) {
    throw new Error('Lütfen adınızı girin.')
  }

  const user = await ensureAnonymousAuth()
  if (!user) throw new Error('Firebase anonim oturum başlatılamadı.')

  const roomRef = doc(db, 'rooms', cleanCode)
  const roomSnap = await getDoc(roomRef)
  if (!roomSnap.exists()) {
    throw new Error(`"${cleanCode}" kodlu oda bulunamadı. Kodu kontrol edin.`)
  }

  const roomData = roomSnap.data()
  const playerRef = doc(db, 'rooms', cleanCode, 'players', user.uid)
  const existingPlayerSnap = await getDoc(playerRef)

  let player
  if (existingPlayerSnap.exists()) {
    player = fromFirestorePlayer(user.uid, existingPlayerSnap.data())
  } else {
    const matrix = cardMatrix || generateTombalaCard()
    const now = Date.now()
    const playerDocData = {
      id: user.uid,
      roomId: cleanCode,
      name: cleanName,
      isHost: user.uid === roomData.hostUid,
      isPlaying: true,
      cardColor,
      cardCells: flattenCardMatrix(matrix),
      markedNumbers: [],
      hasFirstCinko: false,
      hasSecondCinko: false,
      hasTombala: false,
      joinedAt: now,
    }
    await setDoc(playerRef, playerDocData)
    player = fromFirestorePlayer(user.uid, playerDocData)
  }

  const playersSnap = await getDocs(
    query(collection(db, 'rooms', cleanCode, 'players'), orderBy('joinedAt', 'asc'))
  )
  const players = playersSnap.docs.map((d) => fromFirestorePlayer(d.id, d.data()))

  saveLocalSession({ roomId: cleanCode, playerId: user.uid, code: cleanCode })

  return {
    room: fromFirestoreRoom(cleanCode, roomData),
    player,
    players: players.length > 0 ? players : [player],
  }
}

export async function tryRestoreSession() {
  if (!isFirebaseConfigured || !db) return null
  const saved = loadLocalSession()
  if (!saved?.roomId || !saved?.playerId) return null

  const user = await ensureAnonymousAuth()
  if (!user || user.uid !== saved.playerId) {
    saveLocalSession(null)
    return null
  }

  const [roomSnap, playersSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', saved.roomId)),
    getDocs(
      query(collection(db, 'rooms', saved.roomId, 'players'), orderBy('joinedAt', 'asc'))
    ),
  ])

  if (!roomSnap.exists()) {
    saveLocalSession(null)
    return null
  }

  const players = playersSnap.docs.map((d) => fromFirestorePlayer(d.id, d.data()))
  const player = players.find((p) => p.id === user.uid)
  if (!player) {
    saveLocalSession(null)
    return null
  }

  return {
    room: fromFirestoreRoom(saved.roomId, roomSnap.data()),
    player,
    players,
  }
}

export function subscribeToRoom(room, { onRoomUpdate, onPlayersUpdate, onError }) {
  if (room?.isDemo) {
    const handler = (r, p) => {
      if (r) onRoomUpdate(r)
      if (p) onPlayersUpdate(p)
    }
    demoState.listeners.add(handler)
    return () => {
      demoState.listeners.delete(handler)
    }
  }

  if (!db || !room?.id) return () => {}

  const handleErr = (err) => {
    if (onError) onError(err)
  }

  const unsubRoom = onSnapshot(
    doc(db, 'rooms', room.id),
    (snap) => {
      if (snap.exists()) {
        onRoomUpdate(fromFirestoreRoom(snap.id, snap.data()))
      }
    },
    handleErr
  )

  const playersQuery = query(
    collection(db, 'rooms', room.id, 'players'),
    orderBy('joinedAt', 'asc')
  )
  const unsubPlayers = onSnapshot(
    playersQuery,
    (snapshot) => {
      const nextPlayers = snapshot.docs.map((d) => fromFirestorePlayer(d.id, d.data()))
      onPlayersUpdate(nextPlayers)
    },
    handleErr
  )

  return () => {
    unsubRoom()
    unsubPlayers()
  }
}

export async function drawNumberForRoom(room) {
  if (!room) return null
  if (room.status === 'finished') return null

  if (room.isDemo) {
    const nextNum = drawNextNumber(demoState.room?.drawn_numbers || room.drawn_numbers || [])
    if (nextNum === null) return null
    const updatedDrawn = [...(demoState.room?.drawn_numbers || []), nextNum]
    demoState.room = {
      ...demoState.room,
      status: updatedDrawn.length >= 90 ? 'finished' : 'playing',
      drawn_numbers: updatedDrawn,
      current_number: nextNum,
    }
    notifyDemoListeners()
    setTimeout(() => advanceDemoBots(nextNum), 1600)
    return { number: nextNum, room: { ...demoState.room } }
  }

  // Atomik Firestore Transaction: hızlı tıklama veya otomatik çekilişte çakışmayı/ezilmeyi önler
  const roomRef = doc(db, 'rooms', room.id)
  const drawnNum = await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef)
    if (!snap.exists()) throw new Error('Oda bulunamadı.')
    const data = snap.data()
    if (data.status === 'finished') return null

    const currentDrawn = Array.isArray(data.drawnNumbers) ? data.drawnNumbers : []
    const nextNum = drawNextNumber(currentDrawn)
    if (nextNum === null) return null

    const updatedDrawn = [...currentDrawn, nextNum]
    tx.update(roomRef, {
      status: updatedDrawn.length >= 90 ? 'finished' : 'playing',
      drawnNumbers: updatedDrawn,
      currentNumber: nextNum,
      updatedAt: Date.now(),
    })
    return nextNum
  })

  if (drawnNum === null) return null
  return { number: drawnNum }
}

export async function setRoomAutoDraw(room, autoDraw, interval = 5) {
  if (!room) return
  if (room.isDemo) {
    demoState.room = {
      ...demoState.room,
      auto_draw: Boolean(autoDraw),
      auto_draw_interval: interval,
    }
    notifyDemoListeners()
    return demoState.room
  }

  await updateDoc(doc(db, 'rooms', room.id), {
    autoDraw: Boolean(autoDraw),
    autoDrawInterval: interval,
    updatedAt: Date.now(),
  })
}

export async function toggleHostPlaying(room, player, isPlaying) {
  if (!player || !room) return
  if (room.isDemo) {
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, is_playing: isPlaying } : p
    )
    notifyDemoListeners()
    return
  }

  await updateDoc(doc(db, 'rooms', room.id, 'players', player.id), {
    isPlaying: Boolean(isPlaying),
  })
}

export async function updatePlayerCard(
  room,
  player,
  { cardColor, cardMatrix = null, regenerate = false }
) {
  if (!player || !room) return
  const gameNotStarted = (room?.drawn_numbers?.length || 0) === 0

  if (room.isDemo) {
    const updates = {}
    if (cardColor) updates.card_color = cardColor
    if (gameNotStarted) {
      if (cardMatrix) {
        updates.card_matrix = cardMatrix
        updates.marked_numbers = []
      } else if (regenerate) {
        updates.card_matrix = generateTombalaCard()
        updates.marked_numbers = []
      }
    }
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, ...updates } : p
    )
    notifyDemoListeners()
    return
  }

  const fsUpdates = {}
  if (cardColor) fsUpdates.cardColor = cardColor
  if (gameNotStarted) {
    if (cardMatrix) {
      fsUpdates.cardCells = flattenCardMatrix(cardMatrix)
      fsUpdates.markedNumbers = []
    } else if (regenerate) {
      fsUpdates.cardCells = flattenCardMatrix(generateTombalaCard())
      fsUpdates.markedNumbers = []
    }
  }

  if (Object.keys(fsUpdates).length === 0) return
  await updateDoc(doc(db, 'rooms', room.id, 'players', player.id), fsUpdates)
}

export async function markNumberOnCard(room, player, targetNumber) {
  if (!room || !player) {
    return { ok: false, reason: 'Oyun bağlantısı hazır değil.' }
  }

  const alreadyMarked = (player.marked_numbers || []).includes(targetNumber)
  if (alreadyMarked) {
    return { ok: false, alreadyMarked: true, reason: 'Bu sayı zaten kapatılmış.' }
  }

  const check = validateMarkAttempt(player.card_matrix, room.drawn_numbers, targetNumber)
  if (!check.valid) {
    return { ok: false, reason: check.reason }
  }

  const nextMarked = [...(player.marked_numbers || []), targetNumber]

  if (room.isDemo) {
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, marked_numbers: nextMarked } : p
    )
    notifyDemoListeners()
    return { ok: true, markedNumbers: nextMarked }
  }

  try {
    await updateDoc(doc(db, 'rooms', room.id, 'players', player.id), {
      markedNumbers: nextMarked,
    })
    return { ok: true, markedNumbers: nextMarked }
  } catch (err) {
    return { ok: false, reason: `İşaret kaydedilemedi: ${err.message}` }
  }
}

export async function claimMilestone(claimType, room, player) {
  const check = validateClaim(claimType, room, player)
  if (!check.valid) {
    return { ok: false, reason: check.reason }
  }

  const winnerPayload = {
    playerId: player.id,
    playerName: player.name,
    claimedAt: new Date().toISOString(),
  }

  const eventPayload = {
    id: makeUuid(),
    type: claimType,
    playerId: player.id,
    playerName: player.name,
    timestamp: Date.now(),
  }

  if (room.isDemo) {
    const roomUpdates = { last_event: eventPayload }
    const playerUpdates = {}

    if (claimType === 'first_cinko') {
      roomUpdates.first_cinko_winner = winnerPayload
      playerUpdates.has_first_cinko = true
    } else if (claimType === 'second_cinko') {
      roomUpdates.second_cinko_winner = winnerPayload
      playerUpdates.has_second_cinko = true
    } else if (claimType === 'tombala') {
      roomUpdates.tombala_winner = winnerPayload
      roomUpdates.status = 'finished'
      roomUpdates.auto_draw = false
      playerUpdates.has_tombala = true
    }

    demoState.room = { ...demoState.room, ...roomUpdates }
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, ...playerUpdates } : p
    )
    notifyDemoListeners()
    return { ok: true, event: eventPayload }
  }

  // Atomik Firestore Transaction: aynı anda iki kişi basarsa sadece ilk kazananı kaydeder
  const roomRef = doc(db, 'rooms', room.id)
  const playerRef = doc(db, 'rooms', room.id, 'players', player.id)

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef)
      if (!snap.exists()) throw new Error('Oda bulunamadı.')
      const data = snap.data()

      const roomUpdates = {
        lastEvent: eventPayload,
        updatedAt: Date.now(),
      }
      const playerUpdates = {}

      if (claimType === 'first_cinko') {
        if (data.firstCinkoWinner) throw new Error('ALREADY_CLAIMED')
        roomUpdates.firstCinkoWinner = winnerPayload
        playerUpdates.hasFirstCinko = true
      } else if (claimType === 'second_cinko') {
        if (data.secondCinkoWinner) throw new Error('ALREADY_CLAIMED')
        roomUpdates.secondCinkoWinner = winnerPayload
        playerUpdates.hasSecondCinko = true
      } else if (claimType === 'tombala') {
        if (data.tombalaWinner) throw new Error('ALREADY_CLAIMED')
        roomUpdates.tombalaWinner = winnerPayload
        roomUpdates.status = 'finished'
        roomUpdates.autoDraw = false
        playerUpdates.hasTombala = true
      }

      tx.update(roomRef, roomUpdates)
      tx.update(playerRef, playerUpdates)
    })

    return { ok: true, event: eventPayload }
  } catch (err) {
    if (err.message === 'ALREADY_CLAIMED') {
      return { ok: false, reason: 'Başka bir oyuncu az önce bu ödülü kazandı!' }
    }
    return { ok: false, reason: `İlan kaydedilemedi: ${err.message}` }
  }
}

export async function resetRoomForNewGame(room, players) {
  if (!room) return

  if (room.isDemo) {
    demoState.room = {
      ...demoState.room,
      status: 'waiting',
      drawn_numbers: [],
      current_number: null,
      auto_draw: false,
      first_cinko_winner: null,
      second_cinko_winner: null,
      tombala_winner: null,
      last_event: null,
    }
    demoState.players = demoState.players.map((p) => ({
      ...p,
      card_matrix: generateTombalaCard(),
      marked_numbers: [],
      has_first_cinko: false,
      has_second_cinko: false,
      has_tombala: false,
    }))
    notifyDemoListeners()
    return
  }

  const livePlayersSnap = await getDocs(collection(db, 'rooms', room.id, 'players'))
  const batch = writeBatch(db)
  batch.update(doc(db, 'rooms', room.id), {
    status: 'waiting',
    drawnNumbers: [],
    currentNumber: null,
    autoDraw: false,
    firstCinkoWinner: null,
    secondCinkoWinner: null,
    tombalaWinner: null,
    lastEvent: null,
    updatedAt: Date.now(),
  })

  livePlayersSnap.forEach((playerDoc) => {
    batch.update(playerDoc.ref, {
      cardCells: flattenCardMatrix(generateTombalaCard()),
      markedNumbers: [],
      hasFirstCinko: false,
      hasSecondCinko: false,
      hasTombala: false,
    })
  })

  await batch.commit()
}

export async function leaveCurrentRoom(room, player) {
  saveLocalSession(null)
  if (!room || !player) return

  if (room.isDemo) {
    demoState.room = null
    demoState.players = []
    demoState.listeners.clear()
    return
  }

  if (db) {
    try {
      await deleteDoc(doc(db, 'rooms', room.id, 'players', player.id))
    } catch {
      // ignore if already removed
    }
  }
}

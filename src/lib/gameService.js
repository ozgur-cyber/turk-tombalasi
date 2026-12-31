import { supabase, isSupabaseConfigured } from './supabase'
import {
  drawNextNumber,
  generateRoomCode,
  generateTombalaCard,
  validateClaim,
  validateMarkAttempt,
  evaluateCardProgress,
} from './tombalaLogic'

const SESSION_KEY = 'turk_tombalasi_session_v1'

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
// YEREL DEMO / PRATİK MOTORU (Supabase .env kurulmadan önce test için)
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
    joined_at: new Date().toISOString(),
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
      joined_at: new Date(Date.now() + 100).toISOString(),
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
      joined_at: new Date(Date.now() + 200).toISOString(),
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
// SUPABASE REALTIME + DEMO BİRLEŞİK SERVİS API'Sİ
// ============================================================================

export async function createRoom({ playerName, cardColor = 'red', cardMatrix = null }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase bağlantı bilgileri (.env) henüz tanımlı değil. Demo Masası ile hemen deneyebilir veya .env dosyasını ekleyebilirsiniz.'
    )
  }

  const hostId = makeUuid()
  const cleanName = playerName.trim()
  if (!cleanName) throw new Error('Lütfen adınızı girin.')

  // Benzersiz 4 haneli oda kodu üret (en fazla 5 deneme)
  let createdRoom = null
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode()
    const { data, error } = await supabase
      .from('rooms')
      .insert({
        code,
        host_id: hostId,
        status: 'waiting',
        drawn_numbers: [],
        current_number: null,
        auto_draw: false,
        auto_draw_interval: 5,
      })
      .select()
      .single()

    if (!error && data) {
      createdRoom = data
      break
    }
    if (error && error.code !== '23505') {
      throw new Error(`Oda oluşturulamadı: ${error.message}`)
    }
  }

  if (!createdRoom) {
    throw new Error('Oda kodu üretilemedi. Lütfen tekrar deneyin.')
  }

  const { data: hostPlayer, error: playerErr } = await supabase
    .from('players')
    .insert({
      id: hostId,
      room_id: createdRoom.id,
      name: cleanName,
      is_host: true,
      is_playing: true,
      card_color: cardColor,
      card_matrix: cardMatrix || generateTombalaCard(),
      marked_numbers: [],
    })
    .select()
    .single()

  if (playerErr) {
    throw new Error(`Yönetici profili oluşturulamadı: ${playerErr.message}`)
  }

  saveLocalSession({ roomId: createdRoom.id, playerId: hostPlayer.id, code: createdRoom.code })

  return {
    room: createdRoom,
    player: hostPlayer,
    players: [hostPlayer],
  }
}

export async function joinRoom({ roomCode, playerName, cardColor = 'blue', cardMatrix = null }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Çok oyunculu odaya katılmak için Supabase .env ayarları gerekli. Şimdilik Demo Masası açabilirsiniz.'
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

  const { data: room, error: roomErr } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', cleanCode)
    .maybeSingle()

  if (roomErr) {
    throw new Error(`Oda aranırken hata oluştu: ${roomErr.message}`)
  }
  if (!room) {
    throw new Error(`"${cleanCode}" kodlu oda bulunamadı. Kodu kontrol edin.`)
  }

  const { data: player, error: playerErr } = await supabase
    .from('players')
    .insert({
      room_id: room.id,
      name: cleanName,
      is_host: false,
      is_playing: true,
      card_color: cardColor,
      card_matrix: cardMatrix || generateTombalaCard(),
      marked_numbers: [],
    })
    .select()
    .single()

  if (playerErr) {
    throw new Error(`Odaya katılınamadı: ${playerErr.message}`)
  }

  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('room_id', room.id)
    .order('joined_at', { ascending: true })

  saveLocalSession({ roomId: room.id, playerId: player.id, code: room.code })

  return {
    room,
    player,
    players: players || [player],
  }
}

export async function tryRestoreSession() {
  if (!isSupabaseConfigured || !supabase) return null
  const saved = loadLocalSession()
  if (!saved?.roomId || !saved?.playerId) return null

  const [{ data: room }, { data: players }] = await Promise.all([
    supabase.from('rooms').select('*').eq('id', saved.roomId).maybeSingle(),
    supabase
      .from('players')
      .select('*')
      .eq('room_id', saved.roomId)
      .order('joined_at', { ascending: true }),
  ])

  if (!room || !players) {
    saveLocalSession(null)
    return null
  }

  const player = players.find((p) => p.id === saved.playerId)
  if (!player) {
    saveLocalSession(null)
    return null
  }

  return { room, player, players }
}

export function subscribeToRoom(room, { onRoomUpdate, onPlayersUpdate }) {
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

  if (!supabase || !room?.id) return () => {}

  const roomId = room.id
  const refetchPlayers = async () => {
    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true })
    if (data) onPlayersUpdate(data)
  }

  const channel = supabase
    .channel(`tombala_room_${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'rooms',
        filter: `id=eq.${roomId}`,
      },
      (payload) => {
        if (payload.new && Object.keys(payload.new).length > 0) {
          onRoomUpdate(payload.new)
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'players',
        filter: `room_id=eq.${roomId}`,
      },
      () => {
        refetchPlayers()
      }
    )
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}

export async function drawNumberForRoom(room) {
  if (!room) return null
  if (room.status === 'finished') return null

  const nextNum = drawNextNumber(room.drawn_numbers || [])
  if (nextNum === null) return null

  const updatedDrawn = [...(room.drawn_numbers || []), nextNum]

  if (room.isDemo) {
    demoState.room = {
      ...demoState.room,
      status: updatedDrawn.length >= 90 ? 'finished' : 'playing',
      drawn_numbers: updatedDrawn,
      current_number: nextNum,
    }
    notifyDemoListeners()
    // Demo botları kısa bir gerçekçi gecikmeyle kartlarını işaretlesin
    setTimeout(() => advanceDemoBots(nextNum), 1600)
    return { number: nextNum, room: { ...demoState.room } }
  }

  const { data, error } = await supabase
    .from('rooms')
    .update({
      status: updatedDrawn.length >= 90 ? 'finished' : 'playing',
      drawn_numbers: updatedDrawn,
      current_number: nextNum,
    })
    .eq('id', room.id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return { number: nextNum, room: data }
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

  const { data, error } = await supabase
    .from('rooms')
    .update({
      auto_draw: Boolean(autoDraw),
      auto_draw_interval: interval,
    })
    .eq('id', room.id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function toggleHostPlaying(room, player, isPlaying) {
  if (!player) return
  if (room?.isDemo) {
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, is_playing: isPlaying } : p
    )
    notifyDemoListeners()
    return
  }

  const { error } = await supabase
    .from('players')
    .update({ is_playing: isPlaying })
    .eq('id', player.id)
  if (error) throw new Error(error.message)
}

export async function updatePlayerCard(
  room,
  player,
  { cardColor, cardMatrix = null, regenerate = false }
) {
  if (!player) return
  const updates = {}
  if (cardColor) updates.card_color = cardColor
  if ((room?.drawn_numbers?.length || 0) === 0) {
    if (cardMatrix) {
      updates.card_matrix = cardMatrix
      updates.marked_numbers = []
    } else if (regenerate) {
      updates.card_matrix = generateTombalaCard()
      updates.marked_numbers = []
    }
  }

  if (room?.isDemo) {
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, ...updates } : p
    )
    notifyDemoListeners()
    return
  }

  const { error } = await supabase.from('players').update(updates).eq('id', player.id)
  if (error) throw new Error(error.message)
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

  const { error } = await supabase
    .from('players')
    .update({ marked_numbers: nextMarked })
    .eq('id', player.id)

  if (error) {
    return { ok: false, reason: `İşaret kaydedilemedi: ${error.message}` }
  }

  return { ok: true, markedNumbers: nextMarked }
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

  if (room.isDemo) {
    demoState.room = { ...demoState.room, ...roomUpdates }
    demoState.players = demoState.players.map((p) =>
      p.id === player.id ? { ...p, ...playerUpdates } : p
    )
    notifyDemoListeners()
    return { ok: true, event: eventPayload }
  }

  // Yarış durumuna karşı odada ilgili ödül hâlâ boşsa güncelle
  const colToCheck =
    claimType === 'first_cinko'
      ? 'first_cinko_winner'
      : claimType === 'second_cinko'
      ? 'second_cinko_winner'
      : 'tombala_winner'

  const { data: updatedRoom, error: roomErr } = await supabase
    .from('rooms')
    .update(roomUpdates)
    .eq('id', room.id)
    .is(colToCheck, null)
    .select()
    .maybeSingle()

  if (roomErr) {
    return { ok: false, reason: `İlan kaydedilemedi: ${roomErr.message}` }
  }
  if (!updatedRoom) {
    return { ok: false, reason: 'Başka bir oyuncu az önce bu ödülü kazandı!' }
  }

  await supabase.from('players').update(playerUpdates).eq('id', player.id)

  return { ok: true, event: eventPayload }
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

  await supabase
    .from('rooms')
    .update({
      status: 'waiting',
      drawn_numbers: [],
      current_number: null,
      auto_draw: false,
      first_cinko_winner: null,
      second_cinko_winner: null,
      tombala_winner: null,
      last_event: null,
    })
    .eq('id', room.id)

  await Promise.all(
    (players || []).map((p) =>
      supabase
        .from('players')
        .update({
          card_matrix: generateTombalaCard(),
          marked_numbers: [],
          has_first_cinko: false,
          has_second_cinko: false,
          has_tombala: false,
        })
        .eq('id', p.id)
    )
  )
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

  if (supabase) {
    await supabase.from('players').delete().eq('id', player.id)
  }
}

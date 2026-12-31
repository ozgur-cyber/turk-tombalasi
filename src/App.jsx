import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TombalaScene } from './components/scene/TombalaScene'
import { LobbyScreen } from './components/ui/LobbyScreen'
import { GameHUD } from './components/ui/GameHUD'
import { BoardModal } from './components/ui/BoardModal'
import { PlayersDrawer } from './components/ui/PlayersDrawer'
import { CelebrationOverlay } from './components/ui/CelebrationOverlay'
import { CardPickerModal } from './components/ui/CardPickerModal'
import { ScoreboardModal } from './components/ui/ScoreboardModal'
import {
  evaluateCardProgress,
  generateTombalaCard,
  getCardNumbers,
  validateMarkAttempt,
} from './lib/tombalaLogic'
import { soundEngine } from './lib/soundEngine'
import {
  claimMilestone,
  createDemoRoom,
  createRoom,
  drawNumberForRoom,
  joinRoom,
  leaveCurrentRoom,
  markNumberOnCard,
  resetRoomForNewGame,
  setRoomAutoDraw,
  subscribeToRoom,
  toggleHostPlaying,
  tryRestoreSession,
  updatePlayerCard,
} from './lib/gameService'

const AUTO_INTERVAL_OPTIONS = [3, 5, 8]
const EXTRA_CARDS_KEY_PREFIX = 'turk_tombalasi_extra_cards_v1_'
const SCOREBOARD_KEY_PREFIX = 'turk_tombalasi_scoreboard_v1_'
const EXTRA_CARD_COLORS = ['blue', 'green', 'yellow', 'red']

function readInitialRoomCodeFromUrl() {
  if (typeof window === 'undefined') return ''
  const params = new URLSearchParams(window.location.search)
  const code = params.get('oda') || params.get('room') || ''
  return code.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 4)
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function saveJson(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage errors
  }
}

function normalizeExtraCards(cards = []) {
  return cards.slice(0, 2).map((c, idx) => ({
    id: c.id || `extra-${idx + 2}-${Date.now()}`,
    color: c.color || EXTRA_CARD_COLORS[idx % EXTRA_CARD_COLORS.length],
    matrix: c.matrix || generateTombalaCard(),
    markedNumbers: Array.isArray(c.markedNumbers) ? c.markedNumbers : [],
  }))
}

export default function App() {
  const [room, setRoom] = useState(null)
  const [players, setPlayers] = useState([])
  const [playerId, setPlayerId] = useState(null)

  // Çoklu kart desteği (Kart 1: Firestore ile senkron, Kart 2 ve 3: ekstra kartlar)
  const [extraCards, setExtraCards] = useState([])
  const [activeCardIndex, setActiveCardIndex] = useState(0)

  // Çok turlu Aile Skor Tablosu (1. Çinko +1, 2. Çinko +2, TOMBALA +5)
  const [scoreboard, setScoreboard] = useState({ awards: [] })
  const [scoreboardOpen, setScoreboardOpen] = useState(false)

  const [loading, setLoading] = useState(false)
  const [lobbyError, setLobbyError] = useState('')
  const [drawingBusy, setDrawingBusy] = useState(false)

  const [sfxEnabled, setSfxEnabled] = useState(true)
  const [speechEnabled, setSpeechEnabled] = useState(true)
  const [autoMarkEnabled, setAutoMarkEnabled] = useState(true)
  const [boardOpen, setBoardOpen] = useState(false)
  const [playersOpen, setPlayersOpen] = useState(false)
  const [cardPickerOpen, setCardPickerOpen] = useState(false)
  const [copiedType, setCopiedType] = useState(null)
  const [toast, setToast] = useState(null)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)

  // 3D animasyon ve kutlama tetikleyicileri
  const [drawTrigger, setDrawTrigger] = useState(0)
  const [celebrationKey, setCelebrationKey] = useState(0)
  const [activeCelebration, setActiveCelebration] = useState(null)
  const [invalidTapSignal, setInvalidTapSignal] = useState(null)

  const initialUrlCode = useMemo(() => readInitialRoomCodeFromUrl(), [])
  const lastSeenDrawCountRef = useRef(0)
  const lastSeenEventIdRef = useRef(null)
  const prevPrimarySigRef = useRef(null)
  const toastTimerRef = useRef(null)
  const drawingBusyRef = useRef(false)
  const roomRef = useRef(room)
  const currentPlayerRef = useRef(null)
  const extraCardsRef = useRef(extraCards)

  const currentPlayer = useMemo(
    () => players.find((p) => p.id === playerId) || null,
    [players, playerId]
  )

  useEffect(() => {
    roomRef.current = room
    currentPlayerRef.current = currentPlayer
    extraCardsRef.current = extraCards
  }, [room, currentPlayer, extraCards])

  const showToast = useCallback((message, type = 'info', duration = 2600) => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), duration)
  }, [])

  // İlk kullanıcı dokunuşunda iOS Safari Web Audio & Speech kilidini aç
  useEffect(() => {
    const unlockAudio = () => soundEngine.unlock()
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    return () => window.removeEventListener('pointerdown', unlockAudio)
  }, [])

  // Odaya girince o odaya ait kayıtlı ekstra kartları ve skor tablosunu yükle
  useEffect(() => {
    if (!room?.code) return
    const savedScore = loadJson(`${SCOREBOARD_KEY_PREFIX}${room.code}`, { awards: [] })
    setScoreboard(savedScore && Array.isArray(savedScore.awards) ? savedScore : { awards: [] })
  }, [room?.code])

  // Ekstra kartlar değiştikçe odaya özel localStorage'a kaydet
  useEffect(() => {
    if (!room?.code) return
    saveJson(`${EXTRA_CARDS_KEY_PREFIX}${room.code}`, extraCards)
  }, [room?.code, extraCards])

  // Sayfa yenilendiğinde aktif oturum varsa otomatik geri bağlan
  // (Ancak URL'de farklı bir oda davet kodu ?oda=XXXX varsa eski oturumu açma)
  useEffect(() => {
    let active = true
    tryRestoreSession()
      .then((restored) => {
        if (!active || !restored) return
        if (initialUrlCode && restored.room.code !== initialUrlCode) {
          return
        }
        lastSeenDrawCountRef.current = restored.room.drawn_numbers?.length || 0
        lastSeenEventIdRef.current = restored.room.last_event?.id || null
        prevPrimarySigRef.current = JSON.stringify(restored.player.card_matrix || [])
        const savedExtras = loadJson(`${EXTRA_CARDS_KEY_PREFIX}${restored.room.code}`, [])
        setExtraCards(Array.isArray(savedExtras) ? normalizeExtraCards(savedExtras) : [])
        setActiveCardIndex(0)
        setRoom(restored.room)
        setPlayers(restored.players)
        setPlayerId(restored.player.id)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [initialUrlCode])

  // Firebase Firestore Realtime veya Demo dinleyicisi
  useEffect(() => {
    if (!room?.id) return
    const unsubscribe = subscribeToRoom(room, {
      onRoomUpdate: (nextRoom) => {
        setRoom((prev) => ({ ...(prev || {}), ...nextRoom, isDemo: prev?.isDemo }))
      },
      onPlayersUpdate: (nextPlayers) => {
        setPlayers(nextPlayers)
      },
      onError: () => {
        showToast('Canlı bağlantı kesildi, yeniden bağlanılıyor...', 'error', 3200)
      },
    })
    return unsubscribe
  }, [room?.id, room?.isDemo, showToast])

  // Yönetici yeni tur başlattığında (drawn_numbers sıfırlanıp Kart 1 yenilendiğinde)
  // Ekstra kartları da yeni tur için taze kartlarla yenile
  useEffect(() => {
    if (!room || !currentPlayer?.card_matrix) return
    const sig = JSON.stringify(currentPlayer.card_matrix)
    const count = room.drawn_numbers?.length || 0
    if (count === 0 && prevPrimarySigRef.current && prevPrimarySigRef.current !== sig) {
      setExtraCards((prev) =>
        prev.map((c) => ({
          ...c,
          matrix: generateTombalaCard(),
          markedNumbers: [],
        }))
      )
    }
    prevPrimarySigRef.current = sig
  }, [room?.drawn_numbers?.length, currentPlayer?.card_matrix])

  // Canlı Aile Skor Tablosu: 1. Çinko (+1), 2. Çinko (+2) ve TOMBALA (+5) kazananlarını kaydet
  useEffect(() => {
    if (!room?.code) return
    const candidates = [
      { type: 'first_cinko', winner: room.first_cinko_winner },
      { type: 'second_cinko', winner: room.second_cinko_winner },
      { type: 'tombala', winner: room.tombala_winner },
    ].filter((item) => item.winner?.playerId && item.winner?.claimedAt)

    if (candidates.length === 0) return

    setScoreboard((prev) => {
      const prevAwards = Array.isArray(prev?.awards) ? prev.awards : []
      const existingKeys = new Set(prevAwards.map((a) => a.key))
      const added = []

      for (const { type, winner } of candidates) {
        const key = `${type}:${winner.claimedAt}:${winner.playerId}`
        if (!existingKeys.has(key)) {
          added.push({
            key,
            type,
            playerId: winner.playerId,
            playerName: winner.playerName || 'Oyuncu',
            claimedAt: winner.claimedAt,
          })
        }
      }

      if (added.length === 0) return prev
      const next = { awards: [...prevAwards, ...added] }
      saveJson(`${SCOREBOARD_KEY_PREFIX}${room.code}`, next)
      return next
    })
  }, [room?.code, room?.first_cinko_winner, room?.second_cinko_winner, room?.tombala_winner])

  // Yeni sayı çekildiğinde 3D top fırlatma animasyonu + ses + Türkçe okuma
  useEffect(() => {
    if (!room) return
    const count = room.drawn_numbers?.length || 0
    if (count > lastSeenDrawCountRef.current && room.current_number) {
      setDrawTrigger((c) => c + 1)
      soundEngine.playBallDraw()
      const num = room.current_number
      const speechTimer = setTimeout(() => soundEngine.speakNumber(num), 460)
      lastSeenDrawCountRef.current = count
      return () => clearTimeout(speechTimer)
    }
    lastSeenDrawCountRef.current = count
  }, [room?.drawn_numbers?.length, room?.current_number])

  // Çinko veya Tombala olayı geldiğinde tüm ekranlarda 3D konfeti + kutlama bildirimi
  useEffect(() => {
    const evt = room?.last_event
    if (!evt?.id) {
      setActiveCelebration(null)
      return
    }
    if (evt.id === lastSeenEventIdRef.current) return
    lastSeenEventIdRef.current = evt.id

    setCelebrationKey((k) => k + 1)
    setActiveCelebration(evt)

    if (evt.type === 'tombala') {
      soundEngine.playTombala()
      soundEngine.speakAnnouncement(`Tombala! Tebrikler ${evt.playerName}!`)
    } else if (evt.type === 'second_cinko') {
      soundEngine.playCinko()
      soundEngine.speakAnnouncement(`İkinci Çinko! ${evt.playerName}!`)
    } else {
      soundEngine.playCinko()
      soundEngine.speakAnnouncement(`Birinci Çinko! ${evt.playerName}!`)
    }

    if (evt.type !== 'tombala') {
      const autoHide = setTimeout(() => {
        setActiveCelebration((cur) => (cur?.id === evt.id ? null : cur))
      }, 6000)
      return () => clearTimeout(autoHide)
    }
  }, [room?.last_event])

  // Yönetici otomatik çekiliş zamanlayıcısı
  useEffect(() => {
    if (!room || !currentPlayer?.is_host) return
    if (!room.auto_draw || room.status === 'finished') return
    if ((room.drawn_numbers?.length || 0) >= 90) return

    const ms = Math.max(2000, (room.auto_draw_interval || 5) * 1000)
    const timer = setInterval(() => {
      const latestRoom = roomRef.current
      if (!latestRoom || !latestRoom.auto_draw || latestRoom.status === 'finished') return
      if (drawingBusyRef.current) return
      drawingBusyRef.current = true
      drawNumberForRoom(latestRoom)
        .catch((err) => {
          showToast(err.message || 'Otomatik çekilişte hata oluştu', 'error')
        })
        .finally(() => {
          drawingBusyRef.current = false
        })
    }, ms)

    return () => clearInterval(timer)
  }, [room?.id, room?.auto_draw, room?.auto_draw_interval, room?.status, currentPlayer?.is_host, showToast])

  // Oyuncunun elindeki tüm kartlar (1, 2 veya 3 kart)
  const myCards = useMemo(() => {
    if (!currentPlayer) return []
    const primary = {
      id: 'card-1',
      color: currentPlayer.card_color || 'red',
      matrix: currentPlayer.card_matrix,
      markedNumbers: currentPlayer.marked_numbers || [],
    }
    return [primary, ...extraCards]
  }, [currentPlayer, extraCards])

  const safeActiveIdx = Math.min(activeCardIndex, Math.max(0, myCards.length - 1))
  const activeCard = myCards[safeActiveIdx] || null

  // Her bir kart için ilerleme hesapla
  const cardProgressList = useMemo(() => {
    const drawn = room?.drawn_numbers || []
    return myCards.map((c) => evaluateCardProgress(c.matrix, c.markedNumbers, drawn))
  }, [myCards, room?.drawn_numbers])

  const cardProgress = cardProgressList[safeActiveIdx] || {
    rowStatuses: [],
    completedRows: 0,
    totalMarked: 0,
    totalMissed: 0,
    validMarkedNumbers: [],
    hasFirstCinkoReady: false,
    hasSecondCinkoReady: false,
    hasTombalaReady: false,
  }

  const completedRowIndices = useMemo(
    () => cardProgress.rowStatuses.filter((r) => r.isComplete).map((r) => r.rowIndex),
    [cardProgress]
  )

  // Herhangi bir kart Çinko / Tombala yapmaya hazırsa ilan butonunu parlat
  const claimReady = useMemo(
    () => ({
      first_cinko: cardProgressList.some((p) => p.hasFirstCinkoReady),
      second_cinko: cardProgressList.some((p) => p.hasSecondCinkoReady),
      tombala: cardProgressList.some((p) => p.hasTombalaReady),
    }),
    [cardProgressList]
  )

  // Unutulan çekilmiş sayıları TÜM KARTLARDA (1, 2 ve 3) otomatik kapatma (Oto Pul)
  useEffect(() => {
    if (!autoMarkEnabled || !room || !currentPlayer?.is_playing) return
    if (room.status === 'finished') return

    const drawn = room.drawn_numbers || []
    if (drawn.length === 0) return
    const drawnSet = new Set(drawn)

    let pendingTarget = null
    let totalMissedAll = 0

    for (let idx = 0; idx < myCards.length; idx++) {
      const card = myCards[idx]
      const markedSet = new Set(card.markedNumbers || [])
      const missed = getCardNumbers(card.matrix).filter((n) => drawnSet.has(n) && !markedSet.has(n))
      totalMissedAll += missed.length
      if (!pendingTarget && missed.length > 0) {
        pendingTarget = { cardIndex: idx, number: missed[0] }
      }
    }

    if (!pendingTarget) return

    const onlyLatestMissed =
      totalMissedAll === 1 && pendingTarget.number === room.current_number
    const delayMs = onlyLatestMissed ? 3200 : 650

    const timer = setTimeout(async () => {
      const latestRoom = roomRef.current
      const latestPlayer = currentPlayerRef.current
      if (!latestRoom || !latestPlayer || !latestPlayer.is_playing) return

      const { cardIndex, number } = pendingTarget
      const cardPrefix = myCards.length > 1 ? `Kart ${cardIndex + 1}: ` : ''

      if (cardIndex === 0) {
        if ((latestPlayer.marked_numbers || []).includes(number)) return
        const res = await markNumberOnCard(latestRoom, latestPlayer, number)
        if (res.ok) {
          soundEngine.playChipDrop()
          showToast(`${cardPrefix}Unutulan ${number} otomatik kapatıldı!`, 'info', 2000)
        }
      } else {
        const extraIdx = cardIndex - 1
        const targetExtra = extraCardsRef.current[extraIdx]
        if (!targetExtra || (targetExtra.markedNumbers || []).includes(number)) return
        const check = validateMarkAttempt(targetExtra.matrix, latestRoom.drawn_numbers, number)
        if (!check.valid) return

        setExtraCards((prev) =>
          prev.map((c, i) =>
            i === extraIdx && !c.markedNumbers.includes(number)
              ? { ...c, markedNumbers: [...c.markedNumbers, number] }
              : c
          )
        )
        soundEngine.playChipDrop()
        showToast(`${cardPrefix}Unutulan ${number} otomatik kapatıldı!`, 'info', 2000)
      }
    }, delayMs)

    return () => clearTimeout(timer)
  }, [
    autoMarkEnabled,
    room?.id,
    room?.status,
    room?.current_number,
    room?.drawn_numbers?.length,
    currentPlayer?.id,
    currentPlayer?.is_playing,
    myCards,
    showToast,
  ])

  // Lobi aksiyonları
  const handleCreateRoom = async ({ playerName, cardColor, cardMatrix, cards = [] }) => {
    soundEngine.unlock()
    setLobbyError('')
    setLoading(true)
    try {
      const res = await createRoom({ playerName, cardColor, cardMatrix })
      const extras = normalizeExtraCards(cards.slice(1))
      lastSeenDrawCountRef.current = 0
      lastSeenEventIdRef.current = null
      prevPrimarySigRef.current = JSON.stringify(res.player.card_matrix || [])
      setExtraCards(extras)
      setActiveCardIndex(0)
      setRoom(res.room)
      setPlayers(res.players)
      setPlayerId(res.player.id)
      showToast(`Oda ${res.room.code} kuruldu! Linki ailenizle paylaşın.`, 'success', 3500)
    } catch (err) {
      setLobbyError(err.message || 'Oda kurulamadı.')
    } finally {
      setLoading(false)
    }
  }

  const handleJoinRoom = async ({ roomCode, playerName, cardColor, cardMatrix, cards = [] }) => {
    soundEngine.unlock()
    setLobbyError('')
    setLoading(true)
    try {
      const res = await joinRoom({ roomCode, playerName, cardColor, cardMatrix })
      const extras = normalizeExtraCards(cards.slice(1))
      lastSeenDrawCountRef.current = res.room.drawn_numbers?.length || 0
      lastSeenEventIdRef.current = res.room.last_event?.id || null
      prevPrimarySigRef.current = JSON.stringify(res.player.card_matrix || [])
      setExtraCards(extras)
      setActiveCardIndex(0)
      setRoom(res.room)
      setPlayers(res.players)
      setPlayerId(res.player.id)
      showToast(`Oda ${res.room.code} masasına hoş geldiniz!`, 'success')
    } catch (err) {
      setLobbyError(err.message || 'Odaya katılınamadı.')
    } finally {
      setLoading(false)
    }
  }

  const handleStartDemo = ({ playerName, cardColor, cardMatrix, cards = [] }) => {
    soundEngine.unlock()
    setLobbyError('')
    const res = createDemoRoom({ playerName, cardColor, cardMatrix })
    const extras = normalizeExtraCards(cards.slice(1))
    lastSeenDrawCountRef.current = 0
    lastSeenEventIdRef.current = null
    prevPrimarySigRef.current = JSON.stringify(res.player.card_matrix || [])
    setExtraCards(extras)
    setActiveCardIndex(0)
    setRoom(res.room)
    setPlayers(res.players)
    setPlayerId(res.player.id)
    showToast('Demo masası hazır! "Sayı Çek" ile ilk topu çekin.', 'success', 3200)
  }

  const handleLeaveRoom = async () => {
    setLeaveConfirmOpen(false)
    if (room?.code) {
      saveJson(`${EXTRA_CARDS_KEY_PREFIX}${room.code}`, null)
    }
    await leaveCurrentRoom(room, currentPlayer)
    setRoom(null)
    setPlayers([])
    setPlayerId(null)
    setExtraCards([])
    setActiveCardIndex(0)
    setActiveCelebration(null)
    setBoardOpen(false)
    setPlayersOpen(false)
    setCardPickerOpen(false)
    setScoreboardOpen(false)
    lastSeenDrawCountRef.current = 0
    lastSeenEventIdRef.current = null
    prevPrimarySigRef.current = null
  }

  // Davet linki & oda kodu kopyalama
  const buildInviteUrl = () => {
    const url = new URL(window.location.href)
    url.searchParams.set('oda', room?.code || '')
    return url.toString()
  }

  const handleCopyInvite = async () => {
    if (!room?.code) return
    const inviteUrl = buildInviteUrl()
    try {
      if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
        await navigator.share({
          title: '3D Türk Tombalası',
          text: `Tombala masasına katıl! Oda Kodu: ${room.code}`,
          url: inviteUrl,
        })
        return
      }
      await navigator.clipboard.writeText(inviteUrl)
      setCopiedType('link')
      showToast(`Davet linki kopyalandı! (Oda: ${room.code})`, 'success')
      setTimeout(() => setCopiedType(null), 2200)
    } catch {
      showToast(`Oda Kodu: ${room.code}`, 'info')
    }
  }

  const handleCopyCode = async () => {
    if (!room?.code) return
    try {
      await navigator.clipboard.writeText(room.code)
      setCopiedType('code')
      showToast(`Oda kodu (${room.code}) kopyalandı!`, 'success')
      setTimeout(() => setCopiedType(null), 2200)
    } catch {
      showToast(`Oda Kodu: ${room.code}`, 'info')
    }
  }

  // 3D Kart hücresine dokunma (Aktif kart: Kart 1, 2 veya 3)
  const handleCardCellTap = async (targetNumber) => {
    if (!room || !currentPlayer || !activeCard) return
    soundEngine.unlock()

    if (safeActiveIdx === 0) {
      const result = await markNumberOnCard(room, currentPlayer, targetNumber)
      if (!result.ok) {
        if (!result.alreadyMarked) {
          soundEngine.playInvalid()
          setInvalidTapSignal({ number: targetNumber, id: Date.now() })
          showToast(result.reason, 'error', 2400)
        }
        return
      }
      soundEngine.playChipDrop()
      return
    }

    // Kart 2 veya Kart 3 için doğrulama ve işaretleme
    const extraIdx = safeActiveIdx - 1
    if ((activeCard.markedNumbers || []).includes(targetNumber)) return
    const check = validateMarkAttempt(activeCard.matrix, room.drawn_numbers, targetNumber)
    if (!check.valid) {
      soundEngine.playInvalid()
      setInvalidTapSignal({ number: targetNumber, id: Date.now() })
      showToast(check.reason, 'error', 2400)
      return
    }

    setExtraCards((prev) =>
      prev.map((c, i) =>
        i === extraIdx ? { ...c, markedNumbers: [...c.markedNumbers, targetNumber] } : c
      )
    )
    soundEngine.playChipDrop()
  }

  // Yönetici sayı çekme
  const handleDrawNumber = async () => {
    if (!room || drawingBusy || drawingBusyRef.current) return
    soundEngine.unlock()
    setDrawingBusy(true)
    drawingBusyRef.current = true
    try {
      await drawNumberForRoom(room)
    } catch (err) {
      showToast(err.message || 'Sayı çekilemedi.', 'error')
    } finally {
      setTimeout(() => {
        setDrawingBusy(false)
        drawingBusyRef.current = false
      }, 380)
    }
  }

  const handleToggleAutoDraw = async () => {
    if (!room) return
    soundEngine.unlock()
    const next = !room.auto_draw
    try {
      await setRoomAutoDraw(room, next, room.auto_draw_interval || 5)
      showToast(
        next
          ? `Otomatik çekiliş başladı (${room.auto_draw_interval || 5} sn).`
          : 'Otomatik çekiliş durduruldu.',
        'info'
      )
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleCycleAutoInterval = async () => {
    if (!room) return
    const current = room.auto_draw_interval || 5
    const idx = AUTO_INTERVAL_OPTIONS.indexOf(current)
    const nextVal = AUTO_INTERVAL_OPTIONS[(idx + 1) % AUTO_INTERVAL_OPTIONS.length]
    try {
      await setRoomAutoDraw(room, room.auto_draw, nextVal)
      showToast(`Otomatik çekiliş hızı: ${nextVal} saniye`, 'info', 1600)
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleToggleHostCard = async () => {
    if (!room || !currentPlayer) return
    try {
      await toggleHostPlaying(room, currentPlayer, !currentPlayer.is_playing)
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleSelectCardIndex = (idx) => {
    soundEngine.unlock()
    setActiveCardIndex(idx)
  }

  const handleAddCard = () => {
    if (extraCards.length >= 2) return
    const usedColors = new Set(myCards.map((c) => c.color))
    const nextColor = EXTRA_CARD_COLORS.find((c) => !usedColors.has(c)) || 'blue'
    const nextCard = {
      id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      color: nextColor,
      matrix: generateTombalaCard(),
      markedNumbers: [],
    }
    const nextIdx = myCards.length
    setExtraCards((prev) => [...prev, nextCard])
    setActiveCardIndex(nextIdx)
    soundEngine.playChipDrop()
    showToast(`Kart ${nextIdx + 1} masana eklendi!`, 'success', 1600)
  }

  const handleRemoveCard = (idx) => {
    if (myCards.length <= 1) return
    if (idx === 0) {
      // Kart 1 çıkarılmak istenirse Kart 2'yi Kart 1'e taşı
      const promoted = extraCards[0]
      setExtraCards((prev) => prev.slice(1))
      setActiveCardIndex(0)
      if (promoted && room && currentPlayer) {
        updatePlayerCard(room, currentPlayer, {
          cardMatrix: promoted.matrix,
          cardColor: promoted.color,
        }).catch(() => {})
      }
    } else {
      const extraIdx = idx - 1
      setExtraCards((prev) => prev.filter((_, i) => i !== extraIdx))
      setActiveCardIndex((prev) => Math.max(0, Math.min(prev, myCards.length - 2)))
    }
  }

  const handleChangeCardColor = async (colorId) => {
    if (!room || !currentPlayer) return
    if (safeActiveIdx === 0) {
      try {
        await updatePlayerCard(room, currentPlayer, { cardColor: colorId })
      } catch (err) {
        showToast(err.message || 'Kart rengi değiştirilemedi.', 'error')
      }
    } else {
      const extraIdx = safeActiveIdx - 1
      setExtraCards((prev) => prev.map((c, i) => (i === extraIdx ? { ...c, color: colorId } : c)))
    }
  }

  const handleRegenerateCard = async () => {
    if (!room || !currentPlayer) return
    if (safeActiveIdx === 0) {
      try {
        soundEngine.playChipDrop()
        await updatePlayerCard(room, currentPlayer, { regenerate: true })
        showToast('Kart 1 yenilendi!', 'info', 1600)
      } catch (err) {
        showToast(err.message || 'Kart yenilenemedi.', 'error')
      }
    } else {
      const extraIdx = safeActiveIdx - 1
      soundEngine.playChipDrop()
      setExtraCards((prev) =>
        prev.map((c, i) =>
          i === extraIdx ? { ...c, matrix: generateTombalaCard(), markedNumbers: [] } : c
        )
      )
      showToast(`Kart ${safeActiveIdx + 1} yenilendi!`, 'info', 1600)
    }
  }

  const handlePickCustomCard = async ({ cardMatrix, cardColor }) => {
    if (!room || !currentPlayer) return
    if (safeActiveIdx === 0) {
      try {
        soundEngine.playChipDrop()
        await updatePlayerCard(room, currentPlayer, { cardMatrix, cardColor })
        showToast('Seçtiğiniz kart masaya yerleştirildi!', 'success', 1800)
      } catch (err) {
        showToast(err.message || 'Kart seçimi kaydedilemedi.', 'error')
      }
    } else {
      const extraIdx = safeActiveIdx - 1
      soundEngine.playChipDrop()
      setExtraCards((prev) =>
        prev.map((c, i) =>
          i === extraIdx
            ? { ...c, matrix: cardMatrix, color: cardColor, markedNumbers: [] }
            : c
        )
      )
      showToast(`Kart ${safeActiveIdx + 1} güncellendi!`, 'success', 1800)
    }
  }

  // Çinko / Tombala ilanı: oyuncunun elindeki 1, 2 veya 3 karttan hangisi şartı sağlıyorsa onunla doğrular
  const handleClaimMilestone = async (claimType) => {
    if (!room || !currentPlayer || myCards.length === 0) return
    soundEngine.unlock()

    let chosenIdx = safeActiveIdx
    for (let i = 0; i < cardProgressList.length; i++) {
      const p = cardProgressList[i]
      if (
        (claimType === 'first_cinko' && p.hasFirstCinkoReady) ||
        (claimType === 'second_cinko' && p.hasSecondCinkoReady) ||
        (claimType === 'tombala' && p.hasTombalaReady)
      ) {
        chosenIdx = i
        break
      }
    }

    const chosenCard = myCards[chosenIdx] || activeCard
    const virtualPlayer = {
      ...currentPlayer,
      card_matrix: chosenCard.matrix,
      marked_numbers: chosenCard.markedNumbers,
    }

    const res = await claimMilestone(claimType, room, virtualPlayer)
    if (!res.ok) {
      soundEngine.playInvalid()
      showToast(res.reason, 'error', 3000)
      return
    }

    if (chosenIdx !== safeActiveIdx) {
      setActiveCardIndex(chosenIdx)
    }
  }

  const handleResetGame = async () => {
    if (!room) return
    try {
      await resetRoomForNewGame(room, players)
      setExtraCards((prev) =>
        prev.map((c) => ({
          ...c,
          matrix: generateTombalaCard(),
          markedNumbers: [],
        }))
      )
      setActiveCelebration(null)
      lastSeenDrawCountRef.current = 0
      lastSeenEventIdRef.current = null
      showToast('Yeni tur hazır! Kart Seç ile kartlarınızı değiştirebilirsiniz.', 'success')
    } catch (err) {
      showToast(err.message || 'Yeni tur başlatılamadı.', 'error')
    }
  }

  const handleResetScores = () => {
    const empty = { awards: [] }
    setScoreboard(empty)
    if (room?.code) saveJson(`${SCOREBOARD_KEY_PREFIX}${room.code}`, empty)
    showToast('Aile skor tablosu sıfırlandı.', 'info', 1800)
  }

  const handleToggleSfx = () => {
    const next = !sfxEnabled
    setSfxEnabled(next)
    soundEngine.setSfxEnabled(next)
  }

  const handleToggleSpeech = () => {
    const next = !speechEnabled
    setSpeechEnabled(next)
    soundEngine.setSpeechEnabled(next)
    showToast(next ? 'Türkçe sesli okuma açıldı' : 'Sesli okuma kapatıldı', 'info', 1600)
  }

  const handleToggleAutoMark = () => {
    const next = !autoMarkEnabled
    setAutoMarkEnabled(next)
    showToast(
      next
        ? 'Oto Pul açıldı: Unuttuğunuz sayıları tüm kartlarınızda kapatır.'
        : 'Oto Pul kapatıldı: Sayıları kendiniz dokunarak kapatın.',
      'info',
      2200
    )
  }

  const inGame = Boolean(room && currentPlayer)
  const hostPresent = Boolean(room?.isDemo || players.some((p) => p.is_host))
  const otherCardColors = myCards.filter((_, i) => i !== safeActiveIdx).map((c) => c.color)

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* 3D Yılbaşı Tombala Sahnesi (Lobi ve Oyun boyunca canlı) */}
      <TombalaScene
        mode={inGame ? 'game' : 'lobby'}
        showCard={Boolean(inGame && currentPlayer?.is_playing && activeCard)}
        cardMatrix={activeCard?.matrix || null}
        cardColor={activeCard?.color || 'red'}
        extraCardColors={otherCardColors}
        markedNumbers={cardProgress.validMarkedNumbers}
        completedRows={completedRowIndices}
        drawnNumbers={room?.drawn_numbers || []}
        currentNumber={room?.current_number || null}
        drawTrigger={drawTrigger}
        isAutoDrawing={Boolean(room?.auto_draw)}
        celebrationKey={celebrationKey}
        onCellTap={handleCardCellTap}
        invalidTapSignal={invalidTapSignal}
      />

      {/* Lobi veya Oyun Arayüzü */}
      {!inGame ? (
        <LobbyScreen
          initialRoomCode={initialUrlCode}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartDemo={handleStartDemo}
          loading={loading}
          error={lobbyError}
        />
      ) : (
        <>
          <GameHUD
            room={room}
            player={currentPlayer}
            players={players}
            hostPresent={hostPresent}
            progress={cardProgress}
            cards={myCards}
            cardProgressList={cardProgressList}
            activeCardIndex={safeActiveIdx}
            onSelectCardIndex={handleSelectCardIndex}
            onAddCard={handleAddCard}
            onRemoveCard={handleRemoveCard}
            claimReady={claimReady}
            scoreCount={scoreboard.awards.length}
            onOpenScoreboard={() => setScoreboardOpen(true)}
            sfxEnabled={sfxEnabled}
            speechEnabled={speechEnabled}
            autoMarkEnabled={autoMarkEnabled}
            onToggleSfx={handleToggleSfx}
            onToggleSpeech={handleToggleSpeech}
            onToggleAutoMark={handleToggleAutoMark}
            onOpenBoard={() => setBoardOpen(true)}
            onOpenPlayers={() => setPlayersOpen(true)}
            onOpenCardPicker={() => setCardPickerOpen(true)}
            onCopyInvite={handleCopyInvite}
            copiedType={copiedType}
            onLeaveRoom={() => setLeaveConfirmOpen(true)}
            onDrawNumber={handleDrawNumber}
            onToggleAutoDraw={handleToggleAutoDraw}
            onCycleAutoInterval={handleCycleAutoInterval}
            onToggleHostCard={handleToggleHostCard}
            onChangeCardColor={handleChangeCardColor}
            onRegenerateCard={handleRegenerateCard}
            onClaimMilestone={handleClaimMilestone}
            onResetGame={handleResetGame}
            drawingBusy={drawingBusy}
            toast={toast}
          />

          <CelebrationOverlay
            event={activeCelebration}
            onDismiss={() => setActiveCelebration(null)}
            isHost={Boolean(currentPlayer?.is_host)}
            onNewGame={handleResetGame}
            onOpenScoreboard={() => {
              setActiveCelebration(null)
              setScoreboardOpen(true)
            }}
          />

          <ScoreboardModal
            open={scoreboardOpen}
            onClose={() => setScoreboardOpen(false)}
            scoreboard={scoreboard}
            players={players}
            currentPlayerId={currentPlayer?.id}
            onResetScores={handleResetScores}
          />

          <BoardModal
            open={boardOpen}
            onClose={() => setBoardOpen(false)}
            drawnNumbers={room?.drawn_numbers || []}
            currentNumber={room?.current_number || null}
          />

          <PlayersDrawer
            open={playersOpen}
            onClose={() => setPlayersOpen(false)}
            room={room}
            players={players}
            currentPlayerId={currentPlayer?.id}
            onCopyInvite={handleCopyInvite}
            onCopyCode={handleCopyCode}
            copiedType={copiedType}
          />

          <CardPickerModal
            open={cardPickerOpen}
            onClose={() => setCardPickerOpen(false)}
            currentMatrix={activeCard?.matrix}
            currentColor={activeCard?.color || 'red'}
            onSelectCard={handlePickCustomCard}
          />

          {/* Masadan Ayrıl Onay Penceresi */}
          {leaveConfirmOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-float-in"
              onClick={() => setLeaveConfirmOpen(false)}
            >
              <div
                className="w-full max-w-xs glass-walnut rounded-3xl p-5 text-center border border-amber-300/30"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="font-display text-lg font-bold text-amber-50">
                  Masadan ayrılmak istiyor musun?
                </h3>
                <p className="text-xs text-amber-200/75 mt-1.5 leading-relaxed">
                  {currentPlayer?.is_host && players.length > 1
                    ? 'Yönetici olarak çıkarsan masada yeni sayı çekilemez.'
                    : 'Çıkarsan lobi ekranına dönersin.'}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => setLeaveConfirmOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-amber-100 text-xs font-bold cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    id="confirm-leave-btn"
                    onClick={handleLeaveRoom}
                    className="py-2.5 px-3 rounded-xl bg-red-600/85 hover:bg-red-600 text-amber-50 text-xs font-bold cursor-pointer"
                  >
                    Masadan Çık
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TombalaScene } from './components/scene/TombalaScene'
import { LobbyScreen } from './components/ui/LobbyScreen'
import { GameHUD } from './components/ui/GameHUD'
import { BoardModal } from './components/ui/BoardModal'
import { PlayersDrawer } from './components/ui/PlayersDrawer'
import { CelebrationOverlay } from './components/ui/CelebrationOverlay'
import { CardPickerModal } from './components/ui/CardPickerModal'
import { evaluateCardProgress, getCardNumbers } from './lib/tombalaLogic'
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

function readInitialRoomCodeFromUrl() {
  if (typeof window === 'undefined') return ''
  const params = new URLSearchParams(window.location.search)
  const code = params.get('oda') || params.get('room') || ''
  return code.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 4)
}

export default function App() {
  const [room, setRoom] = useState(null)
  const [players, setPlayers] = useState([])
  const [playerId, setPlayerId] = useState(null)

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

  // 3D animasyon ve kutlama tetikleyicileri
  const [drawTrigger, setDrawTrigger] = useState(0)
  const [celebrationKey, setCelebrationKey] = useState(0)
  const [activeCelebration, setActiveCelebration] = useState(null)
  const [invalidTapSignal, setInvalidTapSignal] = useState(null)

  const initialUrlCode = useMemo(() => readInitialRoomCodeFromUrl(), [])
  const lastSeenDrawCountRef = useRef(0)
  const lastSeenEventIdRef = useRef(null)
  const toastTimerRef = useRef(null)
  const roomRef = useRef(room)
  const currentPlayerRef = useRef(null)

  const currentPlayer = useMemo(
    () => players.find((p) => p.id === playerId) || null,
    [players, playerId]
  )

  useEffect(() => {
    roomRef.current = room
    currentPlayerRef.current = currentPlayer
  }, [room, currentPlayer])

  const showToast = useCallback((message, type = 'info', duration = 2600) => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), duration)
  }, [])

  // İlk kullanıcı dokunuşunda iOS Safari Web Audio kilidini aç
  useEffect(() => {
    const unlockAudio = () => soundEngine.unlock()
    window.addEventListener('pointerdown', unlockAudio, { once: true })
    return () => window.removeEventListener('pointerdown', unlockAudio)
  }, [])

  const drawingBusyRef = useRef(false)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)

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

  // Yeni sayı çekildiğinde 3D taş fırlatma animasyonu + ses + Türkçe okuma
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
  // Yeni tur başladığında (last_event === null) tüm oyuncularda eski kutlamayı kapat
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

  // Unutulan çekilmiş sayıları otomatik olarak 3D karta yerleştirme (Oto Pul)
  useEffect(() => {
    if (!autoMarkEnabled || !room || !currentPlayer?.is_playing) return
    if (room.status === 'finished') return

    const drawn = room.drawn_numbers || []
    if (drawn.length === 0) return

    const drawnSet = new Set(drawn)
    const markedSet = new Set(currentPlayer.marked_numbers || [])
    const missedNumbers = getCardNumbers(currentPlayer.card_matrix).filter(
      (n) => drawnSet.has(n) && !markedSet.has(n)
    )

    if (missedNumbers.length === 0) return

    // Eğer sadece az önce çekilen son sayı unutulduysa oyuncuya dokunması için ~3.2 sn süre tanı;
    // daha eski unutulmuş bir sayı varsa hemen (650ms) kapat.
    const onlyLatestMissed =
      missedNumbers.length === 1 && missedNumbers[0] === room.current_number
    const delayMs = onlyLatestMissed ? 3200 : 650

    const targetNum = missedNumbers[0]
    const timer = setTimeout(async () => {
      const latestRoom = roomRef.current
      const latestPlayer = currentPlayerRef.current
      if (!latestRoom || !latestPlayer || !latestPlayer.is_playing) return
      if ((latestPlayer.marked_numbers || []).includes(targetNum)) return

      const res = await markNumberOnCard(latestRoom, latestPlayer, targetNum)
      if (res.ok) {
        soundEngine.playChipDrop()
        showToast(`Unutulan ${targetNum} otomatik olarak kapatıldı!`, 'info', 2000)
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
    currentPlayer?.marked_numbers?.length,
    currentPlayer?.card_matrix,
    showToast,
  ])

  // Kart ilerlemesini ve tamamlanan satırları yalnızca çekilmiş sayılarla hesapla
  const cardProgress = useMemo(() => {
    if (!currentPlayer?.card_matrix) {
      return {
        rowStatuses: [],
        completedRows: 0,
        totalMarked: 0,
        totalMissed: 0,
        validMarkedNumbers: [],
        hasFirstCinkoReady: false,
        hasSecondCinkoReady: false,
        hasTombalaReady: false,
      }
    }
    return evaluateCardProgress(
      currentPlayer.card_matrix,
      currentPlayer.marked_numbers,
      room?.drawn_numbers || []
    )
  }, [currentPlayer, room?.drawn_numbers])

  const completedRowIndices = useMemo(
    () => cardProgress.rowStatuses.filter((r) => r.isComplete).map((r) => r.rowIndex),
    [cardProgress]
  )

  // Lobi aksiyonları
  const handleCreateRoom = async ({ playerName, cardColor, cardMatrix }) => {
    soundEngine.unlock()
    setLobbyError('')
    setLoading(true)
    try {
      const res = await createRoom({ playerName, cardColor, cardMatrix })
      lastSeenDrawCountRef.current = 0
      lastSeenEventIdRef.current = null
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

  const handleJoinRoom = async ({ roomCode, playerName, cardColor, cardMatrix }) => {
    soundEngine.unlock()
    setLobbyError('')
    setLoading(true)
    try {
      const res = await joinRoom({ roomCode, playerName, cardColor, cardMatrix })
      lastSeenDrawCountRef.current = res.room.drawn_numbers?.length || 0
      lastSeenEventIdRef.current = res.room.last_event?.id || null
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

  const handleStartDemo = ({ playerName, cardColor, cardMatrix }) => {
    soundEngine.unlock()
    setLobbyError('')
    const res = createDemoRoom({ playerName, cardColor, cardMatrix })
    lastSeenDrawCountRef.current = 0
    lastSeenEventIdRef.current = null
    setRoom(res.room)
    setPlayers(res.players)
    setPlayerId(res.player.id)
    showToast('Demo masası hazır! "Sayı Çek" ile ilk taşı çekin.', 'success', 3200)
  }

  const handleLeaveRoom = async () => {
    setLeaveConfirmOpen(false)
    await leaveCurrentRoom(room, currentPlayer)
    setRoom(null)
    setPlayers([])
    setPlayerId(null)
    setActiveCelebration(null)
    setBoardOpen(false)
    setPlayersOpen(false)
    setCardPickerOpen(false)
    lastSeenDrawCountRef.current = 0
    lastSeenEventIdRef.current = null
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

  // 3D Kart hücresine dokunma -> doğrulama + 3D pul düşürme + ahşap taş tıkırtısı
  const handleCardCellTap = async (targetNumber) => {
    if (!room || !currentPlayer) return
    soundEngine.unlock()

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

  const handleChangeCardColor = async (colorId) => {
    if (!room || !currentPlayer) return
    try {
      await updatePlayerCard(room, currentPlayer, { cardColor: colorId })
    } catch (err) {
      showToast(err.message || 'Kart rengi değiştirilemedi.', 'error')
    }
  }

  const handleRegenerateCard = async () => {
    if (!room || !currentPlayer) return
    try {
      soundEngine.playChipDrop()
      await updatePlayerCard(room, currentPlayer, { regenerate: true })
      showToast('Yeni tombala kartınız dağıtıldı!', 'info', 1600)
    } catch (err) {
      showToast(err.message || 'Kart yenilenemedi.', 'error')
    }
  }

  const handlePickCustomCard = async ({ cardMatrix, cardColor }) => {
    if (!room || !currentPlayer) return
    try {
      soundEngine.playChipDrop()
      await updatePlayerCard(room, currentPlayer, { cardMatrix, cardColor })
      showToast('Seçtiğiniz kart masaya yerleştirildi!', 'success', 1800)
    } catch (err) {
      showToast(err.message || 'Kart seçimi kaydedilemedi.', 'error')
    }
  }

  const handleClaimMilestone = async (claimType) => {
    if (!room || !currentPlayer) return
    soundEngine.unlock()
    const res = await claimMilestone(claimType, room, currentPlayer)
    if (!res.ok) {
      soundEngine.playInvalid()
      showToast(res.reason, 'error', 3000)
      return
    }
  }

  const handleResetGame = async () => {
    if (!room) return
    try {
      await resetRoomForNewGame(room, players)
      setActiveCelebration(null)
      lastSeenDrawCountRef.current = 0
      lastSeenEventIdRef.current = null
      showToast('Yeni tur hazır! Kart Seç ile kartınızı değiştirebilirsiniz.', 'success')
    } catch (err) {
      showToast(err.message || 'Yeni tur başlatılamadı.', 'error')
    }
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
        ? 'Oto Pul açıldı: Unuttuğunuz sayıları kendisi kapatır.'
        : 'Oto Pul kapatıldı: Sayıları kendiniz dokunarak kapatın.',
      'info',
      2200
    )
  }

  const inGame = Boolean(room && currentPlayer)
  const hostPresent = Boolean(room?.isDemo || players.some((p) => p.is_host))

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* 3D Yılbaşı Tombala Sahnesi (Lobi ve Oyun boyunca canlı) */}
      <TombalaScene
        mode={inGame ? 'game' : 'lobby'}
        showCard={Boolean(inGame && currentPlayer?.is_playing)}
        cardMatrix={currentPlayer?.card_matrix || null}
        cardColor={currentPlayer?.card_color || 'red'}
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
            currentMatrix={currentPlayer?.card_matrix}
            currentColor={currentPlayer?.card_color || 'red'}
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

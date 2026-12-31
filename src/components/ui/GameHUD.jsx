import {
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Users,
  Grid3X3,
  Share2,
  Check,
  LogOut,
  Play,
  Pause,
  Dices,
  Shuffle,
  LayoutGrid,
  Wand2,
  Eye,
  EyeOff,
  RotateCcw,
  Trophy,
  Sparkles,
} from 'lucide-react'
import { CARD_COLOR_LIST } from '../../lib/tombalaLogic'

export function GameHUD({
  room,
  player,
  players = [],
  hostPresent = true,
  progress,
  cards = [],
  cardProgressList = [],
  activeCardIndex = 0,
  onSelectCardIndex,
  onAddCard,
  onRemoveCard,
  claimReady = {},
  scoreCount = 0,
  onOpenScoreboard,
  sfxEnabled,
  speechEnabled,
  autoMarkEnabled,
  onToggleSfx,
  onToggleSpeech,
  onToggleAutoMark,
  onOpenBoard,
  onOpenPlayers,
  onOpenCardPicker,
  onCopyInvite,
  copiedType,
  onLeaveRoom,
  onDrawNumber,
  onToggleAutoDraw,
  onCycleAutoInterval,
  onToggleHostCard,
  onChangeCardColor,
  onRegenerateCard,
  onClaimMilestone,
  onResetGame,
  drawingBusy = false,
  toast = null,
}) {
  const isHost = Boolean(player?.is_host)
  const drawnNumbers = room?.drawn_numbers || []
  const currentNumber = room?.current_number
  const prevFive = drawnNumbers.slice(0, -1).slice(-5).reverse()
  const remaining = Math.max(0, 90 - drawnNumbers.length)
  const gameNotStarted = drawnNumbers.length === 0
  const isFinished = room?.status === 'finished' || remaining === 0

  const activeCardColor = cards[activeCardIndex]?.color || player?.card_color || 'red'
  const canClaim1 = !room?.first_cinko_winner && Boolean(claimReady.first_cinko ?? progress?.hasFirstCinkoReady)
  const canClaim2 = !room?.second_cinko_winner && Boolean(claimReady.second_cinko ?? progress?.hasSecondCinkoReady)
  const canClaimTombala = !room?.tombala_winner && Boolean(claimReady.tombala ?? progress?.hasTombalaReady)

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-top safe-bottom">
      {/* ÜST BÖLGE: Oda Kodu, Kontroller, Son Sayılar & Ödül Durumları */}
      <div className="px-3 pt-1 sm:px-5 space-y-2">
        {/* Üst Çubuk */}
        <div className="flex items-center justify-between gap-1.5">
          {/* Oda Kodu & Tek Tıkla Davet Paylaş */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              id="copy-invite-btn"
              onClick={onCopyInvite}
              title="Davet linkini kopyala"
              className="glass-pill flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 rounded-2xl hover:bg-amber-950/70 transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80">
                {room?.isDemo ? 'DEMO' : 'ODA'}
              </span>
              <span className="text-sm font-extrabold tracking-[0.16em] text-amber-50">
                {room?.code}
              </span>
              <span className="w-6 h-6 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-200">
                {copiedType === 'link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
              </span>
            </button>
          </div>

          {/* Sağ Araç Çubuğu: Oto Pul, Ses, Sesli Okuma, Skor, Oyuncular, 1-90 Tablo, Çıkış */}
          <div className="pointer-events-auto flex items-center gap-1">
            {player?.is_playing && (
              <button
                type="button"
                id="toggle-automark-btn"
                onClick={onToggleAutoMark}
                title={
                  autoMarkEnabled
                    ? 'Otomatik Pul Açık: Unuttuğunuz sayıları 3 sn sonra kendisi kapatır'
                    : 'Otomatik Pul Kapalı: Sadece kendiniz dokunarak kapatırsınız'
                }
                className={`glass-pill flex items-center gap-1 px-2 py-2 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                  autoMarkEnabled
                    ? 'text-emerald-300 border-emerald-400/40 bg-emerald-950/50'
                    : 'text-amber-100/40'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Oto Pul</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSfx}
              aria-label={sfxEnabled ? 'Ses efektlerini kapat' : 'Ses efektlerini aç'}
              title={sfxEnabled ? 'Ses efektleri açık' : 'Ses efektleri kapalı'}
              className={`glass-pill p-2 rounded-xl transition-colors cursor-pointer ${
                sfxEnabled ? 'text-amber-200' : 'text-amber-100/35'
              }`}
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              id="toggle-speech-btn"
              onClick={onToggleSpeech}
              aria-label={speechEnabled ? 'Sesli okumayı kapat' : 'Sesli okumayı aç'}
              title={speechEnabled ? 'Türkçe Sesli Okuma: Açık' : 'Türkçe Sesli Okuma: Kapalı'}
              className={`glass-pill flex items-center gap-1 p-2 sm:px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                speechEnabled
                  ? 'text-amber-200 border-amber-400/35'
                  : 'text-amber-100/35'
              }`}
            >
              {speechEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span className="hidden md:inline">Sesli Okuma</span>
            </button>

            <button
              type="button"
              id="open-scoreboard-btn"
              onClick={onOpenScoreboard}
              title="Aile Skor Tablosu"
              aria-label="Aile skor tablosu"
              className={`glass-pill relative flex items-center gap-1 p-2 sm:px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                scoreCount > 0
                  ? 'text-amber-300 border-amber-400/45 bg-amber-950/55'
                  : 'text-amber-100 hover:bg-amber-950/70'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Skor</span>
              {scoreCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-400 absolute -top-0.5 -right-0.5" />
              )}
            </button>

            <button
              type="button"
              id="open-players-btn"
              onClick={onOpenPlayers}
              className="glass-pill flex items-center gap-1 px-2 py-2 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-950/70 cursor-pointer"
            >
              <Users className="w-4 h-4 text-amber-300" />
              <span>{players.length}</span>
            </button>

            <button
              type="button"
              id="open-board-btn"
              onClick={onOpenBoard}
              title="1-90 Çekiliş Tablosu"
              className="glass-pill flex items-center gap-1 p-2 sm:px-2.5 rounded-xl text-xs font-bold text-amber-100 hover:bg-amber-950/70 cursor-pointer"
            >
              <Grid3X3 className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">1–90</span>
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              title="Masadan Ayrıl"
              aria-label="Masadan ayrıl"
              className="glass-pill p-2 rounded-xl text-amber-200/70 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Çekilen Son Sayı + Önceki Son 5 Sayı + Canlı Çinko/Tombala Durumları */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Son Sayı & Son 5 Şeridi */}
          <div className="pointer-events-auto glass-pill rounded-2xl px-3 py-1.5 flex items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider font-bold text-amber-200/65">
                Son Top
              </span>
              <div
                id="current-number-badge"
                className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-sm shadow-lg border-2 ${
                  currentNumber
                    ? 'text-[#1b100b] border-amber-200/80'
                    : 'bg-black/40 text-amber-200/35 border-amber-200/15'
                }`}
                style={
                  currentNumber
                    ? {
                        background:
                          'radial-gradient(circle at 32% 28%, #ffffff 0%, #f9f3e5 56%, #d9c9a8 100%)',
                        boxShadow: `0 0 0 3px ${
                          currentNumber <= 18
                            ? '#c82828'
                            : currentNumber <= 36
                            ? '#1c5fb8'
                            : currentNumber <= 54
                            ? '#1b7a4a'
                            : currentNumber <= 72
                            ? '#d4860a'
                            : '#7c248f'
                        }, 0 4px 12px rgba(0,0,0,0.45)`,
                      }
                    : undefined
                }
              >
                {currentNumber ?? '—'}
              </div>
            </div>

            {prevFive.length > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-amber-200/15">
                <span className="text-[10px] text-amber-200/50 mr-0.5 hidden xs:inline">Önceki</span>
                {prevFive.map((num, idx) => (
                  <span
                    key={`${num}-${idx}`}
                    className="w-6 h-6 rounded-full bg-amber-950/80 border border-amber-300/25 text-amber-100/90 text-[11px] font-bold flex items-center justify-center"
                  >
                    {num}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Canlı Ödül Durumu Rozetleri */}
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            {room?.first_cinko_winner && (
              <span className="glass-pill px-2.5 py-1 rounded-full text-amber-200 border-amber-400/35">
                1. Çinko: <strong className="text-amber-50">{room.first_cinko_winner.playerName}</strong>
              </span>
            )}
            {room?.second_cinko_winner && (
              <span className="glass-pill px-2.5 py-1 rounded-full text-orange-200 border-orange-400/35">
                2. Çinko: <strong className="text-amber-50">{room.second_cinko_winner.playerName}</strong>
              </span>
            )}
            {room?.tombala_winner && (
              <span className="px-2.5 py-1 rounded-full bg-red-600/85 border border-amber-300/50 text-amber-50 font-bold inline-flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-300" />
                {room.tombala_winner.playerName}
              </span>
            )}
          </div>
        </div>

        {!hostPresent && !isFinished && (
          <div className="flex justify-center">
            <span className="px-3 py-1 rounded-full bg-red-950/85 border border-red-400/40 text-red-200 text-xs font-semibold">
              Yönetici masadan ayrıldı. Yeni oyun için yeni oda kurabilirsiniz.
            </span>
          </div>
        )}
      </div>

      {/* BİLDİRİM TOAST (Kart araç çubuğuyla çakışmaması için üst güvenli bölgede) */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className="fixed inset-x-0 top-28 sm:top-24 z-30 flex justify-center px-4 pointer-events-none"
        >
          <div
            className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold shadow-xl border backdrop-blur-md animate-float-in text-center max-w-md ${
              toast.type === 'error'
                ? 'bg-red-950/92 border-red-400/50 text-red-100'
                : toast.type === 'success'
                ? 'bg-emerald-950/92 border-emerald-400/50 text-emerald-100'
                : 'bg-[#26140c]/92 border-amber-300/35 text-amber-100'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* ALT BÖLGE: Çoklu Kart Geçişi + Oyuncu Kart İşlemleri + Yönetici Çekiliş Paneli */}
      <div className="px-3 pb-1 sm:px-5 space-y-1.5 max-w-2xl w-full mx-auto">
        {/* Oyun başlamadan kart seçme, renk değiştirme & karıştırma şeridi */}
        {player?.is_playing && gameNotStarted && (
          <div className="pointer-events-auto flex items-center justify-center gap-2">
            <div className="glass-pill rounded-2xl px-2.5 py-1.5 flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                {CARD_COLOR_LIST.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`${c.label} kart`}
                    onClick={() => onChangeCardColor(c.id)}
                    className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                      activeCardColor === c.id
                        ? 'border-amber-200 scale-120'
                        : 'border-white/40 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>
              <span className="w-px h-4 bg-amber-200/20" />
              <button
                type="button"
                id="game-open-card-picker-btn"
                onClick={onOpenCardPicker}
                className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Kart Seç
              </button>
              <button
                type="button"
                onClick={onRegenerateCard}
                title="Rastgele yeni kart"
                className="flex items-center gap-1 text-[11px] font-semibold text-amber-200/80 hover:text-amber-50 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Çoklu Kart (1 / 2 / 3 Kart) Geçiş Şeridi */}
        {player?.is_playing && (cards.length > 1 || gameNotStarted) && (
          <div className="pointer-events-auto flex items-center justify-center gap-1.5 flex-wrap">
            {cards.map((card, idx) => {
              const pInfo = cardProgressList[idx] || {}
              const swatch = CARD_COLOR_LIST.find((c) => c.id === card.color)?.swatch || '#c0392b'
              const isSelected = idx === activeCardIndex
              const hasMissed = (pInfo.totalMissed || 0) > 0
              const hasReadyClaim =
                (!room?.tombala_winner && pInfo.hasTombalaReady) ||
                (!room?.second_cinko_winner && pInfo.hasSecondCinkoReady) ||
                (!room?.first_cinko_winner && pInfo.hasFirstCinkoReady)

              return (
                <button
                  key={card.id || idx}
                  type="button"
                  onClick={() => onSelectCardIndex && onSelectCardIndex(idx)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400/22 border-amber-300 text-amber-50 shadow-md'
                      : hasReadyClaim
                      ? 'bg-red-600/35 border-amber-300/80 text-amber-100 animate-pulse'
                      : 'glass-pill text-amber-100/75 hover:text-amber-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/60 shrink-0"
                    style={{ backgroundColor: swatch }}
                  />
                  <span>Kart {idx + 1}</span>
                  <span className="text-[10px] text-amber-300/90">
                    {pInfo.totalMarked || 0}/15
                  </span>
                  {hasMissed && !isSelected && (
                    <span className="px-1 py-0.2 rounded-full bg-amber-400 text-[#231006] text-[9px] font-extrabold">
                      +{pInfo.totalMissed}
                    </span>
                  )}
                </button>
              )
            })}

            {gameNotStarted && cards.length < 3 && onAddCard && (
              <button
                type="button"
                id="add-extra-card-btn"
                onClick={onAddCard}
                className="px-2.5 py-1 rounded-xl bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer"
              >
                + Kart Ekle
              </button>
            )}
            {gameNotStarted && cards.length > 1 && onRemoveCard && (
              <button
                type="button"
                onClick={() => onRemoveCard(activeCardIndex)}
                title="Bu kartı çıkar"
                className="px-2 py-1 rounded-xl bg-black/35 hover:bg-red-950/60 border border-amber-200/15 text-amber-200/70 hover:text-red-200 text-[11px] font-bold cursor-pointer"
              >
                −
              </button>
            )}
          </div>
        )}

        {/* Oyuncu Çinko / Tombala İlan Butonları */}
        {player?.is_playing && !isFinished && (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-amber-100/80">
              <span className="glass-pill px-2.5 py-0.5 rounded-full">
                {cards.length > 1 ? `Kart ${activeCardIndex + 1} · ` : ''}Pul:{' '}
                <strong className="text-amber-300">{progress?.totalMarked || 0}</strong>/15
              </span>
              {progress?.totalMissed > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/45 text-amber-200 font-semibold">
                  {autoMarkEnabled
                    ? `Kartınızda ${progress.totalMissed} sayı var (unutursanız otomatik kapanır)`
                    : `Kartınızda ${progress.totalMissed} çekilmiş sayı bekliyor!`}
                </span>
              ) : gameNotStarted ? (
                <span className="glass-pill px-2.5 py-0.5 rounded-full text-amber-200/80">
                  {autoMarkEnabled
                    ? 'Oto Pul açık · Unutulan sayıları kendisi koyar'
                    : 'Çekilen sayılara karttan dokunup pul dizin'}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-2 w-full">
              <button
                type="button"
                id="claim-first-cinko-btn"
                disabled={Boolean(room?.first_cinko_winner)}
                onClick={() => onClaimMilestone('first_cinko')}
                className={`py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-bold border transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  canClaim1
                    ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-[#221006] border-amber-200 shadow-lg shadow-amber-500/30 animate-pulse'
                    : 'glass-walnut text-amber-100/85 hover:border-amber-300/40'
                }`}
              >
                {room?.first_cinko_winner ? '1. Çinko ✓' : '1. Çinko'}
              </button>

              <button
                type="button"
                id="claim-second-cinko-btn"
                disabled={Boolean(room?.second_cinko_winner)}
                onClick={() => onClaimMilestone('second_cinko')}
                className={`py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-bold border transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  canClaim2
                    ? 'bg-gradient-to-b from-orange-400 to-orange-600 text-[#221006] border-amber-200 shadow-lg shadow-orange-500/30 animate-pulse'
                    : 'glass-walnut text-amber-100/85 hover:border-amber-300/40'
                }`}
              >
                {room?.second_cinko_winner ? '2. Çinko ✓' : '2. Çinko'}
              </button>

              <button
                type="button"
                id="claim-tombala-btn"
                disabled={Boolean(room?.tombala_winner)}
                onClick={() => onClaimMilestone('tombala')}
                className={`py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-extrabold border transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1 ${
                  canClaimTombala
                    ? 'bg-gradient-to-b from-red-500 to-red-700 text-amber-50 border-amber-300 shadow-lg shadow-red-600/45 animate-pulse'
                    : 'glass-walnut text-amber-200 hover:border-amber-300/40'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {room?.tombala_winner ? 'TOMBALA ✓' : 'TOMBALA!'}
              </button>
            </div>
          </div>
        )}

        {/* YÖNETİCİ (HOST) KONTROL DOCK'U */}
        {isHost && (
          <div className="pointer-events-auto glass-walnut rounded-2xl p-2 flex items-center gap-2">
            {isFinished ? (
              <button
                type="button"
                id="host-new-game-btn"
                onClick={onResetGame}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 text-[#221006] font-extrabold text-sm shadow-md active:scale-[0.98] transition-transform cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Yeni Tur Başlat (Tüm Kartları Yenile)
              </button>
            ) : (
              <>
                <button
                  type="button"
                  id="host-draw-btn"
                  disabled={drawingBusy || remaining === 0}
                  onClick={onDrawNumber}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-b from-[#d84737] to-[#a7241d] hover:from-[#e55343] hover:to-[#b82c24] disabled:opacity-50 text-amber-50 font-extrabold text-sm sm:text-base shadow-lg border border-amber-200/25 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Dices className="w-4 h-4 sm:w-5 sm:h-5" />
                  Sayı Çek
                  <span className="text-xs font-semibold opacity-80">({remaining})</span>
                </button>

                {/* Otomatik Çekiliş Aç/Kapat + Süre */}
                <div className="flex items-center rounded-xl bg-black/40 border border-amber-200/20 overflow-hidden">
                  <button
                    type="button"
                    id="host-autodraw-btn"
                    onClick={onToggleAutoDraw}
                    title="Otomatik sayı çekilişini başlat / durdur"
                    className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold transition-colors cursor-pointer ${
                      room?.auto_draw
                        ? 'bg-emerald-600/80 text-white'
                        : 'text-amber-100/85 hover:bg-white/10'
                    }`}
                  >
                    {room?.auto_draw ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span className="hidden xs:inline">Oto</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCycleAutoInterval}
                    title="Otomatik çekiliş süresini değiştir"
                    className="py-3 px-2.5 text-xs font-bold text-amber-300 border-l border-amber-200/15 hover:bg-white/10 cursor-pointer"
                  >
                    {room?.auto_draw_interval || 5}sn
                  </button>
                </div>

                {/* Yöneticinin Kendi Kartını Aç / Gizle */}
                <button
                  type="button"
                  onClick={onToggleHostCard}
                  title={player?.is_playing ? 'Kartımı gizle (sadece yönetici)' : 'Kartımla oyuna katıl'}
                  className={`flex items-center gap-1 py-3 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    player?.is_playing
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'bg-black/40 border-amber-200/15 text-amber-100/65 hover:text-amber-100'
                  }`}
                >
                  {player?.is_playing ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  <span className="hidden sm:inline">Kartım</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Crown, Users, Sparkles, Play, AlertCircle, LayoutGrid } from 'lucide-react'
import { CARD_COLOR_LIST, generateTombalaCard } from '../../lib/tombalaLogic'
import { isFirebaseConfigured } from '../../lib/firebase'
import { MiniTombalaCard } from './MiniTombalaCard'
import { CardPickerModal } from './CardPickerModal'

export function LobbyScreen({
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onStartDemo,
  loading = false,
  error = '',
}) {
  const [tab, setTab] = useState(initialRoomCode ? 'join' : 'create')
  const [playerName, setPlayerName] = useState('')
  const [roomCode, setRoomCode] = useState(initialRoomCode)
  const [cardColor, setCardColor] = useState('red')
  const [cardMatrix, setCardMatrix] = useState(() => generateTombalaCard())
  const [pickerOpen, setPickerOpen] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (loading) return
    if (tab === 'create') {
      onCreateRoom({ playerName, cardColor, cardMatrix })
    } else {
      onJoinRoom({ roomCode, playerName, cardColor, cardMatrix })
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-3 sm:p-4 safe-top safe-bottom overflow-y-auto">
      <div className="w-full max-w-md glass-walnut rounded-3xl p-4 sm:p-5 animate-float-in my-auto">
        {/* Başlık */}
        <div className="text-center mb-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-200 text-[11px] font-semibold tracking-wide mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            YILBAŞI AİLE MASASI · 3D
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-amber-50">
            Türk Tombalası
          </h1>
          <p className="text-xs text-amber-100/70 mt-0.5">
            Herkes kendi telefonundan bağlansın, şanslı kartını seçip 3D masada oynasın.
          </p>
        </div>

        {/* Mod Sekmeleri */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/35 border border-amber-200/10 mb-4">
          <button
            type="button"
            id="tab-create-room"
            onClick={() => setTab('create')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              tab === 'create'
                ? 'bg-gradient-to-b from-amber-500 to-amber-600 text-[#1d0f06] shadow-md'
                : 'text-amber-100/75 hover:text-amber-50'
            }`}
          >
            <Crown className="w-4 h-4" />
            Yeni Oda Kur
          </button>
          <button
            type="button"
            id="tab-join-room"
            onClick={() => setTab('join')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              tab === 'join'
                ? 'bg-gradient-to-b from-amber-500 to-amber-600 text-[#1d0f06] shadow-md'
                : 'text-amber-100/75 hover:text-amber-50'
            }`}
          >
            <Users className="w-4 h-4" />
            Odaya Katıl
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="player-name-input" className="block text-xs font-semibold text-amber-200/80 mb-1.5">
              Oyuncu Adınız
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={24}
              required
              placeholder="Örn: Anne, Baba, Deniz..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-amber-200/20 text-amber-50 placeholder-amber-100/35 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 text-base"
            />
          </div>

          {tab === 'join' && (
            <div>
              <label htmlFor="room-code-input" className="block text-xs font-semibold text-amber-200/80 mb-1.5">
                4 Haneli Oda Kodu
              </label>
              <input
                id="room-code-input"
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                placeholder="Örn: 4827"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 4))}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-amber-200/20 text-amber-50 placeholder-amber-100/35 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 text-center text-2xl font-extrabold tracking-[0.4em]"
              />
            </div>
          )}

          {/* Kart Seçimi ve Önizlemesi */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-amber-200/80">
                Seçtiğiniz Tombala Kartı
              </span>
              <button
                type="button"
                id="lobby-open-card-picker-btn"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Kartları Gör ve Seç
              </button>
            </div>

            <MiniTombalaCard
              cardMatrix={cardMatrix}
              cardColor={cardColor}
              cardNumber={1}
              compact
              onClick={() => setPickerOpen(true)}
            />

            {/* Hızlı Renk Seçimi */}
            <div className="grid grid-cols-4 gap-1.5 mt-2">
              {CARD_COLOR_LIST.map((c) => {
                const selected = cardColor === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCardColor(c.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? 'bg-amber-400/15 border-amber-400'
                        : 'bg-black/25 border-amber-100/10 hover:border-amber-200/30'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-amber-50/70"
                      style={{ backgroundColor: c.swatch }}
                    />
                    <span className="text-[11px] font-semibold text-amber-100/90">{c.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-950/70 border border-red-400/35 text-red-200 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            id="lobby-submit-btn"
            disabled={loading || !playerName.trim() || (tab === 'join' && roomCode.length !== 4)}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-[#d84737] to-[#a9261f] hover:from-[#e45242] hover:to-[#ba2e26] disabled:opacity-45 disabled:cursor-not-allowed text-amber-50 font-bold text-base shadow-lg shadow-red-950/50 border border-amber-200/20 transition-all active:scale-[0.98] cursor-pointer"
          >
            {loading
              ? 'Bağlanıyor...'
              : tab === 'create'
              ? 'Yeni Oda Kur (Yönetici)'
              : 'Odaya Katıl'}
          </button>
        </form>

        {/* Demo / Pratik Masası */}
        <div className="mt-3.5 pt-3.5 border-t border-amber-200/10">
          {!isFirebaseConfigured && (
            <p className="text-[11px] text-amber-200/65 text-center mb-2 leading-relaxed">
              Çok oyunculu için Firebase ayarlarınızı ekleyin. Hemen 3D denemek için:
            </p>
          )}
          <button
            type="button"
            id="start-demo-btn"
            onClick={() =>
              onStartDemo({
                playerName: playerName.trim() || 'Ev Sahibi',
                cardColor,
                cardMatrix,
              })
            }
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {isFirebaseConfigured ? 'Tek Cihaz Demo Masası' : 'Demo Masasında Hemen Oyna (3D)'}
          </button>
        </div>
      </div>

      {/* Lobide Kart Seçici Modalı */}
      <CardPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        currentMatrix={cardMatrix}
        currentColor={cardColor}
        onSelectCard={({ cardMatrix: pickedMatrix, cardColor: pickedColor }) => {
          setCardMatrix(pickedMatrix)
          setCardColor(pickedColor)
        }}
      />
    </div>
  )
}

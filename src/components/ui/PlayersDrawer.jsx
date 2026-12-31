import { X, Crown, Copy, Share2, Trophy, Check } from 'lucide-react'
import { CARD_COLORS } from '../../lib/tombalaLogic'

export function PlayersDrawer({
  open,
  onClose,
  room,
  players = [],
  currentPlayerId,
  onCopyInvite,
  onCopyCode,
  copiedType,
}) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-walnut rounded-t-3xl sm:rounded-3xl p-5 max-h-[85dvh] flex flex-col animate-float-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-50">
              Masadaki Oyuncular ({players.length})
            </h2>
            <p className="text-xs text-amber-200/70">
              Oda Kodu: <span className="font-bold text-amber-300 tracking-widest">{room?.code}</span>
              {room?.isDemo && ' · Demo Modu'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oyuncular panelini kapat"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hızlı Davet Paylaşımı */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={onCopyCode}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-black/35 hover:bg-black/50 border border-amber-200/20 text-xs font-semibold text-amber-100 cursor-pointer"
          >
            {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-300" />}
            {copiedType === 'code' ? 'Kod Kopyalandı' : `Kodu Kopyala (${room?.code})`}
          </button>
          <button
            type="button"
            onClick={onCopyInvite}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-xs font-semibold text-amber-200 cursor-pointer"
          >
            {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-amber-300" />}
            {copiedType === 'link' ? 'Link Kopyalandı!' : 'Davet Linki Paylaş'}
          </button>
        </div>

        {/* Oyuncu Listesi */}
        <div className="space-y-2 overflow-y-auto pr-1">
          {players.map((p) => {
            const colorInfo = CARD_COLORS[p.card_color] || CARD_COLORS.red
            const isMe = p.id === currentPlayerId
            const markedCount = (p.marked_numbers || []).length
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-2xl border ${
                  isMe
                    ? 'bg-amber-500/12 border-amber-400/35'
                    : 'bg-black/30 border-amber-100/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-sm text-white shrink-0 shadow-inner border border-white/25"
                    style={{ backgroundColor: colorInfo.swatch }}
                  >
                    {p.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-amber-50 truncate">
                        {p.name}
                      </span>
                      {isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 font-semibold">
                          Sen
                        </span>
                      )}
                      {p.is_host && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-amber-200/65">
                      {p.is_playing ? `${markedCount} / 15 pul kapalı` : 'Sadece yönetici (kart yok)'}
                    </p>
                  </div>
                </div>

                {/* Canlı Çinko / Tombala Rozetleri */}
                <div className="flex items-center gap-1 shrink-0">
                  {p.has_first_cinko && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                      1. Çinko
                    </span>
                  )}
                  {p.has_second_cinko && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-500/25 border border-orange-400/40 text-orange-200 text-[10px] font-bold">
                      2. Çinko
                    </span>
                  )}
                  {p.has_tombala && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600/80 border border-amber-300/60 text-amber-50 text-[10px] font-extrabold">
                      <Trophy className="w-3 h-3" />
                      TOMBALA
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

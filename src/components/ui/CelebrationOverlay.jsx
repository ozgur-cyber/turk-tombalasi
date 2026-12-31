import { Trophy, Sparkles, RotateCcw, X } from 'lucide-react'

const EVENT_COPY = {
  first_cinko: {
    badge: '1. ÇİNKO!',
    subtitle: 'İlk satırı eksiksiz tamamladı!',
    accent: 'from-amber-400 to-orange-500',
  },
  second_cinko: {
    badge: '2. ÇİNKO!',
    subtitle: 'İki satırı birden doldurdu, Tombalaya çok yakın!',
    accent: 'from-orange-400 to-red-500',
  },
  tombala: {
    badge: 'TOMBALA!',
    subtitle: 'Karttaki 15 sayının tamamını kapatarak masanın şampiyonu oldu!',
    accent: 'from-amber-300 via-yellow-400 to-red-500',
  },
}

export function CelebrationOverlay({ event, onDismiss, isHost, onNewGame, onOpenScoreboard }) {
  if (!event) return null
  const info = EVENT_COPY[event.type] || EVENT_COPY.first_cinko
  const isTombala = event.type === 'tombala'

  return (
    <div className="fixed inset-x-0 top-20 z-30 flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-sm glass-walnut rounded-3xl p-5 text-center border border-amber-300/45 shadow-2xl animate-float-in relative">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Bildirimi kapat"
          className="absolute top-3 right-3 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-amber-100/80 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-amber-50 shadow-lg mb-2.5">
          {isTombala ? <Trophy className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
        </div>

        <div className="text-xs font-extrabold tracking-[0.22em] text-amber-300 uppercase">
          {info.badge}
        </div>
        <h3 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 mt-0.5">
          {event.playerName}
        </h3>
        <p className="text-xs sm:text-sm text-amber-100/80 mt-1 leading-relaxed">
          {info.subtitle}
        </p>

        {isTombala && (
          <div className="mt-4 space-y-2">
            {onOpenScoreboard && (
              <button
                type="button"
                onClick={onOpenScoreboard}
                className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-amber-100 font-bold text-xs sm:text-sm cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                Aile Skor Tablosunu Gör
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={onNewGame}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 text-[#221006] font-bold text-sm shadow-md cursor-pointer active:scale-95 transition-transform"
              >
                <RotateCcw className="w-4 h-4" />
                Yeni Tur Başlat (Yeni Kartlar)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

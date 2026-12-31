import { X } from 'lucide-react'

export function BoardModal({ open, onClose, drawnNumbers = [], currentNumber = null }) {
  if (!open) return null

  const drawnSet = new Set(drawnNumbers)
  const numbers = Array.from({ length: 90 }, (_, i) => i + 1)

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-sm animate-float-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl glass-walnut rounded-3xl p-4 sm:p-5 max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-50">1–90 Çekiliş Tablosu</h2>
            <p className="text-xs text-amber-200/70">
              Çekilen: <strong className="text-amber-300">{drawnNumbers.length}</strong> / 90 · Kalan:{' '}
              <strong className="text-amber-100">{90 - drawnNumbers.length}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tabloyu kapat"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-10 gap-1 sm:gap-1.5 overflow-y-auto py-1">
          {numbers.map((num) => {
            const isDrawn = drawnSet.has(num)
            const isCurrent = num === currentNumber
            return (
              <div
                key={num}
                className={`aspect-square flex items-center justify-center rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  isCurrent
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#221006] ring-2 ring-amber-200 scale-105 shadow-md'
                    : isDrawn
                    ? 'bg-[#b93228] text-amber-50 border border-amber-300/35 shadow-inner'
                    : 'bg-black/35 text-amber-100/30 border border-amber-100/10'
                }`}
              >
                {num}
              </div>
            )
          })}
        </div>

        {drawnNumbers.length > 0 && (
          <div className="mt-3 pt-3 border-t border-amber-200/10 flex items-center justify-between text-xs text-amber-200/75">
            <span>Son çekilen: <strong className="text-amber-300 text-sm">{currentNumber}</strong></span>
            <span>Sıra: {drawnNumbers.slice(-6).reverse().join(' · ')}</span>
          </div>
        )}
      </div>
    </div>
  )
}

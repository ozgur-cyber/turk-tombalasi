import { useState } from 'react'
import { X, Shuffle, Check } from 'lucide-react'
import { CARD_COLOR_LIST, generateTombalaCard } from '../../lib/tombalaLogic'
import { MiniTombalaCard } from './MiniTombalaCard'

const DECK_SIZE = 8

export function generateCardDeck(preferredColor = null) {
  const colors = ['red', 'blue', 'green', 'yellow']
  return Array.from({ length: DECK_SIZE }, (_, idx) => ({
    id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    number: idx + 1,
    color: preferredColor || colors[idx % colors.length],
    matrix: generateTombalaCard(),
  }))
}

/**
 * Oyuncunun masadaki kart destesinden kendi şanslı tombala kartını seçmesini sağlayan modal
 */
export function CardPickerModal({
  open,
  onClose,
  currentMatrix,
  currentColor = 'red',
  onSelectCard,
}) {
  const [filterColor, setFilterColor] = useState('all')
  const [deck, setDeck] = useState(() => generateCardDeck(null))
  const [pickedIndex, setPickedIndex] = useState(null)

  if (!open) return null

  const handleShuffleDeck = (colorOverride = filterColor) => {
    setDeck(generateCardDeck(colorOverride === 'all' ? null : colorOverride))
    setPickedIndex(null)
  }

  const handleColorFilter = (c) => {
    setFilterColor(c)
    handleShuffleDeck(c)
  }

  const handleConfirm = () => {
    const chosen = pickedIndex !== null ? deck[pickedIndex] : null
    if (!chosen) return
    onSelectCard({ cardMatrix: chosen.matrix, cardColor: chosen.color })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl glass-walnut rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 max-h-[90dvh] flex flex-col animate-float-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-amber-50">
              Kartını Kendin Seç
            </h2>
            <p className="text-xs text-amber-200/70">
              Beğendiğin tombala kartına dokun veya desteyi karıştırıp yeni kartlara bak.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kart seçiciyi kapat"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Renk Filtresi & Karıştır */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleColorFilter('all')}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                filterColor === 'all'
                  ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                  : 'bg-black/30 border-amber-100/10 text-amber-100/65'
              }`}
            >
              Karışık
            </button>
            {CARD_COLOR_LIST.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`${c.label} kartları göster`}
                onClick={() => handleColorFilter(c.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  filterColor === c.id
                    ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                    : 'bg-black/30 border-amber-100/10 text-amber-100/65'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/60"
                  style={{ backgroundColor: c.swatch }}
                />
                <span className="hidden sm:inline">{c.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            id="shuffle-deck-btn"
            onClick={() => handleShuffleDeck(filterColor)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-xs font-bold cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Yeni Kartlar
          </button>
        </div>

        {/* Kart Destesi Galerisi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1 py-1">
          {deck.map((item, idx) => (
            <MiniTombalaCard
              key={item.id}
              cardMatrix={item.matrix}
              cardColor={item.color}
              cardNumber={item.number}
              selected={pickedIndex === idx}
              onClick={() => setPickedIndex(idx)}
            />
          ))}
        </div>

        {/* Onay Butonu */}
        <div className="mt-3 pt-3 border-t border-amber-200/15 flex items-center justify-between gap-3">
          <span className="text-xs text-amber-200/70">
            {pickedIndex !== null
              ? `Kart #${deck[pickedIndex].number} seçildi`
              : currentMatrix
              ? `Mevcut kartın (${CARD_COLOR_LIST.find((c) => c.id === currentColor)?.label || ''}) korunuyor`
              : 'Bir kart seçin'}
          </span>
          <button
            type="button"
            id="confirm-card-pick-btn"
            disabled={pickedIndex === null}
            onClick={handleConfirm}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 disabled:opacity-40 text-[#221006] font-extrabold text-sm shadow-md cursor-pointer active:scale-95 transition-transform"
          >
            <Check className="w-4 h-4" />
            Bu Kartı Al
          </button>
        </div>
      </div>
    </div>
  )
}

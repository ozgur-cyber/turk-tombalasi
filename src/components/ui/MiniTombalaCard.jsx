import { CARD_COLORS } from '../../lib/tombalaLogic'

/**
 * Tekil klasik 3x9 Türk Tombala kartı görsel önizlemesi (seçim galerisi için)
 */
export function MiniTombalaCard({
  cardMatrix,
  cardColor = 'red',
  cardNumber = 1,
  selected = false,
  onClick,
  compact = false,
}) {
  const palette = CARD_COLORS[cardColor] || CARD_COLORS.red

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-2xl p-2 transition-all cursor-pointer relative ${
        selected
          ? 'ring-2 ring-amber-300 shadow-lg shadow-amber-500/20 scale-[1.015]'
          : 'opacity-90 hover:opacity-100 hover:scale-[1.01]'
      }`}
      style={{
        backgroundColor: palette.primary,
        border: `1px solid ${selected ? '#fcd34d' : 'rgba(255,240,210,0.28)'}`,
      }}
    >
      {/* Üst Başlık */}
      <div className="flex items-center justify-between mb-1 px-0.5">
        <span
          className="text-[10px] font-bold tracking-wider uppercase"
          style={{ color: palette.headerText }}
        >
          Kart #{cardNumber} · {palette.label}
        </span>
        {selected && (
          <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-[#231006] text-[9px] font-extrabold">
            SEÇİLİ
          </span>
        )}
      </div>

      {/* 3x9 Klasik Izgara */}
      <div
        className="grid grid-cols-9 gap-[2px] p-[2px] rounded-lg"
        style={{ backgroundColor: palette.deep }}
      >
        {(cardMatrix || []).map((row, rIdx) =>
          (row || []).map((val, cIdx) => {
            const hasNum = typeof val === 'number'
            return (
              <div
                key={`${rIdx}-${cIdx}`}
                className={`flex items-center justify-center rounded-[3px] font-extrabold leading-none ${
                  compact ? 'h-5 text-[10px]' : 'h-6 sm:h-7 text-[11px] sm:text-xs'
                }`}
                style={{
                  backgroundColor: hasNum ? palette.cellBg : palette.blankBg,
                  color: hasNum ? palette.text : 'transparent',
                }}
              >
                {hasNum ? val : '·'}
              </div>
            )
          })
        )}
      </div>
    </button>
  )
}

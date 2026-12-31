import { X, Trophy, Medal, RotateCcw, Sparkles } from 'lucide-react'
import { CARD_COLORS } from '../../lib/tombalaLogic'

export const SCORE_POINTS = {
  first_cinko: 1,
  second_cinko: 2,
  tombala: 5,
}

const EVENT_LABELS = {
  first_cinko: '1. Çinko (+1)',
  second_cinko: '2. Çinko (+2)',
  tombala: 'TOMBALA (+5)',
}

/**
 * Aile Yılbaşı Skor Tablosu Modalı
 * Çok turlu 1. Çinko (+1), 2. Çinko (+2) ve TOMBALA (+5) puan sıralaması ve ödül geçmişi
 */
export function ScoreboardModal({
  open,
  onClose,
  scoreboard,
  players = [],
  currentPlayerId,
  onResetScores,
}) {
  if (!open) return null

  const entriesMap = new Map()

  // Masadaki mevcut oyuncuları 0 puanla başlat ki herkes tabloda görünsün
  for (const p of players) {
    entriesMap.set(p.id, {
      playerId: p.id,
      playerName: p.name,
      cardColor: p.card_color || 'red',
      points: 0,
      firstCinko: 0,
      secondCinko: 0,
      tombala: 0,
    })
  }

  // Kaydedilmiş ödülleri topla
  const awards = scoreboard?.awards || []
  for (const a of awards) {
    const existing = entriesMap.get(a.playerId) || {
      playerId: a.playerId,
      playerName: a.playerName || 'Oyuncu',
      cardColor: 'red',
      points: 0,
      firstCinko: 0,
      secondCinko: 0,
      tombala: 0,
    }
    if (a.playerName) existing.playerName = a.playerName
    existing.points += SCORE_POINTS[a.type] || 0
    if (a.type === 'first_cinko') existing.firstCinko += 1
    else if (a.type === 'second_cinko') existing.secondCinko += 1
    else if (a.type === 'tombala') existing.tombala += 1
    entriesMap.set(a.playerId, existing)
  }

  const ranked = Array.from(entriesMap.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points
    if (b.tombala !== a.tombala) return b.tombala - a.tombala
    if (b.secondCinko !== a.secondCinko) return b.secondCinko - a.secondCinko
    return a.playerName.localeCompare(b.playerName, 'tr')
  })

  const totalRounds = awards.filter((a) => a.type === 'tombala').length
  const recentAwards = [...awards].reverse().slice(0, 12)

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md glass-walnut rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 max-h-[88dvh] flex flex-col animate-float-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#231006] flex items-center justify-center shadow-md shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-amber-50">
                Aile Skor Tablosu
              </h2>
              <p className="text-[11px] text-amber-200/70">
                1. Çinko: <strong className="text-amber-200">1p</strong> · 2. Çinko:{' '}
                <strong className="text-amber-200">2p</strong> · TOMBALA:{' '}
                <strong className="text-amber-300">5p</strong>
                {totalRounds > 0 && ` · ${totalRounds} Tur`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skor tablosunu kapat"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sıralama Listesi */}
        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {ranked.length === 0 ? (
            <div className="text-center py-8 text-xs text-amber-200/65">
              Henüz puan kazanılmadı. İlk Çinko ve Tombala ile puanlar burada birikecek!
            </div>
          ) : (
            ranked.map((entry, idx) => {
              const colorInfo = CARD_COLORS[entry.cardColor] || CARD_COLORS.red
              const isLeader = idx === 0 && entry.points > 0
              const isMe = entry.playerId === currentPlayerId
              return (
                <div
                  key={entry.playerId}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border ${
                    isLeader
                      ? 'bg-gradient-to-r from-amber-500/20 to-amber-900/20 border-amber-300/45 shadow-md'
                      : isMe
                      ? 'bg-amber-500/10 border-amber-400/30'
                      : 'bg-black/30 border-amber-100/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {/* Sıra Rozeti */}
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        idx === 0 && entry.points > 0
                          ? 'bg-amber-400 text-[#231006]'
                          : idx === 1 && entry.points > 0
                          ? 'bg-slate-300 text-[#1b1b1b]'
                          : idx === 2 && entry.points > 0
                          ? 'bg-amber-700 text-amber-50'
                          : 'bg-white/10 text-amber-200/65'
                      }`}
                    >
                      {idx < 3 && entry.points > 0 ? (
                        <Medal className="w-4 h-4" />
                      ) : (
                        idx + 1
                      )}
                    </div>

                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs text-white shrink-0 border border-white/25"
                      style={{ backgroundColor: colorInfo.swatch }}
                    >
                      {entry.playerName.slice(0, 1).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-amber-50 truncate">
                          {entry.playerName}
                        </span>
                        {isMe && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 font-semibold">
                            Sen
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-amber-200/70 mt-0.5">
                        <span>1.Ç: <strong className="text-amber-100">{entry.firstCinko}</strong></span>
                        <span>·</span>
                        <span>2.Ç: <strong className="text-amber-100">{entry.secondCinko}</strong></span>
                        <span>·</span>
                        <span>
                          Tombala: <strong className="text-amber-300">{entry.tombala}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Toplam Puan */}
                  <div className="text-right shrink-0 pl-2">
                    <div className="text-lg font-extrabold text-amber-300 leading-none">
                      {entry.points}
                    </div>
                    <div className="text-[10px] text-amber-200/60 font-semibold uppercase">
                      Puan
                    </div>
                  </div>
                </div>
              )
            })
          )}

          {/* Son Kazanılan Ödüller */}
          {recentAwards.length > 0 && (
            <div className="pt-3 mt-2 border-t border-amber-200/15">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200/75 uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Son Kazanılan Ödüller
              </div>
              <div className="space-y-1.5">
                {recentAwards.map((a) => (
                  <div
                    key={a.key}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-black/25 border border-amber-100/10"
                  >
                    <span className="font-semibold text-amber-50 truncate">{a.playerName}</span>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        a.type === 'tombala'
                          ? 'text-red-300'
                          : a.type === 'second_cinko'
                          ? 'text-orange-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {EVENT_LABELS[a.type] || a.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Alt Sıfırlama Çubuğu */}
        {awards.length > 0 && onResetScores && (
          <div className="mt-3 pt-3 border-t border-amber-200/15 flex justify-end">
            <button
              type="button"
              onClick={onResetScores}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 hover:bg-red-950/60 border border-amber-200/15 hover:border-red-400/35 text-xs font-semibold text-amber-200/80 hover:text-red-200 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Skorları Sıfırla
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { BADGE_TYPES } from '../../lib/constants'
import ReactConfetti from 'react-confetti'

export default function AchievementsScreen() {
  const { user, profile } = useAuth()
  const [badges, setBadges] = useState([])
  const [hallOfFame, setHallOfFame] = useState([])
  const [tab, setTab] = useState('current')
  const [loading, setLoading] = useState(true)

  const currentYear = new Date().getFullYear()

  const fetchBadges = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('badges').select('*').eq('user_id', user.id)
    const current = (data || []).filter(b => b.year === currentYear)
    const hof = (data || []).filter(b => b.year < currentYear)
    setBadges(current)
    setHallOfFame(hof)
    setLoading(false)
  }, [user, currentYear])

  useEffect(() => { fetchBadges() }, [fetchBadges])

  const streak = profile?.streak_count || 0
  const badgeList = Object.values(BADGE_TYPES)
  const earnedIds = badges.map(b => b.badge_type)

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="text-5xl animate-bounce">🏆</div></div>

  return (
    <div className="flex-1 overflow-y-auto pb-24 px-4 pt-6 scrollbar-hide" style={{ background: '#1a0f00' }}>
      <h2 className="text-xl font-black text-yellow-300 mb-2">🏆 Royal Achievements</h2>
      <p className="text-amber-600 text-xs mb-5">Current streak: <span className="text-yellow-300 font-bold">{streak} days 🔥</span></p>

      <div className="flex rounded-xl overflow-hidden mb-5 border border-amber-800">
        <button onClick={() => setTab('current')}
          className={`flex-1 py-2.5 text-sm font-bold transition-all ${tab === 'current' ? 'bg-amber-700 text-yellow-100' : 'text-amber-600'}`}>
          {currentYear} Badges
        </button>
        <button onClick={() => setTab('hof')}
          className={`flex-1 py-2.5 text-sm font-bold transition-all ${tab === 'hof' ? 'bg-amber-700 text-yellow-100' : 'text-amber-600'}`}>
          Hall of Fame 🌟
        </button>
      </div>

      {tab === 'current' && (
        <div className="space-y-3">
          {badgeList.map(badge => {
            const earned = earnedIds.includes(badge.id)
            const progress = Math.min(100, Math.round((streak / badge.days) * 100))
            return (
              <div key={badge.id}
                className={`rounded-2xl p-4 border transition-all ${earned ? 'border-yellow-500' : 'border-amber-900'}`}
                style={{ background: earned ? '#3d2200' : '#2d1a00' }}>
                <div className="flex items-center gap-4">
                  <div className={`text-4xl transition-all ${earned ? '' : 'grayscale opacity-40'}`}>
                    {badge.emoji}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <p className={`font-black text-sm ${earned ? 'text-yellow-300' : 'text-amber-700'}`}>{badge.name}</p>
                      {earned && <span className="text-xs bg-yellow-600 text-yellow-900 font-bold px-2 py-0.5 rounded-full">EARNED!</span>}
                    </div>
                    <p className={`text-xs mb-2 ${earned ? 'text-amber-400' : 'text-amber-800'}`}>{badge.days}-day streak required</p>
                    {!earned && (
                      <div>
                        <div className="flex justify-between text-xs text-amber-700 mb-1">
                          <span>{streak}/{badge.days} days</span>
                          <span>{progress}%</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#1a0f00' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: 'linear-gradient(90deg, #92400E, #D97706)' }} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'hof' && (
        <div>
          {hallOfFame.length === 0 ? (
            <div className="text-center py-16 text-amber-700">
              <div className="text-5xl mb-3">🌟</div>
              <p className="font-bold">No past year badges yet</p>
              <p className="text-sm mt-1">Earn badges this year to see them here!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {hallOfFame.map(b => {
                const badge = Object.values(BADGE_TYPES).find(bt => bt.id === b.badge_type)
                if (!badge) return null
                return (
                  <div key={b.id} className="rounded-2xl p-4 border border-yellow-700" style={{ background: '#3d2200' }}>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{badge.emoji}</span>
                      <div>
                        <p className="text-yellow-300 font-black text-sm">{badge.name}</p>
                        <p className="text-amber-500 text-xs">{b.year} · {badge.description}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

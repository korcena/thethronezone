import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { CONFIRMATION_MESSAGES, getLevelFromXp, getXpProgress, BADGE_TYPES } from '../../lib/constants'
import { format, startOfDay, endOfDay, subDays, isToday } from 'date-fns'
import toast from 'react-hot-toast'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import ReactConfetti from 'react-confetti'

export default function HomeScreen() {
  const { user, profile, refreshProfile } = useAuth()
  const [todayLogs, setTodayLogs] = useState([])
  const [weekData, setWeekData] = useState([])
  const [challenge, setChallenge] = useState(null)
  const [challengeCompleted, setChallengeCompleted] = useState(false)
  const [wiggling, setWiggling] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [xpPopups, setXpPopups] = useState([])
  const [showManualLog, setShowManualLog] = useState(false)
  const [manualDate, setManualDate] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    if (!user) return
    const today = new Date()
    const [logsRes, weekRes, challengeRes] = await Promise.all([
      supabase.from('poop_logs').select('*').eq('user_id', user.id)
        .gte('logged_at', startOfDay(today).toISOString())
        .lte('logged_at', endOfDay(today).toISOString())
        .order('logged_at', { ascending: false }),
      fetchWeekData(user.id),
      fetchTodayChallenge(user.id),
    ])
    setTodayLogs(logsRes.data || [])
    setWeekData(weekRes)
    setChallenge(challengeRes.challenge)
    setChallengeCompleted(challengeRes.completed)
    setLoading(false)
  }, [user])

  useEffect(() => { fetchData() }, [fetchData])

  async function fetchWeekData(userId) {
    const days = []
    for (let i = 6; i >= 0; i--) {
      const day = subDays(new Date(), i)
      const { count } = await supabase.from('poop_logs').select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('logged_at', startOfDay(day).toISOString())
        .lte('logged_at', endOfDay(day).toISOString())
      days.push({ day: format(day, 'EEE'), count: count || 0, isToday: isToday(day) })
    }
    return days
  }

  async function fetchTodayChallenge(userId) {
    const today = format(new Date(), 'yyyy-MM-dd')
    const { data: ch } = await supabase.from('daily_challenges').select('*').eq('date', today).single()
    if (!ch) return { challenge: null, completed: false }
    const { data: completion } = await supabase.from('challenge_completions')
      .select('*').eq('user_id', userId).eq('challenge_id', ch.id).single()
    return { challenge: ch, completed: !!completion }
  }

  function addXpPopup(amount) {
    const id = Date.now()
    setXpPopups(prev => [...prev, { id, amount }])
    setTimeout(() => setXpPopups(prev => prev.filter(p => p.id !== id)), 1300)
  }

  async function logPoop(timestamp = new Date(), isManual = false) {
    setWiggling(true)
    setTimeout(() => setWiggling(false), 700)

    try {
      const { error: logError } = await supabase.from('poop_logs').insert({
        user_id: user.id,
        logged_at: timestamp.toISOString(),
        is_manual: isManual,
      })
      if (logError) throw logError

      const msg = CONFIRMATION_MESSAGES[Math.floor(Math.random() * CONFIRMATION_MESSAGES.length)]
      toast.custom(() => (
        <div className="rounded-2xl px-5 py-3 text-center font-black text-yellow-900 text-base shadow-xl"
          style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
          {msg}
        </div>
      ), { duration: 2000 })

      const xpGained = await awardXpAndCheckStreak()
      addXpPopup(xpGained)
      await fetchData()
      await refreshProfile()
    } catch (err) {
      toast.error('Failed to log poop: ' + err.message)
    }
  }

  async function awardXpAndCheckStreak() {
    let xpToAdd = 10
    const { data: currentUser } = await supabase.from('users').select('*').eq('id', user.id).single()
    if (!currentUser) return xpToAdd

    let newStreak = currentUser.streak_count || 0
    const lastDate = currentUser.streak_last_date ? new Date(currentUser.streak_last_date) : null
    const today = new Date()
    const todayStr = format(today, 'yyyy-MM-dd')
    const lastStr = lastDate ? format(lastDate, 'yyyy-MM-dd') : null

    if (lastStr !== todayStr) {
      const yesterday = format(subDays(today, 1), 'yyyy-MM-dd')
      if (lastStr === yesterday) {
        newStreak += 1
      } else if (lastStr && currentUser.streak_freezes_remaining > 0) {
        newStreak += 1
        await supabase.from('users').update({ streak_freezes_remaining: currentUser.streak_freezes_remaining - 1 }).eq('id', user.id)
        toast('❄️ Streak freeze used!', { icon: '🧊' })
      } else {
        newStreak = 1
      }

      const milestones = [5, 10, 25, 50, 75, 100]
      if (milestones.includes(newStreak)) {
        xpToAdd += 50
        setShowConfetti(true)
        setTimeout(() => setShowConfetti(false), 4000)
        const badgeKey = `STREAK_${newStreak}`
        const badgeType = BADGE_TYPES[badgeKey]
        if (badgeType) {
          await supabase.from('badges').upsert({
            user_id: user.id,
            badge_type: badgeKey,
            earned_at: new Date().toISOString(),
            year: today.getFullYear(),
          }, { onConflict: 'user_id,badge_type,year' })
          toast.custom(() => (
            <div className="rounded-2xl px-5 py-3 text-center font-black text-yellow-900 shadow-xl"
              style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
              🏆 Badge Unlocked: {badgeType.name}! {badgeType.emoji}
            </div>
          ), { duration: 4000 })
        }
      }
    }

    const newXp = (currentUser.xp || 0) + xpToAdd
    const newLevel = Math.floor(newXp / 200) + 1
    await supabase.from('users').update({
      xp: newXp,
      level: Math.min(newLevel, 6),
      streak_count: newStreak,
      streak_last_date: todayStr,
    }).eq('id', user.id)

    return xpToAdd
  }

  async function handleManualLog() {
    if (!manualDate) return
    await logPoop(new Date(manualDate), true)
    setShowManualLog(false)
    setManualDate('')
  }

  const level = profile ? getLevelFromXp(profile.xp || 0) : null
  const xpProgress = profile ? getXpProgress(profile.xp || 0) : null

  if (loading) return (
    <div className="flex-1 flex items-center justify-center" style={{ background: '#1a0f00' }}>
      <div className="text-5xl animate-bounce">💩</div>
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto pb-24 px-4 pt-6 scrollbar-hide" style={{ background: '#1a0f00' }}>
      {showConfetti && <ReactConfetti numberOfPieces={200} recycle={false} colors={['#F59E0B', '#D97706', '#92400E', '#FDE68A', '#FBBF24']} />}

      {/* XP popups */}
      <div className="fixed top-16 right-4 z-50 pointer-events-none">
        {xpPopups.map(p => (
          <div key={p.id} className="animate-xp-pop text-yellow-300 font-black text-lg">+{p.amount} XP 💩</div>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-black text-yellow-300">
            {profile?.avatar_emoji} {profile?.display_name || 'Royal Flusher'}
          </h1>
          {level && <p className="text-amber-500 text-xs font-medium">{level.emoji} {level.name}</p>}
        </div>
        {profile && (
          <div className="text-right">
            <p className="text-yellow-300 font-black text-sm">{profile.xp || 0} XP</p>
            {xpProgress && (
              <div className="w-20 h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: '#3d2200' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${xpProgress.progress}%`, background: 'linear-gradient(90deg, #D97706, #F59E0B)' }} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Streak */}
      {profile && (
        <div className="rounded-2xl p-4 mb-4 flex items-center justify-between border border-amber-800" style={{ background: '#2d1a00' }}>
          <div>
            <p className="text-2xl font-black text-yellow-300">🔥 {profile.streak_count || 0}-Day Streak!</p>
            <p className="text-amber-500 text-xs mt-0.5">Keep it up, Your Majesty!</p>
          </div>
          <div className="text-center">
            <div className="text-2xl">❄️</div>
            <p className="text-amber-500 text-xs">{profile.streak_freezes_remaining || 0} freeze{profile.streak_freezes_remaining !== 1 ? 's' : ''}</p>
          </div>
        </div>
      )}

      {/* Today's count */}
      <div className="rounded-2xl p-4 mb-4 text-center border border-amber-800" style={{ background: '#2d1a00' }}>
        <p className="text-amber-500 text-sm font-semibold uppercase tracking-wide">Today's Deposits</p>
        <p className="text-5xl font-black text-yellow-300 my-1">{todayLogs.length}</p>
        <div className="flex flex-wrap gap-1.5 justify-center mt-2">
          {todayLogs.map(log => (
            <span key={log.id} className="text-xs rounded-full px-2.5 py-1 font-medium text-amber-300" style={{ background: '#3d2200' }}>
              {format(new Date(log.logged_at), 'h:mm a')} {log.is_manual ? '(manual)' : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Big poop button */}
      <div className="flex flex-col items-center mb-4 gap-3">
        <button
          onClick={() => logPoop()}
          className={`w-44 h-44 rounded-full text-8xl flex items-center justify-center shadow-2xl transition-transform active:scale-90 ${wiggling ? 'animate-wiggle' : ''}`}
          style={{ background: 'linear-gradient(135deg, #92400E, #D97706)', boxShadow: '0 8px 30px rgba(217,119,6,0.5)' }}
        >
          💩
        </button>
        <p className="text-amber-400 font-black text-lg">I Pooped!</p>
        <button
          onClick={() => setShowManualLog(!showManualLog)}
          className="text-xs text-amber-600 underline"
        >
          + Log a Past Poop
        </button>
      </div>

      {/* Manual log form */}
      {showManualLog && (
        <div className="rounded-2xl p-4 mb-4 border border-amber-800 animate-slide-up" style={{ background: '#2d1a00' }}>
          <p className="text-amber-400 font-bold text-sm mb-3">Log a Past Royal Deposit</p>
          <input
            type="datetime-local"
            value={manualDate}
            onChange={e => setManualDate(e.target.value)}
            max={new Date().toISOString().slice(0, 16)}
            className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 border border-amber-800 focus:border-amber-500 focus:outline-none mb-3"
            style={{ background: '#1a0f00' }}
          />
          <div className="flex gap-2">
            <button onClick={handleManualLog} className="flex-1 py-2.5 rounded-xl font-bold text-sm text-yellow-900 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
              Log It 💩
            </button>
            <button onClick={() => setShowManualLog(false)} className="flex-1 py-2.5 rounded-xl font-bold text-sm text-amber-400 border border-amber-800">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Daily challenge */}
      {challenge && (
        <div className={`rounded-2xl p-4 mb-4 border ${challengeCompleted ? 'border-yellow-600' : 'border-amber-800'}`}
          style={{ background: challengeCompleted ? '#3d2200' : '#2d1a00' }}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-amber-500 uppercase tracking-wide mb-1">Daily Challenge ⚡</p>
              <p className="text-yellow-200 font-bold text-sm">{challenge.challenge_text}</p>
            </div>
            <div className="text-right ml-3 shrink-0">
              {challengeCompleted ? (
                <span className="text-2xl">✅</span>
              ) : (
                <span className="text-amber-400 font-black text-sm">+{challenge.xp_reward} XP</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7-day chart */}
      <div className="rounded-2xl p-4 border border-amber-800" style={{ background: '#2d1a00' }}>
        <p className="text-amber-500 text-xs font-bold uppercase tracking-wide mb-3">7-Day Royal Record</p>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={weekData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
            <XAxis dataKey="day" tick={{ fill: '#D97706', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#D97706', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{ background: '#1a0f00', border: '1px solid #92400E', borderRadius: 8, color: '#FDE68A' }}
              cursor={{ fill: 'rgba(92,40,0,0.3)' }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
              {weekData.map((entry, i) => (
                <Cell key={i} fill={entry.isToday ? '#F59E0B' : '#92400E'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { getLevelFromXp, getXpProgress, getNextLevel, LEVELS } from '../../lib/constants'
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns'
import toast from 'react-hot-toast'

const AVATAR_OPTIONS = ['💩', '🚽', '👑', '🪄', '🏆', '🌟', '💎', '🔥', '⚔️', '🛡️', '🎖️', '🏰']

export default function ProfileScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const [globalLeaderboard, setGlobalLeaderboard] = useState([])
  const [tab, setTab] = useState('stats')
  const [editMode, setEditMode] = useState(false)
  const [displayName, setDisplayName] = useState(profile?.display_name || '')
  const [avatar, setAvatar] = useState(profile?.avatar_emoji || '💩')
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const fetchData = useCallback(async () => {
    if (!user) return
    const now = new Date()
    const monthStart = startOfMonth(now)
    const monthEnd = endOfMonth(now)
    const weekStart = startOfWeek(now, { weekStartsOn: 1 })
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 })

    const [logsRes, weekLogsRes, usersRes] = await Promise.all([
      supabase.from('poop_logs').select('*').eq('user_id', user.id),
      supabase.from('poop_logs')
        .select('user_id, logged_at')
        .gte('logged_at', weekStart.toISOString())
        .lte('logged_at', weekEnd.toISOString())
        .order('logged_at', { ascending: true }),
      supabase.from('users').select('id, display_name, avatar_emoji'),
    ])

    const allLogs = logsRes.data || []
    const monthLogs = allLogs.filter(l => new Date(l.logged_at) >= monthStart && new Date(l.logged_at) <= monthEnd)
    setStats({ totalLogs: allLogs.length, monthTotal: monthLogs.length })

    // Build weekly leaderboard: count per user, tiebreak by earliest poop (asc)
    const userMap = Object.fromEntries((usersRes.data || []).map(u => [u.id, u]))
    const weekMap = {}
    for (const log of (weekLogsRes.data || [])) {
      if (!weekMap[log.user_id]) weekMap[log.user_id] = { count: 0, earliest: log.logged_at }
      weekMap[log.user_id].count += 1
    }
    const leaderboard = Object.entries(weekMap)
      .map(([uid, { count, earliest }]) => ({ ...userMap[uid], id: uid, count, earliest }))
      .filter(e => e.display_name)
      .sort((a, b) => b.count - a.count || new Date(a.earliest) - new Date(b.earliest))
      .slice(0, 10)

    setGlobalLeaderboard(leaderboard)
    setLoading(false)
  }, [user])

  useEffect(() => { fetchData() }, [fetchData])

  async function changePassword() {
    if (newPassword !== confirmPassword) { toast.error('Passwords do not match!'); return }
    if (newPassword.length < 6) { toast.error('Password must be at least 6 characters'); return }
    setChangingPassword(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setChangingPassword(false)
    if (error) { toast.error(error.message); return }
    toast.success('Password updated! 👑')
    setNewPassword('')
    setConfirmPassword('')
    setShowChangePassword(false)
  }

  async function saveProfile() {
    const { error } = await supabase.from('users').update({ display_name: displayName, avatar_emoji: avatar }).eq('id', user.id)
    if (error) { toast.error(error.message); return }
    await refreshProfile()
    setEditMode(false)
    toast.success('Profile updated! 👑')
  }

  const level = profile ? getLevelFromXp(profile.xp || 0) : null
  const xpProgress = profile ? getXpProgress(profile.xp || 0) : null
  const nextLevel = profile ? getNextLevel(profile.xp || 0) : null

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="text-5xl animate-bounce">👤</div></div>

  return (
    <div className="flex-1 overflow-y-auto pb-24 px-4 pt-6 scrollbar-hide" style={{ background: '#1a0f00' }}>
      {/* Profile header */}
      <div className="rounded-2xl p-5 mb-4 border border-amber-800 text-center relative" style={{ background: '#2d1a00' }}>
        {!editMode ? (
          <>
            <div className="text-6xl mb-2">{profile?.avatar_emoji || '💩'}</div>
            <h2 className="text-xl font-black text-yellow-300">{profile?.display_name}</h2>
            <p className="text-amber-600 text-sm">@{profile?.username}</p>
            <button onClick={() => { setEditMode(true); setDisplayName(profile?.display_name || ''); setAvatar(profile?.avatar_emoji || '💩') }}
              className="mt-3 text-xs text-amber-500 underline">Edit Profile</button>
          </>
        ) : (
          <div className="text-left">
            <p className="text-amber-400 font-bold text-sm mb-3">Edit Your Royal Identity</p>
            <div className="grid grid-cols-6 gap-2 mb-3">
              {AVATAR_OPTIONS.map(e => (
                <button key={e} type="button" onClick={() => setAvatar(e)}
                  className={`text-2xl p-2 rounded-xl transition-all ${avatar === e ? 'scale-110 ring-2 ring-amber-400' : 'opacity-60'}`}
                  style={{ background: avatar === e ? '#92400E' : '#1a0f00' }}>
                  {e}
                </button>
              ))}
            </div>
            <input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={30}
              className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 border border-amber-800 focus:outline-none mb-3"
              style={{ background: '#1a0f00' }} />
            <div className="flex gap-2">
              <button onClick={saveProfile} className="flex-1 py-2.5 rounded-xl font-bold text-sm text-yellow-900" style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>Save</button>
              <button onClick={() => setEditMode(false)} className="flex-1 py-2.5 rounded-xl font-bold text-sm text-amber-400 border border-amber-800">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* XP / Level */}
      {level && (
        <div className="rounded-2xl p-4 mb-4 border border-amber-800" style={{ background: '#2d1a00' }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-amber-500 text-xs uppercase tracking-wide font-bold">Royal Rank</p>
              <p className="text-yellow-300 font-black text-lg">{level.emoji} {level.name}</p>
            </div>
            <div className="text-right">
              <p className="text-yellow-300 font-black text-xl">{profile?.xp || 0}</p>
              <p className="text-amber-600 text-xs">total XP</p>
            </div>
          </div>
          {nextLevel && xpProgress && (
            <>
              <div className="flex justify-between text-xs text-amber-600 mb-1">
                <span>Level {level.level}</span>
                <span>{xpProgress.xpInLevel}/{xpProgress.xpNeeded} XP → {nextLevel.name}</span>
              </div>
              <div className="h-2.5 rounded-full overflow-hidden" style={{ background: '#1a0f00' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${xpProgress.progress}%`, background: 'linear-gradient(90deg, #D97706, #F59E0B)' }} />
              </div>
            </>
          )}
          {!nextLevel && <p className="text-yellow-300 text-xs font-bold text-center">MAX LEVEL ACHIEVED 👑</p>}
        </div>
      )}

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="rounded-2xl p-4 border border-amber-800 text-center" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-3xl">{stats.totalLogs}</p>
            <p className="text-amber-600 text-xs">Lifetime Deposits 💩</p>
          </div>
          <div className="rounded-2xl p-4 border border-amber-800 text-center" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-3xl">{profile?.streak_count || 0}</p>
            <p className="text-amber-600 text-xs">Current Streak 🔥</p>
          </div>
          <div className="rounded-2xl p-4 border border-amber-800 text-center" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-3xl">{stats.monthTotal}</p>
            <p className="text-amber-600 text-xs">This Month 📅</p>
          </div>
          <div className="rounded-2xl p-4 border border-amber-800 text-center" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-3xl">{profile?.streak_freezes_remaining || 0}</p>
            <p className="text-amber-600 text-xs">Streak Freezes ❄️</p>
          </div>
        </div>
      )}

      {/* Global Weekly Leaderboard */}
      <div className="rounded-2xl p-4 mb-4 border border-amber-800" style={{ background: '#2d1a00' }}>
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-bold text-amber-500 uppercase tracking-wide">🌍 This Week's Top Flushers</p>
          <span className="text-xs text-amber-700">Resets Monday</span>
        </div>
        <p className="text-amber-700 text-xs mb-3">Tiebreaker: earliest first poop wins 🌅</p>
        {globalLeaderboard.length === 0 ? (
          <p className="text-amber-800 text-sm text-center py-4">No deposits yet this week!</p>
        ) : (
          globalLeaderboard.map((u, i) => (
            <div key={u.id} className={`flex items-center gap-3 py-2 ${i < globalLeaderboard.length - 1 ? 'border-b border-amber-900' : ''}`}>
              <span className="text-base w-6 text-center font-black text-amber-400">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </span>
              <span className="text-xl">{u.avatar_emoji || '💩'}</span>
              <div className="flex-1">
                <p className={`font-bold text-sm ${u.id === user.id ? 'text-yellow-300' : 'text-amber-200'}`}>
                  {u.display_name} {u.id === user.id ? '(you)' : ''}
                </p>
                <p className="text-amber-700 text-xs">First: {format(new Date(u.earliest), 'EEE h:mm a')}</p>
              </div>
              <span className="text-yellow-300 font-black text-base">{u.count} 💩</span>
            </div>
          ))
        )}
      </div>

      {/* Change password */}
      <div className="mb-3">
        <button
          onClick={() => setShowChangePassword(!showChangePassword)}
          className="w-full py-3 rounded-xl border border-amber-800 text-amber-500 font-bold text-sm"
        >
          🔑 Change Password
        </button>
        {showChangePassword && (
          <div className="rounded-2xl p-4 mt-2 border border-amber-800 animate-slide-up space-y-3" style={{ background: '#2d1a00' }}>
            <div>
              <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
                className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
                style={{ background: '#1a0f00' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
                className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
                style={{ background: '#1a0f00' }}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={changePassword}
                disabled={changingPassword || !newPassword || !confirmPassword}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm text-yellow-900 disabled:opacity-50 active:scale-95"
                style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}
              >
                {changingPassword ? '...' : 'Update Password'}
              </button>
              <button
                onClick={() => { setShowChangePassword(false); setNewPassword(''); setConfirmPassword('') }}
                className="flex-1 py-2.5 rounded-xl font-bold text-sm text-amber-400 border border-amber-800"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sign out */}
      <button onClick={signOut} className="w-full py-3 rounded-xl border border-amber-900 text-amber-700 font-bold text-sm mb-4">
        Sign Out 🚪
      </button>
    </div>
  )
}

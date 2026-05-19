import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, startOfWeek, endOfWeek, getDaysInMonth, getDay, isToday } from 'date-fns'
import { getHeatColor, HEAT_MAP_COLORS } from '../../lib/constants'
import toast from 'react-hot-toast'

export default function GroupsScreen() {
  const { user } = useAuth()
  const [groups, setGroups] = useState([])
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [groupData, setGroupData] = useState(null)
  const [view, setView] = useState('list')
  const [showCreate, setShowCreate] = useState(false)
  const [showJoin, setShowJoin] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [loading, setLoading] = useState(true)

  const fetchGroups = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('group_members').select('groups(*)').eq('user_id', user.id)
    setGroups((data || []).map(d => d.groups).filter(Boolean))
    setLoading(false)
  }, [user])

  useEffect(() => { fetchGroups() }, [fetchGroups])

  useEffect(() => {
    if (selectedGroup) fetchGroupData(selectedGroup)
  }, [selectedGroup])

  async function fetchGroupData(group) {
    const now = new Date()
    const monthStart = startOfMonth(now)
    const monthEnd = endOfMonth(now)
    const weekStart = startOfWeek(now)
    const weekEnd = endOfWeek(now)
    const todayStart = startOfDay(now)
    const todayEnd = endOfDay(now)

    const { data: members } = await supabase.from('group_members').select('user_id, users(username, display_name, avatar_emoji)').eq('group_id', group.id)
    if (!members) return

    const memberIds = members.map(m => m.user_id)
    const memberCount = memberIds.length

    const [{ data: monthLogs }, { data: weekLogs }, { data: todayLogs }, { data: allRecentLogs }] = await Promise.all([
      supabase.from('poop_logs').select('*').in('user_id', memberIds)
        .gte('logged_at', monthStart.toISOString()).lte('logged_at', monthEnd.toISOString()),
      supabase.from('poop_logs').select('user_id').in('user_id', memberIds)
        .gte('logged_at', weekStart.toISOString()).lte('logged_at', weekEnd.toISOString()),
      supabase.from('poop_logs').select('user_id').in('user_id', memberIds)
        .gte('logged_at', todayStart.toISOString()).lte('logged_at', todayEnd.toISOString()),
      supabase.from('poop_logs').select('user_id, logged_at').in('user_id', memberIds)
        .order('logged_at', { ascending: false }),
    ])

    const logs = monthLogs || []

    const lastPoopByUser = {}
    ;(allRecentLogs || []).forEach(l => {
      if (!lastPoopByUser[l.user_id]) lastPoopByUser[l.user_id] = l.logged_at
    })

    const todayCountByUser = {}
    ;(todayLogs || []).forEach(l => { todayCountByUser[l.user_id] = (todayCountByUser[l.user_id] || 0) + 1 })

    const weekCountByUser = {}
    ;(weekLogs || []).forEach(l => { weekCountByUser[l.user_id] = (weekCountByUser[l.user_id] || 0) + 1 })

    const daysInMonth = getDaysInMonth(now)
    const leaderboard = members.map(m => {
      const count = logs.filter(l => l.user_id === m.user_id).length
      return { ...m.users, user_id: m.user_id, count }
    }).sort((a, b) => b.count - a.count).slice(0, 3)

    const roster = members.map(m => ({
      ...m.users,
      user_id: m.user_id,
      todayCount: todayCountByUser[m.user_id] || 0,
      weekCount: weekCountByUser[m.user_id] || 0,
      lastPoop: lastPoopByUser[m.user_id] || null,
    })).sort((a, b) => b.todayCount - a.todayCount || b.weekCount - a.weekCount)

    const heatmap = []
    for (let d = 1; d <= daysInMonth; d++) {
      const dayDate = new Date(now.getFullYear(), now.getMonth(), d)
      if (dayDate > now) { heatmap.push({ day: d, pct: -1 }); continue }
      const dayLogs = logs.filter(l => {
        const ld = new Date(l.logged_at)
        return ld.getDate() === d && ld.getMonth() === now.getMonth() && ld.getFullYear() === now.getFullYear()
      })
      const uniqueUsers = new Set(dayLogs.map(l => l.user_id)).size
      heatmap.push({ day: d, pct: memberCount > 0 ? Math.round((uniqueUsers / memberCount) * 100) : 0 })
    }

    const dayOfWeekCounts = Array(7).fill(0)
    logs.forEach(l => { dayOfWeekCounts[new Date(l.logged_at).getDay()]++ })
    const maxDow = dayOfWeekCounts.indexOf(Math.max(...dayOfWeekCounts))
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

    const daysElapsed = now.getDate()
    const totalLogs = logs.length
    const avgPerDay = memberCount > 0 ? (totalLogs / (memberCount * daysElapsed)).toFixed(1) : 0

    setGroupData({ leaderboard, roster, heatmap, members, totalLogs, avgPerDay, mostActiveDay: dayNames[maxDow], monthStart, memberCount })
  }

  async function createGroup() {
    if (!groupName.trim()) return
    const code = Math.random().toString(36).substring(2, 8).toUpperCase()
    const { data, error } = await supabase.from('groups').insert({
      name: groupName.trim(), invite_code: code, created_by: user.id
    }).select().single()
    if (error) { toast.error(error.message); return }
    await supabase.from('group_members').insert({ group_id: data.id, user_id: user.id })
    toast.success(`Group created! Code: ${code}`)
    setGroupName('')
    setShowCreate(false)
    fetchGroups()
  }

  async function joinGroup() {
    const code = inviteCode.trim().toUpperCase()
    if (!code) return
    const { data: group, error } = await supabase.from('groups').select('*').eq('invite_code', code).single()
    if (error || !group) { toast.error('Group not found!'); return }
    const { error: joinError } = await supabase.from('group_members').insert({ group_id: group.id, user_id: user.id })
    if (joinError) { toast.error('Already in this group!'); return }
    toast.success(`Joined ${group.name}! 👑`)
    setInviteCode('')
    setShowJoin(false)
    fetchGroups()
  }

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="text-5xl animate-bounce">💩</div></div>

  if (selectedGroup && groupData) {
    return <GroupDetail group={selectedGroup} data={groupData} onBack={() => { setSelectedGroup(null); setGroupData(null) }} />
  }

  return (
    <div className="flex-1 overflow-y-auto pb-24 px-4 pt-6 scrollbar-hide" style={{ background: '#1a0f00' }}>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-yellow-300">👥 Royal Alliances</h2>
        <div className="flex gap-2">
          <button onClick={() => setShowJoin(!showJoin)} className="text-xs px-3 py-1.5 rounded-xl font-bold text-amber-400 border border-amber-700">Join</button>
          <button onClick={() => setShowCreate(!showCreate)} className="text-xs px-3 py-1.5 rounded-xl font-bold text-yellow-900" style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>+ Create</button>
        </div>
      </div>

      {showCreate && (
        <div className="rounded-2xl p-4 mb-4 border border-amber-700 animate-slide-up" style={{ background: '#2d1a00' }}>
          <p className="text-amber-400 font-bold text-sm mb-3">Create a New Alliance</p>
          <input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Alliance name..." maxLength={30}
            className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:outline-none mb-3" style={{ background: '#1a0f00' }} />
          <button onClick={createGroup} className="w-full py-2.5 rounded-xl font-bold text-sm text-yellow-900" style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
            Create Alliance 🏰
          </button>
        </div>
      )}

      {showJoin && (
        <div className="rounded-2xl p-4 mb-4 border border-amber-700 animate-slide-up" style={{ background: '#2d1a00' }}>
          <p className="text-amber-400 font-bold text-sm mb-3">Join with Invite Code</p>
          <input value={inviteCode} onChange={e => setInviteCode(e.target.value)} placeholder="ABC123" maxLength={6}
            className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:outline-none mb-3 uppercase tracking-widest text-center font-bold" style={{ background: '#1a0f00' }} />
          <button onClick={joinGroup} className="w-full py-2.5 rounded-xl font-bold text-sm text-yellow-900" style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
            Enter the Alliance 🚪
          </button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="text-center py-16 text-amber-700">
          <div className="text-5xl mb-3">🏰</div>
          <p className="font-bold">No alliances yet!</p>
          <p className="text-sm mt-1">Create or join a group to compete with friends.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map(g => (
            <button key={g.id} onClick={() => setSelectedGroup(g)}
              className="w-full rounded-2xl p-4 border border-amber-800 flex items-center justify-between transition-all active:scale-98"
              style={{ background: '#2d1a00' }}>
              <div className="text-left">
                <p className="text-yellow-300 font-black">{g.name}</p>
                <p className="text-amber-600 text-xs">Code: {g.invite_code}</p>
              </div>
              <span className="text-amber-500">›</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function GroupDetail({ group, data, onBack }) {
  const now = new Date()
  const daysInMonth = getDaysInMonth(now)
  const firstDow = getDay(new Date(now.getFullYear(), now.getMonth(), 1))

  return (
    <div className="flex-1 overflow-y-auto pb-24 scrollbar-hide" style={{ background: '#1a0f00' }}>
      <div className="px-4 pt-6 mb-4">
        <button onClick={onBack} className="text-amber-500 text-sm font-bold mb-3">← Back</button>
        <h2 className="text-xl font-black text-yellow-300">🏰 {group.name}</h2>
        <p className="text-amber-600 text-xs">Invite Code: <span className="font-bold text-amber-400 tracking-widest">{group.invite_code}</span></p>
      </div>

      {/* Leaderboard */}
      <div className="px-4 mb-5">
        <p className="text-xs font-bold text-amber-500 uppercase tracking-wide mb-3">🏆 This Month's Podium</p>
        <div className="flex gap-2 items-end justify-center">
          {[1, 0, 2].map(pos => {
            const entry = data.leaderboard[pos]
            const medals = ['🥇', '🥈', '🥉']
            const heights = ['h-28', 'h-36', 'h-24']
            const actual = [1, 0, 2]
            const displayPos = actual.indexOf(pos)
            if (!entry) return (
              <div key={pos} className={`flex-1 rounded-t-2xl flex items-end justify-center pb-3 ${heights[displayPos]}`} style={{ background: '#1a0700' }}>
                <span className="text-amber-800 text-xs">Empty</span>
              </div>
            )
            return (
              <div key={pos} className={`flex-1 rounded-t-2xl flex flex-col items-center justify-end pb-3 ${heights[displayPos]}`}
                style={{ background: pos === 0 ? '#3d2200' : '#2d1a00', border: pos === 0 ? '1px solid #F59E0B' : '1px solid #3d2200' }}>
                <div className="text-2xl">{medals[displayPos]}</div>
                <div className="text-xl">{entry.avatar_emoji || '💩'}</div>
                <div className="text-yellow-300 font-black text-xs text-center px-1 leading-tight">{entry.display_name || entry.username}</div>
                <div className="text-amber-400 font-bold text-xs">{entry.count} 💩</div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Group Stats */}
      <div className="px-4 mb-5">
        <p className="text-xs font-bold text-amber-500 uppercase tracking-wide mb-3">📊 Group Stats</p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl p-3 text-center border border-amber-800" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-xl">{data.avgPerDay}</p>
            <p className="text-amber-600 text-xs leading-tight">Avg/day per member</p>
          </div>
          <div className="rounded-2xl p-3 text-center border border-amber-800" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-sm">{data.mostActiveDay.slice(0, 3)}</p>
            <p className="text-amber-600 text-xs leading-tight">Most active day</p>
          </div>
          <div className="rounded-2xl p-3 text-center border border-amber-800" style={{ background: '#2d1a00' }}>
            <p className="text-yellow-300 font-black text-xl">{data.totalLogs}</p>
            <p className="text-amber-600 text-xs leading-tight">Total this month</p>
          </div>
        </div>
      </div>

      {/* Members Roster */}
      <div className="px-4 mb-5">
        <p className="text-xs font-bold text-amber-500 uppercase tracking-wide mb-3">👥 Members ({data.memberCount})</p>
        <div className="rounded-2xl border border-amber-800 overflow-hidden" style={{ background: '#2d1a00' }}>
          {/* Header row */}
          <div className="grid grid-cols-12 px-4 py-2 border-b border-amber-900">
            <div className="col-span-5 text-xs text-amber-600 font-bold uppercase tracking-wide">Member</div>
            <div className="col-span-2 text-xs text-amber-600 font-bold uppercase tracking-wide text-center">Today</div>
            <div className="col-span-2 text-xs text-amber-600 font-bold uppercase tracking-wide text-center">Week</div>
            <div className="col-span-3 text-xs text-amber-600 font-bold uppercase tracking-wide text-right">Last 💩</div>
          </div>
          {data.roster.map((member, i) => {
            const lastDate = member.lastPoop ? new Date(member.lastPoop) : null
            const lastLabel = lastDate
              ? isToday(lastDate)
                ? format(lastDate, 'h:mm a')
                : format(lastDate, 'MMM d')
              : '—'
            return (
              <div key={member.user_id}
                className={`grid grid-cols-12 items-center px-4 py-3 ${i < data.roster.length - 1 ? 'border-b border-amber-900' : ''}`}>
                <div className="col-span-5 flex items-center gap-2 min-w-0">
                  <span className="text-xl shrink-0">{member.avatar_emoji || '💩'}</span>
                  <span className="text-yellow-200 font-bold text-sm truncate">{member.display_name || member.username}</span>
                </div>
                <div className="col-span-2 text-center">
                  <span className={`font-black text-base ${member.todayCount > 0 ? 'text-yellow-300' : 'text-amber-800'}`}>
                    {member.todayCount > 0 ? member.todayCount : '—'}
                  </span>
                </div>
                <div className="col-span-2 text-center">
                  <span className={`font-bold text-sm ${member.weekCount > 0 ? 'text-amber-400' : 'text-amber-800'}`}>
                    {member.weekCount > 0 ? member.weekCount : '—'}
                  </span>
                </div>
                <div className="col-span-3 text-right">
                  <span className="text-amber-500 text-xs font-medium">{lastLabel}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Heat Map */}
      <div className="px-4 mb-5">
        <p className="text-xs font-bold text-amber-500 uppercase tracking-wide mb-3">🗓️ Monthly Heat Map — {format(now, 'MMMM yyyy')}</p>
        <div className="rounded-2xl p-4 border border-amber-800" style={{ background: '#2d1a00' }}>
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['S','M','T','W','T','F','S'].map((d, i) => (
              <div key={i} className="text-center text-xs text-amber-700 font-bold">{d}</div>
            ))}
            {Array(firstDow).fill(null).map((_, i) => <div key={`e${i}`} />)}
            {data.heatmap.map(({ day, pct }) => {
              const color = pct < 0 ? { bg: '#1a0f00' } : getHeatColor(pct)
              return (
                <div key={day} className="aspect-square rounded-md flex items-center justify-center text-xs font-bold relative"
                  style={{ background: pct < 0 ? '#1a0f00' : color.bg }}>
                  {pct === 100 && <span className="absolute text-xs">👑</span>}
                  {pct < 0 ? (
                    <span className="text-amber-900 text-xs">{day}</span>
                  ) : (
                    <span className="text-yellow-100 opacity-70 text-xs">{day}</span>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {HEAT_MAP_COLORS.map((c, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-sm" style={{ background: c.bg }} />
                <span className="text-xs text-amber-600">{c.label}{c.crown ? ' 👑' : ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

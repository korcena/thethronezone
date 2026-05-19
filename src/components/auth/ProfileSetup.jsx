import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'

const AVATAR_OPTIONS = ['💩', '🚽', '👑', '🪄', '🏆', '🌟', '💎', '🔥', '⚔️', '🛡️', '🎖️', '🏰']

export default function ProfileSetup() {
  const { user, refreshProfile } = useAuth()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [avatar, setAvatar] = useState('💩')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!username.trim() || !displayName.trim()) return
    setLoading(true)
    try {
      const { error } = await supabase.from('users').upsert({
        id: user.id,
        username: username.trim().toLowerCase(),
        display_name: displayName.trim(),
        avatar_emoji: avatar,
        xp: 0,
        level: 1,
        streak_count: 0,
        streak_freezes_remaining: 1,
        created_at: new Date().toISOString(),
      })
      if (error) throw error
      await refreshProfile()
      toast.success('Welcome to the Throne Zone! 👑')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #1a0f00 0%, #2d1a00 50%, #1a0f00 100%)' }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="text-6xl mb-3">{avatar}</div>
          <h1 className="text-2xl font-black text-yellow-300">Set Up Your Royal Profile</h1>
          <p className="text-amber-500 text-sm mt-1">Choose your identity in the kingdom</p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl p-6 border border-amber-800 space-y-5" style={{ background: '#2d1a00' }}>
          <div>
            <label className="block text-xs font-semibold text-amber-400 mb-2 uppercase tracking-wide">Choose Your Royal Crest</label>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map(emoji => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  className={`text-2xl p-2 rounded-xl transition-all ${avatar === emoji ? 'scale-110 ring-2 ring-amber-400' : 'opacity-60 hover:opacity-100'}`}
                  style={{ background: avatar === emoji ? '#92400E' : '#1a0f00' }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">Username</label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
              placeholder="royalpooper123"
              maxLength={20}
              pattern="[a-zA-Z0-9_]+"
              className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
              style={{ background: '#1a0f00' }}
            />
            <p className="text-amber-700 text-xs mt-1">Letters, numbers, underscores only</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              required
              placeholder="Lord Flushington"
              maxLength={30}
              className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
              style={{ background: '#1a0f00' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !username || !displayName}
            className="w-full py-3.5 rounded-xl font-black text-base text-yellow-900 transition-all disabled:opacity-50 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)', boxShadow: '0 4px 15px rgba(245,158,11,0.4)' }}
          >
            {loading ? '...' : '👑 Claim My Throne'}
          </button>
        </form>
      </div>
    </div>
  )
}

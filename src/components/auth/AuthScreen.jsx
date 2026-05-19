import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'

export default function AuthScreen() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        toast.success('Account created! Set up your profile.')
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #1a0f00 0%, #2d1a00 50%, #1a0f00 100%)' }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-7xl mb-4 animate-float">💩</div>
          <h1 className="text-3xl font-black text-yellow-300 mb-1">The Throne Zone</h1>
          <p className="text-amber-400 text-sm font-medium">"Every deposit counts."</p>
        </div>

        <div className="rounded-2xl p-6 border border-amber-800" style={{ background: '#2d1a00' }}>
          <div className="flex rounded-xl overflow-hidden mb-6 border border-amber-800">
            <button
              onClick={() => setMode('login')}
              className={`flex-1 py-2.5 text-sm font-bold transition-all ${mode === 'login' ? 'bg-amber-600 text-yellow-100' : 'text-amber-500 hover:text-amber-300'}`}
            >
              Login
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-2.5 text-sm font-bold transition-all ${mode === 'signup' ? 'bg-amber-600 text-yellow-100' : 'text-amber-500 hover:text-amber-300'}`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
                className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
                style={{ background: '#1a0f00' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase tracking-wide">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                minLength={6}
                className="w-full rounded-xl px-4 py-3 text-sm text-yellow-100 placeholder-amber-700 border border-amber-800 focus:border-amber-500 focus:outline-none"
                style={{ background: '#1a0f00' }}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl font-black text-base text-yellow-900 transition-all disabled:opacity-50 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)', boxShadow: '0 4px 15px rgba(245,158,11,0.4)' }}
            >
              {loading ? '...' : mode === 'login' ? '👑 Enter the Throne Zone' : '💩 Join the Kingdom'}
            </button>
          </form>
        </div>

        <p className="text-center text-amber-700 text-xs mt-4">
          {mode === 'login' ? "No account? " : "Already have one? "}
          <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="text-amber-400 font-bold">
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </button>
        </p>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'
import AuthScreen from './components/auth/AuthScreen'
import ProfileSetup from './components/auth/ProfileSetup'
import BottomNav from './components/layout/BottomNav'
import HomeScreen from './components/home/HomeScreen'
import GroupsScreen from './components/groups/GroupsScreen'
import AchievementsScreen from './components/achievements/AchievementsScreen'
import ProfileScreen from './components/profile/ProfileScreen'

function AppContent() {
  const { session, profile, loading } = useAuth()
  const [activeTab, setActiveTab] = useState('home')

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#1a0f00' }}>
        <div className="text-center">
          <div className="text-6xl animate-bounce mb-4">💩</div>
          <p className="text-amber-500 font-bold">Loading the Throne Zone...</p>
        </div>
      </div>
    )
  }

  if (!session) return <AuthScreen />
  if (!profile) return <ProfileSetup />

  const screens = {
    home: <HomeScreen />,
    groups: <GroupsScreen />,
    achievements: <AchievementsScreen />,
    profile: <ProfileScreen />,
  }

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto relative" style={{ background: '#1a0f00' }}>
      {screens[activeTab]}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-center"
        toastOptions={{
          style: { background: '#2d1a00', color: '#FDE68A', border: '1px solid #8B4513' },
          duration: 2500,
        }}
      />
      <AppContent />
    </AuthProvider>
  )
}

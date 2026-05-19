export default function BottomNav({ activeTab, setActiveTab }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: '💩' },
    { id: 'groups', label: 'Groups', icon: '👥' },
    { id: 'achievements', label: 'Medals', icon: '🏆' },
    { id: 'profile', label: 'Profile', icon: '👤' },
  ]

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 flex border-t border-amber-800 z-50"
      style={{ background: '#1a0700', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`flex-1 flex flex-col items-center py-2.5 gap-0.5 transition-all ${activeTab === tab.id ? 'text-yellow-300' : 'text-amber-700'}`}
        >
          <span className={`text-2xl transition-transform ${activeTab === tab.id ? 'scale-110' : ''}`}>{tab.icon}</span>
          <span className={`text-xs font-semibold ${activeTab === tab.id ? 'text-yellow-300' : 'text-amber-700'}`}>{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}

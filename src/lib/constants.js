export const BADGE_TYPES = {
  STREAK_5: { id: 'streak_5', name: 'Knight of the Throne', emoji: '⚔️', days: 5, description: '5-day streak' },
  STREAK_10: { id: 'streak_10', name: 'Baron of Bowels', emoji: '🏰', days: 10, description: '10-day streak' },
  STREAK_25: { id: 'streak_25', name: 'Duke of Deposits', emoji: '🎖️', days: 25, description: '25-day streak' },
  STREAK_50: { id: 'streak_50', name: 'Count Flush', emoji: '🌊', days: 50, description: '50-day streak' },
  STREAK_75: { id: 'streak_75', name: 'Earl of Excellence', emoji: '👑', days: 75, description: '75-day streak' },
  STREAK_100: { id: 'streak_100', name: 'Poop Royalty', emoji: '💎', days: 100, description: '100-day streak' },
}

export const LEVELS = [
  { level: 1, name: 'Peasant', minXp: 0, emoji: '🪚' },
  { level: 2, name: 'Squire', minXp: 200, emoji: '🛡️' },
  { level: 3, name: 'Knight', minXp: 400, emoji: '⚔️' },
  { level: 4, name: 'Lord', minXp: 600, emoji: '🏰' },
  { level: 5, name: 'Duke', minXp: 800, emoji: '🎖️' },
  { level: 6, name: 'King/Queen of the Throne', minXp: 1000, emoji: '👑' },
]

export const CONFIRMATION_MESSAGES = [
  'Royal Flush! 👑',
  'The throne has been honored! 🪑',
  'Deposit received! 💰',
  'His Majesty has made a deposit! 💩',
  'The kingdom rejoices! 🎉',
  'A noble contribution! 🏆',
  'The royal court is proud! ✨',
  'Another glorious deposit! 🌟',
]

export function getLevelFromXp(xp) {
  let currentLevel = LEVELS[0]
  for (const lvl of LEVELS) {
    if (xp >= lvl.minXp) currentLevel = lvl
    else break
  }
  return currentLevel
}

export function getNextLevel(xp) {
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp < LEVELS[i].minXp) return LEVELS[i]
  }
  return null
}

export function getXpProgress(xp) {
  const current = getLevelFromXp(xp)
  const next = getNextLevel(xp)
  if (!next) return { progress: 100, xpInLevel: 0, xpNeeded: 0 }
  const xpInLevel = xp - current.minXp
  const xpNeeded = next.minXp - current.minXp
  return { progress: Math.round((xpInLevel / xpNeeded) * 100), xpInLevel, xpNeeded }
}

export function getStreakBadge(streakCount) {
  const milestones = [5, 10, 25, 50, 75, 100]
  return milestones.filter(m => streakCount >= m)
}

export const DAILY_CHALLENGES = [
  { text: 'Poop before 9am 🌅', xp: 30 },
  { text: 'Log 2 poops today 💪', xp: 30 },
  { text: 'Poop after 8pm 🌙', xp: 30 },
  { text: 'Log a poop on your lunch break 🍽️', xp: 30 },
  { text: 'Be the first in your group to poop today 🥇', xp: 30 },
  { text: 'Poop between 10am and noon ☀️', xp: 30 },
  { text: 'Log 3 poops today 🏆', xp: 30 },
]

export const HEAT_MAP_COLORS = [
  { threshold: 0, bg: '#374151', label: '0%' },
  { threshold: 1, bg: '#7C3B1E', label: '1-24%' },
  { threshold: 25, bg: '#92400E', label: '25-49%' },
  { threshold: 50, bg: '#B45309', label: '50-74%' },
  { threshold: 75, bg: '#D97706', label: '75-99%' },
  { threshold: 100, bg: '#F59E0B', label: '100%', crown: true },
]

export function getHeatColor(pct) {
  if (pct === 100) return HEAT_MAP_COLORS[5]
  if (pct >= 75) return HEAT_MAP_COLORS[4]
  if (pct >= 50) return HEAT_MAP_COLORS[3]
  if (pct >= 25) return HEAT_MAP_COLORS[2]
  if (pct >= 1) return HEAT_MAP_COLORS[1]
  return HEAT_MAP_COLORS[0]
}

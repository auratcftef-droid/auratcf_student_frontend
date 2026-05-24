"use client"

import { apiClient } from "@/lib/api-client"

// Unified cache configuration
const UNIFIED_DASHBOARD_CACHE_KEY = "unified_dashboard_v1"
const UNIFIED_ACHIEVEMENTS_CACHE_KEY = "unified_achievements_v1"
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes for dashboard
const ACHIEVEMENTS_CACHE_TTL = 3 * 60 * 1000 // 3 minutes for achievements (more frequent updates)

// Event types for cache invalidation
export const CACHE_INVALIDATION_EVENTS = {
  ACHIEVEMENT_UNLOCKED: 'achievement-unlocked',
  TEST_COMPLETED: 'test-completed',
  LESSON_COMPLETED: 'lesson-completed',
  COURSE_ENROLLED: 'course-enrolled',
  SESSION_JOINED: 'session-joined',
  XP_AWARDED: 'xp-awarded'
} as const

// Error types
export interface DashboardError {
  type: 'TIMEOUT' | 'NETWORK' | 'SERVER' | 'UNKNOWN'
  message: string
  recoverable: boolean
}

// Cache interface
interface CacheEntry<T> {
  data: T
  timestamp: number
  version: number
}

interface CacheReadResult<T> {
  data: T
  timestamp: number
  isFresh: boolean
}

let cacheVersion = 0

// Helper to read from cache
function readCacheEntry<T>(key: string, userId: string | undefined): CacheReadResult<T> | null {
  try {
    if (typeof window === "undefined" || !userId) return null
    const raw = localStorage.getItem(`${key}_${userId}`)
    if (!raw) return null
    const parsed: CacheEntry<T> = JSON.parse(raw)
    if (!parsed?.timestamp) return null
    const ttl = key.includes('achievements') ? ACHIEVEMENTS_CACHE_TTL : CACHE_TTL
    const age = Date.now() - parsed.timestamp
    return {
      data: parsed.data,
      timestamp: parsed.timestamp,
      isFresh: age <= ttl,
    }
  } catch { return null }
}

// Helper to write to cache
function writeCache<T>(key: string, userId: string | undefined, data: T) {
  try {
    if (typeof window === "undefined" || !userId) return
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      version: ++cacheVersion
    }
    localStorage.setItem(`${key}_${userId}`, JSON.stringify(entry))
  } catch { /* ignore quota errors */ }
}

// Helper to clear cache
export function clearDashboardCache(userId: string | undefined) {
  if (typeof window === "undefined" || !userId) return
  localStorage.removeItem(`${UNIFIED_DASHBOARD_CACHE_KEY}_${userId}`)
  localStorage.removeItem(`${UNIFIED_ACHIEVEMENTS_CACHE_KEY}_${userId}`)
  cacheVersion++
}

// Helper to clear specific cache type
export function clearCacheByType(type: 'dashboard' | 'achievements' | 'courses', userId: string | undefined) {
  if (typeof window === "undefined" || !userId) return
  switch (type) {
    case 'dashboard':
      localStorage.removeItem(`${UNIFIED_DASHBOARD_CACHE_KEY}_${userId}`)
      break
    case 'achievements':
      localStorage.removeItem(`${UNIFIED_ACHIEVEMENTS_CACHE_KEY}_${userId}`)
      break
    case 'courses':
      localStorage.removeItem(`course_explorer_enrolled_v3_${userId}`)
      break
  }
}

// Fetch result type
export interface FetchResult<T> {
  success: boolean
  data?: T
  error?: DashboardError
  fromCache?: boolean
}

// Dashboard data interface
export interface DashboardData {
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    subscriptionTier: string
    profileImage: string | null
    createdAt: string
    country: string
    totalXP: number
    weeklyXP: number
    monthlyXP: number
  }
  analytics: {
    weeklyProgress: number
    improvementRate: number
    studyStreak: number
    completedTests: number
    averageScore: number
    timeStudied: string
    weakAreas: string[]
    strongAreas: string[]
    nextRecommendations: Array<{
      id: string
      title: string
      type: string
      difficulty: string
      time: string
      description: string
    }>
    learningProfile: any
  }
  studySession: any
  daysOnPlatform: number
  regionalTime: any
  learningProfile: any
  subscriptionUsage: any
}

// Achievements data interface
export interface AchievementsData {
  achievements: Array<{
    id: string
    title: string
    description: string
    icon: string
    points: number
    earnedAt?: string | null
    progress?: number
    isCompleted?: boolean
    isLocked?: boolean
    category?: string
  }>
  recentAchievements: Array<{
    id: string
    title: string
    description: string
    icon: string
    points: number
    earnedAt: string
    category?: string
  }>
  totalXP: number
  nextMilestone: {
    name: string
    progress: number
    target: number
  }
}

// Unified Dashboard Data Service
export class DashboardDataService {
  // Shared in-flight promises — concurrent callers (snapshot + smart-dashboard) get the
  // SAME promise so only one HTTP request is made and neither call is ever aborted.
  private static pendingDashboard: Map<string, Promise<FetchResult<DashboardData>>> = new Map()
  private static pendingAchievements: Map<string, Promise<FetchResult<AchievementsData>>> = new Map()

  static getCachedDashboard(userId: string) {
    return readCacheEntry<DashboardData>(UNIFIED_DASHBOARD_CACHE_KEY, userId)
  }

  static getCachedAchievements(userId: string) {
    return readCacheEntry<AchievementsData>(UNIFIED_ACHIEVEMENTS_CACHE_KEY, userId)
  }

  // Fetch dashboard data with unified caching + request deduplication
  static async fetchDashboardData(
    userId: string,
    forceRefresh = false
  ): Promise<FetchResult<DashboardData>> {
    // Serve from cache immediately (SWR)
    if (!forceRefresh) {
      const cached = this.getCachedDashboard(userId)
      if (cached?.isFresh) return { success: true, data: cached.data, fromCache: true }
    }

    // Deduplicate: if already fetching, return the same promise
    if (!forceRefresh && this.pendingDashboard.has(userId)) {
      return this.pendingDashboard.get(userId)!
    }

    const promise = this._fetchDashboard(userId)
    this.pendingDashboard.set(userId, promise)
    promise.finally(() => this.pendingDashboard.delete(userId))
    return promise
  }

  private static async _fetchDashboard(userId: string): Promise<FetchResult<DashboardData>> {
    try {
      const response = await apiClient.get('/home/dashboard', { timeout: 30000 })

      // apiClient returns { success: false, error: { code: 'ERR_CANCELED' } } for aborted requests
      if ((response as any)?.error?.code === 'ERR_CANCELED') {
        const cached = this.getCachedDashboard(userId)
        if (cached) return { success: true, data: cached.data, fromCache: true }
        return { success: false, error: { type: 'TIMEOUT', message: 'Request was canceled.', recoverable: true } }
      }

      if (response.success && response.data) {
        const data = response.data as unknown as DashboardData
        writeCache(UNIFIED_DASHBOARD_CACHE_KEY, userId, data)
        return { success: true, data }
      }

      // Non-success response (4xx/5xx) — try stale cache before failing
      const cached = this.getCachedDashboard(userId)
      if (cached) return { success: true, data: cached.data, fromCache: true }

      return { success: false, error: { type: 'SERVER', message: 'Failed to load dashboard data.', recoverable: true } }
    } catch (err: any) {
      const cached = this.getCachedDashboard(userId)
      if (cached) return { success: true, data: cached.data, fromCache: true }

      if (err.code === 'ECONNABORTED') {
        return { success: false, error: { type: 'TIMEOUT', message: 'Request timed out.', recoverable: true } }
      }
      if (!err.response) {
        return { success: false, error: { type: 'NETWORK', message: 'Cannot reach server.', recoverable: true } }
      }
      return { success: false, error: { type: 'SERVER', message: 'Server error.', recoverable: true } }
    }
  }

  // Fetch achievements with unified caching + request deduplication
  static async fetchAchievements(
    userId: string,
    forceRefresh = false
  ): Promise<FetchResult<AchievementsData>> {
    if (!forceRefresh) {
      const cached = this.getCachedAchievements(userId)
      if (cached?.isFresh) return { success: true, data: cached.data, fromCache: true }
    }

    if (!forceRefresh && this.pendingAchievements.has(userId)) {
      return this.pendingAchievements.get(userId)!
    }

    const promise = this._fetchAchievements(userId)
    this.pendingAchievements.set(userId, promise)
    promise.finally(() => this.pendingAchievements.delete(userId))
    return promise
  }

  private static async _fetchAchievements(userId: string): Promise<FetchResult<AchievementsData>> {
    try {
      const response = await apiClient.get('/achievements', { timeout: 15000 })

      if (response.success && response.data) {
        const raw = response.data as unknown
        const list: any[] = Array.isArray(raw) ? raw : (raw as any)?.achievements ?? []
        const normalizedList = list.map((achievement: any) => ({
          id: String(achievement.id),
          title: String(achievement.title || achievement.name || ''),
          description: String(achievement.description || ''),
          icon: String(achievement.icon || ''),
          points: Number(achievement.points ?? achievement.xpReward ?? 0) || 0,
          earnedAt: achievement.earnedAt || achievement.unlockedAt || null,
          progress: Number(achievement.progress ?? 0) || 0,
          isCompleted: Boolean(achievement.isCompleted ?? achievement.isUnlocked),
          isLocked: Boolean(achievement.isLocked ?? !(achievement.isCompleted ?? achievement.isUnlocked)),
          category: achievement.category || undefined,
        }))
        const data: AchievementsData = {
          achievements: normalizedList,
          recentAchievements: normalizedList
            .filter((a: any) => a.isCompleted && a.earnedAt)
            .sort((a: any, b: any) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
            .slice(0, 5),
          totalXP: normalizedList.reduce((sum: number, a: any) => sum + (Number(a.points) || 0), 0),
          nextMilestone: { name: '', progress: 0, target: 0 }
        }
        writeCache(UNIFIED_ACHIEVEMENTS_CACHE_KEY, userId, data)
        return { success: true, data }
      }

      const cached = this.getCachedAchievements(userId)
      if (cached) return { success: true, data: cached.data, fromCache: true }

      return { success: false, error: { type: 'SERVER', message: 'Failed to load achievements', recoverable: true } }
    } catch (err: any) {
      const cached = this.getCachedAchievements(userId)
      if (cached) return { success: true, data: cached.data, fromCache: true }

      return { success: false, error: { type: 'NETWORK', message: 'Failed to load achievements', recoverable: true } }
    }
  }

  // Invalidate cache on specific events
  static invalidateOnEvent(event: keyof typeof CACHE_INVALIDATION_EVENTS, userId: string) {
    switch (event) {
      case 'ACHIEVEMENT_UNLOCKED':
        clearCacheByType('achievements', userId)
        break
      case 'TEST_COMPLETED':
      case 'LESSON_COMPLETED':
      case 'XP_AWARDED':
        clearDashboardCache(userId)
        break
      case 'COURSE_ENROLLED':
        clearCacheByType('courses', userId)
        break
      case 'SESSION_JOINED':
        clearDashboardCache(userId)
        break
    }
  }
}

// SWR (Stale-While-Revalidate) hook for dashboard data
export function useDashboardDataSWR(userId: string | undefined) {
  // This is a utility function that components can use
  // It returns cached data immediately, then fetches fresh data in background
  return {
    getCached: () => {
      if (!userId) return null
      return DashboardDataService.getCachedDashboard(userId)?.data ?? null
    },
    refresh: async () => {
      if (!userId) return null
      const result = await DashboardDataService.fetchDashboardData(userId, true)
      return result.success ? result.data : null
    }
  }
}

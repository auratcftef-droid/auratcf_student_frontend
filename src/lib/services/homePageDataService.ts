"use client"

import { apiClient } from "@/lib/api-client"
import { liveSessionService, type LiveSession } from "@/lib/services/liveSessionService"

const HOME_COURSES_CACHE_KEY = "home_continue_courses_v1"
const HOME_LIVE_CACHE_KEY = "home_live_sessions_v1"
const COURSES_CACHE_TTL = 3 * 60 * 1000
const LIVE_CACHE_TTL = 60 * 1000

interface CacheEntry<T> {
  data: T
  timestamp: number
}

interface CacheReadResult<T> {
  data: T
  timestamp: number
  isFresh: boolean
}

export interface ContinueCourse {
  id: string
  title: string
  description: string
  category: string | null
  level: string | null
  thumbnail?: string
  enrollmentStatus?: string
  progress: {
    percentage: number
    completedLessons: number
    totalLessons: number
  }
}

export interface HomeLiveSessionsData {
  active: LiveSession[]
  recent: LiveSession[]
}

export interface HomeFetchResult<T> {
  success: boolean
  data?: T
  fromCache?: boolean
}

function readCacheEntry<T>(key: string, scope: string | undefined, ttl: number): CacheReadResult<T> | null {
  try {
    if (typeof window === "undefined" || !scope) return null
    const raw = localStorage.getItem(`${key}_${scope}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEntry<T>
    if (!parsed?.timestamp) return null
    const age = Date.now() - parsed.timestamp
    return {
      data: parsed.data,
      timestamp: parsed.timestamp,
      isFresh: age <= ttl,
    }
  } catch {
    return null
  }
}

function writeCache<T>(key: string, scope: string | undefined, data: T) {
  try {
    if (typeof window === "undefined" || !scope) return
    localStorage.setItem(
      `${key}_${scope}`,
      JSON.stringify({
        data,
        timestamp: Date.now(),
      } satisfies CacheEntry<T>)
    )
  } catch {
    // Ignore storage failures.
  }
}

function normalizeCourses(apiResponse: any): ContinueCourse[] {
  const rawList = Array.isArray(apiResponse?.data)
    ? apiResponse.data
    : Array.isArray(apiResponse?.data?.courses)
      ? apiResponse.data.courses
      : Array.isArray(apiResponse?.courses)
        ? apiResponse.courses
        : []

  return rawList
    .filter((course: any) => course?.id && course?.title)
    .map((course: any) => ({
      id: String(course.id),
      title: String(course.title),
      description: String(course.description || ""),
      category: course.category ?? null,
      level: course.level ?? null,
      thumbnail: course.thumbnail || undefined,
      enrollmentStatus: course.enrollmentStatus || course.status || "ACTIVE",
      progress: {
        percentage: Number(
          course.progress?.percentage ??
          course.userProgress?.progressPercentage ??
          course.enrollmentProgress ??
          0
        ) || 0,
        completedLessons: Number(course.progress?.completedLessons ?? 0) || 0,
        totalLessons: Number(course.progress?.totalLessons ?? course._count?.lessons_data ?? 0) || 0,
      },
    }))
}

function normalizeLiveSessions(activeResponse: any, recentResponse: any): HomeLiveSessionsData {
  const active = Array.isArray(activeResponse?.data) ? activeResponse.data : []
  const recent = Array.isArray(recentResponse?.data) ? recentResponse.data : []

  return {
    active: active.filter((session: any) => session?.status === "LIVE" || session?.status === "SCHEDULED"),
    recent: recent.filter((session: any) => session?.status === "COMPLETED"),
  }
}

export class HomePageDataService {
  private static pendingCourses = new Map<string, Promise<HomeFetchResult<ContinueCourse[]>>>()
  private static pendingLive = new Map<string, Promise<HomeFetchResult<HomeLiveSessionsData>>>()

  static getCachedContinueCourses(userId: string) {
    return readCacheEntry<ContinueCourse[]>(HOME_COURSES_CACHE_KEY, userId, COURSES_CACHE_TTL)
  }

  static getCachedLiveSessions(userId: string) {
    return readCacheEntry<HomeLiveSessionsData>(HOME_LIVE_CACHE_KEY, userId, LIVE_CACHE_TTL)
  }

  static async fetchContinueCourses(userId: string, forceRefresh = false): Promise<HomeFetchResult<ContinueCourse[]>> {
    if (!forceRefresh) {
      const cached = this.getCachedContinueCourses(userId)
      if (cached?.isFresh) return { success: true, data: cached.data, fromCache: true }
    }

    if (!forceRefresh && this.pendingCourses.has(userId)) {
      return this.pendingCourses.get(userId)!
    }

    const promise = this._fetchContinueCourses(userId)
    this.pendingCourses.set(userId, promise)
    promise.finally(() => this.pendingCourses.delete(userId))
    return promise
  }

  private static async _fetchContinueCourses(userId: string): Promise<HomeFetchResult<ContinueCourse[]>> {
    try {
      const apiResponse = await apiClient.get("/courses/enrolled?limit=8", { timeout: 15000 })
      if (apiResponse.success) {
        const data = normalizeCourses(apiResponse)
        writeCache(HOME_COURSES_CACHE_KEY, userId, data)
        return { success: true, data }
      }
    } catch (error) {
      console.error("Failed to fetch continue courses:", error)
    }

    const cached = this.getCachedContinueCourses(userId)
    if (cached) return { success: true, data: cached.data, fromCache: true }
    return { success: false }
  }

  static async fetchHomeLiveSessions(userId: string, forceRefresh = false): Promise<HomeFetchResult<HomeLiveSessionsData>> {
    if (!forceRefresh) {
      const cached = this.getCachedLiveSessions(userId)
      if (cached?.isFresh) return { success: true, data: cached.data, fromCache: true }
    }

    if (!forceRefresh && this.pendingLive.has(userId)) {
      return this.pendingLive.get(userId)!
    }

    const promise = this._fetchHomeLiveSessions(userId)
    this.pendingLive.set(userId, promise)
    promise.finally(() => this.pendingLive.delete(userId))
    return promise
  }

  private static async _fetchHomeLiveSessions(userId: string): Promise<HomeFetchResult<HomeLiveSessionsData>> {
    try {
      const [activeResponse, recentResponse] = await Promise.all([
        liveSessionService.getAllSessions(
          { page: 1, limit: 6, sortBy: "date", sortOrder: "asc" },
          { status: "LIVE,SCHEDULED" }
        ),
        liveSessionService.getAllSessions(
          { page: 1, limit: 3, sortBy: "date", sortOrder: "desc" },
          { status: "COMPLETED" }
        ),
      ])

      if (activeResponse.success || recentResponse.success) {
        const data = normalizeLiveSessions(activeResponse, recentResponse)
        writeCache(HOME_LIVE_CACHE_KEY, userId, data)
        return { success: true, data }
      }
    } catch (error) {
      console.error("Failed to fetch live sessions:", error)
    }

    const cached = this.getCachedLiveSessions(userId)
    if (cached) return { success: true, data: cached.data, fromCache: true }
    return { success: false }
  }

  static clearContinueCoursesCache(userId: string | undefined) {
    if (typeof window === "undefined" || !userId) return
    localStorage.removeItem(`${HOME_COURSES_CACHE_KEY}_${userId}`)
  }

  static clearLiveSessionsCache(userId: string | undefined) {
    if (typeof window === "undefined" || !userId) return
    localStorage.removeItem(`${HOME_LIVE_CACHE_KEY}_${userId}`)
  }
}

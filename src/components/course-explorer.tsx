"use client"

import { useMemo, useState, useEffect, useRef } from "react"
import { BookOpen, ArrowRight, Play } from "lucide-react"
import Link from "next/link"
import { useLang } from "./language-provider"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { useAuth } from "@/contexts/AuthContext"
import { usePusher } from "@/hooks/usePusher"
import { HomePageDataService, type ContinueCourse } from "@/lib/services/homePageDataService"

export default function CourseExplorer() {
  const { lang } = useLang()
  const { isAuthenticated, user, loading: authLoading } = useAuth()
  const { pusher, isConnected } = usePusher()
  const [courses, setCourses] = useState<ContinueCourse[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const courseChannelRef = useRef<any>(null)
  const inFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const hasCachedDataRef = useRef(false)

  useEffect(() => () => { mountedRef.current = false }, [])

  const clearCache = (uid: string) => {
    HomePageDataService.clearContinueCoursesCache(uid)
    hasCachedDataRef.current = false
  }

  const fetchCourses = async (forceRefresh = false) => {
    if (inFlightRef.current) return
    if (!user?.id) return
    inFlightRef.current = true
    const uid = user.id

    try {
      const result = await HomePageDataService.fetchContinueCourses(uid, forceRefresh)
      if (!mountedRef.current) return

      if (result.success && result.data) {
        hasCachedDataRef.current = true
        setCourses(result.data)
        setFetchError(false)
      } else if (!hasCachedDataRef.current) {
        setFetchError(true)
      }
    } catch (err) {
      console.error('Courses fetch error:', err)
      if (courses === null && !hasCachedDataRef.current && mountedRef.current) {
        setFetchError(true)
      }
    } finally {
      inFlightRef.current = false
      if (mountedRef.current) setLoading(false)
    }
  }

  // Single Pusher subscription for all course events

  useEffect(() => {
    if (authLoading) return
    if (!isAuthenticated || !user) {
      setLoading(false)
      return
    }
    const cached = HomePageDataService.getCachedContinueCourses(user.id)
    if (cached?.data) {
      hasCachedDataRef.current = true
      setCourses(cached.data)
      setLoading(false)
    }
    fetchCourses(Boolean(cached?.data))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id, authLoading])

  useEffect(() => {
    if (!pusher || !isConnected || !user?.id) return
    const channelName = `private-${user.id}`
    const channel = pusher.subscribe(channelName)
    courseChannelRef.current = channel
    const onEnroll = () => { clearCache(user.id); fetchCourses(true) }
    const onProgress = () => { clearCache(user.id); fetchCourses(true) }
    channel.bind('course-enrolled', onEnroll)
    channel.bind('course-progress-updated', onProgress)
    return () => {
      channel.unbind('course-enrolled', onEnroll)
      channel.unbind('course-progress-updated', onProgress)
      pusher.unsubscribe(channelName)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pusher, isConnected, user?.id])

  const inProgressCourses: ContinueCourse[] = useMemo(() => {
    if (!courses) return []
    return courses.filter((course: any) => {
      const status = String(course.enrollmentStatus || course.status || 'ACTIVE').toUpperCase()
      if (status === 'COMPLETED' || status === 'CANCELLED' || status === 'ARCHIVED') return false
      const percentage = Number(course.progress?.percentage ?? 0) || 0
      const completedLessons = Number(course.progress?.completedLessons ?? 0) || 0
      return percentage > 0 || completedLessons > 0
    })
  }, [courses])

  const handleRetry = () => {
    setFetchError(false)
    setLoading(true)
    fetchCourses()
  }

  if (!isAuthenticated) {
    return null
  }

  return (
    <section id="cours" aria-labelledby="continuer-title" className="py-10">
      <div className="flex items-end justify-between mb-6 gap-4">
        <div>
          <h2
            id="continuer-title"
            className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground"
          >
            {lang === "fr" ? "Continuer les parcours" : "Continue learning"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {lang === "fr"
              ? "Reprenez où vous vous êtes arrêté"
              : "Pick up where you left off"}
          </p>
        </div>
        <Link
          href="/cours"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-foreground/80 border-b border-transparent hover:border-foreground/40 transition-colors"
        >
          {lang === "fr" ? "Voir tout" : "View all"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading && courses === null ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="overflow-hidden border-border/60">
              <div className="h-36 bg-muted/60 animate-pulse" />
              <CardContent className="p-5 space-y-3">
                <div className="h-3 w-16 bg-muted/80 rounded animate-pulse" />
                <div className="h-4 bg-muted/80 rounded animate-pulse" />
                <div className="h-3 w-2/3 bg-muted/60 rounded animate-pulse" />
                <div className="h-1.5 w-full bg-muted/60 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : fetchError ? (
        <Card className="border-border/60 border-dashed">
          <CardContent className="py-14 px-6 flex flex-col items-center text-center">
            <div className="size-12 rounded-full bg-muted/60 flex items-center justify-center mb-4">
              <BookOpen className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {lang === "fr" ? "Impossible de charger vos cours" : "Could not load courses"}
            </h3>
            <button
              onClick={handleRetry}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors"
            >
              {lang === "fr" ? "Réessayer" : "Retry"}
            </button>
          </CardContent>
        </Card>
      ) : inProgressCourses.length === 0 && courses !== null ? (
        <Card className="border-border/60 border-dashed">
          <CardContent className="py-14 px-6 flex flex-col items-center text-center">
            <div className="size-12 rounded-full bg-muted/60 flex items-center justify-center mb-4">
              <BookOpen className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {lang === "fr" ? "Aucun parcours en cours" : "No active courses"}
            </h3>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">
              {lang === "fr"
                ? "Commencez un parcours pour le retrouver ici la prochaine fois."
                : "Start a course to see it here next time."}
            </p>
            <Link
              href="/cours"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-foreground text-background text-sm font-medium hover:bg-foreground/90 transition-colors"
            >
              {lang === "fr" ? "Explorer les cours" : "Browse courses"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {inProgressCourses.map((course) => {
            const progressPercentage = Number(
              course.progress?.percentage ??
              (course as any).userProgress?.progressPercentage ??
              (course as any).enrollmentProgress ??
              0
            ) || 0
            const totalLessons = course.progress?.totalLessons || 0
            const completedLessons = course.progress?.completedLessons || 0

            return (
              <Link key={course.id} href={`/cours/${course.id}`} className="group">
                <Card className="overflow-hidden h-full flex flex-col border-border/60 hover:border-border transition-colors">
                  <div className="relative h-36 w-full overflow-hidden bg-muted/60">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BookOpen className="h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
                      </div>
                    )}
                  </div>
                  <CardContent className="p-5 flex-1 flex flex-col">
                    <div className="flex-1">
                      {course.category && (
                        <Badge variant="outline" className="mb-2.5 text-[10px] font-medium uppercase tracking-wide border-border/60 text-muted-foreground">
                          {course.category}
                        </Badge>
                      )}

                      <h3 className="font-semibold text-[15px] leading-snug mb-1.5 text-foreground line-clamp-2">
                        {course.title}
                      </h3>

                      {course.description && (
                        <p className="text-xs text-muted-foreground mb-4 line-clamp-2 leading-relaxed">
                          {course.description}
                        </p>
                      )}

                      <div className="space-y-1.5 mb-4">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">
                            {completedLessons}/{totalLessons} {lang === "fr" ? "leçons" : "lessons"}
                          </span>
                          <span className="font-medium text-foreground tabular-nums">
                            {Math.round(progressPercentage)}%
                          </span>
                        </div>
                        <Progress value={progressPercentage} className="h-1" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm font-medium text-foreground border-t border-border/60 pt-3 -mx-5 px-5 -mb-5 pb-3 group-hover:bg-muted/40 transition-colors">
                      <span className="inline-flex items-center gap-1.5">
                        <Play className="h-3.5 w-3.5" strokeWidth={2} />
                        {lang === "fr" ? "Continuer" : "Continue"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

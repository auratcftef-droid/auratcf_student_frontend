"use client"

import { useState, useEffect, useRef, useCallback, use } from "react"
import { useParams, useRouter } from "next/navigation"
import { useAuth } from '@/contexts/AuthContext'
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import UniversalContentViewer from "@/components/universal-content-viewer"
import { detectContentType } from "@/lib/content-type-utils"
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SkipBack,
  SkipForward,
  Settings,
  Download,
  Share2,
  BookOpen,
  Brain,
  MessageSquare,
  Star,
  Clock,
  Users,
  ArrowLeft,
  Send,
  Sparkles,
  Lightbulb,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  Bot,
  User,
  Copy,
  CheckCircle2,
  Zap,
  FileText,
  HelpCircle,
  X,
  CheckCircle,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Globe
} from "lucide-react"
import { useLang } from "@/components/language-provider"
import { apiClient } from "@/lib/api-client"
import { type Course } from "@/components/course-data"
import { toast } from "sonner"
import Image from "next/image"
import { usePusher } from "@/hooks/usePusher"

// Resolution Dropdown Component
function ResolutionDropdown({
  resolutions,
  selectedResolution,
  onSelect
}: {
  resolutions: Array<{ label: string, value: string, url: string }>,
  selectedResolution: string,
  onSelect: (value: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        className="text-white hover:bg-white/10 h-8 w-8 rounded-full flex items-center justify-center transition-all"
        onClick={(e) => {
          e.stopPropagation()
          setIsOpen(!isOpen)
        }}
        title={t("Résolution", "Resolution")}
      >
        <Settings className="h-4 w-4" />
      </button>
      {isOpen && (
        <div className="absolute bottom-full right-0 mb-2 bg-black/90 backdrop-blur-sm rounded-lg p-2 min-w-[120px] z-50 border border-white/10 shadow-lg">
          {resolutions.map((res) => (
            <button
              key={res.value}
              onClick={(e) => {
                e.stopPropagation()
                onSelect(res.value)
                setIsOpen(false)
              }}
              className={`w-full text-left px-3 py-2 text-sm rounded hover:bg-white/10 transition-all ${selectedResolution === res.value
                ? 'text-[#2ECC71] font-medium bg-white/5'
                : 'text-white'
                }`}
            >
              {res.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function CourseMediaPage(props?: { params?: Promise<{ courseId?: string }>, searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  // Handle Next.js 15+ async params - unwrap promises properly
  const paramsFromHook = useParams()
  const params = props?.params ? use(props.params) : (paramsFromHook as { courseId?: string })

  // Unwrap searchParams if provided (even if not used, to prevent Next.js warnings)
  if (props?.searchParams) {
    use(props.searchParams) // Unwrap to prevent async access warnings
  }

  const router = useRouter()
  const { lang } = useLang()
  const { user, isAuthenticated } = useAuth()
  const courseId = (params?.courseId || (params as any)?.courseId) as string

  // Handle case when courseId is not available
  if (!courseId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center text-white">
          <h1 className="text-2xl font-bold mb-4">Cours non trouvé</h1>
          <p className="text-white/80 mb-6">L'identifiant du cours est manquant.</p>
          <Button onClick={() => router.push('/cours')} className="bg-red-600 hover:bg-red-700">
            Retour aux cours
          </Button>
        </div>
      </div>
    )
  }

  // ALL STATE DECLARATIONS MUST BE BEFORE ANY CONDITIONAL RETURNS
  const [course, setCourse] = useState<Course | null>(null)
  const [loading, setLoading] = useState(true)
  const [videoLoading, setVideoLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentLesson, setCurrentLesson] = useState<any>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [totalDuration, setTotalDuration] = useState(0)
  const [volume, setVolume] = useState(1) // HTML5 video max volume is 1
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showControls, setShowControls] = useState(false)
  const [suggestedVideos, setSuggestedVideos] = useState<any[]>([])
  const [playbackRate, setPlaybackRate] = useState(1)
  const [selectedResolution, setSelectedResolution] = useState<string>('auto')
  const [availableResolutions, setAvailableResolutions] = useState<Array<{ label: string, value: string, url: string }>>([])
  const [bufferedRanges, setBufferedRanges] = useState<number>(0)
  const [isPlayPromisePending, setIsPlayPromisePending] = useState(false)
  const [playbackReady, setPlaybackReady] = useState(false)

  // AI Features
  const [aiNotes, setAiNotes] = useState<string[]>([])
  const [aiQuestions, setAiQuestions] = useState<string[]>([])
  const [aiChat, setAiChat] = useState<Array<{ type: 'user' | 'ai', message: string, timestamp: Date }>>([])
  const [chatInput, setChatInput] = useState("")
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [showAiPanel, setShowAiPanel] = useState(false)
  const [transcription, setTranscription] = useState<string>("")
  const [transcriptionSegments, setTranscriptionSegments] = useState<Array<{ timestamp: string, text: string, timeInSeconds: number }>>([])
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState<number>(-1)
  const [showTranscription, setShowTranscription] = useState(false)
  const [isTranscriptionLoading, setIsTranscriptionLoading] = useState(false)
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null)
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['main']))
  const [showNotes, setShowNotes] = useState(false)
  const transcriptionRef = useRef<HTMLDivElement>(null)
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const pusherTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Removed early returns - they violate React rules of hooks
  // Loading/error checks are now at the end of the component
  // Removed early return for !course - violates React rules of hooks

  const videoRef = useRef<HTMLVideoElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const { subscribeToTranscription } = usePusher()
  const currentTranscriptionChannel = useRef<any>(null)
  const currentVideoUrlRef = useRef<string>('')

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  // Video progress tracking
  const lessonStartTimeRef = useRef<number>(Date.now())
  const lastSavedProgressRef = useRef<number>(0)

  const saveLessonProgress = useCallback(async (progress: number, timeSpent: number) => {
    if (!currentLesson?.id || !user?.id) return

    try {
      console.log('[VIDEO] Saving lesson progress:', {
        lessonId: currentLesson.id,
        progress: Math.round(progress),
        timeSpent: Math.round(timeSpent),
        status: progress >= 100 ? 'COMPLETED' : 'IN_PROGRESS'
      })
      await apiClient.put(`/course-content/lessons/${currentLesson.id}/progress`, {
        progress: Math.round(progress),
        timeSpent: Math.round(timeSpent),
        status: progress >= 100 ? 'COMPLETED' : 'IN_PROGRESS'
      })
      console.log('[VIDEO] Lesson progress saved successfully')
    } catch (error) {
      console.error('Failed to save lesson progress:', error)
    }
  }, [currentLesson?.id, user?.id])

  // Periodically save video progress (every 10 seconds)
  useEffect(() => {
    const video = videoRef.current
    if (!video || !currentLesson?.id) return

    const interval = setInterval(() => {
      if (video.paused || video.ended) return

      const progress = (video.currentTime / video.duration) * 100
      const timeSpent = (Date.now() - lessonStartTimeRef.current) / 1000

      // Only save if progress changed significantly (more than 5%)
      if (Math.abs(progress - lastSavedProgressRef.current) > 5) {
        saveLessonProgress(progress, timeSpent)
        lastSavedProgressRef.current = progress
      }
    }, 10000)

    return () => clearInterval(interval)
  }, [currentLesson?.id, saveLessonProgress])

  // Send heartbeat to track live course viewing (every 30 seconds)
  useEffect(() => {
    if (!courseId || !user?.id) return

    // Send initial heartbeat immediately
    apiClient.post('/presence/course-heartbeat', { courseId })
      .catch(() => {/* silent fail - presence is optional */})

    // Send heartbeat every 30 seconds while on this page
    const heartbeatInterval = setInterval(() => {
      apiClient.post('/presence/course-heartbeat', { courseId })
        .catch(() => {/* silent fail */})
    }, 30000)

    return () => clearInterval(heartbeatInterval)
  }, [courseId, user?.id])

  // Save progress when video is paused or ends
  useEffect(() => {
    const video = videoRef.current
    if (!video || !currentLesson?.id) return

    const handlePause = () => {
      const progress = (video.currentTime / video.duration) * 100
      const timeSpent = (Date.now() - lessonStartTimeRef.current) / 1000
      saveLessonProgress(progress, timeSpent)
    }

    const handleEnded = () => {
      const progress = 100
      const timeSpent = (Date.now() - lessonStartTimeRef.current) / 1000
      saveLessonProgress(progress, timeSpent)
    }

    video.addEventListener('pause', handlePause)
    video.addEventListener('ended', handleEnded)

    return () => {
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handleEnded)
    }
  }, [currentLesson?.id, saveLessonProgress])

  // Parse transcription with timestamps (format: [MM:SS] text)
  const parseTranscriptionWithTimestamps = (text: string): Array<{ timestamp: string, text: string, timeInSeconds: number }> => {
    if (!text) return []

    const lines = text.split('\n').filter(line => line.trim())
    const segments: Array<{ timestamp: string, text: string, timeInSeconds: number }> = []

    for (const line of lines) {
      // Match [MM:SS] or [M:SS] format at the start of the line
      const match = line.match(/^\[(\d{1,2}):(\d{2})\]\s*(.+)$/)
      if (match) {
        const minutes = parseInt(match[1], 10)
        const seconds = parseInt(match[2], 10)
        const timeInSeconds = minutes * 60 + seconds
        const text = match[3].trim()

        segments.push({
          timestamp: `[${match[1]}:${match[2]}]`,
          text,
          timeInSeconds
        })
      }
    }

    return segments
  }

  // Update current segment based on video time
  useEffect(() => {
    const video = videoRef.current
    if (!video || transcriptionSegments.length === 0) return

    const updateCurrentSegment = () => {
      if (!video) return
      const currentTime = video.currentTime

      // Find the segment that matches the current time
      let newIndex = -1
      for (let i = transcriptionSegments.length - 1; i >= 0; i--) {
        if (currentTime >= transcriptionSegments[i].timeInSeconds) {
          newIndex = i
          break
        }
      }

      if (newIndex !== currentSegmentIndex) {
        setCurrentSegmentIndex(newIndex)

        // Scroll to current segment
        if (transcriptionRef.current && newIndex >= 0) {
          const segmentElement = transcriptionRef.current.querySelector(`[data-segment-index="${newIndex}"]`)
          if (segmentElement) {
            segmentElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        }
      }
    }

    // Update on timeupdate event
    video.addEventListener('timeupdate', updateCurrentSegment)

    // Also update when video starts playing
    video.addEventListener('play', updateCurrentSegment)

    return () => {
      video.removeEventListener('timeupdate', updateCurrentSegment)
      video.removeEventListener('play', updateCurrentSegment)
    }
  }, [transcriptionSegments, currentSegmentIndex])

  // Format time display helper
  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Fetch transcription using AssemblyAI/Deepgram library (package-based, not AI)
  // With timeout and proper loading/error states
  const fetchTranscription = async (videoUrl: string, lessonId?: string) => {
    // IMPORTANT: Clear previous transcription immediately
    setTranscription('')
    setTranscriptionSegments([])
    setTranscriptionError(null)
    setIsTranscriptionLoading(true)

    // Clear any existing polling/timeout
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
      pollingIntervalRef.current = null
    }
    if (pusherTimeoutRef.current) {
      clearTimeout(pusherTimeoutRef.current)
      pusherTimeoutRef.current = null
    }

    // Unsubscribe from previous channel if any
    if (currentTranscriptionChannel.current) {
      currentTranscriptionChannel.current.unbind_all();
      currentTranscriptionChannel.current = null;
    }

    try {
      console.log('🎤 Requesting transcription for video:', videoUrl)
      currentVideoUrlRef.current = videoUrl

      const response = await apiClient.generateTranscription(
        videoUrl,
        currentLesson?.title || '',
        course?.title || '',
        lessonId
      )

      if (response?.success) {
        const transData = response.data?.transcription || response.data;

        if (transData === 'PROCESSING') {
          console.log('⏳ Transcription is being generated. Waiting for Pusher event...');
          setIsTranscriptionLoading(true);

          // Start polling as fallback (check every 10 seconds)
          let pollCount = 0;
          const maxPolls = 30; // 30 polls * 10s = 5 minutes max

          pollingIntervalRef.current = setInterval(async () => {
            if (currentVideoUrlRef.current !== videoUrl) {
              clearInterval(pollingIntervalRef.current!)
              return;
            }

            pollCount++;
            console.log(`🔄 Polling for transcription (${pollCount}/${maxPolls})...`);

            try {
              const pollResponse = await apiClient.generateTranscription(
                videoUrl,
                currentLesson?.title || '',
                course?.title || '',
                lessonId
              );

              if (pollResponse?.success) {
                const pollData = pollResponse.data?.transcription || pollResponse.data;
                if (pollData && pollData !== 'PROCESSING' && pollData.length > 0) {
                  console.log('✅ Transcription received via polling!');
                  clearInterval(pollingIntervalRef.current!);
                  setTranscription(pollData);
                  setTranscriptionSegments(parseTranscriptionWithTimestamps(pollData));
                  setIsTranscriptionLoading(false);
                  if (currentTranscriptionChannel.current) {
                    currentTranscriptionChannel.current.unbind_all();
                    currentTranscriptionChannel.current = null;
                  }
                }
              }

              if (pollCount >= maxPolls) {
                console.warn('⚠️ Polling timeout reached');
                clearInterval(pollingIntervalRef.current!);
                setTranscriptionError(t('Délai dépassé', 'Timeout exceeded'));
                setIsTranscriptionLoading(false);
              }
            } catch (error) {
              console.error('Polling error:', error);
            }
          }, 10000); // Poll every 10 seconds

          // Listen for Pusher update with 30s timeout
          let pusherReceived = false;

          currentTranscriptionChannel.current = subscribeToTranscription(videoUrl, (completedTranscription) => {
            // CRITICAL: Ignore if we have switched to another video in the meantime
            if (currentVideoUrlRef.current !== videoUrl) {
              console.log(' Ignoring stale transcription update for old video:', videoUrl);
              return;
            }

            pusherReceived = true;
            console.log('Transcription text received via Pusher!');
            
            // Clear polling since Pusher succeeded
            if (pollingIntervalRef.current) {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
            }

            if (completedTranscription === 'READY_TO_FETCH') {
              console.log('🔄 Transcription is ready! Re-fetching from backend...');
              // Unsubscribe to avoid loop
              if (currentTranscriptionChannel.current) {
                try { currentTranscriptionChannel.current.unbind_all(); } catch(e){}
                currentTranscriptionChannel.current = null;
              }
              // Fetch the actual text
              fetchTranscription(videoUrl, lessonId);
            } else {
              setTranscription(completedTranscription);
              setTranscriptionSegments(parseTranscriptionWithTimestamps(completedTranscription));
              setIsTranscriptionLoading(false);
            }
          }, lessonId);

          // If Pusher doesn't respond in 30s, rely on polling
          pusherTimeoutRef.current = setTimeout(() => {
            if (!pusherReceived && currentVideoUrlRef.current === videoUrl) {
              console.log('⏰ Pusher timeout (30s), relying on polling fallback');
            }
          }, 30000);

          return;
        }

        // CRITICAL: Ignore if we have switched to another video in the meantime
        if (currentVideoUrlRef.current !== videoUrl) {
          console.log('🚫 Ignoring stale API response for old video:', videoUrl);
          return;
        }

        if (transData && transData.length > 0) {
          setTranscription(transData)
          setTranscriptionSegments(parseTranscriptionWithTimestamps(transData))
          setTranscriptionError(null)
        } else {
          setTranscriptionError(t(
            'La transcription est vide.',
            'Transcription is empty.'
          ))
        }
      } else {
        setTranscriptionError(t('Erreur de transcription', 'Transcription error'))
      }
    } catch (error: any) {
      console.error('❌ Transcription error:', error)
      setTranscriptionError(t('Erreur de service', 'Service error'))
    } finally {
      // Only stop loading if we're not waiting for Pusher/polling
      if (transcription !== 'PROCESSING' && !currentTranscriptionChannel.current && !pollingIntervalRef.current) {
        setIsTranscriptionLoading(false)
      }
    }
  }

  // Fetch course data
  useEffect(() => {
    const fetchCourse = async () => {
      try {
        setLoading(true)
        setError(null)
        console.log('🔍 Fetching course with ID:', courseId)

        const response = await apiClient.get(`/courses/${courseId}`)

        console.log('🔍 API Response:', response)

        if ((response as any).success && (response as any).data) {
          const courseData = (response as any).data.course || (response as any).data

          if (!courseData) {
            throw new Error('No course data in response')
          }

          // Transform backend data to match frontend Course interface
          const transformedCourse: Course = {
            id: courseData.id,
            title: courseData.title,
            titleEn: courseData.titleEn || courseData.title,
            description: courseData.description,
            descriptionEn: courseData.descriptionEn || courseData.description,
            level: courseData.level,
            requiredTier: (courseData.requiredTier || courseData.subscriptionTier || 'FREE').toLowerCase() as 'free' | 'essential' | 'premium' | 'pro',
            type: courseData.category?.toLowerCase() || 'grammar',
            // Duration is stored in minutes, format it properly
            duration: courseData.duration ? (() => {
              const durationMinutes = typeof courseData.duration === 'number' ? courseData.duration : parseInt(courseData.duration) || 0;
              // If duration is suspiciously large (likely in seconds), convert it
              if (durationMinutes > 1000) {
                // Likely stored in seconds, convert to minutes
                const actualMinutes = Math.round(durationMinutes / 60);
                return `${actualMinutes} min`;
              }
              return `${durationMinutes} min`;
            })() : '0 min',
            lessons: courseData.lessons || 1,
            progress: 0,
            image: courseData.image || "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&h=450&fit=crop&q=80",
            authorName: courseData.createdBy?.firstName + ' ' + courseData.createdBy?.lastName || 'Instructeur',
            tags: courseData.tags || [],
            createdBy: courseData.createdBy?.role === 'ADMIN' ? 'admin' : 'manager',
            createdAt: courseData.createdAt,
            rating: courseData.rating || 0,
            enrolledCount: courseData.enrolledCount ? `${courseData.enrolledCount}+` : '0',
            difficulty: courseData.level === 'A1' ? 1 : courseData.level === 'A2' ? 2 : courseData.level === 'B1' ? 3 : courseData.level === 'B2' ? 4 : 5,
            lessonsData: courseData.lessons_data || []
          }

          setCourse(transformedCourse)

          // Auto-enroll: if the user is authenticated but not yet enrolled, enroll them now.
          // This ensures that navigating directly to a course URL creates the enrollment record
          // so it appears in the "Continuer les parcours" section on the home page.
          if (isAuthenticated && courseData.isEnrolled === false) {
            apiClient.post(`/courses/${courseId}/enroll`).catch(() => {
              // Enrollment may fail if already enrolled (409) or subscription required.
              // Both cases are acceptable — we just don't want to block the page load.
            })
          }

          // Set current lesson (find first with video or content)
          const lessons = courseData.lessons_data || []
          const videoLesson = lessons.find((lesson: any) => lesson.videoUrl && lesson.videoUrl.trim() !== '')
          const contentLesson = lessons.find((lesson: any) => lesson.content && lesson.content.trim() !== '')
          const selectedLesson = videoLesson || contentLesson || lessons[0]

          if (!selectedLesson) {
            throw new Error('No lessons found in course')
          }

          console.log('📚 Course data:', courseData)
          console.log('📚 Course title:', courseData.title)
          console.log('📚 Transformed course:', transformedCourse)
          console.log('📚 Lessons data:', lessons)
          console.log('📚 Selected lesson:', selectedLesson)
          console.log('📚 Video URL:', selectedLesson?.videoUrl)
          console.log('📚 Content URL:', selectedLesson?.content)

          setCurrentLesson(selectedLesson)
          setSelectedLessonId(selectedLesson.id)

          // Auto-load transcription when lesson is selected
          if (videoLesson?.videoUrl) {
            console.log('🎬 Auto-loading transcription for lesson:', videoLesson.title)
            fetchTranscription(videoLesson.videoUrl, videoLesson.id)
          }
        } else {
          throw new Error('API Response not successful')
        }
      } catch (error) {
        console.error('❌ Error fetching course:', error)
        setError(error instanceof Error ? error.message : 'Erreur lors du chargement du cours')
      } finally {
        setLoading(false)
      }
    }

    if (courseId) {
      fetchCourse()
    }
  }, [courseId])

  // Auto-load transcription when currentLesson changes (ensures transcription loads automatically)
  // This handles initial page load - handleLessonSelect handles user clicks
  useEffect(() => {
    // Only auto-load on initial mount or when lesson changes from outside handleLessonSelect
    // Use a ref to track if we've already handled this lesson change
    if (currentLesson?.videoUrl && currentLesson.videoUrl.trim() !== '') {
      // Small delay to avoid race condition with handleLessonSelect
      const timeoutId = setTimeout(() => {
        // Only fetch if not already loading (prevents duplicate calls)
        if (!isTranscriptionLoading) {
          console.log('🎬 Auto-loading transcription for current lesson (useEffect):', currentLesson.title, 'Video URL:', currentLesson.videoUrl)
          fetchTranscription(currentLesson.videoUrl, currentLesson.id)
        }
      }, 100)

      return () => clearTimeout(timeoutId)
    } else if (currentLesson && (!currentLesson.videoUrl || currentLesson.videoUrl.trim() === '')) {
      // Clear transcription if lesson has no video
      setTranscription('')
      setTranscriptionSegments([])
      setTranscriptionError(null)
    }
  }, [currentLesson?.id]) // Only trigger when lesson ID changes (not videoUrl to avoid double calls)

  // YouTube-like progressive streaming (NOT full download)
  useEffect(() => {
    // Prefetching videos can easily saturate bandwidth (especially on slower connections)
    // and make the *current* lesson look like it is "not streaming".
    // Keep this OFF by default to avoid regressing playback.
    const enablePrefetch = false
    if (!enablePrefetch || !currentLesson?.videoUrl) return

    // 1. Prefetch ONLY metadata (not full video) for fast initial load
    const prefetchVideoMetadata = () => {
      // Create a hidden video element to prefetch ONLY metadata and first few seconds
      // This enables progressive streaming, not full download
      const hiddenVideo = document.createElement('video')
      hiddenVideo.preload = 'metadata' // ONLY metadata, not full video
      hiddenVideo.src = currentLesson.videoUrl
      hiddenVideo.crossOrigin = 'anonymous'
      hiddenVideo.style.display = 'none'
      hiddenVideo.muted = true
      hiddenVideo.volume = 0

      // Load metadata only - this doesn't download the full video
      hiddenVideo.load()

      // Once metadata is loaded, we can remove it
      // The actual video will stream progressively when user clicks play
      hiddenVideo.addEventListener('loadedmetadata', () => {
        // Remove after metadata is loaded - we don't need to keep it
        setTimeout(() => {
          if (hiddenVideo.parentNode) {
            hiddenVideo.parentNode.removeChild(hiddenVideo)
          }
        }, 1000)
      })

      document.body.appendChild(hiddenVideo)

      return () => {
        if (hiddenVideo.parentNode) {
          hiddenVideo.parentNode.removeChild(hiddenVideo)
        }
      }
    }

    const cleanup = prefetchVideoMetadata()
    return cleanup
  }, [currentLesson?.videoUrl])

  // Prefetch next lesson video for instant transition
  useEffect(() => {
    // Same reasoning as above: prefetching next videos can stall the current stream.
    const enablePrefetch = false
    if (!enablePrefetch || !course?.lessonsData || !currentLesson) return

    const currentIndex = course.lessonsData.findIndex((l: any) => l.id === currentLesson.id)
    const nextLesson = course.lessonsData[currentIndex + 1]

    if (nextLesson?.videoUrl) {
      // Intentionally disabled by default (see note above).
    }
  }, [course?.lessonsData, currentLesson])

  // Fetch suggested videos (similar courses only - NOT lessons from current course)
  useEffect(() => {
    const fetchSuggestedVideos = async () => {
      if (!course || !currentLesson) return

      try {
        const suggestions: any[] = []

        // 1. Add subsequent lessons from the CURRENT course FIRST
        if (course.lessonsData && course.lessonsData.length > 0) {
          const currentIndex = course.lessonsData.findIndex((l: any) => l.id === currentLesson.id)
          if (currentIndex !== -1) {
            const subsequentLessons = course.lessonsData.slice(currentIndex + 1)
            subsequentLessons.forEach((l: any) => {
              if (l.videoUrl) {
                // Generate Video Thumbnail from Cloudinary if it's an mp4
                let videoThumb = l.thumbnail || course.image;
                if (!l.thumbnail && l.videoUrl.includes('res.cloudinary.com') && l.videoUrl.endsWith('.mp4')) {
                  // Important: adding /so_0/ grabs the very first frame of the video
                  videoThumb = l.videoUrl.replace('/upload/', '/upload/so_0/').replace('.mp4', '.jpg');
                }
                
                suggestions.push({
                  id: l.id,
                  title: l.title,
                  description: l.description || course.description || '',
                  thumbnail: videoThumb || 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&h=450&fit=crop&q=80',
                  duration: l.duration || 0,
                  courseTitle: course.title,
                  courseId: course.id,
                  type: 'lesson'
                });
              }
            });
          }
        }

        // 2. Fill the rest with similar courses
        try {
          // Map course level and category to backend format
          const mapCategoryToBackend = (category: string): string => {
            const categoryMap: Record<string, string> = {
              'grammar': 'GRAMMAR',
              'vocabulary': 'VOCABULARY',
              'listening': 'LISTENING',
              'reading': 'READING',
              'writing': 'WRITING',
              'speaking': 'SPEAKING',
              'culture': 'CULTURE',
              'business': 'BUSINESS',
              'exam_prep': 'EXAM_PREP'
            };
            return categoryMap[category?.toLowerCase()] || category?.toUpperCase() || 'GRAMMAR';
          };

          const backendCategory = mapCategoryToBackend(course.type || 'grammar');
          let similarCoursesResponse = await apiClient.get(`/courses?level=${course.level || 'A1'}&category=${backendCategory}&limit=6`)
          let similarCourses = (similarCoursesResponse as any).data?.courses || (similarCoursesResponse as any).data || []

          // Fallback: If no other courses matched the strict criteria, just fetch any courses
          if (!similarCourses || similarCourses.filter((c: any) => c.id !== course.id).length === 0) {
            similarCoursesResponse = await apiClient.get(`/courses?limit=10`)
            similarCourses = (similarCoursesResponse as any).data?.courses || (similarCoursesResponse as any).data || []
          }

          similarCourses
            .filter((c: any) => c.id !== course.id)
            .slice(0, 6)
            .forEach((c: any) => {
              // Get first lesson with video from each course
              const firstVideoLesson = c.lessons_data?.find((l: any) => l.videoUrl)
              if (firstVideoLesson && suggestions.length < 6) {
                // Generate Video Thumbnail from Cloudinary if it's an mp4
                let videoThumb = firstVideoLesson.thumbnail || c.image || c.thumbnail;
                if (!firstVideoLesson.thumbnail && firstVideoLesson.videoUrl.includes('res.cloudinary.com') && firstVideoLesson.videoUrl.endsWith('.mp4')) {
                  videoThumb = firstVideoLesson.videoUrl.replace('/upload/', '/upload/so_0/').replace('.mp4', '.jpg');
                }

                suggestions.push({
                  id: firstVideoLesson.id,
                  title: firstVideoLesson.title,
                  description: firstVideoLesson.description || c.description || '',
                  thumbnail: videoThumb || 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&h=450&fit=crop&q=80',
                  duration: firstVideoLesson.duration || c.duration || 0,
                  courseTitle: c.title,
                  courseId: c.id,
                  type: 'course'
                })
              }
            })
        } catch (error) {
          console.error('Error fetching similar courses:', error)
        }

        setSuggestedVideos(suggestions.slice(0, 6))
      } catch (error) {
        console.error('Error fetching suggested videos:', error)
      }
    }

    fetchSuggestedVideos()
  }, [course, currentLesson])

  // YouTube-like optimized play with instant start
  const togglePlay = async () => {
    const video = videoRef.current
    if (!video || isPlayPromisePending) return

    try {
      if (isPlaying) {
        video.pause()
        setIsPlaying(false)
      } else {
        setIsPlayPromisePending(true)

        // YouTube strategy: Check if we have enough buffer (0.5s minimum)
        // If yes, play immediately. If no, wait for minimal buffer
        const hasBuffer = video.buffered.length > 0 && video.buffered.end(0) > 0.5

        if (!hasBuffer && video.readyState < 3) {
          // Wait for minimal buffer (canplay event = readyState >= 3)
          await new Promise<void>((resolve) => {
            const checkBuffer = () => {
              if (video.buffered.length > 0 && video.buffered.end(0) > 0.5) {
                video.removeEventListener('progress', checkBuffer)
                video.removeEventListener('canplay', checkBuffer)
                resolve()
              }
            }

            // Check immediately
            checkBuffer()

            // Also listen for progress events
            video.addEventListener('progress', checkBuffer)
            video.addEventListener('canplay', checkBuffer)

            // Timeout after 2 seconds - play anyway
            setTimeout(() => {
              video.removeEventListener('progress', checkBuffer)
              video.removeEventListener('canplay', checkBuffer)
              resolve()
            }, 2000)
          })
        }

        // Play immediately - video should already be buffered
        const playPromise = video.play()

        if (playPromise !== undefined) {
          await playPromise
          setIsPlaying(true)
          setVideoLoading(false)
        }
      }
    } catch (error: any) {
      // Handle AbortError gracefully
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
        console.error('Video play error:', error)
        setError('Failed to play video')
      }
      setIsPlaying(false)
    } finally {
      setIsPlayPromisePending(false)
    }
  }

  const handleSeek = (value: number[]) => {
    const video = videoRef.current
    if (!video) return

    const newTime = (value[0] / 100) * totalDuration
    video.currentTime = newTime
    setCurrentTime(newTime)
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return

    video.muted = !video.muted
    setIsMuted(video.muted)
  }

  const changeVolume = (newVolume: number) => {
    const video = videoRef.current
    if (!video) return

    // Clamp volume between 0 and 1 (HTML5 video limit)
    const clampedVolume = Math.max(0, Math.min(1, newVolume))
    video.volume = clampedVolume
    setVolume(clampedVolume)

    // Unmute if volume is increased
    if (clampedVolume > 0 && video.muted) {
      video.muted = false
      setIsMuted(false)
    }
  }

  const toggleFullscreen = () => {
    const video = videoRef.current
    if (!video) return

    if (!document.fullscreenElement) {
      video.requestFullscreen().then(() => {
        setIsFullscreen(true)
      }).catch((err) => {
        console.error('Error entering fullscreen:', err)
      })
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false)
      }).catch((err) => {
        console.error('Error exiting fullscreen:', err)
      })
    }
  }

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  const changePlaybackRate = (rate: number) => {
    const video = videoRef.current
    if (!video) return

    video.playbackRate = rate
    setPlaybackRate(rate)
  }

  // Optimized resolution handling with Cloudinary streaming transformations
  const detectAvailableResolutions = useCallback(() => {
    if (!currentLesson?.videoUrl) {
      setAvailableResolutions([{ label: 'Auto', value: 'auto', url: currentLesson?.videoUrl || '' }])
      return
    }

    const stripCloudinaryTransformations = (url: string): string => {
      try {
        const match = url.match(/^(https?:\/\/res\.cloudinary\.com\/[^\/]+\/video\/upload\/)(.+)$/)
        if (!match) return url

        const basePath = match[1]
        const tail = match[2]
        const parts = tail.split('/').filter(Boolean)
        if (parts.length === 0) return url

        // Cloudinary format is typically:
        //   /upload/<transformations>/<optional version>/<public_id...>
        // We only want to remove the *transformations* segment if present,
        // while keeping version + full public_id path.
        const first = parts[0]
        const looksLikeTransformations =
          first.includes(',') ||
          first.includes('_') ||
          first.includes(':') ||
          first.startsWith('sp_')

        const remaining = looksLikeTransformations ? parts.slice(1) : parts
        return `${basePath}${remaining.join('/')}`
      } catch {
        return url
      }
    }

    // For Cloudinary videos, use optimized streaming URLs with adaptive bitrate
    if (currentLesson.videoUrl.includes('cloudinary.com')) {
      const baseUrl = currentLesson.videoUrl

      // Remove existing transformations to start fresh
      // Extract clean base URL from Cloudinary URL
      const cleanUrl = stripCloudinaryTransformations(baseUrl)

      // YouTube-like Cloudinary optimized streaming URLs
      // Use streaming transformations for faster initial load and adaptive bitrate
      // If transformation fails, fallback to original URL (handled in onError)
      const resolutions = [
        {
          label: 'Auto',
          value: 'auto',
          // Use streaming transformation for auto - adaptive bitrate for faster load
          url: cleanUrl.includes('/upload/') ? cleanUrl.replace('/upload/', '/upload/sp_auto,q_auto,f_auto/') : baseUrl
        },
        {
          label: '1080p',
          value: '1080p',
          // Streaming transformation with width constraint
          url: cleanUrl.includes('/upload/') ? cleanUrl.replace('/upload/', '/upload/sp_auto,w_1920,q_auto,f_auto/') : baseUrl
        },
        {
          label: '720p',
          value: '720p',
          // Lower resolution for faster load on slow connections
          url: cleanUrl.includes('/upload/') ? cleanUrl.replace('/upload/', '/upload/sp_auto,w_1280,q_auto,f_auto/') : baseUrl
        },
        {
          label: '480p',
          value: '480p',
          // Even lower resolution for very fast load
          url: cleanUrl.includes('/upload/') ? cleanUrl.replace('/upload/', '/upload/sp_auto,w_854,q_auto,f_auto/') : baseUrl
        },
        {
          label: '360p',
          value: '360p',
          // Lowest resolution for fastest load on slow connections
          url: cleanUrl.includes('/upload/') ? cleanUrl.replace('/upload/', '/upload/sp_auto,w_640,q_auto,f_auto/') : baseUrl
        }
      ]
      setAvailableResolutions(resolutions)
      // Set initial resolution to 'auto' if not already set
      if (selectedResolution === 'auto' || !selectedResolution) {
        setSelectedResolution('auto')
      }
    } else {
      // For other videos, just show auto
      setAvailableResolutions([{ label: 'Auto', value: 'auto', url: currentLesson?.videoUrl || '' }])
      setSelectedResolution('auto')
    }
  }, [currentLesson, selectedResolution])

  // Detect resolutions when current lesson changes
  useEffect(() => {
    if (currentLesson?.videoUrl) {
      detectAvailableResolutions()
    }
  }, [currentLesson?.videoUrl, detectAvailableResolutions])

  const changeResolution = useCallback(async (resolution: string) => {
    const video = videoRef.current
    if (!video || !currentLesson) {
      // Silently return if video not found
      return
    }

    console.log('🔄 Changing resolution to:', resolution)
    console.log('📊 Available resolutions:', availableResolutions)

    setSelectedResolution(resolution)
    setVideoLoading(true)

    // Store current time for seamless transition
    const currentTime = video.currentTime
    const wasPlaying = !video.paused

    // Pause video during resolution change
    if (wasPlaying) {
      video.pause()
    }

    // Determine the new source URL
    let newSrc = currentLesson.videoUrl
    if (resolution === 'auto') {
      newSrc = currentLesson.videoUrl
    } else {
      const selectedRes = availableResolutions.find(r => r.value === resolution)
      if (selectedRes && selectedRes.url) {
        newSrc = selectedRes.url
        console.log('✅ Using resolution URL:', newSrc)
      } else {
        console.warn('⚠️ Resolution not found, using original URL')
        newSrc = currentLesson.videoUrl
      }
    }

    // Only change if different from current source
    if (video.src !== newSrc) {
      console.log('🔄 Changing video source from:', video.src, 'to:', newSrc)
      video.src = newSrc

      // Reload the video with new source
      video.load()

      // Add error handler to fallback to original URL if transformation fails
      const handleVideoError = () => {
        // Silently handle resolution error - fallback to auto
        console.log('ℹ️ Requested resolution not available, falling back to original URL')

        if (video.src !== currentLesson.videoUrl) {
          video.src = currentLesson.videoUrl
          setSelectedResolution('auto')
          video.load()
        }
      }

      video.addEventListener('error', handleVideoError, { once: true })

      // Wait for metadata to update duration and restore playback
      await new Promise<void>((resolve) => {
        const onLoadedMetadata = () => {
          if (video) {
            console.log('✅ Video metadata loaded for new resolution')
            setTotalDuration(video.duration)
            // Restore playback position (clamp to new duration)
            video.currentTime = Math.min(currentTime, video.duration)

            // Restore playback state
            if (wasPlaying && playbackReady) {
              video.play().catch((err) => {
                console.error('❌ Play error after resolution change:', err)
              })
            }

            setVideoLoading(false)
            video.removeEventListener('loadedmetadata', onLoadedMetadata)
            resolve()
          }
        }

        const onCanPlay = () => {
          if (video) {
            console.log('✅ Video can play with new resolution')
            setPlaybackReady(true)
            setVideoLoading(false)
            if (wasPlaying && !video.paused) {
              // Already playing, good
            } else if (wasPlaying) {
              video.play().catch((err) => {
                console.error('❌ Play error:', err)
              })
            }
          }
        }

        video.addEventListener('loadedmetadata', onLoadedMetadata, { once: true })
        video.addEventListener('canplay', onCanPlay, { once: true })

        // Timeout fallback
        setTimeout(() => {
          if (video.readyState >= 1) {
            onLoadedMetadata()
          } else {
            console.warn('⚠️ Timeout waiting for metadata, continuing anyway')
            setVideoLoading(false)
            resolve()
          }
        }, 5000)
      })
    } else {
      console.log('ℹ️ Resolution already set, no change needed')
      setVideoLoading(false)
    }
  }, [currentLesson, availableResolutions, playbackReady])

  // AI Features
  const generateAiNotes = async () => {
    if (!currentLesson || !isAuthenticated) {
      console.log('❌ Cannot generate AI notes: not authenticated or no lesson')
      setAiNotes([t("Veuillez vous connecter pour utiliser l'IA.", "Please log in to use AI.")])
      return
    }

    if (!transcription || transcription.trim().length === 0) {
      toast.error(t("La transcription est requise pour générer des notes.", "Transcription is required to generate notes."))
      return
    }

    setIsAiLoading(true)
    try {
      console.log('🤖 Generating AI notes for:', currentLesson.title)
      console.log('📊 Lesson data:', {
        title: currentLesson.title,
        content: currentLesson.content,
        videoUrl: currentLesson.videoUrl,
        courseTitle: course?.title
      })

      // Create better content for AI based on available data
      let contentForAI = currentLesson.content || ''

      // If content is empty or just a URL, create descriptive content
      if (!contentForAI || contentForAI.includes('http') || contentForAI.length < 50) {
        contentForAI = `
          Leçon: ${currentLesson.title}
          Cours: ${course?.title || ''}
          Type de contenu: ${currentLesson.videoUrl ? 'Vidéo éducative' : 'Contenu textuel'}
          ${currentLesson.videoUrl ? `URL de la vidéo: ${currentLesson.videoUrl}` : ''}
          ${currentLesson.content && !currentLesson.content.includes('http') ? `Contenu: ${currentLesson.content}` : ''}
          
          Cette leçon fait partie du cours "${course?.title || ''}" et couvre le sujet "${currentLesson.title}".
          Le contenu est adapté pour l'apprentissage du français et suit les standards pédagogiques.
        `
      }

      const response = await apiClient.generateNotes(
        contentForAI,
        currentLesson.title,
        course?.title || '',
        transcription // Pass transcription if available
      )

      console.log('📝 AI Notes Response:', response)

      if ((response as any).success) {
        const notes = (response as any).data.notes || (response as any).data
        // Clean notes: remove asterisks and markdown formatting
        const cleanedNotes = (Array.isArray(notes) ? notes : [notes]).map((note: string) => {
          let cleaned = String(note)
          cleaned = cleaned.replace(/\*\*\*/g, '') // Remove triple asterisks
          cleaned = cleaned.replace(/\*\*/g, '') // Remove double asterisks
          cleaned = cleaned.replace(/\*/g, '') // Remove single asterisks
          cleaned = cleaned.replace(/^[\d\.\-\*]+\s*/, '') // Remove numbering/bullets
          cleaned = cleaned.replace(/^#+\s*/, '') // Remove markdown headers
          return cleaned.trim()
        }).filter((note: string) => note.length > 0)
        setAiNotes(cleanedNotes)
        console.log('✅ AI Notes generated successfully:', cleanedNotes)
      } else {
        throw new Error('AI service returned unsuccessful response')
      }
    } catch (error) {
      console.error('❌ Error generating AI notes:', error)
      // Provide fallback notes based on lesson content
      const fallbackNotes = [
        t(`Points clés de la leçon: ${currentLesson.title}`, `Key points of the lesson: ${currentLesson.title}`),
        t("Concepts fondamentaux à retenir", "Fundamental concepts to remember"),
        t("Applications pratiques", "Practical applications"),
        t("Points d'attention importants", "Important points to pay attention to"),
        t("Résumé de la leçon", "Lesson summary")
      ]
      setAiNotes(fallbackNotes)
    } finally {
      setIsAiLoading(false)
    }
  }

  const generateAiQuestions = async () => {
    if (!currentLesson || !isAuthenticated) {
      console.log('❌ Cannot generate AI questions: not authenticated or no lesson')
      setAiQuestions([t("Veuillez vous connecter pour utiliser l'IA.", "Please log in to use AI.")])
      return
    }

    if (!transcription || transcription.trim().length === 0) {
      toast.error(t("La transcription est requise pour générer des questions.", "Transcription is required to generate questions."))
      return
    }

    setIsAiLoading(true)
    try {
      console.log('🤖 Generating AI questions for:', currentLesson.title)

      // Create better content for AI based on available data
      let contentForAI = currentLesson.content || ''

      // If content is empty or just a URL, create descriptive content
      if (!contentForAI || contentForAI.includes('http') || contentForAI.length < 50) {
        contentForAI = `
          Leçon: ${currentLesson.title}
          Cours: ${course?.title || ''}
          Type de contenu: ${currentLesson.videoUrl ? 'Vidéo éducative' : 'Contenu textuel'}
          ${currentLesson.videoUrl ? `URL de la vidéo: ${currentLesson.videoUrl}` : ''}
          ${currentLesson.content && !currentLesson.content.includes('http') ? `Contenu: ${currentLesson.content}` : ''}
          
          Cette leçon fait partie du cours "${course?.title || ''}" et couvre le sujet "${currentLesson.title}".
          Le contenu est adapté pour l'apprentissage du français et suit les standards pédagogiques.
        `
      }

      const response = await apiClient.generateQuestions(
        contentForAI,
        currentLesson.title,
        course?.title || '',
        transcription // Pass transcription if available
      )

      console.log('❓ AI Questions Response:', response)

      if ((response as any).success) {
        const questions = (response as any).data.questions || (response as any).data
        // Handle both string arrays and question objects
        const formattedQuestions = Array.isArray(questions)
          ? questions.map((q: any) => {
            // If question is an object, extract questionText or format it
            if (typeof q === 'object' && q !== null) {
              return q.questionText || q.question || q.text || JSON.stringify(q)
            }
            return String(q)
          })
          : [typeof questions === 'object'
            ? (questions.questionText || questions.question || questions.text || JSON.stringify(questions))
            : String(questions)]
        setAiQuestions(formattedQuestions)
        console.log('✅ AI Questions generated successfully:', formattedQuestions)
      } else {
        throw new Error('AI service returned unsuccessful response')
      }
    } catch (error) {
      console.error('❌ Error generating AI questions:', error)
      // Provide fallback questions based on lesson content
      const fallbackQuestions = [
        t(`Quels sont les points principaux de "${currentLesson.title}" ?`, `What are the main points of "${currentLesson.title}"?`),
        t("Comment pouvez-vous appliquer ces concepts ?", "How can you apply these concepts?"),
        t("Quelles sont les difficultés potentielles ?", "What are the potential difficulties?"),
        t("Comment évaluez-vous votre compréhension ?", "How do you evaluate your understanding?"),
        t("Quelles questions avez-vous sur ce sujet ?", "What questions do you have about this topic?")
      ]
      setAiQuestions(fallbackQuestions)
    } finally {
      setIsAiLoading(false)
    }
  }

  const sendAiChat = async () => {
    if (!chatInput.trim() || !currentLesson || !isAuthenticated) {
      if (!isAuthenticated) {
        setAiChat([...aiChat, { type: 'ai', message: t("Veuillez vous connecter pour utiliser l'IA.", "Please log in to use AI."), timestamp: new Date() }])
      }
      return
    }

    const userMessage = chatInput.trim()
    setChatInput("")

    // Add user message to chat
    const newChat = [...aiChat, { type: 'user' as const, message: userMessage, timestamp: new Date() }]
    setAiChat(newChat)
    setIsAiLoading(true)

    try {
      console.log('🤖 Sending AI chat message:', userMessage)
      // Use the same method as home page AI assistant
      const response = await apiClient.sendChatMessage(userMessage)

      console.log('💬 AI Chat Response:', response)

      if ((response as any).success) {
        const aiResponse = (response as any).data.response || (response as any).data.message
        setAiChat([...newChat, { type: 'ai', message: aiResponse, timestamp: new Date() }])
        console.log('✅ AI Chat response received:', aiResponse)
      } else {
        throw new Error('AI service returned unsuccessful response')
      }
    } catch (error) {
      console.error('❌ Error with AI chat:', error)
      // Show error message instead of fallback
      const errorMessage = t(
        "Erreur de connexion avec l'IA. Veuillez réessayer.",
        "AI connection error. Please try again."
      )
      setAiChat([...newChat, { type: 'ai', message: errorMessage, timestamp: new Date() }])
    } finally {
      setIsAiLoading(false)
    }
  }

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [aiChat])

  // Apply volume to video when it changes
  useEffect(() => {
    const video = videoRef.current
    if (video) {
      video.volume = volume
    }
  }, [volume])

  // YouTube-like preloading and buffering optimization
  useEffect(() => {
    const video = videoRef.current
    if (!video || !currentLesson?.videoUrl) return

    // Optimize video loading with progressive streaming
    const optimizeVideoLoading = () => {
      // Set preload to metadata for progressive streaming (not full download)
      video.preload = 'metadata'

      // Enable hardware acceleration if available
      video.style.transform = 'translateZ(0)'
      video.style.willChange = 'auto'

      // Set optimal buffering
      if ('buffered' in video) {
        const updateBufferedRanges = () => {
          if (video.buffered.length > 0) {
            const bufferedEnd = video.buffered.end(video.buffered.length - 1)
            const bufferedPercent = (bufferedEnd / video.duration) * 100
            setBufferedRanges(bufferedPercent)
          }
        }

        video.addEventListener('progress', updateBufferedRanges)
        video.addEventListener('timeupdate', updateBufferedRanges)

        return () => {
          video.removeEventListener('progress', updateBufferedRanges)
          video.removeEventListener('timeupdate', updateBufferedRanges)
        }
      }
    }

    optimizeVideoLoading()
  }, [currentLesson?.videoUrl])

  // Preload next lesson video for seamless transitions (YouTube-like algorithm)
  useEffect(() => {
    if (!course?.lessonsData || !currentLesson) return

    const currentIndex = course.lessonsData.findIndex((l: any) => l.id === currentLesson.id)
    const nextLesson = course.lessonsData[currentIndex + 1]

    if (nextLesson?.videoUrl) {
      // Preload next video in background using resource hints
      const link = document.createElement('link')
      link.rel = 'prefetch'
      link.as = 'video'
      link.href = nextLesson.videoUrl
      link.crossOrigin = 'anonymous'
      document.head.appendChild(link)

      // Also preload metadata for faster switching
      const videoPreload = document.createElement('video')
      videoPreload.src = nextLesson.videoUrl
      videoPreload.preload = 'metadata'
      videoPreload.crossOrigin = 'anonymous'
      videoPreload.style.display = 'none'
      document.body.appendChild(videoPreload)

      return () => {
        if (document.head.contains(link)) {
          document.head.removeChild(link)
        }
        if (document.body.contains(videoPreload)) {
          document.body.removeChild(videoPreload)
        }
      }
    }
  }, [currentLesson, course?.lessonsData])

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto" />
            <p className="text-muted-foreground">{t("Chargement du cours...", "Loading course...")}</p>
          </div>
        </div>
      </div>
    )
  }

  if (!course || !currentLesson) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold mb-2">{t("Cours non trouvé", "Course not found")}</h2>
          <p className="text-muted-foreground mb-4">{t("Ce cours n'existe pas ou n'est pas accessible.", "This course doesn't exist or is not accessible.")}</p>
          <Button onClick={() => router.push('/cours')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t("Retour aux cours", "Back to courses")}
          </Button>
        </div>
      </div>
    )
  }

  // Group lessons for navigation sidebar
  const groupedLessons = course?.lessonsData?.reduce((acc: any, lesson: any) => {
    const section = 'Course Content'
    if (!acc[section]) {
      acc[section] = []
    }
    acc[section].push(lesson)
    return acc
  }, {}) || {}

  // Handle lesson selection
  const handleLessonSelect = (lesson: any) => {
    // Clear old transcription when switching lessons
    setTranscription('')
    setTranscriptionSegments([])
    setTranscriptionError(null)
    setCurrentLesson(lesson)
    setSelectedLessonId(lesson.id)
    if (lesson.videoUrl) {
      fetchTranscription(lesson.videoUrl, lesson.id)
    }
  }

  // Navigation between lessons
  const getCurrentLessonIndex = () => {
    if (!course?.lessonsData || !currentLesson) return -1
    return course.lessonsData.findIndex((l: any) => l.id === currentLesson.id)
  }

  const handlePreviousLesson = () => {
    const currentIndex = getCurrentLessonIndex()
    if (currentIndex > 0) {
      const previousLesson = course?.lessonsData?.[currentIndex - 1]
      if (previousLesson) {
        handleLessonSelect(previousLesson)
      }
    }
  }

  const handleNextLesson = () => {
    const currentIndex = getCurrentLessonIndex()
    if (currentIndex >= 0 && course?.lessonsData && currentIndex < course.lessonsData.length - 1) {
      const nextLesson = course.lessonsData[currentIndex + 1]
      if (nextLesson) {
        handleLessonSelect(nextLesson)
      }
    }
  }

  const hasPreviousLesson = () => {
    return getCurrentLessonIndex() > 0
  }

  const hasNextLesson = () => {
    const currentIndex = getCurrentLessonIndex()
    return currentIndex >= 0 && course?.lessonsData && currentIndex < course.lessonsData.length - 1
  }

  // Handle transcription segment click to seek video
  const handleTranscriptionSegmentClick = (timeInSeconds: number) => {
    const video = videoRef.current
    if (video) {
      video.currentTime = timeInSeconds
      setCurrentTime(timeInSeconds)
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f8f6] dark:bg-[#0A0A0A] font-display">
      <style jsx global>{`
        .glassmorphism {
          background: rgba(255, 255, 255, 0.5);
          -webkit-backdrop-filter: blur(10px);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.2);
        }
        .dark .glassmorphism {
          background: rgba(15, 35, 22, 0.5);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
      `}</style>

      <div className="relative flex h-auto min-h-screen w-full flex-col overflow-x-hidden">
        <div className="layout-container flex h-full grow flex-col">
          {/* Header with Breadcrumbs and Navigation - Keep padding for header only */}
          <div className="px-4 sm:px-6 lg:px-8 xl:px-16 2xl:px-24 py-8">
            <header className="w-full mb-6">
              {/* Breadcrumbs */}
              <div className="flex flex-wrap gap-2 mb-4">
                <a
                  className="text-[#2ECC71] text-sm font-medium leading-normal hover:underline cursor-pointer"
                  onClick={() => router.push('/home')}
                >
                  Home
                </a>
                <span className="text-gray-500 dark:text-gray-400 text-sm font-medium leading-normal">/</span>
                <a
                  className="text-[#2ECC71] text-sm font-medium leading-normal hover:underline cursor-pointer"
                  onClick={() => router.push('/cours')}
                >
                  {course?.title || 'Le Français 101'}
                </a>
                <span className="text-gray-500 dark:text-gray-400 text-sm font-medium leading-normal">/</span>
                <span className="text-gray-900 dark:text-white text-sm font-medium leading-normal">
                  {currentLesson?.title || 'Leçon 5'}
                </span>
              </div>

              {/* Title and Navigation Buttons */}
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex flex-col gap-1">
                  <h1 className="text-gray-900 dark:text-white text-3xl md:text-4xl font-black leading-tight tracking-tighter">
                    {currentLesson?.title || 'Leçon 5: Le Passé Composé'}
                  </h1>
                  <p className="text-gray-600 dark:text-gray-400 text-base font-normal leading-normal">
                    {t("Maîtrisez le passé composé en conversation française.", "Mastering the past tense in French conversation.")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handlePreviousLesson}
                    disabled={!hasPreviousLesson()}
                    className="flex items-center justify-center gap-2 rounded-lg h-10 px-4 bg-white dark:bg-[#0A0A0A] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{t("Leçon Précédente", "Previous Lesson")}</span>
                  </Button>
                  <Button
                    onClick={handleNextLesson}
                    disabled={!hasNextLesson()}
                    className="flex items-center justify-center gap-2 rounded-lg h-10 px-4 bg-[#2ECC71] text-white text-sm font-bold hover:bg-[#27c066] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>{t("Leçon Suivante", "Next Lesson")}</span>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </header>
          </div>

          {/* Main Content Layout - Full Width: Playlist | Video+AI | Transcription */}
          <main className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 w-full">
            {/* Left Column - Playlist of Lessons (Modern YouTube-style) */}
            <aside className="lg:col-span-3 order-3 lg:order-1">
              <div className="p-4 lg:p-6 rounded-xl h-full bg-white dark:bg-[#0F0F0F] border border-gray-200 dark:border-gray-800 sticky top-4 shadow-sm">
                <h3 className="text-gray-900 dark:text-white text-lg font-semibold mb-4">
                  {t("Playlist de Leçons", "Lesson Playlist")}
                </h3>
                <div className="space-y-1.5 max-h-[calc(100vh-200px)] overflow-y-auto pr-2 scrollbar-thin">
                  {course?.lessonsData && course.lessonsData.length > 0 ? (
                    course.lessonsData
                      .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                      .map((lesson: any, index: number) => {
                        const isActive = currentLesson?.id === lesson.id
                        const hasVideo = lesson.videoUrl && lesson.videoUrl.trim() !== ''
                        const hasContent = lesson.content && lesson.content.trim() !== ''
                        const isCompleted = false // TODO: Check user progress

                        // Generate thumbnail URL from video (YouTube-style)
                        let thumbnailUrl = ''
                        if (hasVideo && lesson.videoUrl) {
                          const cloudinaryUrl = lesson.videoUrl
                          const publicIdMatch = cloudinaryUrl.match(/\/video\/upload\/(?:v\d+\/)?(.+?)(?:\.[^.]+)?$/)
                          if (publicIdMatch) {
                            const publicId = publicIdMatch[1]
                            const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'dk5x9flh0'
                            thumbnailUrl = `https://res.cloudinary.com/${cloudName}/video/upload/w_168,h_94,c_fill,g_auto,so_10/${publicId}.jpg`
                          }
                        }

                        return (
                          <div
                            key={lesson.id}
                            onClick={() => {
                              if (lesson.id !== currentLesson?.id) {
                                handleLessonSelect(lesson)
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }
                            }}
                            className={`flex gap-3 p-2.5 rounded-lg cursor-pointer transition-all ${isActive
                              ? 'bg-[#2ECC71]/10 dark:bg-[#2ECC71]/20 border-l-4 border-[#2ECC71]'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                              }`}
                          >
                            {/* Video Thumbnail (YouTube-style) */}
                            {hasVideo && thumbnailUrl ? (
                              <div className="relative flex-shrink-0 w-[168px] h-[94px] rounded bg-black overflow-hidden">
                                <Image
                                  src={thumbnailUrl}
                                  alt={lesson.title}
                                  width={168}
                                  height={94}
                                  className="w-full h-full object-cover"
                                  unoptimized
                                />
                                {/* Duration Badge */}
                                {lesson.duration && (
                                  <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded">
                                    {formatTime(lesson.duration * 60)}
                                  </div>
                                )}
                                {/* Play Icon Overlay */}
                                <div className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors">
                                  <Play className="h-8 w-8 text-white opacity-90" fill="white" />
                                </div>
                                {/* Active Indicator */}
                                {isActive && (
                                  <div className="absolute top-1 left-1 w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                                )}
                              </div>
                            ) : (
                              <div className="relative flex-shrink-0 w-[168px] h-[94px] rounded bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                                <FileText className="h-8 w-8 text-gray-400" />
                              </div>
                            )}

                            {/* Lesson Info (YouTube-style) */}
                            <div className="flex-1 min-w-0 flex flex-col justify-start">
                              <h4 className={`text-sm font-medium mb-1.5 line-clamp-2 ${isActive
                                ? 'text-[#2ECC71] dark:text-[#2ECC71]'
                                : 'text-gray-900 dark:text-white'
                                }`}>
                                {lesson.title}
                              </h4>
                              <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                                {hasVideo && lesson.duration && (
                                  <span className="font-medium">{formatTime(lesson.duration * 60)}</span>
                                )}
                                {hasContent && !hasVideo && (
                                  <span className="flex items-center gap-1">
                                    <FileText className="h-3 w-3" />
                                    Document
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })
                  ) : (
                    <p className="text-gray-500 dark:text-gray-400 text-center py-8 text-sm">
                      {t("Aucune leçon disponible", "No lessons available")}
                    </p>
                  )}
                </div>
              </div>
            </aside>

            {/* Center Column - Video Player and AI Assistant (Reduced by 20%) */}
            <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col gap-6">
              {/* Video Player Section */}
              <div className="p-0">
                <div className="relative flex items-center justify-center bg-black bg-cover bg-center aspect-video rounded-xl p-4 glassmorphism group">
                  <div
                    className="relative w-full h-full cursor-pointer"
                    onMouseEnter={() => setShowControls(true)}
                    onMouseLeave={() => setShowControls(false)}
                    onClick={(e) => {
                      // Prevent toggle if clicking on specific interactive elements inside
                      const target = e.target as HTMLElement;
                      if (target.closest('button') || target.closest('input') || target.closest('[data-no-toggle]')) {
                        return;
                      }
                      togglePlay();
                    }}
                  >
                    {currentLesson.videoUrl && currentLesson.videoUrl.trim() !== '' ? (
                      <>
                        <video
                          ref={videoRef}
                          src={currentLesson.videoUrl}
                          className="w-full h-full object-contain bg-black"
                          preload="metadata"
                          playsInline
                          crossOrigin="anonymous"
                          onLoadStart={() => {
                            // Start loading immediately - but don't show spinner if we have buffer
                            const video = videoRef.current
                            if (video && video.buffered.length > 0) {
                              const bufferedEnd = video.buffered.end(video.buffered.length - 1)
                              if (bufferedEnd > 1) {
                                // Already have 1+ seconds buffered, don't show loading
                                return
                              }
                            }
                            setVideoLoading(true)
                            setPlaybackReady(false)
                          }}
                          onLoadedMetadata={() => {
                            const video = videoRef.current
                            if (video && currentLesson) {
                              setTotalDuration(video.duration)
                              // Detect resolutions when metadata is loaded
                              detectAvailableResolutions()
                              // Metadata loaded, ready for playback
                              setPlaybackReady(true)
                              // Hide loading if we have enough buffer
                              if (video.buffered.length > 0 && video.buffered.end(0) > 0.5) {
                                setVideoLoading(false)
                              }
                            }
                          }}
                          onLoadedData={() => {
                            // First frame loaded, can start playing
                            setPlaybackReady(true)
                            const video = videoRef.current
                            if (video && video.buffered.length > 0 && video.buffered.end(0) > 0.5) {
                              setVideoLoading(false)
                            }
                          }}
                          onCanPlay={() => {
                            // Video can start playing - hide loading immediately
                            setPlaybackReady(true)
                            setVideoLoading(false)
                          }}
                          onCanPlayThrough={() => {
                            // Enough data buffered to play through without stopping
                            setPlaybackReady(true)
                            setVideoLoading(false)
                          }}
                          onTimeUpdate={() => {
                            const video = videoRef.current
                            if (video) {
                              setCurrentTime(video.currentTime)

                              // Update buffered ranges for progress indication
                              if (video.buffered.length > 0) {
                                const bufferedEnd = video.buffered.end(video.buffered.length - 1)
                                const bufferedPercent = video.duration > 0
                                  ? (bufferedEnd / video.duration) * 100
                                  : 0
                                setBufferedRanges(bufferedPercent)
                              }

                              // Update transcription segment highlight in real-time
                              if (transcriptionSegments.length > 0) {
                                const currentTime = video.currentTime
                                let newIndex = -1
                                for (let i = transcriptionSegments.length - 1; i >= 0; i--) {
                                  if (currentTime >= transcriptionSegments[i].timeInSeconds) {
                                    newIndex = i
                                    break
                                  }
                                }
                                if (newIndex !== currentSegmentIndex) {
                                  setCurrentSegmentIndex(newIndex)

                                  // Scroll to current segment
                                  if (transcriptionRef.current && newIndex >= 0) {
                                    setTimeout(() => {
                                      const segmentElement = transcriptionRef.current?.querySelector(`[data-segment-index="${newIndex}"]`)
                                      if (segmentElement) {
                                        segmentElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                      }
                                    }, 100)
                                  }
                                }
                              }
                            }
                          }}
                          onPlay={() => {
                            setIsPlaying(true)
                            setVideoLoading(false)
                          }}
                          onPause={() => {
                            setIsPlaying(false)
                          }}
                          onEnded={() => {
                            setIsPlaying(false)
                          }}
                          onWaiting={() => {
                            // YouTube strategy: Only show loading if we're actually playing AND buffer is really low
                            if (isPlaying) {
                              const video = videoRef.current
                              if (video && video.buffered.length > 0) {
                                const bufferedEnd = video.buffered.end(video.buffered.length - 1)
                                const currentTime = video.currentTime
                                // Only show loading if buffer is less than 0.5 seconds ahead
                                if (bufferedEnd - currentTime < 0.5) {
                                  setVideoLoading(true)
                                }
                              } else {
                                setVideoLoading(true)
                              }
                            }
                          }}
                          onStalled={() => {
                            // YouTube strategy: Video stalled, try to recover - but check buffer first
                            if (isPlaying) {
                              const video = videoRef.current
                              if (video && video.buffered.length > 0) {
                                const bufferedEnd = video.buffered.end(video.buffered.length - 1)
                                const currentTime = video.currentTime
                                if (bufferedEnd - currentTime < 0.5) {
                                  setVideoLoading(true)
                                }
                              } else {
                                setVideoLoading(true)
                              }
                            }
                          }}
                          onProgress={() => {
                            // YouTube strategy: Hide loading as soon as we have ANY buffer (0.1s minimum)
                            // This makes the video feel instant - don't wait for 5% buffer
                            // 95% reduction in perceived delay
                            const video = videoRef.current
                            if (video && video.buffered.length > 0) {
                              const bufferedEnd = video.buffered.end(video.buffered.length - 1)
                              const bufferedPercent = video.duration > 0
                                ? (bufferedEnd / video.duration) * 100
                                : 0
                              setBufferedRanges(bufferedPercent)

                              // YouTube strategy: Hide loading immediately when we have ANY buffer
                              // This makes the video feel instant (95% reduction in perceived delay)
                              if (bufferedEnd > 0.1 && video.readyState >= 2) {
                                setVideoLoading(false)
                              }
                            }
                          }}
                          onError={(e) => {
                            const video = videoRef.current
                            if (video && currentLesson) {
                              // If transformation failed, fallback to original URL silently
                              if (video.src !== currentLesson.videoUrl && currentLesson.videoUrl) {
                                console.log('ℹ️ Falling back to original URL due to resource incompatibility')
                                setSelectedResolution('auto')
                                video.src = currentLesson.videoUrl
                                video.load()
                                return
                              }
                            }
                            setVideoLoading(false)
                            setPlaybackReady(false)
                          }}
                          style={{
                            // Optimize rendering performance
                            transform: 'translateZ(0)',
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden'
                          }}
                        />
                        {videoLoading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                            <div className="text-center">
                              <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4" />
                              <p className="text-white text-sm">{t("Chargement de la vidéo...", "Loading video...")}</p>
                            </div>
                          </div>
                        )}
                      </>
                    ) : currentLesson.content ? (
                      <UniversalContentViewer
                        url={currentLesson.content}
                        title={currentLesson.title}
                        className="w-full h-full"
                        allowDownload={false}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full bg-gradient-to-br from-slate-800 to-slate-900 p-8">
                        <div className="text-center max-w-2xl">
                          <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                            <BookOpen className="h-10 w-10 text-white" />
                          </div>
                          <h3 className="text-2xl font-semibold text-white mb-4">{currentLesson.title}</h3>
                          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-white/20">
                            <p className="text-white/90 text-lg leading-relaxed">
                              {t("Aucun contenu disponible", "No content available")}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Center Play Button (when paused) */}
                    {!isPlaying && (
                      <div className="absolute inset-0 flex items-center justify-center z-10">
                        <button
                          onClick={togglePlay}
                          className="flex shrink-0 items-center justify-center rounded-full size-20 bg-black/70 text-white hover:bg-black/80 transition-all shadow-2xl border-2 border-white/20"
                        >
                          <Play className="h-8 w-8 ml-1" />
                        </button>
                      </div>
                    )}

                    {/* Bottom Control Bar - Common Media Player Style */}
                    <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent transition-opacity duration-200 ${showControls ? 'opacity-100' : 'opacity-0'
                      }`}>
                      {/* Progress Bar - At Bottom (Common Media Player Style) */}
                      <div className="px-4 py-2">
                        <div className="relative w-full h-1.5 group cursor-pointer mb-2" onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect()
                          const x = e.clientX - rect.left
                          const percentage = Math.max(0, Math.min(1, x / rect.width))
                          const newTime = percentage * totalDuration
                          if (videoRef.current) {
                            videoRef.current.currentTime = newTime
                            setCurrentTime(newTime)
                          }
                        }}>
                          {/* Background Track */}
                          <div className="absolute top-0 left-0 h-full w-full bg-white/20 rounded-full" />
                          {/* Buffered Progress */}
                          {bufferedRanges > 0 && (
                            <div
                              className="absolute top-0 left-0 h-full bg-white/30 rounded-full transition-all"
                              style={{ width: `${bufferedRanges}%` }}
                            />
                          )}
                          {/* Played Progress */}
                          <div
                            className="absolute top-0 left-0 h-full bg-[#2ECC71] rounded-full transition-all z-10"
                            style={{ width: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }}
                          />
                          {/* Hover Preview Dot */}
                          <div
                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20"
                            style={{ left: `${totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0}%` }}
                          >
                            <div className="relative size-3.5 rounded-full bg-[#2ECC71] shadow-lg border-2 border-white" />
                          </div>
                        </div>
                      </div>

                      <div className="px-4 py-2 flex items-center justify-between">
                        {/* Left Controls */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={togglePlay}
                            className="text-white hover:bg-white/10 h-9 w-9 rounded-full flex items-center justify-center transition-all"
                          >
                            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                          </button>
                          <button
                            onClick={toggleMute}
                            className="text-white hover:bg-white/10 h-9 w-9 rounded-full flex items-center justify-center transition-all"
                          >
                            {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                          </button>
                          {/* Time Display */}
                          <div className="text-white text-xs font-medium px-2">
                            {formatTime(currentTime)} / {formatTime(totalDuration)}
                          </div>
                        </div>
                        {/* Right Controls */}
                        <div className="flex items-center gap-1">
                          {availableResolutions.length > 0 && (
                            <ResolutionDropdown
                              resolutions={availableResolutions}
                              selectedResolution={selectedResolution}
                              onSelect={changeResolution}
                            />
                          )}
                          <button
                            onClick={toggleFullscreen}
                            className="text-white hover:bg-white/10 h-9 w-9 rounded-full flex items-center justify-center transition-all"
                            title={t("Plein écran", "Fullscreen")}
                          >
                            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Assistant Section - Professional Minimal Design */}
              <section className="flex flex-col p-6 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {t("Assistant IA", "AI Assistant")}
                  </h2>
                  <button
                    onClick={() => {
                      setAiQuestions([])
                      setAiNotes([])
                    }}
                    className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    {t("Effacer", "Clear")}
                  </button>
                </div>

                {!transcription ? (
                  <div className="py-8 text-center">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {t("La transcription est requise pour générer des questions et des notes.", "Transcription is required to generate questions and notes.")}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row gap-3 mb-4">
                      <button
                        onClick={generateAiQuestions}
                        disabled={isAiLoading || !transcription || transcription.trim().length === 0}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-750 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {t("Générer des Questions", "Generate Questions")}
                      </button>
                      <button
                        onClick={generateAiNotes}
                        disabled={isAiLoading || !transcription || transcription.trim().length === 0}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-750 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {t("Générer des Notes", "Generate Notes")}
                      </button>
                    </div>

                    {isAiLoading && (
                      <div className="flex items-center justify-center py-6">
                        <div className="h-5 w-5 border-2 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                      </div>
                    )}

                    {(aiQuestions.length > 0 || aiNotes.length > 0) && (
                      <Tabs defaultValue="questions" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                          <TabsTrigger value="questions">
                            {t("Questions", "Questions")} {aiQuestions.length > 0 && `(${aiQuestions.length})`}
                          </TabsTrigger>
                          <TabsTrigger value="notes">
                            {t("Notes", "Notes")} {aiNotes.length > 0 && `(${aiNotes.length})`}
                          </TabsTrigger>
                        </TabsList>
                        <TabsContent value="questions" className="mt-4">
                          <div className="space-y-3">
                            {aiQuestions.length > 0 ? (
                              aiQuestions.map((question, index) => (
                                <div key={index} className="p-4 rounded-md bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                                  <p className="text-sm text-gray-900 dark:text-gray-100 leading-relaxed">
                                    {typeof question === 'string' ? question : String(question)}
                                  </p>
                                </div>
                              ))
                            ) : (
                              <div className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
                                {t("Aucune question générée. Cliquez sur 'Générer des Questions' pour commencer.", "No questions generated. Click 'Generate Questions' to start.")}
                              </div>
                            )}
                          </div>
                        </TabsContent>
                        <TabsContent value="notes" className="mt-4">
                          <div className="space-y-3">
                            {aiNotes.length > 0 ? (
                              aiNotes.map((note, index) => (
                                <div key={index} className="p-4 rounded-md bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                                  <p className="text-sm text-gray-900 dark:text-gray-100 leading-relaxed">{note}</p>
                                </div>
                              ))
                            ) : (
                              <div className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
                                {t("Aucune note générée. Cliquez sur 'Générer des Notes' pour commencer.", "No notes generated. Click 'Generate Notes' to start.")}
                              </div>
                            )}
                          </div>
                        </TabsContent>
                      </Tabs>
                    )}
                  </>
                )}
              </section>
            </div>

            {/* Right Column - Transcription (Modern Design) */}
            <aside className="lg:col-span-3 order-2 lg:order-3">
              <div className="p-4 lg:p-6 rounded-xl h-full bg-white dark:bg-[#0F0F0F] border border-gray-200 dark:border-gray-800 sticky top-4 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-gray-900 dark:text-white text-lg font-semibold">
                    {t("Transcription", "Transcription")}
                  </h3>
                  {transcriptionSegments.length > 0 && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {transcriptionSegments.length} {t("segments", "segments")}
                    </span>
                  )}
                </div>
                <div
                  ref={transcriptionRef}
                  className="max-h-[calc(100vh-200px)] overflow-y-auto pr-2 space-y-1.5 scrollbar-thin"
                >
                  {transcriptionSegments.length > 0 ? (
                    transcriptionSegments.map((segment, index) => {
                      const minutes = Math.floor(segment.timeInSeconds / 60)
                      const seconds = Math.floor(segment.timeInSeconds % 60)
                      const timeDisplay = `${minutes}:${seconds.toString().padStart(2, '0')}`

                      return (
                        <div
                          key={index}
                          data-segment-index={index}
                          onClick={() => handleTranscriptionSegmentClick(segment.timeInSeconds)}
                          className={`p-2.5 rounded-lg cursor-pointer transition-all ${currentSegmentIndex === index
                            ? 'bg-[#2ECC71]/15 dark:bg-[#2ECC71]/25 border-l-4 border-[#2ECC71]'
                            : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                            }`}
                        >
                          <div className="flex items-start gap-2">
                            <span className={`text-xs font-mono font-medium shrink-0 ${currentSegmentIndex === index
                              ? 'text-[#2ECC71] dark:text-[#2ECC71]'
                              : 'text-gray-500 dark:text-gray-400'
                              }`}>
                              {timeDisplay}
                            </span>
                            <p className={`text-sm leading-relaxed flex-1 ${currentSegmentIndex === index
                              ? 'text-gray-900 dark:text-white font-medium'
                              : 'text-gray-700 dark:text-gray-300'
                              }`}>
                              {segment.text}
                            </p>
                          </div>
                        </div>
                      )
                    })
                  ) : transcription ? (
                    <div className="space-y-2">
                      {transcription.split('\n').map((line, idx) => {
                        if (!line.trim()) return null
                        const timeMatch = line.match(/^\[(\d{1,2}):(\d{2})\]\s*(.+)$/)
                        if (timeMatch) {
                          const minutes = parseInt(timeMatch[1], 10)
                          const seconds = parseInt(timeMatch[2], 10)
                          const timeInSeconds = minutes * 60 + seconds
                          return (
                            <div
                              key={idx}
                              onClick={() => handleTranscriptionSegmentClick(timeInSeconds)}
                              className="p-2.5 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-all"
                            >
                              <div className="flex items-start gap-2">
                                <span className="text-xs font-mono font-medium text-gray-500 dark:text-gray-400 shrink-0">
                                  {timeMatch[1]}:{timeMatch[2]}
                                </span>
                                <p className="text-sm leading-relaxed text-gray-700 dark:text-gray-300 flex-1">
                                  {timeMatch[3]}
                                </p>
                              </div>
                            </div>
                          )
                        }
                        return (
                          <p key={idx} className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                            {line}
                          </p>
                        )
                      })}
                    </div>
                  ) : isTranscriptionLoading ? (
                    <div className="text-center py-12">
                      <div className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
                        <div className="w-4 h-4 border-2 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                        <span className="text-sm">{t("Transcription en cours de génération...", "Transcription is being generated...")}</span>
                      </div>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                        {t("Cela peut prendre jusqu'à 60 secondes...", "This may take up to 60 seconds...")}
                      </p>
                    </div>
                  ) : transcriptionError ? (
                    <div className="text-center py-8">
                      <div className="inline-flex flex-col items-center gap-3 text-gray-500 dark:text-gray-400">
                        <p className="text-sm">{t("La transcription n'a pas pu être chargée automatiquement.", "Transcription could not be loaded automatically.")}</p>
                        <button
                          onClick={() => currentLesson?.videoUrl && fetchTranscription(currentLesson.videoUrl)}
                          className="px-4 py-2 text-sm bg-[#2ECC71] text-black rounded-lg hover:bg-[#27c066] transition-colors font-medium"
                        >
                          {t("Réessayer", "Retry")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <div className="inline-flex flex-col items-center gap-2 text-gray-500 dark:text-gray-400">
                        <FileText className="h-5 w-5" />
                        <span className="text-sm">{t("Aucune transcription disponible", "No transcription available")}</span>
                        {currentLesson?.videoUrl && (
                          <button
                            onClick={() => fetchTranscription(currentLesson.videoUrl)}
                            className="mt-2 px-4 py-2 text-xs bg-[#2ECC71] text-black rounded-lg hover:bg-[#27c066] transition-colors"
                          >
                            {t("Générer la transcription", "Generate transcription")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </main>

          {/* Video Suggestions Section - YouTube-like */}
          {suggestedVideos.length > 0 && (
            <div className="px-4 sm:px-6 lg:px-8 xl:px-16 2xl:px-24 py-8">
              <section className="w-full">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                  {t("Suggestions de Vidéos", "Suggested Videos")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {suggestedVideos.map((video) => (
                    <div
                      key={video.id}
                      onClick={() => {
                        if (video.type === 'lesson' && video.courseId === course?.id) {
                          // Same course - just switch lesson
                          const lesson = course.lessonsData?.find((l: any) => l.id === video.id)
                          if (lesson) {
                            handleLessonSelect(lesson)
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }
                        } else {
                          // Different course - navigate to that course
                          router.push(`/cours/${video.courseId}?lesson=${video.id}`)
                        }
                      }}
                      className="flex gap-3 p-3 rounded-xl glassmorphism hover:bg-white/10 dark:hover:bg-gray-800/50 cursor-pointer transition-all group"
                    >
                      {/* Thumbnail */}
                      <div className="relative flex-shrink-0 w-40 h-24 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&h=450&fit=crop&q=80'
                          }}
                        />
                        {/* Play button overlay without aggressive dark background */}
                        <div className="absolute inset-0 transition-all flex items-center justify-center">
                          <div className="bg-black/60 rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="h-4 w-4 text-white pl-0.5" />
                          </div>
                        </div>
                        {video.duration > 0 && (
                          <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded shadow-sm">
                            {formatTime(video.duration * 60)}
                          </div>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white line-clamp-2 mb-1 group-hover:text-[#2ECC71] transition-colors">
                          {video.title}
                        </h3>
                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1 mb-1">
                          {video.courseTitle}
                        </p>
                        {video.description && (
                          <p className="text-xs text-gray-500 dark:text-gray-500 line-clamp-2">
                            {video.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

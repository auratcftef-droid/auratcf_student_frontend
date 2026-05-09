"use client"

import { useState, useMemo, useCallback, useEffect } from "react"
import PageShell from "@/components/page-shell"
import { Progress } from "@/components/ui/progress"
import { Lock, Play, Star, Users, Clock, BookOpen, Headphones, PenSquare, Puzzle, SpellCheck, Mic, FileText, Search, Bookmark, ChevronLeft, ChevronRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLang } from "@/components/language-provider"
import { type CourseType, type SubscriptionTier, type Course } from "@/components/course-data"
import { useApi } from "@/hooks/useApi"
import { apiClient } from "@/lib/api-client"
import { getCourseImage, getImageAltText } from "@/lib/imageUtils"
import { toast } from "sonner"
import Image from "next/image"
import { useAuth } from "@/contexts/AuthContext"
// import ProfessionalMediaPlayer from "@/components/professional-media-player"

const courseTypeIcons = {
  grammar: SpellCheck,
  listening: Headphones,
  reading: FileText,
  vocabulary: BookOpen,
  writing: PenSquare,
  oral: Mic,
  simulation: Puzzle,
}

const courseTypeColors = {
  grammar: "#8E44AD",      // Purple
  listening: "#007BFF",    // Blue
  reading: "#16A085",      // Emerald
  vocabulary: "#2ECC71",   // Green
  writing: "#F39C12",      // Orange
  oral: "#9B59B6",        // Purple
  simulation: "#E74C3C",   // Red
}

// Map backend category to frontend course type
const mapCategoryToType = (category: string): CourseType => {
  const mapping: { [key: string]: CourseType } = {
    'GRAMMAR': 'grammar',
    'LISTENING': 'listening',
    'READING': 'reading',
    'VOCABULARY': 'vocabulary',
    'WRITING': 'writing',
    'ORAL': 'oral',
    'TCF_TEF': 'simulation'
  }
  return mapping[category] || 'grammar'
}

// Removed mock data - using only real backend data

// Beautiful real images for each course type
const getCourseImageByCourseType = (type: CourseType) => {
  const images = {
    grammar: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&h=450&fit=crop&q=80", // Books and grammar
    listening: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800&h=450&fit=crop&q=80", // Person with headphones
    reading: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&h=450&fit=crop&q=80", // Reading in library
    vocabulary: "https://images.unsplash.com/photo-1544717297-fa95b6ee9643?w=800&h=450&fit=crop&q=80", // Dictionary/words
    writing: "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=800&h=450&fit=crop&q=80", // Writing/notebook
    oral: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&h=450&fit=crop&q=80", // People speaking/conversation
    simulation: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=800&h=450&fit=crop&q=80", // Exam/test preparation
  }
  return images[type] || images.grammar
}

export default function CoursesPage() {
  const { lang } = useLang()
  const { user } = useAuth()
  const router = useRouter()
  const [selectedType, setSelectedType] = useState<CourseType | "all">("all")
  // Get real user subscription tier (convert from backend format: FREE -> free)
  const userTier: SubscriptionTier = user?.subscriptionTier
    ? (user.subscriptionTier.toLowerCase() as SubscriptionTier)
    : "free"
  const [selectedLevel, setSelectedLevel] = useState<string>("all")
  const [selectedTier, setSelectedTier] = useState<string>("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)
  const [loadingCourse, setLoadingCourse] = useState<string | null>(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 12

  const t = useCallback((fr: string, en: string) => (lang === "fr" ? fr : en), [lang])

  // Handle course selection with loading state
  const handleCourseSelect = useCallback((course: Course) => {
    router.push(`/cours/${course.id}`)
  }, [router])

  // Reset to first page on search or filter change
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentPage(1)
    }, 500)
    return () => clearTimeout(timer)
  }, [searchTerm, selectedType, selectedLevel])

  // Build query string with filters
  const typeFilter = selectedType !== 'all' ? selectedType.toUpperCase() : ''
  let levelFilter = ''
  if (selectedLevel === "beginner") {
    levelFilter = "A1,A2"
  } else if (selectedLevel === "intermediate") {
    levelFilter = "B1,B2"
  } else if (selectedLevel === "advanced") {
    levelFilter = "C1,C2"
  }
  const tierFilter = selectedLevel === "free" ? "FREE" : ""

  const apiUrl = `/courses?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(searchTerm)}&category=${typeFilter}&level=${levelFilter}&tier=${tierFilter}`

  // Fetch using SWR
  const { data: response, isLoading: loading } = useApi(apiUrl, { keepPreviousData: true })

  // Extract pagination
  const totalPages = response?.pagination?.totalPages || 1
  const totalCourses = response?.pagination?.total || 0

  // Transform backend data to frontend course format
  const { courses, allCourses } = useMemo(() => {
    if (response?.data && Array.isArray(response.data)) {
      const transformedCourses = response.data.map((course: any) => {
        const mappedType = mapCategoryToType(course.category)
        const tierValue = (course.subscriptionTier || 'FREE').toLowerCase() as SubscriptionTier
        
        const lessonsData = course.lessons_data || course.lessonsData || []
        let totalMinutes = 0
        if (lessonsData && Array.isArray(lessonsData) && lessonsData.length > 0) {
          totalMinutes = lessonsData.reduce((sum: number, lesson: any) => sum + (lesson.duration || 0), 0)
        }

        const hasVideoContent = lessonsData && lessonsData.some((lesson: any) => lesson.videoUrl)
        const isPDFContent = course.contentType === 'NOTE' || (!hasVideoContent && lessonsData && lessonsData.some((lesson: any) => lesson.content && !lesson.videoUrl))

        let courseImage = getCourseImageByCourseType(mappedType)
        if (hasVideoContent && lessonsData && lessonsData.length > 0) {
          const firstVideoLesson = lessonsData.find((lesson: any) => lesson.videoUrl)
          if (firstVideoLesson) {
             if (course.thumbnail) {
                courseImage = course.thumbnail;
             } else if (firstVideoLesson.videoUrl) {
                const cloudinaryUrl = firstVideoLesson.videoUrl;
                const publicIdMatch = cloudinaryUrl.match(/\/video\/upload\/(?:v\d+\/)?(.+?)(?:\.[^.]+)?$/);
                if (publicIdMatch) {
                   const publicId = publicIdMatch[1];
                   const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'dk5x9flh0';
                   courseImage = `https://res.cloudinary.com/${cloudName}/video/upload/w_400,h_300,c_fill,g_auto,so_10/${publicId}.jpg`;
                }
             }
          }
        }

        const availableLevels = course.availableLevels && Array.isArray(course.availableLevels) && course.availableLevels.length > 0
          ? course.availableLevels
          : [course.level]

        const availableSubscriptions = course.availableSubscriptions && Array.isArray(course.availableSubscriptions) && course.availableSubscriptions.length > 0
          ? course.availableSubscriptions.map((tier: string) => tier.toLowerCase() as SubscriptionTier)
          : [tierValue]

        const hasAccess = course.hasAccess !== undefined ? course.hasAccess : true
        const requiredTierForAccess = course.requiredTierForAccess
          ? (course.requiredTierForAccess as string).toLowerCase() as SubscriptionTier
          : tierValue

        return {
          id: course.id,
          title: course.title,
          titleEn: course.titleEn || course.title,
          description: course.description,
          descriptionEn: course.descriptionEn || course.description,
          level: course.level,
          availableLevels,
          availableSubscriptions,
          requiredTier: tierValue,
          requiredTierForAccess,
          hasAccess,
          type: mappedType,
          duration: isPDFContent ? 'PDF' : (totalMinutes > 0 ? `${totalMinutes} min` : '0 min'),
          lessons: course.lessons || 1,
          progress: 0,
          image: courseImage,
          authorName: (course.createdBy?.firstName && course.createdBy?.lastName)
            ? `${course.createdBy.firstName} ${course.createdBy.lastName}`
            : 'Instructeur',
          tags: course.tags || [],
          createdBy: course.createdBy?.role === 'ADMIN' ? 'admin' : 'manager',
          createdAt: course.createdAt,
          rating: course.rating || 0,
          enrolledCount: course.enrolledCount || 0,
          difficulty: course.level === 'A1' ? 1 : course.level === 'A2' ? 2 : course.level === 'B1' ? 3 : course.level === 'B2' ? 4 : 5,
          lessonsData: lessonsData
        }
      })
      return { courses: transformedCourses, allCourses: transformedCourses }
    }
    return { courses: [], allCourses: [] }
  }, [response])

  // Helper function to get active card styles based on color class
  const getActiveCardStyles = useCallback((colorClass: string) => {
    const styles = {
      purple: "border-purple-500 bg-purple-100 dark:bg-purple-900/10 dark:text-white shadow-md",
      blue: "border-blue-500 bg-blue-100 dark:bg-blue-900/10 dark:text-white shadow-md",
      emerald: "border-emerald-500 bg-emerald-100 dark:bg-emerald-900/10 dark:text-white shadow-md",
      green: "border-green-500 bg-green-100 dark:bg-green-900/10 dark:text-white shadow-md",
      orange: "border-orange-500 bg-orange-100 dark:bg-orange-900/10 dark:text-white shadow-md",
      red: "border-red-500 bg-red-100 dark:bg-red-900/10 dark:text-white shadow-md"
    }
    return styles[colorClass as keyof typeof styles] || styles.purple
  }, [])

  // Filter courses based on user tier, type, level, and search term
  const filteredCourses = useMemo(() => {
    let filtered = courses

    // Filter by type
    if (selectedType !== "all") {
      filtered = filtered.filter((course: Course) => course.type === selectedType)
    }

    // Filter by tier
    if (selectedTier !== "all") {
      filtered = filtered.filter((course: Course) =>
        course.requiredTier === selectedTier ||
        (course.availableSubscriptions && (course.availableSubscriptions as any[]).includes(selectedTier))
      )
    }

    // Filter by level - check availableLevels array (new system) or single level (old system)
    if (selectedLevel !== "all") {
      if (selectedLevel === "beginner") {
        // Check if course has A1 or A2 in availableLevels array
        filtered = filtered.filter((course: Course) => {
          const courseLevels = (course.availableLevels || [course.level]) as string[];
          return courseLevels.some(level => level === "A1" || level === "A2");
        });
      } else if (selectedLevel === "intermediate") {
        // Check if course has B1 or B2 in availableLevels array
        filtered = filtered.filter((course: Course) => {
          const courseLevels = (course.availableLevels || [course.level]) as string[];
          return courseLevels.some(level => level === "B1" || level === "B2");
        });
      } else if (selectedLevel === "advanced") {
        // Check if course has C1 or C2 in availableLevels array
        filtered = filtered.filter((course: Course) => {
          const courseLevels = (course.availableLevels || [course.level]) as string[];
          return courseLevels.some(level => level === "C1" || level === "C2");
        });
      }
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter((course: Course) =>
        course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.tags.some((tag: string) => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    // IMPORTANT: Don't filter by subscription here - show ALL courses
    // The backend already sets hasAccess flag correctly using hierarchy logic
    // Frontend will use hasAccess to show/hide upgrade prompts, not filter courses out
    // This allows PRO users to see all courses (with upgrade prompts for inaccessible ones)

    return filtered
  }, [courses, selectedType, selectedLevel, searchTerm, userTier])

  const courseTypes = useMemo(() => [
    { key: "grammar" as CourseType, labelFr: "Grammaire", labelEn: "Grammar", colorClass: "purple" },
    { key: "listening" as CourseType, labelFr: "Compréhension orale", labelEn: "Listening", colorClass: "blue" },
    { key: "reading" as CourseType, labelFr: "Compréhension écrite", labelEn: "Reading", colorClass: "emerald" },
    { key: "vocabulary" as CourseType, labelFr: "Vocabulaire", labelEn: "Vocabulary", colorClass: "green" },
    { key: "writing" as CourseType, labelFr: "Expression écrite", labelEn: "Writing", colorClass: "orange" },
    { key: "oral" as CourseType, labelFr: "Expression orale", labelEn: "Oral Expression", colorClass: "purple" },
    { key: "simulation" as CourseType, labelFr: "Méthodologie TCF/TEF", labelEn: "TCF/TEF Methodology", colorClass: "red" },
  ], [])

  const heroImages = useMemo(() => [
    "/images/cours/hero1.jpg",
    "/images/cours/hero2.jpg",
    "/images/cours/hero3.jpg",
    "/images/cours/hero4.jpg",
  ], [])

  // Calculate hero index based on 24-hour cycle
  // Changes every 24 hours by using the number of days since a fixed date
  const [heroIndex, setHeroIndex] = useState(() => {
    const now = new Date()
    // Get the number of days since epoch (rounded down)
    const daysSinceEpoch = Math.floor(now.getTime() / (1000 * 60 * 60 * 24))
    // Use modulo to cycle through images
    return daysSinceEpoch % heroImages.length
  })

  // Update hero index every hour to check if day has changed
  useEffect(() => {
    const updateHeroIndex = () => {
      const now = new Date()
      const daysSinceEpoch = Math.floor(now.getTime() / (1000 * 60 * 60 * 24))
      setHeroIndex(daysSinceEpoch % heroImages.length)
    }

    // Update immediately and then every hour
    updateHeroIndex()
    const interval = setInterval(updateHeroIndex, 60 * 60 * 1000) // Check every hour

    return () => clearInterval(interval)
  }, [heroImages.length])

  return (
    <PageShell>
      <main>
        {/* Enhanced Hero Section */}
        <section className="relative overflow-hidden border-b border-gray-200 transition-all duration-1000">
          <div className="absolute inset-0 -z-10 bg-gray-100 dark:bg-gray-950 overflow-hidden">
            <Image
              key={heroImages[heroIndex]}
              src={heroImages[heroIndex]}
              alt="Étudiant(e) en train d'apprendre avec un cahier et un ordinateur"
              fill
              className="absolute inset-0 w-full h-full object-cover opacity-80 dark:opacity-50"
              priority
            />
            {/* White overlay to ensure text readability */}
            <div className="absolute inset-0 bg-white/60 dark:bg-black/60" />
          </div>

          <div className="container relative mx-auto max-w-screen-2xl px-4 md:px-8 py-8 md:py-12">
            <div className="grid lg:grid-cols-3 gap-6 items-center">
              {/* Main Text Card */}
              <Card className="lg:col-span-2 p-8 border-none shadow-none bg-transparent">
                <div className="space-y-6">
                  <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white tracking-tight">
                    {t("Découvrez l'excellence", "Discover Excellence")}
                  </h1>
                  <p className="text-gray-700 dark:text-gray-300 mt-4 text-lg md:text-xl leading-relaxed max-w-3xl">
                    {t(
                      "Explorez notre collection de cours de français conçus par des experts pour tous les niveaux. Apprenez avec des méthodes modernes et interactives adaptées à votre rythme.",
                      "Explore our collection of French courses designed by experts for all levels. Learn with modern and interactive methods adapted to your pace."
                    )}
                  </p>
                </div>
              </Card>

              {/* Stats Card */}
              <Card className="p-6 bg-card border-gray-100 dark:border-gray-800 shadow-sm flex flex-col justify-center h-full">
                <div className="space-y-6">
                  <div className="flex flex-col gap-2 border-b border-gray-200 dark:border-gray-800 pb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                        {t("Cours disponibles", "Available courses")}
                      </span>
                      <div className="flex items-center gap-2">
                        {loading ? (
                          <span className="text-xl font-bold text-gray-400 dark:text-gray-500 animate-pulse">...</span>
                        ) : (
                          <span className="text-xl font-bold text-[#2ECC71] dark:text-[#2ECC71]">{allCourses.length}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 border-b border-gray-200 dark:border-gray-800 pb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                        {t("Étudiants actifs", "Active students")}
                      </span>
                      <div className="flex items-center gap-2">
                        {loading ? (
                          <span className="text-xl font-bold text-gray-400 dark:text-gray-500 animate-pulse">...</span>
                        ) : (
                          <span className="text-xl font-bold text-[#2ECC71] dark:text-[#2ECC71]">
                            {allCourses.reduce((sum: number, course: any) => sum + (course.enrolledCount || 0), 0)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                        {t("Note moyenne", "Average rating")}
                      </span>
                      <div className="flex items-center gap-2">
                        {loading ? (
                          <span className="text-xl font-bold text-gray-400 dark:text-gray-500 animate-pulse">...</span>
                        ) : (
                          <span className="text-xl font-bold text-[#2ECC71] dark:text-[#2ECC71]">
                            {(
                              allCourses.reduce((sum: number, course: any) => sum + (course.rating || 4.8), 0) / Math.max(1, allCourses.length)
                            ).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-10">

          {/* Search and Filters Section */}
          <section className="mb-8">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  className="pl-10 h-12 bg-card border-gray-200 dark:border-gray-800 text-foreground text-lg focus:ring-emerald-500 rounded-none shadow-sm"
                  placeholder={t("Rechercher un cours...", "Search for a course...")}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Course Type Explorer */}
          <section className="mb-10">
            <h2 className="text-xl font-semibold font-[var(--font-poppins)] mb-4 text-foreground">
              {t("Explorer par domaine", "Explore by domain")}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
              {courseTypes.map(({ key, labelFr, labelEn, colorClass }) => {
                const Icon = courseTypeIcons[key]
                const color = courseTypeColors[key]
                const isActive = selectedType === key

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedType(key)}
                    className={`group relative p-4 border transition-all duration-200 hover:shadow-md ${isActive
                      ? getActiveCardStyles(colorClass)
                      : "border-gray-200 dark:border-gray-700 bg-card hover:bg-accent"
                      }`}
                  >
                    <div className="flex flex-col items-center text-center space-y-2">
                      <Icon
                        className="h-6 w-6 transition-transform duration-200 group-hover:scale-110"
                        style={{ color }}
                      />
                      <div className="text-xs font-medium text-foreground">
                        {lang === "fr" ? labelFr : labelEn}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Course Content */}
          <section>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold font-[var(--font-poppins)] text-foreground">
                {selectedType === "all"
                  ? t("Tous les cours", "All Courses")
                  : t(
                    `Cours de ${courseTypes.find((t) => t.key === selectedType)?.labelFr}`,
                    `${courseTypes.find((t) => t.key === selectedType)?.labelEn} Courses`,
                  )
                }
              </h2>
              <div className="text-sm text-muted-foreground">
                {loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-3 h-3 border-2 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                    {t("Chargement...", "Loading...")}
                  </span>
                ) : (
                  `${filteredCourses.length} ${t("cours disponibles", "courses available")}`
                )}
              </div>
            </div>

        {/* Cours par abonnement */}
        <section className="mb-12 mt-10">
          <h2 className="text-xl font-semibold font-[var(--font-poppins)] mb-6 text-foreground">
            {t("Cours par abonnement", "Courses by subscription")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { key: "free", labelFr: "Tout gratuit", labelEn: "All Free", color: "#2ECC71" },
              { key: "essential", labelFr: "Essentiel", labelEn: "Essential", color: "#007BFF" },
              { key: "premium", labelFr: "Premium", labelEn: "Premium", color: "#F39C12" },
              { key: "pro", labelFr: "Pro", labelEn: "Pro", color: "#8E44AD" },
            ].map(({ key, labelFr, labelEn, color }) => (
              <div
                key={key}
                className={`group relative rounded-xl border bg-card p-6 hover:shadow-xl transition-all duration-300 cursor-pointer hover:-translate-y-1 ${
                  selectedTier === key ? "ring-2 ring-primary ring-offset-2" : ""
                }`}
                onClick={() => setSelectedTier(selectedTier === key ? "all" : key)}
              >
                <div className="absolute left-0 top-0 h-2 w-full rounded-t-xl" style={{ backgroundColor: color }} />
                <div className="flex items-center gap-3 mb-3">
                    <BookOpen className="h-6 w-6" style={{ color }} />
                  <span className="font-semibold text-base text-foreground">{lang === "fr" ? labelFr : labelEn}</span>
                </div>
                <div className="text-sm text-muted-foreground mb-4">
                  <span className="text-lg font-semibold text-foreground">{allCourses.filter((course: Course) => {
                    const tierHierarchy = { "FREE": 0, "ESSENTIAL": 1, "PREMIUM": 2, "PRO": 3 }
                    const keyTierLevel = tierHierarchy[key.toUpperCase() as keyof typeof tierHierarchy] || 0
                    const courseTierLevel = tierHierarchy[(course.requiredTier || "FREE").toUpperCase() as keyof typeof tierHierarchy] || 0
                    
                    const hasSub = course.availableSubscriptions && (course.availableSubscriptions as any[]).includes(key)
                    
                    return courseTierLevel <= keyTierLevel || hasSub
                  }).length}</span> {t("cours disponibles", "available courses")}
                </div>
              </div>
            ))
            }
          </div>
        </section>

              <Tabs value={selectedLevel} onValueChange={setSelectedLevel} className="w-full">
                <TabsList className="grid w-full grid-cols-4 bg-muted">
                  <TabsTrigger value="all" className="text-foreground">
                    {t("Tous les niveaux", "All Levels")}
                  </TabsTrigger>
                  <TabsTrigger value="beginner" className="text-foreground">
                    A1-A2
                  </TabsTrigger>
                  <TabsTrigger value="intermediate" className="text-foreground">
                    B1-B2
                  </TabsTrigger>
                  <TabsTrigger value="advanced" className="text-foreground">
                    C1-C2
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="mt-6">
                  <CourseGrid courses={filteredCourses} allCourses={allCourses} userTier={userTier} onCourseSelect={handleCourseSelect} loadingCourse={loadingCourse} loading={loading} />
                </TabsContent>

                <TabsContent value="beginner" className="mt-6">
                  <CourseGrid
                    courses={filteredCourses}
                    allCourses={allCourses}
                    userTier={userTier}
                    onCourseSelect={handleCourseSelect} loadingCourse={loadingCourse} loading={loading}
                  />
                </TabsContent>

                <TabsContent value="intermediate" className="mt-6">
                  <CourseGrid
                    courses={filteredCourses}
                    allCourses={allCourses}
                    userTier={userTier}
                    onCourseSelect={handleCourseSelect} loadingCourse={loadingCourse} loading={loading}
                  />
                </TabsContent>

                <TabsContent value="advanced" className="mt-6">
                  <CourseGrid
                    courses={filteredCourses}
                    allCourses={allCourses}
                    userTier={userTier}
                    onCourseSelect={handleCourseSelect} loadingCourse={loadingCourse} loading={loading}
                  />
                </TabsContent>
              </Tabs>

              {/* Pagination Controls */}
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalCourses={totalCourses}
                itemsPerPage={itemsPerPage}
                t={t}
              />
            </section>


          {/* Media Player for Selected Course */}
          {selectedCourse && (
            <section className="mt-8">
              <div className="bg-card border p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">
                    {t("Cours sélectionné", "Selected Course")}: {lang === "fr" ? selectedCourse.title : selectedCourse.titleEn}
                  </h3>
                  <Button variant="outline" size="sm" onClick={() => setSelectedCourse(null)}>
                    {t("Fermer", "Close")}
                  </Button>
                </div>
                {selectedCourse.lessonsData && selectedCourse.lessonsData.length > 0 ? (
                  <>
                    {(() => {
                      // Find the first lesson with a video URL
                      const videoLesson = selectedCourse.lessonsData.find(lesson => lesson.videoUrl)
                      const pdfLesson = selectedCourse.lessonsData.find(lesson => lesson.content && lesson.content.endsWith('.pdf'))
                      const textLesson = selectedCourse.lessonsData.find(lesson => lesson.content && !lesson.content.endsWith('.pdf'))

                      if (videoLesson && videoLesson.videoUrl) {
                        return (
                          <div className="bg-gray-100 p-8 text-center">
                            <p className="text-gray-600">Video player temporarily disabled</p>
                            <p className="text-sm text-gray-500 mt-2">Video URL: {videoLesson.videoUrl}</p>
                          </div>
                        )
                      } else if (pdfLesson) {
                        return (
                          <div className="mt-4">
                            <p className="text-sm font-medium mb-2">{t("Matériel de cours", "Course Material")}</p>
                            <iframe
                              src={pdfLesson.content}
                              className="w-full h-96 border"
                              title={t("Matériel PDF", "PDF Material")}
                            />
                            <a
                              href={pdfLesson.content}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-block text-primary hover:underline text-sm"
                            >
                              {t("Télécharger le PDF", "Download PDF")} ↗
                            </a>
                          </div>
                        )
                      } else if (textLesson) {
                        return (
                          <div className="bg-muted p-6 mt-4">
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {textLesson.content}
                            </p>
                          </div>
                        )
                      } else {
                        return (
                          <div className="bg-muted p-8 text-center">
                            <p className="text-muted-foreground">
                              {t("Aucun contenu disponible pour ce cours", "No content available for this course")}
                            </p>
                          </div>
                        )
                      }
                    })()}
                  </>
                ) : (
                  <div className="bg-muted p-8 text-center">
                    <p className="text-muted-foreground">
                      {t("Aucun contenu disponible pour ce cours", "No content available for this course")}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </PageShell>
  )
}

function CourseGrid({ courses, allCourses, userTier, onCourseSelect, loadingCourse, loading }: { courses: any[]; allCourses: any[]; userTier: SubscriptionTier; onCourseSelect?: (course: Course) => void; loadingCourse?: string | null; loading?: boolean }) {
  const { lang } = useLang()
  const t = useCallback((fr: string, en: string) => (lang === "fr" ? fr : en), [lang])
  const [enrolling, setEnrolling] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())

  // Load existing favorites on component mount
  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const response = await apiClient.get('/favorites?contentType=COURSE')
        if ((response as any).success && (response as any).data?.favorites) {
          const favoriteIds = new Set<string>((response as any).data.favorites.map((fav: any) => fav.contentId))
          setFavorites(favoriteIds)
        }
      } catch (error) {
        console.error('Error loading favorites:', error)
      }
    }
    loadFavorites()
  }, [])

  const handleEnrollAndSelect = async (course: Course) => {
    try {
      setEnrolling(course.id)

      // Check if already enrolled first to avoid 409 error
      try {
        const enrolledResponse = await apiClient.get('/courses/enrolled')
        const enrolledCourses = (enrolledResponse as any).data?.courses || (enrolledResponse as any).data || []
        const isAlreadyEnrolled = enrolledCourses.some((c: any) => c.id === course.id)

        if (isAlreadyEnrolled) {
          // Already enrolled, just select the course
          onCourseSelect?.(course)
          return
        }
      } catch (checkError) {
        // If check fails, proceed with enrollment attempt
      }

      // Call enrollment endpoint
      const response = await apiClient.post(`/courses/${course.id}/enroll`)
      if ((response as any).success) {
        toast.success(t("Inscription réussie!", "Successfully enrolled!"))
      }
    } catch (error: any) {
      // If already enrolled (409), that's fine - just select the course silently
      if (error.response?.status === 409 || error.status === 409) {
        // Silently handle - user is already enrolled
      } else {
        // Only show error for other issues
        toast.error(t("Erreur lors de l'inscription", "Error enrolling in course"))
        console.error('Error enrolling in course:', error)
      }
    } finally {
      setEnrolling(null)
      // Always select the course to show the media player
      onCourseSelect?.(course)
    }
  }

  const handleToggleFavorite = async (e: React.MouseEvent, courseId: string) => {
    e.stopPropagation()
    try {
      const isFavorited = favorites.has(courseId)
      if (isFavorited) {
        // Remove from favorites
        const response = await apiClient.get(`/favorites/check?contentId=${courseId}&contentType=COURSE`)
        if ((response as any).success && (response as any).data?.isFavorited) {
          // Get the favorite ID and delete it
          const favResponse = await apiClient.get(`/favorites?contentType=COURSE`)
          const fav = (favResponse as any).data?.favorites?.find((f: any) => f.contentId === courseId)
          if (fav) {
            await apiClient.delete(`/favorites/${fav.id}`)
          }
        }
      } else {
        // Add to favorites
        await apiClient.post(`/favorites`, {
          contentId: courseId,
          contentType: 'COURSE',
          folder: 'Mes Cours',
          tags: ['course'],
          notes: ''
        })
      }
      // Toggle local state
      const newFavorites = new Set(favorites)
      if (isFavorited) {
        newFavorites.delete(courseId)
      } else {
        newFavorites.add(courseId)
      }
      setFavorites(newFavorites)

      // Show success message
      if (isFavorited) {
        toast.success(t("Retiré des favoris", "Removed from favorites"))
      } else {
        toast.success(t("Ajouté aux favoris", "Added to favorites"))
      }
    } catch (error) {
      console.error('Error toggling favorite:', error)
      toast.error(t("Erreur lors de la mise à jour des favoris", "Error updating favorites"))
    }
  }

  const tierHierarchy: Record<SubscriptionTier, SubscriptionTier[]> = useMemo(() => ({
    free: ["free"],
    essential: ["free", "essential"],
    premium: ["free", "essential", "premium"],
    pro: ["free", "essential", "premium", "pro"],
  }), [])

  const canAccess = useCallback((course: any) => {
    // Use hasAccess from backend if available (most reliable - uses hierarchy logic)
    if (course.hasAccess !== undefined) {
      return course.hasAccess;
    }

    // IMPORTANT: FREE courses are always accessible to everyone
    const isFreeCourse = course.requiredTier === "free" ||
      (course.availableSubscriptions && Array.isArray(course.availableSubscriptions) && course.availableSubscriptions.includes("free"));

    if (isFreeCourse) {
      return true; // Everyone can access FREE courses
    }

    // Fallback: For paid courses, check if user's subscription tier is in course's availableSubscriptions array
    const courseSubscriptions = course.availableSubscriptions && Array.isArray(course.availableSubscriptions) && course.availableSubscriptions.length > 0
      ? course.availableSubscriptions
      : [course.requiredTier];

    // Use tier hierarchy: pro can access all, premium can access premium/essential, etc.
    return tierHierarchy[userTier].some(tier => courseSubscriptions.includes(tier));
  }, [userTier, tierHierarchy])

  const getTierBadgeColor = useCallback((tier: SubscriptionTier) => {
    switch (tier) {
      case "free":
        return "bg-green-50 dark:bg-green-900/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-700 font-medium"
      case "essential":
        return "bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700 font-medium"
      case "premium":
        return "bg-orange-50 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-700 font-medium"
      case "pro":
        return "bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700 font-medium"
      default:
        return "bg-gray-50 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 font-medium"
    }
  }, [])

  // Check if there are courses in database but user doesn't have access (subscription issue)
  // This happens when filteredCourses is empty but allCourses has courses that require higher subscription
  const hasCoursesButNoAccess = useMemo(() => {
    if (allCourses.length === 0) return false; // No courses in database

    // Check if any course in allCourses has hasAccess=false (uses backend's hierarchy logic)
    const hasInaccessibleCourses = allCourses.some((course: any) => {
      // Use hasAccess from backend if available (most reliable)
      if (course.hasAccess !== undefined) {
        return !course.hasAccess;
      }

      // Fallback: Check using hierarchy
      const isFreeCourse = course.requiredTier === "free" ||
        (course.availableSubscriptions && Array.isArray(course.availableSubscriptions) && course.availableSubscriptions.includes("free"));

      if (isFreeCourse) return false; // FREE courses are accessible

      // Use tier hierarchy to check access
      const courseSubscriptions = course.availableSubscriptions && Array.isArray(course.availableSubscriptions) && course.availableSubscriptions.length > 0
        ? course.availableSubscriptions
        : [course.requiredTier];

      // Check if user's tier can access any of the course's subscription tiers
      return !tierHierarchy[userTier].some(tier => courseSubscriptions.includes(tier));
    });

    return hasInaccessibleCourses && courses.length === 0;
  }, [allCourses, courses, userTier, tierHierarchy]);

  // Show courses even if filteredCourses is empty (they might be filtered by type/level)
  // Only show "no courses" if there are truly no courses from API
  if (courses.length === 0 && !(loading ?? false)) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 mx-auto mb-4 bg-muted/50 rounded-full flex items-center justify-center">
          <BookOpen className="w-8 h-8 text-muted-foreground" />
        </div>
        {hasCoursesButNoAccess ? (
          <>
            <h3 className="text-lg font-semibold mb-2 text-foreground">
              {t("Votre abonnement ne vous permet pas d'avoir accès à ce contenu", "Your subscription does not allow you to access this content")}
            </h3>
            <p className="text-muted-foreground mb-4">
              {t("Mettez à niveau votre abonnement pour accéder à plus de cours", "Upgrade your subscription to access more courses")}
            </p>
            <Button
              onClick={() => window.location.href = '/abonnement'}
              className="bg-green-600 hover:bg-green-700 text-black font-medium"
            >
              {t("Changer de plan", "Change plan")}
            </Button>
          </>
        ) : (
          <>
            <h3 className="text-lg font-semibold mb-2 text-foreground">
              {t("Aucun cours disponible", "No courses available")}
            </h3>
            <p className="text-muted-foreground">
              {t("Les cours seront bientôt disponibles", "Courses will be available soon")}
            </p>
          </>
        )}
      </div>
    )
  }

  if (loading && courses.length === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="border border-gray-200/50 dark:border-white/5 bg-card overflow-hidden animate-pulse">
            <div className="aspect-video bg-muted" />
            <div className="p-5">
              <div className="h-4 bg-muted rounded w-1/3 mb-4" />
              <div className="h-6 bg-muted rounded w-3/4 mb-2" />
              <div className="h-4 bg-muted rounded w-full mb-2" />
              <div className="h-4 bg-muted rounded w-2/3" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {courses.map((course) => {
        const hasAccess = canAccess(course)

        return (
          <div
            key={course.id}
            className="group  border border-gray-200/50 dark:border-white/5 bg-card overflow-hidden transition-all duration-200 hover:shadow-lg hover:border-primary/50 dark:hover:border-primary/30"
          >
            <div className="relative aspect-video overflow-hidden">
              <Image
                src={getCourseImage(course)}
                alt={getImageAltText('course', lang === "fr" ? course.title : course.titleEn, course.category, course.level)}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-200"
              />
              {!hasAccess && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-10">
                  <div className="text-center p-4">
                    <Lock className="h-8 w-8 mx-auto mb-2 text-white" />
                    <p className="text-white font-semibold mb-2 text-sm">
                      {t("Abonnement requis", "Subscription required")}
                    </p>
                    <p className="text-white/80 text-xs">
                      {(() => {
                        const requiredTier = course.requiredTierForAccess || course.requiredTier;
                        return requiredTier === "essential"
                          ? t("Nécessite Essentiel", "Requires Essential")
                          : requiredTier === "premium"
                            ? t("Nécessite Premium", "Requires Premium")
                            : requiredTier === "pro"
                              ? t("Nécessite Pro+", "Requires Pro+")
                              : t("Abonnement requis", "Subscription required");
                      })()}
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <Badge className="bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white font-medium shadow-sm">
                  {course.level}
                </Badge>
                {(course.requiredTier === "free" || (course.availableSubscriptions && (course.availableSubscriptions as any[]).includes("free"))) && (
                  <Badge variant="outline" className="border-green-500 text-green-600 bg-green-50 dark:bg-green-900/20">{t("Gratuit", "Free")}</Badge>
                )}
              </div>
              <div className="absolute top-3 right-3 flex flex-col gap-2">
                <div className="flex items-center gap-1 bg-white/90 dark:bg-gray-800/90 px-2 py-1 text-xs font-medium shadow-sm">
                  <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                  <span className="text-gray-900 dark:text-white">{course.rating}</span>
                </div>
                <button
                  onClick={(e) => handleToggleFavorite(e, course.id)}
                  className={`p-2 shadow-sm transition-all ${favorites.has(course.id)
                    ? 'bg-yellow-400 text-white'
                    : 'bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white hover:bg-yellow-400 hover:text-white'
                    }`}
                >
                  <Bookmark className={`h-4 w-4 ${favorites.has(course.id) ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center gap-2 mb-2">
                <div className="text-xs flex items-center gap-1 text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {course.duration}
                </div>
                <div className="text-xs flex items-center gap-1 text-muted-foreground">
                  <BookOpen className="h-3 w-3" />
                  {course.lessons} {t("leçons", "lessons")}
                </div>
                <div className="text-xs flex items-center gap-1 text-muted-foreground">
                  <Users className="h-3 w-3" />
                  {course.enrolledCount}
                </div>
              </div>

              <h3 className="font-semibold text-lg mb-2 line-clamp-2 text-foreground">
                {lang === "fr" ? course.title : course.titleEn}
              </h3>

              <p className="text-sm mb-3 line-clamp-2 text-muted-foreground">
                {lang === "fr" ? course.description : course.descriptionEn}
              </p>

              <div className="flex items-center justify-between mb-3">
                <div className="text-xs text-muted-foreground">
                  {t("Par", "By")} {course.authorName}
                </div>
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className={`w-2 h-2 rounded-full ${i < Math.floor(course.rating)
                        ? 'bg-yellow-400'
                        : 'bg-gray-200 dark:bg-gray-500'
                        }`}
                    />
                  ))}
                </div>
              </div>

              {course.progress > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground">{t("Progression", "Progress")}</span>
                    <span className="text-muted-foreground">{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} />
                </div>
              )}

              <Button
                className={`w-full gap-2 ${hasAccess ? 'bg-green-600 hover:bg-green-700 text-black font-medium' : ''}`}
                disabled={!hasAccess || enrolling === course.id || loadingCourse === course.id}
                variant={hasAccess ? "default" : "outline"}
                onClick={() => hasAccess && handleEnrollAndSelect(course)}
              >
                {loadingCourse === course.id ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600/20 border-t-emerald-600" />
                    {t("Chargement...", "Loading...")}
                  </>
                ) : enrolling === course.id ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600/20 border-t-emerald-600" />
                    {t("Inscription...", "Enrolling...")}
                  </>
                ) : hasAccess ? (
                  <>
                    <Play className="h-4 w-4" />
                    {course.progress > 0 ? t("Continuer", "Continue") : t("Commencer", "Start")}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {t("Passer en", "Upgrade to")}{" "}
                    {(() => {
                      const requiredTier = course.requiredTierForAccess || course.requiredTier;
                      return requiredTier === "essential"
                        ? t("Essentiel", "Essential")
                        : requiredTier === "premium"
                          ? t("Premium", "Premium")
                          : requiredTier === "pro"
                            ? t("Pro+", "Pro+")
                            : t("Premium", "Premium");
                    })()}
                  </>
                )}
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Pagination Component
const PaginationControls = ({
  currentPage,
  totalPages,
  onPageChange,
  totalCourses,
  itemsPerPage,
  t
}: {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  totalCourses: number
  itemsPerPage: number
  t: (fr: string, en: string) => string
}) => {
  const getVisiblePages = () => {
    const delta = 2
    const range = []
    const rangeWithDots = []

    for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
      range.push(i)
    }

    if (currentPage - delta > 2) {
      rangeWithDots.push(1, '...')
    } else {
      rangeWithDots.push(1)
    }

    rangeWithDots.push(...range)

    if (currentPage + delta < totalPages - 1) {
      rangeWithDots.push('...', totalPages)
    } else if (totalPages > 1) {
      rangeWithDots.push(totalPages)
    }

    return rangeWithDots
  }

  if (totalPages <= 1) return null

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
      {/* Results info */}
      <div className="text-sm text-muted-foreground">
        {t(
          `Affichage de ${Math.min((currentPage - 1) * itemsPerPage + 1, totalCourses)} à ${Math.min(currentPage * itemsPerPage, totalCourses)} sur ${totalCourses} cours`,
          `Showing ${Math.min((currentPage - 1) * itemsPerPage + 1, totalCourses)} to ${Math.min(currentPage * itemsPerPage, totalCourses)} of ${totalCourses} courses`
        )}
      </div>

      {/* Pagination controls */}
      <div className="flex items-center gap-2">
        {/* Previous button */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="flex items-center gap-1"
        >
          <ChevronLeft className="h-4 w-4" />
          {t("Précédent", "Previous")}
        </Button>

        {/* Page numbers */}
        <div className="flex items-center gap-1">
          {getVisiblePages().map((page, index) => (
            <Button
              key={index}
              variant={page === currentPage ? "default" : "outline"}
              size="sm"
              onClick={() => typeof page === 'number' && onPageChange(page)}
              disabled={page === '...'}
              className={`w-8 h-8 p-0 ${page === currentPage
                ? 'bg-primary text-primary-foreground'
                : page === '...'
                  ? 'cursor-default'
                  : 'hover:bg-muted'
                }`}
            >
              {page}
            </Button>
          ))}
        </div>

        {/* Next button */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="flex items-center gap-1"
        >
          {t("Suivant", "Next")}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}


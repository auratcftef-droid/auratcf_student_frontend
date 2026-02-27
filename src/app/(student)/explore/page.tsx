"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import PageShell from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  BookOpen,
  FileText,
  Layers,
  TrendingUp,
  Zap,
  Star,
  Clock,
  Users,
  ChevronRight,
  Sparkles
} from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLang } from "@/components/language-provider"
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/zuyd-animation"

interface Course {
  id: string
  title: string
  description: string
  thumbnail?: string
  image?: string
  level: string
  rating: number
  enrolledCount: number
  duration: number
  category: string
  type: string
}

export default function ExploreHub() {
  const { t, lang } = useLang()
  const [exploreData, setExploreData] = useState<{
    trending: Course[]
    newest: Course[]
    recommended: Course[]
  } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchExploreData = async () => {
      try {
        const response = await apiClient.get('/courses/explore')
        if (response.success) {
          setExploreData(response.data as { trending: Course[]; newest: Course[]; recommended: Course[]; })
        }
      } catch (error) {
        console.error('Error fetching explore data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchExploreData()
  }, [])

  const CourseCard = ({ course }: { course: Course }) => (
    <Link href={`/cours`} className="flex-none w-[280px] group">
      <div className="relative aspect-video  overflow-hidden mb-3 border border-gray-200/50 dark:border-white/5">
        <Image
          src={course.image || course.thumbnail || "https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=800&q=80"}
          alt={course.title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute top-2 left-2 flex gap-1">
          <Badge className="bg-white/90 dark:bg-gray-800/90 text-gray-900 dark:text-white border-none shadow-sm text-[10px] px-1.5 h-5">
            {course.level}
          </Badge>
        </div>
      </div>
      <h3 className="font-semibold text-sm line-clamp-1 mb-1 group-hover:text-primary transition-colors">
        {course.title}
      </h3>
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
          <span>{course.rating || 4.5}</span>
        </div>
        <div className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          <span>{course.enrolledCount || 0}</span>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          <span>{course.duration || 15} min</span>
        </div>
      </div>
    </Link>
  )

  const Section = ({ title, courses, icon: Icon, href }: { title: string, courses: Course[], icon: any, href: string }) => (
    <FadeIn>
      <section className="mb-12 last:mb-0">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <h2 className="text-xl font-bold font-[var(--font-poppins)]">{title}</h2>
          </div>
          <Link href={href}>
            <Button variant="ghost" size="sm" className="text-primary hover:text-primary/80 gap-1">
              {lang === "fr" ? "Voir tout" : "See all"}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-6 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex-none w-[280px] animate-pulse">
                <div className="aspect-video bg-muted  mb-3" />
                <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : courses?.length > 0 ? (
          <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        ) : (
          <div className="py-12 text-center border  border-dashed">
            <p className="text-muted-foreground">
              {lang === "fr" ? "Aucun cours trouvé" : "No courses found"}
            </p>
          </div>
        )}
      </section>
    </FadeIn>
  )

  return (
    <PageShell>
      <main className="min-h-screen bg-background">
        {/* Modern Hero */}
        <section className="relative h-[40vh] min-h-[300px] flex items-center justify-center overflow-hidden">
          <Image
            src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1920&q=80"
            alt="Explore"
            fill
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
          <div className="relative z-10 w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <Badge variant="outline" className="mb-4 border-primary text-primary px-3 py-1 bg-primary/5">
                {lang === "fr" ? "Découverte" : "Discovery"}
              </Badge>
              <h1 className="text-4xl md:text-6xl font-black font-[var(--font-poppins)] mb-6 tracking-tight">
                {lang === "fr" ? "Explorez votre avenir" : "Explore Your Future"}
              </h1>
              <p className="text-lg text-muted-foreground mb-8 line-clamp-2 max-w-lg">
                {lang === "fr"
                  ? "Découvrez des cours conçus pour propulser votre carrière et maîtriser la langue française."
                  : "Discover courses designed to propel your career and master the French language."}
              </p>
              <div className="flex flex-wrap gap-4">
                <Link href="/cours">
                  <Button size="lg" className="px-8">
                    {lang === "fr" ? "Parcourir tout" : "Browse All"}
                  </Button>
                </Link>
                <Link href="/test-niveau">
                  <Button size="lg" variant="outline" className="px-8">
                    {lang === "fr" ? "Évaluer mon niveau" : "Test My Level"}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Categories / Quick Actions */}
        <FadeIn>
          <section className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 -mt-10 relative z-20 mb-16">
            <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link href="/cours" className="group p-6  border bg-card/80 backdrop-blur-md hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
                <div className="p-3 bg-blue-500/10  w-fit mb-4 group-hover:bg-blue-500/20 transition-colors">
                  <BookOpen className="h-6 w-6 text-blue-500" />
                </div>
                <h3 className="text-lg font-bold mb-2">{lang === "fr" ? "Catalogue Cours" : "Course Catalog"}</h3>
                <p className="text-sm text-muted-foreground">{lang === "fr" ? "Accédez à plus de 500 modules de formation." : "Access over 500 training modules."}</p>
              </Link>
              <Link href="/tests" className="group p-6  border bg-card/80 backdrop-blur-md hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
                <div className="p-3 bg-purple-500/10  w-fit mb-4 group-hover:bg-purple-500/20 transition-colors">
                  <FileText className="h-6 w-6 text-purple-500" />
                </div>
                <h3 className="text-lg font-bold mb-2">{lang === "fr" ? "Examens & Tests" : "Exams & Tests"}</h3>
                <p className="text-sm text-muted-foreground">{lang === "fr" ? "Préparez-vous au TCF, TEF et DELF/DALF." : "Prepare for TCF, TEF and DELF/DALF."}</p>
              </Link>
              <Link href="/abonnement" className="group p-6  border bg-card/80 backdrop-blur-md hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
                <div className="p-3 bg-green-500/10  w-fit mb-4 group-hover:bg-green-500/20 transition-colors">
                  <Layers className="h-6 w-6 text-green-500" />
                </div>
                <h3 className="text-lg font-bold mb-2">{lang === "fr" ? "Plans & Tarifs" : "Plans & Pricing"}</h3>
                <p className="text-sm text-muted-foreground">{lang === "fr" ? "Choisissez l'abonnement qui vous correspond." : "Choose the subscription that fits you."}</p>
              </Link>
            </StaggerContainer>
          </section>
        </FadeIn>

        {/* Dynamic Collections */}
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pb-20">
          <Section
            title={lang === "fr" ? "Recommandés pour vous" : "Recommended for You"}
            courses={exploreData?.recommended || []}
            icon={Sparkles}
            href="/cours"
          />
          <Section
            title={lang === "fr" ? "Tendances actuelles" : "Trending Now"}
            courses={exploreData?.trending || []}
            icon={TrendingUp}
            href="/cours?sort=trending"
          />
          <Section
            title={lang === "fr" ? "Nouveautés" : "Newest Additions"}
            courses={exploreData?.newest || []}
            icon={Zap}
            href="/cours?sort=newest"
          />
        </div>
      </main>
    </PageShell>
  )
}



"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { useAuth } from "@/contexts/AuthContext"
import { StudySessionProvider } from "@/contexts/StudySessionContext"
import { useRouter } from "next/navigation"
import PageShell from "@/components/page-shell"
import PersonalizedGreeting from "@/components/personalized-greeting"
import SmartDashboard from "@/components/smart-dashboard"
import EnhancedHero from "@/components/enhanced-hero"
import Image from "next/image"
import Link from "next/link"
import { MessageSquare, Sparkles, ChevronRight } from "lucide-react"
import { SocialFeedWidget } from "@/components/social-feed-widget"
import { AchievementPopup } from "@/components/AchievementPopup"
import { useDashboardSocket } from "@/hooks/useDashboardSocket"
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/zuyd-animation"

// Dynamic imports for better performance
const Snapshot = dynamic(() => import("@/components/snapshot"), {
  loading: () => <div className="h-32 w-full zuyd-skeleton" />,
})

const CourseExplorer = dynamic(() => import("@/components/course-explorer"), {
  loading: () => <div className="h-64 w-full zuyd-skeleton" />,
})

const TestsPanel = dynamic(() => import("@/components/tests-panel"), {
  loading: () => <div className="h-48 w-full zuyd-skeleton" />,
})

const LiveSessions = dynamic(() => import("@/components/live-sessions"), {
  loading: () => <div className="h-40 w-full zuyd-skeleton" />,
})

const Upsell = dynamic(() => import("@/components/upsell"), {
  loading: () => <div className="h-32 w-full zuyd-skeleton" />,
})

// Background images for the rotating effect
const backgroundImages = [
  {
    url: "/images/home/bg1.jpg", // French classroom
    gradient: "from-blue-100/30 via-purple-50/20 to-pink-100/30"
  },
  {
    url: "/images/home/bg2.jpg", // French cafe
    gradient: "from-green-100/30 via-blue-50/20 to-cyan-100/30"
  },
  {
    url: "/images/home/bg3.jpg", // French library
    gradient: "from-purple-100/30 via-pink-50/20 to-red-100/30"
  },
  {
    url: "/images/home/bg4.jpg", // French landscape
    gradient: "from-yellow-100/30 via-orange-50/20 to-red-100/30"
  },
  {
    url: "/images/home/bg5.jpg", // French architecture
    gradient: "from-cyan-100/30 via-teal-50/20 to-green-100/30"
  }
]

export default function StudentHomePage() {
  const { user, loading, isAuthenticated, isStudent } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  // const [currentImageIndex, setCurrentImageIndex] = useState(0) // Removed for static bg

  // Real-time Dashboard Updates
  const { lastAchievement, clearAchievement } = useDashboardSocket()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Removed interval for background rotation


  // Redirect if not authenticated or not a student
  useEffect(() => {
    if (!loading && mounted) {
      if (!isAuthenticated) {
        router.replace('/connexion')
        return
      }

      if (!isStudent && user) {
        // Non-students not allowed in student app
        router.replace('/welcome')
      }
    }
  }, [loading, isAuthenticated, isStudent, user, router, mounted])

  // Show skeleton while checking authentication or redirecting
  if (!mounted || loading || !isAuthenticated || !isStudent) {
    return (
      <main className="font-sans bg-background min-h-screen">
        <div className="container mx-auto px-4 md:px-8 py-8 space-y-8">
          {/* Greeting skeleton */}
          <div className="h-24 bg-muted/50 rounded-xl animate-pulse" />
          {/* Dashboard cards skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-28 bg-muted/50 rounded-xl animate-pulse" />
            ))}
          </div>
          {/* Activity section skeleton */}
          <div className="h-52 bg-muted/50 rounded-xl animate-pulse" />
          {/* Courses skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-52 bg-muted/50 rounded-xl animate-pulse" />
            ))}
          </div>
          {/* Tests skeleton */}
          <div className="h-40 bg-muted/50 rounded-xl animate-pulse" />
        </div>
      </main>
    )
  }

  return (
    <main className="font-sans bg-background dark:bg-slate-950/50 min-h-screen relative text-foreground">
      {/* Clean Enterprise Background - No rotating images */}
      <div className="fixed inset-0 -z-10 bg-background dark:bg-slate-950/50" />

      <PageShell>
        <StudySessionProvider>
          {/* Skip to content for accessibility */}
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:px-3 focus:py-2 focus:bg-card focus:text-foreground focus:ring-2 focus:ring-[#007BFF] rounded z-50"
          >
            Skip to content
          </a>

          {/* Enhanced Layout with Full Width */}
          <div className="min-h-screen relative z-10">
            {/* Personalized Greeting Header */}
            <PersonalizedGreeting />

            {/* Main Content Container */}
            <div id="content" className="container mx-auto px-4 md:px-8">
              {/* Smart Dashboard Analytics */}
              <SmartDashboard />

              {/* Enhanced Hero Section */}
              <EnhancedHero />

              {/* Traditional Components Enhanced */}
              <StaggerContainer className="space-y-8">
                <StaggerItem><Snapshot /></StaggerItem>
                <StaggerItem><CourseExplorer /></StaggerItem>
                <StaggerItem><TestsPanel /></StaggerItem>
                <StaggerItem><LiveSessions /></StaggerItem>
                <StaggerItem><Upsell /></StaggerItem>
              </StaggerContainer>
            </div>

            {/* AI Chat Access Button — Zuyd sharp corners, emerald brand */}
            <div className="fixed bottom-6 right-6 z-50">
              <Link href="/ai-chat">
                <div className="bg-emerald-600 hover:bg-emerald-700 text-white p-4 shadow-lg hover:shadow-zuyd-hover transition-all duration-200 cursor-pointer group flex items-center gap-3">
                  <div className="relative">
                    <MessageSquare className="h-6 w-6" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 border-2 border-white animate-pulse" />
                  </div>
                  <div className="hidden sm:block">
                    <p className="font-semibold text-sm">Assistant IA</p>
                    <p className="text-xs opacity-90">Chat avec Aura</p>
                  </div>
                  <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>
            </div>
          </div>
        </StudySessionProvider>
        <AchievementPopup
          achievement={lastAchievement}
          onClose={clearAchievement}
        />
      </PageShell>
    </main>
  )
}
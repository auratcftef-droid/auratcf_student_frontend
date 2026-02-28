"use client"

import React, { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, Sun, Moon, Sunrise, Sunset, Flame, Target } from "lucide-react"
import { useLang } from "./language-provider"
import { useSession } from "./use-session"
import { useStudySession } from "@/contexts/StudySessionContext"
import { apiClient } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Play } from "lucide-react"

const motivationalQuotes = [
  {
    fr: "Chaque mot appris vous rapproche de vos rêves.",
    en: "Every word learned brings you closer to your dreams."
  },
  {
    fr: "La persévérance est la clé de la maîtrise du français.",
    en: "Perseverance is the key to mastering French."
  },
  {
    fr: "Votre accent n'est pas un défaut, c'est votre signature.",
    en: "Your accent isn't a flaw, it's your signature."
  },
  {
    fr: "Aujourd'hui est une nouvelle opportunité d'apprendre.",
    en: "Today is a new opportunity to learn."
  },
  {
    fr: "Le français vous ouvre les portes du monde.",
    en: "French opens doors to the world for you."
  }
]

export default function PersonalizedGreeting() {
  const { t, lang } = useLang()
  const { user, isAuthenticated } = useSession()
  const { studySession, studyTimer, startStudySession, loading } = useStudySession()

  // -- HOOKS MOVED TO TOP LEVEL --
  const [currentTime, setCurrentTime] = useState(new Date())
  const [mounted, setMounted] = useState(false)
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [aiMessages, setAiMessages] = useState<any>(null)
  const [loadingData, setLoadingData] = useState(true)
  const [userLocation, setUserLocation] = useState<{ city: string, country: string } | null>(null)

  // Declare functions first
  const fetchDashboardData = async () => {
    try {
      const response = await apiClient.get('/home/dashboard')
      if (response.success) {
        setDashboardData(response.data)
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoadingData(false)
    }
  }

  const fetchAIMessages = async () => {
    try {
      const response = await apiClient.get('/home/ai-messages')
      if (response.success) {
        setAiMessages(response.data)
      }
    } catch (error) {
      console.error('Error fetching AI messages:', error)
    }
  }

  // Location Effect
  useEffect(() => {
    // Attempt to get location if not already present in user profile
    const detectLocation = async () => {
      if (user?.city && user?.country) {
        setUserLocation({ city: user.city, country: user.country })
        return
      }

      // Only fetch if authenticated
      if (!isAuthenticated) return

      try {
        // Use a free IP geolocation service
        const response = await fetch('https://ipapi.co/json/')
        const data = await response.json()

        if (data.city && data.country_name) {
          const newLocation = { city: data.city, country: data.country_name }
          setUserLocation(newLocation)

          // Update backend profile with detected location
          await apiClient.put('/users/profile', {
            city: data.city,
            country: data.country_name
          })
        }
      } catch (error) {
        console.warn('Failed to detect location:', error)
      }
    }

    if (isAuthenticated) {
      detectLocation() // Call inside, but effect runs unconditionally
    }
  }, [isAuthenticated, user?.city, user?.country])

  // Timer Effect
  useEffect(() => {
    setMounted(true)
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Data Fetch Effect
  useEffect(() => {
    if (isAuthenticated && user) {
      fetchDashboardData()
      fetchAIMessages()
    }
  }, [isAuthenticated, user])

  // Monument Images (10 Cameroon, 10 Canada)
  const monumentImages = [
    // Cameroon
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Monument_de_la_R%C3%A9unification_Yaound%C3%A9.jpg/1920px-Monument_de_la_R%C3%A9unification_Yaound%C3%A9.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/Bamun_sultan_palace.jpg/1280px-Bamun_sultan_palace.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c2/Chutes_de_la_Lobe.jpg/1280px-Chutes_de_la_Lobe.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Waza-NP-Elephant.jpg/1280px-Waza-NP-Elephant.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/9/96/Mont-Cameroun.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Rhumsiki_Peak.jpg/1280px-Rhumsiki_Peak.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Kribi_beach.jpg/1280px-Kribi_beach.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Bafut_Palace.jpg/1280px-Bafut_Palace.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/Dja_Faunal_Reserve.jpg/1280px-Dja_Faunal_Reserve.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/Limbe_botanic_garden.jpg/1280px-Limbe_botanic_garden.jpg",
    // Canada
    "https://upload.wikimedia.org/wikipedia/commons/thumb/9/96/Toronto_-_ON_-_Toronto_Harbour_-_CN_Tower.jpg/1280px-Toronto_-_ON_-_Toronto_Harbour_-_CN_Tower.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/Parliament_Hill_Ottawa.jpg/1280px-Parliament_Hill_Ottawa.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Moraine_Lake-Banff_NP.JPG/1280px-Moraine_Lake-Banff_NP.JPG",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Niagara_Falls_view.jpg/1280px-Niagara_Falls_view.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Chateau_Frontenac_Quebec_City.jpg/1280px-Chateau_Frontenac_Quebec_City.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Peggys_Cove_Lighthouse.jpg/1280px-Peggys_Cove_Lighthouse.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Notre-Dame_Basilica_Montreal.jpg/1280px-Notre-Dame_Basilica_Montreal.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Lake_Louise_2004.jpg/1280px-Lake_Louise_2004.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Hopewell_Rocks.jpg/1280px-Hopewell_Rocks.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Capilano_Suspension_Bridge.jpg/1280px-Capilano_Suspension_Bridge.jpg"
  ]

  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  // Rotate images every 5 minutes - Moved to top level
  useEffect(() => {
    setCurrentImageIndex(Math.floor(Math.random() * monumentImages.length))
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % monumentImages.length)
    }, 30 * 1000) // 30 seconds
    return () => clearInterval(interval)
  }, [])

  // -- EARLY RETURN AFTER HOOKS --
  if (!mounted || !isAuthenticated || !user) {
    return null
  }

  const hour = currentTime.getHours()
  const minutes = currentTime.getMinutes()
  const seconds = currentTime.getSeconds()

  // Time-based greeting
  const getGreeting = () => {
    if (hour >= 5 && hour < 12) {
      return {
        greeting: lang === "fr" ? "Bon matin" : "Good morning",
        icon: <Sunrise className="h-5 w-5 text-orange-500" />,
        color: "from-orange-500/10 to-yellow-500/10",
        borderColor: "border-orange-500/20"
      }
    } else if (hour >= 12 && hour < 17) {
      return {
        greeting: lang === "fr" ? "Bon après-midi" : "Good afternoon",
        icon: <Sun className="h-5 w-5 text-yellow-500" />,
        color: "from-yellow-500/10 to-orange-500/10",
        borderColor: "border-yellow-500/20"
      }
    } else if (hour >= 17 && hour < 21) {
      return {
        greeting: lang === "fr" ? "Bonsoir" : "Good evening",
        icon: <Sunset className="h-5 w-5 text-orange-600" />,
        color: "from-orange-600/10 to-red-500/10",
        borderColor: "border-orange-600/20"
      }
    } else {
      return {
        greeting: lang === "fr" ? "Bonne nuit" : "Good night",
        icon: <Moon className="h-5 w-5 text-blue-500" />,
        color: "from-blue-500/10 to-purple-500/10",
        borderColor: "border-blue-500/20"
      }
    }
  }

  const timeInfo = getGreeting()
  const randomQuote = aiMessages?.motivation || motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)]

  // Debug AI messages
  console.log('AI Messages:', aiMessages)
  console.log('Dashboard Data:', dashboardData)


  const formatTime = (time: Date) => {
    return time.toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-US", {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false // 24-hour format
    })
  }

  const formatDate = (time: Date) => {
    return time.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US", {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }



  return (
    <section className="relative overflow-hidden border-b border-gray-200 transition-all duration-1000">
      {/* Blurred Background Image with Overlay */}
      <div className="absolute inset-0 -z-10 bg-gray-100">
        <img
          key={currentImageIndex} // Key forces re-render for smooth transition if we want simple cut, or remove key for crossfade if implemented
          src={monumentImages[currentImageIndex]}
          alt="Monument background"
          className="w-full h-full object-cover blur-[1px] scale-105 opacity-50 transition-opacity duration-1000"
          onError={(e) => {
            // Fallback if a URL breaks
            e.currentTarget.src = "/images/greeting/day1.jpg"
          }}
        />
        {/* White overlay to ensure text readability */}
        <div className="absolute inset-0 bg-white/60" />
      </div>

      <div className="container relative mx-auto max-w-screen-2xl px-4 md:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-6 items-start">

          {/* Main Greeting Card */}
          <Card className="lg:col-span-2 p-8 border-none shadow-none bg-transparent">
            <div className="space-y-6">
              {/* Greeting Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl md:text-3xl font-bold text-gray-900 tracking-tight">
                    {timeInfo.greeting}, <span className="text-[#2ECC71]">{user.firstName || "Apprenant"}</span>
                  </h1>
                  <p className="text-gray-500 mt-2 text-lg">
                    {lang === "fr" ? "Prêt pour une nouvelle session d'apprentissage ?" : "Ready for a new learning session?"}
                  </p>
                </div>

                {/* Streak Badge */}
                <div className="flex flex-col items-center p-3 bg-gray-50 rounded-lg border border-gray-100">
                  <Flame className="h-6 w-6 text-[#2ECC71] mb-1" />
                  <span className="font-bold text-gray-900 text-lg">{dashboardData?.daysOnPlatform || 1}</span>
                  <span className="text-xs text-gray-500 uppercase tracking-wide">{lang === "fr" ? "Jours" : "Days"}</span>
                </div>
              </div>

              {/* Motivational Quote - Clean minimalist style */}
              <div className="pl-4 border-l-4 border-[#2ECC71]/30">
                <p className="text-gray-600 italic">
                  "{typeof randomQuote === 'string' ? randomQuote : (lang === "fr" ? randomQuote.fr : randomQuote.en)}"
                </p>
              </div>
            </div>
          </Card>

          {/* Live Clock Card - Simplified Enterprise Style */}
          <Card className="p-6 bg-gray-50 border border-gray-100 shadow-sm">
            <div className="space-y-4">
              <div className="flex flex-col items-start justify-center gap-1 mb-4 border-b border-gray-200 pb-4 w-full">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <h2 className="font-semibold text-sm text-gray-500 uppercase tracking-wide">
                    {lang === "fr" ? "Heure actuelle" : "Current Time"}
                  </h2>
                </div>
                {userLocation && (
                  <div className="flex items-center gap-1 text-gray-900 font-medium">
                    <span>{userLocation.city}, {userLocation.country}</span>
                  </div>
                )}
              </div>

              {/* Digital Clock */}
              <div className="font-mono text-4xl font-bold text-gray-900 tracking-tight">
                {formatTime(currentTime)}
              </div>

              {/* Date */}
              <div className="text-sm text-gray-500 font-medium">
                {formatDate(currentTime)}
              </div>

              {/* Study Time Indicator */}
              <div className="pt-4 mt-2">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-gray-500 uppercase tracking-wide">
                    {lang === "fr" ? "Session d'étude" : "Study Session"}
                  </span>
                  {studySession?.targetTime && (
                    <span className="text-xs font-medium text-gray-900">
                      {Math.floor(studyTimer / 60)}:{(studyTimer % 60).toString().padStart(2, '0')} / {Math.floor(studySession.targetTime / 60)} min
                    </span>
                  )}
                </div>

                {/* Progress Bar */}
                {studySession?.isActive && studySession?.targetTime ? (
                  <div className="w-full bg-gray-200 rounded-full h-1.5">
                    <div
                      className="bg-[#2ECC71] h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(0, ((studySession.targetTime - studyTimer) / studySession.targetTime) * 100)}%` }}
                    ></div>
                  </div>
                ) : (
                  <div className="text-lg font-semibold text-gray-900">
                    {studySession?.totalTimeToday ?
                      `${Math.floor(studySession.totalTimeToday / (1000 * 60 * 60))}h ${Math.floor((studySession.totalTimeToday % (1000 * 60 * 60)) / (1000 * 60))}min` :
                      '0h 0min'
                    }
                    <span className="text-xs text-gray-400 font-normal ml-2">{lang === "fr" ? "aujourd'hui" : "today"}</span>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}

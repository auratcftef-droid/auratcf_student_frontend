"use client"

import React, { useState, useEffect, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, Sun, Moon, Sunrise, Sunset, Flame, Target, Cloud, CloudRain, CloudSnow, CloudLightning, CloudDrizzle, CloudFog } from "lucide-react"
import { useLang } from "./language-provider"
import { useSession } from "./use-session"
import { useStudySession } from "@/contexts/StudySessionContext"
import { apiClient } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Play } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { usePusher } from "@/hooks/usePusher"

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
  const { pusher, isConnected } = usePusher()
  const dashboardChannelRef = useRef<any>(null)
  const [userLocation, setUserLocation] = useState<{ city: string, country: string, lat?: number, lon?: number } | null>(null)
  const [weather, setWeather] = useState<{ temperature: number, condition: string, icon: React.ReactNode } | null>(null)
  const [loadingWeather, setLoadingWeather] = useState(false)
  const [studyStreak, setStudyStreak] = useState(0)

  // Declare functions first
  const fetchDashboardData = async (forceRefresh = false) => {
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

  const fetchAIMessages = async (forceRefresh = false) => {
    try {
      const response = await apiClient.get('/home/ai-messages')
      if (response.success) {
        setAiMessages(response.data)
      }
    } catch (error) {
      console.error('Error fetching AI messages:', error)
    }
  }

  // Fetch study streak from study tracking API
  const fetchStudyStreak = async () => {
    try {
      const response = await apiClient.get('/study/streak')
      const data = response.data as any
      if (response.success && data?.streak !== undefined) {
        setStudyStreak(data.streak)
      }
    } catch (error) {
      // Silently fail - streak is not critical
      console.log('Study streak not available yet')
    }
  }

  // Refined Location Effect
  useEffect(() => {
    const detectLocation = async () => {
      // 1. Try Browser Geolocation API first (User requested "real location")
      if ("geolocation" in navigator) {
        console.log("📍 Attempting Web Geolocation...");
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            try {
              const { latitude, longitude } = position.coords;
              console.log(`📍 Coords: ${latitude}, ${longitude}`);

              const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=fr`);
              const data = await response.json();

              const city = data.city || data.locality || data.principalSubdivision || "Yaoundé";
              const country = data.countryName || "Cameroun";

              console.log("✅ Geolocation success! Target city:", city);
              setUserLocation({ city, country, lat: latitude, lon: longitude });
              // Fetch real weather using coordinates
              fetchWeather(latitude, longitude);

              // Update backend profile if we found a city that isn't the default error "Douala"
              if (city && city !== user?.city) {
                apiClient.put('/users/profile', { city, country }).catch(e => console.error("Profile update error:", e));
              }
            } catch (err) {
              console.warn("⚠️ Reverse geocode failed:", err);
              fetchIpFallback();
            }
          },
          (error) => {
            console.warn("⚠️ Geolocation error:", error.message);
            fetchIpFallback();
          },
          { timeout: 8000, enableHighAccuracy: true }
        );
      } else {
        fetchIpFallback();
      }
    };

    const fetchWeather = async (lat: number, lon: number) => {
      setLoadingWeather(true);
      try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
        const data = await response.json();
        if (data.current_weather) {
          const temp = Math.round(data.current_weather.temperature);
          const code = data.current_weather.weathercode;
          setWeather({
            temperature: temp,
            condition: getWeatherCondition(code),
            icon: getWeatherIcon(code)
          });
        }
      } catch (error) {
        console.warn('Weather fetch failed:', error);
      } finally {
        setLoadingWeather(false);
      }
    };

    const getWeatherCondition = (code: number): string => {
      if (code === 0) return lang === 'fr' ? 'Ciel dégagé' : 'Clear sky';
      if (code >= 1 && code <= 3) return lang === 'fr' ? 'Partiellement nuageux' : 'Partly cloudy';
      if (code >= 45 && code <= 48) return lang === 'fr' ? 'Brumeux' : 'Foggy';
      if (code >= 51 && code <= 57) return lang === 'fr' ? 'Pluie légère' : 'Drizzle';
      if (code >= 61 && code <= 67) return lang === 'fr' ? 'Pluvieux' : 'Rainy';
      if (code >= 71 && code <= 77) return lang === 'fr' ? 'Neige' : 'Snow';
      if (code >= 80 && code <= 82) return lang === 'fr' ? 'Averses' : 'Showers';
      if (code >= 95 && code <= 99) return lang === 'fr' ? 'Orage' : 'Thunderstorm';
      return lang === 'fr' ? 'Variable' : 'Variable';
    };

    const getWeatherIcon = (code: number): React.ReactNode => {
      if (code === 0) return <Sun className="h-5 w-5 text-yellow-500" />;
      if (code >= 1 && code <= 3) return <Cloud className="h-5 w-5 text-gray-400" />;
      if (code >= 45 && code <= 48) return <CloudFog className="h-5 w-5 text-gray-400" />;
      if (code >= 51 && code <= 67) return <CloudRain className="h-5 w-5 text-blue-400" />;
      if (code >= 71 && code <= 77) return <CloudSnow className="h-5 w-5 text-blue-300" />;
      if (code >= 80 && code <= 82) return <CloudDrizzle className="h-5 w-5 text-blue-400" />;
      if (code >= 95 && code <= 99) return <CloudLightning className="h-5 w-5 text-purple-500" />;
      return <Sun className="h-5 w-5 text-yellow-500" />;
    };

    const fetchIpFallback = async () => {
      // If we already have a city that isn't Douala, don't overwrite it with a generic IP check
      if (userLocation && userLocation.city !== "Douala") return;

      try {
        console.log("🌐 Falling back to IP detection...");
        const response = await fetch('https://ipapi.co/json/');
        const data = await response.json();

        if (data.city && data.country_name) {
          console.log(`🌐 IP says: ${data.city}`);

          // If the detect failed and the user profile has a city, we might prefer profile
          if (user?.city && user?.city !== "Douala") {
            setUserLocation({ city: user.city, country: user.country || data.country_name });
            return;
          }

          setUserLocation({ city: data.city, country: data.country_name });

          if (data.city !== user?.city) {
            apiClient.put('/users/profile', { city: data.city, country: data.country_name }).catch(() => { });
          }
        }
      } catch (error) {
        console.warn('❌ IP detection failed:', error);
      }
    };

    if (isAuthenticated) {
      detectLocation();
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
      fetchStudyStreak()
    }
  }, [isAuthenticated, user])

  // Pusher subscription for real-time dashboard updates
  useEffect(() => {
    if (!pusher || !isConnected || !user) return

    const channelName = `private-${user.id}`
    const channel = pusher.subscribe(channelName)
    dashboardChannelRef.current = channel

    // Listen for dashboard updates
    channel.bind('dashboard-updated', (data: any) => {
      console.log('Dashboard update received via Pusher:', data)
      if (data.dashboardData) {
        setDashboardData(data.dashboardData)
        const cacheKey = `dashboard_${user.id}`
        localStorage.setItem(cacheKey, JSON.stringify(data.dashboardData))
        localStorage.setItem(`${cacheKey}_timestamp`, Date.now().toString())
      }
      if (data.aiMessages) {
        setAiMessages(data.aiMessages)
        const cacheKey = `ai_messages_${user.id}`
        localStorage.setItem(cacheKey, JSON.stringify(data.aiMessages))
        localStorage.setItem(`${cacheKey}_timestamp`, Date.now().toString())
      }
    })

    // Listen for XP updates
    channel.bind('xp-updated', (data: any) => {
      console.log('XP update received via Pusher:', data)
      if (dashboardData) {
        setDashboardData({
          ...dashboardData,
          user: {
            ...dashboardData.user,
            totalXP: data.totalXP || dashboardData.user.totalXP,
            weeklyXP: data.weeklyXP || dashboardData.user.weeklyXP,
            monthlyXP: data.monthlyXP || dashboardData.user.monthlyXP
          }
        })
      }
    })

    // Listen for study session updates
    channel.bind('study-session-updated', (data: any) => {
      console.log('Study session update received via Pusher:', data)
      fetchDashboardData(true) // Force refresh on session updates
    })

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
    }
  }, [pusher, isConnected, user, dashboardData])

  // Monument Images (Updated with valid paths)
  const monumentImages = [
    "/images/monument2.jpg",
    "/images/monument3.jpg",
    "/images/monument5.jpg",
    "/images/monument6.jpg"
  ]

  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  // Rotate images every 10 minutes
  useEffect(() => {
    // Start with a random image
    setCurrentImageIndex(Math.floor(Math.random() * monumentImages.length))

    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % monumentImages.length)
    }, 10 * 60 * 1000) // 10 minutes

    return () => clearInterval(interval)
  }, [monumentImages.length])

  // -- EARLY RETURN AFTER HOOKS --
  if (!mounted || !isAuthenticated || !user) {
    return null
  }

  // Loading skeleton
  if (loadingData) {
    return (
      <section className="relative overflow-hidden border-b border-gray-200">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-900 dark:via-gray-950 dark:to-gray-900" />
        <div className="container relative mx-auto max-w-screen-2xl px-4 md:px-8 py-8">
          <div className="grid lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-10 w-72" />
              <Skeleton className="h-6 w-96" />
              <Skeleton className="h-4 w-full max-w-lg" />
            </div>
            <div className="space-y-4">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          </div>
        </div>
      </section>
    )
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
      {/* Background: CSS gradient base with monument image overlay */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        {/* Base gradient - always visible even if images fail */}
        <div className="absolute inset-0 bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-900 dark:via-gray-950 dark:to-gray-900" />
        {/* Monument image overlay */}
        <AnimatePresence mode="wait">
          <motion.img
            key={currentImageIndex}
            src={monumentImages[currentImageIndex]}
            alt="Monument background"
            initial={{ opacity: 0, x: 20, scale: 1.05 }}
            animate={{ opacity: 0.15, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -20, scale: 0.95 }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              // Hide failed image, gradient remains visible
              target.style.display = 'none';
            }}
          />
        </AnimatePresence>
      </div>

      <div className="container relative mx-auto max-w-screen-2xl px-4 md:px-8 py-8">
        <div className="grid lg:grid-cols-3 gap-6 items-start">

          {/* Main Greeting Card */}
          <Card className="lg:col-span-2 p-8 border-none shadow-none bg-transparent">
            <div className="space-y-6">
              {/* Greeting Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
                    {timeInfo.greeting}, <span className="text-[#2ECC71]">{user.firstName || "Apprenant"}</span>
                  </h1>
                  <p className="text-gray-500 dark:text-gray-400 mt-2 text-lg">
                    {lang === "fr" ? "Prêt pour une nouvelle session d'apprentissage ?" : "Ready for a new learning session?"}
                  </p>
                </div>

                {/* Right side: Streak + Weather stacked vertically */}
                <div className="flex flex-col gap-3">
                  {/* Streak Badge */}
                  <div className="flex flex-col items-center p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-100 dark:border-gray-800">
                    <Flame className="h-6 w-6 text-[#2ECC71] mb-1" />
                    <span className="font-bold text-gray-900 dark:text-white text-lg">{studyStreak}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">{lang === "fr" ? "Série de jours d'étude" : "Study streak"}</span>
                  </div>

                  {/* Weather Card */}
                  {weather && (
                    <div className="flex flex-col items-center p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-100 dark:border-gray-800">
                      <div className="flex items-center gap-2 mb-1">
                        {weather.icon}
                        <span className="font-bold text-gray-900 dark:text-white text-lg">{weather.temperature}°C</span>
                      </div>
                      <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">{weather.condition}</span>
                    </div>
                  )}
                  {loadingWeather && (
                    <div className="flex flex-col items-center p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-100 dark:border-gray-800">
                      <Skeleton className="h-5 w-5 rounded-full mb-1" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  )}
                </div>
              </div>

              {/* Motivational Quote - Clean minimalist style */}
              <div className="pl-4 border-l-4 border-[#2ECC71]/30">
                <p className="text-gray-600 dark:text-gray-300 italic">
                  "{typeof randomQuote === 'string' ? randomQuote : (lang === "fr" ? randomQuote.fr : randomQuote.en)}"
                </p>
              </div>
            </div>
          </Card>

          {/* Live Clock & XP Card - Simplified Enterprise Style */}
          <Card className="p-6 bg-card border-gray-100 dark:border-gray-800 shadow-sm flex flex-col justify-between h-full">
            <div className="space-y-4">
              <div className="flex flex-col items-start justify-center gap-1 mb-4 border-b border-gray-200 dark:border-gray-800 pb-4 w-full">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <h2 className="font-semibold text-sm text-gray-500 uppercase tracking-wide">
                    {lang === "fr" ? "Heure actuelle" : "Current Time"}
                  </h2>
                </div>
                {userLocation && (
                  <div className="flex items-center gap-1 text-gray-900 dark:text-white font-medium">
                    <span>{userLocation.city}, {userLocation.country}</span>
                  </div>
                )}
              </div>

              {/* Digital Clock */}
              <div className="font-mono text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
                {formatTime(currentTime)}
              </div>

              {/* Date */}
              <div className="text-sm text-gray-500 font-medium">
                {formatDate(currentTime)}
              </div>

              {/* XP Display */}
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 uppercase tracking-wide">
                    {lang === "fr" ? "XP Gagnés" : "XP Earned"}
                  </span>
                  <span className="text-xl font-bold text-[#2ECC71]">
                    {dashboardData?.user?.totalXP ?? 0} XP
                  </span>
                </div>
              </div>

              {/* Study Time Indicator */}
              <div className="pt-4 mt-2 border-t border-gray-200 dark:border-gray-800">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-gray-500 uppercase tracking-wide">
                    {lang === "fr" ? "Session d'étude" : "Study Session"}
                  </span>
                  {studySession?.isActive && studySession?.timeRemaining ? (
                    <span className="text-xs font-medium text-gray-900 dark:text-white">
                      {Math.floor(studyTimer / 60)}:{(studyTimer % 60).toString().padStart(2, '0')} / {Math.floor(studySession.timeRemaining / 60)} min
                    </span>
                  ) : null}
                </div>

                {/* Progress Bar or Today Total */}
                {studySession === null ? (
                  <Skeleton className="h-6 w-24" />
                ) : studySession?.isActive && studySession?.timeRemaining ? (
                  <div className="w-full bg-gray-200 dark:bg-gray-800 rounded-full h-1.5">
                    <div
                      className="bg-[#2ECC71] h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (studyTimer / studySession.timeRemaining) * 100)}%` }}
                    ></div>
                  </div>
                ) : (
                  <div className="text-lg font-semibold text-gray-900 dark:text-white">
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

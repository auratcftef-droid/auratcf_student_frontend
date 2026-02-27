"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import Image from "next/image"
import { Home, User, Mic, Plane, BadgeCheck, TrendingUp, Target } from "lucide-react"
import { SimulationCounterCard } from "@/components/test-niveau/SimulationCounterCard"
import { LevelBadgeCard } from "@/components/test-niveau/LevelBadgeCard"
import { PricingComparison } from "@/components/test-niveau/PricingComparison"
import { AnimatedBackground } from "@/components/test-niveau/AnimatedBackground"

interface LevelAssessment {
  currentLevel: string
  subLevel: number
  confidence: number
  strengths: string[]
  weaknesses: string[]
  recommendations: string[]
  nextLevelRequirements: string[]
  estimatedTimeToNextLevel: string
}

interface FreeAttemptsInfo {
  totalSimulationsUsed: number
  remainingSimulations: number
  maxSimulations: number
  subscriptionTier: string
  isBlocked: boolean
  canAccessPaid: boolean
  breakdown?: {
    testAttempts: number
    voiceSimulations: number
    immigrationSimulations: number
  }
}

const plans = [
  {
    id: "essentiel",
    title: "Essentiel",
    subtitle: "Focus Niveau B1",
    icon: "explore",
    description: "Parfait pour débuter votre parcours d'évaluation. Accédez aux tests de niveau B1 avec une analyse détaillée de vos compétences en compréhension orale et écrite. Idéal pour identifier vos points forts et vos axes d'amélioration.",
    features: [
      "Tests B1 uniquement avec analyse complète",
      "5 tests blancs par mois",
      "Analyse détaillée des compétences",
      "Rapport de progression personnalisé",
      "Support par email"
    ],
    redirectUrl: "/test-niveau/simulations?tier=essentiel&level=B1"
  },
  {
    id: "premium",
    title: "Premium",
    subtitle: "Certificat Officiel",
    icon: "verified",
    description: "Le choix parfait pour la certification officielle et l'analyse approfondie des compétences. Accédez à une évaluation complète avec des tests pour tous les niveaux (B1 à C2), incluant des simulations avancées et un coach IA personnalisé.",
    features: [
      "Tests illimités pour tous les niveaux (B1-C2)",
      "Certificat officiel TCF/TEF téléchargeable",
      "Accès complet aux simulations vocales",
      "Coach IA personnalisé pour votre progression",
      "Recommandations d'étude personnalisées",
      "Support prioritaire"
    ],
    redirectUrl: "/test-niveau/simulations?tier=premium&level=B1-C2"
  },
  {
    id: "pro",
    title: "Pro+",
    subtitle: "Tests Illimités",
    icon: "rocket_launch",
    description: "L'expérience ultime pour votre préparation. Profitez de tests illimités, de parcours entièrement personnalisés, de sessions individuelles avec des experts certifiés, et d'un accès exclusif aux simulations d'immigration pour une préparation complète.",
    features: [
      "Tests illimités pour tous les niveaux",
      "Parcours personnalisés adaptés à votre niveau",
      "Sessions 1-on-1 avec experts certifiés TCF/TEF",
      "Simulations d'immigration Canada",
      "Garantie de réussite",
      "Support téléphonique dédié"
    ],
    redirectUrl: "/test-niveau/simulations?tier=pro&level=B1-C2"
  }
]

export default function TestNiveauPage() {
  const router = useRouter()
  const [selectedPlan, setSelectedPlan] = useState<string | null>("premium")
  const [userSubscription, setUserSubscription] = useState<string>("FREE")
  const [userProfile, setUserProfile] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [currentLevel, setCurrentLevel] = useState<LevelAssessment | null>(null)
  const [levelLoading, setLevelLoading] = useState(true)
  const [freeAttemptsInfo, setFreeAttemptsInfo] = useState<FreeAttemptsInfo | null>(null)
  const [simulationsLoading, setSimulationsLoading] = useState(true)

  useEffect(() => {
    fetchUserSubscription()
    fetchCurrentLevel()
    fetchFreeAttemptsInfo()
  }, [])

  const fetchUserSubscription = async () => {
    try {
      const response = await apiClient.get('/auth/profile')
      if (response.success && response.data) {
        const tier = (response.data as any).user?.subscriptionTier || (response.data as any).subscriptionTier || "FREE"
        setUserProfile((response.data as any).user || response.data)
        setUserSubscription(tier)
      }
    } catch (error) {
      console.error('Error fetching user subscription:', error)
    }
  }

  const fetchCurrentLevel = async () => {
    try {
      setLevelLoading(true)
      const response = await apiClient.get('/simulations/level-history') as any
      if (response.success && response.data && response.data.currentAssessment) {
        setCurrentLevel(response.data.currentAssessment as LevelAssessment)
      } else {
        setCurrentLevel(null)
      }
    } catch (error) {
      console.error('Error fetching current level:', error)
      setCurrentLevel(null)
    } finally {
      setLevelLoading(false)
    }
  }

  const fetchFreeAttemptsInfo = async () => {
    try {
      setSimulationsLoading(true)
      const response = await apiClient.get('/simulations/free-attempts/count') as any
      if (response.success && response.data) {
        setFreeAttemptsInfo(response.data as FreeAttemptsInfo)
      } else {
        setFreeAttemptsInfo({
          totalSimulationsUsed: 0,
          remainingSimulations: 5,
          maxSimulations: 5,
          subscriptionTier: 'FREE',
          isBlocked: false,
          canAccessPaid: false
        })
      }
    } catch (error) {
      console.error('Error fetching free attempts info:', error)
      setFreeAttemptsInfo({
        totalSimulationsUsed: 0,
        remainingSimulations: 5,
        maxSimulations: 5,
        subscriptionTier: 'FREE',
        isBlocked: false,
        canAccessPaid: false
      })
    } finally {
      setSimulationsLoading(false)
    }
  }

  const checkSubscriptionAccess = (planId: string, userTier: string): boolean => {
    const tierHierarchy = {
      "FREE": 0,
      "ESSENTIAL": 1,
      "PREMIUM": 2,
      "PRO": 3
    }

    const planTierMap = {
      "essentiel": 1,
      "premium": 2,
      "pro": 3
    }

    const userLevel = tierHierarchy[userTier as keyof typeof tierHierarchy] || 0
    const requiredLevel = planTierMap[planId as keyof typeof planTierMap] || 0

    if (userTier === 'FREE' && !freeAttemptsInfo?.canAccessPaid) {
      return false
    }

    return userLevel >= requiredLevel
  }

  const getNextLevel = (currentLevel: string): string => {
    const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
    const currentIndex = levels.indexOf(currentLevel)
    return currentIndex < levels.length - 1 ? levels[currentIndex + 1] : 'C2'
  }

  const handleStartAssessment = () => {
    if (!selectedPlan) {
      toast.error("Veuillez sélectionner un plan d'abord")
      return
    }

    const plan = plans.find(p => p.id === selectedPlan)
    if (!plan) return

    setLoading(true)

    if (freeAttemptsInfo?.isBlocked) {
      const maxSims = freeAttemptsInfo.maxSimulations === -1 ? 'illimitées' : freeAttemptsInfo.maxSimulations
      toast.error(`Vous avez utilisé toutes vos simulations (${maxSims}). Veuillez vous abonner pour continuer.`)
      setLoading(false)
      router.push('/abonnement')
      return
    }

    const hasAccess = checkSubscriptionAccess(plan.id, userSubscription)

    if (!hasAccess) {
      toast.error("Abonnement requis pour accéder à ce test. Veuillez vous abonner pour continuer.")
      setLoading(false)
      router.push('/abonnement')
      return
    }

    router.push(plan.redirectUrl)
  }

  const handleVoiceSimulation = () => {
    const hasAccess = userSubscription === 'PREMIUM' || userSubscription === 'PRO'

    if (!hasAccess) {
      toast.error("Les simulations vocales nécessitent un abonnement Premium ou Pro. Veuillez vous abonner pour continuer.")
      router.push('/abonnement')
      return
    }

    router.push('/simulation-vocale')
  }

  const handleImmigrationSimulation = () => {
    const hasAccess = userSubscription === 'PRO'

    if (!hasAccess) {
      toast.error("Les simulations d'immigration nécessitent un abonnement Pro. Veuillez vous abonner pour continuer.")
      router.push('/abonnement')
      return
    }

    router.push('/immigration-simulations')
  }

  const avatarInitial = userProfile?.fullName?.[0] || userProfile?.name?.[0] || 'N'
  const avatarSrc = userProfile?.profilePicture || userProfile?.avatarUrl || null

  return (
    <div className="relative min-h-screen w-full bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-200">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-bold text-gray-900">Évaluation de Niveau</h1>
            <nav className="hidden md:flex items-center gap-4 text-sm font-medium text-gray-600">
              <button onClick={() => router.push('/')} className="flex items-center gap-2 hover:text-emerald-600 transition-colors">
                <Home className="w-4 h-4" />
                Accueil
              </button>
              <button onClick={() => router.push('/profil')} className="flex items-center gap-2 hover:text-emerald-600 transition-colors">
                <User className="w-4 h-4" />
                Profil
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleVoiceSimulation}
              className="hidden lg:flex items-center gap-2"
            >
              <Mic className="w-4 h-4" />
              Simulation vocale
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleImmigrationSimulation}
              className="hidden lg:flex items-center gap-2"
            >
              <Plane className="w-4 h-4" />
              Immigration
            </Button>
            <div className="h-10 w-10 overflow-hidden rounded-full border-2 border-[#00babc]/30">
              {avatarSrc ? (
                <Image src={avatarSrc} alt="Avatar" width={40} height={40} className="h-10 w-10 object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#00babc]/10 text-[#00babc] font-bold">
                  {avatarInitial}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12 space-y-16">
        {/* Hero Section - 42 Belgium Inspired */}
        <section className="relative min-h-[85vh]  overflow-hidden">
          {/* Background Image with Dark Overlay */}
          <div className="absolute inset-0">
            <Image
              src="/test-selection/images/software-developer-using-terminal-window-app-laptop-learning-code-new-user-interface-program-developing-cloud-computing-online-server-with-firewall-security-css-html-script.jpg"
              alt="French Language Learning"
              fill
              className="object-cover"
              priority
            />
            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/50" />
            {/* Additional gradient for depth */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/40" />
          </div>

          {/* Decorative Pixel Elements - Top Left */}
          <div className="absolute top-8 left-8 z-20">
            <div className="grid grid-cols-3 gap-2">
              <div className="w-4 h-4 bg-[#00babc]" />
              <div className="w-4 h-4 bg-[#00babc]" />
              <div className="w-4 h-4 bg-transparent" />
              <div className="w-4 h-4 bg-[#00babc]" />
              <div className="w-4 h-4 bg-transparent" />
              <div className="w-4 h-4 bg-transparent" />
            </div>
          </div>

          {/* Decorative Pixel Elements - Bottom Left */}
          <div className="absolute bottom-8 left-8 z-20">
            <div className="grid grid-cols-4 gap-2">
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-transparent" />
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-transparent" />
              <div className="w-3 h-3 bg-transparent" />
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-transparent" />
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-[#00babc]" />
              <div className="w-3 h-3 bg-transparent" />
              <div className="w-3 h-3 bg-transparent" />
            </div>
          </div>

          {/* Content Container */}
          <div className="relative z-10 container mx-auto px-6 lg:px-12 h-full min-h-[85vh] flex items-center">
            <div className="grid lg:grid-cols-12 gap-12 items-center w-full">
              {/* Left: Main Content - Takes 7 columns */}
              <div className="lg:col-span-7 space-y-8 py-20">
                {/* Small Badge */}
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/20">
                  <div className="w-2 h-2 rounded-full bg-[#00babc] animate-pulse" />
                  <span className="text-sm font-semibold text-white tracking-wide">Certification TCF/TEF Officielle</span>
                </div>

                {/* Main Heading - Bold & Large */}
                <h1 className="text-5xl md:text-6xl lg:text-7xl font-black leading-[1.1] tracking-tight">
                  <span className="text-white block">DÉCOUVREZ VOTRE</span>
                  <span className="text-white block">NIVEAU DE <span className="text-[#00babc]">FRANÇAIS.</span></span>
                </h1>

                {/* Subtitle */}
                <div className="space-y-3 max-w-2xl">
                  <p className="text-lg md:text-xl text-white/90 font-medium leading-relaxed">
                    Le test de niveau le plus innovant et le plus accessible de France.
                  </p>
                  <p className="text-base md:text-lg text-white/75 leading-relaxed">
                    Propulsé par l'analyse IA personnalisée, notre plateforme vous prépare à une carrière en français,
                    certification officielle et bien plus — à ton propre rythme.
                  </p>
                </div>

                {/* CTA Button - Single, Prominent */}
                <div className="pt-4">
                  <Button
                    size="lg"
                    onClick={() => {
                      const element = document.getElementById('plans-section')
                      element?.scrollIntoView({ behavior: 'smooth' })
                    }}
                    className="bg-[#00babc] hover:bg-[#00a5a6] text-white font-bold text-base px-8 py-6 shadow-2xl hover:shadow-[#00babc]/50 transition-all duration-300 group"
                  >
                    COMMENCER MAINTENANT
                    <svg
                      className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Button>
                </div>
              </div>

              {/* Right: Simulation Counter Card - Takes 5 columns */}
              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <SimulationCounterCard
                  remainingSimulations={freeAttemptsInfo?.remainingSimulations ?? null}
                  maxSimulations={freeAttemptsInfo?.maxSimulations ?? null}
                  subscriptionTier={freeAttemptsInfo?.subscriptionTier || 'FREE'}
                  isLoading={simulationsLoading}
                  breakdown={freeAttemptsInfo?.breakdown}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Current Assessment Section */}
        {!levelLoading && currentLevel && (
          <section className="space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-4xl font-bold text-gray-900">
                Votre Profil de Compétences
              </h2>
              <p className="text-gray-600">
                Analyse détaillée de votre niveau actuel et objectifs de progression
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
              {/* Level Badge */}
              <LevelBadgeCard
                currentLevel={currentLevel.currentLevel}
                confidence={currentLevel.confidence}
                strengths={currentLevel.strengths}
                nextLevel={getNextLevel(currentLevel.currentLevel)}
                estimatedTime={currentLevel.estimatedTimeToNextLevel || '3 mois'}
              />

              {/* Strengths Card */}
              <div className="bg-white  shadow-lg border border-gray-100 p-6 space-y-4 hover:shadow-xl transition-shadow duration-300">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-emerald-100 ">
                    <TrendingUp className="w-6 h-6 text-emerald-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">Points Forts</h3>
                </div>
                <ul className="space-y-2">
                  {currentLevel.strengths && currentLevel.strengths.length > 0 ? (
                    currentLevel.strengths.map((strength, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-600 mt-1">✓</span>
                        <span className="text-gray-700">{strength}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-gray-500">Aucun point fort identifié</li>
                  )}
                </ul>
              </div>

              {/* Goals Card */}
              <div className="bg-white  shadow-lg border border-gray-100 p-6 space-y-4 hover:shadow-xl transition-shadow duration-300">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-100 ">
                    <Target className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">Objectifs</h3>
                </div>
                <div className="space-y-3">
                  <p className="text-gray-700">
                    {currentLevel.recommendations && currentLevel.recommendations.length > 0
                      ? currentLevel.recommendations[0]
                      : "Améliorer l'expression écrite"}
                  </p>
                  <div className="pt-3 border-t border-gray-100">
                    <p className="text-sm text-gray-600">
                      Prochain niveau: <span className="font-bold text-blue-600">{getNextLevel(currentLevel.currentLevel)}</span>
                    </p>
                    <p className="text-sm text-gray-500">
                      Estimation: {currentLevel.estimatedTimeToNextLevel || '3 mois'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* No Assessment State */}
        {!levelLoading && !currentLevel && (
          <section className="text-center py-12 bg-white  shadow-lg border border-gray-100">
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="inline-flex p-4 bg-gray-100">
                <BadgeCheck className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900">Aucune évaluation disponible</h3>
              <p className="text-gray-600">
                Vous n'avez pas encore effectué de test de niveau. Sélectionnez un parcours ci-dessous pour obtenir une évaluation personnalisée.
              </p>
            </div>
          </section>
        )}

        {/* Plans Section */}
        <section id="plans-section" className="space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-4xl font-bold text-gray-900">
              Choisissez Votre <span className="bg-gradient-to-r from-emerald-600 to-blue-600 bg-clip-text text-transparent">Parcours</span>
            </h2>
            <p className="text-gray-600">
              Sélectionnez le plan adapté à vos objectifs d'apprentissage
            </p>
          </div>

          <PricingComparison
            plans={plans}
            selectedPlan={selectedPlan}
            onSelectPlan={setSelectedPlan}
            onStartAssessment={handleStartAssessment}
            hasAccess={(planId) => checkSubscriptionAccess(planId, userSubscription)}
            loading={loading}
          />
        </section>
      </main>
    </div>
  )
}

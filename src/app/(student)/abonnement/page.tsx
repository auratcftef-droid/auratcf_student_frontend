"use client"

import type React from "react"
import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import PageShell from "@/components/page-shell"
import { CheckCircle2, Crown, Shield, Sparkles, AlertCircle, X, Wallet, Loader2 } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { useLang } from "@/components/language-provider"
import { useAuth } from "@/hooks/useAuth"
import apiClient from "@/lib/api-client"

type Period = "monthly" | "quarterly" | "yearly"
type PlanType = "essential" | "premium" | "pro"

export default function SubscriptionPage() {
  const { lang } = useLang()
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()
  const [period, setPeriod] = useState<Period>("monthly")
  const [selectedPlan, setSelectedPlan] = useState<PlanType | null>(null)
  const [hoveredPlan, setHoveredPlan] = useState<PlanType | null>(null)
  const [showFreeTrialBanner, setShowFreeTrialBanner] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentSubscription, setCurrentSubscription] = useState<any>(null)
  const [plans, setPlans] = useState<any[]>([])
  const [freePlan, setFreePlan] = useState<any | null>(null)
  const [plansLoading, setPlansLoading] = useState(true)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)

  const t = useCallback((fr: string, en: string) => (lang === "fr" ? fr : en), [lang])
  const CACHE_KEY = 'subscriptionPlans_v3'
  const getPlanIcon = (tier?: string) =>
    tier === 'FREE' ? <Sparkles className="h-6 w-6 text-[#2ECC71]" /> : <Wallet className="h-6 w-6" />

  const essentialPlan = plans.find((p) => p.tier === 'ESSENTIAL')
  const premiumPlan = plans.find((p) => p.tier === 'PREMIUM')
  const proPlan = plans.find((p) => p.tier === 'PRO')

  const formatLimit = (value?: number | null) => {
    if (value === null || value === undefined) return "—"
    if (value === -1) return t("Illimité", "Unlimited")
    return value
  }

  // Load subscription data from backend
  useEffect(() => {
    const loadSubscriptionData = async () => {
      if (!isAuthenticated || !user) return

      try {
        setLoading(true)
        setError(null)

        console.log('[SubscriptionPage] Fetching /subscriptions/plans...');
        const plansResponse = await apiClient.get('/subscriptions/plans')
        console.log('[SubscriptionPage] API response:', plansResponse);
        if (plansResponse.success && plansResponse.data) {
          const plansData = (plansResponse.data as any).plans || plansResponse.data
          const plansArray = Array.isArray(plansData) ? plansData : []

          // Filter out FREE plan and map backend data to frontend format
          // Use tier as id so selection and lookups work consistently
          const freePlanData = plansArray.find((plan: any) => plan.tier === 'FREE');
          const paidPlans = plansArray
            .filter((plan: any) => plan.tier !== 'FREE' && plan.id !== 'free')
            .map((plan: any) => ({
              id: plan.tier?.toLowerCase() || plan.id || 'essential',
              tier: plan.tier,
              title: plan.name || plan.nameEn || plan.id || 'Plan',
              description: lang === 'fr' ? (plan.description || '') : (plan.descriptionEn || plan.description || ''),
              monthlyPrice: plan.price || 0,
              features: plan.features || [],
              maxVoiceSims: plan.maxVoiceSims,
              maxImmSims: plan.maxImmSims,
              maxTcfTefSims: plan.maxTcfTefSims,
              maxTests: plan.maxTests,
              maxLiveSessions: plan.maxLiveSessions,
              maxAiMessages: plan.maxAiMessages,
              eligibleLevels: plan.eligibleLevels || [],
              icon: getPlanIcon(plan.tier),
              popular: plan.isPopular || false
            }));

          const fallbackFreePlan = {
            tier: 'FREE',
            title: lang === 'fr' ? 'Gratuit' : 'Free',
            description: lang === 'fr' ? 'Découverte (A1-A2)' : 'Discovery (A1-A2)',
            features: lang === 'fr'
              ? ['Cours A1-A2 uniquement', '1 simulation vocale', '1 simulation immigration', '1 simulation TCF/TEF', '1 test blanc', '1 session live', '30 messages IA']
              : ['A1-A2 courses only', '1 voice simulation', '1 immigration simulation', '1 TCF/TEF simulation', '1 mock exam', '1 live session', '30 AI messages'],
            maxVoiceSims: 1,
            maxImmSims: 1,
            maxTcfTefSims: 1,
            maxTests: 1,
            maxLiveSessions: 1,
            maxAiMessages: 30,
            eligibleLevels: ['A1', 'A2']
          };

          const resolvedFreePlan = freePlanData ? {
            tier: freePlanData.tier,
            title: freePlanData.name || freePlanData.nameEn || fallbackFreePlan.title,
            description: lang === 'fr'
              ? (freePlanData.description || fallbackFreePlan.description)
              : (freePlanData.descriptionEn || freePlanData.description || fallbackFreePlan.description),
            features: freePlanData.features && freePlanData.features.length > 0 ? freePlanData.features : fallbackFreePlan.features,
            maxVoiceSims: freePlanData.maxVoiceSims ?? fallbackFreePlan.maxVoiceSims,
            maxImmSims: freePlanData.maxImmSims ?? fallbackFreePlan.maxImmSims,
            maxTcfTefSims: freePlanData.maxTcfTefSims ?? fallbackFreePlan.maxTcfTefSims,
            maxTests: freePlanData.maxTests ?? fallbackFreePlan.maxTests,
            maxLiveSessions: freePlanData.maxLiveSessions ?? fallbackFreePlan.maxLiveSessions,
            maxAiMessages: freePlanData.maxAiMessages ?? fallbackFreePlan.maxAiMessages,
            eligibleLevels: freePlanData.eligibleLevels && freePlanData.eligibleLevels.length > 0
              ? freePlanData.eligibleLevels
              : fallbackFreePlan.eligibleLevels
          } : fallbackFreePlan;

          setPlans(paidPlans);
          setFreePlan(resolvedFreePlan ? { ...resolvedFreePlan, icon: getPlanIcon('FREE') } : null);
        } else if (plans.length === 0) {
          setPlans([]);
        }

        // Load current user subscription
        try {
          const subscriptionResponse = await apiClient.get('/subscriptions/active')
          if (subscriptionResponse.success && subscriptionResponse.data) {
            setCurrentSubscription(subscriptionResponse.data)
          }
        } catch (subError) {
          // Handle case where user has no subscription - not an error
          console.log('No active subscription found')
          setCurrentSubscription(null)
        }

        // Simulation usage removed from abonnement page as requested

      } catch (error) {
        console.error('[SubscriptionPage] Error loading subscription data:', error)
        setError(t("Erreur lors du chargement des données", "Error loading data"))
      } finally {
        setLoading(false)
        setPlansLoading(false)
      }
    }

    loadSubscriptionData()
  }, [isAuthenticated, user, lang])

  // Handle subscription selection and payment
  const handleSubscribe = async (planType: PlanType) => {
    if (!isAuthenticated || !user) {
      router.push('/connexion')
      return
    }

    try {
      setIsProcessingPayment(true)
      setError(null)

      // Create Stripe checkout session
      const response = await apiClient.post('/payments/create-checkout-session', {
        planType,
        period,
        userId: user.id,
        successUrl: `${window.location.origin}/payment/confirmation`,
        cancelUrl: `${window.location.origin}/abonnement`
      })

      if (response.success && response.data) {
        const responseData = response.data as any
        if (responseData.url) {
          // Redirect to Stripe checkout
          window.location.href = responseData.url
        }
      } else {
        setError(t("Erreur lors de la création de la session de paiement", "Error creating payment session"))
      }

    } catch (error) {
      console.error('Error creating checkout session:', error)
      setError(t("Erreur lors du traitement du paiement", "Error processing payment"))
    } finally {
      setIsProcessingPayment(false)
    }
  }

  // Handle free trial activation
  const handleFreeTrial = async () => {
    if (!isAuthenticated || !user) {
      router.push('/connexion')
      return
    }

    try {
      setLoading(true)
      setError(null)

      const response = await apiClient.post('/subscriptions/free-trial', {
        userId: user.id
      })

      if (response.success) {
        router.push('/free-trial-activation')
      } else {
        setError(t("Erreur lors de l'activation de l'essai gratuit", "Error activating free trial"))
      }

    } catch (error) {
      console.error('Error activating free trial:', error)
      setError(t("Erreur lors de l'activation de l'essai gratuit", "Error activating free trial"))
    } finally {
      setLoading(false)
    }
  }

  const getPrice = (basePriceMonthly: number) => {
    switch (period) {
      case "quarterly":
        return Math.round(basePriceMonthly * 2.7) // 10% discount
      case "yearly":
        return Math.round(basePriceMonthly * 10) // 2 months free
      default:
        return basePriceMonthly
    }
  }

  const getNextBillingDate = () => {
    const today = new Date()
    switch (period) {
      case "quarterly":
        return new Date(today.setMonth(today.getMonth() + 3)).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US")
      case "yearly":
        return new Date(today.setFullYear(today.getFullYear() + 1)).toLocaleDateString(
          lang === "fr" ? "fr-FR" : "en-US",
        )
      default:
        return new Date(today.setMonth(today.getMonth() + 1)).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-US")
    }
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price)
  }

  const handleContinue = () => {
    if (selectedPlan) {
      // Store selection in localStorage for payment page
      const selectedPlanData = plans.find((p) => p.id === selectedPlan)
      const monthlyPrice = selectedPlanData?.monthlyPrice || 0
      localStorage.setItem(
        "selectedPlan",
        JSON.stringify({
          plan: selectedPlan,
          period: period,
          price: getPrice(monthlyPrice),
          nextBilling: getNextBillingDate(),
        }),
      )
      router.push("/payment")
    }
  }

  return (
    <PageShell>
      <main className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 py-10">
        {showFreeTrialBanner && (
          <div className="mb-8 p-6 bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl text-white relative">
            <button
              onClick={() => setShowFreeTrialBanner(false)}
              className="absolute top-4 right-4 text-white hover:text-gray-200"
            >
              ✕
            </button>
            <div className="text-center">
              <div className="text-2xl font-bold mb-2">🎉 {t("Essai Gratuit 1 Jour", "1 Day Free Trial")}</div>
              <div className="text-lg opacity-90 mb-4">
                {t(
                  "Testez tous nos cours premium gratuitement pendant 24h",
                  "Try all our premium courses free for 24 hours",
                )}
              </div>
              <div className="text-sm opacity-80 mb-4">
                {t(
                  "Vous devez avoir un compte pour profiter de cette offre",
                  "You must have an account to enjoy this offer",
                )}
              </div>
              <button
                onClick={() => router.push("/free-trial-activation")}
                className="inline-block text-white border-b-2 border-white/60 hover:border-white transition-colors duration-200 text-sm font-medium pb-1"
              >
                {t("Continuer", "Continue")}
              </button>
            </div>
          </div>
        )}

        <header className="mb-6">
          <h1 className="text-2xl md:text-3xl font-semibold font-[var(--font-poppins)] text-foreground">
            {t("Abonnement", "Subscription")}
          </h1>
          <p className="text-muted-foreground">
            {t(
              "Débloquez tous les parcours, tests blancs et sessions live. Essai gratuit de 1 jour inclus.",
              "Unlock all paths, mock exams, and live sessions. Includes a 1‑day free trial.",
            )}
          </p>
        </header>


        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gray-200 dark:border-gray-700 px-2 py-1">
          <button
            onClick={() => setPeriod("monthly")}
            className={`rounded-full px-3 py-1 text-sm transition-colors ${period === "monthly" ? "bg-[#007BFF] text-white" : "hover:bg-accent text-muted-foreground"
              }`}
          >
            {t("Mensuel", "Monthly")}
          </button>
          <button
            onClick={() => setPeriod("quarterly")}
            className={`rounded-full px-3 py-1 text-sm transition-colors ${period === "quarterly" ? "bg-[#007BFF] text-white" : "hover:bg-accent text-muted-foreground"
              }`}
          >
            {t("Trimestriel", "Quarterly")}
          </button>
          <button
            onClick={() => setPeriod("yearly")}
            className={`rounded-full px-3 py-1 text-sm transition-colors ${period === "yearly" ? "bg-[#007BFF] text-white" : "hover:bg-accent text-muted-foreground"
              }`}
          >
            {t("Annuel", "Annual")}
          </button>
          {period === "quarterly" && (
            <Badge className="bg-[#2ECC71] text-black ml-2">{t("10% de réduction", "10% off")}</Badge>
          )}
          {period === "yearly" && (
            <Badge className="bg-[#2ECC71] text-black ml-2">{t("2 mois gratuits", "2 months free")}</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {plansLoading ? (
            <>
              <PlanSkeleton />
              <PlanSkeleton />
              <PlanSkeleton />
              <PlanSkeleton />
            </>
          ) : (freePlan || plans.length > 0) ? (
            <>
              <PlanCard
                key="free"
                icon={getPlanIcon('FREE')}
                title={t("Gratuit", "Free")}
                description={t("Découverte (A1-A2)", "Discovery (A1-A2)")}
                price={0}
                period="monthly"
                features={lang === "fr"
                  ? ['Cours A1-A2 uniquement', '1 simulation vocale', '1 simulation immigration', '1 simulation TCF/TEF', '1 test blanc', '1 session live', '30 messages IA']
                  : ['A1-A2 courses only', '1 voice simulation', '1 immigration simulation', '1 TCF/TEF simulation', '1 mock exam', '1 live session', '30 AI messages']}
                eligibleLevels={['A1', 'A2']}
                highlight={false}
                cta={t("Inclus", "Included")}
              />
              {plans.map((plan) => {
                const isSelected = selectedPlan === plan.id
                const isHovered = hoveredPlan === plan.id
                const monthlyPrice = plan.monthlyPrice || 0
                const price = getPrice(monthlyPrice)

                return (
                  <PlanCard
                    key={plan.id}
                    icon={getPlanIcon(plan.tier)}
                    title={plan.title || plan.name || 'Plan'}
                    description={plan.description || ''}
                    price={price}
                    period={period}
                    features={plan.features || []}
                    eligibleLevels={plan.eligibleLevels || []}
                    highlight={plan.popular || false}
                    selected={isSelected}
                    hovered={isHovered}
                    onSelect={() => setSelectedPlan(plan.id as PlanType)}
                    onHover={() => setHoveredPlan(plan.id as PlanType)}
                    onLeave={() => setHoveredPlan(null)}
                    trial
                    cta={t("Sélectionner", "Select Plan")}
                  />
                )
              })}
            </>
          ) : (
            <div className="col-span-4 text-center py-12 text-muted-foreground">
              {t("Aucun forfait disponible.", "No plans available.")}
            </div>
          )}
        </div>

        {selectedPlan && (
          <div className="mt-8 p-6 rounded-lg bg-card border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {t("Plan sélectionné:", "Selected plan:")} {plans.find((p) => p.id === selectedPlan)?.title}
                </h3>
                <p className="text-muted-foreground text-sm">
                  {t("Prochaine facturation:", "Next billing:")} {getNextBillingDate()}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-foreground">
                  {formatPrice(getPrice((plans.find((p) => p.id === selectedPlan)?.monthlyPrice) || 0))} CFA
                </div>
                <div className="text-sm text-muted-foreground">
                  /
                  {period === "monthly"
                    ? t("mois", "mo")
                    : period === "quarterly"
                      ? t("trimestre", "quarter")
                      : t("an", "yr")}
                </div>
              </div>
            </div>
            <Button
              onClick={handleContinue}
              className="w-full mt-4 bg-[#2ECC71] hover:bg-[#2ECC71]/90 text-black font-semibold"
            >
              {t("Continuer vers le paiement", "Continue to Payment")}
            </Button>
          </div>
        )}

        {/* Comparison Table */}
        <section className="mt-16">
          <h2 className="text-xl font-semibold font-[var(--font-poppins)] mb-6 text-center text-foreground">
            {t("Comparaison détaillée", "Detailed comparison")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-gray-200 dark:border-gray-700 rounded-lg">
              <thead>
                <tr className="bg-muted/50">
                  <th className="border border-gray-200 dark:border-gray-700 p-4 text-left text-foreground">
                    {t("Fonctionnalités", "Features")}
                  </th>
                  <th className="border border-gray-200 dark:border-gray-700 p-4 text-center text-sm font-semibold text-muted-foreground">
                    {freePlan?.title || t("Gratuit", "Free")}
                  </th>
                  <th className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {essentialPlan?.title || 'Essential'}
                  </th>
                  <th className="border border-gray-200 dark:border-gray-700 p-4 text-center bg-[#007BFF]/10">
                    {premiumPlan?.title || 'Premium'}
                  </th>
                  <th className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {proPlan?.title || 'Pro'}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground font-medium">
                    {t("Niveaux linguistiques couverts", "Eligible Language Levels")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center font-semibold text-muted-foreground">
                    {(freePlan?.eligibleLevels || ['A1', 'A2']).join(", ")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center font-semibold text-[#007BFF]">
                    {essentialPlan?.eligibleLevels?.join(", ") || "—"}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center font-semibold text-[#007BFF] bg-[#007BFF]/5">
                    {premiumPlan?.eligibleLevels?.join(", ") || "—"}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center font-semibold text-[#007BFF]">
                    {proPlan?.eligibleLevels?.join(", ") || "—"}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Cours A1-A2 (gratuits)", "A1-A2 courses (free)")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">{t("Cours B1-C2", "B1-C2 courses")}</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">—</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">B1 {t("seulement", "only")}</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Simulations Vocales", "Voice Simulations")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxVoiceSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxVoiceSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxVoiceSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxVoiceSims)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Simulations Immigration", "Immigration Simulations")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxImmSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxImmSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxImmSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxImmSims)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Pratiques TCF/TEF", "TCF/TEF Practice")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxTcfTefSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxTcfTefSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxTcfTefSims)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxTcfTefSims)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Tests blancs", "Mock exams")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxTests)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxTests)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxTests)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxTests)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">{t("Sessions live", "Live sessions")}</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxLiveSessions)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxLiveSessions)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxLiveSessions)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxLiveSessions)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Messages IA", "AI Messages")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(freePlan?.maxAiMessages)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(essentialPlan?.maxAiMessages)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(premiumPlan?.maxAiMessages)}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">
                    {formatLimit(proPlan?.maxAiMessages)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-foreground">
                    {t("Feedback IA avancé", "Advanced AI feedback")}
                  </td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">—</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">—</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                  <td className="border border-gray-200 dark:border-gray-700 p-4 text-center">✓</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </PageShell>
  )
}

function PlanSkeleton() {
  return (
    <Card className="relative bg-card border-gray-200 dark:border-gray-700">
      <CardHeader className="space-y-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}

function PlanCard({
  icon,
  title,
  description,
  price,
  period,
  features,
  eligibleLevels,
  highlight,
  selected,
  hovered,
  onSelect,
  onHover,
  onLeave,
  trial,
  cta,
}: {
  icon: React.ReactNode
  title: string
  description: string
  price: number
  period: Period
  features: string[]
  eligibleLevels?: string[]
  highlight?: boolean
  selected?: boolean
  hovered?: boolean
  onSelect?: () => void
  onHover?: () => void
  onLeave?: () => void
  trial?: boolean
  cta: string
}) {
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR").format(price)
  }

  return (
    <Card
      className={`relative cursor-pointer transition-all duration-300 bg-card border-gray-200 dark:border-gray-700 ${highlight ? "ring-2 ring-[#2ECC71] shadow-lg" : ""
        } ${selected ? "ring-2 ring-[#007BFF] shadow-lg scale-105" : ""} ${hovered ? "shadow-xl scale-102" : ""}`}
      onClick={onSelect}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
    >
      {highlight && (
        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
          <Badge className="bg-[#2ECC71] text-black">{t("Plus populaire", "Most popular")}</Badge>
        </div>
      )}

      <CardHeader className="space-y-1">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-muted">{icon}</div>
        <CardTitle className="text-xl text-foreground">{title}</CardTitle>
        <CardDescription className="text-muted-foreground">{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-end gap-2">
          <div className="text-3xl font-semibold text-foreground">{formatPrice(price)} CFA</div>
          <div className="text-muted-foreground text-sm">
            /
            {period === "monthly"
              ? t("mois", "mo")
              : period === "quarterly"
                ? t("trimestre", "quarter")
                : t("an", "yr")}
          </div>
        </div>

        {trial && (
          <Badge className="bg-[#2ECC71] text-black w-fit" variant="default">
            1‑day free trial
          </Badge>
        )}

        {eligibleLevels && eligibleLevels.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {eligibleLevels.map((lvl) => (
              <Badge key={lvl} variant="outline" className="text-[10px] px-1 py-0 border-primary/20 text-primary">
                {lvl}
              </Badge>
            ))}
          </div>
        )}

        <ul className="space-y-2 text-sm">
          {features.map((feature) => (
            <li key={feature} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#2ECC71] flex-shrink-0" />
              <span className="text-muted-foreground">{feature}</span>
            </li>
          ))}
        </ul>

        <Button
          className={`w-full transition-all duration-200 ${selected
            ? "bg-[#007BFF] hover:bg-[#007BFF]/90 text-white"
            : "bg-muted hover:bg-accent text-foreground border border-gray-200 dark:border-gray-700"
            }`}
        >
          {selected ? t("Sélectionné", "Selected") : cta}
        </Button>
      </CardContent>
    </Card>
  )
}

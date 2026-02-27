'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Clock,
  CheckCircle2,
  BarChart3,
  Trophy,
  CalendarIcon,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  Info,
  Crown,
  X,
  Plus,
  Mic,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import Link from 'next/link';
import { SimulationHeader } from '@/components/SimulationHeader';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';

interface VoiceSimulation {
  id: string;
  scheduledDate: string;
  voicePreference: 'MALE' | 'FEMALE' | string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
  overallScore?: number;
  fluencyScore?: number;
  grammarScore?: number;
  vocabularyScore?: number;
  pronunciationScore?: number;
  coherenceScore?: number;
  feedback?: string;
  duration: number;
  createdAt: string;
  questionsData?: any;
  resultsData?: unknown;
  tensesScore?: number;
  detectedTenses?: string[];
  tenseErrors?: string[];
}

type MetricKey = 'fluency' | 'grammar' | 'vocabulary' | 'pronunciation' | 'coherence' | 'tenses';

interface MetricDefinition {
  key: MetricKey;
  label: string;
  scoreKey: keyof Pick<
    VoiceSimulation,
    'fluencyScore' | 'grammarScore' | 'vocabularyScore' | 'pronunciationScore' | 'coherenceScore' | 'tensesScore'
  > | 'overallScore';
  categoryKey: MetricKey;
}

type MetricTab = MetricDefinition & { value: number | null };

function SimulationPageContent() {
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const router = useRouter();

  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  const [simulations, setSimulations] = useState<VoiceSimulation[]>([]);
  const [monthlyCount, setMonthlyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string>('FREE');
  const [hasCheckedAccess, setHasCheckedAccess] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [isStartingSimulation, setIsStartingSimulation] = useState(false);
  const [studentCount, setStudentCount] = useState(0);

  // Hero images for rotation - professional voice/interview themed
  const heroImages = [
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1920&h=1080&fit=crop&q=80",
    "https://images.unsplash.com/photo-1552664730-d307ca884978?w=1920&h=1080&fit=crop&q=80",
    "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1920&h=1080&fit=crop&q=80",
  ];

  // Calculate hero index based on 24-hour cycle
  const [heroIndex, setHeroIndex] = useState(() => {
    const now = new Date();
    const daysSinceEpoch = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
    return daysSinceEpoch % heroImages.length;
  });

  // Tips carousel state
  const [currentTipIndex, setCurrentTipIndex] = useState(0);
  const [activeMetric, setActiveMetric] = useState<MetricKey>('fluency');

  type TipCard = {
    src: string;
    pill: string;
    title: string;
    description: string;
    actions: string[];
  };

  const tipsImages: TipCard[] = [
    {
      src: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Voix & Impact', 'Voice & impact'),
      title: t_('Parlez clairement et structurez vos idées', 'Speak clearly and structure your ideas'),
      description: t_(
        "Utilisez des phrases courtes, articulez et marquez des pauses naturelles. Avant de répondre, pensez « Introduction, Développement, Conclusion » pour rester clair et convaincant.",
        'Use short sentences, articulate, and mark natural pauses. Before answering, think "Introduction, Development, Conclusion" to stay clear and persuasive.'
      ),
      actions: [
        t_('Respirez entre les idées pour garder un rythme naturel.', 'Breathe between ideas to keep a natural pace.'),
        t_('Utilisez un exemple concret pour illustrer chaque réponse.', 'Use a concrete example to illustrate each answer.'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Préparation active', 'Active prep'),
      title: t_('Pratiquez chaque semaine avec un objectif précis', 'Practice weekly with a precise goal'),
      description: t_(
        "Programmez une simulation de 15 min dédiée à un objectif (fluidité, prononciation, vocabulaire). La répétition avec un focus clair accélère votre progression.",
        'Schedule a 15‑minute simulation dedicated to one goal (fluency, pronunciation, vocabulary). Repetition with a clear focus accelerates growth.'
      ),
      actions: [
        t_('Fixez un thème par session (immigration, travail, projet).', 'Set one theme per session (immigration, work, project).'),
        t_('Notez 3 mots clés à réutiliser pendant la simulation.', 'Note three keywords to reuse during the simulation.'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Analyse & feedback', 'Analysis & feedback'),
      title: t_('Analysez vos résultats comme un coach', 'Analyze your results like a coach'),
      description: t_(
        "Après chaque session, relisez le rapport IA : identifiez 1 point fort, 1 axe d'amélioration et planifiez une micro‑action pour la prochaine simulation.",
        'After each session, review the AI report: identify one strength, one improvement area, and plan a micro‑action for the next simulation.'
      ),
      actions: [
        t_('Survolez chaque critère pour comprendre le barème.', 'Hover each criterion to understand the scoring.'),
        t_('Transformez le feedback en plan d\'action (ex: travailler les connecteurs).', 'Turn feedback into an action plan (e.g., work on connectors).'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Gestion du stress', 'Stress control'),
      title: t_('Simulez les conditions réelles pour gagner en calme', 'Simulate real conditions to stay calm'),
      description: t_(
        "Activez la caméra, chronométrez-vous et posez‑vous les questions du protocole TCF/TEF. L'habitude réduit les pics de stress pendant l'entretien officiel.",
        'Turn on the camera, time yourself, and follow the exact TCF/TEF protocol. Familiarity reduces stress spikes during the real interview.'
      ),
      actions: [
        t_('Démarrez chaque session avec la caméra active.', 'Start every session with the camera on.'),
        t_('Utilisez un minuteur 5 min pour respecter le format officiel.', 'Use a 5‑minute timer to respect the official format.'),
      ],
    },
  ];

  useEffect(() => {
    if (userProfile && !hasCheckedAccess) {
      checkSubscriptionAccess();
    }
  }, [userProfile, hasCheckedAccess]);

  useEffect(() => {
    if (accessGranted) {
      Promise.all([
        fetchSimulations(),
        fetchMonthlyCount(),
        fetchStudentCount()
      ]).catch(error => {
        console.error('Error fetching data:', error);
      });
    }
  }, [accessGranted]);

  // Hero image rotation effect
  useEffect(() => {
    const updateHeroIndex = () => {
      const now = new Date();
      const daysSinceEpoch = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
      setHeroIndex(daysSinceEpoch % heroImages.length);
    };
    updateHeroIndex();
    const interval = setInterval(updateHeroIndex, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [heroImages.length]);

  // Tips carousel auto-rotation - 15 seconds per image
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTipIndex((prev) => (prev + 1) % tipsImages.length);
    }, 15000);
    return () => clearInterval(interval);
  }, [tipsImages.length]);

  const fetchStudentCount = async () => {
    try {
      const response = await apiClient.get('/users/stats/count');
      if (response.success && response.data) {
        const data = response.data as any;
        setStudentCount(data.totalUsers || data.count || 0);
      }
    } catch (error) {
      console.error('Error fetching student count:', error);
      setStudentCount(2000);
    }
  };

  const checkSubscriptionAccess = async () => {
    try {
      setLoading(true);
      setHasCheckedAccess(true);

      const [freeAttemptsResponse, subscriptionResponse] = await Promise.all([
        apiClient.get('/simulations/free-attempts/count'),
        apiClient.get('/subscriptions/active')
      ]);

      if (freeAttemptsResponse.success && freeAttemptsResponse.data) {
        const freeAttemptsData = freeAttemptsResponse.data as any;
        if (freeAttemptsData.remainingFreeAttempts > 0) {
          setSubscriptionTier('FREE_WITH_ATTEMPTS');
          setAccessGranted(true);
          setLoading(false);
          return;
        }
      }

      if (subscriptionResponse.success && subscriptionResponse.data) {
        const subscriptionData = subscriptionResponse.data as any;
        const tier = subscriptionData.subscription?.tier;
        setSubscriptionTier(tier);

        if (tier === 'PREMIUM' || tier === 'PRO') {
          setAccessGranted(true);
          setLoading(false);
          return;
        }
      }

      setSubscriptionTier('FREE');
      setAccessGranted(false);
      setLoading(false);
      toast.error('Les simulations vocales nécessitent un abonnement Premium ou Pro');
      router.push('/abonnement');
    } catch (error) {
      console.error('Error checking subscription:', error);
      setLoading(false);
      setHasCheckedAccess(true);
      toast.error('Erreur lors de la vérification de l\'accès');
    }
  };

  const fetchSimulations = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');

      if (!token || token === 'null' || token === 'undefined') {
        console.error('❌ No valid token found in localStorage');
        toast.error(t_('Veuillez vous connecter', 'Please log in'));
        router.push('/login');
        return;
      }

      const response = await apiClient.get('/voice-simulation/history');

      if (response.success && response.data) {
        const simulationsData = Array.isArray(response.data) ? response.data : [];
        setSimulations(simulationsData);
      } else {
        console.error('❌ Error loading simulations:', response.error);
        const errorMessage = response.error?.message || t_('Erreur lors du chargement des simulations', 'Error loading simulations');
        toast.error(errorMessage);
      }
    } catch (error: any) {
      console.error('❌ Error fetching simulations:', error);
      toast.error(t_('Erreur de connexion', 'Connection error'));
    } finally {
      setLoading(false);
    }
  };

  const fetchMonthlyCount = async () => {
    try {
      const response = await apiClient.get('/voice-simulation/monthly-count');

      if (response.success && response.data) {
        const monthlyData = response.data as any;
        setMonthlyCount(monthlyData.monthlyCount || 0);
      }
    } catch (error) {
      console.error('Error fetching monthly count:', error);
    }
  };

  const handleStartVapiSimulation = async () => {
    try {
      setIsStartingSimulation(true);

      let voicePreference: string | undefined;
      try {
        const savedPreference = localStorage.getItem('voicePreference');
        if (savedPreference) {
          const saved = JSON.parse(savedPreference);
          if (saved.voiceId) {
            voicePreference = saved.voiceId;
          }
        }
      } catch (e) {
        console.warn('Could not load voice preference from localStorage:', e);
      }

      if (!voicePreference) {
        try {
          const response = await apiClient.get('/users/preferences/voice');
          if (response.success && response.data) {
            const voiceData = response.data as any;
            if (voiceData.voiceId) {
              voicePreference = voiceData.voiceId;
            }
          }
        } catch (e) {
          console.warn('Could not load voice preference from backend:', e);
        }
      }

      const now = new Date();

      const bookingResponse = await apiClient.post('/voice-simulation/book', {
        bookingType: 'AUTO',
        preferredDates: [now.toISOString()],
        voicePreference: voicePreference
      });

      if (!bookingResponse.success || !bookingResponse.data) {
        throw new Error(bookingResponse.error?.message || t_('Échec de la création de la simulation', 'Failed to create simulation'));
      }

      const bookingData = bookingResponse.data as any;
      const simulationId = bookingData?.simulation?.id || bookingData?.id;
      if (!simulationId) {
        throw new Error(t_('ID de simulation non trouvé', 'Simulation ID not found'));
      }

      router.push(`/simulation-vocale/${simulationId}`);
    } catch (error: any) {
      console.error('Error starting VAPI simulation:', error);
      toast.error(error.message || t_('Erreur lors du démarrage de la simulation', 'Error starting simulation'));
      setIsStartingSimulation(false);
    }
  };

  const completedCount = simulations.filter(s => s.status === 'COMPLETED').length;
  const scheduledCount = simulations.filter(s => s.status === 'SCHEDULED').length;
  const completedSimulations = simulations.filter(s => s.status === 'COMPLETED' && s.overallScore);
  const averageScore = completedSimulations.length > 0
    ? Math.round(completedSimulations.reduce((acc, s) => acc + (s.overallScore || 0), 0) / completedSimulations.length)
    : null;

  const sortedCompleted = useMemo(() => {
    return [...completedSimulations].sort((a, b) => {
      const dateA = new Date(a?.createdAt || a?.scheduledDate || '').getTime();
      const dateB = new Date(b?.createdAt || b?.scheduledDate || '').getTime();
      return dateB - dateA;
    });
  }, [completedSimulations]);

  const latestSimulation = sortedCompleted[0];

  const latestResultsPayload = useMemo(() => {
    if (!latestSimulation?.resultsData) return null;
    if (typeof latestSimulation.resultsData === 'string') {
      try {
        return JSON.parse(latestSimulation.resultsData);
      } catch (error) {
        console.warn('Failed to parse resultsData:', error);
        return null;
      }
    }
    return latestSimulation.resultsData;
  }, [latestSimulation]);

  const latestAnalysis = latestResultsPayload?.detailedAnalysis || latestResultsPayload || null;
  const globalStrengths = (latestAnalysis?.strengths || []).slice(0, 3);
  const globalWeaknesses = (latestAnalysis?.weaknesses || []).slice(0, 3);

  const metricDefinitions = useMemo<MetricDefinition[]>(() => ([
    { key: 'fluency', label: lang === 'fr' ? 'Fluidité' : 'Fluency', scoreKey: 'fluencyScore', categoryKey: 'fluency' },
    { key: 'grammar', label: lang === 'fr' ? 'Grammaire' : 'Grammar', scoreKey: 'grammarScore', categoryKey: 'grammar' },
    { key: 'vocabulary', label: lang === 'fr' ? 'Vocabulaire' : 'Vocabulary', scoreKey: 'vocabularyScore', categoryKey: 'vocabulary' },
    { key: 'pronunciation', label: lang === 'fr' ? 'Prononciation' : 'Pronunciation', scoreKey: 'pronunciationScore', categoryKey: 'pronunciation' },
    { key: 'coherence', label: lang === 'fr' ? 'Cohérence' : 'Coherence', scoreKey: 'coherenceScore', categoryKey: 'coherence' },
    { key: 'tenses', label: lang === 'fr' ? 'Temps Verbaux' : 'Verb Tenses', scoreKey: 'tensesScore', categoryKey: 'tenses' }
  ]), [lang]);

  const metricTabs = useMemo<MetricTab[]>(() => {
    return metricDefinitions.map((definition: MetricDefinition) => ({
      ...definition,
      value: typeof latestAnalysis?.[definition.scoreKey] === 'number'
        ? latestAnalysis?.[definition.scoreKey]
        : (latestSimulation?.[definition.scoreKey as keyof VoiceSimulation] as number | undefined) ?? null
    }));
  }, [metricDefinitions, latestAnalysis, latestSimulation]);

  useEffect(() => {
    if (!metricTabs.length) {
      setActiveMetric('fluency');
      return;
    }
    const exists = metricTabs.some(tab => tab.key === activeMetric);
    if (!exists) {
      setActiveMetric(metricTabs[0].key);
    }
  }, [metricTabs, activeMetric]);

  if (loading) {
    return <VoiceSimulationLoader message={t_('Chargement de vos simulations...', 'Loading your simulations...')} />;
  }

  const activeMetricData = metricTabs.find(tab => tab.key === activeMetric) || metricTabs[0];

  const SegmentedIndicator = ({ value = 0 }: { value?: number | null }) => {
    const normalized = Math.min(100, Math.max(0, value ?? 0));
    const segments = [
      { width: 25, className: 'bg-rose-200/80' },
      { width: 25, className: 'bg-amber-200/80' },
      { width: 25, className: 'bg-emerald-200/80' },
      { width: 25, className: 'bg-emerald-400/70' }
    ];

    return (
      <div className="relative flex h-3 w-full overflow-hidden rounded-full bg-gray-100">
        {segments.map((segment, index) => (
          <div
            key={index}
            className={segment.className}
            style={{ width: `${segment.width}%` }}
          />
        ))}
        <div
          className="absolute top-1/2 -translate-y-1/2 transition-all duration-500"
          style={{ left: `calc(${normalized}% - 8px)` }}
        >
          <div className="h-4 w-4 rounded-full border-2 border-white bg-gray-900 shadow-lg" />
        </div>
      </div>
    );
  };

  const activeCategoryKey = activeMetricData?.categoryKey;
  const metricStrengths = activeCategoryKey && latestAnalysis?.strengthsByCategory
    ? (latestAnalysis.strengthsByCategory[activeCategoryKey] || [])
    : globalStrengths;
  const metricWeaknesses = activeCategoryKey && latestAnalysis?.weaknessesByCategory
    ? (latestAnalysis.weaknessesByCategory[activeCategoryKey] || [])
    : globalWeaknesses;
  const metricRecommendations = activeCategoryKey && latestAnalysis?.recommendationsByCategory
    ? (latestAnalysis.recommendationsByCategory[activeCategoryKey] || [])
    : [];

  const overallScoreValue = latestAnalysis?.overallScore ?? latestSimulation?.overallScore ?? averageScore ?? 0;
  const latestSimulationDate = latestSimulation
    ? new Date(latestSimulation.scheduledDate || latestSimulation.createdAt)
    : null;

  // Get upcoming scheduled simulations
  const upcomingSimulations = simulations
    .filter(s => s.status === 'SCHEDULED' && s.scheduledDate)
    .map(s => ({
      ...s,
      scheduledDateObj: new Date(s.scheduledDate)
    }))
    .filter(s => s.scheduledDateObj > new Date())
    .sort((a, b) => a.scheduledDateObj.getTime() - b.scheduledDateObj.getTime())
    .slice(0, 3);

  // Get recent completed simulations for trend
  const recentCompleted = completedSimulations
    .sort((a, b) => {
      const dateA = new Date(a.scheduledDate || a.createdAt).getTime();
      const dateB = new Date(b.scheduledDate || b.createdAt).getTime();
      return dateB - dateA;
    })
    .slice(0, 5);

  const renderAdviceContent = (tip: TipCard, index: number, isActive: boolean = false) => (
    <div className={`relative h-[600px]  overflow-hidden border border-white/20 bg-gray-950 shadow-2xl transition-all duration-1000 ease-in-out ${isActive ? 'scale-100 opacity-100' : 'scale-95 opacity-60'
      }`}>
      {/* Background Image with Blur */}
      <div className="absolute inset-0">
        <Image
          src={tip.src}
          alt={tip.title}
          fill
          className="object-cover"
          style={{
            filter: 'blur(10px)',
            transform: 'scale(1.05)'
          }}
        />
      </div>

      {/* Dark Overlay for Text Readability - Bottom gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/70 to-black/50" />

      {/* Content - Bottom Left Aligned */}
      <div className="absolute inset-0 z-10 flex flex-col justify-end p-8 md:p-10 lg:p-12 text-white">
        {/* Main Content - Left Aligned at Bottom */}
        <div className="flex flex-col space-y-6 max-w-2xl">
          {/* Pill Label */}
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-emerald-300">
            {tip.pill}
          </p>

          {/* Title */}
          <h3 className="text-3xl md:text-4xl lg:text-5xl font-bold leading-tight">
            {tip.title}
          </h3>

          {/* Description */}
          <p className="text-base md:text-lg text-white/90 leading-relaxed">
            {tip.description}
          </p>

          {/* Actions List */}
          <ul className="space-y-3 mt-4">
            {tip.actions.map((action, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-2 h-2 w-2 rounded-full bg-emerald-400 flex-shrink-0" />
                <span className="text-base text-white/80">{action}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <SimulationHeader currentPage="dashboard" />

      {/* Hero Section - Enhanced with blur effects like welcome page */}
      <section className="relative overflow-hidden py-24 px-4 sm:px-6 lg:px-8 min-h-[70vh] mt-16">
        {/* Advanced Gradient Mesh Background - Behind image */}
        <div
          className="absolute inset-0 opacity-20 z-[-1]"
          style={{
            background: `radial-gradient(at 0% 0%, oklch(0.55 0.18 142 / 0.3) 0px, transparent 50%),
                 radial-gradient(at 100% 0%, oklch(0.6 0.15 220 / 0.25) 0px, transparent 50%),
                 radial-gradient(at 100% 100%, oklch(0.65 0.12 280 / 0.2) 0px, transparent 50%),
                 radial-gradient(at 0% 100%, oklch(0.7 0.14 40 / 0.15) 0px, transparent 50%)`
          }}
        />

        {/* Background image with subtle blur effect - Visible */}
        <div className="absolute inset-0 z-0">
          <Image
            key={heroImages[heroIndex]}
            src={heroImages[heroIndex]}
            alt={t_("Simulation vocale", "Voice simulation")}
            fill
            className="object-cover"
            priority
            style={{
              filter: 'blur(1px) brightness(0.85)',
            }}
          />
        </div>

        {/* Floating Background Elements with blur - Above image */}
        <div className="absolute top-20 left-10 w-72 h-72 bg-[#2ECC71]/15 rounded-full blur-3xl animate-pulse z-[1]" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-500/15 rounded-full blur-3xl animate-pulse z-[1]" style={{ animationDelay: "2s" }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#2ECC71]/8 rounded-full blur-3xl animate-pulse z-[1]" style={{ animationDelay: "1s" }} />

        {/* Enhanced Readability overlays with backdrop blur - Above image, below content */}
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-black/40 via-black/20 to-transparent" />
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-br from-transparent via-[#2ECC71]/15 to-[#2ECC71]/25" />

        {/* Content Container - Ensure it's above all overlays */}
        <div className="relative z-10 max-w-7xl mx-auto text-center flex flex-col justify-center min-h-[40vh] py-12">
          <h1 className="text-4xl md:text-6xl font-bold mb-6 text-white drop-shadow-2xl">
            {t_("Simulations Vocales", "Voice Simulations")}
          </h1>
          <p className="text-lg md:text-xl text-white/95 max-w-3xl mx-auto leading-relaxed mb-8 drop-shadow-lg">
            {t_(
              "Pratiquez vos compétences orales avec des simulations alimentées par l'IA. Obtenez des commentaires instantanés et suivez votre progression pour parler en toute confiance.",
              "Practice your speaking skills with AI-powered simulations. Get instant feedback and track your progress to speak with confidence."
            )}
          </p>

          {/* Action Buttons in Hero */}
          <div className="flex flex-wrap gap-4 justify-center mt-8">
            <Button
              onClick={handleStartVapiSimulation}
              disabled={isStartingSimulation || !accessGranted}
              size="lg"
              className="bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold px-8 py-6 text-base shadow-xl"
            >
              {isStartingSimulation ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {t_("Démarrage...", "Starting...")}
                </>
              ) : (
                <>
                  {t_("Démarrer une simulation", "Start a simulation")}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => router.push('/simulation-vocale/booking')}
              className="border-2 bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/30 px-8 py-6 text-base shadow-xl"
            >
              <CalendarIcon className="mr-2 h-5 w-5" />
              {t_("Voir le calendrier", "View calendar")}
            </Button>
          </div>
        </div>
      </section>

      <main className="max-w-[1400px] mx-auto px-6 lg:px-12 py-12">
        {/* Access Alerts */}
        {!accessGranted && hasCheckedAccess && (subscriptionTier === 'FREE' || subscriptionTier === 'ESSENTIAL') && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
            <div className="flex items-start">
              <Crown className="w-5 h-5 text-red-500 mt-0.5 mr-3 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-400 mb-1">
                  {t_("Abonnement requis", "Subscription required")}
                </h3>
                <p className="text-sm text-red-700 dark:text-red-300">
                  {t_("Les simulations vocales sont réservées aux abonnés Premium et Pro.", "Voice simulations are reserved for Premium and Pro subscribers.")}
                </p>
                <Button
                  size="sm"
                  className="mt-3 bg-red-600 hover:bg-red-700 text-white"
                  onClick={() => router.push('/abonnement')}
                >
                  {t_("Passer à Premium", "Upgrade to Premium")}
                </Button>
              </div>
            </div>
          </div>
        )}

        {accessGranted && subscriptionTier === 'FREE_WITH_ATTEMPTS' && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
            <div className="flex items-start">
              <Info className="w-5 h-5 text-blue-500 mt-0.5 mr-3 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-blue-800 dark:text-blue-400 mb-1">
                  {t_("Accès avec simulations gratuites", "Access with free simulations")}
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  {t_("Vous utilisez actuellement vos simulations gratuites. Passez à Premium ou Pro pour un accès illimité.", "You are currently using your free simulations. Upgrade to Premium or Pro for unlimited access.")}
                </p>
              </div>
            </div>
          </div>
        )}

        {monthlyCount >= 2 && (
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
            <div className="flex items-start">
              <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 mr-3 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-amber-800 dark:text-amber-400 mb-1">
                  {t_("Limite mensuelle atteinte", "Monthly limit reached")}
                </h3>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  {t_("Vous avez utilisé toutes vos 2 simulations ce mois-ci. Passez à la version PRO pour un accès illimité.", "You have used all 2 simulations this month. Upgrade to PRO for unlimited access.")}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Vos Statistiques Section */}
        <section className="mb-12">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-2">
              {t_("Vos Statistiques", "Your Statistics")}
            </h2>
            <p className="text-muted-foreground text-lg">
              {t_("Pratiquez vos compétences orales avec des simulations alimentées par l'IA", "Practice your speaking skills with AI-powered simulations")}
            </p>
          </div>

          {/* Statistics Grid - Professional SaaS Design */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">{monthlyCount}/2</div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Utilisation mensuelle", "Monthly usage")}
              </div>
            </Card>
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">{completedCount}</div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Simulations terminées", "Completed simulations")}
              </div>
            </Card>
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">{scheduledCount}</div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Simulations planifiées", "Scheduled simulations")}
              </div>
            </Card>
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">
                {averageScore !== null ? `${averageScore}%` : '—'}
              </div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Score moyen", "Average score")}
              </div>
            </Card>
          </div>
        </section>

        {/* Analyse de Performance Section */}
        {(() => {
          // Always show this section, even without completed simulations
          const latestSimulation = sortedCompleted[0] || null;

          return (
            <section className="mb-12">
              <h2 className="text-3xl font-bold text-foreground mb-6">
                {t_("Analyse de Performance", "Performance Analysis")}
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr,0.7fr]">
                <Card className="border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 p-6">
                  <div className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {t_("Dernière simulation", "Latest session")}
                          {latestSimulationDate && (
                            <> • {latestSimulationDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US')}</>
                          )}
                        </p>
                        <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">
                          {t_("Score global", "Global score")}
                        </h3>
                      </div>
                      <div className="text-right">
                        <p className="text-4xl font-bold text-gray-900 dark:text-white">
                          {typeof overallScoreValue === 'number' ? overallScoreValue.toFixed(1) : '—'}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">/ 100</p>
                      </div>
                    </div>
                    <SegmentedIndicator value={overallScoreValue} />
                    {latestAnalysis?.comprehensiveFeedback && (
                      <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        {latestAnalysis.comprehensiveFeedback}
                      </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className=" border border-emerald-100 bg-emerald-50/60 p-5 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                          {t_("Points forts", "Strengths")}
                        </p>
                        <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                          {globalStrengths.length === 0 && <li>—</li>}
                          {globalStrengths.map((item: string, index: number) => (
                            <li key={index} className="leading-relaxed">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className=" border border-rose-100 bg-rose-50/70 p-5 dark:border-rose-500/20 dark:bg-rose-500/5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                          {t_("Axes à renforcer", "Areas to improve")}
                        </p>
                        <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                          {globalWeaknesses.length === 0 && <li>—</li>}
                          {globalWeaknesses.map((item: string, index: number) => (
                            <li key={index} className="leading-relaxed">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    {/* Tenses Section */}
                    {latestAnalysis?.tensesScore !== undefined && (
                      <div className="mt-4  border border-blue-100 bg-blue-50/60 p-5 dark:border-blue-500/20 dark:bg-blue-500/5">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                            {t_("Temps Verbaux", "Verb Tenses")}
                          </p>
                          <span className="text-lg font-bold text-blue-700 dark:text-blue-300">
                            {latestAnalysis.tensesScore}/100
                          </span>
                        </div>
                        {latestAnalysis.detectedTenses && latestAnalysis.detectedTenses.length > 0 && (
                          <div className="mb-3">
                            <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
                              {t_("Temps utilisés:", "Tenses used:")}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {latestAnalysis.detectedTenses.map((tense: string, index: number) => (
                                <span key={index} className="inline-flex items-center px-2 py-1 rounded-md bg-blue-100 text-blue-700 text-xs font-medium dark:bg-blue-900/30 dark:text-blue-300">
                                  {tense}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {latestAnalysis.tenseErrors && latestAnalysis.tenseErrors.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
                              {t_("À améliorer:", "To improve:")}
                            </p>
                            <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-200">
                              {latestAnalysis.tenseErrors.map((error: string, index: number) => (
                                <li key={index} className="leading-relaxed">
                                  • {error}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
                <Card className="border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 p-6">
                  <div className="flex flex-wrap gap-2">
                    {metricTabs.map((tab: MetricTab) => (
                      <button
                        key={tab.key}
                        onClick={() => setActiveMetric(tab.key)}
                        className={`px-4 py-2 text-sm font-medium transition ${activeMetric === tab.key
                          ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  {activeMetricData && (
                    <div className="mt-6 flex flex-col gap-5">
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("Score", "Score")}
                          </p>
                          <p className="text-3xl font-semibold text-gray-900 dark:text-white">
                            {typeof activeMetricData.value === 'number'
                              ? activeMetricData.value.toFixed(1)
                              : '—'}
                            <span className="text-lg text-gray-500 dark:text-gray-400"> / 100</span>
                          </p>
                        </div>
                        <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {activeMetricData.label}
                        </span>
                      </div>
                      <SegmentedIndicator value={activeMetricData.value ?? 0} />
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className=" border border-gray-200 p-5 dark:border-gray-800">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("À conserver", "Keep doing")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {metricStrengths.length === 0 && <li>—</li>}
                            {metricStrengths.slice(0, 3).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className=" border border-gray-200 p-5 dark:border-gray-800">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("À améliorer", "Improve")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {metricWeaknesses.length === 0 && <li>—</li>}
                            {metricWeaknesses.slice(0, 3).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      {metricRecommendations.length > 0 && (
                        <div className=" border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("Plan d'amélioration", "Action plan")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {metricRecommendations.slice(0, 3).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              </div>
            </section>
          );
        })()}

        {/* Upcoming Simulations */}
        {upcomingSimulations.length > 0 && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">
                {t_("Simulations à venir", "Upcoming Simulations")}
              </h2>
              <Link href="/simulation-vocale/booking">
                <Button variant="outline" size="sm">
                  {t_("Voir tout", "View all")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {upcomingSimulations.map((sim) => {
                const date = sim.scheduledDateObj;
                const formattedDate = date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                });
                const formattedTime = date.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                  hour: '2-digit',
                  minute: '2-digit'
                });
                const voiceName = sim.questionsData?.voiceName ||
                  (sim.voicePreference === 'MALE' ? t_('Masculine', 'Male') : t_('Féminine', 'Female'));

                return (
                  <Card key={sim.id} className="border p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{formattedDate}</p>
                        <p className="text-xs text-muted-foreground">{formattedTime}</p>
                      </div>
                      <Badge className="bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400">
                        {t_("Planifié", "Scheduled")}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {t_("Voix", "Voice")}: {voiceName}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => router.push(`/simulation-vocale/booking?reschedule=${sim.id}`)}
                    >
                      {t_("Voir les détails", "View details")}
                    </Button>
                  </Card>
                );
              })}
            </div>
          </section>
        )
        }

        {/* Conseils pour réussir - SaaS Carousel */}
        <section className="mb-16">
          <div className="space-y-8">
            {/* Header */}
            <div className="text-center space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#2ECC71]">
                {t_('Conseils certifiés', 'Certified guidance')}
              </p>
              <h2 className="text-3xl md:text-5xl font-bold text-foreground">
                {t_('Conseils pour réussir votre simulation', 'Tips to master your simulation')}
              </h2>
              <p className="text-muted-foreground text-base md:text-lg max-w-3xl mx-auto">
                {t_(
                  'Inspirés du protocole officiel TCF/TEF et des retours étudiants, ces conseils vous aident à transformer chaque session en progression tangible.',
                  'Inspired by official TCF/TEF protocol and learner feedback, these tips help you turn every session into tangible progress.'
                )}
              </p>
            </div>

            {/* Carousel Container */}
            <div className="relative">
              {/* Desktop Carousel - Shows one card at a time with side previews */}
              <div className="hidden md:block relative">
                <div className="relative overflow-hidden ">
                  <div
                    className="flex transition-transform duration-1000 ease-in-out"
                    style={{ transform: `translateX(-${currentTipIndex * 100}%)` }}
                  >
                    {tipsImages.map((tip, i) => (
                      <div key={tip.title} className="w-full flex-shrink-0 px-4">
                        <div className="max-w-5xl mx-auto">
                          {renderAdviceContent(tip, i, i === currentTipIndex)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dot Indicators - Integrated in carousel */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
                  {tipsImages.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentTipIndex(i)}
                      className={`h-2 rounded-full transition-all duration-300 ${i === currentTipIndex ? 'w-8 bg-[#2ECC71]' : 'w-2 bg-white/50 hover:bg-white/70'
                        }`}
                      aria-label={`Aller au conseil ${i + 1}`}
                    />
                  ))}
                </div>
              </div>

              {/* Mobile Carousel */}
              <div className="md:hidden relative">
                <div className="relative overflow-hidden ">
                  <div
                    className="flex transition-transform duration-1000 ease-in-out"
                    style={{ transform: `translateX(-${currentTipIndex * 100}%)` }}
                  >
                    {tipsImages.map((tip, i) => (
                      <div key={tip.title} className="w-full flex-shrink-0">
                        {renderAdviceContent(tip, i, true)}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dot Indicators - Integrated in carousel */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
                  {tipsImages.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentTipIndex(i)}
                      className={`h-2 rounded-full transition-all duration-300 ${i === currentTipIndex ? 'w-8 bg-[#2ECC71]' : 'w-2 bg-white/50 hover:bg-white/70'
                        }`}
                      aria-label={`Aller au conseil ${i + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Simulations Table */}
        <section className="mt-12">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-foreground">
              {t_("Simulations récentes", "Recent simulations")}
            </h2>
            {simulations.length > 0 && (
              <Link href="/simulation-vocale/results">
                <Button variant="outline" size="sm">
                  {t_("Voir tout", "View all")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            )}
          </div>

          <Card className="border">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Date", "Date")}
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Voix", "Voice")}
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Durée", "Duration")}
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Score", "Score")}
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Statut", "Status")}
                    </th>
                    <th className="px-6 py-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {simulations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center">
                          <Mic className="w-12 h-12 text-muted-foreground/30 mb-4" />
                          <p className="text-muted-foreground font-medium mb-4">
                            {t_("Aucune simulation pour le moment", "No simulations yet")}
                          </p>
                          <Button
                            className="bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold"
                            onClick={() => router.push('/simulation-vocale/booking')}
                          >
                            <Plus className="w-4 h-4 mr-2" />
                            {t_("Réserver une simulation", "Book a simulation")}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    simulations
                      .filter((sim) => {
                        const scheduledDate = sim.scheduledDate ? new Date(sim.scheduledDate) : null;
                        const createdDate = sim.createdAt ? new Date(sim.createdAt) : null;
                        return (scheduledDate && !isNaN(scheduledDate.getTime())) ||
                          (createdDate && !isNaN(createdDate.getTime()));
                      })
                      .slice(0, 10)
                      .map((simulation) => {
                        const dateStr = simulation.scheduledDate || simulation.createdAt;
                        const date = dateStr ? new Date(dateStr) : new Date();
                        const isValidDate = !isNaN(date.getTime());

                        const formattedDate = isValidDate
                          ? date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })
                          : '';

                        const formattedTime = isValidDate && simulation.scheduledDate
                          ? date.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                          : '';

                        const scheduledDateObj = simulation.scheduledDate ? new Date(simulation.scheduledDate) : null;
                        const now = new Date();
                        const isExpired = scheduledDateObj &&
                          simulation.status === 'SCHEDULED' &&
                          scheduledDateObj < now;
                        const displayStatus = isExpired ? 'EXPIRED' : simulation.status;

                        const statusLabels = {
                          'SCHEDULED': { fr: 'Planifié', en: 'Scheduled' },
                          'ACTIVE': { fr: 'En cours', en: 'In progress' },
                          'COMPLETED': { fr: 'Terminé', en: 'Completed' },
                          'CANCELLED': { fr: 'Annulé', en: 'Cancelled' },
                          'EXPIRED': { fr: 'Expiré', en: 'Expired' }
                        };

                        const statusLabel = statusLabels[displayStatus as keyof typeof statusLabels]?.[lang as 'fr' | 'en'] || displayStatus;
                        const voiceName = simulation.questionsData?.voiceName ||
                          (simulation.voicePreference === 'MALE' ? t_('Masculine', 'Male') : t_('Féminine', 'Female'));

                        const statusColors = {
                          'COMPLETED': 'bg-[#2ECC71]/10 text-[#2ECC71]',
                          'SCHEDULED': 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
                          'ACTIVE': 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
                          'CANCELLED': 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400',
                          'EXPIRED': 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                        };

                        return (
                          <tr key={simulation.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-6 py-4">
                              <p className="text-sm font-medium text-foreground">{formattedDate}</p>
                              {formattedTime && <p className="text-xs text-muted-foreground">{formattedTime}</p>}
                            </td>
                            <td className="px-6 py-4">
                              <p className="text-sm text-foreground">{voiceName}</p>
                            </td>
                            <td className="px-6 py-4">
                              <p className="text-sm text-foreground">
                                {simulation.duration ? `${Math.round(simulation.duration / 60)} min` : '—'}
                              </p>
                            </td>
                            <td className="px-6 py-4">
                              {simulation.overallScore !== null && simulation.overallScore !== undefined ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-[#2ECC71]">{simulation.overallScore}%</span>
                                  <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#2ECC71]"
                                      style={{ width: `${simulation.overallScore}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-sm text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <Badge className={statusColors[displayStatus as keyof typeof statusColors] || 'bg-muted text-muted-foreground'}>
                                {statusLabel}
                              </Badge>
                            </td>
                            <td className="px-6 py-4">
                              <button
                                className="p-2 hover:bg-muted transition-colors"
                                onClick={() => {
                                  if (displayStatus === 'COMPLETED' && simulation.overallScore) {
                                    router.push(`/simulation-vocale/results?id=${simulation.id}`);
                                  } else if (displayStatus === 'SCHEDULED') {
                                    router.push(`/simulation-vocale/booking?reschedule=${simulation.id}`);
                                  }
                                }}
                              >
                                <ArrowRight className="h-4 w-4 text-muted-foreground" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      </main >
    </div >
  );
}

export default function SimulationPage() {
  return (
    <SharedDataProvider>
      <SimulationPageContent />
    </SharedDataProvider>
  );
}

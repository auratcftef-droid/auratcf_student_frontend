'use client';

import React, { useState, useEffect } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { SimulationHeader } from '@/components/SimulationHeader';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';

interface AIFeedback {
  id: string;
  aiScore: number | null;
  aiConfidence: number | null;
  overallFeedback: string | null;
  strengths?: string[];
  weaknesses?: string[];
  recommendations?: string[];
  status: string;
  createdAt: string;
  humanScore?: number | null;
  humanFeedback?: string | null;
}

interface ImmigrationSimulation {
  id: string;
  country: string;
  immigrationType: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'IN_PROGRESS';
  score?: number;
  overallScore?: number;
  finalScore?: number;
  feedback?: string;
  duration: number;
  createdAt: string;
  scheduledDate?: string;
  voicePreference?: string;
  aiFeedbacks?: AIFeedback[];
  // Immigration-specific scores
  relevanceScore?: number;
  completenessScore?: number;
  clarityScore?: number;
  credibilityScore?: number;
  // Language metrics (aligned with VoiceSimulation)
  fluencyScore?: number;
  grammarScore?: number;
  vocabularyScore?: number;
  pronunciationScore?: number;
  coherenceScore?: number;
  tensesScore?: number;
  detectedTenses?: string[];
  tenseErrors?: string[];
  resultsData?: any;
  // Additional immigration data
  finalReport?: string;
  questionsData?: any;
}

interface RecommendationTask {
  id: string;
  category: string;
  text: string;
}

interface CategoryCard {
  key: MetricKey;
  label: string;
  score: number | null;
  strengths: string[];
  weaknesses: string[];
}

type MetricKey = 'relevance' | 'completeness' | 'clarity' | 'fluency' | 'grammar' | 'vocabulary' | 'pronunciation' | 'coherence' | 'tenses' | 'credibility';

interface PerformanceData {
  averageScore: number;
  totalSessions: number;
  completedSessions: number;
  scheduledSessions: number;
  improvement: number;
  bestScore: number;
  worstScore: number;
  streak: number;
}

function ResultsPageContent() {
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const simulationId = searchParams?.get('id');

  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  const [currentSimulation, setCurrentSimulation] = useState<ImmigrationSimulation | null>(null);
  const [simulations, setSimulations] = useState<ImmigrationSimulation[]>([]);
  const [performanceData, setPerformanceData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);

  // Sliding background images for the green container - Travel themed
  const backgroundImages = [
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1920&h=1080&fit=crop&q=80", // Travel/airport
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&h=1080&fit=crop&q=80", // Beach/travel
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1920&h=1080&fit=crop&q=80", // Travel/road
    "https://images.unsplash.com/photo-1501785888041-af3ba6f60060?w=1920&h=1080&fit=crop&q=80"  // Map/planning
  ];

  const [currentBgIndex, setCurrentBgIndex] = useState(0);

  // Rotate background images every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBgIndex((prev) => (prev + 1) % backgroundImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [backgroundImages.length]);

  useEffect(() => {
    if (simulationId) {
      fetchSpecificSimulation(simulationId);
    } else {
      fetchSimulations();
    }
  }, [simulationId]);

  const fetchSpecificSimulation = async (id: string) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');

      if (!token || token === 'null' || token === 'undefined') {
        console.error('❌ No valid token found in localStorage');
        toast.error(t_('Veuillez vous connecter', 'Please log in'));
        router.push('/login');
        return;
      }

      const response = await apiClient.get(`/immigration-simulation/${id}`);

      if (response.success && response.data) {
        const simulation = response.data as ImmigrationSimulation;
        console.log('✅ Simulation fetched:', {
          id: simulation?.id,
          hasFeedback: (simulation?.aiFeedbacks?.length || 0) > 0,
          feedbackCount: simulation?.aiFeedbacks?.length || 0
        });
        setCurrentSimulation(simulation);

        // Also fetch all simulations for performance overview
        fetchSimulations();
      } else {
        console.error('❌ Error fetching simulation:', response.error);
        toast.error(response.error?.message || response.message || t_('Simulation non trouvée', 'Simulation not found'));
        router.push('/immigration-simulations');
      }
    } catch (error: any) {
      console.error('❌ Error fetching simulation:', error);
      toast.error(t_('Erreur de connexion', 'Connection error'));
    } finally {
      setLoading(false);
    }
  };

  const fetchSimulations = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');

      if (!token || token === 'null' || token === 'undefined') {
        console.error('❌ No valid token found in localStorage');
        toast.error(t_('Veuillez vous connecter', 'Please log in'));
        router.push('/login');
        return;
      }

      const response = await apiClient.get('/immigration-simulation/history');

      if (response.success) {
        const data = { data: Array.isArray(response.data) ? response.data : [] };
        const completedSimulations = (data.data || []).filter((s: ImmigrationSimulation) => s.status === 'COMPLETED');
        console.log('✅ Completed simulations fetched:', {
          count: completedSimulations.length,
          withFeedback: completedSimulations.filter((s: ImmigrationSimulation) => s.aiFeedbacks && s.aiFeedbacks.length > 0).length
        });
        setSimulations(completedSimulations);
        calculatePerformanceData(completedSimulations);
      } else {
        console.error('❌ Error loading results:', response.error);
        const errorMessage = response.error?.message || response.message || t_('Erreur lors du chargement', 'Error loading results');
        toast.error(errorMessage);
      }
    } catch (error: any) {
      console.error('❌ Error fetching simulations:', error);
      toast.error(t_('Erreur de connexion', 'Connection error'));
    } finally {
      setLoading(false);
    }
  };

  const calculatePerformanceData = (rawSimulations: ImmigrationSimulation[]) => {
    const simulations = [...rawSimulations].sort((a, b) => {
      const aDate = new Date(a.scheduledDate || a.createdAt).getTime();
      const bDate = new Date(b.scheduledDate || b.createdAt).getTime();
      return aDate - bDate;
    });

    if (simulations.length === 0) {
      setPerformanceData({
        averageScore: 0,
        totalSessions: 0,
        completedSessions: 0,
        scheduledSessions: 0,
        improvement: 0,
        bestScore: 0,
        worstScore: 0,
        streak: 0
      });
      return;
    }

    const scores = simulations
      .map(s => s.overallScore || s.finalScore || s.score || 0)
      .filter(score => typeof score === 'number' && score > 0);
    if (scores.length === 0) {
      setPerformanceData({
        averageScore: 0,
        totalSessions: simulations.length,
        completedSessions: simulations.length,
        scheduledSessions: 0,
        improvement: 0,
        bestScore: 0,
        worstScore: 0,
        streak: 0
      });
      return;
    }

    const averageScore = scores.reduce((acc, score) => acc + score, 0) / scores.length;
    const bestScore = Math.max(...scores);
    const worstScore = Math.min(...scores);

    // Calculate improvement (compare first half vs second half)
    const midPoint = Math.floor(scores.length / 2);
    const firstHalf = scores.slice(0, midPoint);
    const secondHalf = scores.slice(midPoint);
    const firstHalfAvg = firstHalf.length > 0 ? firstHalf.reduce((acc, score) => acc + score, 0) / firstHalf.length : 0;
    const secondHalfAvg = secondHalf.length > 0 ? secondHalf.reduce((acc, score) => acc + score, 0) / secondHalf.length : 0;
    const improvement = secondHalfAvg - firstHalfAvg;

    // Calculate streak (consecutive completed sessions)
    let streak = 0;
    for (let i = simulations.length - 1; i >= 0; i--) {
      const sessionScore = simulations[i].overallScore || simulations[i].finalScore || simulations[i].score || 0;
      if (simulations[i].status === 'COMPLETED' && sessionScore > 0) {
        streak++;
      } else {
        break;
      }
    }

    setPerformanceData({
      averageScore: Math.round(averageScore),
      totalSessions: simulations.length,
      completedSessions: simulations.filter(s => s.status === 'COMPLETED').length,
      scheduledSessions: simulations.filter(s => s.status === 'SCHEDULED').length,
      improvement: Math.round(improvement),
      bestScore,
      worstScore,
      streak
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 dark:text-green-400';
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 80) return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    if (score >= 60) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
  };

  const getScoreGradient = (score: number) => {
    if (score >= 80) return 'from-green-500 to-emerald-600';
    if (score >= 60) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-rose-600';
  };

  if (loading) {
    return <VoiceSimulationLoader message={t_('Chargement des résultats...', 'Loading results...')} />;
  }

  const displaySimulation = currentSimulation || (simulations.length > 0 ? simulations[0] : null);

  const parseResultsPayload = (payload: any) => {
    if (!payload) return null;
    if (typeof payload === 'string') {
      try {
        return JSON.parse(payload);
      } catch (error) {
        console.warn('Failed to parse results payload:', error);
        return null;
      }
    }
    return payload;
  };

  const resolvedResults = displaySimulation ? parseResultsPayload(displaySimulation.finalReport) : null;
  const detailedAnalysis = resolvedResults?.detailedAnalysis || resolvedResults || null;
  const summaryStrengths = detailedAnalysis?.strengths || displaySimulation?.aiFeedbacks?.[0]?.strengths || [];
  const summaryWeaknesses = detailedAnalysis?.weaknesses || displaySimulation?.aiFeedbacks?.[0]?.weaknesses || [];
  const summaryText = detailedAnalysis?.comprehensiveFeedback || displaySimulation?.feedback || '';
  const recommendationTasks: RecommendationTask[] = detailedAnalysis?.recommendationsByCategory
    ? Object.entries(detailedAnalysis.recommendationsByCategory).flatMap(([category, recs]) =>
      (recs as string[]).map((text, index) => ({
        id: `${category}-${index}`,
        category,
        text
      }))
    ).slice(0, 6)
    : (displaySimulation?.aiFeedbacks?.[0]?.recommendations || []).map((text, index) => ({
      id: `ai-${index}`,
      category: '',
      text
    }));

  const categoryCards: CategoryCard[] = [
    {
      key: 'relevance',
      label: t_("Pertinence", "Relevance"),
      score: detailedAnalysis?.relevanceScore ?? displaySimulation?.relevanceScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.relevance || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.relevance || []
    },
    {
      key: 'completeness',
      label: t_("Complétude", "Completeness"),
      score: detailedAnalysis?.completenessScore ?? displaySimulation?.completenessScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.completeness || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.completeness || []
    },
    {
      key: 'clarity',
      label: t_("Clarté", "Clarity"),
      score: detailedAnalysis?.clarityScore ?? displaySimulation?.clarityScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.clarity || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.clarity || []
    },
    {
      key: 'fluency',
      label: t_("Fluidité", "Fluency"),
      score: detailedAnalysis?.fluencyScore ?? displaySimulation?.fluencyScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.fluency || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.fluency || []
    },
    {
      key: 'grammar',
      label: t_("Grammaire", "Grammar"),
      score: detailedAnalysis?.grammarScore ?? displaySimulation?.grammarScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.grammar || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.grammar || []
    },
    {
      key: 'vocabulary',
      label: t_("Vocabulaire", "Vocabulary"),
      score: detailedAnalysis?.vocabularyScore ?? displaySimulation?.vocabularyScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.vocabulary || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.vocabulary || []
    },
    {
      key: 'pronunciation',
      label: t_("Prononciation", "Pronunciation"),
      score: detailedAnalysis?.pronunciationScore ?? displaySimulation?.pronunciationScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.pronunciation || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.pronunciation || []
    },
    {
      key: 'coherence',
      label: t_("Cohérence", "Coherence"),
      score: detailedAnalysis?.coherenceScore ?? displaySimulation?.coherenceScore ?? null,
      strengths: detailedAnalysis?.strengthsByCategory?.coherence || [],
      weaknesses: detailedAnalysis?.weaknessesByCategory?.coherence || []
    },
  ];

  const InsightIndicator = ({ value = 0 }: { value?: number | null }) => {
    const normalized = Math.min(100, Math.max(0, value ?? 0));
    const segments = [
      { width: 25, className: 'bg-rose-200/70' },
      { width: 25, className: 'bg-amber-200/80' },
      { width: 25, className: 'bg-emerald-200/80' },
      { width: 25, className: 'bg-emerald-400/70' }
    ];

    return (
      <div className="relative flex h-3 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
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
          <div className="h-4 w-4 rounded-full border-2 border-white bg-gray-900 shadow-lg dark:border-gray-900 dark:bg-white" />
        </div>
      </div>
    );
  };

  // Format date for display
  const formatSimulationDate = (dateString: string | undefined) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const overallScore = displaySimulation?.overallScore ?? displaySimulation?.finalScore ?? displaySimulation?.score ?? detailedAnalysis?.overallScore ?? 0;
  const formattedDate = displaySimulation ? formatSimulationDate(displaySimulation.scheduledDate) : '';
  const heroDescription = summaryText || t_("Analyse indisponible pour cette session.", "Analysis unavailable for this session.");

  const getProgressNarrative = (improvement: number) => {
    if (improvement >= 8) {
      return t_("Progression soutenue, vos efforts portent clairement leurs fruits.", "Strong upward trend—your effort is clearly paying off.");
    }
    if (improvement >= 3) {
      return t_("Hausse régulière observée, continuez les entraînements ciblés.", "Steady improvement—keep following focused practice.");
    }
    if (improvement > 0) {
      return t_("Légère progression, variez les sujets pour accélérer les gains.", "Slight progress—vary topics to accelerate gains.");
    }
    if (improvement === 0) {
      return t_("Résultats stables, pensez à travailler des scénarios plus exigeants.", "Stable results—consider tackling more demanding scenarios.");
    }
    return t_("Baisse récente détectée, concentrez-vous sur les axes prioritaires.", "Recent downturn detected—focus on priority improvement areas.");
  };

  const statsSummary = [
    {
      label: t_("Score moyen", "Average Score"),
      value: performanceData ? `${performanceData.averageScore}%` : '--',
      subtext: t_("Toutes les simulations", "All sessions")
    },
    {
      label: t_("Meilleur score", "Best Score"),
      value: performanceData ? `${performanceData.bestScore}%` : '--',
      subtext: t_("Performance maximale", "Top performance")
    },
    {
      label: t_("Série active", "Current Streak"),
      value: performanceData ? performanceData.streak : '--',
      subtext: t_("Sessions consécutives", "Consecutive sessions")
    },
    {
      label: t_("Progression", "Improvement"),
      value: performanceData ? `${performanceData.improvement >= 0 ? '+' : ''}${performanceData.improvement}%` : '--',
      subtext: performanceData ? getProgressNarrative(performanceData.improvement) : t_("Évolution récente", "Recent evolution")
    }
  ];

  const statusLabelMap: Record<string, string> = {
    SCHEDULED: t_("Programmée", "Scheduled"),
    ACTIVE: t_("Active", "Active"),
    COMPLETED: t_("Terminée", "Completed"),
    CANCELLED: t_("Annulée", "Cancelled"),
    IN_PROGRESS: t_("En cours", "In Progress"),
    EXPIRED: t_("Expirée", "Expired")
  };

  const countryLabel = displaySimulation?.country || t_("Non spécifiée", "Not specified");
  const immigrationTypeLabel = displaySimulation?.immigrationType || t_("Non spécifiée", "Not specified");
  const sessionDurationLabel = `${Math.round((displaySimulation?.duration || 300) / 60)} ${t_("min", "min")}`;
  const statusLabel = displaySimulation ? statusLabelMap[displaySimulation.status] || displaySimulation.status : '';

  const insightHighlights = [
    { label: t_("Pays", "Country"), value: countryLabel },
    { label: t_("Type d'immigration", "Immigration Type"), value: immigrationTypeLabel },
    { label: t_("Durée analysée", "Duration analysed"), value: sessionDurationLabel },
    { label: t_("Statut", "Status"), value: statusLabel }
  ];
  const aiFeedback = displaySimulation?.aiFeedbacks?.[0] || null;

  return (
    <div className="min-h-screen bg-background">
      <SimulationHeader currentPage="results" type="immigration" />
      <main className="max-w-6xl mx-auto px-6 lg:px-10 pt-8 pb-12" style={{ marginTop: '100px' }}>
        {!displaySimulation ? (
          <Card className="p-8 text-center">
            <CardContent>
              <p className="text-lg text-muted-foreground">
                {t_("Aucune simulation complétée pour l'instant.", "No completed simulations yet.")}
              </p>
              <Button className="mt-6" onClick={() => router.push('/immigration-simulations')}>
                {t_("Retourner au tableau de bord", "Back to dashboard")}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gray-950 text-white shadow-2xl mb-10">
              <div className="absolute inset-0">
                {backgroundImages.map((image, index) => (
                  <div
                    key={index}
                    className={`absolute inset-0 transition-opacity duration-1000 ${index === currentBgIndex ? 'opacity-100' : 'opacity-0'
                      }`}
                    style={{
                      backgroundImage: `url(${image})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      filter: 'blur(10px)',
                      transform: 'scale(1.05)'
                    }}
                  />
                ))}
              </div>
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-600/80 via-emerald-700/80 to-slate-900/80" />
              <div className="relative z-10 p-8 space-y-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-end">
                  <div className="flex-1">
                    <p className="uppercase text-sm tracking-wide text-white/60">
                      {t_("Dernière simulation", "Latest session")} • {formattedDate}
                    </p>
                    <h1 className="text-5xl font-bold mt-3">
                      {overallScore?.toFixed(1)}
                      <span className="text-2xl font-semibold text-white/70"> / 100</span>
                    </h1>
                    <p className="mt-3 text-base leading-relaxed text-white/90">{heroDescription}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {insightHighlights.map((highlight, idx) => (
                      <div
                        key={idx}
                        className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-left min-w-[150px]"
                      >
                        <p className="text-[11px] uppercase tracking-wide text-white/70">{highlight.label}</p>
                        <p className="text-base font-semibold text-white">{highlight.value || '—'}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
                    <p className="text-xs uppercase tracking-wide text-white/70">
                      {t_("Points forts", "Strengths")}
                    </p>
                    <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/90">
                      {summaryStrengths.length === 0 && <li>—</li>}
                      {summaryStrengths.slice(0, 4).map((item: string, index: number) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-black/20 p-5 backdrop-blur-sm">
                    <p className="text-xs uppercase tracking-wide text-white/70">
                      {t_("Axes prioritaires", "Areas to improve")}
                    </p>
                    <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/90">
                      {summaryWeaknesses.length === 0 && <li>—</li>}
                      {summaryWeaknesses.slice(0, 4).map((item: string, index: number) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 mb-10">
              {statsSummary.map((stat, index) => (
                <Card key={index} className="border border-muted/50 shadow-sm">
                  <CardContent className="pt-6">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                    <p className="text-4xl font-semibold text-foreground mt-2">{stat.value}</p>
                    <p className="text-sm text-muted-foreground mt-1">{stat.subtext}</p>
                  </CardContent>
                </Card>
              ))}
            </section>

            <section className="grid gap-6 lg:grid-cols-[2fr,1fr] mb-10">
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-semibold">{t_("Focus par compétence", "Skill focus")}</h2>
                    <p className="text-sm text-muted-foreground">
                      {t_("Scores par pilier d'immigration et ajustements suggérés.", "Score per immigration pillar with suggested adjustments.")}
                    </p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {categoryCards.map((card) => (
                    <div
                      key={card.key}
                      className="rounded-2xl border border-muted/40 bg-muted/20 p-5 shadow-sm flex flex-col gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.label}</p>
                          <p className="text-3xl font-semibold text-foreground mt-1">
                            {typeof card.score === 'number' ? card.score.toFixed(1) : '—'}
                            <span className="text-base font-normal text-muted-foreground"> / 100</span>
                          </p>
                        </div>
                        <div className="w-28">
                          <InsightIndicator value={card.score ?? 0} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-emerald-600">
                            {t_("À conserver", "Keep doing")}
                          </p>
                          <ul className="mt-2 space-y-1 text-muted-foreground">
                            {card.strengths.length === 0 && <li>—</li>}
                            {card.strengths.slice(0, 2).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-wide text-rose-600">
                            {t_("À travailler", "Improve")}
                          </p>
                          <ul className="mt-2 space-y-1 text-muted-foreground">
                            {card.weaknesses.length === 0 && <li>—</li>}
                            {card.weaknesses.slice(0, 2).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="flex flex-col gap-6">
                <Card className="p-6">
                  <h2 className="text-xl font-semibold mb-2">
                    {t_("Plan d'action personnalisé", "Personalized action plan")}
                  </h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    {t_("Check-list à suivre avant la prochaine simulation.", "Checklist to follow before the next simulation.")}
                  </p>
                  {recommendationTasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t_("Aucune recommandation disponible pour cette session.", "No recommendations available for this session.")}
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {recommendationTasks.map((task) => (
                        <li
                          key={task.id}
                          className="rounded-xl border border-muted/40 bg-muted/10 p-3 text-sm leading-relaxed flex gap-3"
                        >
                          <div className="mt-1 h-3 w-3 rounded-full border border-emerald-400" />
                          <div>
                            <p className="font-semibold text-foreground">
                              {task.category
                                ? `${t_("Catégorie", "Category")}: ${task.category.toUpperCase()}`
                                : t_("Exercice recommandé", "Recommended exercise")}
                            </p>
                            <p className="text-muted-foreground mt-1">{task.text}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="p-6">
                  <h2 className="text-xl font-semibold mb-3">
                    {t_("Historique des simulations", "Simulation history")}
                  </h2>
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {simulations.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {t_("Aucune simulation complétée", "No completed simulations")}
                      </p>
                    ) : (
                      simulations.map((sim) => {
                        const simDate = formatSimulationDate(sim.scheduledDate);
                        const isSelected = sim.id === displaySimulation.id;
                        return (
                          <button
                            key={sim.id}
                            onClick={() => router.push(`/immigration-simulations/results?id=${sim.id}`)}
                            className={`w-full rounded-xl border px-4 py-3 text-left transition ${isSelected
                              ? 'border-emerald-500 bg-emerald-50'
                              : 'border-muted hover:bg-muted/40'
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-sm text-foreground">
                                  {t_("Simulation", "Simulation")} • {simDate}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {sim.country} • {sim.immigrationType}
                                </p>
                              </div>
                              <span className="text-lg font-bold text-foreground">
                                {sim.overallScore || sim.finalScore || sim.score || 0}%
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </Card>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.5fr,1fr]">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-2">{t_("Analyse détaillée", "Detailed analysis")}</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  {t_("Commentaires générés par l'IA pour guider votre progression.", "AI-generated comments to guide your next steps.")}
                </p>
                {/* Use aiFeedbacks if available, otherwise fall back to finalReport/detailedAnalysis */}
                {(() => {
                  const feedbackSource = aiFeedback || {
                    strengths: detailedAnalysis?.strengths || [],
                    weaknesses: detailedAnalysis?.weaknesses || [],
                    recommendations: detailedAnalysis?.recommendations || [],
                    overallFeedback: detailedAnalysis?.comprehensiveFeedback || detailedAnalysis?.overallFeedback || ''
                  };
                  const hasAnyData = feedbackSource.strengths?.length > 0 ||
                    feedbackSource.weaknesses?.length > 0 ||
                    feedbackSource.recommendations?.length > 0 ||
                    feedbackSource.overallFeedback;

                  if (!hasAnyData) {
                    return (
                      <p className="text-sm text-muted-foreground">
                        {t_("Aucun commentaire IA disponible pour cette session.", "No AI feedback available for this session.")}
                      </p>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      {feedbackSource.strengths && feedbackSource.strengths.length > 0 && (
                        <div className="rounded-xl border border-emerald-200/60 bg-emerald-50/60 px-4 py-3">
                          <p className="text-xs uppercase tracking-wide text-emerald-700">{t_("Points forts", "Strengths")}</p>
                          <p className="text-sm text-foreground mt-1">{feedbackSource.strengths.join(' ')} </p>
                        </div>
                      )}
                      {feedbackSource.weaknesses && feedbackSource.weaknesses.length > 0 && (
                        <div className="rounded-xl border border-rose-200/60 bg-rose-50/60 px-4 py-3">
                          <p className="text-xs uppercase tracking-wide text-rose-700">{t_("Axes sensibles", "Weak spots")}</p>
                          <p className="text-sm text-foreground mt-1">{feedbackSource.weaknesses.join(' ')}</p>
                        </div>
                      )}
                      {feedbackSource.recommendations && feedbackSource.recommendations.length > 0 && (
                        <div className="rounded-xl border border-blue-200/60 bg-blue-50/60 px-4 py-3">
                          <p className="text-xs uppercase tracking-wide text-blue-700">
                            {t_("Recommandations IA", "AI recommendations")}
                          </p>
                          <ul className="mt-2 space-y-1 text-sm text-foreground">
                            {feedbackSource.recommendations.slice(0, 4).map((rec: string, index: number) => (
                              <li key={index}>{rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {feedbackSource.overallFeedback && (
                        <div className="rounded-xl border border-muted/40 bg-muted/10 px-4 py-3 text-sm text-muted-foreground">
                          {feedbackSource.overallFeedback}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </Card>

              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-3">
                  {t_("Synthèse stratégique", "Strategic summary")}
                </h2>
                <div className="space-y-4 text-sm text-muted-foreground">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-foreground/70">
                      {t_("Résumé", "Summary")}
                    </p>
                    <p className="mt-2 leading-relaxed">
                      {heroDescription || t_("Analyse indisponible pour cette session.", "Analysis unavailable for this session.")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-foreground/70">
                      {t_("Prochain objectif", "Next objective")}
                    </p>
                    <p className="mt-2 leading-relaxed">
                      {performanceData && performanceData.improvement >= 0
                        ? t_("Consolider les forces identifiées tout en travaillant sur les aspects prioritaires de l'entretien d'immigration.", "Consolidate strong areas while targeting priority aspects of the immigration interview.")
                        : t_("Stabiliser les fondamentaux avant de passer aux scénarios avancés.", "Stabilize fundamentals before moving to advanced scenarios.")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-foreground/70">
                      {t_("Check rapide", "Quick check")}
                    </p>
                    <ul className="mt-2 space-y-1">
                      <li>{t_("✔ Révisez les documents requis pour votre destination.", "✔ Review required documents for your destination.")}</li>
                      <li>{t_("✔ Pratiquez les réponses aux questions courantes d'immigration.", "✔ Practice answers to common immigration questions.")}</li>
                      <li>{t_("✔ Débriefez chaque réponse immédiatement après la session.", "✔ Debrief each answer immediately after the call.")}</li>
                    </ul>
                  </div>
                </div>
              </Card>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
export default function ImmigrationResultsPage() {
  return (
    <SharedDataProvider>
      <ResultsPageContent />
    </SharedDataProvider>
  );
}

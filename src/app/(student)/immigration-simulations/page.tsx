'use client';

import React, { useState, useEffect } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  ArrowLeft,
  BarChart3,
  Settings,
  CalendarIcon,
  Trophy,
  Mic,
  Volume2,
  Play,
  Pause,
  AlertTriangle,
  Info,
  Crown,
  CheckCircle,
  X,
  Edit,
  Trash2,
  Plus,
  MapPin,
  User,
  Clock,
  Target,
  TrendingUp,
  Download,
  Share2,
  Star,
  Award,
  Headphones,
  ArrowRight,
  Zap,
  BookOpen,
  Brain,
  Users,
  Timer,
  RefreshCw,
  ChevronRight,
  History,
  MessageSquare,
  Loader2,
  Plane,
  FileText
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useTheme } from '@/components/theme-provider';
import Link from 'next/link';
import Image from 'next/image';
import { SimulationHeader } from '@/components/SimulationHeader';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';

interface ImmigrationSimulation {
  id: string;
  country: string;
  immigrationType?: string;
  category?: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
  finalScore?: number;
  score?: number;
  duration: number;
  createdAt: string;
  scheduledDate?: string;
  completedAt?: string;
  questionsData?: any;
  finalReport?: string;
  aiFeedbacks?: Array<{
    strengths?: string[];
    weaknesses?: string[];
    recommendations?: string[];
    overallFeedback?: string;
  }>;
  // Immigration-specific scores
  relevanceScore?: number;
  completenessScore?: number;
  clarityScore?: number;
  credibilityScore?: number;
  // Language metrics (aligned with VoiceSimulation)
  overallScore?: number;
  fluencyScore?: number;
  grammarScore?: number;
  vocabularyScore?: number;
  pronunciationScore?: number;
  coherenceScore?: number;
  tensesScore?: number;
  detectedTenses?: string[];
  tenseErrors?: string[];
  resultsData?: any;
}

function ImmigrationPageContent() {
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const router = useRouter();

  // Helper function for translations
  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  const [simulations, setSimulations] = useState<ImmigrationSimulation[]>([]);
  const [monthlyCount, setMonthlyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string>('FREE');
  const [hasCheckedAccess, setHasCheckedAccess] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [isStartingSimulation, setIsStartingSimulation] = useState(false);

  // Tips carousel state
  const [currentTipIndex, setCurrentTipIndex] = useState(0);

  // Performance analysis category state
  const [activeCategory, setActiveCategory] = useState<'relevance' | 'completeness' | 'clarity' | 'credibility' | 'fluency' | 'grammar' | 'vocabulary' | 'pronunciation' | 'coherence' | 'tenses'>('relevance');

  // Hero image - use travel.png
  const heroImage = "/immigration-simulations/timeline/travel.png";


  type TipCard = {
    src: string;
    pill: string;
    title: string;
    description: string;
    actions: string[];
  };

  const tipsImages: TipCard[] = [
    {
      src: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Préparation', 'Preparation'),
      title: t_('Préparez-vous avec des questions réalistes', 'Prepare with realistic questions'),
      description: t_(
        "Étudiez les questions types pour votre pays et type d'immigration. Familiarisez-vous avec le format de l'entretien et les attentes de l'agent d'immigration.",
        'Study typical questions for your country and immigration type. Familiarize yourself with the interview format and immigration officer expectations.'
      ),
      actions: [
        t_('Révisez les questions fréquentes pour votre pays de destination.', 'Review frequent questions for your destination country.'),
        t_('Préparez des exemples concrets de votre situation personnelle et professionnelle.', 'Prepare concrete examples of your personal and professional situation.'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Contexte culturel', 'Cultural context'),
      title: t_('Comprenez les nuances culturelles', 'Understand cultural nuances'),
      description: t_(
        "Chaque pays a ses propres attentes culturelles. Apprenez les codes de communication, les gestes appropriés et les sujets à éviter lors de l'entretien d'immigration.",
        'Each country has its own cultural expectations. Learn communication codes, appropriate gestures, and topics to avoid during the immigration interview.'
      ),
      actions: [
        t_('Renseignez-vous sur les coutumes et valeurs du pays d\'accueil.', 'Research the customs and values of the host country.'),
        t_('Pratiquez le contact visuel et la posture appropriée pour l\'entretien.', 'Practice appropriate eye contact and posture for the interview.'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Documents', 'Documents'),
      title: t_('Organisez vos documents à l\'avance', 'Organize your documents in advance'),
      description: t_(
        "Assurez-vous d'avoir tous les documents nécessaires pour votre demande d'immigration. Préparez des copies certifiées et des traductions officielles si nécessaire.",
        'Make sure you have all necessary documents for your immigration application. Prepare certified copies and official translations if needed.'
      ),
      actions: [
        t_('Vérifiez la liste complète des documents requis pour votre type de visa.', 'Check the complete list of required documents for your visa type.'),
        t_('Organisez vos documents dans un ordre logique et facilement accessible.', 'Organize your documents in a logical and easily accessible order.'),
      ],
    },
    {
      src: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1920&h=1080&fit=crop&q=80',
      pill: t_('Confiance', 'Confidence'),
      title: t_('Restez calme et confiant', 'Stay calm and confident'),
      description: t_(
        "La confiance vient de la préparation. Pratiquez régulièrement avec nos simulations d'entretien d'immigration pour réduire le stress et gagner en assurance.",
        'Confidence comes from preparation. Practice regularly with our immigration interview simulations to reduce stress and gain confidence.'
      ),
      actions: [
        t_('Pratiquez la respiration profonde avant l\'entretien pour gérer le stress.', 'Practice deep breathing before the interview to manage stress.'),
        t_('Visualisez un entretien réussi pour renforcer votre confiance en vous.', 'Visualize a successful interview to boost your self-confidence.'),
      ],
    },
  ];


  // Tips carousel auto-rotation - 15 seconds per image
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTipIndex((prev) => (prev + 1) % tipsImages.length);
    }, 15000);
    return () => clearInterval(interval);
  }, [tipsImages.length]);

  useEffect(() => {
    // Only check access when userProfile is loaded and haven't checked yet
    if (userProfile && !hasCheckedAccess) {
      checkSubscriptionAccess();
    }
  }, [userProfile, hasCheckedAccess]);

  useEffect(() => {
    // OPTIMIZATION: Parallel data fetching when access granted (like voice simulation page)
    if (accessGranted) {
      // Fetch both in parallel instead of sequentially
      Promise.all([
        fetchSimulations(),
        fetchMonthlyCount()
      ]).catch(error => {
        console.error('Error fetching data:', error);
      });
    }
  }, [accessGranted]);

  const checkSubscriptionAccess = async () => {
    try {
      setLoading(true);
      setHasCheckedAccess(true);

      // OPTIMIZATION: Parallel API calls instead of sequential (like voice simulation page)
      const [freeAttemptsResponse, subscriptionResponse] = await Promise.all([
        apiClient.get('/simulations/free-attempts/count'),
        apiClient.get('/subscriptions/active')
      ]);

      // STEP 1: Check free attempts FIRST (all users get 5 free simulations)
      if (freeAttemptsResponse.success && freeAttemptsResponse.data) {
        const freeAttemptsData = freeAttemptsResponse.data as any;
        if (freeAttemptsData.remainingFreeAttempts > 0) {
          // User has free attempts - ALLOW ACCESS
          console.log('✅ Access granted: User has free attempts remaining', freeAttemptsData.remainingFreeAttempts);
          setSubscriptionTier('FREE_WITH_ATTEMPTS');
          setAccessGranted(true);
          setLoading(false);
          return;
        }
      }

      // STEP 2: If no free attempts, check REAL subscription from API (not userProfile)
      if (subscriptionResponse.success && subscriptionResponse.data) {
        const subscriptionData = subscriptionResponse.data as any;
        const tier = subscriptionData.subscription?.tier;
        setSubscriptionTier(tier);

        // Immigration simulations require PRO subscription
        if (tier === 'PRO') {
          console.log('✅ Access granted: User has valid subscription', tier);
          setAccessGranted(true);
          setLoading(false);
          return;
        }
      }

      // STEP 3: No free attempts and no valid subscription - redirect
      console.log('❌ Access denied: No free attempts and no valid subscription');
      setSubscriptionTier('FREE');
      setAccessGranted(false);
      setLoading(false);
      toast.error('Les simulations d\'immigration nécessitent un abonnement Pro');
      router.push('/abonnement');
    } catch (error) {
      console.error('Error checking subscription:', error);
      setLoading(false);
      setHasCheckedAccess(true);
      // On error, show error but don't redirect (fail gracefully)
      toast.error('Erreur lors de la vérification de l\'accès');
    }
  };

  const fetchSimulations = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token') || localStorage.getItem('access_token');

      // OPTIMIZATION: Don't block on token errors - redirect in background
      if (!token || token === 'null' || token === 'undefined') {
        console.error('❌ No valid token found in localStorage');
        // Redirect in background, don't block rendering
        setTimeout(() => {
          toast.error(t_('Veuillez vous connecter', 'Please log in'));
          router.push('/login');
        }, 0);
        return;
      }

      const response = await apiClient.get('/immigration-simulation/history');

      if (response.success && response.data) {
        const simulationsData = Array.isArray(response.data) ? response.data : [];
        console.log('✅ Simulations fetched:', {
          count: simulationsData.length || 0,
          scheduled: simulationsData.filter((s: ImmigrationSimulation) => s.status === 'SCHEDULED').length,
          completed: simulationsData.filter((s: ImmigrationSimulation) => s.status === 'COMPLETED').length
        });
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
      const response = await apiClient.get('/immigration-simulation/monthly-count');

      if (response.success && response.data) {
        const monthlyData = response.data as any;
        setMonthlyCount(monthlyData.monthlyCount || 0);
      }
    } catch (error) {
      console.error('Error fetching monthly count:', error);
    }
  };

  const handleStartImmigrationSimulation = async () => {
    try {
      setIsStartingSimulation(true);
      // REMOVED: toast.loading - redirect immediately without showing loading

      // Step 1: Create simulation with AUTO booking type and immediate date (DIRECT - no delays)
      const now = new Date();

      const bookingResponse = await apiClient.post('/immigration-simulation/book', {
        bookingType: 'AUTO',
        preferredDates: [now.toISOString()],
        country: 'canada',
        immigrationType: 'skilled_worker',
        level: 'B1'
      });

      if (!bookingResponse.success || !bookingResponse.data) {
        throw new Error(bookingResponse.error?.message || t_('Échec de la création de la simulation', 'Failed to create simulation'));
      }

      const bookingData = bookingResponse.data as any;
      const simulationId = bookingData?.simulation?.id || bookingData?.id;
      if (!simulationId) {
        throw new Error(t_('ID de simulation non trouvé', 'Simulation ID not found'));
      }

      // REMOVED: toast.dismiss() and toast.success() - redirect immediately
      // Step 2: Redirect DIRECTLY to simulation room (no loading toast, no success message)
      router.push(`/immigration-simulations/${simulationId}`);
    } catch (error: any) {
      console.error('Error starting immigration simulation:', error);
      toast.error(error.message || t_('Erreur lors du démarrage de la simulation', 'Error starting simulation'));
      setIsStartingSimulation(false);
    }
    // REMOVED: finally block - setIsStartingSimulation handled in catch
  };

  const getStatusColor = (status: string) => {
    const colors = {
      'SCHEDULED': 'bg-blue-100 text-blue-800',
      'ACTIVE': 'bg-yellow-100 text-yellow-800',
      'COMPLETED': 'bg-green-100 text-green-800',
      'CANCELLED': 'bg-red-100 text-red-800',
      'EXPIRED': 'bg-orange-100 text-orange-800'
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return <Clock className="h-4 w-4" />;
      case 'ACTIVE': return <Target className="h-4 w-4" />;
      case 'COMPLETED': return <CheckCircle className="h-4 w-4" />;
      case 'CANCELLED': return <X className="h-4 w-4" />;
      case 'EXPIRED': return <AlertTriangle className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const renderAdviceContent = (tip: TipCard, index: number, isActive: boolean = false) => (
    <div className={`relative h-[600px] rounded-3xl overflow-hidden border border-white/20 bg-gray-950 shadow-2xl transition-all duration-1000 ease-in-out ${isActive ? 'scale-100 opacity-100' : 'scale-95 opacity-60'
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

  if (loading) {
    return <VoiceSimulationLoader message={t_('Chargement de vos simulations...', 'Loading your simulations...')} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <SimulationHeader currentPage="dashboard" type="immigration" />

      {/* Hero Section - Enhanced with blur effects like voice simulation */}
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
            src={heroImage}
            alt={t_("Simulation d'immigration", "Immigration simulation")}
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
            {t_("Simulations d'Immigration", "Immigration Simulations")}
          </h1>
          <p className="text-lg md:text-xl text-white/95 max-w-3xl mx-auto leading-relaxed mb-8 drop-shadow-lg">
            {t_(
              "Préparez-vous à votre entretien d'immigration avec des simulations réalistes et des retours personnalisés par IA. Maîtrisez les questions, comprenez la culture et naviguez dans les documents en toute confiance.",
              "Prepare for your immigration interview with realistic simulations and personalized AI feedback. Master the questions, understand the culture, and navigate documents with confidence."
            )}
          </p>

          {/* Action Buttons in Hero */}
          <div className="flex flex-wrap gap-4 justify-center mt-8">
            <Button
              onClick={handleStartImmigrationSimulation}
              disabled={isStartingSimulation || !accessGranted}
              size="lg"
              className="rounded-full bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold px-8 py-6 text-base shadow-xl"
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
              onClick={() => router.push('/immigration-simulations/booking')}
              className="rounded-full border-2 bg-white/10 backdrop-blur-sm hover:bg-white/20 text-white border-white/30 px-8 py-6 text-base shadow-xl"
            >
              <CalendarIcon className="mr-2 h-5 w-5" />
              {t_("Réserver", "Book")}
            </Button>
          </div>
        </div>
      </section>

      <main className="max-w-[1400px] mx-auto px-6 lg:px-12 py-12">

        {/* Subscription Access Alert */}
        {!accessGranted && hasCheckedAccess && (subscriptionTier === 'FREE' || subscriptionTier === 'ESSENTIAL') && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-start">
              <Crown className="w-5 h-5 text-red-500 mt-0.5 mr-3" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-400">Abonnement requis</h3>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  Les simulations d'immigration sont réservées aux abonnés Pro.
                  <Button
                    size="sm"
                    className="ml-2 bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800"
                    onClick={() => router.push('/abonnement')}
                  >
                    Passer à Pro
                  </Button>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Free Attempts Info */}
        {accessGranted && subscriptionTier === 'FREE_WITH_ATTEMPTS' && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-start">
              <Info className="w-5 h-5 text-blue-500 mt-0.5 mr-3" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-blue-800 dark:text-blue-400">Accès avec simulations gratuites</h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  Vous utilisez actuellement vos simulations gratuites. Passez à Pro pour un accès illimité.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Status Alerts */}
        {monthlyCount >= 2 && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-start">
              <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 mr-3" />
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-400">Limite mensuelle atteinte</h3>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  Vous avez utilisé toutes vos 2 simulations ce mois-ci. Passez à la version PRO pour un accès illimité.
                </p>
                <Button
                  size="sm"
                  className="mt-2 bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800"
                >
                  Passer à PRO
                </Button>
              </div>
            </div>
          </div>
        )}

        {monthlyCount === 1 && (
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
            <div className="flex items-start">
              <Info className="w-5 h-5 text-amber-500 mt-0.5 mr-3" />
              <div>
                <h3 className="text-sm font-medium text-amber-800 dark:text-amber-400">1 simulation restante</h3>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">Planifiez votre prochaine session avec sagesse.</p>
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
              {t_("Un aperçu de votre activité et de vos performances", "An overview of your activity and performance")}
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
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">{simulations.filter(s => s.status === 'COMPLETED').length}</div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Simulations terminées", "Completed simulations")}
              </div>
            </Card>
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">
                {new Set(simulations.filter(s => s.status === 'COMPLETED').map(s => s.country)).size}
              </div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Pays explorés", "Countries explored")}
              </div>
            </Card>
            <Card className="border-2 border-gray-200 dark:border-gray-700 p-8 bg-white dark:bg-gray-900 hover:shadow-lg transition-shadow">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-3">
                {simulations.filter(s => s.status === 'COMPLETED' && (s.finalScore || s.score)).length > 0
                  ? `${Math.round(simulations.filter(s => s.status === 'COMPLETED' && (s.finalScore || s.score)).reduce((acc, s) => acc + (s.finalScore || s.score || 0), 0) / simulations.filter(s => s.status === 'COMPLETED' && (s.finalScore || s.score)).length)}%`
                  : '—'}
              </div>
              <div className="text-base font-semibold text-gray-600 dark:text-gray-400">
                {t_("Score moyen", "Average score")}
              </div>
            </Card>
          </div>
        </section>

        {/* Analyse de Performance Section */}
        {(() => {
          const completedWithScores = simulations.filter(s => s.status === 'COMPLETED' && (s.finalScore || s.score));
          const latestSimulation = completedWithScores.sort((a, b) => {
            const dateA = new Date(a.completedAt || a.createdAt || '').getTime();
            const dateB = new Date(b.completedAt || b.createdAt || '').getTime();
            return dateB - dateA;
          })[0];

          const overallScore = latestSimulation ? (latestSimulation.finalScore || latestSimulation.score || 0) : null;
          const latestDate = latestSimulation ? new Date(latestSimulation.completedAt || latestSimulation.createdAt) : null;

          // Parse finalReport if available
          let parsedReport: any = null;
          if (latestSimulation?.finalReport) {
            try {
              parsedReport = typeof latestSimulation.finalReport === 'string'
                ? JSON.parse(latestSimulation.finalReport)
                : latestSimulation.finalReport;
            } catch (e) {
              console.warn('Failed to parse finalReport:', e);
            }
          }

          // Get feedback from aiFeedbacks or parsedReport
          const latestFeedback = latestSimulation?.aiFeedbacks?.[0] || parsedReport?.feedback || null;
          const globalStrengths = latestFeedback?.strengths || parsedReport?.strengths || [];
          const globalWeaknesses = latestFeedback?.weaknesses || parsedReport?.weaknesses || [];

          // Category definitions
          // Category definitions
          type CategoryKey = 'relevance' | 'completeness' | 'clarity' | 'credibility' | 'fluency' | 'grammar' | 'vocabulary' | 'pronunciation' | 'coherence' | 'tenses';
          const categories: Array<{ key: CategoryKey; label: string; scoreKey: keyof ImmigrationSimulation }> = [
            { key: 'relevance', label: t_('Pertinence', 'Relevance'), scoreKey: 'relevanceScore' },
            { key: 'completeness', label: t_('Complétude', 'Completeness'), scoreKey: 'completenessScore' },
            { key: 'clarity', label: t_('Clarté', 'Clarity'), scoreKey: 'clarityScore' },
            { key: 'credibility', label: t_('Crédibilité', 'Credibility'), scoreKey: 'credibilityScore' },
            { key: 'fluency', label: t_('Fluidité', 'Fluency'), scoreKey: 'fluencyScore' },
            { key: 'grammar', label: t_('Grammaire', 'Grammar'), scoreKey: 'grammarScore' },
            { key: 'vocabulary', label: t_('Vocabulaire', 'Vocabulary'), scoreKey: 'vocabularyScore' },
            { key: 'pronunciation', label: t_('Prononciation', 'Pronunciation'), scoreKey: 'pronunciationScore' },
            { key: 'coherence', label: t_('Cohérence', 'Coherence'), scoreKey: 'coherenceScore' },
            { key: 'tenses', label: t_('Temps Verbaux', 'Verb Tenses'), scoreKey: 'tensesScore' }
          ];

          const activeCategoryData = categories.find(c => c.key === activeCategory);
          const activeCategoryScore = activeCategoryData && latestSimulation
            ? (latestSimulation[activeCategoryData.scoreKey] as number | undefined)
            : null;

          // Get category-specific feedback from parsedReport
          const categoryStrengths = parsedReport?.strengthsByCategory?.[activeCategory] || [];
          const categoryWeaknesses = parsedReport?.weaknessesByCategory?.[activeCategory] || [];
          const categoryRecommendations = parsedReport?.recommendationsByCategory?.[activeCategory] || [];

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

          return (
            <section className="mb-12">
              <h2 className="text-3xl font-bold text-foreground mb-6">
                {t_("Analyse de Performance", "Performance Analysis")}
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr,0.85fr]">
                <Card className="border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 p-6">
                  <div className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {latestSimulation
                            ? `${t_("Dernière simulation", "Latest session")}${latestDate ? ` • ${latestDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US')}` : ''}`
                            : t_("Aucune simulation complétée", "No completed simulation")
                          }
                        </p>
                        <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">
                          {t_("Score global", "Global score")}
                        </h3>
                      </div>
                      <div className="text-right">
                        <p className="text-4xl font-bold text-gray-900 dark:text-white">
                          {overallScore !== null ? overallScore.toFixed(1) : '—'}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">/ 100</p>
                      </div>
                    </div>
                    <SegmentedIndicator value={overallScore} />
                    {latestFeedback?.overallFeedback && (
                      <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        {latestFeedback.overallFeedback}
                      </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                          {t_("Points forts", "Strengths")}
                        </p>
                        <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                          {globalStrengths.length === 0 ? (
                            <li>—</li>
                          ) : (
                            globalStrengths.slice(0, 3).map((item: string, index: number) => (
                              <li key={index} className="leading-relaxed">{item}</li>
                            ))
                          )}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                          {t_("Axes à renforcer", "Areas to improve")}
                        </p>
                        <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                          {globalWeaknesses.length === 0 ? (
                            <li>—</li>
                          ) : (
                            globalWeaknesses.slice(0, 3).map((item: string, index: number) => (
                              <li key={index} className="leading-relaxed">{item}</li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                </Card>
                <Card className="border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900 p-6">
                  <div className="flex flex-wrap gap-2 mb-6">
                    {categories.map((category) => (
                      <button
                        key={category.key}
                        onClick={() => setActiveCategory(category.key)}
                        className={`rounded-full px-4 py-2 text-sm font-medium transition ${activeCategory === category.key
                          ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200'
                          }`}
                      >
                        {category.label}
                      </button>
                    ))}
                  </div>
                  {activeCategoryData && (
                    <div className="flex flex-col gap-5">
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("Score", "Score")}
                          </p>
                          <p className="text-3xl font-semibold text-gray-900 dark:text-white">
                            {activeCategoryScore !== null && activeCategoryScore !== undefined
                              ? activeCategoryScore.toFixed(1)
                              : '—'}
                            <span className="text-lg text-gray-500 dark:text-gray-400"> / 100</span>
                          </p>
                        </div>
                        <span className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          {activeCategoryData.label}
                        </span>
                      </div>
                      <SegmentedIndicator value={activeCategoryScore} />
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("À conserver", "Keep doing")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {categoryStrengths.length === 0 ? (
                              <li>—</li>
                            ) : (
                              categoryStrengths.slice(0, 3).map((item: string, index: number) => (
                                <li key={index}>{item}</li>
                              ))
                            )}
                          </ul>
                        </div>
                        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("À améliorer", "Improve")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {categoryWeaknesses.length === 0 ? (
                              <li>—</li>
                            ) : (
                              categoryWeaknesses.slice(0, 3).map((item: string, index: number) => (
                                <li key={index}>{item}</li>
                              ))
                            )}
                          </ul>
                        </div>
                      </div>
                      {categoryRecommendations.length > 0 && (
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/40">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {t_("Plan d'amélioration", "Action plan")}
                          </p>
                          <ul className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-200">
                            {categoryRecommendations.slice(0, 3).map((item: string, index: number) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-800">
                    <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">
                      {t_("Détails de la simulation", "Simulation details")}
                    </p>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{t_("Pays", "Country")}</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {latestSimulation?.country ? latestSimulation.country.charAt(0).toUpperCase() + latestSimulation.country.slice(1).toLowerCase() : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{t_("Type", "Type")}</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {latestSimulation?.immigrationType || latestSimulation?.category || '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{t_("Durée", "Duration")}</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {latestSimulation ? `${Math.round((latestSimulation.duration || 300) / 60)} ${t_("minutes", "minutes")}` : '—'}
                        </p>
                      </div>
                    </div>
                    {latestSimulation && (
                      <Button
                        variant="outline"
                        className="w-full mt-4"
                        onClick={() => router.push(`/immigration-simulations/results?id=${latestSimulation.id}`)}
                      >
                        {t_("Voir les résultats détaillés", "View detailed results")}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              </div>
            </section>
          );
        })()}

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
                  'Inspirés des protocoles officiels d\'immigration et des retours étudiants, ces conseils vous aident à transformer chaque session en progression tangible.',
                  'Inspired by official immigration protocols and learner feedback, these tips help you turn every session into tangible progress.'
                )}
              </p>
            </div>

            {/* Carousel Container */}
            <div className="relative">
              {/* Desktop Carousel - Shows one card at a time */}
              <div className="hidden md:block relative">
                <div className="relative overflow-hidden rounded-3xl">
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
                <div className="relative overflow-hidden rounded-3xl">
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
              <Link href="/immigration-simulations/results">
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
                      {t_("Pays", "Country")}
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t_("Type", "Type")}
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
                          <Plane className="w-12 h-12 text-muted-foreground/30 mb-4" />
                          <p className="text-muted-foreground font-medium mb-4">
                            {t_("Aucune simulation pour le moment", "No simulations yet")}
                          </p>
                          <Button
                            className="bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold"
                            onClick={handleStartImmigrationSimulation}
                          >
                            <Plus className="w-4 h-4 mr-2" />
                            {t_("Démarrer une simulation", "Start a simulation")}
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
                        const countryName = simulation.country ?
                          (simulation.country.charAt(0).toUpperCase() + simulation.country.slice(1).toLowerCase()) :
                          '—';
                        const immigrationType = simulation.immigrationType || simulation.category || '—';
                        const score = simulation.finalScore || simulation.score;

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
                              <p className="text-sm text-foreground">{countryName}</p>
                            </td>
                            <td className="px-6 py-4">
                              <p className="text-sm text-foreground">{immigrationType}</p>
                            </td>
                            <td className="px-6 py-4">
                              {score !== null && score !== undefined ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-[#2ECC71]">{score}%</span>
                                  <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[#2ECC71]"
                                      style={{ width: `${score}%` }}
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
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                                onClick={() => {
                                  if (displayStatus === 'COMPLETED' && score) {
                                    router.push(`/immigration-simulations/results?id=${simulation.id}`);
                                  } else if (displayStatus === 'SCHEDULED') {
                                    router.push(`/immigration-simulations/${simulation.id}`);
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
      </main>
    </div>
  );
}

export default function ImmigrationPage() {
  return (
    <SharedDataProvider>
      <ImmigrationPageContent />
    </SharedDataProvider>
  );
}

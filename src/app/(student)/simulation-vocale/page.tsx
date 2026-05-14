'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Button } from '@/components/ui/button';
import {
  Clock, CheckCircle2, BarChart3, Trophy, CalendarIcon, ArrowRight,
  AlertTriangle, Info, Crown, Plus, Mic, ChevronLeft,
  ChevronRight, TrendingUp, Volume2, Play, Headphones,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useApi } from '@/hooks/useApi';
import Link from 'next/link';
import { SimulationHeader } from '@/components/SimulationHeader';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';

/* ─── Types ─────────────────────────────────────────────────────────── */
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
  duration?: number;
  createdAt: string;
  questionsData?: any;
  resultsData?: any;
  tensesScore?: number;
}

type ExamMode = 'TCF' | 'TEF' | 'DELF';
type DELFLevel = 'B1' | 'B2' | 'C1';

/* ─── Exam Mode Config ──────────────────────────────────────────────── */
const EXAM_MODES = [
  {
    id: 'TCF' as ExamMode,
    label: 'TCF',
    subtitle: 'Campus France',
    desc: ['Entretien guidé', 'Interaction', 'Point de vue'],
    color: '#2ECC71',
    image: 'https://images.unsplash.com/photo-1562774053-701939374585?w=800&q=80',
    durationMin: 10,
    targetLevel: 'A1 → C2',
  },
  {
    id: 'TEF' as ExamMode,
    label: 'TEF',
    subtitle: 'Canada / RP / CSQ',
    desc: ['Entretien personnel', 'Jeu de rôle Canada', 'Situation pratique'],
    color: '#F78B1D',
    image: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800&q=80',
    durationMin: 10,
    targetLevel: 'B1 → C1',
  },
  {
    id: 'DELF' as ExamMode,
    label: 'DELF',
    subtitle: 'Académique B1 / B2 / C1',
    desc: ['Monologue exposé', 'Questions jury', 'Argumentation'],
    color: '#D71920',
    image: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&q=80',
    durationMin: 10,
    targetLevel: 'B1 → C1',
  },
];

/* ─── Agent Config ──────────────────────────────────────────────────── */
const AGENTS = [
  { id: 'france_male_1', name: 'Henri', region: 'France', flag: '🇫🇷', style: 'Professionnel', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces' },
  { id: 'france_male_2', name: 'Alain', region: 'France', flag: '🇫🇷', style: 'Posé', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=faces' },
  { id: 'france_female_1', name: 'Denise', region: 'France', flag: '🇫🇷', style: 'Chaleureuse', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces' },
  { id: 'quebec_male_1', name: 'Antoine', region: 'Québec', flag: '🇨🇦', style: 'Authentique', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=faces' },
  { id: 'quebec_male_2', name: 'Jean', region: 'Québec', flag: '🇨🇦', style: 'Dynamique', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces' },
  { id: 'quebec_female_1', name: 'Sylvie', region: 'Québec', flag: '��', style: 'Accessible', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=faces' },
  { id: 'belgium_male_1', name: 'Gerard', region: 'Belgique', flag: '��', style: 'Rigoureux', avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=150&h=150&fit=crop&crop=faces' },
  { id: 'belgium_female_1', name: 'Charline', region: 'Belgique', flag: '��', style: 'Précise', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=faces' },
];

/* ─── Score helpers ─────────────────────────────────────────────────── */
const CEFR_BANDS = [
  { level: 'A1', min: 0, color: '#94a3b8' },
  { level: 'A2', min: 38, color: '#64748b' },
  { level: 'B1', min: 53, color: '#3b82f6' },
  { level: 'B2', min: 68, color: '#8b5cf6' },
  { level: 'C1', min: 82, color: '#f59e0b' },
  { level: 'C2', min: 93, color: '#2ECC71' },
];

function getLevel(pct: number) {
  for (let i = CEFR_BANDS.length - 1; i >= 0; i--) {
    if (pct >= CEFR_BANDS[i].min) return CEFR_BANDS[i];
  }
  return CEFR_BANDS[0];
}

const METRICS = [
  { key: 'fluencyScore', label: 'Fluidité', labelEn: 'Fluency' },
  { key: 'grammarScore', label: 'Grammaire', labelEn: 'Grammar' },
  { key: 'vocabularyScore', label: 'Vocabulaire', labelEn: 'Vocabulary' },
  { key: 'pronunciationScore', label: 'Prononciation', labelEn: 'Pronunciation' },
  { key: 'coherenceScore', label: 'Cohérence', labelEn: 'Coherence' },
  { key: 'tensesScore', label: 'Temps verbaux', labelEn: 'Verb tenses' },
];

/* ─── Stat Card ─────────────────────────────────────────────────────── */
function ZuydStatCard({ value, label, accent = false }: { value: string | number; label: string; accent?: boolean }) {
  return (
    <div className={`border-2 p-8 bg-white dark:bg-black hover:shadow-md transition-shadow ${accent ? 'border-[#2ECC71]' : 'border-black/10 dark:border-white/10'
      }`}>
      <p className="text-4xl font-black text-black dark:text-white tracking-tight">{value}</p>
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2 uppercase tracking-wider">{label}</p>
    </div>
  );
}

/* ─── Score bar ─────────────────────────────────────────────────────── */
function ScoreBar({ value, max = 100 }: { value?: number | null; max?: number }) {
  const pct = Math.max(0, Math.min(100, ((value ?? 0) / max) * 100));
  const band = getLevel(pct);
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-800 overflow-hidden">
        <div className="h-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: band.color }} />
      </div>
      <span className="text-xs font-bold w-10 text-right" style={{ color: band.color }}>{band.level}</span>
      <span className="text-xs text-gray-500 w-8 text-right">{value?.toFixed(0) ?? '—'}</span>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────── */
function SimulationPageContent() {
  const { userProfile } = useSharedData();
  const { lang } = useLanguage();
  const router = useRouter();

  const t_ = (fr: string, en: string) => lang === 'fr' ? fr : en;

  // SWR Hooks
  const { data: quotasData, isLoading: quotasLoading } = useApi(userProfile ? '/subscriptions/usage' : null);
  const { data: simsData, isLoading: simsLoading } = useApi('/voice-simulation/history');
  const { data: statsData } = useApi('/users/stats/count');

  // Logic
  const hasAccessChecked = !quotasLoading && userProfile !== undefined;

  const usage = (quotasData as any)?.data?.usage;
  const voiceUsage = usage?.voice;
  const monthlyLimit = voiceUsage?.limit;
  const monthlyUsed = voiceUsage?.used;

  const simulations = useMemo<VoiceSimulation[]>(() => {
    const list = (simsData as any)?.data;
    return Array.isArray(list) ? list : [];
  }, [simsData]);
  const monthlyCount = monthlyUsed || 0;
  const studentCount = (statsData as any)?.totalUsers || 2000;

  const [isStarting, setIsStarting] = useState(false);

  // Exam selection
  const [selectedExam, setSelectedExam] = useState<ExamMode>('TCF');
  const [selectedDelfLevel, setSelectedDelfLevel] = useState<DELFLevel>('B2');
  const [selectedAgent, setSelectedAgent] = useState(AGENTS[0].id);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('voicePreference');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.voiceId && AGENTS.find(a => a.id === parsed.voiceId)) {
          setSelectedAgent(parsed.voiceId);
        }
      }
    } catch { }
  }, []);

  // Tips carousel
  const [tipIndex, setTipIndex] = useState(0);
  const tips = [
    {
      src: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200&q=80',
      tag: t_('Voix & Impact', 'Voice & Impact'),
      heading: t_('Parlez clairement et structurez vos idées', 'Speak clearly, structure your ideas'),
      body: t_('Phrases courtes, pauses naturelles, IDC (Introduction-Développement-Conclusion) : trois piliers d\'un oral convaincant.', 'Short sentences, natural pauses, and a clear structure: the three pillars of a convincing oral.'),
    },
    {
      src: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=1200&q=80',
      tag: t_('Préparation active', 'Active prep'),
      heading: t_('Pratiquez chaque semaine avec un objectif précis', 'Practice weekly with a clear goal'),
      body: t_('Dédier 15 min à un seul critère (fluidité, vocabulaire) accélère votre progression davantage qu\'une heure généraliste.', 'Dedicating 15 min to one criterion (fluency, vocabulary) accelerates progress more than a general hour.'),
    },
    {
      src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&q=80',
      tag: t_('Analyse & Feedback', 'Analysis & Feedback'),
      heading: t_('Analysez vos résultats comme un coach', 'Analyze your results like a coach'),
      body: t_('Après chaque session : identifiez 1 force, 1 axe d\'amélioration, planifiez 1 action concrète pour la prochaine.', 'After each session: 1 strength, 1 area to improve, 1 concrete action for the next one.'),
    },
  ];

  // Hero image pool - students in discussion / oral prep
  const heroImages = [
    'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1920&q=80',
    'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1920&q=80',
  ];
  const [heroIdx] = useState(() => Math.floor(Date.now() / 86400000) % heroImages.length);

  useEffect(() => {
    const id = setInterval(() => setTipIndex(p => (p + 1) % tips.length), 15000);
    return () => clearInterval(id);
  }, [tips.length]);

  async function handleStart() {
    try {
      setIsStarting(true);
      const selectedExamMode = selectedExam;
      const delfLevel = selectedDelfLevel;
      const agentVoice = selectedAgent;

      const r = await apiClient.post('/voice-simulation/book', {
        bookingType: 'AUTO',
        preferredDates: [new Date().toISOString()],
        voicePreference: agentVoice,
        examMode: selectedExamMode,
        delfLevel: selectedExamMode === 'DELF' ? delfLevel : undefined,
      });
      if (!r.success || !r.data) throw new Error((r.error as any)?.message || t_('Échec', 'Failed'));
      const id = (r.data as any)?.simulation?.id || (r.data as any)?.id;
      if (!id) throw new Error(t_('ID non trouvé', 'ID not found'));
      router.push(`/simulation-vocale/${id}`);
    } catch (e: any) {
      toast.error(e.message || t_('Erreur', 'Error'));
      setIsStarting(false);
    }
  }

  // Derived stats
  const completed = simulations.filter(s => s.status === 'COMPLETED');
  const scheduled = simulations.filter(s => s.status === 'SCHEDULED');
  const avgScore = completed.length
    ? Math.round(completed.reduce((a, s) => a + (s.overallScore || 0), 0) / completed.length)
    : null;
  const latest = [...completed]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  const latestResults = (() => {
    if (!latest?.resultsData) return null;
    try { return typeof latest.resultsData === 'string' ? JSON.parse(latest.resultsData) : latest.resultsData; }
    catch { return null; }
  })();
  const latestAnalysis = latestResults?.detailedAnalysis || latestResults;
  const latestLevel = avgScore !== null ? getLevel(avgScore) : null;

  // With SWR we check if we are still verifying access or strictly loading sims
  const loading = !hasAccessChecked || simsLoading;

  if (loading && (!simsData || simsData.length === 0)) return <VoiceSimulationLoader message={t_('Chargement…', 'Loading…')} />;

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <SimulationHeader currentPage="dashboard" type="voice" />

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden" style={{ minHeight: '60vh' }}>
        <Image
          key={heroImages[heroIdx]}
          src={heroImages[heroIdx]}
          alt="Voice simulation hero"
          fill
          className="object-cover"
          priority
          style={{ filter: 'brightness(0.55)' }}
        />
        {/* Zuyd brand bar — vertical accent strip */}
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2ECC71]" />

        <div className="absolute inset-0 flex flex-col justify-end">
          <div className="max-w-[1400px] mx-auto px-6 lg:px-12 pb-16 w-full">

            {/* Pill */}
            <div className="inline-flex items-center gap-2 bg-[#2ECC71] px-4 py-1.5 mb-6">
              <Mic className="w-3.5 h-3.5 text-black" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-black">
                {t_('Préparation orale TCF / TEF / DELF', 'TCF / TEF / DELF Oral Prep')}
              </span>
            </div>

            <h1 className="text-5xl md:text-7xl font-black text-white uppercase tracking-tighter leading-none mb-4">
              {t_('Simulations', 'Simulations')}<br />
              <span className="text-[#2ECC71]">{t_('Vocales', 'Vocales')}</span>
            </h1>

            <p className="text-base md:text-lg text-white/80 max-w-xl mb-8 leading-relaxed">
              {t_(
                'Entraînez-vous aux entretiens officiels TCF, TEF et DELF avec des agents IA experts, adaptés au niveau et au format de chaque examen.',
                'Train for official TCF, TEF and DELF oral tests with expert AI agents, adapted to each exam\'s level and format.'
              )}
            </p>

            {/* CTA row */}
            <div className="flex flex-wrap gap-3 items-center">
              <Button
                onClick={handleStart}
                disabled={isStarting}
                size="lg"
                className="bg-[#2ECC71] text-black font-bold hover:bg-[#27AE60] px-8 h-12 text-sm uppercase tracking-wider"
                style={{ borderRadius: 0 }}
              >
                {isStarting ? <div className="w-4 h-4 mr-2 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <ArrowRight className="w-4 h-4 mr-2" />}
                {t_(`Démarrer ${selectedExam}`, `Start ${selectedExam}`)}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => router.push('/simulation-vocale/booking')}
                className="border-white/40 text-white hover:bg-white/10 h-12 px-6 text-sm uppercase tracking-wider bg-transparent"
                style={{ borderRadius: 0 }}
              >
                <CalendarIcon className="w-4 h-4 mr-2" />
                {t_('Planifier', 'Schedule')}
              </Button>

              {latestLevel && (
                <div className="ml-auto hidden md:flex items-center gap-3 bg-black/40 backdrop-blur-sm px-5 py-3 border border-white/20">
                  <Trophy className="w-5 h-5 text-[#2ECC71]" />
                  <div>
                    <p className="text-xs text-white/60 uppercase tracking-wide">{t_('Niveau actuel', 'Current level')}</p>
                    <p className="text-xl font-black text-white">{latestLevel.level}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      
      {/* ── BODY ─────────────────────────────────────────────────────────── */}
      <main className="max-w-[1400px] mx-auto px-6 lg:px-12 py-16 space-y-20">

        {typeof monthlyLimit === 'number' && monthlyLimit > 0 && monthlyCount >= monthlyLimit && (
          <div className="flex items-start gap-4 border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-900/10 p-5">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              {t_(
                `Limite mensuelle atteinte (${monthlyCount}/${monthlyLimit}). Revenez le mois prochain ou passez à PRO.`,
                `Monthly limit reached (${monthlyCount}/${monthlyLimit}). Come back next month or upgrade to PRO.`
              )}
            </p>
          </div>
        )}

        {/* ── SECTION 1: Statistics ──────────────────────────────────── */}
        <section>
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-2">{t_('Vos données', 'Your data')}</p>
              <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight">{t_('Statistiques', 'Statistics')}</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
            <ZuydStatCard
              value={`${monthlyCount}/${typeof monthlyLimit === 'number' && monthlyLimit > 0 ? monthlyLimit : '—'}`}
              label={t_('Utilisation ce mois', 'Usage this month')}
              accent
            />
            <ZuydStatCard value={completed.length} label={t_('Simulations terminées', 'Completed')} />
            <ZuydStatCard value={scheduled.length} label={t_('Planifiées', 'Scheduled')} />
            <ZuydStatCard value={avgScore !== null ? `${avgScore}%` : '—'} label={t_('Score moyen', 'Avg. score')} />
          </div>
        </section>

        {/* ── SECTION 2: Exam Type Selector ─────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-2">{t_('Étape 1', 'Step 1')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Choisissez votre examen', 'Choose your exam')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-black/10 dark:bg-white/10">
            {EXAM_MODES.map((exam) => {
              const isSelected = selectedExam === exam.id;
              return (
                <button
                  key={exam.id}
                  onClick={() => setSelectedExam(exam.id)}
                  className={`relative group overflow-hidden text-left transition-all ${isSelected ? 'ring-2 ring-inset ring-[#2ECC71]' : ''
                    }`}
                >
                  {/* Background image */}
                  <div className="relative h-48 overflow-hidden">
                    <Image src={exam.image} alt={exam.label} fill className="object-cover transition-transform duration-500 group-hover:scale-105" style={{ filter: 'brightness(0.5)' }} />
                    {/* Active strip */}
                    {isSelected && <div className="absolute top-0 left-0 right-0 h-1 bg-[#2ECC71]" />}
                    <div className="absolute inset-0 flex flex-col justify-end p-5">
                      <p className="text-2xl font-black text-white uppercase">{exam.label}</p>
                      <p className="text-sm text-white/70">{exam.subtitle}</p>
                    </div>
                  </div>
                  {/* Body */}
                  <div className={`p-5 bg-white dark:bg-gray-900 border-x border-b border-black/10 dark:border-white/10 ${isSelected ? 'bg-[#2ECC71]/5' : ''}`}>
                    <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">{t_('Phases', 'Phases')}</p>
                    <ul className="space-y-1.5">
                      {exam.desc.map((d, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                          <span className="w-5 h-5 flex-shrink-0 flex items-center justify-center text-[10px] font-black bg-black/8 dark:bg-white/8 text-gray-600 dark:text-gray-400">{i + 1}</span>
                          {d}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-xs text-gray-400">{exam.durationMin} min · {exam.targetLevel}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 ${isSelected ? 'bg-[#2ECC71] text-black' : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
                        {isSelected ? t_('Sélectionné ✓', 'Selected ✓') : t_('Sélectionner', 'Select')}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* DELF level picker */}
          {selectedExam === 'DELF' && (
            <div className="mt-4 p-5 border border-[#D71920]/30 bg-[#D71920]/5 flex items-center gap-6">
              <p className="text-sm font-bold text-[#D71920] uppercase tracking-wide">{t_('Niveau DELF', 'DELF Level')}</p>
              {(['B1', 'B2', 'C1'] as DELFLevel[]).map(lv => (
                <button
                  key={lv}
                  onClick={() => setSelectedDelfLevel(lv)}
                  className={`px-5 py-2 text-sm font-bold uppercase transition-all ${selectedDelfLevel === lv ? 'bg-[#D71920] text-white' : 'border border-[#D71920] text-[#D71920] hover:bg-[#D71920]/10'
                    }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* ── SECTION 3: Agent Selection ─────────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-2">{t_('Étape 2', 'Step 2')}</p>
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight">
              {t_('Choisissez votre agent', 'Choose your agent')}
            </h2>
            <Link href="/simulation-vocale/voice" className="text-xs font-bold text-[#2ECC71] hover:underline uppercase tracking-wide flex items-center gap-1 flex-shrink-0">
              <Headphones className="w-3 h-3" /> {t_('Voir tous + aperçu', 'View all + preview')}
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {AGENTS.map(agent => {
              const isSelected = selectedAgent === agent.id;
              return (
                <button
                  key={agent.id}
                  onClick={() => {
                    setSelectedAgent(agent.id);
                    try { localStorage.setItem('voicePreference', JSON.stringify({ voiceId: agent.id })); } catch { }
                  }}
                  className={`relative flex flex-col items-center gap-3 p-4 border-2 text-center transition-all ${
                    isSelected
                      ? 'border-[#2ECC71] bg-[#2ECC71]/5'
                      : 'border-black/10 dark:border-white/10 hover:border-black/30 dark:hover:border-white/30 bg-white dark:bg-gray-900'
                  }`}
                >
                  <div className="relative">
                    <div className="w-14 h-14 rounded-full bg-cover bg-center border-2 border-white shadow-md"
                      style={{ backgroundImage: `url(${agent.avatar})`, backgroundColor: '#2ECC71' }} />
                    <span className="absolute -bottom-0.5 -right-0.5 text-base">{agent.flag}</span>
                  </div>
                  <div>
                    <p className={`font-black text-sm uppercase ${ isSelected ? 'text-[#2ECC71]' : 'text-black dark:text-white'}`}>{agent.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{agent.region}</p>
                    <p className="text-xs text-gray-400 italic">{agent.style}</p>
                  </div>
                  {isSelected && (
                    <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-[#2ECC71]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Start CTA */}
          <div className="mt-6 p-6 bg-black dark:bg-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <p className="text-white dark:text-black font-black text-lg uppercase">
                {selectedExam}{selectedExam === 'DELF' ? ` ${selectedDelfLevel}` : ''} · {AGENTS.find(a => a.id === selectedAgent)?.flag} {AGENTS.find(a => a.id === selectedAgent)?.name}
              </p>
              <p className="text-white/60 dark:text-black/60 text-sm mt-0.5">10 minutes · Entretien oral · IA adaptative</p>
            </div>
            <Button
              onClick={handleStart}
              disabled={isStarting}
              size="lg"
              className="bg-[#2ECC71] text-black font-black hover:bg-[#27AE60] h-12 px-8 text-sm uppercase tracking-wider flex-shrink-0"
              style={{ borderRadius: 0 }}
            >
              {isStarting ? <div className="w-4 h-4 mr-2 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <ArrowRight className="w-4 h-4 mr-2" />}
              {t_('Démarrer la simulation', 'Start simulation')}
            </Button>
          </div>
        </section>

        {/* ── SECTION 4: Performance Analysis ─────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-2">{t_('Progression', 'Progress')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Analyse de performance', 'Performance analysis')}
          </h2>

          {latest ? (
            <div className="grid grid-cols-1 lg:grid-cols-[2fr,1fr] gap-px bg-black/10 dark:bg-white/10">
              {/* Score detail card */}
              <div className="bg-white dark:bg-gray-900 p-8 space-y-6">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-gray-400">
                      {t_('Dernière simulation', 'Latest session')} · {new Date(latest.createdAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                    </p>
                    <h3 className="text-2xl font-black text-black dark:text-white mt-1">{t_('Score global', 'Global score')}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-5xl font-black text-black dark:text-white">{(latest.overallScore ?? 0).toFixed(0)}</p>
                    <p className="text-sm text-gray-400">/100</p>
                  </div>
                </div>

                {/* Wide score bar */}
                <div className="h-2 bg-gray-100 dark:bg-gray-800 overflow-hidden">
                  {(() => {
                    const b = getLevel(latest.overallScore ?? 0);
                    return <div className="h-full transition-all duration-700" style={{ width: `${latest.overallScore ?? 0}%`, backgroundColor: b.color }} />;
                  })()}
                </div>

                {/* Metric bars */}
                <div className="space-y-3">
                  {METRICS.map(m => (
                    <div key={m.key} className="grid grid-cols-[120px,1fr] items-center gap-4">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{lang === 'fr' ? m.label : m.labelEn}</span>
                      <ScoreBar value={(latest as any)[m.key]} />
                    </div>
                  ))}
                </div>

                {/* Feedback */}
                {latestAnalysis?.comprehensiveFeedback && (
                  <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed border-l-2 border-[#2ECC71] pl-4">
                    {latestAnalysis.comprehensiveFeedback}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {/* Strengths */}
                  <div className="border-l-2 border-[#2ECC71] pl-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2ECC71] mb-2">{t_('Points forts', 'Strengths')}</p>
                    <ul className="space-y-1">
                      {(latestAnalysis?.strengths || []).slice(0, 3).map((s: string, i: number) => (
                        <li key={i} className="text-sm text-gray-700 dark:text-gray-300">— {s}</li>
                      ))}
                      {!(latestAnalysis?.strengths?.length) && <li className="text-sm text-gray-400">—</li>}
                    </ul>
                  </div>
                  {/* Weaknesses */}
                  <div className="border-l-2 border-[#D71920] pl-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#D71920] mb-2">{t_('À renforcer', 'To improve')}</p>
                    <ul className="space-y-1">
                      {(latestAnalysis?.weaknesses || []).slice(0, 3).map((w: string, i: number) => (
                        <li key={i} className="text-sm text-gray-700 dark:text-gray-300">— {w}</li>
                      ))}
                      {!(latestAnalysis?.weaknesses?.length) && <li className="text-sm text-gray-400">—</li>}
                    </ul>
                  </div>
                </div>
              </div>

              {/* History list */}
              <div className="bg-white dark:bg-gray-900 p-8">
                <h3 className="text-sm font-black uppercase tracking-wider text-black dark:text-white mb-6">{t_('Historique récent', 'Recent history')}</h3>
                <div className="space-y-px">
                  {simulations.filter(s => s.status === 'COMPLETED').slice(0, 7).map(sim => {
                    const band = getLevel(sim.overallScore ?? 0);
                    const d = new Date(sim.createdAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short' });
                    return (
                      <Link
                        key={sim.id}
                        href={`/simulation-vocale/${sim.id}`}
                        className="flex items-center justify-between gap-3 py-3 px-4 bg-gray-50 dark:bg-gray-800/50 hover:bg-[#2ECC71]/5 dark:hover:bg-[#2ECC71]/5 border-l-2 border-transparent hover:border-[#2ECC71] transition-all group"
                      >
                        <div>
                          <p className="text-xs font-bold text-black dark:text-white group-hover:text-[#2ECC71] transition-colors">
                            {d}
                          </p>
                          <p className="text-xs text-gray-400">{sim.questionsData?.examMode || 'TCF'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black" style={{ color: band.color }}>{sim.overallScore?.toFixed(0) ?? '—'}</span>
                          <span className="text-xs px-1.5 py-0.5 font-bold" style={{ backgroundColor: band.color + '18', color: band.color }}>{band.level}</span>
                          <ArrowRight className="w-3 h-3 text-gray-300 group-hover:text-[#2ECC71] transition-colors" />
                        </div>
                      </Link>
                    );
                  })}
                  {completed.length === 0 && (
                    <p className="text-sm text-gray-400 py-8 text-center">{t_('Aucune simulation terminée', 'No completed simulations')}</p>
                  )}
                </div>
                {completed.length > 0 && (
                  <Link href="/simulation-vocale/results" className="mt-4 flex items-center gap-1.5 text-xs font-bold text-[#2ECC71] hover:underline">
                    {t_('Voir tous les résultats', 'View all results')} <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="border-2 border-dashed border-black/10 dark:border-white/10 p-16 text-center">
              <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-400 font-medium">{t_('Aucune donnée encore. Démarrez votre première simulation !', 'No data yet. Start your first simulation!')}</p>
              <Button onClick={handleStart} className="mt-6 bg-[#2ECC71] text-black font-bold" style={{ borderRadius: 0 }}>
                {t_('Commencer maintenant', 'Start now')} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          )}
        </section>

        {/* ── SECTION 5: Tips Carousel ─────────────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-2">{t_('Conseils', 'Tips')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Préparez mieux', 'Prepare better')}
          </h2>
          <div className="relative overflow-hidden h-[420px]">
            <AnimatePresence mode="wait">
              {tips.map((tip, i) =>
                i === tipIndex ? (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -40 }}
                    transition={{ duration: 0.4 }}
                    className="absolute inset-0"
                  >
                    <Image src={tip.src} alt={tip.heading} fill className="object-cover" style={{ filter: 'brightness(0.45)' }} />
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#2ECC71]" />
                    <div className="absolute inset-0 flex flex-col justify-end p-10 md:p-14">
                      <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#2ECC71] mb-3">{tip.tag}</span>
                      <h3 className="text-3xl md:text-4xl font-black text-white uppercase leading-tight mb-4">{tip.heading}</h3>
                      <p className="text-white/80 max-w-xl leading-relaxed text-base">{tip.body}</p>
                    </div>
                  </motion.div>
                ) : null
              )}
            </AnimatePresence>
            {/* Dot navigation */}
            <div className="absolute bottom-6 right-10 flex gap-2 z-10">
              {tips.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setTipIndex(i)}
                  className={`transition-all ${i === tipIndex ? 'w-6 h-2 bg-[#2ECC71]' : 'w-2 h-2 bg-white/40 hover:bg-white/70'}`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ── SECTION 6: Official links ─────────────────────────────────── */}
        <section className="border-t border-black/10 dark:border-white/10 pt-12">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gray-400 mb-6">{t_('Ressources officielles', 'Official resources')}</p>
          <div className="flex flex-wrap gap-4">
            {[
              { label: 'France Education International — TCF', href: 'https://www.france-education-international.fr/diplome/tcf' },
              { label: 'Campus France — TEF', href: 'https://www.france-education-international.fr/diplome/tef' },
              { label: 'DELF DALF Official', href: 'https://www.france-education-international.fr/diplome/delf-junior' },
            ].map(link => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white border-b border-transparent hover:border-black dark:hover:border-white pb-0.5 transition-all"
              >
                ▸ {link.label}
              </a>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function SimulationVocalePage() {
  return (
    <SharedDataProvider>
      <SimulationPageContent />
    </SharedDataProvider>
  );
}

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Button } from '@/components/ui/button';
import {
  ArrowRight, AlertTriangle, Crown, Info, CheckCircle,
  CalendarIcon, Globe, BarChart3, MapPin, FileText, Clock, TrendingUp, Mic,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useApi } from '@/hooks/useApi';
import Link from 'next/link';
import Image from 'next/image';
import { SimulationHeader } from '@/components/SimulationHeader';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';

/* ─── Types ─────────────────────────────────────────────────────────── */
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
  finalReport?: string;
  aiFeedbacks?: Array<{ strengths?: string[]; weaknesses?: string[]; overallFeedback?: string }>;
  relevanceScore?: number;
  completenessScore?: number;
  clarityScore?: number;
  credibilityScore?: number;
  fluencyScore?: number;
  grammarScore?: number;
  vocabularyScore?: number;
  pronunciationScore?: number;
}

type Destination = 'france' | 'canada' | 'belgique';
type DossierType = 'campus_france' | 'vls_ts' | 'pli' | 'peq' | 'ptq' | 'vls_stu';
type Difficulty = 'lenient' | 'standard' | 'strict';

/* ─── Destination Config ──────────────────────────────────────────────*/
const DESTINATIONS: { id: Destination; label: string; flag: string; image: string }[] = [
  {
    id: 'france', label: 'France', flag: '🇫🇷',
    image: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&q=80'
  },
  {
    id: 'canada', label: 'Canada', flag: '🇨🇦',
    image: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800&q=80'
  },
  {
    id: 'belgique', label: 'Belgique', flag: '🇧🇪',
    image: 'https://images.unsplash.com/photo-1489824904134-891ab64532f1?w=800&q=80'
  },
];

const DOSSIERS: Record<Destination, { id: DossierType; label: string; sublabel: string; recommended?: boolean }[]> = {
  france: [
    { id: 'campus_france', label: 'Campus France EEF', sublabel: 'Entretien pédagogique', recommended: true },
    { id: 'vls_ts', label: 'VLS-TS Ambassade', sublabel: 'Visa long séjour étudiant' },
  ],
  canada: [
    { id: 'peq', label: 'CAQ / Programme Étudiant Québec', sublabel: 'MIFI — Étudiant', recommended: true },
    { id: 'ptq', label: 'PTQ / PEQ Québec', sublabel: 'MIFI — Travail' },
    { id: 'pli', label: 'Permis d\'études fédéral', sublabel: 'IRCC — Résidence permanente' },
  ],
  belgique: [
    { id: 'vls_stu', label: 'VLS-TS Étudiant', sublabel: 'DOFI / IBZ — Court séjour', recommended: true },
  ],
};

const OFFICIAL_LINKS: Record<Destination, { label: string; href: string }[]> = {
  france: [
    { label: 'etudiant.campusfrance.org/eef', href: 'https://etudiant.campusfrance.org/eef' },
    { label: 'diplomatie.gouv.fr (visa)', href: 'https://www.diplomatie.gouv.fr/fr/venir-en-france/visas-pour-venir-en-france/' },
  ],
  canada: [
    { label: 'canada.ca/immigration-etudiants', href: 'https://www.canada.ca/fr/immigration-refugies-citoyennete/services/etudier-canada.html' },
    { label: 'immigration-quebec.gouv.qc.ca', href: 'https://www.immigration-quebec.gouv.qc.ca/' },
  ],
  belgique: [
    { label: 'dofi.ibz.be (Belgique)', href: 'https://dofi.ibz.be/' },
    { label: 'diplomatie.belgium.be', href: 'https://diplomatie.belgium.be/fr' },
  ],
};

const ALL_AGENTS = [
  { id: 'france_male_1', name: 'Henri', accent: 'FRANCE', gender: 'MALE', flag: '🇫🇷', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces', desc: 'Examiner parisien, clair et professionnel' },
  { id: 'france_male_2', name: 'Alain', accent: 'FRANCE', gender: 'MALE', flag: '🇫🇷', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=faces', desc: 'Agent consulaire, posé et rigoureux' },
  { id: 'france_female_1', name: 'Denise', accent: 'FRANCE', gender: 'FEMALE', flag: '🇫🇷', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces', desc: 'Chargée Campus France, chaleureuse' },
  { id: 'quebec_male_1', name: 'Antoine', accent: 'QUEBEC', gender: 'MALE', flag: '🇨🇦', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=faces', desc: 'Agent MIFI Québec, authentique' },
  { id: 'quebec_male_2', name: 'Jean', accent: 'QUEBEC', gender: 'MALE', flag: '🇨🇦', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces', desc: 'Officier immigration, dynamique' },
  { id: 'quebec_female_1', name: 'Sylvie', accent: 'QUEBEC', gender: 'FEMALE', flag: '🇨🇦', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=faces', desc: 'Conseillère MIFI, accessible' },
  { id: 'belgium_male_1', name: 'Gerard', accent: 'BELGIUM', gender: 'MALE', flag: '🇧🇪', avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=150&h=150&fit=crop&crop=faces', desc: 'Agent DOFI/IBZ, sophistiqué' },
  { id: 'belgium_female_1', name: 'Charline', accent: 'BELGIUM', gender: 'FEMALE', flag: '🇧🇪', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=faces', desc: 'Attachée consulaire, précise' },
];

const DIFFICULTY_CONFIG: { id: Difficulty; label: string; desc: string; color: string }[] = [
  { id: 'lenient', label: 'Bienveillant', desc: 'Agent encourageant, indulgent', color: '#2ECC71' },
  { id: 'standard', label: 'Standard', desc: 'Rythme réaliste d\'entretien', color: '#F78B1D' },
  { id: 'strict', label: 'Sévère', desc: 'Questions incisives, peu de temps', color: '#D71920' },
];

/* ─── CEFR helpers ──────────────────────────────────────────────────── */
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

const IMMIGRATION_METRICS = [
  { key: 'relevanceScore', label: 'Pertinence', labelEn: 'Relevance' },
  { key: 'completenessScore', label: 'Complétude', labelEn: 'Completeness' },
  { key: 'clarityScore', label: 'Clarté', labelEn: 'Clarity' },
  { key: 'credibilityScore', label: 'Crédibilité', labelEn: 'Credibility' },
  { key: 'fluencyScore', label: 'Fluidité', labelEn: 'Fluency' },
  { key: 'grammarScore', label: 'Grammaire', labelEn: 'Grammar' },
];

function ScoreBar({ value }: { value?: number | null }) {
  const pct = Math.max(0, Math.min(100, value ?? 0));
  const band = getLevel(pct);
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-800 overflow-hidden">
        <div className="h-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: band.color }} />
      </div>
      <span className="text-xs font-bold w-8 text-right" style={{ color: band.color }}>{value?.toFixed(0) ?? '—'}</span>
    </div>
  );
}

/* ─── Stat Card ─────────────────────────────────────────────────────── */
function ZuydStatCard({ value, label, accent = false }: { value: string | number; label: string; accent?: boolean }) {
  return (
    <div className={`border-2 p-8 bg-white dark:bg-black ${accent ? 'border-[#2ECC71]' : 'border-black/10 dark:border-white/10'}`}>
      <p className="text-4xl font-black text-black dark:text-white tracking-tight">{value}</p>
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-2 uppercase tracking-wider">{label}</p>
    </div>
  );
}

/* ─── Tips ──────────────────────────────────────────────────────────── */
const TIPS = [
  {
    src: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1200&q=80',
    tag: 'Préparation',
    heading: 'Préparez-vous avec des questions réalistes',
    body: 'Étudiez les questions types pour votre pays et votre type de dossier. Familiarisez-vous avec le format et les attentes de l\'agent.',
  },
  {
    src: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1200&q=80',
    tag: 'Documents',
    heading: 'Organisez vos documents à l\'avance',
    body: 'Assurez-vous d\'avoir tous les documents requis, copies certifiées et traductions officielles si nécessaire.',
  },
  {
    src: 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=1200&q=80',
    tag: 'Confiance',
    heading: 'Restez calme et confiant',
    body: 'La confiance vient de la préparation. Pratiquez régulièrement pour réduire le stress lors du vrai entretien.',
  },
];

/* ─── Page ──────────────────────────────────────────────────────────── */
function ImmigrationPageContent() {
  const { userProfile } = useSharedData();
  const { lang } = useLanguage();
  const router = useRouter();
  const t_ = (fr: string, en: string) => lang === 'fr' ? fr : en;

  // SWR Hooks
  const { data: quotasData, isLoading: quotasLoading } = useApi(userProfile ? '/subscriptions/usage' : null);
  const { data: simsData, isLoading: simsLoading } = useApi('/immigration-simulation/history');

  // Logic
  const hasAccessChecked = !quotasLoading && userProfile !== undefined;

  const usage = (quotasData as any)?.data?.usage;
  const immigrationUsage = usage?.immigration;
  const monthlyLimit = immigrationUsage?.limit;
  const monthlyUsed = immigrationUsage?.used;

  const simulations = useMemo<ImmigrationSimulation[]>(() => {
    const list = (simsData as any)?.data;
    return Array.isArray(list) ? list : [];
  }, [simsData]);
  const monthlyCount = monthlyUsed || 0;

  const [isStarting, setIsStarting] = useState(false);

  // Config state
  const [destination, setDestination] = useState<Destination>('france');
  const [dossierType, setDossierType] = useState<DossierType>('campus_france');
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [selectedAgent, setSelectedAgent] = useState<string>('');

  // Tip carousel
  const [tipIndex, setTipIndex] = useState(0);

  // Update dossier when destination changes
  useEffect(() => {
    const firstDossier = DOSSIERS[destination][0];
    if (firstDossier) setDossierType(firstDossier.id);
  }, [destination]);

  // Load saved voice preference on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('voicePreference');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.voiceId) setSelectedAgent(parsed.voiceId);
      }
    } catch { }
  }, []);

  useEffect(() => {
    const id = setInterval(() => setTipIndex(p => (p + 1) % TIPS.length), 15000);
    return () => clearInterval(id);
  }, []);

  async function handleStart() {
    try {
      setIsStarting(true);
      const r = await apiClient.post('/immigration-simulation/book', {
        bookingType: 'AUTO',
        preferredDates: [new Date().toISOString()],
        country: destination,
        immigrationType: dossierType,
        immigrationSubType: dossierType,
        agentDifficulty: difficulty,
        level: 'B1',
        ...(selectedAgent ? { voicePreference: selectedAgent } : {}),
      });
      if (!r.success || !r.data) throw new Error((r.error as any)?.message || t_('Échec', 'Failed'));
      const id = (r.data as any)?.simulation?.id || (r.data as any)?.id;
      if (!id) throw new Error(t_('ID non trouvé', 'ID not found'));
      router.push(`/immigration-simulations/${id}`);
    } catch (e: any) {
      toast.error(e.message || t_('Erreur', 'Error'));
      setIsStarting(false);
    }
  }

  // Derived
  const completed = simulations.filter(s => s.status === 'COMPLETED');
  const avgScore = completed.length
    ? Math.round(completed.reduce((a, s) => a + (s.finalScore || s.score || 0), 0) / completed.length)
    : null;
  const countries = new Set(completed.map(s => s.country)).size;
  const latest = [...completed].sort((a, b) => new Date(b.completedAt || b.createdAt).getTime() - new Date(a.completedAt || a.createdAt).getTime())[0];
  const latestScore = latest ? (latest.finalScore || latest.score || 0) : null;
  const latestFeedback = latest?.aiFeedbacks?.[0] || null;
  let parsedReport: any = null;
  if (latest?.finalReport) {
    try { parsedReport = typeof latest.finalReport === 'string' ? JSON.parse(latest.finalReport) : latest.finalReport; } catch { }
  }

  const heroImg = DESTINATIONS.find(d => d.id === destination)?.image || DESTINATIONS[0].image;

  // With SWR we check if we are still verifying access or strictly loading sims
  const loading = !hasAccessChecked || simsLoading;

  if (loading && (!simsData || simsData.length === 0)) return <VoiceSimulationLoader message={t_('Chargement…', 'Loading…')} />;

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <SimulationHeader currentPage="dashboard" type="immigration" />

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden" style={{ minHeight: '52vh' }}>
        <Image src={heroImg} alt="Immigration simulation hero" fill className="object-cover transition-all duration-700" priority style={{ filter: 'brightness(0.5)' }} />
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#D71920]" />

        <div className="absolute inset-0 flex flex-col justify-end">
          <div className="max-w-[1400px] mx-auto px-6 lg:px-12 pb-16 w-full">
            {/* Destination switcher — embedded in hero */}
            <div className="flex gap-2 mb-8">
              {DESTINATIONS.map(d => (
                <button
                  key={d.id}
                  onClick={() => setDestination(d.id)}
                  className={`flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wide transition-all ${destination === d.id
                      ? 'bg-white text-black'
                      : 'bg-white/15 text-white hover:bg-white/25 border border-white/20'
                    }`}
                >
                  <span>{d.flag}</span> {d.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 bg-[#D71920] px-4 py-1.5 mb-6">
              <Globe className="w-3.5 h-3.5 text-white" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-white">
                {t_('Simulation d\'entretien d\'immigration', 'Immigration interview simulation')}
              </span>
            </div>

            <h1 className="text-5xl md:text-7xl font-black text-white uppercase tracking-tighter leading-none mb-4">
              {t_('Simulations', 'Simulations')}<br />
              <span className="text-[#D71920]">{t_('Immigration', 'Immigration')}</span>
            </h1>

            <p className="text-base md:text-lg text-white/80 max-w-xl mb-8 leading-relaxed">
              {t_(
                'Préparez votre entretien d\'immigration avec un agent IA expert. Campus France, MIFI Québec, Belgique VLS-TS — 10 minutes qui font la différence.',
                'Prepare for your immigration interview with an expert AI agent. Campus France, MIFI Quebec, Belgium VLS-TS — 10 minutes that make the difference.'
              )}
            </p>

            <div className="flex flex-wrap gap-3">
              <Button onClick={handleStart} disabled={isStarting} size="lg"
                className="bg-[#D71920] text-white font-bold hover:bg-[#b91218] px-8 h-12 text-sm uppercase tracking-wider flex-shrink-0"
                style={{ borderRadius: 0 }}>
                {isStarting ? <div className="w-4 h-4 mr-2 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <ArrowRight className="w-4 h-4 mr-2" />}
                {t_('Démarrer la simulation', 'Start simulation')}
              </Button>
              <Button variant="outline" size="lg" onClick={() => router.push('/immigration-simulations/booking')}
                className="border-white/40 text-white hover:bg-white/10 h-12 px-6 text-sm uppercase tracking-wider bg-transparent"
                style={{ borderRadius: 0 }}>
                <CalendarIcon className="w-4 h-4 mr-2" /> {t_('Planifier', 'Schedule')}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-[1400px] mx-auto px-6 lg:px-12 py-16 space-y-20">

        {typeof monthlyLimit === 'number' && monthlyLimit > 0 && monthlyCount >= monthlyLimit && (
          <div className="flex items-start gap-4 border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-900/10 p-5">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              {t_(
                `Limite mensuelle atteinte (${monthlyCount}/${monthlyLimit}). Revenez le mois prochain ou passez à PRO.`,
                `Monthly limit reached (${monthlyCount}/${monthlyLimit}).`
              )}
            </p>
          </div>
        )}

        {/* ── Statistics ──────────────────────────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#D71920] mb-2">{t_('Vos données', 'Your data')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">{t_('Statistiques', 'Statistics')}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
            <ZuydStatCard
              value={`${monthlyCount}/${typeof monthlyLimit === 'number' && monthlyLimit > 0 ? monthlyLimit : '—'}`}
              label={t_('Utilisation ce mois', 'Usage this month')}
              accent
            />
            <ZuydStatCard value={completed.length} label={t_('Simulations terminées', 'Completed')} />
            <ZuydStatCard value={countries} label={t_('Pays explorés', 'Countries')} />
            <ZuydStatCard value={avgScore !== null ? `${avgScore}%` : '—'} label={t_('Score moyen', 'Avg. score')} />
          </div>
        </section>

        {/* ── SECTION: New simulation configurator ─────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#D71920] mb-2">{t_('Nouvelle simulation', 'New simulation')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Configurer votre entretien', 'Configure your interview')}
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr,380px] gap-px bg-black/10 dark:bg-white/10">
            {/* Left: dossier + difficulty ----------------------------- */}
            <div className="bg-white dark:bg-gray-900 p-8 space-y-8">
              {/* Dossier type */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-4">{t_('Type de dossier', 'Dossier type')}</p>
                <div className="space-y-2">
                  {DOSSIERS[destination].map(d => (
                    <button
                      key={d.id}
                      onClick={() => setDossierType(d.id)}
                      className={`w-full text-left flex items-start gap-4 p-4 border-2 transition-all ${dossierType === d.id
                          ? 'border-[#D71920] bg-[#D71920]/5'
                          : 'border-black/10 dark:border-white/10 hover:border-black/30 dark:hover:border-white/30 bg-white dark:bg-gray-900'
                        }`}
                    >
                      <div className={`w-4 h-4 mt-0.5 flex-shrink-0 border-2 flex items-center justify-center ${dossierType === d.id ? 'border-[#D71920]' : 'border-gray-300 dark:border-gray-600'
                        }`}>
                        {dossierType === d.id && <div className="w-1.5 h-1.5 bg-[#D71920]" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm text-black dark:text-white uppercase">{d.label}</span>
                          {d.recommended && (
                            <span className="text-[10px] font-bold bg-[#D71920] text-white px-2 py-0.5 uppercase tracking-wide">
                              {t_('Recommandé', 'Recommended')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{d.sublabel}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-4">{t_('Niveau de l\'agent', 'Agent difficulty')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTY_CONFIG.map(d => (
                    <button
                      key={d.id}
                      onClick={() => setDifficulty(d.id)}
                      className={`p-4 border-2 text-center transition-all ${difficulty === d.id ? 'border-current' : 'border-black/10 dark:border-white/10 hover:border-black/20'
                        }`}
                      style={{ borderColor: difficulty === d.id ? d.color : undefined }}
                    >
                      <p className="font-black text-sm uppercase" style={{ color: d.color }}>{d.label}</p>
                      <p className="text-[10px] text-gray-500 mt-1 leading-tight">{d.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Agent selector */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{t_('Choisissez votre agent', 'Choose your agent')}</p>
                  <Link href="/immigration-simulations/voice" className="text-xs font-bold text-[#D71920] hover:underline uppercase tracking-wide flex items-center gap-1">
                    <Mic className="w-3 h-3" /> {t_('Voir tous les agents', 'View all agents')}
                  </Link>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {ALL_AGENTS.map(agent => {
                    const isSelected = selectedAgent === agent.id;
                    return (
                      <button
                        key={agent.id}
                        onClick={() => {
                          setSelectedAgent(isSelected ? '' : agent.id);
                          if (!isSelected) {
                            try { localStorage.setItem('voicePreference', JSON.stringify({ voiceId: agent.id })); } catch { }
                          }
                        }}
                        className={`relative flex flex-col items-center gap-2 p-3 border-2 transition-all ${
                          isSelected
                            ? 'border-[#D71920] bg-[#D71920]/5'
                            : 'border-black/10 dark:border-white/10 hover:border-[#D71920]/50 bg-white dark:bg-gray-900'
                        }`}
                      >
                        <div className="relative">
                          <div className="w-12 h-12 rounded-full bg-cover bg-center border-2 border-white shadow"
                            style={{ backgroundImage: `url(${agent.avatar})`, backgroundColor: '#D71920' }} />
                          <span className="absolute -bottom-0.5 -right-0.5 text-xs">{agent.flag}</span>
                        </div>
                        <div className="text-center">
                          <p className={`text-xs font-bold uppercase ${isSelected ? 'text-[#D71920]' : 'text-black dark:text-white'}`}>{agent.name}</p>
                          <p className="text-[10px] text-gray-400">{agent.accent}</p>
                        </div>
                        {isSelected && <div className="absolute top-1.5 right-1.5 w-3 h-3 bg-[#D71920] rounded-full" />}
                      </button>
                    );
                  })}
                </div>
                {!selectedAgent && (
                  <p className="text-[10px] text-gray-400 mt-2">{t_('Aucun agent sélectionné — un agent aléatoire sera assigné.', 'No agent selected — a random agent will be assigned.')}</p>
                )}
              </div>

              {/* Duration warning */}
              <div className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/10 border-l-4 border-amber-500 p-4">
                <Clock className="w-4 h-4 text-amber-500 flex-shrink-0" />
                <div>
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wide">
                    {t_('Durée : 10 minutes (fixe)', 'Duration: 10 minutes (fixed)')}
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                    {t_('Appel VAPI limité — l\'agent clôturera automatiquement à 570s.', 'VAPI call limited — agent will close automatically at 570s.')}
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Summary + CTA ----------------------------------- */}
            <div className="bg-black dark:bg-white p-8 flex flex-col justify-between">
              <div>
                <p className="text-[#D71920] text-xs font-bold uppercase tracking-wider mb-4">{t_('Résumé de la simulation', 'Simulation summary')}</p>
                <div className="space-y-4">
                  {[
                    { label: t_('Destination', 'Destination'), value: `${DESTINATIONS.find(d => d.id === destination)?.flag} ${DESTINATIONS.find(d => d.id === destination)?.label}` },
                    { label: t_('Type de dossier', 'Dossier'), value: DOSSIERS[destination].find(d => d.id === dossierType)?.label || '' },
                    { label: t_('Agent', 'Agent'), value: selectedAgent ? (ALL_AGENTS.find(a => a.id === selectedAgent)?.name || DIFFICULTY_CONFIG.find(d => d.id === difficulty)?.label || '') : t_('Aléatoire', 'Random') },
                    { label: t_('Durée', 'Duration'), value: '10 min' },
                  ].map(row => (
                    <div key={row.label} className="flex items-center justify-between border-b border-white/10 dark:border-black/10 pb-3">
                      <span className="text-xs text-white/60 dark:text-black/60 uppercase tracking-wide">{row.label}</span>
                      <span className="text-xs font-bold text-white dark:text-black">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Button
                onClick={handleStart}
                disabled={isStarting}
                className="w-full h-14 bg-[#D71920] text-white font-black hover:bg-[#b91218] text-sm uppercase tracking-wider mt-8"
                style={{ borderRadius: 0 }}
              >
                {isStarting ? <div className="w-4 h-4 mr-2 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <ArrowRight className="w-5 h-5 mr-2" />}
                {t_('Configurer et démarrer', 'Configure & start')}
              </Button>
            </div>
          </div>
        </section>

        {/* ── Performance Analysis ─────────────────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#D71920] mb-2">{t_('Progression', 'Progress')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Analyse de performance', 'Performance analysis')}
          </h2>

          {latest ? (
            <div className="grid grid-cols-1 lg:grid-cols-[2fr,1fr] gap-px bg-black/10 dark:bg-white/10">
              {/* Metric card */}
              <div className="bg-white dark:bg-gray-900 p-8 space-y-6">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-gray-400">
                      {t_('Dernière simulation', 'Latest session')} · {new Date(latest.completedAt || latest.createdAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                    </p>
                    <h3 className="text-2xl font-black text-black dark:text-white mt-1">{t_('Score global', 'Global score')}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-5xl font-black text-black dark:text-white">{(latestScore ?? 0).toFixed(0)}</p>
                    <p className="text-sm text-gray-400">/100</p>
                  </div>
                </div>
                {/* Wide bar */}
                <div className="h-2 bg-gray-100 dark:bg-gray-800 overflow-hidden">
                  {(() => { const b = getLevel(latestScore ?? 0); return <div className="h-full" style={{ width: `${latestScore ?? 0}%`, backgroundColor: b.color }} />; })()}
                </div>
                {/* Metric bars */}
                <div className="space-y-3">
                  {IMMIGRATION_METRICS.map(m => (
                    <div key={m.key} className="grid grid-cols-[130px,1fr] items-center gap-4">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{lang === 'fr' ? m.label : m.labelEn}</span>
                      <ScoreBar value={(latest as any)[m.key]} />
                    </div>
                  ))}
                </div>
                {/* Feedback */}
                {latestFeedback?.overallFeedback && (
                  <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed border-l-2 border-[#D71920] pl-4">
                    {latestFeedback.overallFeedback}
                  </p>
                )}
                {/* Strengths / Weaknesses */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="border-l-2 border-[#2ECC71] pl-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2ECC71] mb-2">{t_('Points forts', 'Strengths')}</p>
                    <ul className="space-y-1">
                      {(latestFeedback?.strengths || parsedReport?.strengths || []).slice(0, 3).map((s: string, i: number) => (
                        <li key={i} className="text-sm text-gray-700 dark:text-gray-300">— {s}</li>
                      ))}
                      {!latestFeedback?.strengths?.length && !parsedReport?.strengths?.length && <li className="text-sm text-gray-400">—</li>}
                    </ul>
                  </div>
                  <div className="border-l-2 border-[#D71920] pl-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#D71920] mb-2">{t_('À renforcer', 'To improve')}</p>
                    <ul className="space-y-1">
                      {(latestFeedback?.weaknesses || parsedReport?.weaknesses || []).slice(0, 3).map((w: string, i: number) => (
                        <li key={i} className="text-sm text-gray-700 dark:text-gray-300">— {w}</li>
                      ))}
                      {!latestFeedback?.weaknesses?.length && !parsedReport?.weaknesses?.length && <li className="text-sm text-gray-400">—</li>}
                    </ul>
                  </div>
                </div>
              </div>

              {/* History list */}
              <div className="bg-white dark:bg-gray-900 p-8">
                <h3 className="text-sm font-black uppercase tracking-wider text-black dark:text-white mb-6">{t_('Historique', 'History')}</h3>
                <div className="space-y-px">
                  {completed.slice(0, 7).map(sim => {
                    const band = getLevel(sim.finalScore || sim.score || 0);
                    const d = new Date(sim.completedAt || sim.createdAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { day: '2-digit', month: 'short' });
                    const destDef = DESTINATIONS.find(dd => dd.id === sim.country);
                    return (
                      <Link key={sim.id} href={`/immigration-simulations/${sim.id}`}
                        className="flex items-center justify-between gap-3 py-3 px-4 bg-gray-50 dark:bg-gray-800/50 hover:bg-[#D71920]/5 border-l-2 border-transparent hover:border-[#D71920] transition-all group">
                        <div>
                          <p className="text-xs font-bold text-black dark:text-white group-hover:text-[#D71920] transition-colors">{d}</p>
                          <p className="text-xs text-gray-400">{destDef?.flag} {destDef?.label || sim.country}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black" style={{ color: band.color }}>{(sim.finalScore || sim.score)?.toFixed(0) ?? '—'}</span>
                          <span className="text-xs px-1.5 py-0.5 font-bold" style={{ backgroundColor: band.color + '18', color: band.color }}>{band.level}</span>
                          <ArrowRight className="w-3 h-3 text-gray-300 group-hover:text-[#D71920] transition-colors" />
                        </div>
                      </Link>
                    );
                  })}
                  {completed.length === 0 && (
                    <p className="text-sm text-gray-400 py-8 text-center">{t_('Aucune simulation terminée', 'No completed simulations')}</p>
                  )}
                </div>
                {completed.length > 0 && (
                  <Link href="/immigration-simulations/results" className="mt-4 flex items-center gap-1.5 text-xs font-bold text-[#D71920] hover:underline">
                    {t_('Voir tous', 'View all')} <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="border-2 border-dashed border-black/10 dark:border-white/10 p-16 text-center">
              <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-400 font-medium mb-6">{t_('Aucune donnée encore. Démarrez votre première simulation !', 'No data yet. Start your first simulation!')}</p>
              <Button onClick={handleStart} className="bg-[#D71920] text-white font-bold" style={{ borderRadius: 0 }}>
                {t_('Commencer maintenant', 'Start now')} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          )}
        </section>

        {/* ── Tips Carousel ─────────────────────────────────────────────── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#D71920] mb-2">{t_('Conseils', 'Tips')}</p>
          <h2 className="text-3xl font-black text-black dark:text-white uppercase tracking-tight mb-8">
            {t_('Préparez mieux votre entretien', 'Prepare better for your interview')}
          </h2>
          <div className="relative overflow-hidden h-[380px]">
            <AnimatePresence mode="wait">
              {TIPS.map((tip, i) =>
                i === tipIndex ? (
                  <motion.div key={i} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.4 }} className="absolute inset-0">
                    <Image src={tip.src} alt={tip.heading} fill className="object-cover" style={{ filter: 'brightness(0.45)' }} />
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#D71920]" />
                    <div className="absolute inset-0 flex flex-col justify-end p-10 md:p-14">
                      <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#D71920] mb-3">{tip.tag}</span>
                      <h3 className="text-3xl font-black text-white uppercase leading-tight mb-4">{tip.heading}</h3>
                      <p className="text-white/80 max-w-xl leading-relaxed text-sm">{tip.body}</p>
                    </div>
                  </motion.div>
                ) : null
              )}
            </AnimatePresence>
            <div className="absolute bottom-6 right-10 flex gap-2 z-10">
              {TIPS.map((_, i) => (
                <button key={i} onClick={() => setTipIndex(i)}
                  className={`transition-all ${i === tipIndex ? 'w-6 h-2 bg-[#D71920]' : 'w-2 h-2 bg-white/40 hover:bg-white/70'}`} />
              ))}
            </div>
          </div>
        </section>

        {/* ── Official resources ────────────────────────────────────────── */}
        <section className="border-t border-black/10 dark:border-white/10 pt-12">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-gray-400 mb-6">
            {t_('Sites officiels pour préparer vos documents', 'Official sites to prepare your documents')}
          </p>
          <div className="flex flex-wrap gap-4">
            {OFFICIAL_LINKS[destination].map(link => (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white border-b border-transparent hover:border-black dark:hover:border-white pb-0.5 transition-all">
                ▸ {link.label}
              </a>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function ImmigrationSimulationsPage() {
  return (
    <SharedDataProvider>
      <ImmigrationPageContent />
    </SharedDataProvider>
  );
}

'use client';

import React from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { SimulationHeader } from '@/components/SimulationHeader';
import { useLanguage } from '@/components/language-provider';
import { useApi } from '@/hooks/useApi';
import { Card, CardContent } from '@/components/ui/card';
import {
  BarChart3,
  Timer,
  Globe,
  CheckCircle2,
  Calendar as CalendarIcon,
} from 'lucide-react';

interface ImmigrationSimulation {
  id: string;
  country?: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | string;
  overallScore?: number;
  createdAt: string;
  updatedAt?: string;
  scheduledDate?: string;
  resultsData?: any;
}

interface MonthlyCountData {
  monthlyCount: number;
  limit: number;
  remaining: number;
  subscriptionTier: string;
  resetDate?: string;
}

function UsagePageContent() {
  const { userProfile } = useSharedData();
  const { lang } = useLanguage();
  const t_ = (fr: string, en: string) => (lang === 'fr' ? fr : en);

  const { data: quotasData, isLoading: quotasLoading } = useApi(userProfile ? '/subscriptions/usage' : null);
  const { data: simsData, isLoading: simsLoading } = useApi('/immigration-simulation/history');

  const loading = quotasLoading || simsLoading;

  const simulations = React.useMemo<ImmigrationSimulation[]>(() => {
    const list = (simsData as any)?.data;
    return Array.isArray(list) ? list : [];
  }, [simsData]);

  const monthlyData = React.useMemo<MonthlyCountData>(() => {
    const data = (quotasData as any)?.data;
    const usage = data?.usage;
    const quota = usage?.immigration;
    return {
      monthlyCount: quota?.used || 0,
      limit: quota?.limit || 0,
      remaining: quota?.remaining || 0,
      subscriptionTier: data?.tier || '',
      resetDate: data?.resetDate,
    };
  }, [quotasData]);

  const daysUntilReset = React.useMemo(() => {
    const resetDateRaw = monthlyData.resetDate;
    if (!resetDateRaw) return null;
    const resetDate = new Date(resetDateRaw);
    if (Number.isNaN(resetDate.getTime())) return null;
    const diffTime = resetDate.getTime() - Date.now();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }, [monthlyData.resetDate]);

  const completedSessions = simulations.filter((s) => s.status === 'COMPLETED').length;

  const progressPercentage =
    monthlyData.limit > 0 ? Math.min((monthlyData.monthlyCount / monthlyData.limit) * 100, 100) : 0;

  const averageScore = React.useMemo(() => {
    const completedWithScores = simulations.filter((s) => s.status === 'COMPLETED' && s.overallScore);
    if (completedWithScores.length === 0) return 0;
    const sum = completedWithScores.reduce((acc, s) => acc + (s.overallScore || 0), 0);
    return Math.round(sum / completedWithScores.length);
  }, [simulations]);

  const exploredCountries = React.useMemo(() => {
    const set = new Set<string>();
    simulations.forEach((s) => {
      if (s.country) set.add(String(s.country).toUpperCase());
    });
    return set.size;
  }, [simulations]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#D71920]/20 border-t-[#D71920] rounded-full animate-spin mx-auto mb-4" />
          <p className="text-foreground">{t_('Chargement des statistiques...', 'Loading usage analytics...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SimulationHeader currentPage="usage" type="immigration" />

      <main className="max-w-6xl mx-auto px-6 lg:px-10 pt-8 pb-12" style={{ marginTop: '100px' }}>
        <div className="flex flex-col gap-10">
          <div className="mb-2">
            <h1 className="text-3xl font-bold text-[#D71920]">{t_("Aperçu de l'utilisation", 'Usage overview')}</h1>
            <p className="text-muted-foreground mt-2">
              {t_(
                'Consultez vos quotas et vos statistiques pour vos simulations d’immigration.',
                'See your quotas and analytics for immigration simulations.'
              )}
            </p>
          </div>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_('Utilisées', 'Used')}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">
                  {monthlyData.monthlyCount}/{monthlyData.limit > 0 ? monthlyData.limit : '—'}
                </p>
                <div className="mt-4 h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-[#D71920]" style={{ width: `${progressPercentage}%` }} />
                </div>
                <p className="text-sm text-muted-foreground mt-2">{t_('Ce mois', 'This month')}</p>
              </CardContent>
            </Card>

            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_('Restantes', 'Remaining')}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{monthlyData.remaining}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_('Quota mensuel', 'Monthly quota')}</p>
              </CardContent>
            </Card>

            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_('Jours', 'Days')}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{daysUntilReset ?? '—'}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_('Avant réinitialisation', 'Until reset')}</p>
              </CardContent>
            </Card>

            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_('Sessions', 'Sessions')}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{completedSessions}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_('Terminées', 'Completed')}</p>
              </CardContent>
            </Card>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t_('Score moyen', 'Average score')}</p>
                  <p className="text-4xl font-semibold text-foreground mt-2">{averageScore}%</p>
                </div>
                <div className="size-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-[#D71920]" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                {t_('Basé sur vos simulations complétées avec score.', 'Based on your completed scored simulations.')}
              </p>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t_('Pays explorés', 'Countries explored')}</p>
                  <p className="text-4xl font-semibold text-foreground mt-2">{exploredCountries}</p>
                </div>
                <div className="size-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center">
                  <Globe className="w-6 h-6 text-[#D71920]" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                {t_('Nombre de destinations distinctes dans votre historique.', 'Distinct destinations found in your history.')}
              </p>
            </Card>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center">
                  <CalendarIcon className="w-6 h-6 text-[#D71920]" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t_('Renouvellement', 'Renewal')}</p>
                  <p className="text-lg font-semibold text-foreground">
                    {daysUntilReset !== null
                      ? t_(`Dans ${daysUntilReset} jours`, `In ${daysUntilReset} days`)
                      : '—'}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-[#D71920]" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t_('Abonnement', 'Subscription')}</p>
                  <p className="text-lg font-semibold text-foreground">{monthlyData.subscriptionTier || '—'}</p>
                </div>
              </div>
            </Card>
          </section>

          <Card className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-foreground">{t_('Ce que cela mesure', 'What this measures')}</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  {t_(
                    "Ces données proviennent directement de votre abonnement (utilisation mensuelle + limite) et de l'historique de vos simulations.",
                    'These stats come directly from your subscription usage (monthly used + limit) and your simulation history.'
                  )}
                </p>
              </div>
              <div className="size-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center flex-shrink-0">
                <Timer className="w-6 h-6 text-[#D71920]" />
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function UsagePage() {
  return (
    <SharedDataProvider>
      <UsagePageContent />
    </SharedDataProvider>
  );
}


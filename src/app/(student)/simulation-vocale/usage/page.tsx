'use client';

import React, { useState, useEffect } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { SimulationHeader } from '@/components/SimulationHeader';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useApi } from '@/hooks/useApi';
import { 
  BarChart3, 
  Package, 
  Calendar, 
  CheckCircle2,
  Calendar as CalendarIcon,
  Timer,
  Mic
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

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
  duration: number; // Scheduled duration in seconds
  createdAt: string;
  updatedAt?: string;
  questionsData?: any;
  resultsData?: any; // Contains actual call duration
}

interface MonthlyCountData {
  monthlyCount: number;
  limit: number;
  remaining: number;
  subscriptionTier: string;
}

function UsagePageContent() {
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const router = useRouter();
  
  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  // SWR Hooks - use '/subscriptions/usage' unconditionally (useApi gates on isAuthenticated internally)
  // revalidateOnMount ensures fresh data on every page visit, not stale cache
  const { data: quotasData, isLoading: quotasLoading } = useApi('/subscriptions/usage', { revalidateOnMount: true });
  const { data: simsData, isLoading: simsLoading } = useApi('/voice-simulation/history', { revalidateOnMount: true });

  const loading = quotasLoading || simsLoading;

  const simulations = React.useMemo<VoiceSimulation[]>(() => {
    const list = (simsData as any)?.data;
    return Array.isArray(list) ? list : [];
  }, [simsData]);

  const monthlyData = React.useMemo<MonthlyCountData>(() => {
    const usage = (quotasData as any)?.data?.usage;
    const quota = usage?.voice;
    return {
      monthlyCount: quota?.used || 0,
      limit: quota?.limit || 0,
      remaining: quota?.remaining || 0,
      subscriptionTier: (quotasData as any)?.data?.tier || ''
    };
  }, [quotasData]);

  const getDaysUntilReset = () => {
    const now = new Date();
    const resetDateRaw = (quotasData as any)?.data?.resetDate;
    const resetDate = resetDateRaw ? new Date(resetDateRaw) : null;
    if (!resetDate || Number.isNaN(resetDate.getTime())) return null;
    const diffTime = resetDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  };

  // Calculate average interview score
  const getAverageScore = () => {
    const completedWithScores = simulations.filter(s => s.status === 'COMPLETED' && s.overallScore);
    if (completedWithScores.length === 0) return 0;
    const sum = completedWithScores.reduce((acc, s) => acc + (s.overallScore || 0), 0);
    return Math.round(sum / completedWithScores.length);
  };

  // Calculate total practice time in minutes using actual call duration
  // Counts ALL simulations with actual call time, regardless of status (COMPLETED, CANCELLED, EXPIRED, etc.)
  const getTotalPracticeTime = () => {
    // Include ALL simulations that have actual call duration data, not just COMPLETED
    const totalSeconds = simulations.reduce((acc, sim) => {
      // Try to get actual call duration from resultsData (in seconds)
      let actualDuration = 0;
      
      if (sim.resultsData) {
        try {
          const resultsData = typeof sim.resultsData === 'string' 
            ? JSON.parse(sim.resultsData) 
            : sim.resultsData;
          
          // Check for actual call duration in resultsData
          if (resultsData.duration !== undefined && resultsData.duration > 0) {
            // VAPI duration is in seconds
            actualDuration = resultsData.duration || 0;
          } else if (resultsData.callDuration !== undefined && resultsData.callDuration > 0) {
            actualDuration = resultsData.callDuration || 0;
          }
        } catch (e) {
          console.warn('Error parsing resultsData for duration:', e);
        }
      }
      
      // If no actual duration found in resultsData, try to calculate from timestamps
      // This works for calls that started but may not have been completed
      if (actualDuration === 0 && sim.createdAt && sim.updatedAt) {
        try {
          const startTime = new Date(sim.createdAt).getTime();
          const endTime = new Date(sim.updatedAt).getTime();
          const diffSeconds = Math.floor((endTime - startTime) / 1000);
          // Only use if reasonable (between 10 seconds and 30 minutes)
          // Lowered minimum to 10 seconds to catch very short calls
          if (diffSeconds >= 10 && diffSeconds <= 1800) {
            actualDuration = diffSeconds;
          }
        } catch (e) {
          // Ignore timestamp calculation errors
        }
      }
      
      // Only add if we found actual call duration (don't use scheduled duration)
      return acc + actualDuration;
    }, 0);
    
    const minutes = totalSeconds / 60; // Convert seconds to minutes
    return Math.round(minutes); // Return whole minutes
  };

  // Get sessions completed this month
  const getSessionsCompletedThisMonth = () => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const completedThisMonth = simulations.filter(sim => {
      if (sim.status !== 'COMPLETED') return false;
      
      // Check if simulation was completed this month
      const completedDate = sim.updatedAt 
        ? new Date(sim.updatedAt) 
        : (sim.createdAt ? new Date(sim.createdAt) : null);
      
      if (!completedDate) return false;
      
      return completedDate >= startOfMonth && completedDate <= now;
    });
    
    return completedThisMonth.length;
  };

  // Determine most improved skill
  const getMostImprovedSkill = () => {
    const completed = simulations.filter(s => s.status === 'COMPLETED' && s.overallScore).slice(-5);
    if (completed.length < 2) {
      // If not enough data, return the skill with highest score (but only if valid)
      if (completed.length === 1) {
        const skills = ['fluencyScore', 'grammarScore', 'vocabularyScore', 'pronunciationScore', 'coherenceScore'];
        const skillNames = {
          fluencyScore: { fr: 'Fluidité', en: 'Fluency' },
          grammarScore: { fr: 'Grammaire', en: 'Grammar' },
          vocabularyScore: { fr: 'Vocabulaire', en: 'Vocabulary' },
          pronunciationScore: { fr: 'Prononciation', en: 'Pronunciation' },
          coherenceScore: { fr: 'Cohérence', en: 'Coherence' }
        };
        let maxScore = -1;
        let bestSkill: string | null = null;
        skills.forEach(skill => {
          const score = (completed[0] as any)[skill] || 0;
          if (score > maxScore && score > 0) {
            maxScore = score;
            bestSkill = skill;
          }
        });
        // Only return if we found a valid skill with a score > 0
        if (bestSkill && maxScore >= 0) {
          return skillNames[bestSkill as keyof typeof skillNames]?.[lang as 'fr' | 'en'] || t_('N/A', 'N/A');
        }
        return t_('N/A', 'N/A');
      }
      return t_('N/A', 'N/A');
    }

    const skills = ['fluencyScore', 'grammarScore', 'vocabularyScore', 'pronunciationScore', 'coherenceScore'];
    const skillNames = {
      fluencyScore: { fr: 'Fluidité', en: 'Fluency' },
      grammarScore: { fr: 'Grammaire', en: 'Grammar' },
      vocabularyScore: { fr: 'Vocabulaire', en: 'Vocabulary' },
      pronunciationScore: { fr: 'Prononciation', en: 'Pronunciation' },
      coherenceScore: { fr: 'Cohérence', en: 'Coherence' }
    };

    let maxImprovement = -Infinity;
    let bestSkill: string | null = null;

    skills.forEach(skill => {
      const firstHalf = completed.slice(0, Math.floor(completed.length / 2));
      const secondHalf = completed.slice(Math.floor(completed.length / 2));
      
      const firstAvg = firstHalf.length > 0 
        ? firstHalf.reduce((acc, s) => acc + ((s as any)[skill] || 0), 0) / firstHalf.length 
        : 0;
      const secondAvg = secondHalf.length > 0
        ? secondHalf.reduce((acc, s) => acc + ((s as any)[skill] || 0), 0) / secondHalf.length
        : 0;
      
      const improvement = secondAvg - firstAvg;
      if (improvement > maxImprovement) {
        maxImprovement = improvement;
        bestSkill = skill;
      }
    });

    // Only return a skill if there's actual improvement, otherwise return N/A
    if (bestSkill && maxImprovement > 0) {
      return skillNames[bestSkill as keyof typeof skillNames]?.[lang as 'fr' | 'en'] || t_('N/A', 'N/A');
    }
    
    // If no improvement, return the skill with highest average score (but only if we have valid scores)
    if (completed.length > 0) {
      let maxScore = -1;
      let highestSkill: string | null = null;
      skills.forEach(skill => {
        const avg = completed.reduce((acc, s) => acc + ((s as any)[skill] || 0), 0) / completed.length;
        if (avg > maxScore && avg > 0) {
          maxScore = avg;
          highestSkill = skill;
        }
      });
      // Only return a skill if we found one with a valid score
      if (highestSkill && maxScore >= 0) {
        return skillNames[highestSkill as keyof typeof skillNames]?.[lang as 'fr' | 'en'] || t_('N/A', 'N/A');
      }
    }
    
    return t_('N/A', 'N/A');
  };

  const getVoiceLabel = (simulation: VoiceSimulation) => {
    const voiceName = simulation.questionsData?.voiceName;
    if (voiceName) return voiceName;
    
    if (simulation.voicePreference === 'MALE') {
      return t_('Voix Homme', 'Male Voice');
    } else if (simulation.voicePreference === 'FEMALE') {
      return t_('Voix Femme', 'Female Voice');
    }
    return t_('Non spécifiée', 'Not specified');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-foreground">{t_('Chargement des statistiques...', 'Loading usage analytics...')}</p>
        </div>
      </div>
    );
  }

  const completedSessions = simulations.filter(s => s.status === 'COMPLETED').length;
  const progressPercentage = monthlyData.limit > 0
    ? Math.min((monthlyData.monthlyCount / monthlyData.limit) * 100, 100)
    : 0;
  const daysUntilReset = getDaysUntilReset();
  const averageScore = getAverageScore();
  const totalPracticeTime = getTotalPracticeTime();
  const improvedSkill = getMostImprovedSkill();
  const completedThisMonth = getSessionsCompletedThisMonth();

  const recentSimulations = simulations
    .filter((sim) => {
      const scheduledDate = sim.scheduledDate ? new Date(sim.scheduledDate) : null;
      const createdDate = sim.createdAt ? new Date(sim.createdAt) : null;
      return (scheduledDate && !isNaN(scheduledDate.getTime())) || (createdDate && !isNaN(createdDate.getTime()));
    })
    .slice(0, 8);

  return (
    <div className="min-h-screen bg-background">
      <SimulationHeader currentPage="usage" />

      <main className="max-w-6xl mx-auto px-6 lg:px-10 pt-8 pb-12" style={{ marginTop: '100px' }}>
        <div className="flex flex-col gap-10">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-[#27AE60]">{t_("Aperçu de l'utilisation", "Usage Overview")}</h1>
            <p className="text-muted-foreground mt-2">{t_("Consultez vos statistiques et votre progression", "View your statistics and progress")}</p>
          </div>
	          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 mb-10">
	            <Card className="border border-muted/50 shadow-sm">
	              <CardContent className="pt-6">
	                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_("Utilisées", "Used")}</p>
	                <p className="text-4xl font-semibold text-foreground mt-2">
	                  {monthlyData.monthlyCount}/{monthlyData.limit > 0 ? monthlyData.limit : '—'}
	                </p>
	                <div className="mt-4 h-2 rounded-full bg-muted">
	                  <div className="h-full rounded-full bg-[#2ECC71]" style={{ width: `${progressPercentage}%` }} />
	                </div>
                <p className="text-sm text-muted-foreground mt-2">{t_("Ce mois", "This month")}</p>
              </CardContent>
            </Card>
            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_("Restantes", "Remaining")}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{monthlyData.remaining}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_("Quota mensuel", "Monthly quota")}</p>
              </CardContent>
            </Card>
            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_("Jours", "Days")}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{daysUntilReset ?? '—'}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_("Avant réinitialisation", "Until reset")}</p>
              </CardContent>
            </Card>
            <Card className="border border-muted/50 shadow-sm">
              <CardContent className="pt-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t_("Sessions", "Sessions")}</p>
                <p className="text-4xl font-semibold text-foreground mt-2">{completedSessions}</p>
                <p className="text-sm text-muted-foreground mt-1">{t_("Terminé toutes périodes", "All-time completed")}</p>
              </CardContent>
            </Card>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t_("Performance moyenne", "Average performance")}</p>
                  <p className="text-4xl font-semibold text-foreground mt-2">{averageScore}%</p>
                </div>
                <div className="size-12 rounded-2xl bg-[#2ECC71]/10 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-[#2ECC71]" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                {t_("Basé sur vos sessions complétées avec notation.", "Based on your completed rated sessions.")}
              </p>
            </Card>
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-[#2ECC71]/10 flex items-center justify-center">
                  <Timer className="w-6 h-6 text-[#2ECC71]" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t_("Temps de pratique", "Practice time")}</p>
                  <p className="text-4xl font-semibold text-foreground">{totalPracticeTime} {t_("min", "min")}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                {t_("Votre compétence la plus dynamique :", "Your most dynamic skill:")} <span className="text-foreground font-medium">{improvedSkill}</span>
              </p>
            </Card>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
            <Card className="lg:col-span-2 p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">{t_("Historique", "History")}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{t_("Vos dernières simulations", "Recent simulations")}</p>
                </div>
              </div>
              {recentSimulations.length === 0 ? (
                <div className="h-44 rounded-2xl border border-dashed border-muted flex items-center justify-center text-muted-foreground">
                  {t_("Aucune simulation enregistrée.", "No simulations recorded yet.")}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {recentSimulations.map((simulation) => {
                    const dateStr = simulation.scheduledDate || simulation.createdAt;
                    const date = dateStr ? new Date(dateStr) : new Date();
                    const formattedDate = date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                      day: 'numeric', month: 'short', year: 'numeric'
                    });
                    const formattedTime = simulation.scheduledDate
                      ? date.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', { hour: '2-digit', minute: '2-digit' })
                      : '';
                    const isCompleted = simulation.status === 'COMPLETED';
                    const durationMinutes = Math.floor((simulation.duration || 0) / 60);

                    return (
                      <div key={simulation.id} className="rounded-xl border border-muted/40 bg-muted/10 px-4 py-3 flex flex-wrap items-center gap-4 hover:bg-muted/20 transition">
                        <div className="flex items-center gap-3 min-w-[140px]">
                          <CalendarIcon className="w-4 h-4 text-[#2ECC71]" />
                          <div>
                            <p className="font-semibold text-foreground">{formattedDate}</p>
                            {formattedTime && <p className="text-xs text-muted-foreground">{formattedTime}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground min-w-[140px]">
                          <Mic className="w-4 h-4" />
                          {getVoiceLabel(simulation)}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Timer className="w-4 h-4" />
                          {durationMinutes} {t_('min', 'min')}
                        </div>
                        <div className="ml-auto flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            isCompleted 
                              ? 'bg-[#2ECC71]/20 text-[#27AE60] border border-[#2ECC71]/30'
                              : 'bg-muted text-muted-foreground border border-muted'
                          }`}>
                            {simulation.status === 'SCHEDULED' ? t_("Programmée", "Scheduled") :
                             simulation.status === 'ACTIVE' ? t_("Active", "Active") :
                             simulation.status === 'CANCELLED' ? t_("Annulée", "Cancelled") :
                             simulation.status === 'EXPIRED' ? t_("Expirée", "Expired") :
                             t_("Terminée", "Completed")}
                          </span>
                          <div className="text-right">
                            <p className="text-lg font-semibold text-foreground">{simulation.overallScore ? `${Math.round(simulation.overallScore)}%` : '--'}</p>
                            <p className="text-xs text-muted-foreground">{t_("Score", "Score")}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <div>
                <h3 className="text-xl font-semibold text-foreground mb-2">{t_("Abonnement", "Subscription")}</h3>
                <p className="text-sm text-muted-foreground">{t_("Statut actuel", "Current status")}: <span className="font-semibold text-foreground">{monthlyData.subscriptionTier}</span></p>
              </div>
              <div className="rounded-xl border border-muted/40 bg-muted/10 p-4 mt-4">
                <p className="text-sm text-muted-foreground">{t_("Taux de consommation", "Consumption rate")}</p>
                <p className="text-3xl font-semibold text-foreground mt-2">{Math.round(progressPercentage)}%</p>
                <p className="text-xs text-muted-foreground mt-2">{t_("Sur le cycle en cours", "On the current cycle")}</p>
              </div>
              <div className="space-y-3 text-sm text-muted-foreground mt-4">
                <p>
                  {t_("Prochain renouvellement dans", "Next renewal in")}{' '}
                  <span className="text-foreground font-medium">
                    {daysUntilReset ?? '—'} {t_("jours", "days")}
                  </span>
                </p>
                <p>{t_("Sessions complétées ce mois", "Sessions completed this month")}: <span className="text-foreground font-medium">{completedThisMonth}</span></p>
              </div>
            </Card>
          </section>

          {simulations.filter(s => s.status === 'COMPLETED' && s.overallScore).length > 0 && (
            <section className="mb-10">
              <Card className="p-6">
                <div className="flex flex-col gap-2 mb-6">
                  <h2 className="text-xl font-semibold text-foreground">{t_("Indicateurs de performance", "Performance indicators")}</h2>
                  <p className="text-sm text-muted-foreground">{t_("Tendances", "Trends")}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="rounded-xl border border-muted/40 bg-muted/10 p-5">
                    <p className="text-sm text-muted-foreground">{t_("Score moyen", "Average score")}</p>
                    <p className="text-4xl font-semibold text-foreground mt-2">{averageScore}%</p>
                  </div>
                  <div className="rounded-xl border border-muted/40 bg-muted/10 p-5">
                    <p className="text-sm text-muted-foreground">{t_("Heures de pratique", "Practice hours")}</p>
                    <p className="text-4xl font-semibold text-foreground mt-2">{totalPracticeTime}</p>
                  </div>
                  <div className="rounded-xl border border-muted/40 bg-muted/10 p-5">
                    <p className="text-sm text-muted-foreground">{t_("Compétence en hausse", "Rising skill")}</p>
                    <p className="text-2xl font-semibold text-foreground mt-2">{improvedSkill}</p>
                  </div>
                </div>
              </Card>
            </section>
          )}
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

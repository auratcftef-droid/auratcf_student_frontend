'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { SimulationHeader } from '@/components/SimulationHeader';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import {
  CheckCircle,
  Headphones,
  Pause,
  Play,
  Volume2,
} from 'lucide-react';

const AVATAR_MAP: Record<string, { avatar: string; flag: string }> = {
  france_male_1:   { avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\uddeb\ud83c\uddf7' },
  france_male_2:   { avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\uddeb\ud83c\uddf7' },
  france_female_1: { avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\uddeb\ud83c\uddf7' },
  quebec_male_1:   { avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\udde8\ud83c\udde6' },
  quebec_male_2:   { avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\udde8\ud83c\udde6' },
  quebec_female_1: { avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\udde8\ud83c\udde6' },
  belgium_male_1:  { avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\udde7\ud83c\uddea' },
  belgium_female_1:{ avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=faces', flag: '\ud83c\udde7\ud83c\uddea' },
};

interface VoiceOption {
  id: string;
  name: string;
  gender: 'MALE' | 'FEMALE';
  accent: 'FRANCE' | 'QUEBEC' | 'BELGIUM';
  description?: string;
  voiceId?: string;
  quality?: 'HIGH' | 'MEDIUM' | 'LOW';
}

function ImmigrationVoicePageContent() {
  useSharedData();
  const { lang } = useLanguage();
  const router = useRouter();
  const t_ = (fr: string, en: string) => (lang === 'fr' ? fr : en);

  const [availableVoices, setAvailableVoices] = useState<VoiceOption[]>([]);
  const [filteredVoices, setFilteredVoices] = useState<VoiceOption[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [genderFilter, setGenderFilter] = useState<string>('TOUS');
  const [accentFilter, setAccentFilter] = useState<string>('TOUS');
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const [loadingPreview, setLoadingPreview] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem('voicePreference');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.voiceId) setSelectedVoice(parsed.voiceId);
      }
    } catch { }

    fetchAvailableVoices();
    return () => {
      audioRefs.current.forEach((audio) => { audio.pause(); audio.currentTime = 0; });
      audioRefs.current.clear();
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (availableVoices.length === 0) return;
    let filtered = [...availableVoices];
    if (accentFilter !== 'TOUS') filtered = filtered.filter(v => v.accent === accentFilter);
    if (genderFilter !== 'TOUS') filtered = filtered.filter(v => v.gender === genderFilter);
    setFilteredVoices(filtered);
  }, [accentFilter, genderFilter, availableVoices]);

  const fetchAvailableVoices = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/voice-simulation/voices');
      if (response.success && response.data) {
        setAvailableVoices((Array.isArray(response.data) ? response.data : []) as VoiceOption[]);
      } else {
        setAvailableVoices([]);
        setFilteredVoices([]);
      }
    } catch (error) {
      console.error('Error fetching voices:', error);
      toast.error(t_('Erreur lors du chargement des voix', 'Error loading voices'));
    } finally {
      setLoading(false);
    }
  };

  const handleVoicePreview = async (voiceId: string) => {
    audioRefs.current.forEach((audio, id) => {
      if (id !== voiceId && !audio.paused) { audio.pause(); audio.currentTime = 0; }
    });
    const currentAudio = audioRefs.current.get(voiceId);
    if (currentAudio && !currentAudio.paused) {
      currentAudio.pause(); currentAudio.currentTime = 0; setPlayingVoice(null); return;
    }
    try {
      setLoadingPreview(prev => new Set(prev).add(voiceId));
      setPlayingVoice(voiceId);
      const response = await apiClient.post('/voice-simulation/preview', { voiceId });
      if (response.success && response.data) {
        const data = response.data as any;
        if (data.useBrowserTTS) {
          const voice = availableVoices.find(v => v.id === voiceId);
          const utterance = new SpeechSynthesisUtterance(data.previewText || 'Bonjour, je suis votre agent.');
          utterance.lang = 'fr-FR';
          utterance.pitch = voice?.gender === 'MALE' ? 0.8 : 1.2;
          utterance.rate = 1.0;
          utterance.onend = () => setPlayingVoice(null);
          window.speechSynthesis.speak(utterance);
          return;
        }
        const audioSrc = data.audioBase64.startsWith('data:') ? data.audioBase64 : `data:audio/mpeg;base64,${data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audioRefs.current.set(voiceId, audio);
        audio.onended = () => setPlayingVoice(null);
        await audio.play();
      }
    } catch (error) {
      console.error('Error generating preview:', error);
      setPlayingVoice(null);
    } finally {
      setLoadingPreview(prev => { const next = new Set(prev); next.delete(voiceId); return next; });
    }
  };

  const handleSave = () => {
    if (!selectedVoice) { toast.error(t_('Choisissez un agent', 'Choose an agent')); return; }
    try {
      const voice = availableVoices.find(v => v.id === selectedVoice);
      localStorage.setItem('voicePreference', JSON.stringify({ voiceId: selectedVoice, voiceName: voice?.name, gender: voice?.gender, accent: voice?.accent }));
      toast.success(t_('Préférence enregistrée', 'Preference saved'));
      router.push('/immigration-simulations');
    } catch { toast.error(t_("Impossible d'enregistrer", 'Could not save')); }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <SimulationHeader currentPage="voice" type="immigration" />

      <div className="px-4 md:px-10 lg:px-20 xl:px-40 flex flex-1 justify-center py-5">
        <div className="flex flex-col w-full max-w-[960px] flex-1">

          <div className="flex flex-wrap justify-between gap-3 p-4 items-center my-8 md:my-12">
            <div className="flex w-full flex-col gap-3 text-center">
              <h1 className="text-transparent bg-clip-text bg-gradient-to-r from-[#D71920] to-[#b91218] text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-[-0.033em]">
                {t_('Agents & Voix', 'Agents & Voices')}
              </h1>
              <p className="text-muted-foreground text-sm font-normal leading-normal max-w-xl mx-auto">
                {t_(
                  "Choisissez l'agent pour vos entretiens d'immigration. La préférence est retenue lors des réservations.",
                  'Choose the agent for your immigration interviews. Your preference is saved for bookings.'
                )}
              </p>
            </div>
          </div>

          <div className="bg-white/5 dark:bg-white/5 backdrop-blur-2xl rounded-xl p-4 sm:p-6 mb-8 border border-white/10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-black dark:text-white pb-2">{t_('Accent', 'Accent')}</label>
                <Select value={accentFilter} onValueChange={setAccentFilter}>
                  <SelectTrigger className="h-12 rounded-lg border border-white/20 bg-white/5 focus:border-[#D71920]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TOUS">{t_('Tous', 'All')}</SelectItem>
                    <SelectItem value="FRANCE">🇫🇷 {t_('France', 'France')}</SelectItem>
                    <SelectItem value="QUEBEC">🇨🇦 {t_('Québec', 'Quebec')}</SelectItem>
                    <SelectItem value="BELGIUM">🇧🇪 {t_('Belgique', 'Belgium')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-black dark:text-white pb-2">{t_('Genre', 'Gender')}</label>
                <Select value={genderFilter} onValueChange={setGenderFilter}>
                  <SelectTrigger className="h-12 rounded-lg border border-white/20 bg-white/5 focus:border-[#D71920]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TOUS">{t_('Tous', 'All')}</SelectItem>
                    <SelectItem value="MALE">{t_('Masculin', 'Male')}</SelectItem>
                    <SelectItem value="FEMALE">{t_('Féminin', 'Female')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleSave}
                disabled={!selectedVoice}
                className="h-12 bg-[#D71920] hover:bg-[#b91218] text-white font-bold rounded-lg"
              >
                {t_('Enregistrer et continuer', 'Save & continue')}
              </Button>
            </div>
          </div>

          <h2 className="text-black dark:text-white text-lg font-bold leading-tight tracking-[-0.015em] px-4 pb-3 pt-2">
            {t_('Agents disponibles', 'Available agents')} ({filteredVoices.length})
          </h2>

          {loading ? (
            <div className="py-20 text-center">
              <div className="w-8 h-8 border-4 border-[#D71920]/20 border-t-[#D71920] rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">{t_('Chargement...', 'Loading...')}</p>
            </div>
          ) : (
            <div className="space-y-3 p-4">
              {filteredVoices.map((voice) => {
                const isSelected = selectedVoice === voice.id;
                const isPlaying = playingVoice === voice.id;
                const isPreviewLoading = loadingPreview.has(voice.id);
                const meta = AVATAR_MAP[voice.id] || { avatar: '', flag: '🌍' };
                const genderLabel = voice.gender === 'MALE' ? t_('Masculin', 'Male') : t_('Féminin', 'Female');
                return (
                  <motion.div
                    key={voice.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedVoice(isSelected ? '' : voice.id);
                      if (!isSelected) {
                        try { localStorage.setItem('voicePreference', JSON.stringify({ voiceId: voice.id })); } catch { }
                      }
                    }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedVoice(isSelected ? '' : voice.id); } }}
                    className={`grid grid-cols-[auto,1fr,auto] items-center gap-4 rounded-3xl border p-4 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D71920] ${
                      isSelected
                        ? 'bg-white shadow-lg shadow-[#D71920]/20 border-[#D71920]'
                        : 'bg-white/80 dark:bg-slate-900/80 border-white/30 hover:border-[#D71920]/50 hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="relative">
                      <div
                        className="size-16 rounded-3xl bg-cover bg-center ring-4 ring-white shadow-lg"
                        style={{ backgroundImage: meta.avatar ? `url(${meta.avatar})` : undefined, backgroundColor: '#D71920' }}
                      />
                      <div className="absolute -bottom-1 -right-1 rounded-full bg-white px-2 text-base shadow">{meta.flag}</div>
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-lg font-semibold text-black dark:text-white truncate">{voice.name}</p>
                        {isSelected && (
                          <Badge className="bg-[#D71920]/15 text-[#D71920] border-[#D71920]/40">
                            {t_('Sélectionné', 'Selected')}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                        <Badge variant="secondary" className="bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-200">
                          {voice.accent}
                        </Badge>
                        <span className="text-xs font-semibold uppercase tracking-wide">{genderLabel}</span>
                        <span className="text-xs text-muted-foreground">{voice.description || t_('Agent certifié immigration', 'Certified immigration agent')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        onClick={e => { e.stopPropagation(); handleVoicePreview(voice.id); }}
                        disabled={isPreviewLoading}
                        className={`flex items-center justify-center size-11 rounded-full border transition-all ${
                          isSelected
                            ? 'border-transparent bg-[#D71920] text-white shadow-inner'
                            : 'border-white/60 bg-white/70 text-slate-600 hover:border-[#D71920]/60 hover:text-[#D71920]'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        {isPreviewLoading ? (
                          <div className="w-5 h-5 border-2 border-current/20 border-t-current rounded-full animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="w-5 h-5" />
                        ) : (
                          <Volume2 className="w-5 h-5" />
                        )}
                      </button>
                      {isSelected && (
                        <div className="flex items-center justify-center size-11 rounded-full bg-[#D71920]/15 text-[#D71920] border border-[#D71920]/30">
                          <CheckCircle className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              {filteredVoices.length === 0 && (
                <div className="py-12 text-center">
                  <Volume2 className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">{t_('Aucun agent pour ces filtres', 'No agents for these filters')}</p>
                </div>
              )}
            </div>
          )}

          <div className="bg-white/5 dark:bg-white/5 backdrop-blur-2xl rounded-xl p-4 sm:p-6 my-8 border border-white/10">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#D71920]/20 flex items-center justify-center">
                <Headphones className="w-5 h-5 text-[#D71920]" />
              </div>
              <div>
                <h3 className="text-black dark:text-white text-sm font-bold">{t_('Conseil', 'Tip')}</h3>
                <p className="text-muted-foreground text-xs mt-1">
                  {t_(
                    'Pour un entretien réaliste, choisissez un accent proche de votre destination. Cliquez sur le bouton audio pour écouter un aperçu avant de choisir.',
                    'For a realistic interview, choose an accent matching your destination. Click the audio button to hear a preview before choosing.'
                  )}
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default function ImmigrationVoicePage() {
  return (
    <SharedDataProvider>
      <ImmigrationVoicePageContent />
    </SharedDataProvider>
  );
}

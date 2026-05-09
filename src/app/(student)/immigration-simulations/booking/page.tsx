'use client';

import React, { useState, useEffect, useRef } from 'react';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Plane,
  Globe,
  CalendarIcon,
  Clock,
  CheckCircle,
  AlertTriangle,
  Info,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  Mic,
  Volume2,
  Search,
  X,
  Edit,
  Trash2,
  BookOpen,
  GraduationCap,
  Briefcase,
  Home,
  MapPin,
  Zap,
  Sparkles,
  CalendarClock
} from 'lucide-react';
import { SimulationHeader } from '@/components/SimulationHeader';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { apiClient } from '@/lib/api-client';

interface BookingSlot {
  id: string;
  date: string;
  time: string;
  available: boolean;
  duration: number;
}

interface VoiceOption {
  id: string;
  name: string;
  gender: 'MALE' | 'FEMALE';
  accent: 'FRANCE' | 'QUEBEC' | 'BELGIUM';
  description?: string;
  voiceId?: string;
  sampleUrl?: string;
  avatar?: string;
  flag?: string;
}

interface ImmigrationSimulation {
  id: string;
  scheduledDate: string | null;
  country: string;
  immigrationType: string;
  displayImmigrationType?: string;
  voicePreference: string;
  questionsData?: any;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'IN_PROGRESS';
  overallScore?: number;
  finalScore?: number | null;
  feedback?: string;
  duration: number;
  createdAt: string;
}

function QuestionsPageContent() {
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const router = useRouter();
  
  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  // Configuration state
  const [selectedCountry, setSelectedCountry] = useState<string>(''); // CANADA, FRANCE, BELGIUM
  const [selectedTopic, setSelectedTopic] = useState<string>('immigration'); // immigration, school, work, relocation
  const [voicePreference, setVoicePreference] = useState<string>(''); // Store voice ID like 'france_male_1'
  
  // Booking state
  const [bookingType, setBookingType] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<BookingSlot[]>([]);
  const [bookings, setBookings] = useState<ImmigrationSimulation[]>([]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<ImmigrationSimulation | null>(null);
  
  // Data state
  const [availableVoices, setAvailableVoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all-statuses');
  const [filterVoice, setFilterVoice] = useState<string>('all-voices');
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  
  // Calendar navigation
  const [calendarMonth, setCalendarMonth] = useState(selectedDate || new Date());

  // Hero images with travel theme
  const heroImages = [
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1920&h=1080&fit=crop&q=80", // Travel/airport
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&h=1080&fit=crop&q=80", // Beach/travel
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1920&h=1080&fit=crop&q=80", // Travel/road
    "https://images.unsplash.com/photo-1501785888041-af3ba6f60060?w=1920&h=1080&fit=crop&q=80"  // Map/planning
  ];
  const [heroIndex, setHeroIndex] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [heroImages.length]);

  const countries = [
    { code: 'CANADA', name: t_('Canada', 'Canada'), flag: '🇨🇦' },
    { code: 'FRANCE', name: t_('France', 'France'), flag: '🇫🇷' },
    { code: 'BELGIUM', name: t_('Belgique', 'Belgium'), flag: '🇧🇪' }
  ];

  const topics = [
    { code: 'immigration', name: t_('Immigration générale', 'General Immigration'), icon: Plane, desc: t_('Questions générales sur l\'immigration', 'General immigration questions') },
    { code: 'school', name: t_('École / Études', 'School / Studies'), icon: GraduationCap, desc: t_('Immigration pour études', 'Immigration for studies') },
    { code: 'work', name: t_('Travail / Professionnel', 'Work / Professional'), icon: Briefcase, desc: t_('Immigration pour travail', 'Immigration for work') },
    { code: 'relocation', name: t_('Déménagement / Famille', 'Relocation / Family'), icon: Home, desc: t_('Immigration pour regroupement familial', 'Immigration for family reunification') }
  ];

  // All 8 voices with profile images and flags (matching voice simulation booking page)
  const allVoices = [
    {
      id: 'france_male_1',
      name: 'Pierre',
      gender: 'MALE',
      accent: 'FRANCE',
      flag: '🇫🇷',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix masculine française professionnelle'
    },
    {
      id: 'france_male_2',
      name: 'Antoine',
      gender: 'MALE',
      accent: 'FRANCE',
      flag: '🇫🇷',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix masculine française claire'
    },
    {
      id: 'france_female_1',
      name: 'Marie',
      gender: 'FEMALE',
      accent: 'FRANCE',
      flag: '🇫🇷',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix féminine française élégante'
    },
    {
      id: 'quebec_male_1',
      name: 'Jean-Baptiste',
      gender: 'MALE',
      accent: 'QUEBEC',
      flag: '🇨🇦',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix masculine québécoise authentique'
    },
    {
      id: 'quebec_male_2',
      name: 'François',
      gender: 'MALE',
      accent: 'QUEBEC',
      flag: '🇨🇦',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix masculine québécoise expressive'
    },
    {
      id: 'quebec_female_1',
      name: 'Céline',
      gender: 'FEMALE',
      accent: 'QUEBEC',
      flag: '🇨🇦',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix féminine québécoise chaleureuse'
    },
    {
      id: 'belgium_male_1',
      name: 'Thomas',
      gender: 'MALE',
      accent: 'BELGIUM',
      flag: '🇧🇪',
      avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix masculine belge professionnelle'
    },
    {
      id: 'belgium_female_1',
      name: 'Sophie',
      gender: 'FEMALE',
      accent: 'BELGIUM',
      flag: '🇧🇪',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=faces',
      description: 'Voix féminine belge élégante'
    }
  ];
  
  // Merge backend voices with allVoices data
  const voicesWithDetails = availableVoices.length > 0 
    ? availableVoices.map((voice: any) => {
        const voiceDetail = allVoices.find((v: any) => v.id === voice.id);
        if (voiceDetail) {
          const merged = { ...voiceDetail, ...voice };
          merged.voiceId = voice.voiceId || merged.voiceId;
          return merged;
        }
        return voice;
      })
    : allVoices.map((voice: any) => {
        const voiceIdMap: Record<string, string> = {
          'france_male_1': 'pNInz6obpgDQGcFmaJgB',
          'france_male_2': 'VR6AewLTigWG4xSOukaG',
          'france_female_1': 'EXAVITQu4vr4xnSDxMaL',
          'quebec_male_1': 'cjVigY5qzO86Huf0OWal',
          'quebec_male_2': 'JBFqnCBsd6RMkjVDRZzb',
          'quebec_female_1': 'FGY2WhTYpPnrIDTdsKH5',
          'belgium_male_1': 'CwhRBWXzGAHq8TQ4Fs17',
          'belgium_female_1': 'XB0fDUnXU5powFXDhCwa'
        };
        return { ...voice, voiceId: voiceIdMap[voice.id] || '' };
      });

  useEffect(() => {
    fetchBookings();
  }, []);

  useEffect(() => {
      generateAvailableSlots();
  }, [selectedDate]);

  useEffect(() => {
    fetchAvailableVoices();
    loadVoicePreference();
    
    // Cleanup audio refs on unmount
    return () => {
      audioRefs.current.forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      audioRefs.current.clear();
      window.speechSynthesis.cancel();
    };
  }, []);

  // Refresh slots every minute if today is selected
  useEffect(() => {
    if (!selectedDate) return;
    
    const today = new Date();
    const selectedDateOnly = new Date(selectedDate);
    selectedDateOnly.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const isToday = selectedDateOnly.getTime() === today.getTime();
    
    if (isToday) {
      const interval = setInterval(() => {
        generateAvailableSlots();
      }, 60000);
      
      return () => clearInterval(interval);
    }
  }, [selectedDate]);

  // Sync calendar month with selected date
  useEffect(() => {
    if (selectedDate) {
      setCalendarMonth(selectedDate);
    }
  }, [selectedDate]);

  const loadVoicePreference = async () => {
    try {
      const savedPreference = localStorage.getItem('voicePreference');
      if (savedPreference) {
        try {
          const saved = JSON.parse(savedPreference);
          if (saved.voiceId) {
            setVoicePreference(saved.voiceId);
            return;
          }
        } catch (e) {
          console.error('Error parsing saved preference:', e);
        }
      }
      
      try {
        const response = await apiClient.get('/users/preferences/voice');
        if (response.success && response.data) {
          const voiceData = response.data as any;
          if (voiceData.voiceId) {
            setVoicePreference(voiceData.voiceId);
            localStorage.setItem('voicePreference', JSON.stringify(voiceData));
          }
        }
      } catch (backendError) {
        console.warn('Could not load voice preference from backend:', backendError);
      }
    } catch (error) {
      console.error('Error loading voice preference:', error);
    }
  };

  const fetchAvailableVoices = async () => {
    try {
      setLoadingVoices(true);
      const response = await apiClient.get('/voice-simulation/voices');
      if (response.success && response.data) {
        const voicesData = Array.isArray(response.data) ? response.data : [];
        setAvailableVoices(voicesData);
      }
    } catch (error) {
      console.error('Error fetching voices:', error);
    } finally {
      setLoadingVoices(false);
      setLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/immigration-simulation/history');
      if (response.success && response.data) {
        const bookingsData = Array.isArray(response.data) ? response.data : [];
        // DEBUG: Log first booking to see what fields are present
        if (bookingsData.length > 0) {
          console.log('📋 First booking data:', {
            id: bookingsData[0].id,
            immigrationType: bookingsData[0].immigrationType,
            displayImmigrationType: bookingsData[0].displayImmigrationType,
            voicePreference: bookingsData[0].voicePreference,
            category: bookingsData[0].category
          });
        }
        setBookings(bookingsData);
      }
    } catch (error) {
      console.error('Error fetching bookings:', error);
      toast.error(t_('Erreur lors du chargement des réservations', 'Error loading bookings'));
    } finally {
      setLoading(false);
    }
  };

  const generateAvailableSlots = () => {
    if (!selectedDate) return;
    
    const slots: BookingSlot[] = [];
    const date = selectedDate.toISOString().split('T')[0];
    
    const today = new Date();
    const selectedDateOnly = new Date(selectedDate);
    selectedDateOnly.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const isToday = selectedDateOnly.getTime() === today.getTime();
    
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTimeInMinutes = currentHour * 60 + currentMinute;
    
    // Generate time slots - 9 AM to 7:00 PM
    for (let hour = 9; hour <= 19; hour++) {
      const maxMinute = hour === 19 ? 0 : 60;
      for (let minute = 0; minute < maxMinute; minute += 30) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        const slotTimeInMinutes = hour * 60 + minute;
        
        const isAvailable = !isToday || slotTimeInMinutes > currentTimeInMinutes;
        
        slots.push({
          id: `${date}-${timeString}`,
          date,
          time: timeString,
          available: isAvailable,
          duration: 5
        });
      }
    }
    
    setAvailableSlots(slots);
  };

  // Voice preview handler (matching booking page)
  const handlePreviewVoice = async (voiceId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    // Stop any currently playing audio
    audioRefs.current.forEach((audio, id) => {
      if (id !== voiceId) {
        audio.pause();
        audio.currentTime = 0;
      }
    });

    // If already playing this voice, stop it
    if (playingVoice === voiceId) {
      const audio = audioRefs.current.get(voiceId);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      setPlayingVoice(null);
      }
      window.speechSynthesis.cancel();
      return;
    }

      setLoadingPreview(prev => new Set(prev).add(voiceId));
    setPlayingVoice(voiceId);

    try {
      const response = await apiClient.post('/voice-simulation/preview', { voiceId });
      
      if (response.success && response.data) {
        const data = response.data as any;
        const { audioBase64, previewText, useBrowserTTS, error } = data;

        if (audioBase64 && !useBrowserTTS) {
          const audioSrc = audioBase64.startsWith('data:') ? audioBase64 : `data:audio/mpeg;base64,${audioBase64}`;
          const audio = new Audio(audioSrc);
          audioRefs.current.set(voiceId, audio);
          
          audio.onended = () => {
            setPlayingVoice(null);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          };

          audio.onerror = () => {
            // Fallback to browser TTS
            const previewText = t_('Bonjour, je suis votre agent d\'immigration. Prêt à commencer votre entretien ?', 'Hello, I am your immigration officer. Ready to start your interview?');
            const utterance = new SpeechSynthesisUtterance(previewText);
            utterance.lang = 'fr-FR';
            utterance.rate = 1.0;
            
            const voices = window.speechSynthesis.getVoices();
            const frenchVoice = voices.find(v => v.lang.startsWith('fr')) || voices.find(v => v.lang.includes('FR'));
            if (frenchVoice) {
              utterance.voice = frenchVoice;
            }
            
            utterance.onend = () => {
            setPlayingVoice(null);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          };

            window.speechSynthesis.speak(utterance);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          };

          try {
          await audio.play();
          } catch (playError) {
          // Fallback to browser TTS
            const previewText = t_('Bonjour, je suis votre agent d\'immigration. Prêt à commencer votre entretien ?', 'Hello, I am your immigration officer. Ready to start your interview?');
          const utterance = new SpeechSynthesisUtterance(previewText);
          utterance.lang = 'fr-FR';
          utterance.rate = 1.0;
          
          const voices = window.speechSynthesis.getVoices();
          const frenchVoice = voices.find(v => v.lang.startsWith('fr')) || voices.find(v => v.lang.includes('FR'));
          if (frenchVoice) {
            utterance.voice = frenchVoice;
          }

          utterance.onend = () => {
            setPlayingVoice(null);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          };

            window.speechSynthesis.speak(utterance);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          }
        } else {
          // Fallback to browser TTS
          const previewText = t_('Bonjour, je suis votre agent d\'immigration. Prêt à commencer votre entretien ?', 'Hello, I am your immigration officer. Ready to start your interview?');
          const utterance = new SpeechSynthesisUtterance(previewText);
          utterance.lang = 'fr-FR';
          utterance.rate = 1.0;
          const voice = (voicesWithDetails || availableVoices).find((v: any) => v.id === voiceId);
          utterance.pitch = voice?.gender === 'MALE' ? 0.8 : 1.2;
          
          const voices = window.speechSynthesis.getVoices();
          const frenchVoice = voices.find(v => v.lang.startsWith('fr')) || voices.find(v => v.lang.includes('FR'));
          if (frenchVoice) {
            utterance.voice = frenchVoice;
          }
          
          utterance.onend = () => {
            setPlayingVoice(null);
            setLoadingPreview(prev => {
              const newSet = new Set(prev);
              newSet.delete(voiceId);
              return newSet;
            });
          };

          window.speechSynthesis.speak(utterance);
          setLoadingPreview(prev => {
            const newSet = new Set(prev);
            newSet.delete(voiceId);
            return newSet;
          });
        }
      }
    } catch (error: any) {
      const is401Error = error?.response?.status === 401 || error?.message?.includes('401');
      
      if (!is401Error) {
        console.error('Error previewing voice:', error);
      }
      
      // Silently fall back to browser TTS
      const previewText = t_('Bonjour, je suis votre agent d\'immigration. Prêt à commencer votre entretien ?', 'Hello, I am your immigration officer. Ready to start your interview?');
      const utterance = new SpeechSynthesisUtterance(previewText);
      utterance.lang = 'fr-FR';
      utterance.rate = 1.0;
      
      const voices = window.speechSynthesis.getVoices();
      const frenchVoice = voices.find(v => v.lang.startsWith('fr')) || voices.find(v => v.lang.includes('FR'));
      if (frenchVoice) {
        utterance.voice = frenchVoice;
      }
      
      utterance.onend = () => {
      setPlayingVoice(null);
      setLoadingPreview(prev => {
        const newSet = new Set(prev);
        newSet.delete(voiceId);
        return newSet;
      });
      };
      
      window.speechSynthesis.speak(utterance);
      setLoadingPreview(prev => {
        const newSet = new Set(prev);
        newSet.delete(voiceId);
        return newSet;
      });
    }
  };

  const handleBookSimulation = async () => {
    if (bookingType === 'MANUAL' && (!selectedDate || !selectedTime)) {
      toast.error(t_('Veuillez sélectionner une date et une heure', 'Please select a date and time'));
      return;
    }

    if (!selectedCountry) {
      toast.error(t_('Veuillez sélectionner un pays', 'Please select a country'));
      return;
    }

    if (!selectedTopic) {
      toast.error(t_('Veuillez sélectionner un sujet', 'Please select a topic'));
      return;
    }

    if (!voicePreference) {
      toast.error(t_('Veuillez sélectionner une voix', 'Please select a voice'));
      return;
    }

    setShowBookingModal(true);
  };

  const handleConfirmBooking = async () => {
    try {
      // Validate required fields
      if (!selectedCountry || !selectedTopic) {
        toast.error(t_('Veuillez sélectionner un pays et un type d\'immigration', 'Please select a country and immigration type'));
        return;
      }

      const bookingData: any = {
        bookingType: bookingType === 'AUTO' ? 'AUTO' : 'MANUAL',
        voicePreference: voicePreference || undefined,
        country: selectedCountry.toLowerCase(),
        immigrationType: selectedTopic,
        level: 'B1',
        personalInfo: {},
        questionsData: {
          voiceId: voicePreference,
          country: selectedCountry,
          topic: selectedTopic
        }
      };

      if (bookingType === 'MANUAL' && selectedDate && selectedTime) {
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const dateString = `${year}-${month}-${day}T${selectedTime}:00`;
        const scheduledDateTime = new Date(dateString);
        
        if (scheduledDateTime < new Date()) {
          toast.error(t_('La date et l\'heure sélectionnées sont dans le passé', 'Selected date and time are in the past'));
          return;
        }
        
        bookingData.preferredDates = [scheduledDateTime.toISOString()];
      } else if (bookingType === 'AUTO') {
        bookingData.preferredDates = [];
      }

      console.log('📤 Sending booking request:', bookingData);
      
      const response = await apiClient.post('/immigration-simulation/book', bookingData);
      
      console.log('📥 Booking response received:', {
        success: response.success,
        data: response.data,
        error: (response as any).error,
        message: (response as any).message
      });

      if (response.success) {
        toast.success(
          t_(
            'Simulation réservée avec succès. Un email de confirmation a été envoyé à votre adresse.',
            'Simulation booked successfully. A confirmation email has been sent to your address.'
          ),
          { duration: 5000 }
        );
        setShowBookingModal(false);
        setSelectedDate(new Date());
        setSelectedTime('');
        
        setTimeout(async () => {
          await fetchBookings();
        }, 1000);
      } else {
        console.error('❌ Booking failed - Response details:', {
          response,
          error: (response as any).error,
          message: (response as any).message
        });
        const errorMsg = (response as any).error?.message || (response as any).message || t_('Échec de la réservation', 'Failed to book simulation');
        toast.error(errorMsg);
      }
    } catch (error: any) {
      console.error('❌ Error booking simulation - FULL DETAILS:', {
        error,
        response: error?.response,
        responseData: error?.response?.data,
        errorMessage: error?.response?.data?.error?.message,
        message: error?.response?.data?.message,
        status: error?.response?.status
      });
      
      const errorMsg = error?.response?.data?.error?.message || 
                      error?.response?.data?.message || 
                      error?.message || 
                      t_('Erreur lors de la réservation', 'Failed to book simulation');
      
      console.error('📋 Error message to display:', errorMsg);
      toast.error(errorMsg);
    }
  };

  const handleCancelBooking = async (booking: ImmigrationSimulation) => {
    setSelectedBooking(booking);
    setShowCancelModal(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedBooking) return;

    try {
      const response = await apiClient.delete(`/immigration-simulation/cancel/${selectedBooking.id}`);
      
      if (response.success) {
        toast.success(
          t_('Simulation annulée avec succès. Un email de confirmation d\'annulation a été envoyé.', 'Simulation cancelled successfully. A cancellation confirmation email has been sent.'),
          { duration: 5000 }
        );
        setShowCancelModal(false);
        setSelectedBooking(null);
        fetchBookings();
      } else {
        const errorMessage = (response as any).error?.message || (response as any).message || t_('Échec de l\'annulation', 'Failed to cancel');
        throw new Error(errorMessage);
      }
    } catch (error: any) {
      console.error('❌ Error canceling simulation:', error);
      toast.error(
        error.message || t_('Erreur lors de l\'annulation', 'Error canceling simulation')
      );
      setShowCancelModal(false);
      setSelectedBooking(null);
    }
  };

  const handleRescheduleBooking = async (booking: ImmigrationSimulation) => {
    setSelectedBooking(booking);
    setShowRescheduleModal(true);
  };

  const handleConfirmReschedule = async () => {
    if (!selectedBooking || !selectedDate || !selectedTime) {
      toast.error(t_('Veuillez sélectionner une date et une heure', 'Please select a date and time'));
      return;
    }

    try {
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}T${selectedTime}:00`;
      const newDate = new Date(dateString);
      
      if (newDate < new Date()) {
        toast.error(t_('La date et l\'heure sélectionnées sont dans le passé', 'Selected date and time are in the past'));
        return;
      }

      const response = await apiClient.put(`/immigration-simulation/reschedule/${selectedBooking.id}`, {
        newDate: newDate.toISOString(),
        voicePreference: voicePreference || undefined
      });

      if (response.success) {
        toast.success(
          t_('Simulation reprogrammée avec succès', 'Simulation rescheduled successfully'),
          { duration: 3000 }
        );
        setShowRescheduleModal(false);
        setSelectedBooking(null);
        setSelectedDate(new Date());
        setSelectedTime('');
        await fetchBookings();
      } else {
        const errorMessage = (response as any).error?.message || (response as any).message || t_('Échec de la reprogrammation', 'Failed to reschedule');
        throw new Error(errorMessage);
      }
    } catch (error: any) {
      console.error('❌ Error rescheduling simulation:', error);
      toast.error(
        error.message || t_('Erreur lors de la reprogrammation', 'Error rescheduling simulation')
      );
      setShowRescheduleModal(false);
      setSelectedBooking(null);
    }
  };

  // Filter voices by selected country
  const filteredVoicesByCountry = selectedCountry 
    ? (voicesWithDetails || availableVoices).filter((voice: any) => {
        const countryAccentMap: { [key: string]: string } = {
          'CANADA': 'QUEBEC',
          'FRANCE': 'FRANCE',
          'BELGIUM': 'BELGIUM'
        };
        const countryAccent = countryAccentMap[selectedCountry];
        return countryAccent ? voice.accent === countryAccent : true;
      })
    : (voicesWithDetails || availableVoices);

  // Calendar helpers
  const currentMonth = calendarMonth.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { month: 'long', year: 'numeric' });
  const capitalizedMonth = currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1);
  
  const navigateMonth = (direction: 'prev' | 'next') => {
    const newDate = new Date(calendarMonth);
    if (direction === 'prev') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCalendarMonth(newDate);
  };
  
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };
  
  const calendarDays = getDaysInMonth(calendarMonth);
  const today = new Date();
  const isToday = (day: number) => {
    return day === today.getDate() && 
           calendarMonth.getMonth() === today.getMonth() && 
           calendarMonth.getFullYear() === today.getFullYear();
  };
  const isSelected = (day: number) => {
    if (!selectedDate) return false;
    return day === selectedDate.getDate() && 
           calendarMonth.getMonth() === selectedDate.getMonth() && 
           calendarMonth.getFullYear() === selectedDate.getFullYear();
  };
  const isPast = (day: number) => {
    const checkDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate < today;
  };

  const statusMeta: Record<ImmigrationSimulation['status'], { label: string; badge: string; dot: string }> = {
    SCHEDULED: { label: t_("Programmée", "Scheduled"), badge: 'bg-emerald-500/10 text-emerald-600', dot: 'bg-emerald-400' },
    ACTIVE: { label: t_("Active", "Active"), badge: 'bg-yellow-500/10 text-yellow-600', dot: 'bg-yellow-400' },
    COMPLETED: { label: t_("Terminée", "Completed"), badge: 'bg-emerald-500/10 text-emerald-600', dot: 'bg-emerald-400' },
    CANCELLED: { label: t_("Annulée", "Cancelled"), badge: 'bg-red-500/10 text-red-600', dot: 'bg-red-400' },
    EXPIRED: { label: t_("Expirée", "Expired"), badge: 'bg-orange-500/10 text-orange-600', dot: 'bg-orange-400' },
    IN_PROGRESS: { label: t_("En cours", "In Progress"), badge: 'bg-yellow-500/10 text-yellow-600', dot: 'bg-yellow-400' }
  };

  if (loading && bookings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="w-12 h-12 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <SimulationHeader currentPage="booking" type="immigration" />

      {/* Hero Section with Liquid Glass Background */}
      <section className="relative pt-32 pb-16 bg-white dark:bg-black overflow-hidden">
        {/* Liquid Glass Background Image - Travel Theme */}
        <div className="absolute inset-0 -z-10">
          {heroImages.map((img, idx) => (
            <div
              key={img}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                idx === heroIndex ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                backgroundImage: `url(${img})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'blur(80px) brightness(0.8)',
                transform: 'scale(1.2)'
              }}
            />
          ))}
          {/* Enhanced Liquid Glass Overlay with multiple layers */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/80 via-white/60 to-white/80 dark:from-black/80 dark:via-black/60 dark:to-black/80 backdrop-blur-md" />
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent backdrop-blur-sm" />
          {/* Animated Glass Orbs with enhanced effects */}
          <div className="absolute top-20 left-10 w-64 h-64 bg-[#2ECC71]/15 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-80 h-80 bg-[#2ECC71]/8 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1s" }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#2ECC71]/8 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "2s" }} />
          {/* Additional glass refraction effects */}
          <div className="absolute inset-0 bg-gradient-to-br from-transparent via-white/10 to-transparent" style={{ backdropFilter: 'blur(1px)' }} />
        </div>
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col gap-6 px-4 py-10 text-center items-center">
            <div className="flex flex-col gap-4 max-w-3xl">
              <h1 className="text-3xl md:text-4xl font-black leading-tight tracking-tight text-black dark:text-white">
                {t_("Planification Intelligente pour un Entretien d'Immigration Réussi", "Smart Scheduling for Successful Immigration Interview")}
              </h1>
              <h2 className="text-base md:text-lg text-muted-foreground font-normal leading-normal">
                {t_("Maîtrisez vos compétences d'entretien d'immigration avec une planification alimentée par l'IA et des sessions de pratique réalistes. Obtenez des commentaires instantanés pour parler en toute confiance.", "Master your immigration interview skills with AI-powered scheduling and realistic practice sessions. Get instant feedback to speak with confidence.")}
              </h2>
            </div>
            <Button 
              className="rounded-full h-12 px-6 bg-[#2ECC71] hover:bg-[#27AE60] text-black font-bold text-base"
              onClick={() => {
                const bookingSection = document.getElementById('booking-section');
                bookingSection?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {t_("Réserver votre Première Simulation", "Book Your First Simulation")}
            </Button>
          </div>
        </div>
      </section>

      <main className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 md:py-16" id="booking-section">
        {/* Liquid Glass Background */}
        <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#2ECC71]/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#2ECC71]/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "2s" }} />
              </div>
        
        {/* Book a Simulation Section */}
        <section className="flex flex-col gap-8 mb-16">
          <div className="relative overflow-hidden rounded-[32px] border border-white/20 bg-gradient-to-br from-slate-900 via-emerald-700 to-emerald-500 text-white shadow-2xl px-8 py-10">
            <div className="absolute inset-0 opacity-30">
              {heroImages.map((img, idx) => (
                <div
                  key={img}
                  className={`absolute inset-0 transition-opacity duration-1000 ${
                    idx === heroIndex ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{
                    backgroundImage: `url(${img})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(12px)',
                    transform: 'scale(1.08)'
                  }}
                />
              ))}
            </div>
            <div className="relative z-10 grid gap-6 lg:grid-cols-[1.6fr,1fr]">
              <div className="space-y-4">
                <p className="text-xs uppercase tracking-[0.35em] text-white/70">
                  {t_("Réserver une Simulation", "Book a Simulation")}
                </p>
                <h2 className="text-3xl font-bold leading-tight">
                  {t_("Choisissez la méthode la plus adaptée à votre objectif", "Choose the booking method that fits your goal")}
                </h2>
                <p className="text-sm text-white/80 max-w-xl">
                  {t_("Planifiez une session instantanée avec l'agent d'immigration le plus pertinent ou configurez une simulation ponctuelle en choisissant votre pays, votre sujet, votre agent et l'heure exacte.",
                      "Schedule an instant session with the most relevant immigration agent or configure a bespoke simulation by selecting your country, topic, agent, and exact time.")}
                </p>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: t_("Programmées", "Scheduled"), value: bookings.filter((b) => b.status === 'SCHEDULED').length },
                    { label: t_("Terminées", "Completed"), value: bookings.filter((b) => b.status === 'COMPLETED').length },
                    { label: t_("Annulées", "Cancelled"), value: bookings.filter((b) => b.status === 'CANCELLED').length }
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                      <p className="text-xs uppercase tracking-wide text-white/70">{stat.label}</p>
                      <p className="text-3xl font-semibold">{stat.value}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 text-sm text-white/80">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-white" />
                    {t_("Simulation pilotée par IA", "AI-driven simulation")}
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-white" />
                    {t_("Créneaux garantis en 24h", "Guaranteed slots in 24h")}
                  </div>
                  <div className="flex items-center gap-2">
                    <Mic className="h-4 w-4 text-white" />
                    {t_("Agent au choix", "Custom agent")}
                  </div>
                </div>
              </div>
              <div className="rounded-3xl bg-white/15 p-5 backdrop-blur-md shadow-lg">
                <p className="text-xs uppercase tracking-wide text-white/70 mb-3">
                  {t_("Mode de réservation", "Booking mode")}
                </p>
                <div className="rounded-full bg-white/20 p-1 flex border border-white/30">
                  {(['AUTO', 'MANUAL'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setBookingType(mode)}
                      className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
                        bookingType === mode ? 'bg-white text-emerald-700 shadow' : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {mode === 'AUTO'
                        ? t_("Réservation Automatique", "Automatic Booking")
                        : t_("Réservation Manuelle", "Manual Booking")}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-sm text-white/80">
                  {bookingType === 'AUTO'
                    ? t_("Nous vous assignons l'agent optimal en tenant compte de votre destination et de votre historique.", "We assign the optimal agent based on your destination and history.")
                    : t_("Configurez chaque paramètre (pays, sujet, agent, date, heure) pour une session entièrement personnalisée.", "Configure every parameter (country, topic, agent, date, hour) for a fully tailored session.")}
                </p>
              </div>
            </div>
          </div>

          {/* Country and Topic Selection - New Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4">
            {/* Country Selection Card */}
            <div className="flex flex-col gap-4 p-6 rounded-lg bg-white/5 dark:bg-white/5 backdrop-blur-2xl border-2 border-white/20 dark:border-white/10 shadow-xl">
              <h3 className="text-lg font-bold text-black dark:text-white">
                {t_("Pays de destination", "Destination Country")} <span className="text-red-500">*</span>
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {countries.map((country) => (
                  <button
                    key={country.code}
                    onClick={() => setSelectedCountry(country.code)}
                    className={`flex items-center gap-4 p-4 rounded-xl transition-all border-2 ${
                        selectedCountry === country.code
                        ? 'bg-white/20 dark:bg-white/10 border-[#2ECC71] shadow-lg shadow-[#2ECC71]/20'
                        : 'bg-white/10 dark:bg-white/5 hover:bg-white/20 dark:hover:bg-white/10 border-white/20 dark:border-white/10 hover:border-[#2ECC71]/50'
                    }`}
                  >
                        <div className="text-3xl">{country.flag}</div>
                    <div className="flex-1 text-left">
                      <p className="font-bold text-black dark:text-white">{country.name}</p>
                    </div>
                          {selectedCountry === country.code && (
                      <div className="size-6 flex items-center justify-center rounded-full bg-[#2ECC71] text-black shadow-md">
                        <CheckCircle className="w-4 h-4" />
                        </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Topic Selection Card */}
            <div className="flex flex-col gap-4 p-6 rounded-lg bg-white/5 dark:bg-white/5 backdrop-blur-2xl border-2 border-white/20 dark:border-white/10 shadow-xl">
              <h3 className="text-lg font-bold text-black dark:text-white">
                {t_("Sujet de l'immigration", "Immigration Topic")} <span className="text-red-500">*</span>
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {topics.map((topic) => {
                  const IconComponent = topic.icon;
                  return (
                    <button
                      key={topic.code}
                      onClick={() => setSelectedTopic(topic.code)}
                      className={`flex items-center gap-4 p-4 rounded-xl transition-all border-2 ${
                          selectedTopic === topic.code
                          ? 'bg-white/20 dark:bg-white/10 border-[#2ECC71] shadow-lg shadow-[#2ECC71]/20'
                          : 'bg-white/10 dark:bg-white/5 hover:bg-white/20 dark:hover:bg-white/10 border-white/20 dark:border-white/10 hover:border-[#2ECC71]/50'
                        }`}
                      >
                      <div className={`size-10 rounded-lg flex items-center justify-center ${
                              selectedTopic === topic.code
                          ? 'bg-[#2ECC71] text-black'
                          : 'bg-white/10 dark:bg-white/5 text-[#2ECC71]'
                            }`}>
                              <IconComponent className="w-5 h-5" />
                            </div>
                      <div className="flex-1 text-left">
                        <p className="font-bold text-black dark:text-white">{topic.name}</p>
                        <p className="text-xs text-muted-foreground">{topic.desc}</p>
                      </div>
                              {selectedTopic === topic.code && (
                        <div className="size-6 flex items-center justify-center rounded-full bg-[#2ECC71] text-black shadow-md">
                          <CheckCircle className="w-4 h-4" />
                        </div>
                              )}
                    </button>
                  );
                })}
                            </div>
                          </div>
          </div>


          {/* Two Column Layout: Date/Time Selection and Voice Selection */}
          {bookingType === 'MANUAL' && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 p-4">
              {/* Left Card: Select Date & Time */}
              <div className="lg:col-span-3 flex flex-col gap-6 p-6 rounded-lg bg-white/5 dark:bg-white/5 backdrop-blur-2xl border-2 border-white/20 dark:border-white/10 shadow-xl">
                <div className="flex items-center justify-between">
                  <p className="text-base font-bold text-black dark:text-white">
                    {t_("Sélectionner la Date et l'Heure", "Select Date & Time")}
                  </p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Globe className="w-4 h-4" />
                    <span>UTC-5 (EST)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Calendar */}
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center p-1 justify-between mb-2">
                      <button 
                        onClick={() => navigateMonth('prev')}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronLeft className="w-10 h-10 flex items-center justify-center" />
                      </button>
                      <p className="text-base font-bold leading-tight flex-1 text-center text-black dark:text-white">
                        {capitalizedMonth}
                      </p>
                      <button 
                        onClick={() => navigateMonth('next')}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronRight className="w-10 h-10 flex items-center justify-center" />
                      </button>
                    </div>

                    {/* Days of Week */}
                    <div className="grid grid-cols-7 text-center mb-2">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                        <p key={idx} className="text-xs font-bold leading-normal text-muted-foreground flex h-10 w-full items-center justify-center">
                          {day}
                        </p>
                      ))}
                    </div>

                    {/* Calendar Grid */}
                    <div className="grid grid-cols-7 gap-0">
                      {calendarDays.map((day, idx) => {
                        if (day === null) {
                          return <div key={idx} className="h-10 w-full" />;
                        }
                        const dayIsPast = isPast(day);
                        const dayIsSelected = isSelected(day);
                        const dayIsToday = isToday(day);
                        
                        return (
                          <button
                            key={idx}
                            onClick={() => {
                              if (!dayIsPast) {
                                const newDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                                setSelectedDate(newDate);
                                setSelectedTime('');
                              }
                            }}
                            disabled={dayIsPast}
                            className={`h-10 w-full text-sm font-medium leading-normal transition-all ${
                              dayIsPast
                                ? 'text-muted-foreground opacity-50 cursor-not-allowed'
                                : dayIsSelected
                                  ? 'text-black bg-[#2ECC71] rounded-full'
                                  : 'text-muted-foreground hover:bg-white/10 dark:hover:bg-white/5 rounded-full'
                            }`}
                          >
                            <div className="flex size-full items-center justify-center rounded-full">
                              {day}
                            </div>
                          </button>
                  );
                })}
              </div>
            </div>

                  {/* Available Time Slots */}
                  <div className="flex flex-col gap-3">
                    <p className="text-base font-bold text-black dark:text-white">
                      {t_("Créneaux Disponibles", "Available Slots")}
                    </p>
                    <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-[#2ECC71]/30 scrollbar-track-transparent">
                      {availableSlots.map((slot) => {
                        const isSelectedSlot = selectedTime === slot.time;
                        const isDisabled = !slot.available;
                        
                        return (
                          <button
                            key={slot.id}
                            onClick={() => !isDisabled && setSelectedTime(slot.time)}
                            disabled={isDisabled}
                            className={`rounded-full h-10 text-sm transition-all border-2 ${
                              isSelectedSlot
                                ? 'bg-[#2ECC71] border-[#2ECC71] text-black font-bold'
                                : isDisabled
                                  ? 'bg-white/5 dark:bg-white/5 cursor-not-allowed text-muted-foreground border-transparent'
                                  : 'bg-white/10 dark:bg-white/5 hover:border-[#2ECC71] border-transparent text-black dark:text-white'
                            }`}
                          >
                            {slot.time}
                          </button>
                        );
                      })}
                </div>
                  </div>
                </div>
              </div>

              {/* Right Card: Select Your Interviewer */}
              <div className="lg:col-span-2 space-y-5 rounded-[32px] border border-white/20 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 shadow-2xl shadow-black/5 p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <p className="text-sm uppercase tracking-[0.2em] text-emerald-500 font-semibold">
                      {t_("Agents IA Premium", "Premium AI Agents")}
                    </p>
                    <h3 className="text-2xl font-semibold text-black dark:text-white">
                      {t_("Sélectionner votre Agent", "Select Your Agent")}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t_("Chaque agent s'adapte à votre destination et suit le protocole d'immigration complet.", "Every agent adapts to your destination and follows the complete immigration protocol.")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge className="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-200 border-emerald-200">
                      {t_("Agents disponibles : ", "Available agents: ")} {filteredVoicesByCountry.length}
                    </Badge>
                    <Badge variant="outline" className="border-white/40 text-muted-foreground">
                      {t_("Aperçu instantané", "Instant preview")}
                    </Badge>
                  </div>
                </div>

                <div className="grid gap-3 max-h-[420px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-[#2ECC71]/30 scrollbar-track-transparent">
              {loadingVoices ? (
                <div className="text-center py-8">
                      <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">{t_("Chargement des voix...", "Loading voices...")}</p>
                </div>
                  ) : (
                    filteredVoicesByCountry.map((voice: any) => {
                      const isSelected = voicePreference === voice.id;
                      const voiceName = voice.name || voice.id;
                      const voiceAccent = voice.accent || '';
                      const voiceGender = voice.gender === 'MALE' ? t_('Masculin', 'Male') : t_('Féminin', 'Female');
                      const flag = voice.flag || '';
                      const avatar = voice.avatar || (voice.gender === 'MALE' 
                        ? 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces'
                        : 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces');
                    
                    return (
                      <div
                        key={voice.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setVoicePreference(voice.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setVoicePreference(voice.id);
                          }
                        }}
                        className={`grid grid-cols-[auto,1fr,auto] items-center gap-4 rounded-3xl border p-4 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2ECC71] ${
                          isSelected
                            ? 'bg-white shadow-lg shadow-[#2ECC71]/20 border-[#2ECC71]'
                            : 'bg-white/80 dark:bg-slate-900/80 border-white/30 hover:border-[#2ECC71]/50 hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="relative">
                          <div
                            className="size-16 rounded-3xl bg-cover bg-center ring-4 ring-white shadow-lg"
                            style={{ backgroundImage: `url(${avatar})`, backgroundColor: '#2ECC71' }}
                          />
                          {flag && (
                            <div className="absolute -bottom-1 -right-1 rounded-full bg-white px-2 text-base shadow">
                              {flag}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-lg font-semibold text-black dark:text-white truncate">{voiceName}</p>
                            {isSelected && (
                              <Badge className="bg-[#2ECC71]/15 text-[#2ECC71] border-[#2ECC71]/40">
                                {t_("Sélectionné", "Selected")}
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                            {voiceAccent && (
                              <Badge
                                variant="secondary"
                                className="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-200"
                              >
                                {voiceAccent}
                              </Badge>
                            )}
                            <span className="text-xs font-semibold uppercase tracking-wide">
                              {voiceGender}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {voice.description || t_("Agent certifié", "Certified agent")}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            onClick={(e) => handlePreviewVoice(voice.id, e)}
                            disabled={loadingPreview.has(voice.id)}
                            className={`flex items-center justify-center size-11 rounded-full border transition-all ${
                              isSelected
                                ? 'border-transparent bg-[#2ECC71] text-black shadow-inner shadow-black/10'
                                : 'border-white/60 bg-white/70 text-slate-600 hover:border-[#2ECC71]/60 hover:text-[#2ECC71]'
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                            title={t_("Aperçu de la voix", "Preview voice")}
                          >
                            {loadingPreview.has(voice.id) ? (
                              <div className="w-5 h-5 border-2 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                            ) : playingVoice === voice.id ? (
                              <Pause className="w-5 h-5" />
                            ) : (
                              <Volume2 className="w-5 h-5" />
                            )}
                          </button>
                          {isSelected && (
                            <div className="flex items-center justify-center size-11 rounded-full bg-[#2ECC71]/15 text-[#2ECC71] border border-[#2ECC71]/30">
                              <CheckCircle className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                    })
                              )}
                            </div>
                            
                            <Button
                  className="mt-auto w-full rounded-full h-12 px-6 bg-[#2ECC71] hover:bg-[#27c066] text-black font-bold text-base"
                  onClick={handleBookSimulation}
                  disabled={!selectedCountry || !selectedTopic || !voicePreference || !selectedDate || !selectedTime}
                >
                  {t_("Confirmer la Réservation", "Confirm Booking")}
                </Button>
              </div>
            </div>
          )}

          {/* Automatic Booking - Simplified */}
          {bookingType === 'AUTO' && (
            <div className="p-6 rounded-lg bg-white/10 dark:bg-white/5 backdrop-blur-xl border border-white/20 shadow-xl">
              <div className="flex flex-col gap-4 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-[#2ECC71]/30 scrollbar-track-transparent">
                <h3 className="text-lg font-bold text-black dark:text-white">
                  {t_("Sélectionner votre Intervieweur", "Select Your Interviewer")}
                </h3>
                
                {loadingVoices ? (
                  <div className="text-center py-8">
                    <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">{t_("Chargement des voix...", "Loading voices...")}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredVoicesByCountry.map((voice: any) => {
                      const isSelected = voicePreference === voice.id;
                      const voiceName = voice.name || voice.id;
                      const voiceAccent = voice.accent || '';
                      const voiceGender = voice.gender === 'MALE' ? t_('Masculin', 'Male') : t_('Féminin', 'Female');
                      const flag = voice.flag || '';
                      const avatar = voice.avatar || (voice.gender === 'MALE' 
                        ? 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces'
                        : 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces');
                      
                      return (
                        <div
                          key={voice.id}
                          onClick={() => setVoicePreference(voice.id)}
                          className={`flex items-center gap-4 p-4 rounded-lg cursor-pointer transition-all border-2 ${
                            isSelected
                              ? 'bg-white/20 dark:bg-white/10 border-[#2ECC71]'
                              : 'bg-white/10 dark:bg-white/5 hover:bg-white/20 dark:hover:bg-white/10 border-transparent'
                          }`}
                        >
                          <div className="relative">
                            <div 
                              className="size-12 rounded-full bg-cover bg-center ring-2 ring-white/20"
                              style={{
                                backgroundImage: `url(${avatar})`,
                                backgroundColor: '#2ECC71'
                              }}
                            />
                            {flag && (
                              <div className="absolute -bottom-1 -right-1 text-xl bg-white rounded-full p-0.5 shadow-md">
                                {flag}
                              </div>
                            )}
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-black dark:text-white">{voiceName}</p>
                            <p className="text-sm text-muted-foreground">{voiceAccent} ({voiceGender})</p>
                          </div>
                          <button
                            onClick={(e) => handlePreviewVoice(voice.id, e)}
                              disabled={loadingPreview.has(voice.id)}
                            className="flex items-center justify-center size-10 rounded-full bg-[#2ECC71] text-black hover:bg-[#27c066] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title={t_("Aperçu de la voix", "Preview voice")}
                          >
                            {loadingPreview.has(voice.id) ? (
                              <div className="w-5 h-5 border-2 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                            ) : playingVoice === voice.id ? (
                              <Pause className="w-5 h-5" />
                            ) : (
                              <Volume2 className="w-5 h-5" />
                            )}
                          </button>
                          {isSelected && (
                            <div className="size-6 flex items-center justify-center rounded-full bg-[#2ECC71] text-black">
                              <CheckCircle className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <Button 
                  className="w-full rounded-full h-12 px-6 bg-[#2ECC71] hover:bg-[#27c066] text-black font-bold text-base"
                  onClick={handleBookSimulation}
                  disabled={!selectedCountry || !selectedTopic || !voicePreference}
                >
                  {t_("Confirmer la Réservation", "Confirm Booking")}
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* Booking History Section */}
        <section className="flex flex-col gap-6 px-4">
          <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-700 text-white shadow-xl">
            <div className="absolute inset-0 opacity-30">
              {heroImages.map((img, idx) => (
                <div
                  key={img}
                  className={`absolute inset-0 transition-opacity duration-1000 ${
                    idx === heroIndex ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{
                    backgroundImage: `url(${img})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(12px)',
                    transform: 'scale(1.05)'
                  }}
                />
              ))}
            </div>
            <div className="relative z-10 flex flex-col gap-5 p-8 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="uppercase text-sm tracking-wider text-white/70">
                  {t_("Gestion des sessions", "Session scheduling")}
                </p>
                <h2 className="mt-1 text-3xl font-bold">
                  {t_("Historique des Réservations", "Booking History")}
                </h2>
                <p className="mt-2 text-sm text-white/80 max-w-2xl">
                  {t_("Consultez vos réservations passées et à venir, ajustez vos créneaux, et accédez rapidement aux replays des sessions terminées.",
                     "Review past and upcoming bookings, adjust time slots, and jump back into completed sessions.")}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                  <p className="text-xs uppercase tracking-wide text-white/70">{t_("Programmées", "Scheduled")}</p>
                  <p className="text-2xl font-bold">{bookings.filter(b => b.status === 'SCHEDULED').length}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                  <p className="text-xs uppercase tracking-wide text-white/70">{t_("Terminées", "Completed")}</p>
                  <p className="text-2xl font-bold">{bookings.filter(b => b.status === 'COMPLETED').length}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                  <p className="text-xs uppercase tracking-wide text-white/70">{t_("En attente", "Pending")}</p>
                  <p className="text-2xl font-bold">{bookings.filter(b => b.status === 'ACTIVE').length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative w-full md:flex-1">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10">
                <Search className="w-5 h-5 text-[#2ECC71]" />
              </div>
              <input 
                className="w-full h-12 pl-10 pr-4 rounded-full bg-white/10 dark:bg-white/5 backdrop-blur-sm text-black dark:text-white placeholder:text-muted-foreground border-2 border-white/20 dark:border-white/10 focus:border-[#2ECC71] focus:ring-2 focus:ring-[#2ECC71]/20 text-sm shadow-md"
                placeholder={t_("Rechercher par date, pays, sujet, statut...", "Search by date, country, topic, status...")}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex w-full md:w-auto items-center gap-4">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-full md:w-auto h-12 px-4 rounded-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border-2 border-white/20 dark:border-white/10 focus:border-[#2ECC71] text-sm shadow-md">
                  <SelectValue>{t_("Tous les Statuts", "All Statuses")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-statuses">{t_("Tous les Statuts", "All Statuses")}</SelectItem>
                  <SelectItem value="scheduled">{t_("Programmée", "Scheduled")}</SelectItem>
                  <SelectItem value="completed">{t_("Terminée", "Completed")}</SelectItem>
                  <SelectItem value="cancelled">{t_("Annulée", "Cancelled")}</SelectItem>
                  <SelectItem value="expired">{t_("Expirée", "Expired")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterVoice} onValueChange={setFilterVoice}>
                <SelectTrigger className="w-full md:w-auto h-12 px-4 rounded-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border-2 border-white/20 dark:border-white/10 focus:border-[#2ECC71] text-sm shadow-md">
                  <SelectValue>{t_("Toutes les Voix", "All Voices")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all-voices">{t_("Toutes les Voix", "All Voices")}</SelectItem>
                  <SelectItem value="male">{t_("Masculin", "Male")}</SelectItem>
                  <SelectItem value="female">{t_("Féminin", "Female")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Booking History Cards */}
          <div className="flex flex-col gap-4">
            {loading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t_("Chargement...", "Loading...")}</p>
              </div>
            ) : bookings.length === 0 ? (
              <div className="text-center py-12 p-4 rounded-2xl bg-white/10 dark:bg-white/5 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-xl">
                <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">{t_("Aucune réservation pour le moment", "No bookings yet")}</p>
              </div>
            ) : (
              bookings
                .filter((booking) => {
                  // Search filter
                  if (searchQuery) {
                    const query = searchQuery.toLowerCase();
                    const dateStr = booking.scheduledDate ? new Date(booking.scheduledDate).toLocaleDateString() : '';
                    const country = booking.country || '';
                    const topic = booking.immigrationType || '';
                    const status = booking.status.toLowerCase();
                    const searchText = `${dateStr} ${country} ${topic} ${status}`.toLowerCase();
                    if (!searchText.includes(query)) return false;
                  }
                  
                  // Status filter
                  if (filterStatus !== 'all-statuses') {
                    const statusMap: Record<string, string> = {
                      'scheduled': 'SCHEDULED',
                      'completed': 'COMPLETED',
                      'cancelled': 'CANCELLED',
                      'expired': 'EXPIRED'
                    };
                    if (booking.status !== statusMap[filterStatus]) return false;
                  }
                  
                  // Voice filter
                  if (filterVoice !== 'all-voices') {
                    const selectedVoice = voicesWithDetails.find(v => v.id === booking.voicePreference || booking.questionsData?.voiceId === v.id);
                    if (!selectedVoice) return false;
                    if (filterVoice === 'male' && selectedVoice.gender !== 'MALE') return false;
                    if (filterVoice === 'female' && selectedVoice.gender !== 'FEMALE') return false;
                  }
                  
                  return true;
                })
                .slice(0, 10)
                .map((booking) => {
                  const scheduledDate = booking.scheduledDate ? new Date(booking.scheduledDate) : null;
                  const isValidDate = scheduledDate && !isNaN(scheduledDate.getTime());
                  const sessionDurationMs = ((booking.duration || 300) * 1000);
                  const selectedVoice = voicesWithDetails.find(v => v.id === booking.voicePreference || booking.questionsData?.voiceId === v.id);
                  const meta = statusMeta[booking.status] || statusMeta['SCHEDULED'];
                  
                  return (
                    <div
                      key={booking.id}
                      className="relative overflow-hidden rounded-2xl border border-white/20 dark:border-white/10 bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg shadow-lg"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-emerald-100/40 via-transparent to-transparent dark:from-emerald-500/10" />
                      <div className="relative flex flex-col gap-5 p-5 md:flex-row md:items-center">
                        <div className="flex-1">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
                            {t_("Date & Heure", "Date & Time")}
                          </p>
                          {isValidDate && scheduledDate ? (
                            <div className="text-lg font-semibold text-black dark:text-white">
                              {scheduledDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                              <span className="ml-2 text-sm text-muted-foreground">
                                {scheduledDate.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}{' '}
                                · {new Date(scheduledDate.getTime() + sessionDurationMs).toLocaleTimeString(
                                  lang === 'fr' ? 'fr-FR' : 'en-US',
                                  { hour: '2-digit', minute: '2-digit' }
                                )}
                              </span>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">{t_("Date non disponible", "Date not available")}</p>
                          )}
                        </div>

                        <div className="flex-1">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
                            {t_("Pays & Sujet", "Country & Topic")}
                          </p>
                          <p className="text-base font-semibold text-black dark:text-white">
                            {booking.country || t_("Non spécifié", "Not specified")}
                            {booking.immigrationType && (
                              <span className="text-muted-foreground font-normal"> · {booking.displayImmigrationType || booking.immigrationType}</span>
                            )}
                          </p>
                        </div>

                        <div className="flex-1">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
                            {t_("Voix sélectionnée", "Selected voice")}
                          </p>
                          <p className="text-base font-semibold text-black dark:text-white">
                            {selectedVoice?.name || t_("Non spécifiée", "Not specified")}
                            {selectedVoice?.accent && (
                              <span className="text-muted-foreground font-normal"> · {selectedVoice.accent}</span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-col gap-3 min-w-[150px]">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-1 text-sm font-semibold ${meta?.badge}`}
                          >
                            <span className={`size-2 rounded-full ${meta?.dot || 'bg-gray-400'}`} />
                            {meta?.label || booking.status}
                          </span>
                          <div className="flex flex-wrap gap-3 text-sm font-medium">
                            {booking.status === 'SCHEDULED' && (
                              <>
                                <button
                                  onClick={() => router.push(`/immigration-simulations/${booking.id}`)}
                                  className="text-black dark:text-white hover:text-[#2ECC71] transition-colors"
                                >
                                  {t_("Démarrer", "Start")}
                                </button>
                                <button
                                  onClick={() => handleRescheduleBooking(booking)}
                                  className="text-black dark:text-white hover:text-[#2ECC71] transition-colors"
                                >
                                  {t_("Reporter", "Reschedule")}
                                </button>
                                <button
                                  onClick={() => handleCancelBooking(booking)}
                                  className="text-black dark:text-white hover:text-red-500 transition-colors"
                                >
                                  {t_("Annuler", "Cancel")}
                                </button>
                              </>
                            )}
                            {booking.status === 'EXPIRED' && (
                              <button
                                onClick={() => handleRescheduleBooking(booking)}
                                className="text-black dark:text-white hover:text-[#2ECC71] transition-colors"
                              >
                                {t_("Reprogrammer", "Reschedule")}
                              </button>
                            )}
                            {booking.status === 'CANCELLED' && (
                              <button
                                onClick={async () => {
                                  if (
                                    !confirm(
                                      t_(
                                        "Êtes-vous sûr de vouloir supprimer cette simulation ?",
                                        "Are you sure you want to delete this simulation?"
                                      )
                                    )
                                  ) {
                                    return;
                                  }
                                  try {
                                    const response = await apiClient.delete(`/immigration-simulation/delete/${booking.id}`);
                                    if (response.success) {
                                      toast.success(t_('Simulation supprimée avec succès', 'Simulation deleted successfully'));
                                      fetchBookings();
                                    }
                                  } catch (error: any) {
                                    toast.error(error.message || t_('Erreur lors de la suppression', 'Error deleting simulation'));
                                  }
                                }}
                                className="text-red-500 hover:text-red-600 transition-colors"
                              >
                                {t_("Supprimer", "Delete")}
                              </button>
                            )}
                            {booking.status === 'COMPLETED' && (
                              <button
                                onClick={() => router.push(`/immigration-simulations/results?id=${booking.id}`)}
                                className="text-[#2ECC71] hover:text-[#27AE60] transition-colors"
                              >
                                {t_("Voir les Résultats", "View Results")}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </section>
      </main>

      {/* Booking Confirmation Modal */}
      <Dialog open={showBookingModal} onOpenChange={setShowBookingModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t_("Confirmer la Réservation", "Confirm Booking")}</DialogTitle>
            <DialogDescription>
              {t_("Voulez-vous confirmer cette réservation ?", "Do you want to confirm this booking?")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedCountry && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t_("Pays", "Country")}:</span>
                <span className="text-sm font-medium">{countries.find(c => c.code === selectedCountry)?.name}</span>
                        </div>
            )}
            {selectedTopic && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t_("Sujet", "Topic")}:</span>
                <span className="text-sm font-medium">{topics.find(t => t.code === selectedTopic)?.name}</span>
                  </div>
            )}
            {voicePreference && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t_("Voix", "Voice")}:</span>
                <span className="text-sm font-medium">
                  {filteredVoicesByCountry.find((v: any) => v.id === voicePreference)?.name || voicePreference}
                </span>
                        </div>
            )}
            {bookingType === 'MANUAL' && selectedDate && selectedTime && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t_("Date", "Date")}:</span>
                  <span className="text-sm font-medium">
                    {selectedDate.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US')}
                  </span>
                  </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t_("Heure", "Time")}:</span>
                  <span className="text-sm font-medium">{selectedTime}</span>
                </div>
              </>
            )}
            </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBookingModal(false)}>
              {t_("Annuler", "Cancel")}
            </Button>
            <Button onClick={handleConfirmBooking} className="bg-[#2ECC71] hover:bg-[#27c066] text-black">
              {t_("Confirmer", "Confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Modal */}
      <Dialog open={showCancelModal} onOpenChange={setShowCancelModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{t_("Annuler la Réservation", "Cancel Booking")}</DialogTitle>
            <DialogDescription>
              {t_("Êtes-vous sûr de vouloir annuler cette réservation ? Cette action est irréversible.", "Are you sure you want to cancel this booking? This action is irreversible.")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelModal(false)}>
              {t_("Non", "No")}
            </Button>
            <Button onClick={handleConfirmCancel} className="bg-red-600 hover:bg-red-700 text-white">
              {t_("Oui, Annuler", "Yes, Cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Modal */}
      <Dialog open={showRescheduleModal} onOpenChange={setShowRescheduleModal}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{t_("Reprogrammer la Réservation", "Reschedule Booking")}</DialogTitle>
            <DialogDescription>
              {t_("Sélectionnez une nouvelle date et heure pour cette réservation.", "Select a new date and time for this booking.")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                <Label>{t_("Date", "Date")}</Label>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      setSelectedDate(date);
                      setSelectedTime('');
                    }}
                    disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                  className="rounded-lg border"
                  />
                </div>
                <div>
                <Label>{t_("Heure", "Time")}</Label>
                <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-y-auto p-2 border rounded-lg">
                    {availableSlots.map((slot) => (
                      <Button
                        key={slot.id}
                        variant={selectedTime === slot.time ? "default" : "outline"}
                        size="sm"
                        className={`
                        ${selectedTime === slot.time ? 'bg-[#2ECC71] text-black' : ''}
                        ${!slot.available ? 'opacity-40 grayscale cursor-not-allowed' : ''}
                        `}
                        onClick={() => slot.available && setSelectedTime(slot.time)}
                        disabled={!slot.available}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRescheduleModal(false)}>
              {t_("Annuler", "Cancel")}
              </Button>
            <Button onClick={handleConfirmReschedule} className="bg-[#2ECC71] hover:bg-[#27c066] text-black">
              {t_("Confirmer", "Confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <SharedDataProvider>
      <QuestionsPageContent />
    </SharedDataProvider>
  );
}

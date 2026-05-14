'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  AlertCircle,
  Wifi,
  Subtitles,
  Download,
  Volume2,
  MessageSquare
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getComprehensiveProfilePictureUrl } from '@/lib/utils/profilePicture';
import Image from 'next/image';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { apiClient } from '@/lib/api-client';
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface ImmigrationSimulation {
  id: string;
  scheduledDate: string | null;
  voicePreference: string;
  country: string;
  immigrationType: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  duration: number;
  personalInfo?: string; // JSON string that may contain bookingType
  questionsData?: {
    voiceName?: string;
    voiceAvatar?: string;
    voiceId?: string;
    [key: string]: any;
  } | null;
}

type TranscriptEntry = {
  id: string;
  role: 'student' | 'assistant';
  text: string;
  timestamp: number;
};

type StartSessionData = {
  resumed?: boolean;
  assistant?: { id?: string | null } | null;
  assistantId?: string | null;
  vapiAssistantId?: string | null;
  call?: { id?: string | null } | null;
  callId?: string | null;
  vapiSessionId?: string | null;
  assistantOverrides?: any; // Assistant configuration overrides for fast start
};

type StartSessionPayload = StartSessionData & {
  data?: StartSessionData | null;
};

function ImmigrationSimulationRoomContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const simulationId = (params?.id as string | undefined) || undefined;
  const token = (searchParams?.get('token') || null) as string | null;

  const t_ = useCallback((fr: string, en: string) => lang === 'fr' ? fr : en, [lang]);

  const [simulation, setSimulation] = useState<ImmigrationSimulation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorData, setErrorData] = useState<any>(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [callDuration, setCallDuration] = useState(0); // Elapsed time in seconds
  const [timeRemaining, setTimeRemaining] = useState(600); // Remaining time in seconds (10 min like voice)
  const [hasSeenGuide, setHasSeenGuide] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [conclusionSent, setConclusionSent] = useState(false); // Track if conclusion message was sent
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'ready' | 'blocked'>('idle');
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showTranscription, setShowTranscription] = useState(true);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [availableMicrophones, setAvailableMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [selectedMicrophoneId, setSelectedMicrophoneId] = useState<string | null>(null);
  const [connectionQuality, setConnectionQuality] = useState<'excellent' | 'good' | 'fair' | 'poor'>('excellent');
  const [streamStability, setStreamStability] = useState<'stable' | 'unstable' | 'degraded'>('stable');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const remainingTimeRef = useRef<number>(600); // Track remaining time in ref to avoid loops (10 min like voice)
  const maxDurationRef = useRef<number>(600);
  const callStartTimestampRef = useRef<number | null>(null); // Drift-free timer: wall-clock timestamp when call started
  const vapiRef = useRef<any>(null);
  const callIdRef = useRef<string | null>(null);
  const endingCallRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const isStartingCall = useRef(false); // Race condition protection: prevent multiple simultaneous call starts

  const extractCallId = (data: any): string | null => {
    if (!data) return null;
    const candidates = [
      data?.call?.id,
      data?.callId,
      data?.id,
      data?.metadata?.callId,
      data?.details?.callId,
      data?.call?.callId,
      typeof data === 'string' ? data : null
    ];

    for (const candidate of candidates) {
      if (typeof candidate === 'string' && candidate.length > 0) {
        return candidate;
      }
    }
    return null;
  };

  const formatTime = (seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds || 0));
    const minutes = Math.floor(safe / 60).toString().padStart(2, '0');
    const secs = (safe % 60).toString().padStart(2, '0');
    return `${minutes}:${secs}`;
  };

  const sendCallIdToBackend = useCallback(async (callId: string | null | undefined) => {
    if (!callId || !simulationId) {
      return;
    }

    // Validate callId format - reject fake IDs and ensure real format
    if (callId.startsWith('web-call-')) {
      console.warn(' Rejecting fake placeholder callId:', callId);
      return; // Ignore fake placeholder IDs
    }

    // Vapi uses UUID format for web calls (e.g., "019a9a64-b0cd-7224-986b-285af959b77a")
    // Accept UUID format (36 chars with dashes) OR legacy call_ prefix format, reject web-call-
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callId);
    const isLegacyFormat = callId.startsWith('call_');
    if (!isUUID && !isLegacyFormat) {
      console.warn(' Rejecting invalid callId format:', callId);
      return;
    }

    console.log(' sendCallIdToBackend called (immigration):', { callId, simulationId });

    // Store in ref immediately
    callIdRef.current = callId;
    console.log(' Stored immigration callId in ref:', callIdRef.current);

    // Store in localStorage as backup (survives refresh/crash)
    try {
      localStorage.setItem(`immigration-callId-${simulationId}`, callId);
      console.log('Stored immigration callId in localStorage');
    } catch (e) {
      console.warn(' localStorage unavailable:', e);
      // localStorage might be disabled, continue anyway
    }

    const updateUrl = token
      ? `/immigration-simulation/update-call-id/${simulationId}?token=${token}`
      : `/immigration-simulation/update-call-id/${simulationId}`;

    console.log(' Sending immigration callId to backend:', { updateUrl, callId });

    // Enhanced retry logic with exponential backoff (matching voice simulation)
    let lastError: any = null;
    const maxAttempts = 3;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        console.log(` Attempt ${attempt + 1}/${maxAttempts} to sync immigration callId...`);
        const response = await apiClient.post(updateUrl, { callId });
        if (response.success) {
          console.log(' Synced immigration callId with backend successfully:', {
            simulationId,
            callId,
            updateUrl,
            attempt: attempt + 1
          });
          return; // Success, exit
        }
        lastError = new Error(response.error?.message || response.message || 'Update failed');
        console.warn(` Attempt ${attempt + 1} failed:`, lastError.message);
      } catch (err: any) {
        lastError = err;
        console.warn(` Attempt ${attempt + 1} threw error:`, {
          message: err?.message,
          status: err?.response?.status,
          statusText: err?.response?.statusText,
          data: err?.response?.data
        });
      }

      // Wait before retry (exponential backoff: 500ms, 1000ms, 2000ms)
      if (attempt < maxAttempts - 1) {
        const delay = 500 * Math.pow(2, attempt);
        console.log(`⏳ Waiting ${delay}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    // If all attempts failed, log detailed error but keep callIdRef for end request
    console.error(' Failed to sync immigration callId with backend after all retries:', {
      simulationId,
      callId,
      updateUrl,
      attempts: maxAttempts,
      lastError: {
        message: lastError?.message,
        status: lastError?.response?.status,
        statusText: lastError?.response?.statusText,
        data: lastError?.response?.data
      }
    });

    // Even if sync failed, keep callIdRef so /end can use it
    console.log(' Keeping callIdRef for /end request even though sync failed:', callIdRef.current);
  }, [simulationId, token]);

  const recoverCallId = useCallback(async (): Promise<string | null> => {
    const validate = (id: string | null | undefined): string | null => {
      if (!id) return null;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      const isLegacyFormat = id.startsWith('call_');
      return (isUUID || isLegacyFormat) ? id : null;
    };

    let resolvedCallId: string | null = validate(callIdRef.current);
    if (resolvedCallId) {
      return resolvedCallId;
    }

    if (!resolvedCallId && simulationId) {
      try {
        const backupCallId = localStorage.getItem(`immigration-callId-${simulationId}`);
        if (validate(backupCallId)) {
          resolvedCallId = backupCallId as string;
          callIdRef.current = resolvedCallId;
          return resolvedCallId;
        }
      } catch (storageError) {
        console.warn('localStorage unavailable while recovering callId:', storageError);
      }
    }

    if (!resolvedCallId && vapiRef.current && typeof vapiRef.current.getActiveCall === 'function') {
      try {
        const activeCall = vapiRef.current.getActiveCall();
        const polledCallId = validate(activeCall?.id || activeCall?.callId);
        if (polledCallId) {
          resolvedCallId = polledCallId;
          callIdRef.current = resolvedCallId;
          await sendCallIdToBackend(resolvedCallId);
          return resolvedCallId;
        }
      } catch (sdkError) {
        console.warn(' Failed to recover callId from Vapi SDK:', sdkError);
      }
    }

    if (!resolvedCallId && simulationId) {
      try {
        const url = `/immigration-simulation/${simulationId}${token ? `?token=${token}` : ''}`;
        const response = await apiClient.get(url);
        const dbCallId = validate((response?.data as any)?.vapiSessionId);
        if (dbCallId) {
          resolvedCallId = dbCallId;
          callIdRef.current = resolvedCallId;
          return resolvedCallId;
        }
      } catch (dbError) {
        console.warn(' Failed to recover callId from backend:', dbError);
      }
    }

    return null;
  }, [simulationId, token, sendCallIdToBackend]);

  const handleEndCall = useCallback(async (options?: { skipStop?: boolean; reason?: string }) => {
    if (endingCallRef.current) {
      console.log(' handleEndCall already running (immigration)', { reason: options?.reason });
      return;
    }
    endingCallRef.current = true;

    const cleanupAfterCall = () => {
      callIdRef.current = null;
      if (simulationId) {
        try {
          localStorage.removeItem(`immigration-callId-${simulationId}`);
        } catch (e) {
          // localStorage might be disabled
        }
      }

      if (vapiRef.current) {
        vapiRef.current = null;
      }

      if ((window as any).__immigrationPollingTimeout) {
        clearTimeout((window as any).__immigrationPollingTimeout);
        delete (window as any).__immigrationPollingTimeout;
      }

      endingCallRef.current = false;
    };

    try {
      console.log(' Ending immigration simulation call', { skipStop: options?.skipStop, reason: options?.reason });
      setIsCallActive(false);

      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const ensuredCallId = await recoverCallId();

      if (vapiRef.current && !options?.skipStop) {
        try {
          await vapiRef.current.stop();
        } catch (e: any) {
          console.warn(' Error stopping VAPI (non-critical):', e?.message || e);
        }
      } else if (options?.skipStop) {
        console.log(' Skipping VAPI stop - already ended server-side');
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      const endUrl = token
        ? `/immigration-simulation/end/${simulationId}?token=${token}`
        : `/immigration-simulation/end/${simulationId}`;

      let callIdToSend = ensuredCallId || callIdRef.current;

      if (!callIdToSend && simulationId) {
        try {
          const backupCallId = localStorage.getItem(`immigration-callId-${simulationId}`);
          const isUUID = backupCallId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(backupCallId);
          const isLegacyFormat = backupCallId && backupCallId.startsWith('call_');
          if (backupCallId && (isUUID || isLegacyFormat)) {
            callIdToSend = backupCallId;
            callIdRef.current = backupCallId;
          }
        } catch (e) {
          console.warn(' localStorage unavailable during end call:', e);
        }
      }

      let validatedCallId: string | null = null;
      if (callIdToSend) {
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callIdToSend);
        const isLegacyFormat = callIdToSend.startsWith('call_');
        const isPlaceholder = callIdToSend.startsWith('web-call-');
        if ((isUUID || isLegacyFormat) && !isPlaceholder) {
          validatedCallId = callIdToSend;
        }
      }

      // Format transcript for backend validation (matching voice simulation)
      const formattedTranscript = transcripts.map(entry => {
        const speaker = entry.role === 'assistant' ? assistantDisplayName : 'Étudiant';
        return `${speaker}: ${entry.text}`;
      }).join('\n\n');

      const payload = {
        callId: validatedCallId,
        transcript: formattedTranscript
      };
      const response = await apiClient.post(endUrl, payload);

      if (response.success) {
        toast.success(t_('Simulation terminée', 'Simulation ended'));
      } else {
        toast.error(response.error?.message || response.message || t_('Erreur lors de la fin', 'Error ending simulation'));
      }

      setTimeout(() => {
        router.push(`/immigration-simulations/results?id=${simulationId}`);
      }, 2000);
    } catch (error: any) {
      console.error('Error ending call:', error);
      toast.error(error?.message || t_('Erreur de connexion', 'Connection error'));
      setTimeout(() => {
        router.push(`/immigration-simulations/results?id=${simulationId}`);
      }, 2000);
    } finally {
      cleanupAfterCall();
    }
  }, [simulationId, token, router, t_, recoverCallId]);


  // REMOVED: All VAPI initialization useEffect - now done directly in handleStartCall (like working simulator)

  // Load simulation data
  useEffect(() => {
    const loadSimulation = async () => {
      try {
        console.log(' Loading immigration simulation:', simulationId);

        // Restore callId from localStorage if simulation is active (survives refresh)
        if (simulationId) {
          try {
            const backupCallId = localStorage.getItem(`immigration-callId-${simulationId}`);
            if (backupCallId && backupCallId.startsWith('call_')) {
              console.log('📞 Restored immigration callId from localStorage (page reload):', backupCallId);
              callIdRef.current = backupCallId;
            }
          } catch (e) {
            // localStorage might be disabled
          }
        }

        const url = `/immigration-simulation/${simulationId}${token ? `?token=${token}` : ''}`;
        const response = await apiClient.get<any>(url);

        if (!response.success || !response.data) {
          const responseCode = (response as any).code || response.error?.code;
          const message = response.error?.message || response.message || t_('Erreur lors du chargement', 'Error loading simulation');
          if (responseCode === 'SIMULATION_ENDED') {
            setErrorCode('SIMULATION_ENDED');
          }
          setError(message);
          return;
        }

        const data = response.data;
        setSimulation(data);
        maxDurationRef.current = data.duration || 300;
        remainingTimeRef.current = data.duration || 300;

        // Check if simulation has ended more than 2 minutes ago
        if (data.status === 'COMPLETED' || data.status === 'FINISHED') {
          const endedAt = data.endedAt || data.completedAt;
          if (endedAt) {
            const endTime = new Date(endedAt);
            const now = new Date();
            const timeSinceEnd = (now.getTime() - endTime.getTime()) / (1000 * 60); // minutes

            if (timeSinceEnd > 2) {
              setErrorCode('SIMULATION_ENDED');
              setError(
                t_(
                  'Cette simulation a pris fin. Le lien d\'accès expire 2 minutes après la fin pour des raisons de sécurité.',
                  'This simulation has ended. Access links expire 2 minutes after completion for security reasons.'
                )
              );
              return;
            }
          }
        }

        // Allow immediate access - no guide, no delays
        setHasSeenGuide(true);
      } catch (error: any) {
        console.error('Error loading simulation:', error);
        setError(t_('Erreur de connexion', 'Connection error'));
      } finally {
        setLoading(false);
      }
    };

    if (simulationId) {
      loadSimulation();
    }
  }, [simulationId, token, t_, router]);

  // REMOVED: Media access request - not needed, VAPI handles audio internally

  // Timer for call duration - DRIFT-FREE: Uses wall-clock timestamp, immune to React re-renders and tab throttling
  // Drift-free timer: stores the wall-clock timestamp when the call started.
  // Elapsed time is computed via Date.now() - startTimestamp on each tick,
  // immune to React re-renders, setInterval drift, and tab throttling.

  // Update maxDuration ref STRICTLY from loaded simulation data.
  // Do NOT use a fallback: if simulation isn't loaded yet, leave previous value untouched.
  useEffect(() => {
    if (typeof simulation?.duration === 'number' && simulation.duration > 0) {
      maxDurationRef.current = simulation.duration;
      // If timer hasn't started, also keep the displayed remaining time in sync
      if (!isCallActive) {
        remainingTimeRef.current = simulation.duration;
        setTimeRemaining(simulation.duration);
      }
    }
  }, [simulation?.duration, isCallActive]);

  useEffect(() => {
    // Clear any existing interval first to prevent duplicates
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (isCallActive) {
      const maxDuration = maxDurationRef.current;

      // DRIFT-FREE TIMER: Record start timestamp, then compute elapsed via Date.now() delta.
      // This is immune to React re-renders, interval drift, and tab throttling.
      callStartTimestampRef.current = Date.now();
      remainingTimeRef.current = maxDuration;
      setTimeRemaining(maxDuration);
      setCallDuration(0);
      setConclusionSent(false); // Reset conclusion message flag for new call

      timerRef.current = setInterval(() => {
        const startedAt = callStartTimestampRef.current;
        if (!startedAt) return;
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        const remaining = Math.max(0, maxDuration - elapsed);
        remainingTimeRef.current = remaining;
        setTimeRemaining(remaining);
        setCallDuration(elapsed);

        if (remaining <= 0) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          // Set isCallActive to false FIRST to prevent timer restart
          setIsCallActive(false);
          // Then end call (async, but timer is already stopped)
          handleEndCall().catch(err => console.error('Error ending call:', err));
        }
      }, 1000);
    } else {
      // Reset when call is not active
      callStartTimestampRef.current = null;
      const resetDuration = maxDurationRef.current;
      remainingTimeRef.current = resetDuration;
      setCallDuration(0);
      setTimeRemaining(resetDuration);
    }

    // Cleanup: Clear interval when effect re-runs or component unmounts
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    // CRITICAL: only depend on isCallActive. handleEndCall is accessed via ref to avoid
    // re-running this effect every render (which would reset the timer to 0 indefinitely).
    // simulation?.duration is read via maxDurationRef and only resets the timer at start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCallActive]);

  // ANTI-CHEAT: Tab switch / window blur detection during active call.
  // Counts visibility changes; warns once, then ends the call on the second offense.
  const tabSwitchCountRef = useRef<number>(0);
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        // Tab became hidden: mark when it happened
        (window as any).__immigrationTabHiddenAt = Date.now();
      } else {
        // Tab became visible: check if we missed significant time
        const hiddenAt = (window as any).__immigrationTabHiddenAt;
        if (hiddenAt && isCallActive && callStartTimestampRef.current) {
          const awayMs = Date.now() - hiddenAt;
          const awaySeconds = Math.floor(awayMs / 1000);
          // If we were away for more than 3 seconds, force a timer sync
          if (awaySeconds > 3) {
            const maxDuration = maxDurationRef.current;
            const startedAt = callStartTimestampRef.current;
            const elapsed = Math.floor((Date.now() - startedAt) / 1000);
            const remaining = Math.max(0, maxDuration - elapsed);
            remainingTimeRef.current = remaining;
            setTimeRemaining(remaining);
            setCallDuration(elapsed);
          }
        }
        (window as any).__immigrationTabHiddenAt = null;

        // ANTI-CHEAT: detect tab switch during active call
        if (isCallActive) {
          tabSwitchCountRef.current += 1;
          const count = tabSwitchCountRef.current;
          // Report to backend for audit trail (best-effort, never blocks)
          try {
            apiClient.post(`/immigration-simulation/cheat-event/${simulationId}`, {
              type: 'tab_switch',
              count,
              timestamp: new Date().toISOString()
            }).catch(() => {}); // Silently ignore network errors
          } catch {}

          if (count === 1) {
            toast.warning(
              "Avertissement : changement d'onglet détecté. Un second changement terminera la simulation.",
              { duration: 5000 }
            );
          } else if (count >= 2) {
            toast.error(
              "Simulation terminée : changements d'onglet répétés détectés.",
              { duration: 5000 }
            );
            handleEndCall({ reason: 'tab-switch-cheat' }).catch(() => {});
          }
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isCallActive, simulationId, handleEndCall]);

  // Detect available cameras and microphones
  useEffect(() => {
    const detectDevices = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter(device => device.kind === 'videoinput');
        const microphones = devices.filter(device => device.kind === 'audioinput');

        setAvailableCameras(cameras);
        setAvailableMicrophones(microphones);

        // Auto-select first available devices if none selected
        if (!selectedCameraId && cameras.length > 0) {
          setSelectedCameraId(cameras[0].deviceId);
        }
        if (!selectedMicrophoneId && microphones.length > 0) {
          setSelectedMicrophoneId(microphones[0].deviceId);
        }
      } catch (error) {
        console.error('Error detecting devices:', error);
      }
    };

    detectDevices();

    // Re-detect when permissions are granted
    navigator.mediaDevices.addEventListener('devicechange', detectDevices);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', detectDevices);
    };
  }, []);

  // Camera preview effect
  useEffect(() => {
    let mounted = true;
    let previewStream: MediaStream | null = null;

    const startPreview = async () => {
      if (!videoRef.current || !isCameraOn) return;

      try {
        const constraints: MediaStreamConstraints = {
          video: selectedCameraId
            ? { deviceId: { exact: selectedCameraId } }
            : true,
          audio: false
        };

        previewStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!mounted) {
          previewStream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = previewStream;
        if (videoRef.current) {
          videoRef.current.srcObject = previewStream;
          setPreviewStatus('ready');
        }
      } catch (error: any) {
        console.error('Error accessing camera:', error);
        if (!mounted) return;

        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          setPreviewStatus('blocked');
          setPreviewError('Accès à la caméra refusé. Veuillez autoriser l\'accès dans les paramètres du navigateur.');
        } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
          setPreviewStatus('blocked');
          setPreviewError('Aucune caméra trouvée.');
        } else {
          setPreviewStatus('blocked');
          setPreviewError('Erreur d\'accès à la caméra.');
        }
      }
    };

    if (isCameraOn) {
      startPreview();
    } else {
      // Stop stream when camera is off
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setPreviewStatus('idle');
    }

    return () => {
      mounted = false;
      // Only stop if this is the stream we created
      if (previewStream && streamRef.current === previewStream) {
        previewStream.getTracks().forEach(track => track.stop());
        if (streamRef.current === previewStream) {
          streamRef.current = null;
        }
      }
    };
  }, [isCameraOn, selectedCameraId]);

  // Monitor connection quality and stream stability
  useEffect(() => {
    if (!isCallActive) return;

    let stabilityCheckCount = 0;
    let degradationCount = 0;

    const monitorInterval = setInterval(() => {
      try {
        // Monitor video stream stability
        if (videoRef.current && streamRef.current) {
          const videoTrack = streamRef.current.getVideoTracks()[0];
          if (videoTrack) {
            // Check if stream is stable
            const isLive = videoTrack.readyState === 'live';
            const isEnabled = videoTrack.enabled && !videoTrack.muted;
            const hasEnded = videoTrack.readyState === 'ended';

            if (hasEnded || !isLive) {
              setStreamStability('unstable');
              setConnectionQuality('poor');
              return;
            }

            if (!isEnabled) {
              degradationCount++;
              if (degradationCount > 3) {
                setStreamStability('degraded');
              }
            } else {
              degradationCount = 0;
              stabilityCheckCount++;

              // Check video element properties for quality indicators
              const video = videoRef.current;
              if (video) {
                const videoWidth = video.videoWidth || 0;
                const videoHeight = video.videoHeight || 0;

                // If video dimensions are very low, quality is degraded
                if (videoWidth < 320 || videoHeight < 240) {
                  setStreamStability('degraded');
                  setConnectionQuality('fair');
                } else {
                  setStreamStability('stable');
                  // Determine quality based on resolution
                  if (videoWidth >= 1280 && videoHeight >= 720) {
                    setConnectionQuality('excellent');
                  } else if (videoWidth >= 640 && videoHeight >= 480) {
                    setConnectionQuality('good');
                  } else {
                    setConnectionQuality('fair');
                  }
                }
              }
            }
          } else {
            // No video track available - this is normal for voice-only calls
            // Don't degrade quality, keep stable
            setStreamStability('stable');
          }
        } else {
          // No local video stream - this is normal for voice-only calls
          // Don't degrade quality, just keep previous state
        }
      } catch (error) {
        console.warn('Error monitoring connection quality:', error);
        setStreamStability('unstable');
        setConnectionQuality('fair');
      }
    }, 2000); // Check every 2 seconds

    return () => clearInterval(monitorInterval);
  }, [isCallActive]);

  // Auto-scroll transcription to bottom
  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts]);

  const pushTranscript = useCallback((role: 'student' | 'assistant', text: string) => {
    setTranscripts(prev => {
      const entry: TranscriptEntry = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        role,
        text,
        timestamp: Date.now()
      };
      const next = [...prev, entry];
      return next.slice(-80);
    });
  }, []);

  const handleStartCall = async () => {
    try {
      // Prevent duplicate calls if already starting
      if (isStartingCall.current) {
        console.warn(' Immigration call already starting, ignoring duplicate request');
        return;
      }

      if (isConnecting || isCallActive) {
        return;
      }

      isStartingCall.current = true;
      setConnectionError(null);
      setIsConnecting(true);

      if (!simulationId) {
        setIsConnecting(false);
        toast.error(t_('Simulation introuvable', 'Simulation not found'));
        return;
      }

      if (simulation?.status === 'ACTIVE' && isCallActive) {
        setIsConnecting(false);
        toast.info(t_('Simulation déjà en cours...', 'Simulation already running...'));
        return;
      }

      const targetDuration = simulation?.duration || 600; // 10 minutes default
      remainingTimeRef.current = targetDuration;
      setTimeRemaining(targetDuration);
      setCallDuration(0);

      const startUrl = token
        ? `/immigration-simulation/start/${simulationId}?token=${token}`
        : `/immigration-simulation/start/${simulationId}`;

      const response = await apiClient.post(startUrl, {});

      if (!response.success) {
        setIsConnecting(false);
        toast.error(response.error?.message || response.message || t_('Erreur lors du démarrage', 'Failed to start simulation'));
        return;
      }

      const rawPayload = (response.data ?? response ?? {}) as StartSessionPayload;
      const payload: StartSessionPayload = rawPayload.data ? { ...rawPayload, ...rawPayload.data } : rawPayload;

      const assistantId =
        payload.assistant?.id ||
        payload.assistantId ||
        payload.vapiAssistantId ||
        null;

      if (!assistantId) {
        setIsConnecting(false);
        toast.error(t_('Assistant vocal introuvable', 'Voice assistant not available'));
        return;
      }

      // Extract assistantOverrides for fast start (like voice simulation)
      const assistantOverrides = payload.assistantOverrides;

      // Initialize VAPI and start call DIRECTLY (like working simulator)
      const { default: Vapi } = await import('@vapi-ai/web');
      const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;

      if (!publicKey) {
        setIsConnecting(false);
        toast.error(t_('Configuration VAPI manquante', 'VAPI configuration missing'));
        return;
      }

      // Initialize VAPI on button click (like working simulator)
      vapiRef.current = new Vapi(publicKey);

      // Set up event listeners
      vapiRef.current.on('call-start', (data: any) => {
        console.log(' Immigration VAPI call started', data);
        isStartingCall.current = false; // Reset race protection
        setIsCallActive(true);
        setIsConnecting(false);
        setConnectionQuality('excellent'); // Reset on call start
        setStreamStability('stable');
        const duration = simulation?.duration || 600;
        remainingTimeRef.current = duration;
        maxDurationRef.current = duration;
        setCallDuration(0);
        setTimeRemaining(duration);
        const realCallId = data?.id || data?.callId || data?.call?.id;
        if (realCallId && !realCallId.startsWith('web-call-')) {
          callIdRef.current = realCallId;
          sendCallIdToBackend(realCallId);
        }
      });

      // Additional fallback: speech-start also indicates an active call
      vapiRef.current.on('speech-start', () => {
        // Guard: don't reactivate if call is ending or already ended
        if (endingCallRef.current || !vapiRef.current) return;
        setIsCallActive(prev => prev || true);
        setIsConnecting(false);
        isStartingCall.current = false;
      });

      vapiRef.current.on('call-end', (event: any) => {
        console.log('📞 Immigration VAPI call ended', event);
        setIsConnecting(false);
        handleEndCall({
          skipStop: true,
          reason: event?.reason || event?.endedReason || 'vapi-call-end'
        });
      });

      vapiRef.current.on('message', (message: any) => {
        // FALLBACK: if call-start event was missed, first message proves call is alive
        // Guard: don't reactivate if call is ending or already ended
        if (endingCallRef.current || !vapiRef.current) return;
        setIsCallActive(prev => prev || true);
        setIsConnecting(false);
        isStartingCall.current = false;

        if (message.type === 'transcript' && message.transcript) {
          pushTranscript(message.role === 'user' ? 'student' : 'assistant', message.transcript);
        }
        const messageCallId = message?.callId || message?.call?.id || message?.call?.callId;
        if (messageCallId && !messageCallId.startsWith('web-call-')) {
          sendCallIdToBackend(messageCallId);
        }
      });

      vapiRef.current.on('error', (error: any) => {
        // Ignore empty error objects (VAPI sometimes emits these during initialization)
        const errorMessage = error?.message || error?.error?.message || error?.errorMsg;
        const hasRealError = errorMessage && typeof errorMessage === 'string' && errorMessage.trim().length > 0;

        if (!hasRealError) {
          console.warn('VAPI emitted empty error event, ignoring', error);
          return;
        }

        console.error('VAPI error (immigration):', errorMessage, error);
        isStartingCall.current = false;
        setIsConnecting(false);
        setConnectionError(errorMessage);
        toast.error(errorMessage);
        setIsCallActive(false);
      });

      // Start the call immediately with assistantOverrides for fast start
      console.log(' Starting Vapi call with assistantId:', assistantId, 'assistantOverrides:', !!assistantOverrides);
      await vapiRef.current.start(assistantId, assistantOverrides || undefined);
    } catch (error) {
      console.error('Error starting call:', error);
      isStartingCall.current = false; // Reset race protection
      setIsConnecting(false);
      const message = error instanceof Error ? error.message : t_('Erreur de connexion', 'Connection error');
      setConnectionError(message);
      toast.error(message);
    }
  };

  const toggleMute = async () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = isMuted;
      });
      setIsMuted(!isMuted);
    } else if (!isMuted) {
      // Request microphone access if not already available
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: selectedMicrophoneId
            ? { deviceId: { exact: selectedMicrophoneId } }
            : true
        });
        if (streamRef.current) {
          audioStream.getAudioTracks().forEach(track => {
            streamRef.current!.addTrack(track);
          });
        } else {
          streamRef.current = audioStream;
        }
        setIsMuted(false);
      } catch (error) {
        console.error('Error accessing microphone:', error);
        toast.error(t_('Impossible d\'accéder au microphone', 'Cannot access microphone'));
      }
    }
  };

  const toggleCamera = () => {
    setIsCameraOn(!isCameraOn);
    // The useEffect will handle starting/stopping the camera stream
  };

  if (loading) {
    // Show minimal loading state inline instead of full page
    return null; // Return null to prevent flash, component will render when ready
  }


  // Show error page for ended simulations
  if (errorCode === 'SIMULATION_ENDED') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full dark:bg-gray-900/50 dark:border-gray-800">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">{t_('Simulation Terminée', 'Simulation Ended')}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            <Button onClick={() => router.push('/immigration-simulations/results?id=' + simulationId)} className="mr-2">
              {t_('Voir les Résultats', 'View Results')}
            </Button>
            <Button variant="outline" onClick={() => router.push('/immigration-simulations')}>
              {t_('Retour', 'Back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full dark:bg-gray-900/50 dark:border-gray-800">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">{t_('Erreur', 'Error')}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            <Button onClick={() => router.push('/immigration-simulations')}>
              {t_('Retour', 'Back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!simulation) {
    return null;
  }

  // Parse bookingType from personalInfo if available
  let bookingType: 'AUTO' | 'MANUAL' = 'AUTO';
  try {
    if (simulation.personalInfo) {
      const personalInfoParsed = typeof simulation.personalInfo === 'string'
        ? JSON.parse(simulation.personalInfo)
        : simulation.personalInfo;
      bookingType = personalInfoParsed?.bookingType || 'AUTO';
    }
  } catch (e) {
    // If parsing fails, default to AUTO
    console.warn('Failed to parse personalInfo for bookingType:', e);
  }

  const now = new Date();
  let canStart = false;
  let minutesUntilStart: number | null = null;

  // For AUTO bookings or if scheduledDate is null/undefined, allow immediate access
  if (bookingType === 'AUTO' || !simulation.scheduledDate) {
    canStart = true;
  } else {
    // For MANUAL bookings, check time-based access
    try {
      const scheduledDate = new Date(simulation.scheduledDate);

      // Check if date is valid
      if (isNaN(scheduledDate.getTime())) {
        // Invalid date - treat as AUTO booking
        console.warn('Invalid scheduledDate, treating as AUTO booking');
        canStart = true;
      } else {
        const timeUntilStart = scheduledDate.getTime() - now.getTime();
        minutesUntilStart = timeUntilStart / (1000 * 60);
        const simulationEnd = new Date(scheduledDate.getTime() + simulation.duration * 1000);

        // Accessible if:
        // - 5 minutes or less before start (minutesUntilStart between 0 and 5)
        // - During simulation (after start but before end)
        canStart = (minutesUntilStart <= 5 && minutesUntilStart >= 0) || (now >= scheduledDate && now <= simulationEnd);
      }
    } catch (e) {
      // If date parsing fails, allow access (treat as AUTO)
      console.warn('Error parsing scheduledDate, treating as AUTO booking:', e);
      canStart = true;
    }
  }

  // If simulation is already ACTIVE, always allow access
  if (simulation.status === 'ACTIVE') {
    canStart = true;
  }

  // Block start if simulation is already completed, evaluating, or cancelled
  if (['COMPLETED', 'EVALUATING', 'CANCELLED'].includes(simulation.status)) {
    canStart = false;
  }

  // Voice avatar mapping from booking page
  const getVoiceAvatar = (voiceId?: string) => {
    const voiceAvatarMap: Record<string, string> = {
      'france_male_1': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces',
      'france_male_2': 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=faces',
      'france_female_1': 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces',
      'france_female_2': 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=150&h=150&fit=crop&crop=faces',
      'quebec_male_1': 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&h=150&fit=crop&crop=faces', // Antoine (Québec)
      'quebec_male_2': 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=faces',
      'quebec_female_1': 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=faces',
      'belgium_male_1': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=faces',
      'belgium_female_1': 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=faces'
    };

    if (voiceId && voiceAvatarMap[voiceId]) {
      return voiceAvatarMap[voiceId];
    }

    // Default fallback
    return 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&h=400&fit=crop';
  };

  // Get real AI name from simulation data
  const getAIDisplayName = () => {
    if (simulation?.questionsData) {
      const questionsData = typeof simulation.questionsData === 'string'
        ? JSON.parse(simulation.questionsData)
        : simulation.questionsData;

      // Get voice name from questionsData (set by backend when creating assistant)
      if (questionsData?.voiceName) {
        return questionsData.voiceName;
      }

      // Fallback: construct name from voice ID if available
      if (questionsData?.voiceId) {
        const voiceId = questionsData.voiceId;
        // Map voice IDs to display names
        const voiceNameMap: Record<string, string> = {
          'france_male_1': 'Henri (France)',
          'france_male_2': 'Monsieur Dubois (France)',
          'france_female_1': 'Denise (France)',
          'france_female_2': 'Josephine (France)',
          'quebec_male_1': 'Antoine (Québec)',
          'quebec_male_2': 'Jean (Québec)',
          'quebec_female_1': 'Sylvie (Québec)',
          'belgium_male_1': 'Gerard (Belgique)',
          'belgium_female_1': 'Charline (Belgique)'
        };
        return voiceNameMap[voiceId] || (simulation.voicePreference === 'MALE' ? 'Agente' : 'Agente');
      }
    }

    // Final fallback based on voice preference
    return simulation?.voicePreference === 'MALE' ? 'Agente' : 'Agente';
  };

  const assistantDisplayName = getAIDisplayName();

  // Phase + progress are only meaningful after simulation data is fully loaded.
  // When simulation is null/loading, hide cards entirely to avoid showing stale fallbacks.
  const isSimulationReady = !!simulation && typeof simulation.duration === 'number' && simulation.duration > 0;
  const effectiveMaxDuration = isSimulationReady ? simulation!.duration : 0;
  const getCurrentPhase = () => {
    if (!isSimulationReady || effectiveMaxDuration === 0) {
      return { phase: 'A', label: 'Phase 1/3', description: 'Échauffement', color: 'bg-blue-500' };
    }
    const progress = callDuration / effectiveMaxDuration;
    if (progress < 0.3) return { phase: 'A', label: 'Phase 1/3', description: 'Échauffement', color: 'bg-blue-500' };
    if (progress < 0.7) return { phase: 'B', label: 'Phase 2/3', description: 'Principal', color: 'bg-purple-500' };
    return { phase: 'C', label: 'Phase 3/3', description: 'Avancé', color: 'bg-orange-500' };
  };

  const currentPhase = getCurrentPhase();
  const progressPercentage = isSimulationReady && effectiveMaxDuration > 0
    ? (callDuration / effectiveMaxDuration) * 100
    : 0;
  // Only show timer/phase/progress cards when simulation data is fully loaded and call is starting/active
  const showLiveCards = isSimulationReady && (isCallActive || isConnecting);

  // Get AI avatar - prioritize from questionsData, fallback to voice ID mapping
  const getAIAvatar = () => {
    if (simulation?.questionsData && typeof simulation.questionsData === 'object') {
      const questionsData = simulation.questionsData as any;
      if (questionsData.voiceAvatar) {
        return questionsData.voiceAvatar;
      }
      // Get from voice ID if available
      if (questionsData.voiceId) {
        return getVoiceAvatar(questionsData.voiceId);
      }
    }
    // Fallback to voice preference
    if (simulation?.voicePreference === 'MALE') {
      return getVoiceAvatar('quebec_male_1'); // Default to Antoine
    }
    return getVoiceAvatar('france_female_1'); // Default female
  };

  const aiAvatar = getAIAvatar();

  // Get user profile picture
  const actualUser = (userProfile as any)?.user || userProfile;
  const dbProfileImage = actualUser?.profileImage || actualUser?.profilePicture;
  const userEmail = actualUser?.email || userProfile?.email || '';
  const userName = actualUser?.firstName && actualUser?.lastName
    ? `${actualUser.firstName} ${actualUser.lastName}`
    : actualUser?.name || userProfile?.name || '';
  const userInitials = userName
    ? userName.split(' ').map((n: string) => n.charAt(0)).join('').toUpperCase().slice(0, 2) || userEmail.charAt(0).toUpperCase() || 'U'
    : userEmail
      ? userEmail.charAt(0).toUpperCase()
      : 'U';

  const userProfileImageUrl = dbProfileImage && dbProfileImage.trim() !== ''
    ? (dbProfileImage.startsWith('http') || dbProfileImage.startsWith('//')
      ? dbProfileImage
      : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()}${dbProfileImage.startsWith('/') ? '' : '/'}${dbProfileImage}`)
    : getComprehensiveProfilePictureUrl(userEmail, '');

  // Format elapsed time
  const formatElapsedTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Format time remaining in French
  const formatTimeRemaining = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Get connection quality text in French
  const getConnectionQualityText = () => {
    switch (connectionQuality) {
      case 'excellent':
        return 'Excellent';
      case 'good':
        return 'Bon';
      case 'fair':
        return 'Moyen';
      case 'poor':
        return 'Faible';
      default:
        return 'Excellent';
    }
  };

  // Download transcript handler
  const handleDownloadTranscript = () => {
    const transcriptText = transcripts.map(entry => {
      const time = new Date(entry.timestamp).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
      });
      const speaker = entry.role === 'assistant' ? assistantDisplayName : 'Vous';
      return `[${time}] ${speaker}: ${entry.text}`;
    }).join('\n\n');

    const blob = new Blob([transcriptText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription-immigration-${simulationId}-${new Date().toISOString()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-screen bg-white flex flex-col overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between px-8 py-4 border-b border-gray-200 bg-white z-10">
        <div className="flex items-center gap-4">
          {/* Removed Aura logo and Professional Simulation text */}
        </div>
        <div className="flex items-center gap-4">
          {isCallActive && (
            <>
              {/* Time Elapsed - Enhanced Design */}
              <div className="flex items-center gap-3 bg-gradient-to-r from-gray-50 to-gray-100 px-4 py-2.5 rounded-xl border border-gray-200 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="relative flex h-3 w-3">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${streamStability === 'stable' ? 'bg-[#2ECC71]' :
                      streamStability === 'degraded' ? 'bg-yellow-500' :
                        'bg-red-500'
                      } opacity-75`}></span>
                    <span className={`relative inline-flex rounded-full h-3 w-3 ${streamStability === 'stable' ? 'bg-[#2ECC71]' :
                      streamStability === 'degraded' ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}></span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
                      Temps écoulé
                    </span>
                    <span className="text-lg font-bold text-black tabular-nums">
                      {formatElapsedTime(callDuration)}
                    </span>
                  </div>
                </div>
                <div className="h-8 w-px bg-gray-300"></div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
                    Restant
                  </span>
                  <span className="text-lg font-bold text-black tabular-nums">
                    {formatTimeRemaining(timeRemaining)}
                  </span>
                </div>
              </div>

              {/* Connection Quality - Enhanced Design */}
              <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${connectionQuality === 'excellent' ? 'bg-green-50 border-green-200' :
                connectionQuality === 'good' ? 'bg-blue-50 border-blue-200' :
                  connectionQuality === 'fair' ? 'bg-yellow-50 border-yellow-200' :
                    'bg-red-50 border-red-200'
                }`}>
                <Wifi className={`h-4 w-4 ${connectionQuality === 'excellent' ? 'text-green-600' :
                  connectionQuality === 'good' ? 'text-blue-600' :
                    connectionQuality === 'fair' ? 'text-yellow-600' :
                      'text-red-600'
                  }`} />
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
                    Qualité
                  </span>
                  <span className={`text-sm font-semibold ${connectionQuality === 'excellent' ? 'text-green-700' :
                    connectionQuality === 'good' ? 'text-blue-700' :
                      connectionQuality === 'fair' ? 'text-yellow-700' :
                        'text-red-700'
                    }`}>
                    {getConnectionQualityText()}
                  </span>
                </div>
              </div>

              {/* Phase Indicator - Matching Voice Simulation */}
              {showLiveCards && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className={`w-2 h-2 rounded-full ${currentPhase.color}`}></div>
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">
                      {currentPhase.label}
                    </span>
                    <span className="text-sm font-semibold text-black">
                      {currentPhase.description}
                    </span>
                  </div>
                </div>
              )}

              {/* Progress Bar - Matching Voice Simulation */}
              {showLiveCards && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white shadow-sm min-w-[120px]">
                  <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-orange-500 transition-all duration-1000 ease-linear"
                      style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-xs font-medium text-gray-600 min-w-[35px] text-right">
                    {Math.round(progressPercentage)}%
                  </span>
                </div>
              )}

              {/* Live Badge */}
            <span className="bg-[#2ECC71]/20 text-[#27AE60] text-xs font-bold px-3 py-1.5 rounded-full border border-[#2ECC71]/20 shadow-sm">
              EN DIRECT
            </span>
          </>
        )}
      </div>
    </header>

    {/* Main Content - Scrollable only for transcription */}
      <main className="flex-1 bg-gradient-to-br from-blue-50 via-white to-indigo-50 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-8 py-8">
          {/* Video Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* User Video */}
            <div className="relative aspect-video bg-gray-900 rounded-2xl overflow-hidden shadow-xl">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={isMuted}
                className="w-full h-full object-cover"
                style={{ opacity: isCameraOn ? 1 : 0, transition: 'opacity 0.3s ease' }}
              />
              {!isCameraOn && (
                <div className="absolute inset-0 bg-gray-900 flex items-center justify-center">
                  <VideoOff className="h-24 w-24 text-gray-600" />
                </div>
              )}
              {/* Overlay Elements */}
              <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-2">
                <span className="text-sm font-medium text-black">Vous (Étudiant)</span>
                {!isMuted && <Mic className="h-4 w-4 text-[#2ECC71]" />}
                {isMuted && <MicOff className="h-4 w-4 text-gray-400" />}
              </div>
              {isCameraOn && (
                <div className="absolute top-4 right-4 flex items-center gap-2">
                  <div className="bg-black/40 text-white px-2 py-1 rounded text-xs backdrop-blur-md">HD</div>
                  {isCallActive && (
                    <div className={`px-2 py-1 rounded text-xs backdrop-blur-md font-medium ${streamStability === 'stable' ? 'bg-green-500/80 text-white' :
                      streamStability === 'degraded' ? 'bg-yellow-500/80 text-white' :
                        'bg-red-500/80 text-white'
                      }`}>
                      {streamStability === 'stable' ? '✓ Stable' :
                      streamStability === 'degraded' ? '⚠ Dégradé' :
                        '✗ Instable'}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* AI Evaluator View */}
            <div className="relative aspect-video bg-gray-50 rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-4">
              <div className="relative">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-lg">
                  <Image
                    src={aiAvatar}
                    alt={assistantDisplayName}
                    width={128}
                    height={128}
                    className="w-full h-full object-cover"
                  />
                </div>
                {/* Audio Wave Animation */}
                {isCallActive && (
                  <div className="absolute -bottom-2 right-0 bg-[#2ECC71] rounded-full p-1.5 border-2 border-white shadow-sm flex items-center justify-center">
                    <Volume2 className="h-4 w-4 text-white animate-pulse" />
                  </div>
                )}
              </div>
              <div className="text-center">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                  {assistantDisplayName}
                </h3>
                <p className="text-sm text-gray-500">
                  {simulation?.immigrationType === 'CAMPUS_FRANCE' ? 'Agent Campus France' :
                    simulation?.immigrationType === 'BELGIQUE_VLS' ? 'Consulaire Belgique VLS-TS' :
                      'Agent MIFI Québec'}
                </p>
                {isCallActive && (
                  <div className="mt-3 flex items-center justify-center gap-1">
                    <div className="w-2 h-2 bg-[#2ECC71] rounded-full animate-pulse"></div>
                    <span className="text-xs text-gray-500">En ligne</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Transcription Section - Scrollable */}
          {showTranscription && (
            <section className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-[#2ECC71]" />
                  Transcription
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDownloadTranscript}
                    className="text-gray-500 hover:text-gray-700 p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    title="Télécharger la transcription"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="h-96 overflow-y-auto p-6 space-y-4">
                {transcripts.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p className="text-sm">Aucune transcription pour le moment</p>
                    <p className="text-xs text-gray-400 mt-1">La transcription apparaîtra ici dès que l'appel commencera</p>
                  </div>
                ) : (
                  transcripts.map((entry, index) => (
                    <div key={index} className={`flex gap-4 ${entry.role === 'student' ? 'flex-row-reverse' : ''}`}>
                      {entry.role === 'assistant' ? (
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-gray-200 flex-shrink-0">
                          <Image
                            src={aiAvatar}
                            alt={assistantDisplayName}
                            width={32}
                            height={32}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <Avatar className="w-8 h-8 border border-gray-200">
                          <AvatarImage src={userProfileImageUrl} alt={userName || userEmail} />
                          <AvatarFallback className="bg-[#2ECC71] text-black font-semibold text-xs">
                            {userInitials}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div className={`flex-1 ${entry.role === 'student' ? 'relative' : ''}`}>
                        {entry.role === 'student' && (
                          <div className="absolute -left-[52px] top-0 bottom-0 w-1 bg-[#2ECC71] rounded-r-full"></div>
                        )}
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="font-semibold text-sm text-black">
                            {entry.role === 'assistant' ? assistantDisplayName : 'Vous'}
                          </span>
                          <span className="text-xs text-gray-400">
                            {new Date(entry.timestamp).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <p className="text-gray-700 leading-relaxed text-[15px]">
                          {entry.text}
                          {entry.role === 'student' && entry === transcripts[transcripts.length - 1] && (
                            <span className="text-gray-400 animate-pulse ml-1">|</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </section>
          )}
        </div>
      </main>

    {/* Bottom Control Bar */}
    <footer className="bg-white border-t border-gray-100 py-4 px-6 flex justify-center items-center shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.05)] z-20">
      <div className="flex items-center gap-3">
        {/* Mic Toggle */}
        <button
          onClick={toggleMute}
          className="w-12 h-12 rounded-full bg-gray-100 hover:bg-gray-200 text-black flex items-center justify-center transition-colors duration-200 border border-gray-200"
          disabled={!isCallActive && !canStart}
        >
          {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
        </button>

        {/* Camera Toggle */}
          <button
            onClick={toggleCamera}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-200 ${isCameraOn
              ? 'bg-[#2ECC71] hover:bg-[#27AE60] text-white shadow-md shadow-[#2ECC71]/20'
              : 'bg-gray-100 hover:bg-gray-200 text-black border border-gray-200'
              }`}
            disabled={!isCallActive && !canStart}
          >
            {isCameraOn ? <Video className="h-6 w-6" /> : <VideoOff className="h-6 w-6" />}
          </button>

          {/* Transcription Toggle */}
          <button
            onClick={() => setShowTranscription(!showTranscription)}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-200 border ${showTranscription
              ? 'bg-[#2ECC71] hover:bg-[#27AE60] text-white border-[#2ECC71]'
              : 'bg-gray-100 hover:bg-gray-200 text-black border-gray-200'
              }`}
          >
            <Subtitles className="h-6 w-6" />
          </button>

          <div className="w-4"></div>

          {/* End Call / Start Button */}
          {!isCallActive ? (
            <Button
              onClick={handleStartCall}
              disabled={!canStart || isConnecting}
              className="h-12 px-8 rounded-full bg-[#2ECC71] hover:bg-[#27AE60] text-black font-semibold flex items-center gap-2 transition-colors duration-200 shadow-sm disabled:opacity-50"
            >
              {isConnecting ? (
                <>
                  <div className="h-5 w-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  Connexion...
                </>
              ) : (
                <>
                  <PhoneOff className="h-5 w-5 rotate-135" />
                  Démarrer la simulation
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={() => handleEndCall()}
              className="h-12 px-8 rounded-full bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-2 transition-colors duration-200 shadow-sm"
            >
              <PhoneOff className="h-5 w-5" />
              <span>Terminer la simulation</span>
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

export default function ImmigrationSimulationRoomPage() {
  return (
    <SharedDataProvider>
      <ImmigrationSimulationRoomContent />
    </SharedDataProvider>
  );
}

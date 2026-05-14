'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SharedDataProvider, useSharedData } from '@/components/shared-data-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  AlertCircle,
  Wifi,
  Subtitles,
  PhoneOff,
  Download
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getComprehensiveProfilePictureUrl } from '@/lib/utils/profilePicture';
import { toast } from 'sonner';
import { useLanguage } from '@/components/language-provider';
import { apiClient } from '@/lib/api-client';
import Image from 'next/image';
import { VoiceSimulationLoader } from '@/components/voice-simulation-loader';
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

type TranscriptEntry = {
  id: string;
  role: 'student' | 'assistant';
  text: string;
  timestamp: number;
};

interface VoiceSimulation {
  id: string;
  scheduledDate: string;
  voicePreference: string;
  vapiSessionId?: string;
  status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  duration: number;
  assistantId?: string;
  questionsData?: {
    voiceName?: string;
    voiceAvatar?: string;
    [key: string]: any;
  } | null;
}

// Removed VapiConfig interface - using NEXT_PUBLIC_VAPI_PUBLIC_KEY directly

function SimulationRoomContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userProfile } = useSharedData();
  const { t, lang } = useLanguage();
  const simulationId = (params?.id as string | undefined) || undefined;
  const token = (searchParams?.get('token') || null) as string | null;

  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  const [simulation, setSimulation] = useState<VoiceSimulation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorData, setErrorData] = useState<any>(null);
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [callDuration, setCallDuration] = useState(0); // Elapsed time in seconds
  const [timeRemaining, setTimeRemaining] = useState(600); // Remaining time in seconds (10 min)
  const [hasSeenGuide, setHasSeenGuide] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'ready' | 'blocked'>('idle');
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showTranscription, setShowTranscription] = useState(true);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [availableMicrophones, setAvailableMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [selectedMicrophoneId, setSelectedMicrophoneId] = useState<string | null>(null);
  const [connectionQuality, setConnectionQuality] = useState<'excellent' | 'good' | 'fair' | 'poor'>('excellent');
  const [networkStats, setNetworkStats] = useState<{
    packetLoss?: number;
    jitter?: number;
    latency?: number;
    bandwidth?: number;
  }>({});
  const [streamStability, setStreamStability] = useState<'stable' | 'unstable' | 'degraded'>('stable');
  // REMOVED: micPermissionGranted, micPermissionError, isInitializingVapi, vapiPublicKey, vapiConfigError - no initialization needed

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const remainingTimeRef = useRef<number>(600); // Track remaining time in ref to avoid loops
  const callIdRef = useRef<string | null>(null);
  const vapiRef = useRef<any>(null);
  const endingCallRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Define handleEndCall FIRST to avoid initialization errors (used in VAPI listeners)
  const sendCallIdToBackend = useCallback(async (callId: string | null | undefined) => {
    if (!callId || !simulationId) {
      console.warn('⚠️ sendCallIdToBackend called with invalid params:', { callId, simulationId });
      return;
    }

    // Validate callId format - reject fake IDs and ensure real format
    if (callId.startsWith('web-call-')) {
      console.warn('⚠️ Rejecting fake placeholder callId:', callId);
      return; // Ignore fake placeholder IDs
    }

    // Vapi uses UUID format for web calls (e.g., "019a9a64-b0cd-7224-986b-285af959b77a")
    // Accept UUID format (36 chars with dashes) OR legacy call_ prefix format, reject web-call-
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callId);
    const isLegacyFormat = callId.startsWith('call_');
    if (!isUUID && !isLegacyFormat && callId.startsWith('web-call-')) {
      console.warn('⚠️ Rejecting invalid callId format:', callId);
      return;
    }

    console.log('📤 sendCallIdToBackend called:', { callId, simulationId });

    // Store in ref immediately
    callIdRef.current = callId;
    console.log('✅ Stored callId in ref:', callIdRef.current);

    // Store in localStorage as backup (survives refresh/crash)
    try {
      localStorage.setItem(`vapi-callId-${simulationId}`, callId);
      console.log('✅ Stored callId in localStorage');
    } catch (e) {
      console.warn('⚠️ localStorage unavailable:', e);
      // localStorage might be disabled, continue anyway
    }

    const updateUrl = token
      ? `/voice-simulation/update-call-id/${simulationId}?token=${token}`
      : `/voice-simulation/update-call-id/${simulationId}`;

    console.log('📤 Sending callId to backend:', { updateUrl, callId });

    // FIX #5: Enhanced retry logic with exponential backoff
    let lastError: any = null;
    const maxAttempts = 3;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        console.log(`📤 Attempt ${attempt + 1}/${maxAttempts} to sync callId...`);
        const response = await apiClient.post(updateUrl, { callId });
        if (response.success) {
          console.log('✅ Synced callId with backend successfully:', {
            simulationId,
            callId,
            updateUrl,
            attempt: attempt + 1
          });
          return; // Success, exit
        }
        lastError = new Error(response.error?.message || response.message || 'Update failed');
        console.warn(`⚠️ Attempt ${attempt + 1} failed:`, lastError.message);
      } catch (err: any) {
        lastError = err;
        console.warn(`⚠️ Attempt ${attempt + 1} threw error:`, {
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
    console.error('❌ Failed to sync callId with backend after all retries:', {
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
    console.log('⚠️ Keeping callIdRef for /end request even though sync failed:', callIdRef.current);
  }, [simulationId, token]);

  const recoverCallId = useCallback(async (): Promise<string | null> => {
    const validate = (id: string | null | undefined): string | null => {
      // Accept UUID format or call_ prefix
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
        const backupCallId = localStorage.getItem(`vapi-callId-${simulationId}`);
        if (validate(backupCallId)) {
          resolvedCallId = backupCallId as string;
          callIdRef.current = resolvedCallId;
          console.log('📞 Recovered callId from localStorage during end flow:', resolvedCallId);
          return resolvedCallId;
        }
      } catch (e) {
        // localStorage unavailable, continue
      }
    }

    if (!resolvedCallId && vapiRef.current && typeof vapiRef.current.getActiveCall === 'function') {
      try {
        const activeCall = vapiRef.current.getActiveCall();
        const polledCallId = validate(activeCall?.id || activeCall?.callId);
        if (polledCallId) {
          resolvedCallId = polledCallId;
          callIdRef.current = resolvedCallId;
          console.log('📞 Recovered callId via Vapi SDK getActiveCall():', resolvedCallId);
          // Sync to backend in case it never received it
          await sendCallIdToBackend(resolvedCallId);
          return resolvedCallId;
        }
      } catch (pollError) {
        console.warn('⚠️ Failed to recover callId from Vapi SDK:', pollError);
      }
    }

    if (!resolvedCallId && simulationId) {
      try {
        const simulationResponse = await apiClient.get(`/voice-simulation/${simulationId}`);
        const dbCallId = validate((simulationResponse?.data as any)?.vapiSessionId);
        if (dbCallId) {
          resolvedCallId = dbCallId;
          callIdRef.current = resolvedCallId;
          console.log('📞 Recovered callId from backend simulation data:', resolvedCallId);
          return resolvedCallId;
        }
      } catch (dbError) {
        console.warn('⚠️ Failed to recover callId from backend simulation data:', dbError);
      }
    }

    return null;
  }, [simulationId, sendCallIdToBackend]);

  const handleEndCall = useCallback(async (options?: { skipStop?: boolean; reason?: string }) => {
    if (endingCallRef.current) {
      console.log('⚠️ handleEndCall already running, skipping duplicate call', {
        reason: options?.reason
      });
      return;
    }
    endingCallRef.current = true;

    const cleanupAfterCall = () => {
      // Clear callIdRef and localStorage when call ends
      callIdRef.current = null;
      if (simulationId) {
        try {
          localStorage.removeItem(`vapi-callId-${simulationId}`);
        } catch (e) {
          // localStorage might be disabled
        }
      }

      vapiRef.current = null;

      // Clear polling interval if still active
      if ((window as any).__vapiPollingInterval) {
        clearInterval((window as any).__vapiPollingInterval);
        delete (window as any).__vapiPollingInterval;
      }

      // Clear polling timeout if still active (legacy)
      if ((window as any).__vapiPollingTimeout) {
        clearTimeout((window as any).__vapiPollingTimeout);
        delete (window as any).__vapiPollingTimeout;
      }

      // Clear verification timeout if still active
      if ((window as any).__vapiVerifyTimeout) {
        clearTimeout((window as any).__vapiVerifyTimeout);
        delete (window as any).__vapiVerifyTimeout;
      }

      endingCallRef.current = false;
    };

    try {
      console.log('🛑 handleEndCall called', {
        hasVapiRef: !!vapiRef.current,
        reason: options?.reason,
        skipStop: options?.skipStop
      });

      // Set isCallActive to false FIRST to stop timer and prevent re-entry
      setIsCallActive(false);

      // Stop timer immediately
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // FIX #1: Recover callId FIRST (while call is still active) - BEFORE stopping call
      // This allows recovery method #3 (getActiveCall) to work
      const ensuredCallId = await recoverCallId();
      console.log('🔍 Recovered callId (before stopping call):', ensuredCallId ? 'found' : 'not found', ensuredCallId);

      // Stop VAPI call (AFTER recovery, so getActiveCall() can work)
      if (vapiRef.current && !options?.skipStop) {
        try {
          console.log('🛑 Stopping VAPI call...');
          await vapiRef.current.stop();
          console.log('✅ VAPI call stopped successfully');
        } catch (e: any) {
          console.warn('⚠️ Error stopping VAPI call (non-critical):', e?.message || e);
          // Continue even if VAPI stop fails
        }
      } else if (options?.skipStop) {
        console.log('⏭️ Skipping VAPI stop (already ended)');
      }

      // Stop media stream if active
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      // FIX #2: Always send to backend (even if callId is null) - backend has fallback logic
      // Removed abort logic - backend can handle missing callId gracefully
      // Notify backend
      try {
        // Use apiClient for proper authentication handling
        const endUrl = `/voice-simulation/end/${simulationId}`;

        // Always send callId in request body - backend will use it or fall back to DB
        // Try multiple sources: recovered → ref → localStorage → null
        let callIdToSend = ensuredCallId || callIdRef.current;

        // Fallback to localStorage if ref is empty (survives refresh)
        if (!callIdToSend && simulationId) {
          try {
            const backupCallId = localStorage.getItem(`vapi-callId-${simulationId}`);
            const isUUID = backupCallId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(backupCallId);
            const isLegacyFormat = backupCallId && backupCallId.startsWith('call_');
            if (backupCallId && (isUUID || isLegacyFormat)) {
              callIdToSend = backupCallId;
              callIdRef.current = backupCallId; // Restore to ref
            }
          } catch (e) {
            // localStorage might be disabled, continue
          }
        }

        // Validate callId format if present (reject web-call-, accept call_ or null)
        // Accept UUID format or call_ prefix, reject web-call-
        const isUUID = callIdToSend && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callIdToSend);
        const isLegacyFormat = callIdToSend && callIdToSend.startsWith('call_');
        const validatedCallId = (isUUID || isLegacyFormat)
          ? callIdToSend
          : (callIdToSend && !callIdToSend.startsWith('web-call-') ? callIdToSend : null);

        // FIX #2: Always send request (even if callId is null) - backend has fallback
        console.log('📤 Sending /end request to backend:', {
          simulationId,
          callId: validatedCallId || 'null (backend will use fallback)',
          hasToken: !!token
        });

        // Show user-friendly message if callId is missing
        if (!validatedCallId) {
          console.warn('⚠️ No callId available, but sending request anyway - backend will use fallback logic');
          toast.info(t_(
            'Terminaison de la simulation... (données de session disponibles)',
            'Ending simulation... (session data available)'
          ));
        }

        // Format transcript from conversation history
        const formattedTranscript = transcripts.map(entry => {
          const speaker = entry.role === 'assistant' ? assistantDisplayName : 'Étudiant';
          return `${speaker}: ${entry.text}`;
        }).join('\n\n');

        console.log('📝 Formatted transcript for analysis:', {
          transcriptLength: formattedTranscript.length,
          messageCount: transcripts.length
        });

        const requestBody = {
          callId: validatedCallId,
          transcript: formattedTranscript // Send transcript for fast analysis
        };

        // Send token in header (x-token) if available - more reliable than query param
        // The middleware checks both req.query.token and req.headers['x-token']
        const config = token ? {
          headers: {
            'x-token': token
          }
        } : undefined;

        const response = await apiClient.post(endUrl, requestBody, config);

        if (response.success) {
          console.log('✅ Backend notified of call end:', response.data);
          toast.success(t_('Simulation terminée', 'Simulation ended'));
          setTimeout(() => {
            router.push(`/simulation-vocale/results?id=${simulationId}`);
          }, 2000);
        } else {
          console.error('❌ Backend end call error:', response);
          toast.error(response.error?.message || response.message || t_('Erreur lors de la fin', 'Error ending simulation'));
          // Still redirect after a delay even if backend fails
          setTimeout(() => {
            router.push(`/simulation-vocale/results?id=${simulationId}`);
          }, 3000);
        }
      } catch (backendError: any) {
        console.error('❌ Error notifying backend:', backendError);
        toast.error(backendError?.message || t_('Erreur de connexion', 'Connection error'));
        // Still redirect after a delay
        setTimeout(() => {
          router.push(`/simulation-vocale/results?id=${simulationId}`);
        }, 3000);
      }
    } catch (error) {
      console.error('❌ Unexpected error in handleEndCall:', error);
      toast.error(t_('Erreur inattendue', 'Unexpected error'));
      // Ensure we still redirect
      setTimeout(() => {
        router.push(`/simulation-vocale/results?id=${simulationId}`);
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
        console.log('🔄 Loading simulation:', simulationId);

        // Restore callId from localStorage if simulation is active (survives refresh)
        if (simulationId) {
          try {
            const backupCallId = localStorage.getItem(`vapi-callId-${simulationId}`);
            const isUUID = backupCallId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(backupCallId);
            const isLegacyFormat = backupCallId && backupCallId.startsWith('call_');
            if (backupCallId && (isUUID || isLegacyFormat)) {
              console.log('📞 Restored callId from localStorage (page reload):', backupCallId);
              callIdRef.current = backupCallId;
            }
          } catch (e) {
            // localStorage might be disabled
          }
        }

        // Use apiClient which handles authentication automatically
        const response = await apiClient.get(`/voice-simulation/${simulationId}`);

        if (!response.success) {
          console.error('❌ Failed to load simulation:', response);

          // Backend error response comes directly in response object, not nested in error
          const errorResponse = response as any;
          if (errorResponse.code === 'SIMULATION_ENDED') {
            setErrorCode('SIMULATION_ENDED');
            setError(errorResponse.message || t_('Cette simulation a pris fin', 'This simulation has ended'));
            return;
          } else {
            // Generic error handling
            setError(errorResponse.message || errorResponse.error?.message || t_('Erreur lors du chargement', 'Error loading simulation'));
          }
          return;
        }

        console.log('✅ Simulation loaded successfully:', response.data);
        const simulationData = response.data as VoiceSimulation;
        setSimulation(simulationData);

        if (simulationData.status === 'ACTIVE') {
          console.log('ℹ️ Simulation is marked ACTIVE on server - waiting for user to (re)start call');
        }

        if (simulationData.status === 'COMPLETED') {
          // For completed simulations, we'll let the backend handle timing restrictions
          // The simulation access is managed server-side
          console.log('✅ Simulation is COMPLETED - access controlled by backend');
        }

        const scheduledDate = new Date(simulationData.scheduledDate);
        const now = new Date();
        const timeUntilStart = scheduledDate.getTime() - now.getTime();
        const minutesUntilStart = timeUntilStart / (1000 * 60);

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

  // Detect available cameras and microphones
  useEffect(() => {
    const detectDevices = async () => {
      try {
        // Request permission first to get device labels
        await navigator.mediaDevices.getUserMedia({ video: true, audio: true });

        // Enumerate all devices
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter(device => device.kind === 'videoinput');
        const microphones = devices.filter(device => device.kind === 'audioinput');

        setAvailableCameras(cameras);
        setAvailableMicrophones(microphones);

        // Select first available devices
        if (cameras.length > 0 && !selectedCameraId) {
          setSelectedCameraId(cameras[0].deviceId);
        }
        if (microphones.length > 0 && !selectedMicrophoneId) {
          setSelectedMicrophoneId(microphones[0].deviceId);
        }
      } catch (error) {
        console.error('Error detecting devices:', error);
      }
    };

    detectDevices();
  }, []);

  // Initialize camera preview - Fixed to prevent flickering
  useEffect(() => {
    let previewStream: MediaStream | null = null;
    let mounted = true;
    const currentVideoRef = videoRef.current;

    const startPreview = async () => {
      if (!currentVideoRef || !isCameraOn) return;

      // Stop existing stream if camera ID changed
      if (streamRef.current) {
        const currentVideoTrack = streamRef.current.getVideoTracks()[0];
        if (currentVideoTrack && selectedCameraId && currentVideoTrack.getSettings().deviceId !== selectedCameraId) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        } else if (currentVideoTrack && currentVideoTrack.readyState === 'live') {
          // Stream already active and correct device, just ensure video element is connected
          if (currentVideoRef.srcObject !== streamRef.current) {
            currentVideoRef.srcObject = streamRef.current;
          }
          return;
        }
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: selectedCameraId
            ? { deviceId: { exact: selectedCameraId } }
            : true,
          audio: false // We don't need audio for preview
        };

        previewStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!mounted || !currentVideoRef) {
          previewStream.getTracks().forEach(track => track.stop());
          return;
        }

        // Stop old stream tracks before setting new one
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
        }

        streamRef.current = previewStream;
        currentVideoRef.srcObject = previewStream;

        try {
          await currentVideoRef.play();
          setPreviewStatus('ready');
          setPreviewError(null);
        } catch (playError) {
          console.warn('Video play error:', playError);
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
      if (currentVideoRef) {
        currentVideoRef.srcObject = null;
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

  // Timer for call duration - FIXED: Prevent loop by using ref and proper cleanup
  const maxDurationRef = useRef<number>(600);
  // Drift-free timer: stores the wall-clock timestamp when the call started.
  // Elapsed time is computed via Date.now() - startTimestamp on each tick,
  // immune to React re-renders, setInterval drift, and tab throttling.
  const callStartTimestampRef = useRef<number | null>(null);
  // Hold a stable reference to handleEndCall so the timer effect does NOT re-run
  // every render (t_ recreates handleEndCall identity, which would otherwise reset the timer)
  const handleEndCallRef = useRef(handleEndCall);
  useEffect(() => { handleEndCallRef.current = handleEndCall; }, [handleEndCall]);

  // ANTI-CHEAT: Tab switch / window blur detection during active call.
  // Counts visibility changes; warns once, then ends the call on the second offense.
  const tabSwitchCountRef = useRef<number>(0);
  useEffect(() => {
    if (!isCallActive) {
      tabSwitchCountRef.current = 0;
      return;
    }
    const handleVisibilityChange = () => {
      if (document.hidden) {
        tabSwitchCountRef.current += 1;
        const count = tabSwitchCountRef.current;
        // Report to backend for audit trail (best-effort, never blocks)
        try {
          apiClient.post(`/voice-simulation/cheat-event/${simulationId}`, {
            type: 'tab_switch',
            count,
            timestamp: new Date().toISOString()
          }).catch(() => {});
        } catch {}
        if (count === 1) {
          toast.warning(t_(
            "Attention : ne quittez pas la page pendant la simulation. Un autre changement terminera l'appel.",
            'Warning: do not leave the page during the simulation. Another switch will end the call.'
          ));
        } else if (count >= 2) {
          toast.error(t_(
            "Simulation terminée : changements d'onglet répétés détectés.",
            'Simulation terminated: repeated tab switches detected.'
          ));
          handleEndCallRef.current?.({ reason: 'tab-switch-cheat' }).catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isCallActive, simulationId, t_]);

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
          setIsCallActive(false);
          handleEndCallRef.current?.().catch((err: any) => console.error('Error ending call:', err));
        }
      }, 500); // Tick twice per second so display feels smooth even on slow hosts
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

  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts]);


  const pushTranscript = useCallback((role: 'student' | 'assistant', text: string) => {
    setTranscripts(prev => {
      // Dedupe streaming partial transcripts: when the same speaker emits
      // progressively longer text in <1.5s, replace the previous entry instead of appending
      const last = prev[prev.length - 1];
      const now = Date.now();
      if (
        last &&
        last.role === role &&
        now - new Date(last.timestamp).getTime() < 1500 &&
        (text.startsWith(last.text) || last.text.startsWith(text))
      ) {
        const merged: TranscriptEntry = {
          ...last,
          text: text.length >= last.text.length ? text : last.text,
          timestamp: now
        };
        const next = [...prev.slice(0, -1), merged];
        return next.slice(-80);
      }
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

  // Race condition protection: prevent multiple simultaneous call starts
  const isStartingCall = useRef(false);

  const handleStartCall = async () => {
    try {
      // Prevent duplicate calls if already starting
      if (isStartingCall.current) {
        console.warn('⚠️ Call already starting, ignoring duplicate request');
        return;
      }

      if (isConnecting || isCallActive) {
        return;
      }

      isStartingCall.current = true;
      setConnectionError(null);
      setIsConnecting(true);

      if (!simulation) {
        setIsConnecting(false);
        toast.error(t_('Simulation introuvable', 'Simulation not found'));
        return;
      }

      const targetDuration = simulation.duration || 300;
      remainingTimeRef.current = targetDuration;
      setTimeRemaining(targetDuration);
      setCallDuration(0);

      const startUrl = token
        ? `/voice-simulation/start/${simulationId}?token=${token}`
        : `/voice-simulation/start/${simulationId}`;

      const response = await apiClient.post(startUrl, {});

      if (!response.success) {
        setIsConnecting(false);
        toast.error(response.error?.message || response.message || t_('Erreur lors du démarrage', 'Failed to start simulation'));
        return;
      }

      const assistantId = (response as any).data?.assistant?.id ||
        (response as any).data?.assistantId ||
        (response as any).assistant?.id ||
        (response as any).data?.call?.assistantId ||
        simulation?.assistantId;

      // Extract assistant overrides if provided (optimization)
      const assistantOverrides = (response as any).data?.assistantOverrides || (response as any).assistantOverrides;

      if (!assistantId) {
        setIsConnecting(false);
        toast.error(t_('ID assistant non trouvé', 'Assistant ID not found'));
        return;
      }

      const { default: Vapi } = await import('@vapi-ai/web');
      const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;

      if (!publicKey) {
        setIsConnecting(false);
        toast.error(t_('Configuration VAPI manquante', 'VAPI configuration missing'));
        return;
      }

      vapiRef.current = new Vapi(publicKey);

      vapiRef.current.on('call-start', (data: any) => {
        console.log('📞 VAPI call started:', data);
        setIsCallActive(true);
        setIsConnecting(false);
        setConnectionQuality('excellent'); // Reset on call start
        setStreamStability('stable');
        const realCallId = data?.id || data?.callId || data?.call?.id;
        if (realCallId && !realCallId.startsWith('web-call-')) {
          callIdRef.current = realCallId;
          sendCallIdToBackend(realCallId);
        }
        // Start monitoring connection quality
        // Connection quality monitoring will start via useEffect
      });

      vapiRef.current.on('call-end', (event: any) => {
        console.log('✅ VAPI call ended event received', event);
        setIsConnecting(false);
        handleEndCall({
          skipStop: true,
          reason: event?.reason || event?.endedReason || 'vapi-call-end'
        });
      });

      vapiRef.current.on('message', (message: any) => {
        // FALLBACK: if call-start event was missed (some VAPI SDK builds skip it),
        // the first message proves the call is alive - force-promote UI state.
        // Guard: don't reactivate if call is ending or already ended
        if (endingCallRef.current || !vapiRef.current) return;
        setIsCallActive(prev => prev || true);
        setIsConnecting(false);

        if (message.type === 'transcript' && message.transcript) {
          pushTranscript(message.role === 'user' ? 'student' : 'assistant', message.transcript);
        }
        const messageCallId = message?.callId || message?.call?.id || message?.call?.callId;
        if (messageCallId && !messageCallId.startsWith('web-call-')) {
          sendCallIdToBackend(messageCallId);
        }
      });

      // Additional fallback: speech-start also indicates an active call
      vapiRef.current.on('speech-start', () => {
        // Guard: don't reactivate if call is ending or already ended
        if (endingCallRef.current || !vapiRef.current) return;
        setIsCallActive(prev => prev || true);
        setIsConnecting(false);
      });

      vapiRef.current.on('error', (error: any) => {
        try {
          console.error('VAPI error:', JSON.stringify(error, null, 2));
        } catch {
          console.error('VAPI error (non-serializable):', error);
        }

        // Robust string extraction: VAPI/Daily errors may be nested objects, never assume strings
        const toStringSafe = (v: any): string | null => {
          if (v == null) return null;
          if (typeof v === 'string') return v;
          if (typeof v === 'object') {
            if (typeof v.msg === 'string') return v.msg;
            if (typeof v.message === 'string') return v.message;
            if (typeof v.errorMsg === 'string') return v.errorMsg;
            try { return JSON.stringify(v); } catch { return null; }
          }
          return String(v);
        };

        const errorMessage =
          toStringSafe(error?.errorMsg) ||
          toStringSafe(error?.error?.errorMsg) ||
          toStringSafe(error?.error?.message) ||
          toStringSafe(error?.error?.msg) ||
          toStringSafe(error?.data?.message) ||
          toStringSafe(error?.details?.message) ||
          toStringSafe(error?.message) ||
          toStringSafe(error) ||
          t_('Erreur de connexion vocale inconnue', 'Unknown voice connection error');

        // Always reset connection flags so UI never gets stuck on Connexion...
        isStartingCall.current = false;
        setIsConnecting(false);
        setIsCallActive(false);
        setConnectionError(errorMessage);

        // Daily ejected/Meeting has ended is a normal end-of-call signal, not a hard error
        const isMeetingEnded = /meeting has ended|ejected/i.test(errorMessage);
        if (!isMeetingEnded) {
          toast.error(errorMessage);
        }
      });

      console.log('Starting VAPI call with assistant:', assistantId);
      if (assistantOverrides) {
        console.log('Using assistant overrides for instant startup');
      }

      // Retry logic with exponential backoff for network resilience
      const maxRetries = 3;
      let lastError: any = null;

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          await vapiRef.current.start(assistantId, assistantOverrides);
          console.log('VAPI call started successfully');
          return; // Success - exit function
        } catch (error) {
          lastError = error;
          console.warn(`VAPI start attempt ${attempt + 1}/${maxRetries} failed:`, error);

          if (attempt < maxRetries - 1) {
            const delay = 1000 * Math.pow(2, attempt);
            console.log(`Retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }

      throw lastError;
    } catch (error) {
      console.error('Error starting call after all retries:', error);
      setIsConnecting(false);
      setIsCallActive(false);
      const rawMessage = error instanceof Error ? error.message : null;
      const message = (typeof rawMessage === 'string' && rawMessage.trim().length > 0)
        ? rawMessage
        : t_('Erreur de connexion', 'Connection error');
      setConnectionError(message);
      toast.error(message);
    } finally {
      // Always reset the starting flag
      isStartingCall.current = false;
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

  // Start monitoring when call is active
  // NOTE: Removed duplicate startConnectionQualityMonitoring function - using useEffect below instead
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
            // No video track available - this is NORMAL for audio-only calls
            // VAPI voice calls are audio-only, they don't have video tracks
            // Keep quality at default 'excellent' - don't downgrade for missing video
          }
        } else {
          // No stream available - this is NORMAL before VAPI creates stream
          // CRITICAL FIX: Don't change quality to 'poor' here
          // isCallActive can be true before stream is created
          // Keep quality at default 'excellent' until stream actually exists and is monitored
        }
      } catch (error) {
        console.warn('Error monitoring connection quality:', error);
        setStreamStability('unstable');
        setConnectionQuality('fair');
      }
    }, 2000); // Check every 2 seconds

    return () => clearInterval(monitorInterval);
  }, [isCallActive]);

  // Circular Timer Component - REMOVED as requested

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

  if (loading) {
    return <VoiceSimulationLoader message={t_('Initialisation de la salle...', 'Preparing the simulation room...')} />;
  }


  if (errorCode === 'SIMULATION_ENDED') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full dark:bg-gray-900/50 dark:border-gray-800">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">{t_('Simulation Terminée', 'Simulation Ended')}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            <Button onClick={() => router.push('/simulation-vocale/results?id=' + simulationId)} className="mr-2">
              {t_('Voir les Résultats', 'View Results')}
            </Button>
            <Button variant="outline" onClick={() => router.push('/simulation-vocale')}>
              {t_('Retour', 'Back')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full dark:bg-gray-900/50 dark:border-gray-800">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">{t_('Erreur', 'Error')}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
            <Button onClick={() => router.push('/simulation-vocale')}>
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

  const canStart = simulation.status === 'ACTIVE' || simulation.status === 'SCHEDULED';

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
        return voiceNameMap[voiceId] || (simulation.voicePreference === 'MALE' ? 'Évaluateur' : 'Évaluatrice');
      }
    }

    // Final fallback based on voice preference
    return simulation?.voicePreference === 'MALE' ? 'Évaluateur' : 'Évaluatrice';
  };

  const assistantDisplayName = getAIDisplayName();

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
    a.download = `transcription-${simulationId}-${new Date().toISOString()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
        return t_('Excellent', 'Excellent');
      case 'good':
        return t_('Bon', 'Good');
      case 'fair':
        return t_('Moyen', 'Fair');
      case 'poor':
        return t_('Faible', 'Poor');
      default:
        return t_('Excellent', 'Excellent');
    }
  };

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

  return (
    <div className="h-screen w-screen bg-white flex flex-col overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="flex items-center justify-between px-3 md:px-8 py-3 md:py-4 border-b border-gray-200 bg-white z-10 gap-2 flex-shrink-0">
        <div className="flex items-center gap-4">
          {/* Removed Aura logo and Professional Simulation text */}
        </div>
        <div className="flex items-center gap-2 md:gap-4 flex-wrap justify-end">
          {showLiveCards && (
            <>
              {/* Phase Indicator */}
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

              {/* Progress Bar */}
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

              {/* Live Badge */}
              <span className="bg-[#2ECC71]/20 text-[#27AE60] text-xs font-bold px-3 py-1.5 rounded-full border border-[#2ECC71]/20 shadow-sm">
                {t_('EN DIRECT', 'LIVE')}
              </span>
            </>
          )}
        </div>
      </header>

      {/* Main Content Area - locked to viewport, only transcript scrolls */}
      <main className="flex-1 min-h-0 flex flex-col gap-4 md:gap-6 p-3 md:p-6 overflow-hidden w-full max-w-7xl mx-auto">
        {/* Video Feeds Section */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-6 w-full flex-shrink-0">
          {/* Student View (Self) */}
          <div className="relative w-full aspect-video bg-gray-100 rounded-2xl overflow-hidden shadow-sm group">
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
          <div className="relative w-full aspect-video bg-gray-50 rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-4">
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
                  <div className="flex items-end gap-0.5 h-4">
                    <div className="w-0.5 bg-white rounded-full" style={{ height: '8px', animation: 'pulse 1s ease-in-out infinite' }} />
                    <div className="w-0.5 bg-white rounded-full" style={{ height: '12px', animation: 'pulse 1s ease-in-out infinite 0.2s' }} />
                    <div className="w-0.5 bg-white rounded-full" style={{ height: '16px', animation: 'pulse 1s ease-in-out infinite 0.4s' }} />
                    <div className="w-0.5 bg-white rounded-full" style={{ height: '12px', animation: 'pulse 1s ease-in-out infinite 0.6s' }} />
                    <div className="w-0.5 bg-white rounded-full" style={{ height: '8px', animation: 'pulse 1s ease-in-out infinite 0.8s' }} />
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-col items-center">
              <h3 className="text-lg font-bold text-black">{assistantDisplayName} (Examinateur)</h3>
              {isCallActive ? (
                <p className="text-sm text-[#2ECC71] font-medium">Écoute...</p>
              ) : (
                <p className="text-sm text-gray-500 font-medium">Prêt</p>
              )}
            </div>
          </div>
        </section>

        {/* Live Transcription Area - the ONLY scrollable section */}
        {showTranscription && (
          <section className="flex-1 min-h-0 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 flex-shrink-0">
              <h3 className="text-base font-semibold text-black flex items-center gap-2">
                <Subtitles className="h-5 w-5 text-gray-500" />
                Transcription en direct
              </h3>
              {transcripts.length > 0 && (
                <button
                  onClick={handleDownloadTranscript}
                  className="text-xs text-[#2ECC71] font-bold hover:underline flex items-center gap-1"
                >
                  <Download className="h-3 w-3" />
                  Télécharger la transcription
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 min-h-0" style={{ maxHeight: 'calc(600px - 73px)' }}>
              {transcripts.length === 0 && (
                <div className="text-sm text-gray-500 text-center py-12">
                  La transcription apparaîtra ici dès que la conversation commencera.
                </div>
              )}
              {transcripts.map(entry => (
                <div key={entry.id} className="flex gap-4">
                  <div className="flex-shrink-0 mt-1">
                    {entry.role === 'assistant' ? (
                      <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden">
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
                  </div>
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
              ))}
              <div ref={transcriptEndRef} />
            </div>
          </section>
        )}
      </main>

      {/* Bottom Control Bar */}
      <footer className="bg-white border-t border-gray-100 py-3 md:py-4 px-3 md:px-6 flex justify-center items-center shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.05)] z-20 flex-shrink-0">
        <div className="flex items-center gap-2 md:gap-3 flex-wrap justify-center">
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
              className="h-11 md:h-12 px-5 md:px-8 rounded-full bg-[#2ECC71] hover:bg-[#27AE60] text-black font-semibold flex items-center gap-2 transition-colors duration-200 shadow-sm disabled:opacity-50 text-sm md:text-base"
            >
              {isConnecting ? (
                <>
                  <div className="w-4 h-4 md:w-5 md:h-5 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                  <span className="hidden xs:inline sm:inline">Connexion...</span>
                  <span className="inline xs:hidden sm:hidden">...</span>
                </>
              ) : (
                <>
                  <PhoneOff className="h-4 w-4 md:h-5 md:w-5 rotate-135" />
                  <span className="hidden sm:inline">Démarrer la simulation</span>
                  <span className="inline sm:hidden">Démarrer</span>
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={() => handleEndCall()}
              className="h-11 md:h-12 px-5 md:px-8 rounded-full bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center gap-2 transition-colors duration-200 shadow-sm text-sm md:text-base"
            >
              <PhoneOff className="h-4 w-4 md:h-5 md:w-5" />
              <span className="hidden sm:inline">Terminer la simulation</span>
              <span className="inline sm:hidden">Terminer</span>
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

export default function SimulationRoomPage() {
  return (
    <SharedDataProvider>
      <SimulationRoomContent />
    </SharedDataProvider>
  );
}

import { useEffect, useState, useCallback, useRef } from 'react';
import Pusher from 'pusher-js';
import { offlineMessageService } from '../lib/services/offlineMessageService';
import { getBackendUrl } from '@/lib/utils/backendUrl'

interface PusherMessage {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  timestamp: string;
  read: boolean;
  delivered: boolean;
}

interface PusherTyping {
  senderId: string;
  isTyping: boolean;
  timestamp: string;
}

interface PusherPresence {
  userId: string;
  isOnline: boolean;
  timestamp: string;
}

export const usePusher = () => {
  const [pusher, setPusher] = useState<Pusher | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<PusherMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const presenceChannelRef = useRef<any>(null);

  useEffect(() => {
    // Get token from localStorage
    const token = localStorage.getItem('access_token') || localStorage.getItem('accessToken') || localStorage.getItem('token') || '';

    if (!token) {
      console.warn('⚠️ No auth token found, Pusher will not connect');
      return;
    }

    // Initialize Pusher - use environment variable or fallback to backend key
    const pusherKey = process.env.NEXT_PUBLIC_PUSHER_KEY || '3a9d16611366abb065ad'
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'eu'

    if (!pusherKey || pusherKey === 'your_pusher_key_here') {
      console.warn('⚠️ Pusher key not configured. Please set NEXT_PUBLIC_PUSHER_KEY in .env.local')
      return
    }

    const pusherClient = new Pusher(pusherKey, {
      cluster: pusherCluster,
      authEndpoint: `${getBackendUrl()}/pusher/auth`,
      auth: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      },
      enabledTransports: ['ws', 'wss'],
      forceTLS: true
    });

    // Connection event handlers
    pusherClient.connection.bind('connected', () => {
      console.log('✅ Pusher connected');
      setIsConnected(true);
      // Sync offline messages when connection is restored
      offlineMessageService.syncOfflineMessages();
    });

    pusherClient.connection.bind('disconnected', () => {
      console.log('❌ Pusher disconnected');
      setIsConnected(false);
    });

    pusherClient.connection.bind('error', (error: any) => {
      // Log detailed error information
      const errorDetails = {
        type: error?.type || 'unknown',
        error: error?.error || error,
        data: error?.data || null,
        message: error?.message || error?.error?.message || 'Unknown Pusher error',
        code: error?.code || error?.error?.code || null
      };

      // Only log as warning if it's a non-critical error (like auth failure)
      if (error?.type === 'AuthError' || error?.error?.type === 'AuthError') {
        console.warn('⚠️ Pusher authentication failed (non-critical):', errorDetails);
      } else {
        console.warn('⚠️ Pusher connection error (non-critical, app will continue):', errorDetails);
      }

      setIsConnected(false);
    });

    pusherClient.connection.bind('unavailable', () => {
      console.warn('⚠️ Pusher unavailable (non-critical, app will continue without real-time features)');
      setIsConnected(false);
    });

    setPusher(pusherClient);

    // Cleanup on unmount
    return () => {
      try {
        // Cleanup presence channel if it exists
        if (presenceChannelRef.current) {
          try {
            presenceChannelRef.current.unbind_all();
          } catch (e) { }
          try {
            pusherClient.unsubscribe('presence-presence-channel');
          } catch (e) { }
          presenceChannelRef.current = null;
        }
        pusherClient.disconnect();
        setIsConnected(false);
        setPusher(null);
      } catch (error) {
        console.error('Error during Pusher cleanup:', error);
      }
    };
  }, []);

  // Subscribe to private channel for messages
  const subscribeToUser = useCallback((userId: string) => {
    if (!pusher) return null;

    const channel = pusher.subscribe(`private-${userId}`);

    // Listen for new messages
    channel.bind('new-message', (data: { message: PusherMessage }) => {
      console.log('New message received:', data.message);
      setMessages(prev => [...prev, data.message]);
    });

    // Note: Typing indicators are now handled directly in the message page
    // to avoid conflicts and ensure proper state management

    // Listen for message status updates
    channel.bind('message-status', (data: { messageId: string; status: string }) => {
      setMessages(prev =>
        prev.map(msg =>
          msg.id === data.messageId
            ? { ...msg, delivered: data.status === 'delivered', read: data.status === 'read' }
            : msg
        )
      );
    });

    return channel;
  }, [pusher]);

  // Subscribe to presence channel - FIXED TO WORK RELIABLY
  const subscribeToPresence = useCallback(() => {
    // Wait for pusher to be available
    if (!pusher) {
      console.warn('⏳ Pusher client not initialized yet, presence subscription will retry when available');
      return null;
    }

    // Check connection state - but don't block if state hasn't updated yet
    const connectionState = pusher.connection.state;
    if (connectionState !== 'connected' && connectionState !== 'connecting') {
      console.warn(`⏳ Pusher connection state: ${connectionState}, presence subscription will retry`);
      // Still try to subscribe - Pusher will handle connection automatically
    }

    console.log('🔄 Subscribing to presence channel...', 'Connection state:', connectionState);

    try {
      // Unsubscribe from previous channel if exists
      if (presenceChannelRef.current) {
        try {
          presenceChannelRef.current.unbind_all();
          pusher.unsubscribe('presence-presence-channel');
        } catch (e) {
          // Ignore errors during cleanup
        }
        presenceChannelRef.current = null;
      }

      const channel = pusher.subscribe('presence-presence-channel');
      presenceChannelRef.current = channel;

      // Handle subscription success - get initial members
      channel.bind('pusher:subscription_succeeded', (members: any) => {
        console.log('✅ Successfully subscribed to presence channel');
        const memberIds = Object.keys(members.members || {});
        console.log('👥 Initial members online:', memberIds.length, memberIds);
        setOnlineUsers(new Set(memberIds));
      });

      // Handle member added (user comes online)
      channel.bind('pusher:member_added', (member: any) => {
        const userId = member.id;
        console.log('🟢 User came online:', userId);
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.add(userId);
          console.log('✅ Added user to online list:', userId, 'Total online:', newSet.size);
          return newSet;
        });
      });

      // Handle member removed (user goes offline)
      channel.bind('pusher:member_removed', (member: any) => {
        const userId = member.id;
        console.log('🔴 User went offline:', userId);
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(userId);
          console.log('❌ Removed user from online list:', userId, 'Total online:', newSet.size);
          return newSet;
        });
      });

      // Handle subscription error - gracefully handle without console.error
      channel.bind('pusher:subscription_error', (error: any) => {
        // Only log as warning, don't throw error - Pusher is optional
        console.warn('⚠️ Pusher presence subscription error (non-critical):', error?.error || error?.message || 'Unknown error');
        // Reset online users on error
        setOnlineUsers(new Set());
      });

      console.log('✅ Presence channel subscription initiated');
      return channel;
    } catch (error: any) {
      // Only log as warning - Pusher is optional, don't show error to user
      console.warn('⚠️ Error subscribing to presence channel (non-critical):', error?.message || error);
      return null;
    }
  }, [pusher]);

  // Send message
  const sendMessage = useCallback(async (receiverId: string, content: string) => {
    if (!pusher || !isConnected) {
      console.error('Pusher not connected');
      return;
    }

    try {
      // Try backend API first
      const response = await fetch(`${getBackendUrl()}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          receiverId,
          content,
          type: 'text'
        })
      });

      if (!response.ok) {
        console.log('Backend API failed, storing offline...');
        // Store message offline using the service
        offlineMessageService.storeMessage({
          senderId: 'current_user',
          receiverId,
          content,
          type: 'text'
        });
        return;
      }

      const message = await response.json();
      console.log('Message sent successfully:', message);
    } catch (error) {
      console.error('Failed to send message:', error);

      // Store message offline as fallback
      offlineMessageService.storeMessage({
        senderId: 'current_user',
        receiverId,
        content,
        type: 'text'
      });
    }
  }, [pusher, isConnected]);

  // Send typing indicator
  const sendTypingIndicator = useCallback(async (receiverId: string, isTyping: boolean) => {
    if (!pusher || !isConnected) return;

    try {
      await fetch(`${getBackendUrl()}/messages/typing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        },
        body: JSON.stringify({
          receiverId,
          isTyping
        })
      });
    } catch (error) {
      console.error('Failed to send typing indicator:', error);
    }
  }, [pusher, isConnected]);

  // Send presence update
  const sendPresenceUpdate = useCallback(async (isOnline: boolean) => {
    if (!pusher || !isConnected) return;

    try {
      const token = localStorage.getItem('access_token') || localStorage.getItem('accessToken') || localStorage.getItem('token');
      if (!token) {
        console.warn('⚠️ No auth token found for presence update');
        return;
      }

      const response = await fetch(`${getBackendUrl()}/messages/presence`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isOnline }),
        // Add timeout and error handling
        signal: AbortSignal.timeout(5000) // 5 second timeout
      });

      if (!response.ok) {
        // Silently handle 401 (unauthorized) - user might not be logged in or token expired
        if (response.status === 401) {
          console.warn('⚠️ Presence update failed (unauthorized) - user may not be authenticated');
          return;
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      console.log(`🟢 Presence update sent: ${isOnline ? 'ONLINE' : 'OFFLINE'}`);
    } catch (error: any) {
      // Silently handle network errors and 401 - presence is optional
      if (error.name === 'AbortError' || error.name === 'TypeError' || error.message?.includes('Failed to fetch') || error.message?.includes('401')) {
        // Suppress these errors - they're non-critical
        return;
      }
      // Only log unexpected errors
      console.warn('⚠️ Presence update failed (non-critical):', error?.message || error);
    }
  }, [pusher, isConnected]);

  // Set user as online when connected and auto-subscribe to presence
  useEffect(() => {
    if (isConnected && pusher && !presenceChannelRef.current) {
      // Send presence update (non-blocking, errors are handled)
      sendPresenceUpdate(true).catch(() => {
        // Error already logged in sendPresenceUpdate
      });

      // Auto-subscribe to presence channel when connected
      // Small delay to ensure Pusher is fully ready
      const timer = setTimeout(() => {
        try {
          const channel = subscribeToPresence();
          if (channel) {
            presenceChannelRef.current = channel;
          }
        } catch (error) {
          console.warn('⚠️ Failed to subscribe to presence channel (non-critical):', error);
        }
      }, 500);

      return () => {
        clearTimeout(timer);
      };
    }

    // Cleanup on disconnect
    if (!isConnected && presenceChannelRef.current) {
      try {
        presenceChannelRef.current.unbind_all();
        if (pusher) {
          pusher.unsubscribe('presence-presence-channel');
        }
      } catch (error) {
        console.warn('⚠️ Error cleaning up presence channel (non-critical):', error);
      }
      presenceChannelRef.current = null;
    }
  }, [isConnected, pusher, sendPresenceUpdate, subscribeToPresence]);

  // Set user as offline when disconnecting
  useEffect(() => {
    const handleBeforeUnload = () => {
      sendPresenceUpdate(false);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      sendPresenceUpdate(false);
    };
  }, [sendPresenceUpdate]);

  return {
    pusher,
    isConnected,
    messages,
    typingUsers,
    onlineUsers,
    subscribeToUser,
    subscribeToPresence,
    sendMessage,
    sendTypingIndicator,
    subscribeToTranscription: (videoUrl: string, onUpdate: (transcription: string) => void, uniqueKey?: string) => {
      if (!pusher) return null;

      // Use the provided uniqueKey (lessonId) if available, otherwise fallback to hashed URL
      let identifier;
      if (uniqueKey) {
        identifier = uniqueKey;
      } else {
        try {
          identifier = btoa(videoUrl).substring(0, 30).replace(/[^a-zA-Z0-9_-]/g, '');
        } catch (e) {
          identifier = videoUrl.split('/').pop()?.substring(0, 30).replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
        }
      }

      const channelName = `transcription-${identifier}`;
      console.log('📡 Subscribing to transcription channel:', channelName);

      const channel = pusher.subscribe(channelName);
      channel.bind('transcription-ready', (data: { transcription: string }) => {
        onUpdate(data.transcription);
        pusher.unsubscribe(channelName);
      });
      return channel;
    }
  };
};

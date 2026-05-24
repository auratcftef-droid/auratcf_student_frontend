import { apiClient } from '@/lib/api-client';

let currentSessionId: string | null = null;
let sessionStartTime: number | null = null;

export interface StartSessionInput {
  activityType: string;
  activityId?: string;
  activityName: string;
}

export const StudyTracking = {
  /**
   * Start a study session
   * Call this when user starts a test, course, lesson, etc.
   */
  async startSession(input: StartSessionInput): Promise<string | null> {
    try {
      const response = await apiClient.post('/study/start', input);
      const data = response.data as any;
      if (response.success && data?.session?.id) {
        currentSessionId = data.session.id;
        sessionStartTime = Date.now();
        console.log('Study session started:', currentSessionId);
        return currentSessionId;
      }
      return null;
    } catch (error) {
      console.error('Failed to start study session:', error);
      return null;
    }
  },

  /**
   * End the current study session
   * Call this when user finishes or leaves the activity
   */
  async endSession(): Promise<void> {
    if (!currentSessionId) {
      console.warn('No active study session to end');
      return;
    }

    try {
      await apiClient.post('/study/end', { sessionId: currentSessionId });
      const duration = sessionStartTime ? Math.round((Date.now() - sessionStartTime) / 60000) : 0;
      console.log('Study session ended:', currentSessionId, 'Duration:', duration, 'minutes');
    } catch (error) {
      console.error('Failed to end study session:', error);
    } finally {
      currentSessionId = null;
      sessionStartTime = null;
    }
  },

  /**
   * Get current session ID (for tracking purposes)
   */
  getCurrentSessionId(): string | null {
    return currentSessionId;
  },

  /**
   * Check if there's an active session
   */
  hasActiveSession(): boolean {
    return currentSessionId !== null;
  },

  /**
   * Get study stats
   */
  async getStats() {
    try {
      const response = await apiClient.get('/study/stats');
      return response.data;
    } catch (error) {
      console.error('Failed to get study stats:', error);
      return null;
    }
  }
};

// Auto-end session on page unload (if user closes browser)
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (currentSessionId) {
      // Use sendBeacon for reliable delivery on page unload
      const url = '/api/study/end';
      const data = JSON.stringify({ sessionId: currentSessionId });
      navigator.sendBeacon?.(url, data);
    }
  });
}

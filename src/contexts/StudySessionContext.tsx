"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { apiClient } from "@/lib/api-client"

interface StudySessionData {
  isActive: boolean
  isPaused?: boolean
  currentDuration: number
  totalTimeToday: number
  progress: number
  targetTime?: number
  timeRemaining?: number
  isRunning?: boolean
  startTime?: string
  endTime?: string
  dailyGoal?: number
}

interface StudySessionContextType {
  studySession: StudySessionData | null
  studyTimer: number
  isTimerRunning: boolean
  loading: boolean
  startStudySession: (targetTime?: number) => Promise<void>
  stopStudySession: () => Promise<void>
  resumeStudySession: () => Promise<void>
  completeStudySession: () => Promise<void>
  resetStudySession: () => Promise<void>
  fetchStudySession: () => Promise<void>
}

const StudySessionContext = createContext<StudySessionContextType | undefined>(undefined)

export function StudySessionProvider({ children }: { children: ReactNode }) {
  const [studySession, setStudySession] = useState<StudySessionData | null>(null)
  const [studyTimer, setStudyTimer] = useState(0)
  const [isTimerRunning, setIsTimerRunning] = useState(false)
  const [loading, setLoading] = useState(false)

  const fetchStudySession = async () => {
    try {
      const response = await apiClient.get('/home/study-session')
      if (response.success) {
        const sessionData = response.data as StudySessionData
        setStudySession(sessionData)
        // Restore timer from backend currentDuration (ms -> seconds)
        setStudyTimer(Math.floor(sessionData.currentDuration / 1000))
        if (sessionData.isActive && !sessionData.isPaused) {
          setIsTimerRunning(true)
        } else {
          setIsTimerRunning(false)
        }
      }
    } catch (error) {
      console.error('Error fetching study session:', error)
    }
  }

  // Initial fetch on mount
  useEffect(() => {
    fetchStudySession()
  }, [])

  const startStudySession = async (targetTime?: number) => {
    try {
      setLoading(true)
      const response = await apiClient.post('/home/study-session/start', {
        targetTime: targetTime
      })
      if (response.success) {
        const data = response.data as StudySessionData
        setStudySession(data)
        if (data.isActive && !data.isPaused) {
          setIsTimerRunning(true)
          // If session already existed (resumed), sync timer from backend instead of resetting to 0
          setStudyTimer(Math.floor(data.currentDuration / 1000))
        }
      }
    } catch (error) {
      console.error('Error starting study session:', error)
    } finally {
      setLoading(false)
    }
  }

  // Pause the session (stops timer, keeps session alive)
  const stopStudySession = async () => {
    try {
      setLoading(true)
      const response = await apiClient.post('/home/study-session/stop')
      if (response.success) {
        const data = response.data as StudySessionData
        setStudySession(data)
        setIsTimerRunning(false)
        // Sync timer to the exact paused duration from backend
        setStudyTimer(Math.floor(data.currentDuration / 1000))
      }
    } catch (error) {
      console.error('Error pausing study session:', error)
    } finally {
      setLoading(false)
    }
  }

  // Resume a paused session
  const resumeStudySession = async () => {
    try {
      setLoading(true)
      const response = await apiClient.post('/home/study-session/resume')
      if (response.success) {
        const data = response.data as StudySessionData
        setStudySession(data)
        setIsTimerRunning(true)
        // Sync timer from backend so it continues exactly where it left off
        setStudyTimer(Math.floor(data.currentDuration / 1000))
      }
    } catch (error) {
      console.error('Error resuming study session:', error)
    } finally {
      setLoading(false)
    }
  }

  // Complete (finish) the session - adds to history
  const completeStudySession = async () => {
    try {
      setLoading(true)
      const response = await apiClient.post('/home/study-session/complete')
      if (response.success) {
        setStudySession(response.data as StudySessionData)
        setIsTimerRunning(false)
        setStudyTimer(0)
      }
    } catch (error) {
      console.error('Error completing study session:', error)
    } finally {
      setLoading(false)
    }
  }

  const resetStudySession = async () => {
    try {
      setLoading(true)
      const response = await apiClient.post('/home/study-session/reset')
      if (response.success) {
        setStudySession(response.data as StudySessionData)
        setIsTimerRunning(false)
        setStudyTimer(0)
      }
    } catch (error) {
      console.error('Error resetting study session:', error)
    } finally {
      setLoading(false)
    }
  }

  // Timer effect - count UP elapsed time
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null
    
    if (isTimerRunning) {
      interval = setInterval(() => {
        setStudyTimer((prev) => prev + 1)
      }, 1000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isTimerRunning])

  // Sync with backend every 30 seconds when timer is running
  useEffect(() => {
    let syncInterval: NodeJS.Timeout | null = null
    
    if (isTimerRunning) {
      syncInterval = setInterval(() => {
        fetchStudySession()
      }, 30000)
    }

    return () => {
      if (syncInterval) clearInterval(syncInterval)
    }
  }, [isTimerRunning])

  const value: StudySessionContextType = {
    studySession,
    studyTimer,
    isTimerRunning,
    loading,
    startStudySession,
    stopStudySession,
    resumeStudySession,
    completeStudySession,
    resetStudySession,
    fetchStudySession
  }

  return (
    <StudySessionContext.Provider value={value}>
      {children}
    </StudySessionContext.Provider>
  )
}

export function useStudySession() {
  const context = useContext(StudySessionContext)
  if (context === undefined) {
    throw new Error('useStudySession must be used within a StudySessionProvider')
  }
  return context
}

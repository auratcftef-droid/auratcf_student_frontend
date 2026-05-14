"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Coffee,
  Timer,
  History,
  Calendar,
  X
} from "lucide-react"
import { useLang } from "./language-provider"
import { useSession } from "./use-session"
import { useStudySession } from "@/contexts/StudySessionContext"
import { apiClient } from "@/lib/api-client"

export default function EnhancedHero() {
  const { t, lang } = useLang()
  const { user, isAuthenticated } = useSession()
  const {
    studySession,
    studyTimer,
    isTimerRunning,
    loading,
    startStudySession,
    stopStudySession,
    resumeStudySession,
    completeStudySession,
    resetStudySession
  } = useStudySession()
  const [mounted, setMounted] = useState(false)
  const [showTimeSetter, setShowTimeSetter] = useState(false)
  const [selectedMinutes, setSelectedMinutes] = useState(15)
  const [selectedSeconds, setSelectedSeconds] = useState(0)
  const [showHistory, setShowHistory] = useState(false)
  const [historyData, setHistoryData] = useState<Array<{ date: string; totalTimeMinutes: number; sessionsCount: number }>>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  // Function declarations (moved before useEffect to avoid hoisting issues)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const handleSetTime = () => {
    setShowTimeSetter(true)
  }

  const handleConfirmTime = async () => {
    const totalSeconds = selectedMinutes * 60 + selectedSeconds
    setShowTimeSetter(false)
    // Let StudySessionContext handle the API call
    await startStudySession(totalSeconds)
  }

  const handleCancelTime = () => {
    setShowTimeSetter(false)
  }

  const fetchHistory = async () => {
    try {
      setHistoryLoading(true)
      const response = await apiClient.get('/home/study-sessions/history')
      if (response.success && response.data) {
        setHistoryData(response.data as Array<{ date: string; totalTimeMinutes: number; sessionsCount: number }>)
      }
    } catch (error) {
      console.error('Error fetching study history:', error)
    } finally {
      setHistoryLoading(false)
    }
  }

  const handleOpenHistory = () => {
    fetchHistory()
    setShowHistory(true)
  }

  useEffect(() => {
    setMounted(true)
  }, [])






  if (!mounted) {
    return null
  }

  return (
    <section className="py-10">
      <div className="grid gap-8">

        {/* Study Timer Card - Clean design, no background image */}
        <Card className="border border-gray-200 dark:border-gray-800 bg-card hover:shadow-lg transition-all duration-300">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              {/* Left: Timer display */}
              <div className="flex items-center gap-4">
                <div className="p-3 bg-[#2ECC71]/10 rounded-xl">
                  <Timer className="h-8 w-8 text-[#2ECC71]" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {lang === "fr" ? "Session d'étude" : "Study Session"}
                  </p>
                  <p className="text-4xl font-bold tabular-nums tracking-tight text-[#2ECC71]">
                    {formatTime(studyTimer)}
                  </p>
                </div>
              </div>

              {/* Right: Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                {!studySession?.isActive ? (
                  <Button
                    size="sm"
                    onClick={handleSetTime}
                    disabled={loading}
                    className="bg-[#2ECC71] hover:bg-[#27ae60] text-white"
                  >
                    <Play className="h-4 w-4 mr-1" />
                    {lang === "fr" ? "Démarrer" : "Start"}
                  </Button>
                ) : (
                  <>
                    {studySession?.isPaused ? (
                      <Button
                        size="sm"
                        onClick={resumeStudySession}
                        disabled={loading}
                        className="bg-[#2ECC71] hover:bg-[#27ae60] text-white"
                      >
                        {loading ? <Timer className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 mr-1" />}
                        {lang === "fr" ? "Continuer" : "Continue"}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={stopStudySession}
                        disabled={loading}
                        variant="destructive"
                      >
                        {loading ? <Timer className="h-4 w-4 animate-spin" /> : <Pause className="h-4 w-4 mr-1" />}
                        {lang === "fr" ? "Pause" : "Pause"}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={completeStudySession}
                      disabled={loading}
                      className="border-[#2ECC71] text-[#2ECC71] hover:bg-[#2ECC71]/10"
                    >
                      {lang === "fr" ? "Terminer" : "Finish"}
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={resetStudySession}
                  disabled={loading}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenHistory}
                  disabled={loading}
                >
                  <History className="h-4 w-4 mr-1" />
                  {lang === "fr" ? "Historique" : "History"}
                </Button>
              </div>
            </div>

            {/* Progress section */}
            <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-muted-foreground">
                  {lang === "fr" ? "Objectif quotidien" : "Daily Goal"}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs">
                    {studySession?.timeRemaining ? formatTime(studySession.timeRemaining) : '15:00'}
                  </span>
                  {studySession?.isActive && studySession?.isPaused && (
                    <Button
                      size="sm"
                      onClick={resumeStudySession}
                      disabled={loading}
                      className="bg-[#2ECC71] hover:bg-[#2ECC71]/90 text-white text-xs px-2 py-1 h-7"
                    >
                      {loading ? <Timer className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                      {lang === "fr" ? "Continuer" : "Continue"}
                    </Button>
                  )}
                </div>
              </div>

              <Progress value={studySession?.progress || (studySession?.timeRemaining ? (studyTimer / studySession.timeRemaining) * 100 : 0)} className="h-2" />
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Time Setter Modal */}
      {showTimeSetter && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-96 p-6">
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-xl font-bold mb-2">
                  {lang === "fr" ? "Définir votre temps d'étude" : "Set Your Study Time"}
                </h3>
                <p className="text-muted-foreground">
                  {lang === "fr" ? "Combien de temps voulez-vous étudier aujourd'hui ?" : "How long do you want to study today?"}
                </p>
              </div>

              <div className="flex items-center justify-center gap-4">
                <div className="text-center">
                  <label className="text-sm font-medium mb-2 block">
                    {lang === "fr" ? "Minutes" : "Minutes"}
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedMinutes(Math.max(0, selectedMinutes - 5))}
                      disabled={selectedMinutes <= 0}
                    >
                      -
                    </Button>
                    <span className="text-2xl font-bold w-12 text-center">
                      {selectedMinutes}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedMinutes(Math.min(120, selectedMinutes + 5))}
                      disabled={selectedMinutes >= 120}
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="text-center">
                  <label className="text-sm font-medium mb-2 block">
                    {lang === "fr" ? "Secondes" : "Seconds"}
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedSeconds(Math.max(0, selectedSeconds - 15))}
                      disabled={selectedSeconds <= 0}
                    >
                      -
                    </Button>
                    <span className="text-2xl font-bold w-12 text-center">
                      {selectedSeconds.toString().padStart(2, '0')}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedSeconds(Math.min(59, selectedSeconds + 15))}
                      disabled={selectedSeconds >= 59}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <div className="text-lg font-semibold text-[#2ECC71]">
                  {lang === "fr" ? "Temps total:" : "Total time:"} {selectedMinutes}:{selectedSeconds.toString().padStart(2, '0')}
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={handleCancelTime}
                  className="flex-1"
                >
                  {lang === "fr" ? "Annuler" : "Cancel"}
                </Button>
                <Button
                  onClick={handleConfirmTime}
                  className="flex-1 bg-[#2ECC71] hover:bg-[#2ECC71]/90 text-black"
                >
                  {lang === "fr" ? "Confirmer" : "Confirm"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#2ECC71]" />
                <h3 className="text-lg font-semibold">
                  {lang === "fr" ? "Historique des sessions" : "Session History"}
                </h3>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowHistory(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {historyLoading ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  {lang === "fr" ? "Chargement..." : "Loading..."}
                </div>
              ) : historyData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  {lang === "fr"
                    ? "Aucune session d'étude terminée."
                    : "No completed study sessions yet."}
                </div>
              ) : (
                <div className="space-y-2">
                  {historyData.map((day) => (
                    <div
                      key={day.date}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {new Date(day.date).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold">
                          {day.totalTimeMinutes} {lang === "fr" ? "min" : "min"}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {day.sessionsCount} {lang === "fr" ? "sessions" : "sessions"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

    </section>
  )
}

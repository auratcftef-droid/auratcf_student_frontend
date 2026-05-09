"use client"

import { StudentGroupSession } from "@/components/video/StudentGroupSession"
import { Suspense, useEffect, useState } from "react"
import { SessionSkeleton } from "@/components/session-skeleton"
import { useAuth } from "@/contexts/AuthContext"
import { useRouter } from "next/navigation"

export default function LiveSessionPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [isCheckingAccess, setIsCheckingAccess] = useState(true)

  useEffect(() => {
    if (loading) return

    if (!user) {
      router.push('/connexion')
      return
    }

    // Only students allowed in student app
    if (!['STUDENT', 'USER'].includes(user.role)) {
      router.push('/welcome')
      return
    }

    setIsCheckingAccess(false)
  }, [user, loading, router])

  if (loading || isCheckingAccess) {
    return <SessionSkeleton />
  }

  return (
    <div className="h-screen w-screen overflow-hidden">
      <Suspense fallback={<SessionSkeleton />}>
        <StudentGroupSession />
      </Suspense>
    </div>
  )
}

"use client"

import { StudentOneOnOneSession } from "@/components/video/StudentOneOnOneSession"
import { Suspense } from "react"
import { SessionSkeleton } from "@/components/session-skeleton"
import { useAuth } from "@/contexts/AuthContext"

export default function TutorPage() {
  const { user } = useAuth()
  
  return (
    <Suspense fallback={<SessionSkeleton />}>
      <StudentOneOnOneSession
        contactId={user?.id || ""}
        contactName={user ? `${user.firstName} ${user.lastName}` : "Student"}
        sessionId="tutor-session"
        onEndCall={() => window.location.href = "/home"}
      />
    </Suspense>
  )
}

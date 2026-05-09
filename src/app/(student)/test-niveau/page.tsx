"use client"

import React from "react"
import { useRouter } from "next/navigation"

export default function TestNiveauPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-8">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Évaluation de Niveau</h1>
        <p className="text-gray-600 mb-8">
          Cette page est en cours de refonte. De nouvelles fonctionnalités d'évaluation seront bientôt disponibles.
        </p>
        <button 
          onClick={() => router.push('/')}
          className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-lg hover:bg-emerald-700 transition-colors"
        >
          Retour à l'accueil
        </button>
      </div>
    </div>
  )
}

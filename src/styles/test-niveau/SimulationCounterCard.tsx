"use client"

import React from 'react'
import { Loader2 } from 'lucide-react'

interface SimulationCounterCardProps {
    remainingSimulations: number | null
    maxSimulations: number | null
    subscriptionTier: string
    isLoading: boolean
    breakdown?: {
        testAttempts: number
        voiceSimulations: number
        immigrationSimulations: number
    }
}

export function SimulationCounterCard({
    remainingSimulations,
    maxSimulations,
    subscriptionTier,
    isLoading,
    breakdown
}: SimulationCounterCardProps) {
    // Calculate progress percentage
    const progressPercentage = (() => {
        if (isLoading || maxSimulations === null || maxSimulations === -1) return 100
        if (remainingSimulations === null || remainingSimulations === undefined) return 0
        if (maxSimulations === 0) return 0
        return (remainingSimulations / maxSimulations) * 100
    })()

    // Determine status color - using teal for 42 Belgium style
    const getStatusColor = () => {
        if (maxSimulations === -1) return 'text-[#00babc]'
        if (progressPercentage >= 60) return 'text-[#00babc]'
        if (progressPercentage >= 30) return 'text-amber-600'
        return 'text-red-600'
    }

    const getProgressColor = () => {
        if (maxSimulations === -1) return 'stroke-[#00babc]'
        if (progressPercentage >= 60) return 'stroke-[#00babc]'
        if (progressPercentage >= 30) return 'stroke-amber-500'
        return 'stroke-red-500'
    }

    return (
        <div className="relative bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all duration-300 group">
            {/* Decorative gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#00babc]/5 via-transparent to-[#00babc]/10 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="relative flex items-center gap-6">
                {/* Circular Progress */}
                <div className="relative size-20 flex-shrink-0">
                    {isLoading ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <Loader2 className="w-8 h-8 text-[#00babc] animate-spin" />
                        </div>
                    ) : (
                        <>
                            <svg className="size-full -rotate-90" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
                                {/* Background circle */}
                                <circle
                                    className="stroke-gray-200"
                                    cx="18"
                                    cy="18"
                                    fill="none"
                                    r="16"
                                    strokeWidth="3"
                                />
                                {/* Progress circle */}
                                {maxSimulations !== -1 && (
                                    <circle
                                        className={`${getProgressColor()} transition-all duration-500`}
                                        cx="18"
                                        cy="18"
                                        fill="none"
                                        r="16"
                                        strokeDasharray={`${progressPercentage} 100`}
                                        strokeLinecap="round"
                                        strokeWidth="3"
                                    />
                                )}
                            </svg>
                            {/* Center text */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <span className={`text-lg font-bold ${getStatusColor()}`}>
                                    {maxSimulations === -1
                                        ? '∞'
                                        : remainingSimulations !== null && maxSimulations !== null
                                            ? `${remainingSimulations}/${maxSimulations}`
                                            : '0/0'}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                {/* Text Content */}
                <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 mb-1">
                        {isLoading ? (
                            <span className="flex items-center gap-2">
                                Chargement<span className="animate-pulse">...</span>
                            </span>
                        ) : (
                            subscriptionTier !== 'FREE'
                                ? 'Simulations Disponibles'
                                : 'Simulations Gratuites'
                        )}
                    </h3>
                    <p className="text-sm text-gray-600">
                        {isLoading ? (
                            'Récupération de vos données...'
                        ) : maxSimulations === -1 ? (
                            'Simulations illimitées'
                        ) : remainingSimulations !== null ? (
                            `${remainingSimulations} tentative${remainingSimulations > 1 ? 's' : ''} restante${remainingSimulations > 1 ? 's' : ''}`
                        ) : (
                            'Aucune simulation disponible'
                        )}
                    </p>

                    {/* Breakdown tooltip on hover */}
                    {breakdown && !isLoading && (
                        <div className="mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <p className="text-xs text-gray-500">
                                Tests: {breakdown.testAttempts} • Vocal: {breakdown.voiceSimulations} • Immigration: {breakdown.immigrationSimulations}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

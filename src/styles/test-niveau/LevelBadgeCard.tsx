"use client"

import React from 'react'
import { Award, TrendingUp } from 'lucide-react'

interface LevelBadgeCardProps {
    currentLevel: string
    confidence: number
    strengths: string[]
    nextLevel: string
    estimatedTime: string
}

export function LevelBadgeCard({
    currentLevel,
    confidence,
    strengths,
    nextLevel,
    estimatedTime
}: LevelBadgeCardProps) {
    // Calculate confidence ring progress
    const circumference = 2 * Math.PI * 54 // radius = 54
    const strokeDashoffset = circumference - (confidence / 100) * circumference

    return (
        <div className="relative bg-gradient-to-br from-emerald-50 to-blue-50 rounded-2xl shadow-lg border border-emerald-100 p-8 overflow-hidden group hover:shadow-xl transition-all duration-300">
            {/* Background decoration */}
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-200/30 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-500" />
            <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-200/30 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-500" />

            <div className="relative flex flex-col items-center text-center space-y-6">
                {/* Level Badge with Confidence Ring */}
                <div className="relative">
                    <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
                        {/* Background circle */}
                        <circle
                            cx="60"
                            cy="60"
                            r="54"
                            fill="none"
                            stroke="#e5e7eb"
                            strokeWidth="6"
                        />
                        {/* Confidence progress circle */}
                        <circle
                            cx="60"
                            cy="60"
                            r="54"
                            fill="none"
                            stroke="url(#gradient)"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            className="transition-all duration-1000 ease-out"
                        />
                        <defs>
                            <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#10B981" />
                                <stop offset="100%" stopColor="#3B82F6" />
                            </linearGradient>
                        </defs>
                    </svg>

                    {/* Level text in center */}
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                            <Award className="w-8 h-8 text-emerald-600 mx-auto mb-1" />
                            <div className="text-3xl font-black text-gray-900">{currentLevel}</div>
                        </div>
                    </div>
                </div>

                {/* Confidence percentage */}
                <div className="space-y-1">
                    <p className="text-sm font-medium text-gray-600">Niveau de confiance</p>
                    <p className="text-2xl font-bold text-emerald-600">{confidence}%</p>
                </div>

                {/* Strengths */}
                {strengths && strengths.length > 0 && (
                    <div className="w-full space-y-2">
                        <p className="text-sm font-semibold text-gray-700">Points forts</p>
                        <div className="flex flex-wrap gap-2 justify-center">
                            {strengths.slice(0, 3).map((strength, idx) => (
                                <span
                                    key={idx}
                                    className="px-3 py-1 bg-white/80 backdrop-blur-sm rounded-full text-xs font-medium text-gray-700 border border-emerald-200"
                                >
                                    {strength}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {/* Next level info */}
                <div className="w-full pt-4 border-t border-emerald-200/50">
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                        <span>
                            Prochain niveau <span className="font-bold text-gray-900">{nextLevel}</span> dans{' '}
                            <span className="font-bold text-emerald-600">{estimatedTime}</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    )
}

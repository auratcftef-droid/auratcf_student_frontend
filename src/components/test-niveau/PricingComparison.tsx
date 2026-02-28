"use client"

import React from 'react'
import { Check, Sparkles, Rocket, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Plan {
    id: string
    title: string
    subtitle: string
    description: string
    features: string[]
    icon: string
}

interface PricingComparisonProps {
    plans: Plan[]
    selectedPlan: string | null
    onSelectPlan: (planId: string) => void
    onStartAssessment: () => void
    hasAccess: (planId: string) => boolean
    loading: boolean
}

const iconMap: Record<string, React.ReactNode> = {
    explore: <Sparkles className="w-8 h-8" />,
    verified: <Zap className="w-8 h-8" />,
    rocket_launch: <Rocket className="w-8 h-8" />
}

export function PricingComparison({
    plans,
    selectedPlan,
    onSelectPlan,
    onStartAssessment,
    hasAccess,
    loading
}: PricingComparisonProps) {
    const selectedPlanData = plans.find(p => p.id === selectedPlan)

    return (
        <div className="space-y-8">
            {/* Plan Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {plans.map((plan, index) => {
                    const isSelected = selectedPlan === plan.id
                    const isPremium = plan.id === 'premium'

                    return (
                        <div
                            key={plan.id}
                            onClick={() => onSelectPlan(plan.id)}
                            className={`relative cursor-pointer rounded-2xl border-2 transition-all duration-300 ${isSelected
                                ? 'border-[#00babc] bg-[#00babc]/5 shadow-xl scale-105'
                                : 'border-gray-200 bg-white hover:border-[#00babc]/50 hover:shadow-lg'
                                }`}
                        >
                            {/* Most Popular Badge */}
                            {isPremium && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                                    <span className="px-4 py-1 bg-[#00babc] text-white text-xs font-bold rounded-full shadow-lg">
                                        Le Plus Populaire
                                    </span>
                                </div>
                            )}

                            <div className="p-6 space-y-6">
                                {/* Icon and Title */}
                                <div className="text-center space-y-3">
                                    <div className={`inline-flex p-3 rounded-xl ${isSelected ? 'bg-[#00babc] text-white' : 'bg-[#00babc]/10 text-[#00babc]'
                                        } transition-colors duration-300`}>
                                        {iconMap[plan.icon] || <Sparkles className="w-8 h-8" />}
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-bold text-gray-900">{plan.title}</h3>
                                        <p className="text-sm font-medium text-gray-600">{plan.subtitle}</p>
                                    </div>
                                </div>

                                {/* Features List */}
                                <ul className="space-y-3">
                                    {plan.features.slice(0, 3).map((feature, idx) => (
                                        <li key={idx} className="flex items-start gap-3">
                                            <Check className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isSelected ? 'text-[#00babc]' : 'text-gray-400'
                                                }`} />
                                            <span className="text-sm text-gray-700">{feature}</span>
                                        </li>
                                    ))}
                                </ul>

                                {/* Select Button */}
                                <Button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onSelectPlan(plan.id)
                                    }}
                                    className={`w-full ${isSelected
                                        ? 'bg-[#00babc] hover:bg-[#00a5a6] text-white'
                                        : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                                        }`}
                                >
                                    {isSelected ? 'Sélectionné' : 'Sélectionner'}
                                </Button>
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Selected Plan Details */}
            {selectedPlanData && (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="grid md:grid-cols-2 gap-8 items-center">
                        {/* Left: Description and Features */}
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-2xl font-bold text-gray-900 mb-2">
                                    Plan {selectedPlanData.title}
                                </h3>
                                <p className="text-gray-600">{selectedPlanData.description}</p>
                            </div>

                            <div className="space-y-3">
                                <p className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                                    Fonctionnalités incluses
                                </p>
                                <ul className="space-y-2">
                                    {selectedPlanData.features.map((feature, idx) => (
                                        <li key={idx} className="flex items-start gap-3">
                                            <Check className="w-5 h-5 text-[#00babc] flex-shrink-0 mt-0.5" />
                                            <span className="text-sm text-gray-700">{feature}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* Right: CTA */}
                        <div className="flex flex-col gap-4">
                            <Button
                                onClick={onStartAssessment}
                                disabled={loading || !hasAccess(selectedPlanData.id)}
                                size="lg"
                                className="w-full bg-[#00babc] hover:bg-[#00a5a6] text-white font-bold py-6 text-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <span className="flex items-center gap-2">
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Chargement...
                                    </span>
                                ) : (
                                    "Commencer l'Évaluation"
                                )}
                            </Button>

                            {!hasAccess(selectedPlanData.id) && (
                                <p className="text-sm text-center text-amber-600 font-medium">
                                    ⚠️ Abonnement requis pour accéder à ce plan
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

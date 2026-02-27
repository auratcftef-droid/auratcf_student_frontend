"use client"

import { motion } from "framer-motion"
import { Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PricingFeature {
    text: string
    included: boolean
}

interface PricingPlan {
    name: string
    description: string
    price: string
    period?: string
    features: PricingFeature[]
    ctaText: string
    popular?: boolean
    gradient?: string
}

interface PricingSectionProps {
    title: string
    subtitle: string
    plans: PricingPlan[]
}

const containerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.1 } },
}

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
}

export const PricingSection = ({ title, subtitle, plans }: PricingSectionProps) => {
    return (
        <section className="w-full py-16 sm:py-24 bg-gray-50 dark:bg-gray-900/40" id="pricing">
            <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
                <div className="text-center mb-16">
                    <h2
                        className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl md:text-5xl leading-[1.05]"
                        style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
                    >
                        {title}
                    </h2>
                    <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-500 dark:text-gray-400">
                        {subtitle}
                    </p>
                </div>

                <motion.div
                    className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto"
                    variants={containerVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.2 }}
                >
                    {plans.map((plan, i) => (
                        <motion.div
                            key={i}
                            className={`relative flex flex-col rounded-2xl border bg-white dark:bg-gray-800 p-8 shadow-sm transition-all duration-300 ${plan.popular
                                ? "border-emerald-500 shadow-xl shadow-emerald-500/10 scale-105 z-10"
                                : "border-gray-200 dark:border-gray-700 hover:border-emerald-200 dark:hover:border-emerald-800"
                                }`}
                            variants={itemVariants}
                            whileHover={{ y: -8 }}
                        >
                            {plan.popular && (
                                <div className="absolute -top-4 left-0 right-0 flex justify-center">
                                    <span className="bg-emerald-500 text-white text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-full shadow-md">
                                        Most Popular
                                    </span>
                                </div>
                            )}

                            <div className="mb-6">
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{plan.name}</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{plan.description}</p>
                            </div>

                            <div className="mb-8 flex items-baseline gap-1">
                                <span className="text-4xl font-bold text-gray-900 dark:text-white">{plan.price}</span>
                                {plan.period && <span className="text-gray-500 dark:text-gray-400">{plan.period}</span>}
                            </div>

                            <ul className="mb-8 space-y-4 flex-1">
                                {plan.features.map((feature, fi) => (
                                    <li key={fi} className="flex items-start gap-3">
                                        {feature.included ? (
                                            <Check className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                                        ) : (
                                            <X className="h-5 w-5 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                                        )}
                                        <span className={`text-sm ${feature.included ? "text-gray-700 dark:text-gray-300" : "text-gray-400 dark:text-gray-500"}`}>
                                            {feature.text}
                                        </span>
                                    </li>
                                ))}
                            </ul>

                            <Button
                                className={`w-full py-6 text-base font-semibold transition-all duration-300 ${plan.popular
                                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40"
                                    : "bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-white"
                                    }`}
                            >
                                {plan.ctaText}
                            </Button>
                        </motion.div>
                    ))}
                </motion.div>
            </div>
        </section>
    )
}

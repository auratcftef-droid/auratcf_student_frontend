"use client"

import { motion } from "framer-motion"
import Image from "next/image"
import { FloatingPaths } from "@/components/ui/floating-paths"
import { useEffect, useState } from "react"

const testimonials = [
    {
        name: "Ngono Arlette M.",
        role: "Étudiante, Yaoundé",
        quote: "Grâce à AURA, j'ai obtenu mon TCF Canada C1 du premier coup.",
        avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=150&q=80"
    },
    {
        name: "Kamga Jean-Pierre",
        role: "Ingénieur, Douala",
        quote: "Les tuteurs certifiés m'ont donné la confiance nécessaire.",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80"
    },
    {
        name: "Fotso Diane N.",
        role: "Comptable, Bafoussam",
        quote: "Le parcours personnalisé a changé ma vie. Merci AURA !",
        avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=150&q=80"
    },
    {
        name: "Amadou I.",
        role: "Entrepreneur, Maroua",
        quote: "Une plateforme intuitive qui s'adapte à mon rythme.",
        avatar: "https://images.unsplash.com/photo-1506277886164-e25aa3f4ef7f?auto=format&fit=crop&w=150&q=80"
    },
    {
        name: "Sophie T.",
        role: "Infirmière, Garoua",
        quote: "J'ai amélioré mon oral en 3 semaines avec l'IA.",
        avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=150&q=80"
    }
]

export function FloatingTestimonials() {
    return (
        <section className="relative w-full overflow-hidden bg-slate-50 dark:bg-gray-950 flex flex-col items-center justify-center py-20">
            {/* Background */}
            <div className="absolute inset-0">
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] opacity-70 dark:opacity-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-50 via-transparent to-slate-50/80 dark:from-gray-950 dark:via-transparent dark:to-gray-950/80" />
                <div className="absolute inset-0 z-10 w-full h-full opacity-20 dark:opacity-5">
                    <FloatingPaths position={1} className="text-emerald-500" />
                    <FloatingPaths position={-1} className="text-emerald-700" />
                </div>
            </div>

            <div className="relative z-20 container mx-auto px-6 text-center mb-12">
                <h2 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-white mb-6 tracking-tight">
                    Ils ont réussi avec <span className="text-emerald-600 dark:text-emerald-400">AURA</span>
                </h2>
                <p className="text-slate-600 dark:text-gray-400 max-w-2xl mx-auto text-lg">
                    Rejoignez des milliers d&apos;étudiants qui ont transformé leur avenir.
                </p>
            </div>

            <div className="relative z-20 w-full max-w-7xl mx-auto pointer-events-auto px-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-center">
                    {testimonials.map((t, i) => (
                        <FloatingCard key={i} testimonial={t} index={i} Total={testimonials.length} />
                    ))}
                </div>
            </div>
        </section>
    )
}

function FloatingCard({ testimonial, index, Total }: { testimonial: any, index: number, Total: number }) {
    return (
        <div
            className="w-full max-w-sm bg-white dark:bg-gray-800 backdrop-blur-xl border border-emerald-100/50 dark:border-emerald-900/30 p-5 rounded-2xl shadow-sm dark:shadow-none hover:shadow-md transition-shadow duration-300 pointer-events-auto cursor-pointer"
        >
            <div className="flex items-center gap-4 mb-3">
                <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-emerald-100 dark:border-emerald-800 shadow-sm">
                    <Image src={testimonial.avatar} alt={testimonial.name} fill className="object-cover" />
                </div>
                <div>
                    <h4 className="text-slate-900 dark:text-white font-bold text-sm">{testimonial.name}</h4>
                    <p className="text-emerald-600 dark:text-emerald-400 text-xs font-medium">{testimonial.role}</p>
                </div>
            </div>
            <p className="text-slate-600 dark:text-gray-300 text-sm italic leading-relaxed">&quot;{testimonial.quote}&quot;</p>
        </div>
    )
}


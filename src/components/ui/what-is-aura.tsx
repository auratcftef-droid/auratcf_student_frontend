"use client"

import { motion } from "framer-motion"
import Image from "next/image"
import { useRef } from "react"
import { useInView } from "framer-motion"

export function WhatIsAura({ t }: { t?: (fr: string, en: string) => string }) {
    const translate = t || ((fr, en) => fr)
    const ref = useRef(null)
    const isInView = useInView(ref, { once: true, amount: 0.2 })

    // Animation variants
    const containerVariants = {
        initial: {},
        hover: {}
    }

    // Type casting to avoid strict Framer Motion variant errors with 'ease' strings
    const shapeVariants: any = {
        initial: { scale: 1, x: 0, y: 0, rotate: 0 },
        hover: {
            scale: 1.15,
            x: -30,
            y: 30,
            rotate: 5,
            transition: { duration: 0.5, ease: "easeOut" }
        }
    }

    const rectangleVariants: any = {
        initial: { y: 0, rotate: 0 },
        hover: {
            y: -25,
            rotate: -8,
            transition: { duration: 0.5, ease: "easeOut" }
        }
    }

    return (
        <section className="py-24 bg-emerald-50 dark:bg-emerald-950/20 overflow-hidden">
            <div className="container mx-auto px-6 max-w-7xl">
                <div className="grid lg:grid-cols-2 gap-16 items-center">

                    {/* LEFT: Text Content */}
                    <motion.div
                        initial={{ opacity: 0, x: -30 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8 }}
                        className="order-2 lg:order-1 relative z-30"
                    >
                        <div className="mb-8">
                            <h2 className="text-emerald-700 dark:text-emerald-400 font-bold tracking-widest uppercase mb-4 text-sm md:text-base">
                                {translate("C'est quoi AURA ?", "What is AURA?")}
                            </h2>

                            <h3 className="text-4xl md:text-5xl lg:text-6xl font-bold text-slate-900 dark:text-white leading-[1.05] tracking-tight mb-8 font-serif">
                                {translate(
                                    "\"Ce n'est pas juste une application, c'est une méthode.\"",
                                    "\"It's not just an app, it's a method.\""
                                )}
                            </h3>
                        </div>

                        <div className="space-y-6 text-lg text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                            <p>
                                {translate(
                                    "Vous vous demandez peut-être : \"Est-ce que je peux vraiment apprendre le français avec une IA ?\"",
                                    "You might be asking yourself: \"Can I really learn French with an AI?\""
                                )}
                            </p>
                            <p>
                                {translate(
                                    "Chez AURA, nous croyons que la technologie ne remplace pas l'humain, elle le sublime. Notre plateforme a été conçue pour ceux qui doutent de leur capacité à réussir.",
                                    "At AURA, we believe technology doesn't replace the human touch, it enhances it. Our platform was built for those who doubt their ability to succeed."
                                )}
                            </p>
                            <p>
                                {translate(
                                    "Nous avons combiné la précision de l'intelligence artificielle pour la correction instantanée avec la chaleur de tuteurs certifiés. C'est cette combinaison unique qui crée le déclic.",
                                    "We've combined the precision of artificial intelligence for instant correction with the warmth of certified tutors. It's this unique combination that creates the breakthrough."
                                )}
                            </p>
                            <p>
                                {translate(
                                    "Plus de solitude face à vos manuels. Avec AURA, vous faites partie d'une communauté qui avance ensemble vers un but commun : le Canada.",
                                    "No more loneliness with your textbooks. With AURA, you are part of a community moving together towards a common goal: Canada."
                                )}
                            </p>
                        </div>
                    </motion.div>

                    {/* RIGHT: Image & Animated Shapes */}
                    <motion.div
                        ref={ref}
                        className="relative order-1 lg:order-2 h-[500px] md:h-[600px] w-full flex items-center justify-center cursor-pointer isolate"
                        initial="initial"
                        whileHover="hover"
                        variants={containerVariants}
                    >
                        {/* BACKGROUND LAYER - Strictly Z-0 */}
                        <div className="absolute inset-0 z-0 pointer-events-none">
                            {/* Black Circle Figure */}
                            <motion.div
                                className="absolute bottom-0 left-0 w-64 h-64 bg-black dark:bg-white rounded-full opacity-90"
                                variants={shapeVariants}
                                initial={{ scale: 0, opacity: 0 }}
                                animate={isInView ? { scale: 1, opacity: 0.9 } : {}}
                                transition={{ delay: 0.3, duration: 0.6 }}
                            />

                            {/* Emerald Rectangle */}
                            <motion.div
                                className="absolute -top-4 -right-4 w-48 h-48 bg-emerald-400/80"
                                variants={rectangleVariants}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={isInView ? { opacity: 0.8, scale: 1 } : {}}
                                transition={{ delay: 0.5, duration: 0.6 }}
                            />
                        </div>

                        {/* FOREGROUND LAYER - Strictly Z-10 */}
                        <motion.div
                            className="relative w-[85%] h-[90%] z-10 overflow-hidden rounded-md shadow-2xl bg-gray-200 dark:bg-slate-800"
                            initial={{ opacity: 0, y: 20 }}
                            animate={isInView ? { opacity: 1, y: 0 } : {}}
                            transition={{ duration: 0.8 }}
                        >
                            {/* Fallback pattern in case image fails */}
                            <div className="absolute inset-0 bg-slate-200 animate-pulse" />

                            <Image
                                src="https://images.unsplash.com/photo-1526976668912-1a811878dd37?auto=format&fit=crop&q=80&w=800"
                                alt={translate("Étudiante en réflexion", "Student thinking")}
                                fill
                                className="object-cover object-center transform transition-transform duration-700 group-hover:scale-110"
                                priority
                                sizes="(max-width: 768px) 100vw, 50vw"
                            />

                            {/* Hover Overlay */}
                            <motion.div
                                className="absolute inset-0 bg-emerald-600/10 mix-blend-overlay opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                                variants={{
                                    initial: { opacity: 0 },
                                    hover: { opacity: 1 }
                                }}
                            />
                        </motion.div>
                    </motion.div>

                </div>
            </div>
        </section>
    )
}

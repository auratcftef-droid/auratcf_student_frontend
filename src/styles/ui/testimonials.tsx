"use client"

import { motion } from "framer-motion"
import { Quote } from "lucide-react"

interface Testimonial {
    id: number
    quote: string
    name: string
    role: string
    imageSrc: string
}

interface TestimonialSectionProps {
    title: string
    subtitle: string
    testimonials: Testimonial[]
}

const containerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.2 } },
}

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
}

export const TestimonialSection = ({ title, subtitle, testimonials }: TestimonialSectionProps) => {
    return (
        <section className="w-full py-16 sm:py-24">
            <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16 text-center">
                <h2
                    className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl md:text-5xl leading-[1.05]"
                    style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
                >
                    {title}
                </h2>
                <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-500 dark:text-gray-400">
                    {subtitle}
                </p>

                <motion.div
                    className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
                    variants={containerVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.2 }}
                >
                    {testimonials.map((testimonial) => (
                        <motion.div
                            key={testimonial.id}
                            className="relative overflow-hidden group cursor-default"
                            variants={itemVariants}
                            whileHover={{ y: -8, boxShadow: "0 20px 40px rgba(16,185,129,0.15)" }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                        >
                            <div className="relative">
                                <img
                                    src={testimonial.imageSrc}
                                    alt={testimonial.name}
                                    className="h-[480px] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                            </div>

                            <div className="absolute bottom-0 left-0 right-0 p-6 text-left text-white">
                                <Quote className="mb-4 h-8 w-8 text-emerald-400/60" aria-hidden="true" />
                                <blockquote className="text-base font-medium leading-relaxed">
                                    {testimonial.quote}
                                </blockquote>
                                <figcaption className="mt-4">
                                    <p className="font-semibold">
                                        &mdash; {testimonial.name},
                                        <span className="ml-1 text-white/60">{testimonial.role}</span>
                                    </p>
                                </figcaption>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>
            </div>
        </section>
    )
}

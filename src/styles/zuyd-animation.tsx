// @ts-nocheck
"use client"

import React from "react"
import { motion, type Variants } from "framer-motion"

/**
 * Zuyd-style reusable animation components.
 * Based on the Zuyd University frontend guide Section 20 (Animation & Transition Patterns).
 *
 * Usage:
 *   <FadeIn>Content</FadeIn>
 *   <SlideIn direction="left">Content</SlideIn>
 *   <StaggerContainer><StaggerItem>A</StaggerItem><StaggerItem>B</StaggerItem></StaggerContainer>
 *   <CardHover><Card>...</Card></CardHover>
 */

// ═══════ VARIANTS ═══════

const fadeInVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
}

const slideLeftVariants: Variants = {
    hidden: { opacity: 0, x: -30 },
    visible: { opacity: 1, x: 0 },
}

const slideRightVariants: Variants = {
    hidden: { opacity: 0, x: 30 },
    visible: { opacity: 1, x: 0 },
}

const staggerContainerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.05,
        },
    },
}

const staggerItemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
}

// ═══════ COMPONENTS ═══════

interface AnimationProps {
    children: React.ReactNode
    className?: string
    delay?: number
    duration?: number
    once?: boolean
    amount?: number
}

/**
 * Fade-in-up on scroll (Zuyd Section 20.3)
 */
export function FadeIn({
    children,
    className = "",
    delay = 0,
    duration = 0.5,
    once = true,
    amount = 0.1,
}: AnimationProps) {
    return (
        <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once, amount }}
            variants={fadeInVariants}
            transition={{ duration, delay, ease: "easeOut" }}
            className={className}
        >
            {children}
        </motion.div>
    )
}

/**
 * Slide-in from left or right (Zuyd Section 20.4)
 */
export function SlideIn({
    children,
    className = "",
    direction = "left",
    delay = 0,
    duration = 0.5,
    once = true,
    amount = 0.1,
}: AnimationProps & { direction?: "left" | "right" }) {
    return (
        <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once, amount }}
            variants={direction === "left" ? slideLeftVariants : slideRightVariants}
            transition={{ duration, delay, ease: "easeOut" }}
            className={className}
        >
            {children}
        </motion.div>
    )
}

/**
 * Stagger container — children animate one by one (Zuyd Section 20.3 delays)
 */
export function StaggerContainer({
    children,
    className = "",
    once = true,
    amount = 0.05,
}: AnimationProps) {
    return (
        <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once, amount }}
            variants={staggerContainerVariants}
            className={className}
        >
            {children}
        </motion.div>
    )
}

/**
 * Stagger item — use inside StaggerContainer
 */
export function StaggerItem({
    children,
    className = "",
}: {
    children: React.ReactNode
    className?: string
}) {
    return (
        <motion.div
            variants={staggerItemVariants}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className={className}
        >
            {children}
        </motion.div>
    )
}

/**
 * Card hover wrapper — Zuyd Section 20.2
 * Adds translateY(-4px) + shadow-hover on mouse enter.
 */
export function CardHover({
    children,
    className = "",
}: {
    children: React.ReactNode
    className?: string
}) {
    return (
        <motion.div
            whileHover={{
                y: -4,
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.12)",
            }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={className}
        >
            {children}
        </motion.div>
    )
}

/**
 * Section wrapper — combines FadeIn + section spacing (Zuyd Section 5.2)
 * For consistent page section layout.
 */
export function ZuydSection({
    children,
    className = "",
    tinted = false,
    dark = false,
    compact = false,
}: AnimationProps & { tinted?: boolean; dark?: boolean; compact?: boolean }) {
    const bg = dark
        ? "bg-slate-950 text-white"
        : tinted
            ? "bg-emerald-50/50 dark:bg-emerald-950/20"
            : ""
    const padding = compact ? "py-10 md:py-16" : "py-16 md:py-24"

    return (
        <FadeIn className={`${bg} ${padding} ${className}`}>
            <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
                {children}
            </div>
        </FadeIn>
    )
}

/**
 * Section title — Zuyd Section 3.3.2
 */
export function SectionTitle({
    children,
    subtitle,
    badge,
    centered = true,
    className = "",
}: {
    children: React.ReactNode
    subtitle?: React.ReactNode
    badge?: string
    centered?: boolean
    className?: string
}) {
    return (
        <div className={`mb-12 md:mb-16 ${centered ? "text-center" : ""} ${className}`}>
            {badge && (
                <div className={`inline-block mb-4 ${centered ? "" : ""}`}>
                    <span className="px-4 py-1.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-semibold text-xs uppercase tracking-wider">
                        {badge}
                    </span>
                </div>
            )}
            <h2 className="text-[clamp(1.75rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.01em] text-foreground">
                {children}
            </h2>
            {subtitle && (
                <p className="mt-4 text-lg text-muted-foreground max-w-3xl mx-auto leading-relaxed">
                    {subtitle}
                </p>
            )}
        </div>
    )
}

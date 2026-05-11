"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { Sun, Moon, ChevronRight, ChevronDown, Award, Users, BookOpen, Headphones, Menu, X } from "lucide-react"
import Image from "next/image"
import AuraLogo from "@/components/aura-logo"
import StudentTestimonials from "@/components/student-testimonials"
import { FloatingTestimonials } from "@/components/ui/floating-testimonials"
import { WhatIsAura } from "@/components/ui/what-is-aura"
import { motion, useInView, useScroll, useTransform, useMotionValueEvent, AnimatePresence } from "framer-motion"

/* ═══════════════════════════════════════════════════════════════
   SECTION NAV LABELS — for the scroll progress indicator
   ═══════════════════════════════════════════════════════════════ */
const SECTION_IDS = [
  { id: "hero", labelFr: "Accueil", labelEn: "Home" },
  { id: "features", labelFr: "Fonctionnalités", labelEn: "Features" },
  { id: "why", labelFr: "Pourquoi AURA", labelEn: "Why AURA" },
  { id: "parcours", labelFr: "Parcours", labelEn: "Journey" },
  { id: "comparison", labelFr: "Comparaison", labelEn: "Compare" },
  { id: "stats", labelFr: "Chiffres", labelEn: "Stats" },
  { id: "success", labelFr: "Résultats", labelEn: "Results" },
  { id: "faq", labelFr: "FAQ", labelEn: "FAQ" },
  { id: "cta", labelFr: "Rejoindre", labelEn: "Join" },
]

/* ═══════════════════════════════════════════════════════════════
   SCROLL PROGRESS INDICATOR — Zuyd-style fixed side dots
   Shows which section user is currently viewing
   ═══════════════════════════════════════════════════════════════ */
function ScrollProgressIndicator({ lang }: { lang: string }) {
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const [activeSection, setActiveSection] = useState("hero")
  const [scrollDir, setScrollDir] = useState<"up" | "down">("down")
  const lastScrollY = useRef(0)

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY
      setScrollDir(currentY > lastScrollY.current ? "down" : "up")
      lastScrollY.current = currentY

      for (let i = SECTION_IDS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTION_IDS[i].id)
        if (el) {
          const rect = el.getBoundingClientRect()
          if (rect.top <= window.innerHeight * 0.4) {
            setActiveSection(SECTION_IDS[i].id)
            break
          }
        }
      }
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <div className="fixed right-4 md:right-6 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-end gap-3">
      {SECTION_IDS.map((s) => (
        <button
          key={s.id}
          onClick={() => scrollTo(s.id)}
          className="group flex items-center gap-2"
        >
          <span className={"text-[10px] font-semibold uppercase tracking-wider transition-all duration-500 ease-out opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 " + (activeSection === s.id ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500")}>
            {t(s.labelFr, s.labelEn)}
          </span>
          <motion.div
            className={"transition-all duration-500 ease-out " + (activeSection === s.id ? "w-8 h-1.5 bg-emerald-500" : "w-3 h-1.5 bg-gray-300 dark:bg-gray-600 group-hover:bg-emerald-400 group-hover:w-5")}
            layout
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
          />
        </button>
      ))}
      {/* Scroll direction arrow */}
      <motion.div
        className="mt-2"
        animate={{ rotate: scrollDir === "up" ? 180 : 0 }}
        transition={{ duration: 0.3 }}
      >
        <ChevronDown className="h-3 w-3 text-gray-400" />
      </motion.div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   FAQ SECTION — Accordion with animated expand/collapse
   ═══════════════════════════════════════════════════════════════ */
const FAQ_ITEMS = [
  {
    qFr: "Comment fonctionne l'IA vocale d'AURA ?",
    qEn: "How does AURA's voice AI work?",
    aFr: "Notre IA vocale utilise la reconnaissance vocale avancée pour analyser votre prononciation en temps réel. Elle compare votre parole aux modèles natifs et fournit des corrections instantanées avec des exercices ciblés pour améliorer votre accent.",
    aEn: "Our voice AI uses advanced speech recognition to analyze your pronunciation in real time. It compares your speech to native models and provides instant corrections with targeted exercises to improve your accent.",
  },
  {
    qFr: "Quels niveaux CEFR sont couverts ?",
    qEn: "Which CEFR levels are covered?",
    aFr: "AURA couvre tous les niveaux de A1 à C2. Notre test de niveau initial vous place automatiquement au bon niveau, et notre système adaptatif ajuste la difficulté en fonction de vos progrès.",
    aEn: "AURA covers all levels from A1 to C2. Our initial level test automatically places you at the right level, and our adaptive system adjusts difficulty based on your progress.",
  },
  {
    qFr: "Puis-je passer le TCF/TEF avec AURA ?",
    qEn: "Can I prepare for TCF/TEF with AURA?",
    aFr: "Absolument ! AURA propose des simulations complètes de TCF et TEF avec des conditions d'examen réalistes. Nos tests blancs sont calibrés sur les vrais examens pour vous préparer efficacement.",
    aEn: "Absolutely! AURA offers complete TCF and TEF simulations with realistic exam conditions. Our mock tests are calibrated against real exams to prepare you effectively.",
  },
  {
    qFr: "Comment fonctionnent les sessions avec les tuteurs ?",
    qEn: "How do tutor sessions work?",
    aFr: "Réservez une session individuelle avec un tuteur certifié via notre marketplace. Les sessions se déroulent en visioconférence avec des outils interactifs intégrés. Vous pouvez choisir votre tuteur selon sa spécialité et sa disponibilité.",
    aEn: "Book a one-on-one session with a certified tutor through our marketplace. Sessions take place via video conferencing with built-in interactive tools. You can choose your tutor based on specialty and availability.",
  },
  {
    qFr: "Y a-t-il un essai gratuit ?",
    qEn: "Is there a free trial?",
    aFr: "Oui ! Inscrivez-vous gratuitement pour accéder au test de niveau, à des leçons d'essai et à une session de simulation vocale. Aucune carte bancaire n'est requise pour commencer.",
    aEn: "Yes! Sign up for free to access the level test, trial lessons, and a voice simulation session. No credit card required to get started.",
  },
]

function FAQSection({ t }: { t: (fr: string, en: string) => string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section id="faq" className="py-20 md:py-28 bg-gray-50 dark:bg-gray-900/50 overflow-hidden">
      <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
        <ScrollReveal className="text-center mb-16">
          <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
            FAQ
          </span>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white leading-[1.05] tracking-[-0.02em]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
            {t("Questions fréquentes", "Frequently asked questions")}
          </h2>
        </ScrollReveal>
        <div className="max-w-3xl mx-auto space-y-3">
          {FAQ_ITEMS.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
            >
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className={"w-full text-left p-5 flex items-center justify-between gap-4 transition-all duration-500 ease-out border " + (openIndex === i ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800" : "bg-white dark:bg-gray-800/50 border-gray-200 dark:border-gray-700/50 hover:border-emerald-300 dark:hover:border-emerald-700")}
              >
                <span className="text-base md:text-lg font-semibold text-gray-900 dark:text-white">
                  {t(item.qFr, item.qEn)}
                </span>
                <motion.div
                  animate={{ rotate: openIndex === i ? 45 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex-shrink-0 w-6 h-6 flex items-center justify-center text-emerald-500"
                >
                  <span className="text-2xl leading-none">+</span>
                </motion.div>
              </button>
              <AnimatePresence>
                {openIndex === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="p-5 bg-white dark:bg-gray-800/30 border border-t-0 border-gray-200 dark:border-gray-700/50">
                      <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                        {t(item.aFr, item.aEn)}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════════
   PARCOURS SECTION — Kimi-style with progressive scroll line
   ═══════════════════════════════════════════════════════════════ */
const STEPS = [
  { num: "1", titleFr: "Évaluation initiale", titleEn: "Initial Assessment", descFr: "Commencez par un diagnostic complet de votre niveau. Notre IA analyse vos forces et faiblesses pour créer un plan personnalisé.", descEn: "Start with a comprehensive assessment. Our AI analyzes your strengths and weaknesses to create a personalized plan." },
  { num: "2", titleFr: "Parcours personnalisé", titleEn: "Personalized Path", descFr: "Suivez un programme adapté à vos besoins. Chaque leçon est sélectionnée pour maximiser vos progrès.", descEn: "Follow a tailored program. Each lesson maximizes your progress toward your goal." },
  { num: "3", titleFr: "Pratique interactive", titleEn: "Interactive Practice", descFr: "Entraînez-vous avec des simulations réalistes, des exercices oraux et écrits, et des corrections intelligentes.", descEn: "Practice with realistic simulations, oral and written exercises, and smart corrections." },
  { num: "4", titleFr: "Suivi & certification", titleEn: "Coaching & Certification", descFr: "Bénéficiez de retours IA et humains continus jusqu'à votre certification TCF/TEF officielle.", descEn: "Benefit from continuous AI and human feedback until your official TCF/TEF certification." },
]

function ParcoursSection({ t }: { t: (fr: string, en: string) => string }) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "end start"] })
  const lineHeight = useTransform(scrollYProgress, [0.15, 0.8], ["0%", "100%"])
  const [activeStep, setActiveStep] = useState(0)

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActiveStep(Math.min(3, Math.floor(v * 5)))
  })

  return (
    <div ref={sectionRef} className="relative container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
      <ScrollReveal className="text-center mb-16 md:mb-20">
        <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
          {t("La méthodologie", "The Methodology")}
        </span>
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white leading-[1.05] tracking-[-0.02em]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
          {t("Votre parcours en 4 étapes", "Your journey in 4 steps")}
        </h2>
      </ScrollReveal>

      <div className="grid lg:grid-cols-2 gap-16 items-start">
        {/* LEFT: Image with Zuyd animated shapes — restored */}
        <ScrollReveal direction="left" className="sticky top-32 hidden lg:block">
          <div className="relative">
            <motion.div className="absolute -top-6 -left-6 w-[85%] h-[90%] bg-black dark:bg-white/10 z-0" initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.2 }} />
            <motion.div className="absolute -bottom-5 -right-5 w-28 h-28 bg-emerald-500 z-0" initial={{ opacity: 0, scale: 0.5 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.5 }} />
            <motion.div className="absolute -bottom-4 left-[15%] w-24 h-12 bg-black dark:bg-white/80 z-20" style={{ borderRadius: "0 0 9999px 9999px" }} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.6 }} />
            <div className="relative z-10">
              <Image src="https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=700&q=80" alt={t("Étudiant apprenant", "Student learning")} width={700} height={500} className="w-full h-auto object-cover" />
            </div>
          </div>
        </ScrollReveal>

        {/* RIGHT: Steps with progressive scroll line */}
        <div className="relative">
          <div className="absolute left-6 md:left-8 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-800">
            <motion.div className="w-full bg-emerald-500 origin-top" style={{ height: lineHeight }} />
          </div>
          <div className="space-y-8 md:space-y-12">
            {STEPS.map((step, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.6, delay: i * 0.1 }} className="relative pl-16 md:pl-20">
                <motion.div className={`absolute left-0 top-0 w-12 h-12 md:w-16 md:h-16 flex items-center justify-center font-bold text-lg md:text-xl z-10 transition-all duration-500 ${activeStep >= i ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" : "bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500"}`} whileHover={{ scale: 1.15, rotate: 5 }} transition={{ type: "spring", stiffness: 400, damping: 15 }}>{step.num}</motion.div>
                <motion.div className={`bg-white dark:bg-gray-800/60 border p-6 md:p-8 transition-all duration-500 ease-out ${activeStep >= i ? "border-emerald-200 dark:border-emerald-800 shadow-md" : "border-gray-200 dark:border-gray-700/50"}`} whileHover={{ y: -6, boxShadow: "0 20px 40px rgba(0,0,0,0.12)" }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-3">{t(step.titleFr, step.titleEn)}</h3>
                  <p className="text-gray-500 dark:text-gray-400 leading-relaxed">{t(step.descFr, step.descEn)}</p>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   COMPARISON SECTION — AURA vs Traditional vs Self-study
   ═══════════════════════════════════════════════════════════════ */
function ComparisonSection({ t }: { t: (fr: string, en: string) => string }) {
  const features = [
    { fr: "Corrections prononciation temps réel", en: "Real-time pronunciation corrections" },
    { fr: "Accès 24h/24, 7j/7", en: "24/7 access" },
    { fr: "Parcours adaptatif IA", en: "AI-adaptive learning path" },
    { fr: "Tuteurs certifiés", en: "Certified tutors" },
    { fr: "Simulations TCF/TEF officielles", en: "Official TCF/TEF simulations" },
    { fr: "Communauté d'entraide", en: "Peer community" },
    { fr: "Suivi de progression détaillé", en: "Detailed progress tracking" },
  ]
  const cols = [
    { label: "AURA", vals: [true, true, true, true, true, true, true], hl: true },
    { label: t("Cours traditionnels", "Traditional"), vals: [false, false, false, true, false, false, false], hl: false },
    { label: t("Auto-apprentissage", "Self-study"), vals: [false, true, false, false, false, false, false], hl: false },
  ]
  return (
    <section id="comparison" className="py-20 md:py-28 bg-gray-50 dark:bg-gray-900/50 overflow-hidden">
      <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
        <ScrollReveal className="text-center mb-16">
          <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">{t("Comparaison", "Comparison")}</span>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white leading-[1.05] tracking-[-0.02em]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>{t("Pourquoi AURA surpasse", "Why AURA outperforms")} <span className="text-emerald-600 dark:text-emerald-400">{t("les alternatives", "the alternatives")}</span></h2>
        </ScrollReveal>
        <ScrollReveal>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead><tr>
                <th className="text-left p-4 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t("Fonctionnalité", "Feature")}</th>
                {cols.map((c, i) => (<th key={i} className={`text-center p-4 text-sm font-bold uppercase tracking-wider ${c.hl ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20" : "text-gray-500 dark:text-gray-400"}`}>{c.label}</th>))}
              </tr></thead>
              <tbody>{features.map((f, fi) => (
                <motion.tr key={fi} initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: fi * 0.06 }} className="border-t border-gray-200 dark:border-gray-700/50">
                  <td className="p-4 text-sm md:text-base text-gray-700 dark:text-gray-300 font-medium">{t(f.fr, f.en)}</td>
                  {cols.map((c, ci) => (<td key={ci} className={`text-center p-4 ${c.hl ? "bg-emerald-50/50 dark:bg-emerald-950/10" : ""}`}>{c.vals[fi] ? <motion.span className="inline-block text-emerald-500 text-xl font-bold" initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: "spring", delay: fi * 0.05 + ci * 0.1 }}>✓</motion.span> : <span className="text-gray-300 dark:text-gray-600 text-xl">—</span>}</td>))}
                </motion.tr>
              ))}</tbody>
            </table>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}



/* ═══════════════════════════════════════════════════════════════
   SCROLL-LINKED PARALLAX SECTION — Like Zuyd
   Content fades+slides in from left/right as user scrolls
   ═══════════════════════════════════════════════════════════════ */
function ScrollReveal({ children, className = "", direction = "up", delay = 0 }: {
  children: React.ReactNode;
  className?: string;
  direction?: "up" | "left" | "right";
  delay?: number;
}) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.15 })

  const initial = direction === "left"
    ? { opacity: 0, x: -80 }
    : direction === "right"
      ? { opacity: 0, x: 80 }
      : { opacity: 0, y: 60 }

  const animate = isInView
    ? { opacity: 1, x: 0, y: 0 }
    : initial

  return (
    <motion.div
      ref={ref}
      initial={initial}
      animate={animate}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1], delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   ZUYD-STYLE SHAPES — Subtle black shapes behind images
   Like the semicircle/rectangle in Zuyd's alumni story photos
   ═══════════════════════════════════════════════════════════════ */
function ZuydShapes({ variant = 1 }: { variant?: 1 | 2 | 3 | 4 | 5 }) {
  const float1 = { y: [0, -8, 0], transition: { duration: 4, repeat: Infinity, ease: "easeInOut" as const } }
  const float2 = { y: [0, -6, 0], rotate: [0, 2, 0], transition: { duration: 5, repeat: Infinity, ease: "easeInOut" as const } }
  const float3 = { scale: [1, 1.05, 1], transition: { duration: 6, repeat: Infinity, ease: "easeInOut" as const } }

  const shapes: Record<number, React.ReactNode> = {
    1: (
      <>
        <motion.div
          className="absolute -bottom-6 left-[20%] w-32 h-16 bg-black dark:bg-white/90 z-20"
          style={{ borderRadius: "0 0 9999px 9999px" }}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.4 }}
          animate={float1}
        />
        <motion.div
          className="absolute top-4 -left-3 w-1.5 h-20 bg-emerald-500 z-20"
          initial={{ opacity: 0, scaleY: 0 }}
          whileInView={{ opacity: 1, scaleY: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.6 }}
          style={{ transformOrigin: "top" }}
          animate={float3}
        />
      </>
    ),
    2: (
      <>
        <motion.div
          className="absolute -top-4 -right-4 w-[50%] h-[50%] bg-black dark:bg-white/10 z-0"
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.3 }}
          animate={float2}
        />
        <motion.div
          className="absolute -bottom-3 right-8 w-6 h-6 bg-emerald-500 rounded-full z-20"
          initial={{ opacity: 0, scale: 0 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.7 }}
          animate={float1}
        />
      </>
    ),
    3: (
      <>
        <motion.div
          className="absolute -top-5 -left-5 w-24 h-24 bg-emerald-500 z-0"
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          animate={float2}
        />
        <motion.div
          className="absolute -bottom-3 right-[10%] w-[60%] h-2 bg-black dark:bg-white/80 z-20"
          initial={{ opacity: 0, scaleX: 0 }}
          whileInView={{ opacity: 1, scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.5 }}
          style={{ transformOrigin: "left" }}
          animate={float3}
        />
      </>
    ),
    4: (
      <>
        <motion.div
          className="absolute -top-6 -right-6 w-[80%] h-[85%] bg-black dark:bg-white/10 z-0"
          initial={{ opacity: 0, x: 30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.2 }}
          animate={float1}
        />
        <motion.div
          className="absolute -bottom-4 -left-4 w-14 h-14 bg-emerald-500 rounded-full z-20"
          initial={{ opacity: 0, scale: 0 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.6 }}
          animate={float2}
        />
      </>
    ),
    5: (
      <>
        <motion.div
          className="absolute -top-3 -left-3 w-[40%] h-[110%] bg-black dark:bg-white/10 z-0"
          initial={{ opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.3 }}
          animate={float2}
        />
        <motion.div
          className="absolute bottom-8 -right-4 w-10 h-10 bg-emerald-400 rounded-full z-20"
          initial={{ opacity: 0, scale: 0 }}
          whileInView={{ opacity: 0.7, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.6 }}
          animate={float1}
        />
      </>
    ),
  }

  return <>{shapes[variant] || shapes[1]}</>
}

/* ═══════════════════════════════════════════════════════════════
   EDITORIAL SECTION — For the 5 feature sections
   ═══════════════════════════════════════════════════════════════ */
function EditorialSection({ t, badge, title, description, secondaryText, imageSrc, imageAlt, reverse = false, bgClass = "", shapeVariant = 1 }: {
  t: (fr: string, en: string) => string
  badge: { fr: string; en: string }
  title: { fr: string; en: string }
  description: { fr: string; en: string }
  secondaryText?: { fr: string; en: string }
  imageSrc: string
  imageAlt: { fr: string; en: string }
  reverse?: boolean
  bgClass?: string
  shapeVariant?: 1 | 2 | 3 | 4 | 5
}) {
  return (
    <section className={`py-16 md:py-24 ${bgClass} overflow-hidden`}>
      <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
        <div className={`grid lg:grid-cols-2 gap-12 md:gap-16 items-center ${reverse ? "direction-rtl" : ""}`}>
          {/* Text side */}
          <ScrollReveal direction={reverse ? "right" : "left"} className={reverse ? "lg:order-2" : ""}>
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
              {t(badge.fr, badge.en)}
            </span>
            <h3
              className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-6 leading-[1.1] tracking-[-0.02em]"
              style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
            >
              {t(title.fr, title.en)}
            </h3>
            <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
              {t(description.fr, description.en)}
            </p>
            {secondaryText && (
              <p className="text-base text-gray-500 dark:text-gray-400 leading-relaxed">
                {t(secondaryText.fr, secondaryText.en)}
              </p>
            )}
          </ScrollReveal>

          {/* Image side with Zuyd shapes */}
          <ScrollReveal direction={reverse ? "left" : "right"} className={reverse ? "lg:order-1" : ""}>
            <motion.div
              className="relative group cursor-pointer"
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              <ZuydShapes variant={shapeVariant} />
              <div className="relative z-10 rounded-lg overflow-hidden shadow-md transition-all duration-500 ease-out group-hover:shadow-2xl">
                <Image
                  src={imageSrc}
                  alt={t(imageAlt.fr, imageAlt.en)}
                  width={700}
                  height={500}
                  className="w-full h-auto object-cover transform transition-transform duration-500 group-hover:scale-105"
                />
                {/* Overlay effect on hover */}
                <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/10 transition-colors duration-500 ease-out" />
              </div>
            </motion.div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}

/* ═══════════════════════════════════════════════════════════════
   ROTATING TEXT ANIMATION
   ═══════════════════════════════════════════════════════════════ */
function RotatingText({ t }: { t: (fr: string, en: string) => string }) {
  const [index, setIndex] = useState(0)

  const wordsFr = ["plateforme AURA.CM", "expertise pédagogique", "technologie d'IA"]
  const wordsEn = ["AURA.CM platform", "pedagogical expertise", "AI technology"]
  // t is just returning the appropriate string based on active language
  const words = [
    t(wordsFr[0], wordsEn[0]),
    t(wordsFr[1], wordsEn[1]),
    t(wordsFr[2], wordsEn[2])
  ]

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length)
    }, 3000)
    return () => clearInterval(timer)
  }, [words.length])

  return (
    <span className="inline-flex w-full sm:w-auto h-auto relative overflow-hidden align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={index}
          initial={{ y: 40, opacity: 0, rotateX: -90 }}
          animate={{ y: 0, opacity: 1, rotateX: 0 }}
          exit={{ y: -40, opacity: 0, rotateX: 90 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
          className="inline-block origin-center"
        >
          {words[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/* ═══════════════════════════════════════════════════════════════
   MAIN PAGE COMPONENT
   ═══════════════════════════════════════════════════════════════ */


export default function WelcomePage() {
  const { lang, setLang } = useLang()
  const { theme, setTheme } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    if (user) router.replace("/home")
  }, [user, router])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950 text-gray-900 dark:text-white">
      <ScrollProgressIndicator lang={lang} />

      {/* ─── HEADER ─── */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-out ${scrolled || mobileMenuOpen ? "bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm shadow-sm py-2" : "bg-transparent py-3 md:py-4"}`}>
        <div className={`container mx-auto max-w-screen-2xl px-4 sm:px-6 md:px-12 lg:px-16 flex items-center justify-between transition-all duration-500 ease-out ${scrolled ? "h-[76px] md:h-[130px]" : "h-[76px] md:h-[120px]"}`}>
          <div className="flex min-w-0 items-center h-full">
            {/* Logo — 30% larger, consistent across dark/light themes */}
            <AuraLogo
              className={`transition-all duration-500 ease-out w-auto object-contain ${scrolled ? "h-[76px] max-w-[220px] md:h-[156px] md:max-w-[442px]" : "h-[73px] max-w-[208px] md:h-[143px] md:max-w-[416px]"}`}
              width={600}
              height={180}
              priority={true}
              variant={scrolled || mobileMenuOpen ? "auto" : "white"}
            />
          </div>

          <nav className={`hidden md:flex items-center gap-8 lg:gap-12 text-sm lg:text-base font-medium transition-colors duration-500 ease-out ${scrolled ? "text-slate-900 dark:text-white" : "text-white"}`}>
            {/* Zuyd-style Hover: Animated Underline + Active state */}
            {[
              { href: "/apropos", label: t("À propos", "About") },
              { href: "/confidentiality", label: t("Confidentialité", "Privacy") },
              { href: "/conditions", label: t("Conditions", "Terms") }
            ].map((link) => {
              const isActive = pathname === link.href
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="relative py-2 group"
                >
                  {link.label}
                  <span className={`absolute bottom-0 left-0 h-[3px] bg-emerald-600 transition-all duration-500 ease-out ease-out ${isActive ? 'w-full' : 'w-0 group-hover:w-full'}`} />
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              aria-label="Language"
              className={`hidden md:inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold uppercase transition-all duration-500 ease-out rounded ${scrolled ? "border border-gray-200 dark:border-gray-700 text-slate-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800" : "border border-white/30 text-white hover:bg-white/10"}`}
              onClick={() => setLang?.(lang === "fr" ? "en" : "fr")}
            >
              {lang.toUpperCase()}
            </button>
            <button
              aria-label="Switch theme"
              className={`hidden md:inline-flex items-center gap-1 px-2 py-1.5 text-xs transition-all duration-500 ease-out rounded ${scrolled ? "border border-gray-200 dark:border-gray-700 text-slate-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800" : "border border-white/30 text-white hover:bg-white/10"}`}
              onClick={cycleTheme}
            >
              {mounted && (theme === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />)}
            </button>
            <Link href="/connexion">
              <Button className="font-bold px-4 py-3 sm:px-6 md:px-8 md:py-6 text-xs sm:text-sm uppercase tracking-wide transition-all duration-500 ease-out rounded-none bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl transform hover:-translate-y-0.5">
                {t("Connexion", "Login")}
              </Button>
            </Link>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className={`inline-flex h-10 w-10 items-center justify-center rounded border md:hidden ${scrolled || mobileMenuOpen ? "border-gray-200 text-slate-900 dark:border-gray-700 dark:text-white" : "border-white/30 text-white"}`}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="border-t border-gray-200 bg-white/95 px-4 py-4 shadow-lg backdrop-blur-sm dark:border-gray-800 dark:bg-gray-950/95 md:hidden">
            <nav className="grid gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              {[
                { href: "/apropos", label: t("À propos", "About") },
                { href: "/confidentiality", label: t("Confidentialité", "Privacy") },
                { href: "/conditions", label: t("Conditions", "Terms") },
                { href: "/inscription", label: t("Inscription", "Sign up") }
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-lg px-3 py-3 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex items-center gap-2">
              <button
                aria-label="Language"
                className="inline-flex h-10 flex-1 items-center justify-center rounded border border-gray-200 text-xs font-bold uppercase text-slate-900 dark:border-gray-700 dark:text-white"
                onClick={() => setLang?.(lang === "fr" ? "en" : "fr")}
              >
                {lang.toUpperCase()}
              </button>
              <button
                aria-label="Switch theme"
                className="inline-flex h-10 flex-1 items-center justify-center rounded border border-gray-200 text-slate-900 dark:border-gray-700 dark:text-white"
                onClick={cycleTheme}
              >
                {mounted && (theme === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />)}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ─── HERO — Zuyd: dark bg, massive text left, photo right ── */}
      <section id="hero" className="relative min-h-screen flex items-end overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=2070&auto=format&fit=crop"
            alt="Students collaborating"
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/40" />
        </div>

        <div className="relative z-10 container mx-auto max-w-screen-2xl px-6 sm:px-8 md:px-12 lg:px-16 pb-16 md:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <h1 className="text-2xl sm:text-3xl md:text-4xl xl:text-5xl font-medium text-white leading-[1.2] tracking-tight mb-8 drop-shadow-lg">
              <span className="block overflow-hidden pb-1">
                <motion.span
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.1 }}
                  className="block"
                >
                  {t("Réussissez Vos Examens TCF & TEF", "Succeed In Your TCF & TEF Exams")}
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  initial={{ y: 0 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.2 }}
                  className="block"
                >
                  {t("Avec L'Excellence De Notre", "With The Excellence Of Our")}
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-2">
                <motion.span
                  initial={{ y: 0 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.3 }}
                  className="block text-emerald-400 font-semibold"
                >
                  {t("Plateforme AURA.CA", "Platform AURA.CA")}
                </motion.span>
              </span>
            </h1>
            <div className="flex flex-wrap gap-3 mt-8">
              <Button
                size="lg"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out"
                onClick={() => router.push("/inscription")}
              >
                {t("Commencer gratuitement", "Start for free")}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button
                size="lg"
                className="bg-white hover:bg-white/90 text-gray-900 font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out"
                onClick={() => router.push("/apropos#mission")}
              >
                {t("En savoir plus", "Learn more")}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </div>
          </motion.div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </section>

      {/* ─── C'EST QUOI AURA ? ────────────────────────────────── */}
      <WhatIsAura t={t} />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CE QUI NOUS REND UNIQUE — Editorial Zuyd Style
          Each feature: real photo + text side, alternating,
          subtle green-tinted backgrounds, Zuyd shapes on images
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}

      {/* Section heading */}
      <section id="features" className="pt-20 md:pt-28 pb-8 bg-white dark:bg-gray-950">
        <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
          <ScrollReveal>
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
              {t("Fonctionnalités", "Features")}
            </span>
            <h2
              className="text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white leading-[1.05] tracking-[-0.02em] mb-4"
              style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
            >
              {t("Ce qui nous rend", "What makes us")} <span className="text-emerald-600 dark:text-emerald-400">{t("unique", "unique")}</span>
            </h2>
            <p className="text-lg md:text-xl text-gray-500 dark:text-gray-400 max-w-2xl leading-relaxed">
              {t(
                "Des outils pensés pour transformer votre apprentissage du français.",
                "Tools designed to transform your French learning journey."
              )}
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* Feature 1 — Voice Simulation: soft green tint bg, image LEFT */}
      <EditorialSection
        t={t}
        badge={{ fr: "Intelligence artificielle", en: "Artificial Intelligence" }}
        title={{
          fr: "\"La simulation vocale a transformé ma prononciation.\"",
          en: "\"The voice simulation transformed my pronunciation.\""
        }}
        description={{
          fr: "Pratiquez votre prononciation avec notre IA vocale avancée. Recevez des corrections en temps réel et améliorez votre accent français avec des exercices interactifs personnalisés à votre niveau CEFR.",
          en: "Practice your pronunciation with our advanced voice AI. Receive real-time corrections and improve your French accent with interactive exercises tailored to your CEFR level."
        }}
        secondaryText={{
          fr: "Notre technologie de reconnaissance vocale analyse chaque mot et vous guide vers une prononciation parfaite, que vous soyez niveau A1 ou C2.",
          en: "Our speech recognition technology analyzes every word and guides you toward perfect pronunciation, whether you're level A1 or C2."
        }}
        imageSrc="/images/simution.png"
        imageAlt={{ fr: "Simulation vocale", en: "Voice Simulation" }}
        bgClass="bg-emerald-50/40 dark:bg-emerald-950/10"
        shapeVariant={1}
      />

      {/* Feature 2 — One-on-One: white bg, image RIGHT */}
      <EditorialSection
        t={t}
        badge={{ fr: "Accompagnement personnalisé", en: "Personalized Coaching" }}
        title={{
          fr: "Sessions individuelles avec des tuteurs certifiés",
          en: "One-on-one sessions with certified tutors"
        }}
        description={{
          fr: "En plus des sessions de groupe, bénéficiez d'un accompagnement personnalisé avec des tuteurs certifiés. Progressez à votre rythme grâce à des sessions adaptées à vos besoins spécifiques.",
          en: "Beyond group sessions, benefit from personalized coaching with certified tutors. Progress at your own pace with sessions tailored to your specific needs."
        }}
        secondaryText={{
          fr: "Nos sessions individuelles vous permettent d'atteindre vos objectifs d'apprentissage plus rapidement avec un suivi dédié et des retours personnalisés.",
          en: "Our one-on-one sessions help you reach your learning goals faster with dedicated support and personalized feedback."
        }}
        imageSrc="/images/oneonone.png"
        imageAlt={{ fr: "Sessions individuelles", en: "One-on-One Sessions" }}
        reverse={true}
        bgClass="bg-white dark:bg-gray-950"
        shapeVariant={2}
      />

      {/* Feature 3 — Marketplace: gray-50 bg, image LEFT */}
      <EditorialSection
        t={t}
        badge={{ fr: "Triage intelligent", en: "Smart Matching" }}
        title={{
          fr: "Trouvez le tuteur parfait sur notre marché intelligent",
          en: "Find the perfect tutor on our smart marketplace"
        }}
        description={{
          fr: "Notre système de triage IA vous met en relation avec le tuteur idéal selon votre niveau, vos objectifs et vos préférences d'apprentissage. Consultez les profils, spécialités et tarifs.",
          en: "Our AI triage system matches you with the ideal tutor based on your level, goals, and learning preferences. View profiles, specialties, and rates."
        }}
        imageSrc="/images/marcher.png"
        imageAlt={{ fr: "Marché des tuteurs", en: "Tutor Marketplace" }}
        bgClass="bg-gray-50 dark:bg-gray-900/50"
        shapeVariant={3}
      />

      {/* Feature 4 — Community: emerald tint bg, image RIGHT */}
      <EditorialSection
        t={t}
        badge={{ fr: "Communauté active", en: "Active Community" }}
        title={{
          fr: "Partagez, échangez et progressez ensemble",
          en: "Share, exchange, and progress together"
        }}
        description={{
          fr: "Notre feed communautaire vous permet de partager vos réussites, poser des questions et interagir avec toute la communauté d'apprenants. La messagerie intégrée facilite la communication en temps réel.",
          en: "Our community feed lets you share achievements, ask questions, and interact with the entire learner community. Integrated messaging enables real-time communication."
        }}
        imageSrc="/images/feed.png"
        imageAlt={{ fr: "Communauté", en: "Community" }}
        reverse={true}
        bgClass="bg-emerald-50/40 dark:bg-emerald-950/10"
        shapeVariant={4}
      />

      {/* Feature 5 — Plans: white bg, image LEFT */}
      <EditorialSection
        t={t}
        badge={{ fr: "Tarification flexible", en: "Flexible Pricing" }}
        title={{
          fr: "Des plans adaptés à chaque ambition",
          en: "Plans tailored to every ambition"
        }}
        description={{
          fr: "Du plan gratuit aux plans premium avec accompagnement personnalisé, simulations illimitées, accès prioritaire aux tuteurs et fonctionnalités avancées pour maximiser vos chances de réussite.",
          en: "From free plans to premium with personalized coaching, unlimited simulations, priority tutor access, and advanced features to maximize your success."
        }}
        imageSrc="/images/plans.png"
        imageAlt={{ fr: "Nos plans", en: "Our Plans" }}
        bgClass="bg-white dark:bg-gray-950"
        shapeVariant={5}
      />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          POURQUOI AURA — Zuyd style: real images + explanations
          Editorial layout with image+text pairs, not icon grid
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="why" className="py-20 md:py-28 bg-gray-50 dark:bg-gray-900/50 overflow-hidden">
        <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16">
          {/* Section heading */}
          <ScrollReveal className="mb-16 md:mb-20">
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
              {t("Pourquoi nous", "Why Us")}
            </span>
            <h2
              className="text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white leading-[1.05] tracking-[-0.02em] max-w-3xl"
              style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
            >
              {t("Pourquoi choisir", "Why choose")} <span className="text-emerald-600 dark:text-emerald-400">AURA</span> {t("pour votre réussite ?", "for your success?")}
            </h2>
          </ScrollReveal>

          {/* Row 1: Image left + text right */}
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center mb-20 md:mb-28">
            <ScrollReveal direction="left">
              <div className="relative">
                <ZuydShapes variant={1} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80"
                    alt={t("Étudiants collaborant", "Students collaborating")}
                    width={800}
                    height={600}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
            <ScrollReveal direction="right" delay={0.15}>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm uppercase tracking-wider mb-3 block">01</span>
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-5 leading-[1.1]">
                {t("Tuteurs experts certifiés avec des années d'expérience", "Certified expert tutors with years of experience")}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-4">
                {t(
                  "Apprenez auprès de professionnels certifiés qui apportent des années d'expérience réelle en enseignement du français. Bénéficiez des dernières méthodes, techniques et insights nécessaires pour exceller dans votre préparation TCF/TEF.",
                  "Learn from certified professionals who bring years of real-world experience in French teaching. Benefit from the latest methods, techniques, and insights needed to excel in your TCF/TEF preparation."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm">
                {t(
                  "Chaque tuteur est sélectionné selon des critères stricts de compétence et de pédagogie pour garantir une expérience d'apprentissage exceptionnelle.",
                  "Each tutor is selected based on strict competency and pedagogical criteria to ensure an exceptional learning experience."
                )}
              </p>
            </ScrollReveal>
          </div>

          {/* Row 2: Text left + image right */}
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center mb-20 md:mb-28">
            <ScrollReveal direction="left" delay={0.15} className="md:order-1">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm uppercase tracking-wider mb-3 block">02</span>
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-5 leading-[1.1]">
                {t("Intelligence artificielle de pointe pour un apprentissage personnalisé", "Cutting-edge AI for personalized learning")}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-4">
                {t(
                  "Notre IA analyse vos forces et faiblesses pour créer un parcours d'apprentissage entièrement personnalisé. Corrections en temps réel, recommandations intelligentes et simulations calibrées sur les vrais examens.",
                  "Our AI analyzes your strengths and weaknesses to create a fully personalized learning path. Real-time corrections, smart recommendations, and simulations calibrated to real exams."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm">
                {t(
                  "Des algorithmes d'apprentissage adaptatif s'ajustent continuellement à votre progression pour optimiser chaque minute d'étude.",
                  "Adaptive learning algorithms continuously adjust to your progress to optimize every minute of study."
                )}
              </p>
            </ScrollReveal>
            <ScrollReveal direction="right" className="md:order-2">
              <div className="relative">
                <ZuydShapes variant={2} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=800&q=80"
                    alt={t("Intelligence artificielle", "Artificial Intelligence")}
                    width={800}
                    height={600}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Row 3: Image left + text right */}
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            <ScrollReveal direction="left">
              <div className="relative">
                <ZuydShapes variant={3} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80"
                    alt={t("Apprentissage flexible", "Flexible Learning")}
                    width={800}
                    height={600}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
            <ScrollReveal direction="right" delay={0.15}>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm uppercase tracking-wider mb-3 block">03</span>
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-5 leading-[1.1]">
                {t("Flexibilité totale — apprenez quand et où vous voulez", "Total flexibility — learn when and where you want")}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-4">
                {t(
                  "Chez AURA, nous comprenons l'importance d'équilibrer l'apprentissage avec un mode de vie chargé. Cours disponibles à la demande, accessible 24h/24 depuis n'importe quel appareil — ordinateur, tablette ou mobile.",
                  "At AURA, we understand the importance of balancing learning with a busy lifestyle. Courses available on demand, accessible 24/7 from any device — computer, tablet, or mobile."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm">
                {t(
                  "Plus de 100 cours couvrant toutes les compétences essentielles pour la préparation TCF/TEF. Apprentissage pratique et immédiatement applicable.",
                  "Over 100 courses covering all essential skills for TCF/TEF preparation. Practical, immediately applicable learning."
                )}
              </p>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          VOTRE PARCOURS — Kimi-style zigzag with connecting lines
          Image with Zuyd shapes + 4 numbered step cards
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="parcours" className="py-20 md:py-28 bg-white dark:bg-gray-950 overflow-hidden">
        <ParcoursSection t={t} />
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          COMPARISON — AURA vs alternatives
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <ComparisonSection t={t} />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          PLATFORM STATS — Social proof with animated counters
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          Stats — Zuyd Style (Human-made, minimalist)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="stats" className="py-24 bg-white dark:bg-gray-950">
        <div className="container mx-auto px-6 md:px-12 lg:px-16">
          <div className="flex flex-col md:flex-row items-center justify-between mb-16 md:mb-24">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white" style={{ fontFamily: "'Inter', sans-serif" }}>
              {t("AURA en chiffres", "AURA in figures")}
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-12 gap-y-16">
            <div className="text-center md:text-left">
              <p className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-2 tracking-tighter leading-none">
                5.000
              </p>
              <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
                {t("Apprenants", "Students")}
              </p>
            </div>
            <div className="text-center md:text-left">
              <div className="flex items-baseline justify-center md:justify-start gap-2">
                <span className="text-xl font-bold text-gray-400 dark:text-gray-600">{">"}</span>
                <p className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-2 tracking-tighter leading-none">
                  200
                </p>
              </div>
              <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
                {t("Tuteurs certifiés", "Certified Tutors")}
              </p>
            </div>
            <div className="text-center md:text-left">
              <p className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-2 tracking-tighter leading-none">
                50.000
              </p>
              <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
                {t("Cours complétés", "Courses Completed")}
              </p>
            </div>
            <div className="text-center md:text-left">
              <p className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-2 tracking-tighter leading-none">
                10.000
              </p>
              <p className="text-xs uppercase tracking-widest font-semibold text-gray-500">
                {t("Heures de pratique", "Practice Hours")}
              </p>
            </div>
          </div>

          <div className="mt-20 text-center md:text-left">
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-none px-10 py-6 font-medium text-lg transition-all duration-500 ease-out shadow-lg hover:shadow-xl"
              onClick={() => router.push("/apropos#chiffres")}
            >
              {t("En savoir plus sur nos chiffres", "Dive further into our figures")} <ChevronRight className="ml-3 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FLOATING TESTIMONIALS — Login style animation
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <FloatingTestimonials />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FAQ — Common questions accordion
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <FAQSection t={t} />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CTA SECTION — Dark Zuyd style
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <motion.section
        id="cta"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }}
        className="py-28 md:py-36 relative overflow-hidden bg-gray-950 text-white"
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
        {/* Subtle decorative shapes */}
        <motion.div
          className="absolute top-16 left-16 w-20 h-20 bg-emerald-500/10"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.3 }}
        />
        <motion.div
          className="absolute bottom-16 right-16 w-32 h-32 bg-white/5"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.5 }}
        />

        <div className="container mx-auto px-6 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <ScrollReveal>
              <h2
                className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 text-white leading-[1.05] tracking-[-0.02em]"
                style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
              >
                {t("Prêt à transformer", "Ready to transform")} <span className="text-emerald-400">{t("votre avenir ?", "your future?")}</span>
              </h2>
            </ScrollReveal>
            <ScrollReveal delay={0.2}>
              <div className="flex flex-wrap justify-center gap-4">
                <Button
                  size="lg"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-8 py-6 text-lg gap-2 group transition-all duration-500 ease-out"
                  onClick={() => router.push("/inscription")}
                >
                  {t("Commencer maintenant", "Start now")}
                  <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
                <Button
                  size="lg"
                  className="bg-transparent border-2 border-white/30 hover:border-white/60 text-white font-semibold px-8 py-6 text-lg gap-2 group transition-all duration-500 ease-out"
                  onClick={() => router.push("/aura-features")}
                >
                  {t("Découvrir AURA", "Discover AURA")}
                  <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </motion.section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FOOTER — Zuyd-style professional
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <footer className="bg-black text-white">
        <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16 py-16 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 md:gap-8">
            {/* Brand */}
            <div className="lg:col-span-1">
              <div className="mb-6">
                <AuraLogo className="h-[128px] w-auto" width={400} height={120} variant="white" />
              </div>
              <p className="text-white/50 text-sm leading-relaxed mb-6">
                {t(
                  "La plateforme de référence pour la préparation TCF/TEF. IA, tuteurs certifiés et communauté active pour votre réussite.",
                  "The leading platform for TCF/TEF preparation. AI, certified tutors, and an active community for your success."
                )}
              </p>
              <div className="flex gap-3">
                {[
                  { icon: "𝕏", label: "X/Twitter" },
                  { icon: "in", label: "LinkedIn" },
                  { icon: "f", label: "Facebook" },
                  { icon: "▶", label: "YouTube" },
                ].map((s, i) => (
                  <a key={i} href="#" aria-label={s.label}
                    className="w-10 h-10 bg-white/10 hover:bg-emerald-500 hover:text-black flex items-center justify-center text-white font-bold text-sm transition-all duration-200"
                  >{s.icon}</a>
                ))}
              </div>
            </div>

            {/* Platform */}
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Plateforme", "Platform")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/cours" className="hover:text-emerald-400 transition-colors">{t("Cours", "Courses")}</Link></li>
                <li><Link href="/tests" className="hover:text-emerald-400 transition-colors">{t("Tests & Examens", "Tests & Exams")}</Link></li>
                <li><Link href="/simulation-vocale" className="hover:text-emerald-400 transition-colors">{t("Simulation vocale", "Voice Simulation")}</Link></li>
                <li><Link href="/live" className="hover:text-emerald-400 transition-colors">{t("Sessions live", "Live Sessions")}</Link></li>
                <li><Link href="/marketplace" className="hover:text-emerald-400 transition-colors">{t("Marché des tuteurs", "Tutor Marketplace")}</Link></li>
                <li><Link href="/abonnement" className="hover:text-emerald-400 transition-colors">{t("Abonnements", "Subscriptions")}</Link></li>
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Entreprise", "Company")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/apropos" className="hover:text-emerald-400 transition-colors">{t("À propos", "About Us")}</Link></li>
                <li><Link href="/test-niveau" className="hover:text-emerald-400 transition-colors">{t("Test de niveau", "Level Test")}</Link></li>
                <li><a href="mailto:contact@aura-tcf.com" className="hover:text-emerald-400 transition-colors">Contact</a></li>
                <li><Link href="/quoi-de-neuf" className="hover:text-emerald-400 transition-colors">{t("Quoi de neuf", "What's New")}</Link></li>
              </ul>
            </div>

            {/* Legal + Controls */}
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Légal", "Legal")}</h4>
              <ul className="space-y-3 text-white/50 text-sm mb-8">
                <li><Link href="/conditions" className="hover:text-emerald-400 transition-colors">{t("Conditions d'utilisation", "Terms of Use")}</Link></li>
                <li><Link href="/confidentiality" className="hover:text-emerald-400 transition-colors">{t("Politique de confidentialité", "Privacy Policy")}</Link></li>
                <li><a href="#" className="hover:text-emerald-400 transition-colors">{t("Politique de cookies", "Cookie Policy")}</a></li>
              </ul>
              <div className="flex gap-2">
                <button
                  onClick={() => setLang?.("fr")}
                  className={`px-3 py-2 text-xs font-semibold transition-all ${lang === "fr" ? "bg-emerald-500 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}
                >FR</button>
                <button
                  onClick={() => setLang?.("en")}
                  className={`px-3 py-2 text-xs font-semibold transition-all ${lang === "en" ? "bg-emerald-500 text-black" : "bg-white/10 text-white hover:bg-white/20"}`}
                >EN</button>
                {mounted && (
                  <button
                    onClick={cycleTheme}
                    className="px-3 py-2 text-xs bg-white/10 text-white hover:bg-white/20 transition-all flex items-center gap-1"
                  >
                    {theme === "light" ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                    {theme === "light" ? "Light" : "Dark"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="container mx-auto max-w-screen-xl px-6 md:px-12 lg:px-16 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-white/30 text-xs">
              © {new Date().getFullYear()} AURA — {t("Plateforme de préparation TCF/TEF", "TCF/TEF Preparation Platform")}
            </p>
            <div className="flex items-center gap-6 text-white/30 text-xs">
              <Link href="/conditions" className="hover:text-white/60 transition-colors">{t("CGU", "Terms")}</Link>
              <Link href="/confidentiality" className="hover:text-white/60 transition-colors">{t("Confidentialité", "Privacy")}</Link>
              <span>{t("Fait avec", "Made with")} ♥ {t("au Cameroun", "in Cameroon")}</span>
            </div>
          </div>
        </div>
      </footer>
    </main >
  )
}
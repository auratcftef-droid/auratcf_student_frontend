"use client"

import Image from "next/image"
import Link from "next/link"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import AuraLogo from "@/components/aura-logo"
import { FadeIn, SlideIn, StaggerContainer, StaggerItem, CardHover } from "@/components/zuyd-animation"
import { motion, useInView, useScroll, useTransform, useMotionValueEvent } from "framer-motion"
import { useRef, useState, useEffect } from "react"
import { ChevronRight, Star, Youtube, Globe, GraduationCap, Play, ArrowRight, CheckCircle2, Moon, Sun, TrendingUp, Users, Clock, Award, Mail, MapPin, Phone, Menu, X } from "lucide-react"
import { Gallery4 } from "@/components/ui/gallery4"
import { Button } from "@/components/ui/button"
import ElegantCarousel from "@/components/ui/elegant-carousel"
import { useRouter } from "next/navigation"
import { usePathname } from "next/navigation"

/* ═══════════════════════════════════════════════════════════════
   SCROLL REVEAL — Reused from welcome page pattern
   ═══════════════════════════════════════════════════════════════ */
function ScrollReveal({ children, className = "", direction = "up", delay = 0 }: {
  children: React.ReactNode
  className?: string
  direction?: "up" | "left" | "right"
  delay?: number
}) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.15 })
  const initial = direction === "left"
    ? { opacity: 0, x: -80 }
    : direction === "right"
      ? { opacity: 0, x: 80 }
      : { opacity: 0, y: 60 }
  const animate = isInView ? { opacity: 1, x: 0, y: 0 } : initial

  return (
    <motion.div ref={ref} initial={initial} animate={animate}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1], delay }}
      className={className}>
      {children}
    </motion.div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   ZUYD GEOMETRIC SHAPES — Decorative overlays on images
   ═══════════════════════════════════════════════════════════════ */
function ZuydShapes({ variant = 1 }: { variant?: 1 | 2 | 3 }) {
  if (variant === 1) return (
    <>
      <motion.div className="absolute -bottom-6 left-[20%] w-32 h-16 bg-black dark:bg-white/90 z-20"
        style={{ borderRadius: "0 0 9999px 9999px" }}
        initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.4 }} />
      <motion.div className="absolute top-4 -left-3 w-1.5 h-20 bg-emerald-500 z-20"
        initial={{ opacity: 0, scaleY: 0 }} whileInView={{ opacity: 1, scaleY: 1 }}
        viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.6 }}
        style={{ transformOrigin: "top" }} />
    </>
  )
  if (variant === 2) return (
    <>
      <motion.div className="absolute -top-6 -right-6 w-[80%] h-[85%] bg-black dark:bg-white/10 z-0"
        initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.2 }} />
      <motion.div className="absolute -bottom-4 -left-4 w-14 h-14 bg-emerald-500 rounded-full z-20"
        initial={{ opacity: 0, scale: 0 }} whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }} transition={{ duration: 0.4, delay: 0.6 }} />
    </>
  )
  return (
    <>
      <motion.div className="absolute -top-5 -left-5 w-24 h-24 bg-emerald-500 z-0"
        initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.3 }} />
      <motion.div className="absolute -bottom-3 right-[10%] w-[60%] h-2 bg-black dark:bg-white/80 z-20"
        initial={{ opacity: 0, scaleX: 0 }} whileInView={{ opacity: 1, scaleX: 1 }}
        viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.5 }}
        style={{ transformOrigin: "left" }} />
    </>
  )
}

/* ═══════════════════════════════════════════════════════════════
   AURA OFFER CAROUSEL — Real TCF/TEF pain points from Reddit & Quora
   ═══════════════════════════════════════════════════════════════ */
function AuraOfferCarousel({ t }: { t: (fr: string, en: string) => string }) {
  const slides = [
    {
      title: t("Prononciation sans retour", "Pronunciation without feedback"),
      subtitle: t("Simulation vocale IA", "AI Voice Simulation"),
      description: t(
        "Sur les plateformes classiques, vous répétez sans jamais savoir si vous progressez. AURA analyse chaque phonème en temps réel, corrige votre accent et vous entraîne sur les mots que les examinateurs TCF/TEF écoutent vraiment.",
        "On traditional platforms, you repeat without knowing if you're improving. AURA analyzes every phoneme in real time, corrects your accent, and trains you on the words TCF/TEF examiners actually listen for."
      ),
      accent: "#10b981",
      imageUrl: "https://images.unsplash.com/photo-1590650153855-d9e808231d41?w=900&h=1200&fit=crop&q=80",
    },
    {
      title: t("Scores opaques et injustes", "Opaque and unfair scoring"),
      subtitle: t("Scoring transparent et prédictif", "Transparent & predictive scoring"),
      description: t(
        "Des candidats reçoivent des notes bien inférieures à leur niveau réel, sans explication. Chez AURA, chaque score est détaillé par compétence avec des recommandations précises — vous savez exactement où concentrer vos efforts.",
        "Candidates receive scores far below their actual level, with no explanation. At AURA, every score is detailed by skill with precise recommendations — you know exactly where to focus your efforts."
      ),
      accent: "#8B5CF6",
      imageUrl: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=900&h=1200&fit=crop&q=80",
    },
    {
      title: t("Stress d'examen paralysant", "Paralyzing exam anxiety"),
      subtitle: t("Simulations réalistes d'examen", "Realistic exam simulations"),
      description: t(
        "L'angoisse de 'blanquer' le jour J est la plainte #1 des candidats. Nos simulations reproduisent les conditions exactes du TCF et TEF — timing, format, pression — pour que l'examen réel soit une formalité.",
        "The fear of 'blanking out' on exam day is the #1 complaint from candidates. Our simulations replicate exact TCF and TEF conditions — timing, format, pressure — so the real exam feels like a formality."
      ),
      accent: "#F59E0B",
      imageUrl: "https://images.unsplash.com/photo-1606326608606-aa0b62935f2b?w=900&h=1200&fit=crop&q=80",
    },
    {
      title: t("Tuteurs inefficaces et coûteux", "Ineffective and expensive tutors"),
      subtitle: t("Tuteurs certifiés + IA hybride", "Certified tutors + hybrid AI"),
      description: t(
        "Beaucoup de candidats paient cher pour des tuteurs qui ne connaissent pas les spécificités TCF/TEF. AURA combine des tuteurs certifiés spécialisés avec une IA qui s'adapte à votre rythme — résultats mesurables dès la première semaine.",
        "Many candidates pay dearly for tutors who don't know TCF/TEF specifics. AURA combines certified specialist tutors with AI that adapts to your pace — measurable results from the first week."
      ),
      accent: "#EC4899",
      imageUrl: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=900&h=1200&fit=crop&q=80",
    },
  ]

  return <ElegantCarousel slides={slides} autoPlayDuration={7000} />
}

/* ═══════════════════════════════════════════════════════════════
   TECHNOLOGY PARCOURS — Votre parcours style with sticky image
   ═══════════════════════════════════════════════════════════════ */
const TECH_STEPS = [
  {
    num: "01",
    titleFr: "Architecture IA de pointe",
    titleEn: "Cutting-edge AI architecture",
    descFr: "Modèles de langage fine-tunés spécifiquement pour le français, système RAG avec base de connaissances vectorisée, et pipeline de traitement audio en temps réel pour une analyse vocale instantanée.",
    descEn: "Language models fine-tuned specifically for French, RAG system with vectorized knowledge base, and real-time audio processing pipeline for instant voice analysis.",
  },
  {
    num: "02",
    titleFr: "Sécurité & conformité totale",
    titleEn: "Total security & compliance",
    descFr: "Chiffrement AES-256 en transit et au repos, conformité RGPD et CCPA complète, audits de sécurité réguliers et contrôles d'accès RBAC pour protéger vos données.",
    descEn: "AES-256 encryption in transit and at rest, complete GDPR and CCPA compliance, regular security audits and RBAC access controls to protect your data.",
  },
  {
    num: "03",
    titleFr: "Performance et scalabilité",
    titleEn: "Performance & scalability",
    descFr: "Temps de réponse < 200ms pour le feedback IA, support de 10 000+ utilisateurs simultanés, architecture microservices scalable et CDN global.",
    descEn: "AI feedback response time < 200ms, support for 10,000+ concurrent users, scalable microservices architecture and global CDN.",
  },
  {
    num: "04",
    titleFr: "Scoring adaptatif multi-dimensionnel",
    titleEn: "Multi-dimensional adaptive scoring",
    descFr: "Cartographie CEFR avec bandes d'incertitude calibrées. Le système ajuste dynamiquement la difficulté selon vos performances, ciblant précisément vos points faibles.",
    descEn: "CEFR mapping with calibrated uncertainty bands. The system dynamically adjusts difficulty based on your performance, precisely targeting your weak points.",
  },
]

function TechnologyParcours({ t }: { t: (fr: string, en: string) => string }) {
  const sectionRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "end start"] })
  const lineHeight = useTransform(scrollYProgress, [0, 1], ["0%", "100%"])
  const [activeStep, setActiveStep] = useState(-1)

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActiveStep(Math.floor(v * TECH_STEPS.length) - 1)
  })

  return (
    <section ref={sectionRef} className="py-20 md:py-28 bg-gray-50 dark:bg-gray-900/50 overflow-hidden">
      <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
        <ScrollReveal className="mb-16 md:mb-20">
          <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
            {t("Technologie", "Technology")}
          </span>
          <h2 className="text-[clamp(1.75rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.01em] text-gray-900 dark:text-white max-w-3xl">
            {t("Construit avec les technologies les plus avancées", "Built with the most advanced technologies")}
          </h2>
        </ScrollReveal>

        <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-start">
          {/* LEFT: Sticky tech image */}
          <div className="hidden md:block sticky top-32">
            <ScrollReveal direction="left">
              <div className="relative">
                <ZuydShapes variant={2} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80"
                    alt={t("Infrastructure technologique", "Technology infrastructure")}
                    width={800}
                    height={600}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* RIGHT: Steps with progressive scroll line */}
          <div className="relative">
            {/* Vertical progress line */}
            <div className="absolute left-6 md:left-8 top-0 bottom-0 w-0.5 bg-gray-200 dark:bg-gray-800">
              <motion.div className="w-full bg-emerald-500 origin-top" style={{ height: lineHeight }} />
            </div>

            <div className="space-y-8 md:space-y-12">
              {TECH_STEPS.map((step, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.6, delay: i * 0.1 }}
                  className="relative pl-16 md:pl-20"
                >
                  {/* Number badge */}
                  <motion.div
                    className={`absolute left-0 top-0 w-12 h-12 md:w-16 md:h-16 flex items-center justify-center font-bold text-lg md:text-xl z-10 transition-all duration-500 ${activeStep >= i
                      ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500"
                      }`}
                    whileHover={{ scale: 1.15, rotate: 5 }}
                    transition={{ type: "spring", stiffness: 400, damping: 15 }}
                  >
                    {step.num}
                  </motion.div>

                  {/* Step card */}
                  <motion.div
                    className={`bg-white dark:bg-gray-800/60 border p-6 md:p-8 transition-all duration-500 ease-out ${activeStep >= i
                      ? "border-emerald-200 dark:border-emerald-800 shadow-md"
                      : "border-gray-200 dark:border-gray-700/50"
                      }`}
                    whileHover={{ y: -6, boxShadow: "0 20px 40px rgba(0,0,0,0.12)" }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  >
                    <h3 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-3">
                      {t(step.titleFr, step.titleEn)}
                    </h3>
                    <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                      {t(step.descFr, step.descEn)}
                    </p>
                  </motion.div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}


export default function AboutPage() {
  const { lang, setLang } = useLang()
  const { theme, setTheme } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950 text-gray-900 dark:text-white" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ─── HEADER ─── */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-out ${scrolled || mobileMenuOpen ? "bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm shadow-sm py-2" : "bg-transparent py-3 md:py-4"}`}>
        <div className={`container mx-auto max-w-screen-2xl px-4 sm:px-6 md:px-12 lg:px-16 flex items-center justify-between transition-all duration-500 ease-out ${scrolled ? "h-[76px] md:h-[130px]" : "h-[76px] md:h-[120px]"}`}>
          <div className="flex min-w-0 items-center h-full">
            <AuraLogo
              className={`transition-all duration-500 ease-out w-auto object-contain ${scrolled ? "h-[90px] max-w-[220px] md:h-[156px] md:max-w-[442px]" : "h-[73px] max-w-[208px] md:h-[143px] md:max-w-[416px]"}`}
              width={600}
              height={180}
              priority={true}
              variant={scrolled || mobileMenuOpen ? "auto" : "white"}
            />
          </div>
          <nav className={`hidden md:flex items-center gap-8 lg:gap-12 text-sm lg:text-base font-medium transition-colors duration-500 ease-out ${scrolled ? "text-slate-900 dark:text-white" : "text-white"}`}>
            {[
              { href: "/apropos", label: t("À propos", "About") },
              { href: "/confidentiality", label: t("Confidentialité", "Privacy") },
              { href: "/conditions", label: t("Conditions", "Terms") }
            ].map((link) => {
              const isActive = pathname === link.href
              return (
                <Link key={link.href} href={link.href} className="relative py-2 group">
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

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HERO — Zuyd dark image hero with left-aligned text
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative min-h-[85vh] flex items-end overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=2070&auto=format&fit=crop"
            alt={t("Dr. Merlin Mfondo enseignant le français", "Dr. Merlin Mfondo teaching French")}
            fill className="object-cover" priority sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/50" />
        </div>

        {/* Zuyd geometric shapes on hero */}
        <motion.div className="absolute top-32 right-16 w-20 h-20 bg-emerald-500/30 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.5 }} />
        <motion.div className="absolute bottom-32 right-32 w-12 h-12 bg-white/10 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.7 }} />

        <div className="relative z-10 container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 pb-16 md:pb-24">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}>
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-6">
              {t("À propos d'AURA", "About AURA")}
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[3.5rem] font-bold text-white leading-[1.1] tracking-[-0.02em] mb-6 max-w-4xl">
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.1 }} className="block">
                  {t("Apprendre le Français", "Learn French")}
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.2 }} className="block">
                  {t("et Réussir son", "and Succeed in your")}
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.3 }} className="block text-emerald-400">
                  TCF / TEF / FLS / FLE
                </motion.span>
              </span>
            </h1>
            <p className="text-lg md:text-xl text-white/70 max-w-2xl leading-relaxed mb-8">
              {t(
                "Créée par le Dr. Merlin Mfondo, Enseignant des Universités et Expert reconnu en Enseignement du Français, Langue Étrangère.",
                "Created by Dr. Merlin Mfondo, University Professor and Recognized Expert in Teaching French as a Foreign Language."
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out rounded-none"
                onClick={() => router.push("/inscription")}>
                {t("Commencer gratuitement", "Start for free")}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button size="lg"
                className="bg-white hover:bg-white/90 text-gray-900 font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out rounded-none"
                onClick={() => router.push("/test-niveau")}>
                {t("Tester mon niveau", "Test my level")}
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </div>
          </motion.div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FOUNDER BIOGRAPHY — Zuyd editorial two-column
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-20 md:py-28 bg-white dark:bg-gray-950 overflow-hidden">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 md:gap-20 items-center">
            {/* Photo with Zuyd shapes */}
            <ScrollReveal direction="left">
              <div className="relative">
                <ZuydShapes variant={2} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1560250097-0b93528c311a?q=80&w=800&auto=format&fit=crop"
                    alt="Dr. Merlin Mfondo"
                    width={700} height={850}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>

            {/* Bio text */}
            <ScrollReveal direction="right" delay={0.15}>
              <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-6">
                {t("Le fondateur", "The Founder")}
              </span>
              <h2 className="text-3xl md:text-4xl lg:text-[2.75rem] font-bold text-gray-900 dark:text-white leading-[1.1] tracking-[-0.02em] mb-6">
                Dr. Merlin Mfondo
              </h2>
              <p className="text-emerald-600 dark:text-emerald-400 font-semibold text-lg mb-6">
                {t(
                  "Enseignant des Universités · Expert reconnu en Enseignement du Français, Langue Étrangère",
                  "University Professor · Recognized Expert in Teaching French as a Foreign Language"
                )}
              </p>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-6">
                {t(
                  "Fort d'une expérience de plus de 15 ans dans l'enseignement du français langue étrangère et la formation universitaire, le Dr. Merlin Mfondo a conçu AURA avec une vision claire : rendre l'apprentissage du français accessible, efficace et adapté aux besoins réels des apprenants qui préparent le TCF, le TEF, le FLS et le FLE.",
                  "With over 15 years of experience in teaching French as a foreign language and university education, Dr. Merlin Mfondo designed AURA with a clear vision: making French learning accessible, effective, and tailored to the real needs of learners preparing for TCF, TEF, FLS, and FLE exams."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm md:text-base mb-8">
                {t(
                  "Sa méthodologie combine la rigueur pédagogique universitaire avec les technologies d'intelligence artificielle les plus avancées. Chaque fonctionnalité d'AURA reflète son engagement pour l'excellence éducative et l'innovation au service de la réussite de chaque apprenant.",
                  "His methodology combines the rigor of university pedagogy with the most advanced artificial intelligence technologies. Every feature of AURA reflects his commitment to educational excellence and innovation in service of every learner's success."
                )}
              </p>

              {/* Motto */}
              <div className="border-l-4 border-emerald-500 pl-6 py-2 mb-8">
                <p className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white italic leading-snug">
                  {t(
                    "« Apprendre Autrement, Réussir Ensemble »",
                    "\"Learn Differently, Succeed Together\""
                  )}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 font-medium">— Dr. Merlin Mfondo</p>
              </div>

              {/* Vision keywords */}
              <div className="flex flex-wrap gap-3">
                {[
                  { fr: "Réussir", en: "Succeed" },
                  { fr: "Genius Language", en: "Genius Language" },
                  { fr: "Apprendre Autrement", en: "Learn Differently" },
                  { fr: "Maîtriser le FLS", en: "Master FLS" },
                ].map((item, i) => (
                  <span key={i} className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-medium">
                    {t(item.fr, item.en)}
                  </span>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          MISSION & VISION — Zuyd editorial style
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="mission" className="py-20 md:py-28 bg-gray-50 dark:bg-gray-900/50 overflow-hidden">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <ScrollReveal className="mb-16 md:mb-20">
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
              {t("Notre mission", "Our Mission")}
            </span>
            <h2 className="text-[clamp(1.75rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.01em] text-gray-900 dark:text-white max-w-3xl">
              {t(
                "Démocratiser l'apprentissage du français et rendre la réussite aux examens accessible à tous",
                "Democratize French learning and make exam success accessible to everyone"
              )}
            </h2>
          </ScrollReveal>

          {/* Row 1: text left + image right */}
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center mb-20 md:mb-28">
            <ScrollReveal direction="left" delay={0.15}>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm uppercase tracking-wider mb-3 block">01</span>
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-5 leading-[1.1]">
                {t(
                  "Une plateforme née de l'expertise pédagogique",
                  "A platform born from pedagogical expertise"
                )}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-4">
                {t(
                  "AURA n'est pas un simple outil d'apprentissage en ligne. C'est le fruit de la recherche universitaire du Dr. Mfondo et de son expérience directe auprès de milliers d'apprenants francophones. Chaque exercice, chaque simulation, chaque feedback IA est calibré sur les standards réels des examens TCF et TEF.",
                  "AURA is not just another online learning tool. It's the result of Dr. Mfondo's university research and direct experience with thousands of French learners. Every exercise, every simulation, every AI feedback is calibrated to the real standards of TCF and TEF exams."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm">
                {t(
                  "La plateforme propose des simulations d'examens fidèles aux conditions réelles, un diagnostic de niveau intelligent et des parcours d'apprentissage personnalisés du A1 au C2.",
                  "The platform offers exam simulations faithful to real conditions, intelligent level diagnostics, and personalized learning paths from A1 to C2."
                )}
              </p>
            </ScrollReveal>
            <ScrollReveal direction="right">
              <div className="relative">
                <ZuydShapes variant={1} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80"
                    alt={t("Étudiants apprenant le français", "Students learning French")}
                    width={800} height={600} className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Row 2: image left + text right */}
          <div className="grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            <ScrollReveal direction="left" className="order-2 md:order-1">
              <div className="relative">
                <ZuydShapes variant={3} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80"
                    alt={t("Intelligence artificielle en éducation", "AI in Education")}
                    width={800} height={600} className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
            <ScrollReveal direction="right" delay={0.15} className="order-1 md:order-2">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm uppercase tracking-wider mb-3 block">02</span>
              <h3 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-5 leading-[1.1]">
                {t(
                  "L'IA au service de la pédagogie, pas l'inverse",
                  "AI in service of pedagogy, not the other way around"
                )}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-4">
                {t(
                  "Notre intelligence artificielle ne remplace pas l'enseignant — elle amplifie son expertise. Le système RAG fournit des retours détaillés avec des citations vers des exemples concrets et des rubriques d'évaluation. Les indicateurs de confiance garantissent la transparence de chaque correction.",
                  "Our AI doesn't replace the teacher — it amplifies their expertise. The RAG system provides detailed feedback with citations to concrete examples and scoring rubrics. Confidence indicators ensure transparency in every correction."
                )}
              </p>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed text-sm">
                {t(
                  "Les cas complexes sont automatiquement signalés pour une revue humaine par nos tuteurs certifiés, garantissant un accompagnement de qualité à chaque étape.",
                  "Complex cases are automatically flagged for human review by our certified tutors, ensuring quality support at every step."
                )}
              </p>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CHIFFRES & IMPACT — New section for "En savoir plus sur nos chiffres"
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="chiffres" className="py-0 relative bg-white dark:bg-gray-950 overflow-hidden border-t border-gray-200 dark:border-gray-800">
        <Gallery4
          tag={t("Nos Résultats", "Our Results")}
          title={t("L'impact AURA en chiffres", "AURA's impact in figures")}
          description={t(
            "Depuis son lancement, la méthode AURA a transformé la préparation aux examens de français. Nos statistiques reflètent l'efficacité de notre approche.",
            "Since its launch, the AURA method has transformed French exam preparation. Our statistics reflect the effectiveness of our approach."
          )}
          items={[
            {
              id: "hours",
              title: "10 000+ " + t("Heures de pratique", "Practice Hours"),
              description: t("Générées sur la plateforme", "Generated on platform"),
              href: "#",
              image: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80"
            },
            {
              id: "success",
              title: "98% " + t("Taux de réussite", "Success Rate"),
              description: t("Aux examens TCF/TEF", "In TCF/TEF exams"),
              href: "#",
              image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80"
            },
            {
              id: "learners",
              title: "5 000+ " + t("Apprenants actifs", "Active Learners"),
              description: t("Dans le monde entier", "Worldwide"),
              href: "#",
              image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80"
            },
            {
              id: "tutors",
              title: "50+ " + t("Tuteurs Certifiés", "Certified Tutors"),
              description: t("Experts TCF/TEF vérifiés", "Verified TCF/TEF experts"),
              href: "#",
              image: "https://images.unsplash.com/photo-1544531586-fde5298cdd40?auto=format&fit=crop&w=800&q=80"
            }
          ]}
        />
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          PLATFORM FEATURES — Elegant Carousel (real TCF pain points)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-20 md:py-28 bg-white dark:bg-gray-950 overflow-hidden">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <ScrollReveal className="mb-12 md:mb-16">
            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
              {t("La plateforme", "The Platform")}
            </span>
            <h2 className="text-[clamp(1.75rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.01em] text-gray-900 dark:text-white max-w-3xl mb-4">
              {t("Ce qu'AURA vous offre", "What AURA offers you")}
            </h2>
            <p className="text-lg text-gray-500 dark:text-gray-400 max-w-2xl leading-relaxed">
              {t(
                "Des milliers de candidats TCF/TEF partagent les mêmes frustrations. AURA a été conçu pour chacune d'elles.",
                "Thousands of TCF/TEF candidates share the same frustrations. AURA was designed for every single one."
              )}
            </p>
          </ScrollReveal>
          <ScrollReveal delay={0.15}>
            <AuraOfferCarousel t={t} />
          </ScrollReveal>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          TECHNOLOGY — Votre Parcours style (numbered steps + sticky image)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <TechnologyParcours t={t} />

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          STATS — Zuyd minimal number showcase
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-24 bg-white dark:bg-gray-950">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <ScrollReveal className="mb-16 md:mb-20">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">
              {t("AURA en chiffres", "AURA in figures")}
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-12 gap-y-16">
            {[
              { value: "5.000", label: t("Apprenants", "Learners") },
              { value: ">200", label: t("Tuteurs certifiés", "Certified Tutors") },
              { value: "50.000", label: t("Cours complétés", "Courses Completed") },
              { value: "A1–C2", label: t("Niveaux CEFR", "CEFR Levels") },
            ].map((stat, i) => (
              <ScrollReveal key={i} delay={i * 0.1}>
                <div className="text-center md:text-left">
                  <p className="text-5xl md:text-6xl font-bold text-gray-900 dark:text-white mb-4 tracking-tighter leading-none">
                    {stat.value}
                  </p>
                  <p className="text-sm uppercase tracking-widest font-semibold text-gray-500">{stat.label}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          GET IN TOUCH — Zuyd modern contact section
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-20 md:py-28 bg-gray-950 text-white overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
        {/* Subtle decorative shapes */}
        <motion.div className="absolute top-16 left-16 w-20 h-20 bg-emerald-500/10 hidden lg:block"
          initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.3 }} />

        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-start">
            {/* Left: Contact info */}
            <ScrollReveal direction="left">
              <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-6">
                {t("Contactez-nous", "Get in touch")}
              </span>
              <h2 className="text-4xl md:text-5xl font-bold text-white leading-[1.1] tracking-[-0.02em] mb-6">
                {t("Prêt à transformer", "Ready to transform")} <span className="text-emerald-400">{t("votre avenir ?", "your future?")}</span>
              </h2>
              <p className="text-white/60 text-lg leading-relaxed mb-10 max-w-lg">
                {t(
                  "Que vous soyez un apprenant préparant un examen, un tuteur souhaitant rejoindre notre équipe, ou un partenaire potentiel — nous sommes à votre écoute.",
                  "Whether you're a learner preparing for an exam, a tutor wanting to join our team, or a potential partner — we're here to listen."
                )}
              </p>

              <div className="space-y-6">
                <a href="mailto:contact@aura.cm" className="flex items-center gap-4 group">
                  <div className="w-12 h-12 bg-white/10 group-hover:bg-emerald-500 flex items-center justify-center transition-all duration-500 ease-out">
                    <Mail className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="text-white/40 text-xs uppercase tracking-wider font-semibold mb-1">{t("E-mail", "E-mail")}</p>
                    <p className="text-white group-hover:text-emerald-400 transition-colors">contact@aura.cm</p>
                  </div>
                </a>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 flex items-center justify-center">
                    <MapPin className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="text-white/40 text-xs uppercase tracking-wider font-semibold mb-1">{t("Localisation", "Location")}</p>
                    <p className="text-white">{t("Cameroun", "Cameroon")}</p>
                  </div>
                </div>
                <a href="tel:+237600000000" className="flex items-center gap-4 group">
                  <div className="w-12 h-12 bg-white/10 group-hover:bg-emerald-500 flex items-center justify-center transition-all duration-500 ease-out">
                    <Phone className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="text-white/40 text-xs uppercase tracking-wider font-semibold mb-1">{t("Téléphone", "Phone")}</p>
                    <p className="text-white group-hover:text-emerald-400 transition-colors">+237 6 00 00 00 00</p>
                  </div>
                </a>
              </div>

              {/* Social */}
              <div className="flex gap-3 mt-10">
                {[
                  { icon: "𝕏", label: "X/Twitter" },
                  { icon: "in", label: "LinkedIn" },
                  { icon: "f", label: "Facebook" },
                  { icon: "▶", label: "YouTube" },
                ].map((s, i) => (
                  <a key={i} href="#" aria-label={s.label}
                    className="w-10 h-10 bg-white/10 hover:bg-emerald-500 hover:text-black flex items-center justify-center text-white font-bold text-sm transition-all duration-200">
                    {s.icon}
                  </a>
                ))}
              </div>
            </ScrollReveal>

            {/* Right: CTA card */}
            <ScrollReveal direction="right" delay={0.2}>
              <div className="bg-white/5 border border-white/10 p-10 md:p-12">
                <h3 className="text-2xl font-bold text-white mb-4">
                  {t("Commencez votre parcours", "Start your journey")}
                </h3>
                <p className="text-white/50 leading-relaxed mb-8">
                  {t(
                    "Inscrivez-vous gratuitement et découvrez comment AURA peut transformer votre apprentissage du français. Test de niveau offert, aucune carte bancaire requise.",
                    "Sign up for free and discover how AURA can transform your French learning. Free level test, no credit card required."
                  )}
                </p>
                <div className="space-y-4">
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out rounded-none"
                    onClick={() => router.push("/inscription")}>
                    {t("Créer un compte gratuit", "Create a free account")}
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                  <Button
                    className="w-full bg-transparent border border-white/30 hover:border-white/60 text-white font-semibold px-6 py-6 text-base gap-2 group transition-all duration-500 ease-out rounded-none"
                    onClick={() => router.push("/connexion")}>
                    {t("Connexion", "Login")}
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </div>

                <div className="mt-8 pt-8 border-t border-white/10">
                  <div className="flex items-center gap-4 text-white/40 text-sm">
                    <Link href="/conditions" className="hover:text-emerald-400 transition-colors">{t("Conditions", "Terms")}</Link>
                    <span>·</span>
                    <Link href="/confidentiality" className="hover:text-emerald-400 transition-colors">{t("Confidentialité", "Privacy")}</Link>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FOOTER — Zuyd professional dark footer
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <footer className="bg-black text-white">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 py-16 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 md:gap-8">
            <div className="lg:col-span-1">
              <div className="mb-6">
                <AuraLogo className="h-[80px] w-auto" width={400} height={120} variant="white" />
              </div>
              <p className="text-white/50 text-sm leading-relaxed">
                {t(
                  "La plateforme de référence pour la préparation TCF/TEF. IA, tuteurs certifiés et communauté active.",
                  "The leading platform for TCF/TEF preparation. AI, certified tutors, and active community."
                )}
              </p>
            </div>
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Plateforme", "Platform")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/cours" className="hover:text-emerald-400 transition-colors">{t("Cours", "Courses")}</Link></li>
                <li><Link href="/tests" className="hover:text-emerald-400 transition-colors">{t("Tests & Examens", "Tests & Exams")}</Link></li>
                <li><Link href="/simulation-vocale" className="hover:text-emerald-400 transition-colors">{t("Simulation vocale", "Voice Simulation")}</Link></li>
                <li><Link href="/marketplace" className="hover:text-emerald-400 transition-colors">{t("Marché des tuteurs", "Tutor Marketplace")}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Entreprise", "Company")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/apropos" className="hover:text-emerald-400 transition-colors">{t("À propos", "About Us")}</Link></li>
                <li><Link href="/test-niveau" className="hover:text-emerald-400 transition-colors">{t("Test de niveau", "Level Test")}</Link></li>
                <li><a href="mailto:contact@aura.cm" className="hover:text-emerald-400 transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Légal", "Legal")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/conditions" className="hover:text-emerald-400 transition-colors">{t("Conditions d'utilisation", "Terms of Use")}</Link></li>
                <li><Link href="/confidentiality" className="hover:text-emerald-400 transition-colors">{t("Politique de confidentialité", "Privacy Policy")}</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-white/30 text-xs">
              © {new Date().getFullYear()} AURA — {t("Plateforme de préparation TCF/TEF", "TCF/TEF Preparation Platform")}
            </p>
            <span className="text-white/30 text-xs">{t("Fait avec", "Made with")} ♥ {t("au Cameroun", "in Cameroon")}</span>
          </div>
        </div>
      </footer>
    </main>
  )
}

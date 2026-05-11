"use client"

import Image from "next/image"
import Link from "next/link"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import AuraLogo from "@/components/aura-logo"
import { FadeIn, SlideIn, StaggerContainer, StaggerItem, CardHover } from "@/components/zuyd-animation"
import { motion, useInView } from "framer-motion"
import { useRef, useState, useEffect } from "react"
import { ChevronRight, Sun, Moon, Shield, Lock, Eye, UserCheck, Database, Cookie, FileText, Globe, Server, Trash2, Fingerprint, ChevronDown, Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePathname } from "next/navigation"

/* ═══════════════════════════════════════════════════════════════
   SCROLL REVEAL
   ═══════════════════════════════════════════════════════════════ */
function ScrollReveal({ children, className = "", direction = "up", delay = 0 }: {
  children: React.ReactNode; className?: string; direction?: "up" | "left" | "right"; delay?: number
}) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.15 })
  const initial = direction === "left" ? { opacity: 0, x: -80 } : direction === "right" ? { opacity: 0, x: 80 } : { opacity: 0, y: 60 }
  const animate = isInView ? { opacity: 1, x: 0, y: 0 } : initial

  return (
    <motion.div ref={ref} initial={initial} animate={animate}
      transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1], delay }} className={className}>
      {children}
    </motion.div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   ZUYD GEOMETRIC SHAPES — Decorative overlays on images/cards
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

export default function ConfidentialityPage() {
  const { lang, setLang } = useLang()
  const { theme, setTheme } = useTheme()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [activeSection, setActiveSection] = useState("scope")

  const pathname = usePathname()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  /* Handle active section tracking on scroll */
  useEffect(() => {
    const handleScroll = () => {
      const sectionIds = ["scope", "collection", "ai-processing", "marketplace", "usage", "security", "cookies", "rights", "retention", "contact"]
      let currentSection = sectionIds[0]
      for (const id of sectionIds) {
        const el = document.getElementById(id)
        if (el) {
          const rect = el.getBoundingClientRect()
          if (rect.top <= 180) {
            currentSection = id
          }
        }
      }
      setActiveSection(currentSection)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    handleScroll() // initial call
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const sections = [
    {
      id: "scope",
      title: t("Champ d'application", "Scope"),
      icon: Globe,
      content: [
        t("La présente Politique de Confidentialité s'applique à l'ensemble des services AURA : application web, application mobile, interface API et tous les services associés liés à la préparation aux examens TCF, TEF, FLS et FLE.", "This Privacy Policy applies to all AURA services: web application, mobile application, API interface, and all associated services related to TCF, TEF, FLS, and FLE exam preparation."),
        t("Cette politique couvre la collecte, le traitement, le stockage et la suppression de vos données personnelles. Elle s'applique que vous soyez apprenant, tuteur certifié, ou administrateur de la plateforme.", "This policy covers the collection, processing, storage, and deletion of your personal data. It applies whether you are a learner, certified tutor, or platform administrator."),
      ]
    },
    {
      id: "collection",
      title: t("Données collectées", "Data Collection"),
      icon: Database,
      content: [
        t("**Données de compte** : Nom, adresse e-mail, mot de passe chiffré, préférences linguistiques, fuseau horaire. Pour les tuteurs : qualifications, certifications FLE, domaines de spécialité.", "**Account data**: Name, email address, encrypted password, language preferences, timezone. For tutors: qualifications, FLE certifications, specialty areas."),
        t("**Données d'apprentissage** : Niveaux CEFR estimés (A1–C2) avec bandes d'incertitude, scores aux examens blancs TCF/TEF, progression par compétence (compréhension orale, compréhension écrite, expression écrite, expression orale), historique de travail sur les exercices.", "**Learning data**: Estimated CEFR levels (A1–C2) with uncertainty bands, mock TCF/TEF exam scores, progression by skill (listening, reading, writing, speaking), exercise work history."),
        t("**Données vocales** : Enregistrements audio réalisés lors des simulations vocales IA. Ces données sont traitées pour l'analyse de prononciation et le feedback en temps réel. Les enregistrements persistants ne sont conservés qu'avec votre consentement explicite.", "**Voice data**: Audio recordings made during AI voice simulations. This data is processed for pronunciation analysis and real-time feedback. Persistent recordings are only retained with your explicit consent."),
        t("**Données de communauté** : Publications sur le feed communautaire, messages privés, participations aux sessions live, évaluations et avis sur les tuteurs.", "**Community data**: Community feed posts, private messages, live session participations, tutor ratings and reviews."),
      ]
    },
    {
      id: "ai-processing",
      title: t("Traitement par l'IA", "AI Data Processing"),
      icon: Fingerprint,
      content: [
        t("**Simulation vocale** : Votre audio est traité en temps réel par notre pipeline de traitement vocal pour analyser la prononciation, la fluidité, la grammaire orale et la richesse lexicale. Les résultats sont comparés aux grilles de notation officielles du TCF/TEF.", "**Voice simulation**: Your audio is processed in real-time by our voice processing pipeline to analyze pronunciation, fluency, oral grammar, and lexical richness. Results are compared against official TCF/TEF scoring grids."),
        t("**Feedback IA explicable** : Notre système RAG (Retrieval-Augmented Generation) fournit des corrections avec des citations vers les rubriques d'évaluation et des exemples concrets. Chaque correction est accompagnée d'un indicateur de confiance. Les cas à faible confiance sont transmis à un tuteur humain pour revue.", "**Explainable AI feedback**: Our RAG (Retrieval-Augmented Generation) system provides corrections with citations to scoring rubrics and concrete examples. Every correction includes a confidence indicator. Low-confidence cases are escalated to a human tutor for review."),
        t("**Scoring adaptatif** : L'algorithme de scoring multi-dimensionnel ajuste dynamiquement la difficulté des exercices en fonction de vos performances. Vos données de performance sont utilisées exclusivement pour personnaliser votre parcours d'apprentissage.", "**Adaptive scoring**: The multi-dimensional scoring algorithm dynamically adjusts exercise difficulty based on your performance. Your performance data is used exclusively to personalize your learning path."),
      ]
    },
    {
      id: "marketplace",
      title: t("Données du Marché des Tuteurs", "Tutor Marketplace Data"),
      icon: UserCheck,
      content: [
        t("**Matching IA** : Le système de triage IA analyse vos besoins spécifiques (niveau CEFR, compétences cibles, disponibilités) pour vous proposer les tuteurs les plus adaptés. Ce processus est basé uniquement sur les données que vous avez fournies.", "**AI Matching**: The AI triage system analyzes your specific needs (CEFR level, target skills, availability) to suggest the most suitable tutors. This process is based solely on data you have provided."),
        t("**Sessions privées** : Le contenu des sessions individuelles entre apprenants et tuteurs est confidentiel. AURA n'accède pas aux contenus des sessions sauf en cas de signalement explicite par un participant.", "**Private sessions**: Content of one-on-one sessions between learners and tutors is confidential. AURA does not access session content unless explicitly reported by a participant."),
        t("**Évaluations** : Les notes et avis que vous laissez sur les tuteurs sont visibles publiquement. Vous pouvez modifier ou supprimer vos évaluations à tout moment.", "**Reviews**: Ratings and reviews you leave for tutors are publicly visible. You can modify or delete your reviews at any time."),
      ]
    },
    {
      id: "usage",
      title: t("Utilisation des données", "Data Usage"),
      icon: Eye,
      content: [
        t("Vos données sont utilisées pour : fournir et améliorer les services de la plateforme AURA ; personnaliser votre parcours d'apprentissage et vos recommandations de cours ; générer des feedback IA sur vos productions écrites et orales ; faciliter le matching avec les tuteurs certifiés ; vous envoyer des notifications relatives à votre progression et aux événements de la plateforme.", "Your data is used to: provide and improve AURA platform services; personalize your learning path and course recommendations; generate AI feedback on your written and oral productions; facilitate matching with certified tutors; send you notifications about your progress and platform events."),
        t("Nous ne vendons jamais vos données personnelles à des tiers. Nous ne les utilisons pas pour de la publicité ciblée.", "We never sell your personal data to third parties. We do not use it for targeted advertising."),
      ]
    },
    {
      id: "security",
      title: t("Sécurité des données", "Data Security"),
      icon: Shield,
      content: [
        t("**Chiffrement** : Toutes les données sont chiffrées en transit (TLS 1.3) et au repos (AES-256). Les mots de passe sont hachés avec bcrypt.", "**Encryption**: All data is encrypted in transit (TLS 1.3) and at rest (AES-256). Passwords are hashed with bcrypt."),
        t("**Contrôle d'accès** : Système de contrôle d'accès basé sur les rôles (RBAC). Les apprenants, tuteurs et administrateurs ont des niveaux d'accès distincts et strictement définis.", "**Access control**: Role-based access control (RBAC) system. Learners, tutors, and administrators have distinct and strictly defined access levels."),
        t("**Audits** : Journaux d'audit complets pour tracer les accès aux données et les modifications. Audits de sécurité réalisés régulièrement par des prestataires indépendants.", "**Audits**: Complete audit logs to trace data access and modifications. Security audits performed regularly by independent contractors."),
        t("**Infrastructure** : Hébergement sur des serveurs certifiés avec redondance géographique et sauvegardes quotidiennes automatisées.", "**Infrastructure**: Hosting on certified servers with geographic redundancy and automated daily backups."),
      ]
    },
    {
      id: "cookies",
      title: t("Politique de cookies", "Cookie Policy"),
      icon: Cookie,
      content: [
        t("**Cookies essentiels** (toujours actifs) : Authentification et maintien de session, préférences linguistiques (FR/EN), préférences de thème (clair/sombre), tokens CSRF pour la sécurité.", "**Essential cookies** (always active): Authentication and session maintenance, language preferences (FR/EN), theme preferences (light/dark), CSRF tokens for security."),
        t("**Cookies optionnels** (avec consentement) : Cookies d'analyse de performance pour améliorer la plateforme. Nous n'utilisons pas de cookies publicitaires ni de traqueurs tiers.", "**Optional cookies** (with consent): Performance analytics cookies to improve the platform. We do not use advertising cookies or third-party trackers."),
      ]
    },
    {
      id: "rights",
      title: t("Vos droits", "Your Rights"),
      icon: UserCheck,
      content: [
        t("Conformément au RGPD et aux réglementations applicables, vous disposez des droits suivants :", "In accordance with GDPR and applicable regulations, you have the following rights:"),
        t("**Droit d'accès** : Obtenir une copie complète de vos données personnelles détenues sur la plateforme, incluant l'historique d'apprentissage, les scores et les enregistrements vocaux.", "**Right of access**: Obtain a complete copy of your personal data held on the platform, including learning history, scores, and voice recordings."),
        t("**Droit de rectification** : Corriger ou mettre à jour vos informations personnelles à tout moment via les paramètres de votre compte.", "**Right of rectification**: Correct or update your personal information at any time via your account settings."),
        t("**Droit à l'effacement** : Demander la suppression définitive de votre compte et de toutes les données associées. Cette action est irréversible et sera exécutée dans un délai de 30 jours.", "**Right to erasure**: Request permanent deletion of your account and all associated data. This action is irreversible and will be executed within 30 days."),
        t("**Droit à la portabilité** : Exporter vos données d'apprentissage dans un format structuré et lisible (JSON/CSV) depuis les paramètres de votre compte.", "**Right to portability**: Export your learning data in a structured, readable format (JSON/CSV) from your account settings."),
      ]
    },
    {
      id: "retention",
      title: t("Conservation des données", "Data Retention"),
      icon: Trash2,
      content: [
        t("**Données de compte** : Conservées tant que votre compte est actif. Après suppression du compte, toutes les données sont effacées dans un délai de 30 jours.", "**Account data**: Retained as long as your account is active. After account deletion, all data is erased within 30 days."),
        t("**Données d'apprentissage** : Historique de scores et de progression conservé pendant la durée de vie du compte. Les données agrégées et anonymisées peuvent être conservées à des fins statistiques.", "**Learning data**: Score history and progression retained for the lifetime of the account. Aggregated and anonymized data may be retained for statistical purposes."),
        t("**Enregistrements vocaux** : Les enregistrements de simulation vocale sont supprimés après le traitement en temps réel, sauf consentement explicite de l'utilisateur pour une conservation prolongée à des fins de suivi de progression.", "**Voice recordings**: Voice simulation recordings are deleted after real-time processing, unless the user explicitly consents to extended retention for progress tracking purposes."),
        t("**Journaux d'audit** : Conservés pendant 12 mois à des fins de sécurité et de conformité.", "**Audit logs**: Retained for 12 months for security and compliance purposes."),
      ]
    },
    {
      id: "contact",
      title: t("Nous contacter", "Contact Us"),
      icon: FileText,
      content: [
        t("Pour toute question relative à la protection de vos données ou pour exercer vos droits, veuillez nous contacter :", "For any questions regarding the protection of your data or to exercise your rights, please contact us:"),
        t("**Délégué à la Protection des Données** : privacy@aura.cm", "**Data Protection Officer**: privacy@aura.cm"),
        t("**Adresse** : AURA — Cameroun", "**Address**: AURA — Cameroon"),
        t("Dernière mise à jour : 1er février 2026", "Last updated: February 1, 2026"),
      ]
    },
  ]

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
          HERO — Zuyd dark hero with emerald accent
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative min-h-[60vh] flex items-end overflow-hidden bg-gray-950 pt-[140px] md:pt-[160px]">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1563986768609-322da13575f2?q=80&w=2070&auto=format&fit=crop"
            alt={t("Protection des données", "Data protection")}
            fill className="object-cover opacity-20" priority sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-950/90 via-gray-950/60 to-gray-950/70" />
        </div>

        {/* Zuyd geometric accents */}
        <motion.div className="absolute top-32 right-16 w-20 h-20 bg-emerald-500/20 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.5 }} />
        <motion.div className="absolute top-48 right-24 w-8 h-8 bg-emerald-500/40 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.7 }} />

        <div className="relative z-10 container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 pb-16 md:pb-20">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}>

            {/* Breadcrumb — Zuyd Section 13 */}
            <nav className="mb-8" aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-sm text-white/50">
                <li><Link href="/welcome" className="hover:text-emerald-400 transition-colors">{t("Accueil", "Home")}</Link></li>
                <li><span>/</span></li>
                <li className="text-white font-medium">{t("Confidentialité", "Privacy")}</li>
              </ol>
            </nav>

            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-6">
              {t("Protection des données", "Data Protection")}
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[3.5rem] font-bold text-white leading-[1.1] tracking-[-0.02em] mb-6 max-w-3xl">
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.1 }} className="block">
                  {t("Politique de", "Privacy")}
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.2 }} className="block text-emerald-400">
                  {t("Confidentialité", "Policy")}
                </motion.span>
              </span>
            </h1>
            <p className="text-lg text-white/60 max-w-2xl leading-relaxed mb-6">
              {t(
                "Vos données sont au cœur de notre engagement. Découvrez comment AURA protège, traite et sécurise vos informations personnelles.",
                "Your data is at the heart of our commitment. Discover how AURA protects, processes, and secures your personal information."
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-sm">
                <Shield className="h-4 w-4" /> {t("Conforme RGPD", "GDPR Compliant")}
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 text-white/60 text-sm">
                <FileText className="h-4 w-4" /> {t("Mise à jour : 1 février 2026", "Updated: February 1, 2026")}
              </div>
            </div>
          </motion.div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          EDITORIAL IMAGE — Zuyd two-column with geometric shapes
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-20 md:py-28 bg-white dark:bg-gray-950 overflow-hidden border-b border-gray-200 dark:border-gray-800">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 md:gap-20 items-center">
            <ScrollReveal direction="left">
              <div className="relative">
                <ZuydShapes variant={2} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?q=80&w=800&auto=format&fit=crop"
                    alt={t("Sécurité des données", "Data security")}
                    width={700} height={500}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
            <ScrollReveal direction="right" delay={0.15}>
              <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
                {t("Notre engagement", "Our Commitment")}
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white leading-[1.1] tracking-[-0.02em] mb-6">
                {t("Vos données, notre responsabilité", "Your Data, Our Responsibility")}
              </h2>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-6">
                {t(
                  "Chez AURA, la protection de vos données n'est pas un simple onglet discret — c'est un pilier fondamental de notre architecture. De la collecte au traitement, chaque étape est conçue pour respecter votre vie privée.",
                  "At AURA, data protection isn't just a discreet tab — it's a fundamental pillar of our architecture. From collection to processing, every step is designed to respect your privacy."
                )}
              </p>
              <div className="border-l-4 border-emerald-500 pl-6 py-2">
                <p className="text-lg font-bold text-gray-900 dark:text-white italic">
                  {t("« La confiance se construit par la transparence »", "\"Trust is Built Through Transparency\"")}
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          KEY COMMITMENTS — 3-column grid with Zuyd geometric shapes behind
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative py-16 md:py-20 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-800 overflow-hidden">
        {/* Background decorative shapes */}
        <motion.div className="absolute top-10 left-[5%] w-32 h-32 bg-emerald-500/5 dark:bg-emerald-500/10 hidden lg:block"
          initial={{ opacity: 0, rotate: -15 }} whileInView={{ opacity: 1, rotate: 0 }}
          viewport={{ once: true }} transition={{ duration: 1 }} />
        <motion.div className="absolute bottom-10 right-[8%] w-20 h-20 bg-black/5 dark:bg-white/5 rounded-full hidden lg:block"
          initial={{ opacity: 0, scale: 0 }} whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.div className="absolute top-1/2 right-[15%] w-2 h-24 bg-emerald-500/20 hidden lg:block"
          initial={{ opacity: 0, scaleY: 0 }} whileInView={{ opacity: 1, scaleY: 1 }}
          viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.5 }}
          style={{ transformOrigin: "top" }} />

        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 relative z-10">
          <StaggerContainer className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Lock,
                title: t("Protection des données", "Data Protection"),
                desc: t("Chiffrement AES-256, contrôle d'accès RBAC, et audits de sécurité réguliers.", "AES-256 encryption, RBAC access control, and regular security audits.")
              },
              {
                icon: Eye,
                title: t("Transparence totale", "Full Transparency"),
                desc: t("Indicateurs de confiance IA, droit d'accès complet, et export de données.", "AI confidence indicators, full right of access, and data export.")
              },
              {
                icon: UserCheck,
                title: t("Contrôle utilisateur", "User Control"),
                desc: t("Consentement explicite pour l'audio, cookies optionnels, et suppression à la demande.", "Explicit audio consent, optional cookies, and deletion on demand.")
              },
            ].map((item, i) => (
              <StaggerItem key={i}>
                <CardHover>
                  <div className="relative border border-gray-200 dark:border-gray-700/50 bg-white dark:bg-gray-800/60 p-8 text-center h-full">
                    <item.icon className="h-14 w-14 text-gray-900 dark:text-white mx-auto mb-5" />
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{item.title}</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </CardHover>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          MAIN CONTENT — Sidebar TOC + Article (Zuyd content-section)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-12 lg:gap-16">
            {/* Sticky Sidebar — TOC */}
            <aside className="lg:sticky lg:top-40 h-max">
              <div className="border border-gray-200 dark:border-gray-700/50 bg-white dark:bg-gray-800/60 p-6">
                <h3 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-500" />
                  {t("Sommaire", "Table of Contents")}
                </h3>
                <nav className="space-y-1">
                  {sections.map((s) => (
                    <a key={s.id} href={`#${s.id}`}
                      className={`flex items-center justify-between px-3 py-2.5 text-sm transition-all duration-200 ${activeSection === s.id ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-medium border-l-[3px] border-emerald-500" : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800/50 border-l-[3px] border-transparent"}`}>
                      <span>{s.title}</span>
                      <ChevronRight className="h-3 w-3 flex-shrink-0" />
                    </a>
                  ))}
                </nav>

                <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700/50">
                  <p className="font-semibold text-xs text-gray-900 dark:text-white mb-3">{t("Documents connexes", "Related Documents")}</p>
                  <div className="space-y-2 text-sm">
                    <Link href="/conditions" className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:underline">
                      <ChevronRight className="h-3 w-3" /> {t("Conditions d'utilisation", "Terms of Use")}
                    </Link>
                    <Link href="/apropos" className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:underline">
                      <ChevronRight className="h-3 w-3" /> {t("À propos d'AURA", "About AURA")}
                    </Link>
                  </div>
                </div>
              </div>
            </aside>

            {/* Article body */}
            <article>
              <div className="space-y-12">
                {sections.map((s, index) => {
                  const IconComponent = s.icon
                  return (
                    <ScrollReveal key={s.id}>
                      <section id={s.id} className="scroll-mt-32">
                        <div className="border border-gray-200 dark:border-gray-700/50 bg-white dark:bg-gray-800/60 p-8 md:p-10">
                          <div className="flex items-start gap-5 mb-6">
                            <IconComponent className="h-10 w-10 text-gray-900 dark:text-white flex-shrink-0" />
                            <div className="flex items-center gap-3 flex-1">
                              <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{s.title}</h2>
                              <span className="text-xs font-bold text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">{String(index + 1).padStart(2, "0")}</span>
                            </div>
                          </div>
                          <div className="space-y-4 pl-0 md:pl-[60px]">
                            {s.content.map((paragraph, j) => (
                              <p key={j} className="text-gray-600 dark:text-gray-300 leading-relaxed text-[15px]"
                                dangerouslySetInnerHTML={{ __html: paragraph.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-gray-900 dark:text-white">$1</strong>') }} />
                            ))}
                          </div>
                        </div>
                      </section>
                    </ScrollReveal>
                  )
                })}
              </div>

              {/* Footer CTA */}
              <ScrollReveal>
                <div className="mt-12 bg-gray-950 dark:bg-gray-800/60 p-8 md:p-10 border border-gray-200 dark:border-gray-700/50 text-center">
                  <Shield className="h-10 w-10 text-emerald-500 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-white mb-3">{t("Votre vie privée est notre priorité", "Your Privacy is our Priority")}</h3>
                  <p className="text-white/60 text-sm leading-relaxed max-w-xl mx-auto mb-6">
                    {t(
                      "En utilisant AURA, vous confiez vos données à une plateforme qui respecte les plus hauts standards de protection et de transparence.",
                      "By using AURA, you entrust your data to a platform that respects the highest standards of protection and transparency."
                    )}
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs text-white/40">
                    <span>{t("RGPD · AES-256 · RBAC · Audits réguliers", "GDPR · AES-256 · RBAC · Regular Audits")}</span>
                  </div>
                </div>
              </ScrollReveal>
            </article>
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
                {t("La plateforme de référence pour la préparation TCF/TEF.", "The leading platform for TCF/TEF preparation.")}
              </p>
            </div>
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Plateforme", "Platform")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/cours" className="hover:text-emerald-400 transition-colors">{t("Cours", "Courses")}</Link></li>
                <li><Link href="/tests" className="hover:text-emerald-400 transition-colors">{t("Tests & Examens", "Tests & Exams")}</Link></li>
                <li><Link href="/simulation-vocale" className="hover:text-emerald-400 transition-colors">{t("Simulation vocale", "Voice Simulation")}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{t("Entreprise", "Company")}</h4>
              <ul className="space-y-3 text-white/50 text-sm">
                <li><Link href="/apropos" className="hover:text-emerald-400 transition-colors">{t("À propos", "About Us")}</Link></li>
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

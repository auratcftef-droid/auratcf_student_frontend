"use client"

import Image from "next/image"
import Link from "next/link"
import { useLang } from "@/components/language-provider"
import { useTheme } from "@/components/theme-provider"
import AuraLogo from "@/components/aura-logo"
import { FadeIn, StaggerContainer, StaggerItem, CardHover } from "@/components/zuyd-animation"
import { motion, useInView } from "framer-motion"
import { useRef, useState, useEffect } from "react"
import { ChevronRight, Sun, Moon, Scale, Shield, FileText, BookOpen, Gavel, Users, Lock, Headphones, CreditCard, MessageCircle, AlertTriangle, Globe, UserMinus, ChevronDown, Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePathname } from "next/navigation"

/* ═════════════════════════════════════════════════════════════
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

export default function TermsPage() {
  const { lang, setLang } = useLang()
  const { theme, setTheme } = useTheme()
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [activeSection, setActiveSection] = useState("intro")

  const pathname = usePathname()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const cycleTheme = () => setTheme(theme === "light" ? "dark" : "light")

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const sections = [
    {
      id: "intro",
      title: t("Introduction", "Introduction"),
      icon: BookOpen,
      content: [
        t("Les présentes Conditions Générales d'Utilisation (\"CGU\") régissent votre accès et votre utilisation de la plateforme AURA.CM, développée pour la préparation aux examens TCF, TEF, FLS et FLE. AURA est une plateforme éducative créée par le Dr. Merlin Mfondo, Enseignant des Universités et Expert reconnu en Enseignement du Français, Langue Étrangère.", "These Terms and Conditions (\"Terms\") govern your access to and use of the AURA.CM platform, developed for TCF, TEF, FLS, and FLE exam preparation. AURA is an educational platform created by Dr. Merlin Mfondo, University Professor and Recognized Expert in Teaching French as a Foreign Language."),
        t("En accédant à la plateforme ou en l'utilisant, vous acceptez d'être lié par les présentes CGU. Si vous n'acceptez pas ces conditions, veuillez ne pas utiliser le Service.", "By accessing or using the platform, you agree to be bound by these Terms. If you do not accept these terms, please do not use the Service."),
      ]
    },
    {
      id: "eligibility",
      title: t("Éligibilité & Comptes", "Eligibility & Accounts"),
      icon: Users,
      content: [
        t("Vous devez avoir au moins 16 ans (ou l'âge requis par la législation de votre pays) pour créer un compte sur AURA. Les utilisateurs de moins de 18 ans doivent obtenir le consentement d'un parent ou tuteur légal.", "You must be at least 16 years old (or the age required by your country's legislation) to create an account on AURA. Users under 18 must obtain consent from a parent or legal guardian."),
        t("Vous êtes responsable de la confidentialité de vos identifiants de connexion et de toutes les activités réalisées sous votre compte. En cas d'accès non autorisé à votre compte, veuillez nous contacter immédiatement à security@aura.cm.", "You are responsible for maintaining the confidentiality of your login credentials and for all activities that occur under your account. In case of unauthorized access to your account, please contact us immediately at security@aura.cm."),
        t("Les comptes tuteurs sont soumis à une vérification de qualifications et de certifications FLE avant activation sur le Marché des Tuteurs.", "Tutor accounts are subject to qualification and FLE certification verification before activation on the Tutor Marketplace."),
      ]
    },
    {
      id: "services",
      title: t("Services de la Plateforme", "Platform Services"),
      icon: Headphones,
      content: [
        t("AURA propose les services suivants :", "AURA offers the following services:"),
        t("**Simulation Vocale IA** : Pratique de l'expression orale avec analyse de prononciation en temps réel, retours ciblés et exercices adaptés au niveau CEFR (A1–C2). Les enregistrements audio sont traités conformément à notre Politique de Confidentialité.", "**AI Voice Simulation**: Practice speaking with real-time pronunciation analysis, targeted feedback, and exercises adapted to CEFR level (A1–C2). Audio recordings are processed in accordance with our Privacy Policy."),
        t("**Examens Blancs TCF/TEF** : Simulations fidèles aux conditions réelles d'examen pour les quatre compétences — compréhension orale, compréhension écrite, expression écrite et expression orale.", "**Mock TCF/TEF Exams**: Simulations faithful to real exam conditions for all four skills — listening, reading, writing, and speaking."),
        t("**Feedback IA Explicable** : Corrections détaillées avec indicateurs de confiance et citations vers les rubriques d'évaluation officielles. Le système RAG (Retrieval-Augmented Generation) fournit des retours contextuels et vérifiables.", "**Explainable AI Feedback**: Detailed corrections with confidence indicators and citations to official scoring rubrics. The RAG (Retrieval-Augmented Generation) system provides contextual and verifiable feedback."),
        t("**Marché des Tuteurs** : Mise en relation avec des tuteurs certifiés FLE pour des sessions individuelles. Matching IA basé sur le niveau, les compétences cibles et les disponibilités.", "**Tutor Marketplace**: Connection with certified FLE tutors for one-on-one sessions. AI matching based on level, target skills, and availability."),
        t("**Communauté** : Feed communautaire, messagerie intégrée, sessions live de groupe et espace d'échange entre apprenants et tuteurs.", "**Community**: Community feed, integrated messaging, live group sessions, and exchange space between learners and tutors."),
        t("**Test de Niveau** : Diagnostic CEFR avec bandes d'incertitude pour orienter vers le parcours d'apprentissage le plus adapté.", "**Level Test**: CEFR diagnostic with uncertainty bands to guide toward the most suitable learning path."),
      ]
    },
    {
      id: "content-ip",
      title: t("Contenu & Propriété Intellectuelle", "Content & Intellectual Property"),
      icon: FileText,
      content: [
        t("Tous les contenus pédagogiques de la plateforme AURA (exercices, consignes, rubriques d'évaluation, analyses, médias) sont protégés par le droit de la propriété intellectuelle et restent la propriété exclusive d'AURA.", "All educational content on the AURA platform (exercises, prompts, scoring rubrics, analyses, media) is protected by intellectual property law and remains the exclusive property of AURA."),
        t("Vous conservez la propriété intellectuelle de vos productions (textes écrits, enregistrements audio) soumises sur la plateforme. En soumettant ces contenus, vous concédez à AURA une licence non exclusive, mondiale et révocable pour les stocker, traiter et analyser afin de fournir les fonctionnalités de la plateforme : scoring, feedback IA, suivi de progression.", "You retain intellectual property of your productions (written texts, audio recordings) submitted on the platform. By submitting this content, you grant AURA a non-exclusive, worldwide, revocable license to store, process, and analyze it to provide platform features: scoring, AI feedback, progress tracking."),
        t("Il est interdit de copier, reproduire, distribuer ou créer des œuvres dérivées à partir du contenu de la plateforme sans autorisation écrite préalable.", "Copying, reproducing, distributing, or creating derivative works from platform content is prohibited without prior written authorization."),
      ]
    },
    {
      id: "ai-feedback",
      title: t("Feedback Généré par l'IA", "AI-Generated Feedback"),
      icon: Shield,
      content: [
        t("Le feedback en expression écrite et orale peut être généré à l'aide de modèles d'intelligence artificielle. Ces retours sont fournis à titre indicatif et ne constituent pas une certification officielle de niveau.", "Writing and speaking feedback may be generated using artificial intelligence models. This feedback is provided for guidance purposes and does not constitute an official level certification."),
        t("Chaque correction IA est accompagnée d'un **indicateur de confiance** qui reflète la fiabilité estimée du retour. Les cas dont la confiance est inférieure au seuil établi sont automatiquement signalés pour une **revue par un tuteur humain certifié**.", "Every AI correction includes a **confidence indicator** that reflects the estimated reliability of the feedback. Cases with confidence below the established threshold are automatically flagged for **review by a certified human tutor**."),
        t("Le système RAG fournit des **citations vers les rubriques d'évaluation** et des exemples concrets extraits de notre base de connaissances pédagogique, permettant la vérification et la traçabilité de chaque retour.", "The RAG system provides **citations to scoring rubrics** and concrete examples extracted from our pedagogical knowledge base, enabling verification and traceability of every feedback."),
      ]
    },
    {
      id: "subscriptions",
      title: t("Abonnements & Paiements", "Subscriptions & Payments"),
      icon: CreditCard,
      content: [
        t("**Plan Gratuit** : Accès limité aux fonctionnalités de base — test de niveau, exercices d'exploration, feed communautaire. Durée illimitée, aucune carte bancaire requise.", "**Free Plan**: Limited access to basic features — level test, exploration exercises, community feed. Unlimited duration, no credit card required."),
        t("**Plan Premium** : Accès complet aux simulations d'examens, au feedback IA avancé, aux parcours adaptatifs et au Marché des Tuteurs. Facturation mensuelle ou annuelle.", "**Premium Plan**: Full access to exam simulations, advanced AI feedback, adaptive learning paths, and the Tutor Marketplace. Monthly or annual billing."),
        t("**Plan Pro** : Toutes les fonctionnalités Premium, plus les sessions live illimitées, le support prioritaire et les analyses avancées de progression.", "**Pro Plan**: All Premium features, plus unlimited live sessions, priority support, and advanced progress analytics."),
        t("Les frais d'abonnement et conditions de renouvellement sont clairement indiqués avant le paiement. L'annulation est possible à tout moment depuis les paramètres de votre compte. Les remboursements sont traités conformément à la législation applicable du commerce en ligne.", "Subscription fees and renewal terms are clearly displayed before payment. Cancellation is possible at any time from your account settings. Refunds are processed in accordance with applicable e-commerce legislation."),
      ]
    },
    {
      id: "marketplace-rules",
      title: t("Règles du Marché des Tuteurs", "Tutor Marketplace Rules"),
      icon: Users,
      content: [
        t("**Tuteurs** : Les tuteurs sont des professionnels indépendants certifiés FLE. Ils s'engagent à fournir un enseignement de qualité conforme aux standards CEFR et aux objectifs spécifiques de préparation TCF/TEF.", "**Tutors**: Tutors are independent FLE-certified professionals. They commit to providing quality instruction consistent with CEFR standards and specific TCF/TEF preparation objectives."),
        t("**Sessions** : Les sessions sont planifiées via le système de réservation intégré. Les annulations doivent être effectuées au moins 24 heures avant l'heure prévue. Les annulations tardives ou les absences non signalées peuvent entraîner des frais.", "**Sessions**: Sessions are scheduled through the integrated booking system. Cancellations must be made at least 24 hours before the scheduled time. Late cancellations or no-shows may incur fees."),
        t("**Résolution des litiges** : En cas de désaccord entre un apprenant et un tuteur, AURA intervient en tant que médiateur pour trouver une résolution équitable.", "**Dispute resolution**: In case of disagreement between a learner and tutor, AURA acts as mediator to find a fair resolution."),
        t("**Évaluations** : Les apprenants peuvent noter et commenter les sessions avec leurs tuteurs. Ces évaluations doivent être objectives, respectueuses et constructives.", "**Reviews**: Learners can rate and comment on sessions with their tutors. Reviews must be objective, respectful, and constructive."),
      ]
    },
    {
      id: "community",
      title: t("Règles de la Communauté", "Community Guidelines"),
      icon: MessageCircle,
      content: [
        t("Le feed communautaire, la messagerie et les sessions live sont des espaces de partage et d'entraide entre apprenants et tuteurs. Les règles suivantes s'appliquent :", "The community feed, messaging, and live sessions are spaces for sharing and mutual support between learners and tutors. The following rules apply:"),
        t("**Respect** : Tout contenu haineux, discriminatoire, harcelant ou menaçant est strictement interdit et entraînera la suspension immédiate du compte.", "**Respect**: Any hateful, discriminatory, harassing, or threatening content is strictly prohibited and will result in immediate account suspension."),
        t("**Propriété intellectuelle** : Ne partagez pas de contenus protégés par le droit d'auteur (livres, exercices d'examens officiels) sans autorisation.", "**Intellectual property**: Do not share copyrighted content (books, official exam exercises) without authorization."),
        t("**Intégrité des examens** : Il est interdit de partager des questions d'examen réelles, de faciliter la tricherie ou de compromettre l'intégrité des processus de certification.", "**Exam integrity**: Sharing real exam questions, facilitating cheating, or compromising certification process integrity is prohibited."),
      ]
    },
    {
      id: "prohibited",
      title: t("Comportements Interdits", "Prohibited Conduct"),
      icon: AlertTriangle,
      content: [
        t("Les comportements suivants sont interdits sur la plateforme AURA :", "The following behaviors are prohibited on the AURA platform:"),
        t("Tentative de compromettre l'intégrité des examens (partage de questions réelles, tricherie, falsification de résultats).", "Attempting to compromise exam integrity (sharing real questions, cheating, falsifying results)."),
        t("Publication de contenu illicite, haineux, harcelant, diffamatoire ou portant atteinte à la vie privée d'autrui.", "Publishing unlawful, hateful, harassing, defamatory content or content that infringes on others' privacy."),
        t("Ingénierie inverse, extraction massive (scraping), ou utilisation des services AURA pour créer des jeux de données ou modèles concurrents.", "Reverse engineering, scraping, or using AURA services to create competing datasets or models."),
        t("Création de comptes multiples pour contourner les limitations du plan gratuit ou les sanctions de modération.", "Creating multiple accounts to circumvent free plan limitations or moderation sanctions."),
        t("Utilisation de bots, scripts automatisés ou outils tiers pour interagir avec la plateforme sans autorisation.", "Using bots, automated scripts, or third-party tools to interact with the platform without authorization."),
      ]
    },
    {
      id: "termination",
      title: t("Résiliation", "Termination"),
      icon: UserMinus,
      content: [
        t("AURA se réserve le droit de suspendre ou de résilier l'accès à la plateforme en cas de violation des présentes CGU. La suspension peut être temporaire (avertissement) ou permanente selon la gravité de l'infraction.", "AURA reserves the right to suspend or terminate platform access in case of violation of these Terms. Suspension may be temporary (warning) or permanent depending on the severity of the violation."),
        t("Vous pouvez supprimer votre compte à tout moment depuis les paramètres de votre profil. La suppression entraîne l'effacement de toutes vos données personnelles dans un délai de 30 jours, conformément à notre Politique de Confidentialité.", "You can delete your account at any time from your profile settings. Deletion results in erasure of all your personal data within 30 days, in accordance with our Privacy Policy."),
        t("Les abonnements actifs au moment de la suppression ne feront pas l'objet d'un remboursement sauf disposition contraire de la législation locale.", "Active subscriptions at the time of deletion will not be refunded unless local legislation provides otherwise."),
      ]
    },
    {
      id: "disclaimers",
      title: t("Avertissement & Responsabilité", "Disclaimers & Liability"),
      icon: Scale,
      content: [
        t("La plateforme AURA est fournie « en l'état » et « selon disponibilité ». Dans la mesure permise par la loi, AURA décline toute garantie, expresse ou implicite, notamment les garanties de qualité marchande ou d'adéquation à un usage particulier.", "The AURA platform is provided \"as is\" and \"as available\". To the maximum extent permitted by law, AURA disclaims all warranties, express or implied, including warranties of merchantability or fitness for a particular purpose."),
        t("Les scores et feedback générés par l'IA sont à titre indicatif et ne garantissent pas les résultats lors des examens officiels TCF, TEF ou autres certifications.", "Scores and AI-generated feedback are for guidance purposes and do not guarantee results on official TCF, TEF, or other certification exams."),
        t("AURA ne saurait être tenue responsable des dommages indirects, consécutifs, exemplaires ou punitifs résultant de l'utilisation ou de l'impossibilité d'utiliser la plateforme.", "AURA shall not be liable for indirect, consequential, exemplary, or punitive damages resulting from use or inability to use the platform."),
      ]
    },
    {
      id: "law",
      title: t("Droit Applicable & Litiges", "Governing Law & Disputes"),
      icon: Gavel,
      content: [
        t("Les présentes CGU sont régies par les lois de la République du Cameroun. Pour les utilisateurs internationaux, les dispositions locales impératives de leur pays de résidence s'appliquent concurremment.", "These Terms are governed by the laws of the Republic of Cameroon. For international users, mandatory local provisions of their country of residence apply concurrently."),
        t("Tout litige relatif à l'interprétation ou à l'exécution des présentes CGU sera soumis en premier lieu à une tentative de médiation amiable. À défaut de résolution, les tribunaux compétents de la juridiction du siège social d'AURA seront saisis.", "Any dispute relating to the interpretation or execution of these Terms will first be submitted to an amicable mediation attempt. Failing resolution, the competent courts of AURA's registered office jurisdiction will hear the case."),
      ]
    },
    {
      id: "changes",
      title: t("Modifications des CGU", "Changes to Terms"),
      icon: FileText,
      content: [
        t("AURA se réserve le droit de modifier les présentes CGU pour refléter les évolutions du produit, les exigences légales ou réglementaires, ou les retours de la communauté.", "AURA reserves the right to modify these Terms to reflect product developments, legal or regulatory requirements, or community feedback."),
        t("Les modifications substantielles seront communiquées par notification dans l'application et par e-mail au moins 30 jours avant leur entrée en vigueur. L'utilisation continue de la plateforme après cette date constitue une acceptation des conditions modifiées.", "Substantial changes will be communicated by in-app notification and email at least 30 days before they take effect. Continued use of the platform after that date constitutes acceptance of the modified terms."),
      ]
    },
    {
      id: "contact",
      title: t("Contact", "Contact"),
      icon: Globe,
      content: [
        t("Pour toute question relative aux présentes Conditions Générales d'Utilisation, veuillez nous contacter :", "For any questions regarding these Terms and Conditions, please contact us:"),
        t("**Service juridique** : legal@aura.cm", "**Legal Department**: legal@aura.cm"),
        t("**Support général** : contact@aura.cm", "**General Support**: contact@aura.cm"),
        t("Date d'entrée en vigueur : 1er février 2026", "Effective date: February 1, 2026"),
      ]
    },
  ]

  /* Handle active section tracking on scroll */
  useEffect(() => {
    const handleScroll = () => {
      const sectionIds = ["intro", "eligibility", "services", "content-ip", "ai-feedback", "subscriptions", "marketplace-rules", "community", "prohibited", "termination", "disclaimers", "law", "changes", "contact"]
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
          HERO — Zuyd dark hero
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative min-h-[60vh] flex items-end overflow-hidden bg-gray-950 pt-[140px] md:pt-[160px]">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=2070&auto=format&fit=crop"
            alt={t("Juridique et conditions", "Legal and terms")}
            fill className="object-cover opacity-15" priority sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-950/90 via-gray-950/60 to-gray-950/70" />
        </div>

        {/* Zuyd shapes */}
        <motion.div className="absolute top-32 right-20 w-16 h-16 bg-emerald-500/20 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.5 }} />
        <motion.div className="absolute bottom-40 right-12 w-10 h-10 bg-white/5 hidden lg:block"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.7 }} />

        <div className="relative z-10 container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 pb-16 md:pb-20">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}>

            {/* Breadcrumb */}
            <nav className="mb-8" aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-sm text-white/50">
                <li><Link href="/welcome" className="hover:text-emerald-400 transition-colors">{t("Accueil", "Home")}</Link></li>
                <li><span>/</span></li>
                <li className="text-white font-medium">{t("Conditions", "Terms")}</li>
              </ol>
            </nav>

            <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-6">
              {t("Juridique", "Legal")}
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[3.5rem] font-bold text-white leading-[1.1] tracking-[-0.02em] mb-6 max-w-3xl">
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.1 }} className="block">
                  {t("Conditions Générales", "Terms and")}
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span initial={{ y: "100%" }} animate={{ y: 0 }}
                  transition={{ duration: 0.7, ease: [0.33, 1, 0.68, 1], delay: 0.2 }} className="block text-emerald-400">
                  {t("d'Utilisation", "Conditions")}
                </motion.span>
              </span>
            </h1>
            <p className="text-lg text-white/60 max-w-2xl leading-relaxed mb-6">
              {t(
                "Des conditions claires et transparentes pour une plateforme éducative intégrant l'adaptativité psychométrique, des simulations fidèles aux examens TCF/TEF et un feedback IA explicable.",
                "Clear and transparent terms for an educational platform integrating psychometric adaptivity, TCF/TEF-faithful exam simulations, and explainable AI feedback."
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-sm">
                <Scale className="h-4 w-4" /> {t("Conforme RGPD", "GDPR Compliant")}
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 text-white/60 text-sm">
                <FileText className="h-4 w-4" /> {t("Version : 1 février 2026", "Version: February 1, 2026")}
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
              <span className="inline-block px-3 py-1 bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider mb-5">
                {t("Cadre juridique", "Legal Framework")}
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white leading-[1.1] tracking-[-0.02em] mb-6">
                {t("Des conditions pensées pour vous", "Terms Designed for You")}
              </h2>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-base md:text-lg mb-6">
                {t(
                  "Nos conditions sont rédigées dans un langage clair et accessible. Nous croyons que chaque utilisateur mérite de comprendre exactement comment fonctionne la plateforme, quels sont ses droits et quelles sont nos responsabilités.",
                  "Our terms are written in clear, accessible language. We believe every user deserves to understand exactly how the platform works, what their rights are, and what our responsibilities are."
                )}
              </p>
              <div className="border-l-4 border-emerald-500 pl-6 py-2">
                <p className="text-lg font-bold text-gray-900 dark:text-white italic">
                  {t("« La transparence est le fondement de la confiance »", "\"Transparency Is the Foundation of Trust\"")}
                </p>
              </div>
            </ScrollReveal>
            <ScrollReveal direction="right" delay={0.15}>
              <div className="relative">
                <ZuydShapes variant={3} />
                <div className="relative z-10 overflow-hidden">
                  <Image
                    src="https://images.unsplash.com/photo-1450101499163-c8848c66ca85?q=80&w=800&auto=format&fit=crop"
                    alt={t("Document juridique", "Legal document")}
                    width={700} height={500}
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          MAIN CONTENT — Sidebar TOC + Article (Zuyd content-section)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="relative py-16 md:py-24">
        {/* Background geometric shapes */}
        <motion.div className="absolute top-20 right-[5%] w-24 h-24 bg-emerald-500/5 dark:bg-emerald-500/10 hidden lg:block"
          initial={{ opacity: 0 }} whileInView={{ opacity: 1 }}
          viewport={{ once: true }} transition={{ duration: 1 }} />
        <motion.div className="absolute bottom-40 left-[3%] w-16 h-16 bg-black/5 dark:bg-white/5 rounded-full hidden lg:block"
          initial={{ opacity: 0, scale: 0 }} whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.3 }} />
        <div className="container mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-12 lg:gap-16">
            {/* Sticky Sidebar — TOC */}
            <aside className="lg:sticky lg:top-40 h-max">
              <div className="border border-gray-200 dark:border-gray-700/50 bg-white dark:bg-gray-800/60 p-6">
                <h3 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                  <Scale className="h-4 w-4 text-emerald-500" />
                  {t("Sommaire", "Table of Contents")}
                </h3>
                <nav className="space-y-1 max-h-[60vh] overflow-y-auto">
                  {sections.map((s) => (
                    <a key={s.id} href={`#${s.id}`}
                      className={`flex items-center justify-between px-3 py-2 text-sm transition-all duration-200 ${activeSection === s.id ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-medium border-l-[3px] border-emerald-500" : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800/50 border-l-[3px] border-transparent"}`}>
                      <span className="truncate">{s.title}</span>
                      <ChevronRight className="h-3 w-3 flex-shrink-0" />
                    </a>
                  ))}
                </nav>

                <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700/50">
                  <p className="font-semibold text-xs text-gray-900 dark:text-white mb-3">{t("Documents connexes", "Related Documents")}</p>
                  <div className="space-y-2 text-sm">
                    <Link href="/confidentiality" className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 hover:underline">
                      <ChevronRight className="h-3 w-3" /> {t("Politique de confidentialité", "Privacy Policy")}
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
              <div className="space-y-10">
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
                  <Scale className="h-10 w-10 text-emerald-500 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-white mb-3">{t("Conditions acceptées", "Terms Accepted")}</h3>
                  <p className="text-white/60 text-sm leading-relaxed max-w-xl mx-auto mb-6">
                    {t(
                      "En utilisant AURA, vous confirmez avoir lu, compris et accepté les présentes Conditions Générales d'Utilisation.",
                      "By using AURA, you confirm that you have read, understood, and accepted these Terms and Conditions."
                    )}
                  </p>
                  <div className="flex items-center justify-center gap-6 text-xs text-white/40">
                    <Link href="/confidentiality" className="hover:text-emerald-400 transition-colors">{t("Confidentialité", "Privacy")}</Link>
                    <span>·</span>
                    <Link href="/apropos" className="hover:text-emerald-400 transition-colors">{t("À propos", "About")}</Link>
                    <span>·</span>
                    <span>{t("Version 1.0 — Février 2026", "Version 1.0 — February 2026")}</span>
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

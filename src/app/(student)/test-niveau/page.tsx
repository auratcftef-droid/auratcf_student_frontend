"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import PageShell from "@/components/page-shell"
import { useLang } from "@/components/language-provider"
import { ArrowRight, ChevronRight, Sparkles } from "lucide-react"

export default function TestNiveauPage() {
  const router = useRouter()
  const { lang } = useLang()
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en)

  // NOTE: This route should not be a primary page UX.
  // The "Test de niveau" entry point is the SiteHeader hover dropdown.
  // Keep this route as a safe fallback for direct URL access.
  useEffect(() => {
    router.replace("/tests")
  }, [router])

  const items = useMemo(() => ([
    {
      id: "voice",
      title: t("SIMULATION VOCALE", "VOICE SIMULATION"),
      href: "/simulation-vocale",
      oneLiner: t(
        "Testez votre niveau à l’oral (fluidité, grammaire, prononciation) en conditions TCF/TEF.",
        "Test your speaking level (fluency, grammar, pronunciation) in TCF/TEF conditions."
      ),
      detailTitle: t("Simulation vocale", "Voice simulation"),
      detailBody: t(
        "Une session guidée + un score CECR pour repérer rapidement vos points forts et vos priorités d’entraînement.",
        "A guided session + a CEFR score to quickly spot strengths and training priorities."
      ),
      bullets: [
        t("Modes : TCF / TEF / DELF", "Modes: TCF / TEF / DELF"),
        t("Feedback détaillé après la session", "Detailed feedback after the session"),
        t("Idéal pour estimer votre niveau oral", "Best to estimate your speaking level"),
      ],
      accent: "bg-[#2ECC71]",
    },
    {
      id: "immigration",
      title: t("SIMULATION IMMIGRATION", "IMMIGRATION SIMULATION"),
      href: "/immigration-simulations",
      oneLiner: t(
        "Évaluez votre niveau en contexte : entretien d’immigration réaliste + rapport final.",
        "Evaluate your level in context: realistic immigration interview + final report."
      ),
      detailTitle: t("Simulation immigration", "Immigration simulation"),
      detailBody: t(
        "Préparez vos réponses, votre clarté et votre crédibilité (France / Canada / Belgique) avec une difficulté ajustable.",
        "Practice clarity and credibility (France / Canada / Belgium) with adjustable difficulty."
      ),
      bullets: [
        t("Destinations : FR / CA / BE", "Destinations: FR / CA / BE"),
        t("Difficulté : bienveillant → strict", "Difficulty: lenient → strict"),
        t("Score + feedback IA", "Score + AI feedback"),
      ],
      accent: "bg-emerald-400",
    },
    {
      id: "tcftef",
      title: t("SIMULATION TCF/TEF", "TCF/TEF SIMULATION"),
      href: "/tcf-tef-simulation",
      oneLiner: t(
        "Confirmez votre niveau avec des épreuves types chronométrées, proches de l’examen.",
        "Confirm your level with timed mock tests close to the real exam."
      ),
      detailTitle: t("Simulation TCF/TEF", "TCF/TEF simulation"),
      detailBody: t(
        "Des épreuves et simulations complètes pour valider votre niveau et mesurer vos progrès avec régularité.",
        "Mock tests and full simulations to validate your level and track progress consistently."
      ),
      bullets: [
        t("Épreuves types + simulations complètes", "Mock tests + full simulations"),
        t("Filtres par niveau et catégorie", "Filters by level and category"),
        t("Parfait pour valider votre niveau", "Perfect to validate your level"),
      ],
      accent: "bg-black",
    },
  ]), [lang])

  const [activeId, setActiveId] = useState(items[0]?.id ?? "voice")
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    // Keep activeId valid when language changes.
    if (!items.some(i => i.id === activeId)) setActiveId(items[0]?.id ?? "voice")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  const activeItem = items.find(i => i.id === activeId) ?? items[0]

  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 180)
  }

  const cancelClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = null
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        {/* Intro */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-8 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-4 w-4" />
              {t("TEST DE NIVEAU", "PLACEMENT TEST")}
            </div>
            <h1 className="mt-4 text-3xl md:text-5xl font-black tracking-tight text-black dark:text-white">
              {t("Mesurer votre niveau, puis progresser plus vite.", "Measure your level, then improve faster.")}
            </h1>
            <p className="mt-4 text-base md:text-lg text-gray-700 dark:text-gray-300 leading-relaxed">
              {t(
                "L’objectif est simple : identifier votre niveau (CECR) et choisir la bonne stratégie. Les simulations ci-dessous vous mettent dans des conditions réelles (oral + entretien) pour voir où vous en êtes et quoi travailler en priorité.",
                "The goal is simple: identify your CEFR level and choose the right strategy. The simulations below put you in real conditions (speaking + interview) to show where you are and what to improve first."
              )}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => router.push("/tests")}
              className="rounded-full px-5 py-2.5 text-sm font-semibold bg-black text-white hover:bg-black/90 transition-colors"
            >
              {t("Voir les tests", "See tests")}
            </button>
            <button
              onClick={() => router.push("/tcf-tef-simulation")}
              className="rounded-full px-5 py-2.5 text-sm font-semibold bg-emerald-500 text-black hover:bg-emerald-400 transition-colors"
            >
              {t("Commencer une simulation", "Start a simulation")}
            </button>
          </div>
        </div>

        {/* Zuyd-like section (persistent drop panel) */}
        <section
          aria-labelledby="simulations-title"
          className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-black/20 overflow-hidden"
          ref={containerRef}
          onMouseEnter={() => {
            cancelClose()
            setOpen(true)
          }}
          onMouseLeave={() => {
            scheduleClose()
          }}
        >
          {/* Top row: 3 columns + Direct to */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
            <div className="lg:col-span-9 p-6 md:p-10">
              <h2 id="simulations-title" className="text-xl md:text-2xl font-black text-black dark:text-white">
                {t("Choisir une simulation", "Choose a simulation")}
              </h2>
              <p className="mt-2 text-sm md:text-base text-gray-700 dark:text-gray-300 max-w-3xl">
                {t(
                  "Survolez ou appuyez sur un bloc pour afficher le panneau. Le panneau reste ouvert tant que votre souris est dedans.",
                  "Hover or press a block to open the panel. The panel stays open while your cursor is inside."
                )}
              </p>

              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-10">
                {items.map((item) => {
                  const isActive = item.id === activeId
                  return (
                    <div
                      key={item.id}
                      className="relative"
                      onMouseEnter={() => {
                        cancelClose()
                        setActiveId(item.id)
                        setOpen(true)
                      }}
                      onFocus={() => {
                        cancelClose()
                        setActiveId(item.id)
                        setOpen(true)
                      }}
                      onClick={(e) => {
                        // Clicking anywhere on the block should open and keep the panel.
                        // The title link still navigates normally.
                        const target = e.target as HTMLElement
                        if (target.closest("a")) return
                        setActiveId(item.id)
                        setOpen(true)
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={item.title}
                    >
                      {/* Keep the loading line visible while panel is open AND this item is active */}
                      <div className={`absolute -top-3 left-0 right-0 h-0.5 transition-opacity duration-200 ${open && isActive ? "opacity-100" : "opacity-0"}`}>
                        <div className={`h-full w-full ${item.accent} animate-[zuydLoad_1.25s_ease-in-out_infinite] origin-left`} />
                      </div>

                      <div className="text-[15px] font-black text-black dark:text-white">
                        <Link href={item.href} className="hover:underline underline-offset-4">
                          {item.title}
                        </Link>
                      </div>
                      <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                        {item.oneLiner}
                      </p>
                    </div>
                  )
                })}
              </div>

              {/* Drop panel (shared) */}
              <div
                className={`mt-10 overflow-hidden transition-[max-height,opacity,transform] duration-300 ease-out ${
                  open ? "max-h-[520px] opacity-100 translate-y-0" : "max-h-0 opacity-0 -translate-y-2"
                }`}
                onMouseEnter={() => cancelClose()}
                onMouseLeave={() => scheduleClose()}
              >
                <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5">
                  {/* Persistent loading line (stays visible while open) */}
                  <div className="h-1 overflow-hidden">
                    <div className={`h-full w-full ${activeItem.accent} animate-[zuydLoad_1.25s_ease-in-out_infinite] origin-left`} />
                  </div>

                  <div className="p-5 md:p-6">
                    <div className="flex items-start justify-between gap-6">
                      <div className="min-w-0">
                        <div className="text-sm font-black text-black dark:text-white">
                          {activeItem.detailTitle}
                        </div>
                        <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 leading-relaxed max-w-2xl">
                          {activeItem.detailBody}
                        </p>
                      </div>

                      <Link
                        href={activeItem.href}
                        className="shrink-0 inline-flex items-center gap-2 rounded-full bg-black text-white hover:bg-black/90 px-4 py-2 text-sm font-semibold transition-colors"
                      >
                        {t("Ouvrir", "Open")}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                      {activeItem.bullets.map((b) => (
                        <div key={b} className="text-sm text-gray-700 dark:text-gray-300">
                          • {b}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Direct to (ONLY 2 links, green) */}
            <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-black/10 dark:border-white/10 p-6 md:p-10">
              <p className="text-sm font-black text-[#2ECC71]">{t("Direct to", "Direct to")}</p>

              <div className="mt-4 space-y-4">
                <Link
                  href="/simulation-vocale"
                  className="flex items-center gap-2 text-sm text-black dark:text-white hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                >
                  <ChevronRight className="h-4 w-4 text-[#2ECC71]" />
                  <span className="font-semibold">{t("Simulation vocale", "Voice simulation")}</span>
                </Link>
                <p className="text-xs text-gray-600 dark:text-gray-400 -mt-3 pl-6">
                  {t("Route: /simulation-vocale", "Route: /simulation-vocale")}
                </p>

                <Link
                  href="/immigration-simulations"
                  className="flex items-center gap-2 text-sm text-black dark:text-white hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                >
                  <ChevronRight className="h-4 w-4 text-[#2ECC71]" />
                  <span className="font-semibold">{t("Simulation immigration", "Immigration simulation")}</span>
                </Link>
                <p className="text-xs text-gray-600 dark:text-gray-400 -mt-3 pl-6">
                  {t("Route: /immigration-simulations", "Route: /immigration-simulations")}
                </p>
              </div>
            </aside>
          </div>
        </section>

        <div className="mt-10 flex items-center justify-end">
          <Link
            href="/test-niveau/simulations?tier=gratuit&level=A1-A2"
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold bg-black text-white hover:bg-black/90 transition-colors"
          >
            {t("Voir toutes les simulations", "Browse all simulations")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <style jsx global>{`
        @keyframes shimmer {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        @keyframes zuydLoad {
          0% { transform: scaleX(0.08); opacity: .65; }
          45% { transform: scaleX(1); opacity: 1; }
          100% { transform: scaleX(0.18); opacity: .65; }
        }
      `}</style>
    </PageShell>
  )
}

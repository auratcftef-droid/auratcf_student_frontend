"use client"

import React, { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Home, Moon, Search, Sun, UserRound, AlignJustify, Globe, BookOpen, Target, Video, Wifi, Heart, Trophy, CreditCard, User, MessageCircle, FileText, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useTheme } from "@/components/theme-provider"
import { useLang } from "./language-provider"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { useSession } from "@/components/use-session"
import NotificationIndicator from "@/components/notification-indicator"
import { useMessagingRoute } from "@/hooks/useMessagingRoute"
import AuraLogo from "@/components/aura-logo"

const SiteHeader = React.memo(function SiteHeader() {
  const { theme, setTheme } = useTheme()
  const { lang, setLang, t } = useLang()
  const [searchOpen, setSearchOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { isAuthenticated, logout } = useSession()
  const { getMessagingRoute } = useMessagingRoute()

  const [scrolled, setScrolled] = useState(false)

  // Prevent hydration mismatch for theme
  useEffect(() => {
    setMounted(true)
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const linksBefore = useMemo(() => [
    { href: "/home", label: t("Accueil", "Home"), icon: Home },
    { href: "/cours", label: t("nav.courses"), icon: BookOpen },
    { href: "/tests", label: t("nav.tests"), icon: Target },
  ], [t])

  const linksAfter = useMemo(() => [
    { href: "/live", label: t("nav.live"), icon: Video },
    { href: "/quoi-de-neuf", label: t("Actualités", "News"), icon: Wifi },
    { href: "/profil", label: t("Mon Profil", "My Profile"), icon: User },
  ], [t])

  const secondaryLinks = useMemo(() => [
    { href: "/favoris", label: t("nav.favorites"), icon: Heart },
    { href: "/achievements", label: t("nav.achievements"), icon: Trophy },
    { href: "/avantages-pro", label: t("Live 1 on 1", "Live 1 on 1"), icon: Video },
    { href: "/abonnement", label: "Abonnement", icon: CreditCard },
  ], [t])

  const isActive = useCallback((href: string) => pathname === href, [pathname])

  const cycleTheme = useCallback(() => {
    if (theme === "dark") {
      setTheme("light")
    } else {
      setTheme("dark")
    }
  }, [theme, setTheme])

  const getThemeIcon = useMemo(() => {
    return theme === "light" ? (
      <Sun className="h-5 w-5 transition-transform duration-200" />
    ) : (
      <Moon className="h-5 w-5 transition-transform duration-200" />
    )
  }, [theme])

  return (
    <header className={`sticky top-0 z-50 w-full border-b border-gray-200/50 dark:border-gray-800/30 transition-all duration-300 shadow-sm ${scrolled ? "bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm" : "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:py-2"}`}>
      {/* Keep header sizing stable on scroll; only the background/backdrop changes. */}
      <div className="mx-auto max-w-[1800px] px-3 sm:px-4 md:px-8 xl:px-12 flex items-center justify-between transition-all duration-300 h-[72px] md:h-[110px]">
        {/* Brand - Home Button */}
        <Link
          href="/home"
          className="flex items-center hover:opacity-80 transition-opacity flex-shrink-0 h-full lg:-ml-24 xl:-ml-32"
          aria-label="Accueil"
        >
          <AuraLogo
            className="transition-all duration-300 w-auto object-contain h-[62px] max-w-[176px] md:h-[143px] md:max-w-[416px]"
            width={600}
            height={180}
            priority={true}
            variant="auto"
          />
        </Link>

        {/* Desktop nav - Shifted left */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-10 lg:gap-14 text-sm lg:text-base font-medium flex-1 justify-start ml-16 lg:ml-24 xl:ml-32 max-w-7xl">
          {linksBefore.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative py-2 group text-slate-900 dark:text-white transition-colors duration-300 hover:text-emerald-600 dark:hover:text-emerald-400`}
              prefetch={true}
            >
              <span className="flex items-center gap-2">
                <l.icon className="h-4 w-4" />
                {l.label}
              </span>
              <span className={`absolute bottom-0 left-0 h-[3px] bg-emerald-600 transition-all duration-300 ease-out ${isActive(l.href) ? 'w-full' : 'w-0 group-hover:w-full'}`} />
            </Link>
          ))}

          {/* Test de niveau: hover dropdown (no click navigation) */}
          <HoverCard openDelay={150} closeDelay={100}>
            <HoverCardTrigger asChild>
              <button
                type="button"
                className="relative py-2 group text-slate-900 dark:text-white transition-colors duration-300 hover:text-emerald-600 dark:hover:text-emerald-400"
                aria-label={t("Test de niveau", "Placement Test")}
              >
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {t("Test de niveau", "Placement Test")}
                </span>
                <span className="absolute bottom-0 left-0 h-[3px] bg-emerald-600 transition-all duration-300 ease-out w-0 group-hover:w-full" />
              </button>
            </HoverCardTrigger>
	            <HoverCardContent
	              align="start"
	              alignOffset={-120}
	              side="bottom"
	              className="w-[900px] max-w-[95vw] p-0 max-h-[80vh] overflow-auto rounded-xl border border-black/10 dark:border-white/10 shadow-xl"
	            >
              <div className="bg-white dark:bg-[#0b0f0d]">
                {/* Top loading line */}
                <div className="relative h-1 bg-emerald-600/15 overflow-hidden">
                  <div className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-[shimmer_1.25s_linear_infinite]" />
                </div>

                <div className="grid grid-cols-3 divide-x divide-gray-200/60 dark:divide-gray-700/40">
                  {/* Column 1: Voice */}
                  <div className="p-5">
                    <p className="text-sm font-black text-emerald-600 uppercase tracking-wide">
                      {t("Simulation vocale", "Voice simulation")}
                    </p>
                    <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                      {t(
                        "Testez votre niveau à l’oral (fluidité, grammaire, prononciation) en conditions TCF/TEF.",
                        "Test your speaking level (fluency, grammar, pronunciation) in real TCF/TEF conditions."
                      )}
                    </p>
                    <div className="mt-3 pt-3 border-t border-gray-200/50 dark:border-gray-700/30">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                        {t("Accès Direct", "Direct")}
                      </p>
                      <div className="mt-2 space-y-1">
                        <DirectLink href="/simulation-vocale" label={t("Tableau de bord", "Dashboard")} />
                        <DirectLink href="/simulation-vocale/booking" label={t("Réserver", "Book")} />
                        <DirectLink href="/simulation-vocale/results" label={t("Résultats", "Results")} />
                        <DirectLink href="/simulation-vocale/usage" label={t("Guide d’utilisation", "How it works")} />
                        <DirectLink href="/simulation-vocale/voice" label={t("Voix & agents", "Voices & agents")} />
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Immigration */}
                  <div className="p-5">
                    <p className="text-sm font-black text-emerald-600 uppercase tracking-wide">
                      {t("Simulation immigration", "Immigration simulation")}
                    </p>
                    <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                      {t(
                        "Évaluez votre niveau en contexte : entretien d’immigration réaliste + rapport final.",
                        "Assess your level in context: a realistic immigration interview + final report."
                      )}
                    </p>
                    <div className="mt-3 pt-3 border-t border-gray-200/50 dark:border-gray-700/30">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                        {t("Accès Direct", "Direct")}
                      </p>
	                      <div className="mt-2 space-y-1">
	                        <DirectLink href="/immigration-simulations" label={t("Tableau de bord", "Dashboard")} />
	                        <DirectLink href="/immigration-simulations/booking" label={t("Réserver", "Book")} />
	                        <DirectLink href="/immigration-simulations/documents" label={t("Documents", "Documents")} />
	                        <DirectLink href="/immigration-simulations/results" label={t("Résultats", "Results")} />
	                        <DirectLink href="/immigration-simulations/usage" label={t("Guide d’utilisation", "How it works")} />
	                        <DirectLink href="/immigration-simulations/voice" label={t("Voix & agents", "Voices & agents")} />
	                      </div>
	                    </div>
	                  </div>

                  {/* Column 3: TCF/TEF */}
                  <div className="p-5">
                    <p className="text-sm font-black text-emerald-600 uppercase tracking-wide">
                      {t("Simulation TCF/TEF", "TCF/TEF simulation")}
                    </p>
                    <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                      {t(
                        "Confirmez votre niveau avec des épreuves types chronométrées, proches de l’examen.",
                        "Confirm your level with timed mock tests, close to the real exam format."
                      )}
                    </p>
                    <div className="mt-3 pt-3 border-t border-gray-200/50 dark:border-gray-700/30">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                        {t("Accès Direct", "Direct")}
                      </p>
                      <div className="mt-2 space-y-1">
                        <DirectLink href="/tcf-tef-simulation" label={t("Simulation TCF/TEF", "TCF/TEF Simulation")} bold />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </HoverCardContent>
          </HoverCard>

          {linksAfter.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative py-2 group text-slate-900 dark:text-white transition-colors duration-300 hover:text-emerald-600 dark:hover:text-emerald-400`}
              prefetch={true}
            >
              <span className="flex items-center gap-2">
                <l.icon className="h-4 w-4" />
                {l.label}
              </span>
              <span className={`absolute bottom-0 left-0 h-[3px] bg-emerald-600 transition-all duration-300 ease-out ${isActive(l.href) ? 'w-full' : 'w-0 group-hover:w-full'}`} />
            </Link>
          ))}
        </nav>

        {/* Right controls - Restored original order */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Menu (mobile + secondaire desktop) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu" className="rounded-full">
                <AlignJustify className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {[...linksBefore, ...linksAfter, ...secondaryLinks].map((l) => (
                <DropdownMenuItem key={l.href} asChild>
                  <Link href={l.href} className={`flex items-center gap-2 ${isActive(l.href) ? "bg-accent" : ""}`}>
                    <l.icon className="h-4 w-4" />
                    {l.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Search */}
          <div className="relative hidden sm:block">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search"
              onClick={() => setSearchOpen((v) => !v)}
              className="rounded-full"
            >
              <Search className="h-5 w-5" />
            </Button>
            {searchOpen && (
              <div className="absolute right-0 top-12 w-72 p-3 rounded-2xl border border-gray-200/50 dark:border-gray-800/50 bg-background/95 backdrop-blur-md shadow-xl">
                <Input
                  placeholder={lang === "fr" ? "Rechercher..." : "Search..."}
                  autoFocus
                  onBlur={() => setSearchOpen(false)}
                  className="h-11 rounded-xl bg-background/50 dark:bg-background/50 border-gray-200/50 dark:border-gray-700/50"
                />
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center border border-[#2ECC71]/30 dark:border-[#2ECC71]/30 rounded-full overflow-hidden bg-transparent backdrop-blur-sm p-1 gap-1">
            <button
              aria-label="French"
              className={`px-3 py-1.5 text-xs transition-all flex items-center gap-1 rounded-full ${lang === "fr"
                ? "bg-[#2ECC71] text-white dark:text-white font-medium shadow-sm"
                : "hover:bg-[#2ECC71]/10 text-foreground dark:text-foreground"
                }`}
              onClick={() => setLang("fr")}
            >
              <Globe className="h-3 w-3" />
              FR
            </button>
            <button
              aria-label="English"
              className={`px-3 py-1.5 text-xs transition-all flex items-center gap-1 rounded-full ${lang === "en"
                ? "bg-[#2ECC71] text-white dark:text-white font-medium shadow-sm"
                : "hover:bg-[#2ECC71]/10 text-foreground dark:text-foreground"
                }`}
              onClick={() => setLang("en")}
            >
              <Globe className="h-3 w-3" />
              EN
            </button>
          </div>

          {/* Blurred capsule for quick actions */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-full bg-transparent backdrop-blur-sm border border-gray-200/30 dark:border-gray-800/30 shadow-sm">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Switch theme (current: ${theme})`}
              onClick={cycleTheme}
              className="rounded-full"
              disabled={!mounted}
            >
              {mounted && getThemeIcon}
            </Button>

            {isAuthenticated && (
              <>
                <NotificationIndicator type="notifications" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push(getMessagingRoute())}
                  className="relative h-9 w-9 p-0"
                >
                  <MessageCircle className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>

          {/* Auth buttons / Logout */}
          {isAuthenticated ? (
            <div className="flex items-center">
              <Button
                className="h-9 bg-[#2ECC71] hover:bg-[#2ECC71]/90 text-black font-medium"
                onClick={async () => {
                  try {
                    await logout()
                    router.replace("/connexion")
                  } catch (error) {
                    console.error('Logout error:', error)
                    // Still redirect even if logout fails
                    router.replace("/connexion")
                  }
                }}
              >
                {lang === "fr" ? "Déconnexion" : "Logout"}
              </Button>
            </div>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-2">
                <Link href="/connexion">
                  <Button variant="outline" className="h-9 bg-transparent">
                    {t("auth.login")}
                  </Button>
                </Link>
                <Link href="/inscription">
                  <Button className="h-9 bg-[#2ECC71] hover:bg-[#2ECC71]/90 text-black">{t("auth.signup")}</Button>
                </Link>
              </div>
              <Link href="/connexion" className="sm:hidden" aria-label="Account">
                <Button variant="ghost" size="icon" className="rounded-full">
                  <UserRound className="h-5 w-5" />
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>

    </header>
  )
})

function DirectLink({ href, label, bold }: { href: string; label: string; bold?: boolean }) {
  return (
    <Link
      href={href}
      className={`group/link flex items-center py-0.5 text-[13px] ${bold ? 'font-semibold text-black dark:text-white' : 'text-gray-700 dark:text-gray-300'} hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors`}
    >
      <span className="flex-1">{label}</span>
      <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all duration-200 text-emerald-600" />
    </Link>
  )
}

SiteHeader.displayName = 'SiteHeader'

export default SiteHeader

"use client"

import React, { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Bell, Home, Moon, Search, Sun, UserRound, AlignJustify, Globe, BookOpen, Target, Video, Wifi, Heart, Trophy, Download, CreditCard, User, MessageCircle, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useTheme } from "@/components/theme-provider"
import { useLang } from "./language-provider"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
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

  const links = useMemo(() => [
    { href: "/home", label: t("Accueil", "Home"), icon: Home },
    { href: "/cours", label: t("nav.courses"), icon: BookOpen },
    { href: "/tests", label: t("nav.tests"), icon: Target },
    { href: "/live", label: t("nav.live"), icon: Video },
    { href: "/test-niveau", label: t("Test de niveau", "Placement Test"), icon: FileText },
    { href: "/quoi-de-neuf", label: t("Actualités", "News"), icon: Wifi },
    { href: "/profil", label: t("Mon Profil", "My Profile"), icon: User },
  ], [t])

  const secondaryLinks = useMemo(() => [
    { href: "/favoris", label: t("nav.favorites"), icon: Heart },
    { href: "/achievements", label: t("nav.achievements"), icon: Trophy },
    { href: "/avantages-pro", label: t("Live 1 on 1", "Live 1 on 1"), icon: Video },
    { href: "/abonnement", label: "Abonnement", icon: CreditCard },
    { href: "/profil", label: "Profil", icon: User },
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
    <header className={`sticky top-0 z-50 w-full border-b border-gray-200/50 dark:border-gray-800/30 transition-all duration-300 shadow-sm ${scrolled ? "bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm" : "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 py-2"}`}>
      <div className={`mx-auto max-w-[1800px] px-3 sm:px-4 md:px-8 xl:px-12 flex items-center justify-between transition-all duration-300 ${scrolled ? "h-[64px] md:h-[80px]" : "h-[72px] md:h-[110px]"}`}>
        {/* Brand - Home Button */}
        <Link
          href="/home"
          className="flex items-center hover:opacity-80 transition-opacity flex-shrink-0 h-full lg:-ml-24 xl:-ml-32"
          aria-label="Accueil"
        >
          <AuraLogo
            className={`transition-all duration-300 w-auto object-contain ${scrolled ? "h-[68px] max-w-[195px] md:h-[156px] md:max-w-[442px]" : "h-[73px] max-w-[208px] md:h-[143px] md:max-w-[416px]"}`}
            width={600}
            height={180}
            priority={true}
            variant="auto"
          />
        </Link>

        {/* Desktop nav - Shifted left */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-10 lg:gap-14 text-sm lg:text-base font-medium flex-1 justify-start ml-16 lg:ml-24 xl:ml-32 max-w-7xl">
          {links.map((l) => (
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
              {[...links, ...secondaryLinks].map((l) => (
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

SiteHeader.displayName = 'SiteHeader'

export default SiteHeader

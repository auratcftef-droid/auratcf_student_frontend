// @ts-nocheck
"use client"

import React, { useState, useEffect, useMemo, useCallback } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Bell, Home, Moon, Search, Sun, UserRound, AlignJustify, Globe, BookOpen, Target, Video, Wifi, Heart, Trophy, Download, CreditCard, User, MessageCircle } from "lucide-react"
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

  // Prevent hydration mismatch for theme
  useEffect(() => {
    setMounted(true)
  }, [])

  const links = useMemo(() => [
    { href: "/home", label: t("Accueil", "Home"), icon: Home },
    { href: "/cours", label: t("nav.courses"), icon: BookOpen },
    { href: "/tests", label: t("nav.tests"), icon: Target },
    { href: "/live", label: t("nav.live"), icon: Video },
    { href: "/quoi-de-neuf", label: t("Actualités", "News"), icon: Wifi },
  ], [t])

  const secondaryLinks = useMemo(() => [
    { href: "/favoris", label: t("nav.favorites"), icon: Heart },
    { href: "/achievements", label: t("nav.achievements"), icon: Trophy },
    { href: "/download", label: t("nav.download"), icon: Download },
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
    <header className="sticky top-0 z-50 w-full border-b border-gray-200/50 dark:border-gray-800/30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 transition-transform duration-200 shadow-sm">
      <div className="mx-auto max-w-[1800px] px-0 sm:px-0 lg:px-0.5 h-[7rem] flex items-center justify-between">
        {/* Brand - Home Button */}
        <Link
          href="/home"
          className="flex items-center gap-3 hover:opacity-80 transition-opacity flex-shrink-0"
          aria-label="Accueil"
        >
          <AuraLogo className="h-64 w-auto drop-shadow-sm" width={1900} height={560} style={{ marginLeft: "-24px" }} />
        </Link>

        {/* Desktop nav - Centered */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-10 text-base font-semibold flex-1 justify-center max-w-4xl">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative px-5 py-2 rounded-full transition-all duration-200 focus:outline-none focus:ring-1 focus:ring-[#2ECC71]/20 dark:focus:ring-[#2ECC71]/30 flex items-center gap-2 ${isActive(l.href)
                  ? "font-semibold text-foreground shadow-sm"
                  : "text-foreground hover:text-foreground hover:bg-accent/50"
                }`}
              style={isActive(l.href) ? {
                backgroundColor: theme === 'dark' ? '#2ECC71' : 'transparent',
                color: theme === 'dark' ? 'white' : '#2ECC71'
              } : undefined}
              prefetch={true}
            >
              <l.icon className="h-4 w-4" />
              <span>{l.label}</span>
              {isActive(l.href) && (
                <div
                  className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 h-1 rounded-full"
                  style={{
                    backgroundColor: theme === 'dark' ? 'white' : '#2ECC71'
                  }}
                />
              )}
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

          <div className="hidden sm:flex items-center border border-[#2ECC71]/50 dark:border-[#2ECC71]/50 rounded-full overflow-hidden bg-transparent backdrop-blur-sm px-1">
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

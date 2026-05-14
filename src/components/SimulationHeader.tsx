'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getComprehensiveProfilePictureUrl } from '@/lib/utils/profilePicture';
import { useSharedData } from '@/components/shared-data-provider';
import { useLanguage } from '@/components/language-provider';
import { ArrowLeft, Mic, Globe } from 'lucide-react';
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface SimulationHeaderProps {
  currentPage?: 'dashboard' | 'booking' | 'results' | 'voice' | 'usage' | 'documents';
  type?: 'voice' | 'immigration';
}

export function SimulationHeader({ currentPage = 'dashboard', type = 'voice' }: SimulationHeaderProps) {
  const { userProfile } = useSharedData();
  const { lang } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadVisible, setLoadVisible] = useState(true);

  const t_ = (fr: string, en: string) => lang === 'fr' ? fr : en;

  // — Loading progress bar (simulates page load, like Zuyd site) —
  useEffect(() => {
    setLoadProgress(0);
    setLoadVisible(true);
    const steps = [30, 60, 80, 95, 100];
    const timers: NodeJS.Timeout[] = [];
    const delays = [80, 200, 400, 700, 900];
    steps.forEach((target, i) => {
      timers.push(setTimeout(() => setLoadProgress(target), delays[i]));
    });
    timers.push(setTimeout(() => setLoadVisible(false), 1100));
    return () => timers.forEach(clearTimeout);
  }, [pathname]);

  // — Scroll shadow —
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Profile picture
  const actualUser = (userProfile as any)?.user || userProfile;
  const dbProfileImage = actualUser?.profileImage || actualUser?.profilePicture;
  const profileImageUrl = dbProfileImage?.trim()
    ? (dbProfileImage.startsWith('http') || dbProfileImage.startsWith('//')
      ? dbProfileImage
      : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()}${dbProfileImage.startsWith('/') ? '' : '/'}${dbProfileImage}`)
    : getComprehensiveProfilePictureUrl(actualUser?.email || userProfile?.email || '', '');

  const userName = actualUser?.firstName && actualUser?.lastName
    ? `${actualUser.firstName} ${actualUser.lastName}`
    : actualUser?.name || userProfile?.name || '';
  const userEmail = actualUser?.email || userProfile?.email || '';
  const userInitials = userName
    ? userName.split(' ').map((n: string) => n.charAt(0)).join('').toUpperCase().slice(0, 2)
    : userEmail.charAt(0).toUpperCase() || 'U';

  // Active page detection
  const activePage = (() => {
    if (currentPage !== 'dashboard') return currentPage;
    if (type === 'immigration') {
      if (pathname?.includes('/booking')) return 'booking';
      if (pathname?.includes('/documents')) return 'documents';
      if (pathname?.includes('/results')) return 'results';
      if (pathname?.includes('/usage')) return 'usage';
      if (pathname?.includes('/voice')) return 'voice';
      return 'dashboard';
    } else {
      if (pathname?.includes('/booking')) return 'booking';
      if (pathname?.includes('/results')) return 'results';
      if (pathname?.includes('/usage')) return 'usage';
      if (pathname?.includes('/voice')) return 'voice';
      return 'dashboard';
    }
  })();

  // Navigation routes
  const voiceRoutes = [
    { href: '/simulation-vocale', label: t_('Tableau de bord', 'Dashboard'), page: 'dashboard' },
    { href: '/simulation-vocale/booking', label: t_('Réserver', 'Book'), page: 'booking' },
    { href: '/simulation-vocale/results', label: t_('Résultats', 'Results'), page: 'results' },
    { href: '/simulation-vocale/usage', label: t_('Utilisation', 'Usage'), page: 'usage' },
    { href: '/simulation-vocale/voice', label: t_('Voix', 'Voice'), page: 'voice' },
  ];

  const immigrationRoutes = [
    { href: '/immigration-simulations', label: t_('Tableau de bord', 'Dashboard'), page: 'dashboard' },
    { href: '/immigration-simulations/booking', label: t_('Réserver', 'Book'), page: 'booking' },
    { href: '/immigration-simulations/documents', label: t_('Documents', 'Documents'), page: 'documents' },
    { href: '/immigration-simulations/results', label: t_('Résultats', 'Results'), page: 'results' },
    { href: '/immigration-simulations/usage', label: t_('Utilisation', 'Usage'), page: 'usage' },
    { href: '/immigration-simulations/voice', label: t_('Voix', 'Voice'), page: 'voice' },
  ];

  const routes = type === 'immigration' ? immigrationRoutes : voiceRoutes;
  const homeHref = type === 'immigration' ? '/immigration-simulations' : '/simulation-vocale';

  return (
    <>
      {/* ── Loading Progress Bar (Zuyd style) ─────────────────────────── */}
      <div
        className="fixed top-0 left-0 right-0 z-[200] h-[3px] transition-opacity duration-300"
        style={{ opacity: loadVisible ? 1 : 0 }}
      >
        <div
          className="h-full bg-[#2ECC71] transition-all duration-300 ease-out"
          style={{ width: `${loadProgress}%` }}
        />
      </div>

      {/* ── Main Header Bar ───────────────────────────────────────────── */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 bg-white dark:bg-black transition-shadow duration-200 border-b border-black/10 dark:border-white/10 ${scrolled ? 'shadow-md' : ''
          }`}
        style={{ paddingTop: '3px' /* make room for progress bar */ }}
      >
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between gap-6">

          {/* LEFT — Back link + Brand */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <button
              onClick={() => router.push('/home')}
              className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-colors group"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span className="hidden sm:inline">AURA</span>
            </button>

            {/* Divider */}
            <span className="w-px h-5 bg-black/15 dark:bg-white/15" />

            {/* Section name */}
            <Link href={homeHref} className="flex items-center gap-2 group">
              <div className="flex items-center gap-1.5">
                {type === 'voice' ? (
                  /* Animated voice bars */
                  <div className="flex items-end gap-[2px] h-4">
                    {[12, 16, 20, 16, 12].map((h, i) => (
                      <span
                        key={i}
                        className="w-[3px] bg-[#2ECC71] inline-block"
                        style={{
                          height: `${h}px`,
                          animation: `zuyd-bar-pulse 1.2s ease-in-out ${i * 0.15}s infinite alternate`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <Globe className="w-4 h-4 text-[#2ECC71]" />
                )}
                <span className="font-bold text-sm tracking-tight text-black dark:text-white uppercase">
                  {type === 'immigration'
                    ? t_("Immigration", "Immigration")
                    : t_("Oral", "Oral")}
                </span>
              </div>
            </Link>
          </div>

          {/* CENTER — Navigation */}
          <nav className="hidden md:flex items-center gap-0 flex-1 justify-center">
            {routes.map((route) => {
              const isActive = activePage === route.page;
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  className={`relative px-4 py-[18px] text-[13px] font-medium tracking-wide transition-colors whitespace-nowrap ${isActive
                    ? 'text-black dark:text-white'
                    : 'text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'
                    }`}
                >
                  {route.label}
                  {/* Zuyd-style bottom border indicator — NO rounded corners */}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#2ECC71]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* RIGHT — Avatar */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <Avatar className="w-8 h-8 border border-black/10 dark:border-white/20" style={{ borderRadius: 0 }}>
              <AvatarImage src={profileImageUrl} alt={userName || userEmail || 'User'} className="object-cover" />
              <AvatarFallback className="bg-[#2ECC71] text-black font-bold text-xs" style={{ borderRadius: 0 }}>
                {userInitials}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </header>

      {/* ── Spacer ─────────────────────────────────────────────────────── */}
      <div className="h-14" />

      {/* ── Keyframes injection ───────────────────────────────────────── */}
      <style>{`
        @keyframes zuyd-bar-pulse {
          0%   { transform: scaleY(0.5); }
          100% { transform: scaleY(1.1); }
        }
      `}</style>
    </>
  );
}

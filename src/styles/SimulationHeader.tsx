// @ts-nocheck
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getComprehensiveProfilePictureUrl } from '@/lib/utils/profilePicture';
import { useSharedData } from '@/components/shared-data-provider';
import { useLanguage } from '@/components/language-provider';
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface SimulationHeaderProps {
  currentPage?: 'dashboard' | 'booking' | 'results' | 'voice' | 'usage' | 'documents';
  type?: 'voice' | 'immigration';
}

export function SimulationHeader({ currentPage = 'dashboard', type = 'voice' }: SimulationHeaderProps) {
  const { userProfile } = useSharedData();
  const { lang } = useLanguage();
  const pathname = usePathname();
  
  const t_ = (fr: string, en: string) => lang === "fr" ? fr : en;

  // Get profile picture URL - prioritize uploaded profile image from DB
  const actualUser = (userProfile as any)?.user || userProfile;
  const dbProfileImage = actualUser?.profileImage || actualUser?.profilePicture;
  
  const profileImageUrl = dbProfileImage && dbProfileImage.trim() !== ''
    ? (dbProfileImage.startsWith('http') || dbProfileImage.startsWith('//') 
        ? dbProfileImage 
        : `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || getSocketUrl()}${dbProfileImage.startsWith('/') ? '' : '/'}${dbProfileImage}`)
    : actualUser?.email || userProfile?.email
      ? getComprehensiveProfilePictureUrl(actualUser?.email || userProfile?.email || '', '')
      : '';
  
  // Get user initials from name or email
  const userName = actualUser?.firstName && actualUser?.lastName 
    ? `${actualUser.firstName} ${actualUser.lastName}`
    : actualUser?.name || userProfile?.name || '';
  const userEmail = actualUser?.email || userProfile?.email || '';
  
  const userInitials = userName
    ? userName.split(' ').map((n: string) => n.charAt(0)).join('').toUpperCase().slice(0, 2) || userEmail.charAt(0).toUpperCase() || 'U'
    : userEmail
      ? userEmail.charAt(0).toUpperCase()
      : 'U';

  // Determine current page from pathname if not provided
  const getCurrentPage = () => {
    if (currentPage !== 'dashboard') return currentPage;
    if (type === 'immigration') {
      if (pathname === '/immigration-simulations' || pathname === '/immigration-simulations/') return 'dashboard';
      if (pathname.includes('/booking')) return 'booking';
      if (pathname.includes('/documents')) return 'documents';
      if (pathname.includes('/results')) return 'results';
      return 'dashboard';
    } else {
      if (pathname === '/simulation-vocale' || pathname === '/simulation-vocale/') return 'dashboard';
      if (pathname.includes('/booking')) return 'booking';
      if (pathname.includes('/results')) return 'results';
      if (pathname.includes('/usage')) return 'usage';
      if (pathname.includes('/voice')) return 'voice';
      return 'dashboard';
    }
  };

  const activePage = getCurrentPage();

  // Voice navigation routes
  const voiceRoutes = [
    { href: '/simulation-vocale', label: t_('Accueil', 'Home'), page: 'dashboard' },
    { href: '/simulation-vocale/booking', label: t_('Réserver', 'Book'), page: 'booking' },
    { href: '/simulation-vocale/results', label: t_('Résultats', 'Results'), page: 'results' },
    { href: '/simulation-vocale/usage', label: t_('Utilisation', 'Usage'), page: 'usage' },
    { href: '/simulation-vocale/voice', label: t_('Paramètres', 'Settings'), page: 'voice' }
  ];

  // Immigration navigation routes
  const immigrationRoutes = [
    { href: '/immigration-simulations', label: t_('Accueil', 'Home'), page: 'dashboard' },
    { href: '/immigration-simulations/booking', label: t_('Réserver', 'Book'), page: 'booking' },
    { href: '/immigration-simulations/documents', label: t_('Nos Agents', 'Our Agents'), page: 'documents' },
    { href: '/immigration-simulations/results', label: t_('Résultats', 'Results'), page: 'results' }
  ];

  return (
    <div className="fixed top-0 left-0 right-0 z-50 w-full px-6 py-4 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Sound Wave Icon and Title */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <div className="relative flex items-end gap-1 h-7">
              <div className="w-1 bg-[#2ECC71] rounded-full" style={{ height: '12px', animation: 'pulse 1s ease-in-out infinite' }} />
              <div className="w-1 bg-[#2ECC71] rounded-full" style={{ height: '18px', animation: 'pulse 1s ease-in-out infinite 0.2s' }} />
              <div className="w-1 bg-[#2ECC71] rounded-full" style={{ height: '24px', animation: 'pulse 1s ease-in-out infinite 0.4s' }} />
              <div className="w-1 bg-[#2ECC71] rounded-full" style={{ height: '18px', animation: 'pulse 1s ease-in-out infinite 0.6s' }} />
              <div className="w-1 bg-[#2ECC71] rounded-full" style={{ height: '12px', animation: 'pulse 1s ease-in-out infinite 0.8s' }} />
            </div>
            <Link href={type === 'immigration' ? '/immigration-simulations' : '/simulation-vocale'} className="flex items-center">
              <span className="text-base text-black dark:text-white font-semibold tracking-tight">
                {type === 'immigration' 
                  ? t_("Simulations d'Immigration", "Immigration Simulations")
                  : t_("Pratique d'Entretien IA", "AI Interview Practice")
                }
              </span>
            </Link>
          </div>
          
          {/* Center: Navigation Links */}
          <nav className="flex items-center gap-2 flex-1 justify-center">
            {(type === 'voice' ? voiceRoutes : immigrationRoutes).map((route) => (
              <Link
                key={route.href}
                href={route.href}
                className={`relative px-5 py-2 transition-all duration-200 whitespace-nowrap text-sm font-medium ${
                  activePage === route.page
                    ? 'text-black bg-[#2ECC71] hover:bg-[#27AE60] rounded-full font-semibold' 
                    : 'text-gray-700 dark:text-white/80 hover:text-[#2ECC71] hover:bg-[#2ECC71]/10 rounded-full'
                }`}
              >
                {route.label}
              </Link>
            ))}
          </nav>
          
          {/* Right: Profile Picture */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <Avatar className="w-10 h-10 border-2 border-[#2ECC71]/50">
              <AvatarImage 
                src={profileImageUrl}
                alt={userName || userEmail || 'User'}
                className="object-cover"
              />
              <AvatarFallback className="bg-[#2ECC71] text-black font-semibold text-sm">
                {userInitials}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
    </div>
  );
}

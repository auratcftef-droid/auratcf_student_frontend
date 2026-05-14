// @ts-nocheck
'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

interface VoiceSimulationLoaderProps {
  message?: string;
}

export function VoiceSimulationLoader({ message = 'Chargement de la simulation...' }: VoiceSimulationLoaderProps) {
  return (
    <div className="min-h-screen bg-[#f6f8f7] dark:bg-[#08130f] flex items-center justify-center px-6">
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute size-20 rounded-full border-2 border-emerald-200/40 dark:border-emerald-900/40 animate-ping" />
          <div className="size-14 rounded-full border-2 border-emerald-500/50 border-t-transparent animate-spin" />
        </div>
        <p className="text-sm font-medium text-slate-500 dark:text-emerald-50/80 text-center">
          {message}
        </p>
      </div>
    </div>
  );
}

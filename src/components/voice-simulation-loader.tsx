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
        <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent animate-spin rounded-full" />
        <p className="text-sm font-medium text-slate-500 dark:text-emerald-50/80 text-center">
          {message}
        </p>
      </div>
    </div>
  );
}

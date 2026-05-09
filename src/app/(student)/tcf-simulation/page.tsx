"use client"

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TCFSimulationPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the new immigration simulations page
    router.replace('/immigration-simulations');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mx-auto" />
        <p className="mt-4 text-gray-600">Redirection vers les simulations vocales...</p>
      </div>
    </div>
  );
}
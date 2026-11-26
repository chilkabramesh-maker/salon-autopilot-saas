'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Store, 
  ShieldCheck, 
  Crown, 
  ChevronRight, 
  EyeOff, 
  Sparkles 
} from 'lucide-react';

function SwitcherInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const salonSlug = searchParams.get('salon') || 'aura';
  const devMode = searchParams.get('dev') === '1';

  const [collapsed, setCollapsed] = useState(false);

  const isPublic = pathname === '/';
  const isAdmin = pathname?.startsWith('/admin');
  const isSuperAdmin = pathname?.startsWith('/super-admin');

  // Hide completely on public website (/) unless ?dev=1 is explicitly in URL
  if (isPublic && !devMode) {
    return null;
  }

  return (
    <div className="fixed bottom-16 sm:bottom-4 left-4 z-50 print:hidden">
      <AnimatePresence mode="wait">
        {collapsed ? (
          <motion.button
            key="collapsed"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            onClick={() => setCollapsed(false)}
            className="px-3 py-2 rounded-full bg-stone-950/90 backdrop-blur-md text-white border border-stone-700 shadow-2xl flex items-center gap-1.5 text-xs font-bold hover:bg-stone-900"
            title="Show Demo Role Switcher"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Roles</span>
            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            className="bg-stone-950/95 backdrop-blur-xl text-white p-1.5 rounded-2xl border border-stone-800 shadow-2xl flex items-center gap-1"
          >
            <Link
              href={`/?salon=${salonSlug}`}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                isPublic
                  ? 'bg-white text-stone-950 shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Public Site</span>
            </Link>

            <Link
              href={`/admin?salon=${salonSlug}`}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                isAdmin
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Owner /admin</span>
              <span className="sm:hidden">Owner</span>
            </Link>

            <Link
              href={`/super-admin?salon=${salonSlug}`}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                isSuperAdmin
                  ? 'bg-purple-500 text-white shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Super-Admin</span>
              <span className="sm:hidden">HQ</span>
            </Link>

            <button
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Hide Demo Switcher"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const DemoRoleSwitcher: React.FC = () => {
  return (
    <Suspense fallback={null}>
      <SwitcherInner />
    </Suspense>
  );
};

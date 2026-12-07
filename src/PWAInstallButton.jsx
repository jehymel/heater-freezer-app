// src/PWAInstallButton.jsx
// In-app PWA install prompt (Android/Chrome one-tap + iOS Safari guided Add to Home Screen).
// Automatically hides when already running as an installed standalone PWA.

import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export default function PWAInstallButton({ theme, variant = 'card', compact = false }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  // Header pill variant: only appear on header when native one-tap install is ready
  if (variant === 'header') {
    if (!isInstallable) return null;
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/25 text-emerald-100 border border-emerald-400/40 hover:bg-emerald-500/35 transition-colors font-semibold"
        title="Install App on Phone"
      >
        <Download className="w-3.5 h-3.5 text-emerald-300" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  // Card / modal variant (e.g. inside Share / Join modal or Player Guide)
  if (!isInstallable && !isIOS) return null;

  return (
    <>
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-9 h-9 rounded-xl ${theme?.headerBg || 'bg-[#8B1E24]'} text-white flex items-center justify-center shrink-0`}>
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-stone-900">
              Save App to Home Screen
            </div>
            <div className="text-[11px] text-stone-500 leading-snug">
              {isInstallable
                ? 'One-tap install for full-screen scoring & instant offline launch.'
                : 'Opens full-screen & works even in course dead zones.'}
            </div>
          </div>
        </div>

        {isInstallable ? (
          <button
            type="button"
            onClick={install}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${
              theme?.solidBtn || 'bg-[#8B1E24] text-white'
            } transition-opacity hover:opacity-95 whitespace-nowrap`}
          >
            <Download className="w-3.5 h-3.5" />
            {compact ? 'Install' : 'Install App'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${
              theme?.outlineBtn || 'bg-white border border-stone-300 text-stone-800'
            } transition-colors whitespace-nowrap`}
          >
            <Share className="w-3.5 h-3.5" />
            How to Save
          </button>
        )}
      </div>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif font-bold text-base text-stone-900">
                Save to iPhone Home Screen
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100"
                aria-label="Close instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs text-stone-700 leading-relaxed list-decimal pl-4">
              <li>
                Tap the <strong>Share</strong> icon in Safari&apos;s bottom toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> — the app opens full-screen and caches for course dead zones.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className={`w-full py-2.5 rounded-xl text-xs font-bold ${
                theme?.solidBtn || 'bg-[#8B1E24] text-white'
              }`}
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

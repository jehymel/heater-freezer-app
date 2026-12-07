// src/PushNotificationPanel.jsx
// Clubhouse opt-in and alert category preferences panel for lock-screen Web Push.

import React from 'react';
import { Bell, BellOff, BellRing, CheckCircle2, Send, Smartphone } from 'lucide-react';
import { useWebPush } from './useWebPush';

const ALERT_CATEGORIES = [
  { key: 'trashTalk', label: 'Trash Talk & Photos' },
  { key: 'highlights', label: 'Birdies, Eagles & 8s' },
  { key: 'closeouts', label: 'Match Closeouts' },
  { key: 'commissioner', label: 'Commissioner Alerts' },
];

export default function PushNotificationPanel({
  theme,
  eventId,
  playerId = '',
  playerName = '',
  compact = false,
}) {
  const {
    isSupported,
    needsIOSHomeScreen,
    permission,
    isSubscribed,
    isBusy,
    prefs,
    statusMessage,
    errorMessage,
    enablePush,
    disablePush,
    updatePref,
    sendTestAlert,
  } = useWebPush({ eventId, playerId, playerName });

  return (
    <div
      className={`rounded-2xl border ${
        isSubscribed
          ? 'bg-emerald-50/50 border-emerald-200'
          : 'bg-stone-50 border-stone-200'
      } ${compact ? 'p-3.5' : 'p-4'} space-y-3`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
            {isSubscribed ? (
              <BellRing className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <Bell className={`w-4 h-4 shrink-0 ${theme?.primaryIconText || 'text-[#8B1E24]'}`} />
            )}
            <span>Lock-Screen Alerts</span>
          </div>
          <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
            Get buzzed on your lock screen for trash talk, birdies, match closeouts &amp; commissioner updates.
          </p>
        </div>
        {isSubscribed && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold shrink-0">
            <CheckCircle2 className="w-3 h-3" /> On
          </span>
        )}
      </div>

      {needsIOSHomeScreen ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-950 flex items-start gap-2">
          <Smartphone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>On iPhone:</strong> tap Share → <strong>Add to Home Screen</strong> first, then open{' '}
            <strong>Heater Golf</strong> from your Home Screen to enable lock-screen alerts.
          </span>
        </div>
      ) : !isSupported ? (
        <p className="text-[11px] text-stone-500">
          This browser doesn’t support lock-screen Web Push alerts.
        </p>
      ) : permission === 'denied' ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-950">
          Notifications are currently blocked for this site. Re-enable them in your phone or browser settings to turn lock-screen alerts back on.
        </div>
      ) : !isSubscribed ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={enablePush}
          className={`w-full py-2.5 px-3 rounded-xl ${
            theme?.headerBg || 'bg-[#8B1E24]'
          } text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-[0.99] transition-transform`}
        >
          <BellRing className="w-3.5 h-3.5" />
          {isBusy ? 'Enabling Alerts…' : 'Enable Lock-Screen Alerts'}
        </button>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {ALERT_CATEGORIES.map((cat) => {
              const checked = prefs[cat.key] !== false;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => updatePref(cat.key, !checked)}
                  className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1.5 text-[11px] font-semibold transition-colors ${
                    checked
                      ? 'bg-white border-emerald-300 text-stone-900 shadow-xs'
                      : 'bg-stone-100/70 border-stone-200 text-stone-400'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span
                    className={`w-7 h-4 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      checked ? 'bg-emerald-600 justify-end' : 'bg-stone-300 justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={sendTestAlert}
              className="flex-1 py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3 h-3" />
              {isBusy ? 'Sending…' : 'Send Test Alert'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={disablePush}
              className="py-2 px-3 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-bold flex items-center justify-center gap-1 disabled:opacity-60"
            >
              <BellOff className="w-3 h-3" />
              Turn Off
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <p className="text-[11px] font-semibold text-emerald-800">{statusMessage}</p>
      )}
      {errorMessage && (
        <p className="text-[11px] font-semibold text-red-700">{errorMessage}</p>
      )}
    </div>
  );
}

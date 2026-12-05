// src/RoundAwards.jsx
// Live "On the Course" Awards & Superlatives card shown on the Board tab.

import React, { useMemo, useState } from 'react';
import { Award, Flame, Shield, Skull, TrendingUp, Trophy, AlertTriangle } from 'lucide-react';
import { computeCourseAwards } from './trashTalkUtils';

const ICON_MAP = {
  flame: { Icon: Flame, bg: 'bg-orange-50 border-orange-200 text-orange-600' },
  trophy: { Icon: Trophy, bg: 'bg-amber-50 border-amber-200 text-amber-600' },
  alert: { Icon: AlertTriangle, bg: 'bg-rose-50 border-rose-200 text-rose-600' },
  shield: { Icon: Shield, bg: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  trending: { Icon: TrendingUp, bg: 'bg-sky-50 border-sky-200 text-sky-700' },
  skull: { Icon: Skull, bg: 'bg-stone-100 border-stone-300 text-stone-700' }
};

export default function RoundAwards({
  theme,
  rounds = [],
  activeRoundId = null,
  activeRoundName = '',
  players = [],
  teams = [],
  scoresByRoundId = {},
  holesByRoundId = {},
  courseByRoundId = {},
  fallbackHoles = [],
  useCourseHandicap = true
}) {
  const [scope, setScope] = useState('round'); // 'round' | 'event'
  const hasMultipleRounds = (rounds || []).length > 1;

  const result = useMemo(
    () =>
      computeCourseAwards({
        rounds,
        activeRoundId,
        players,
        teams,
        scoresByRoundId,
        holesByRoundId,
        courseByRoundId,
        fallbackHoles,
        useCourseHandicap,
        scope: hasMultipleRounds ? scope : 'round'
      }),
    [
      rounds,
      activeRoundId,
      players,
      teams,
      scoresByRoundId,
      holesByRoundId,
      courseByRoundId,
      fallbackHoles,
      useCourseHandicap,
      scope,
      hasMultipleRounds
    ]
  );

  if (!result.hasData || result.awards.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl ${theme.softBg50} border ${theme.softBorder} flex items-center justify-center ${theme.primaryText} shrink-0`}
          >
            <Award className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-stone-900">On-the-Course Awards</h2>
            <p className="text-[11px] text-stone-500 truncate">
              {scope === 'event' && hasMultipleRounds
                ? 'Live superlatives across all rounds'
                : activeRoundName
                ? `Live superlatives for ${activeRoundName}`
                : 'Live round superlatives'}
            </p>
          </div>
        </div>

        {hasMultipleRounds && (
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setScope('round')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                scope === 'round'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              This Round
            </button>
            <button
              type="button"
              onClick={() => setScope('event')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                scope === 'event'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              Full Event
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {result.awards.map((aw) => {
          const meta = ICON_MAP[aw.iconKey] || ICON_MAP.trophy;
          const IconComp = meta.Icon;
          return (
            <div
              key={aw.id}
              className="rounded-xl border border-stone-200/90 bg-[#FBF9F2] p-3 flex items-start gap-2.5"
            >
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.bg}`}
              >
                <IconComp className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                  {aw.title}
                </div>
                <div className="font-bold text-sm text-stone-900 truncate flex items-center gap-1.5 mt-0.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: aw.teamColor || '#8B1E24' }}
                  />
                  <span className="truncate">{aw.winnerName}</span>
                </div>
                <div className="text-[11px] text-stone-600 mt-0.5">{aw.detail}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

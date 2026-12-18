// src/golfUtils.jsx
// Shared golf scoring/handicap math (including USGA Course Handicap), formatting helpers, badges, and 18-hole scorecard modal.

import React, { useEffect, useState } from 'react';
import { Flame, Snowflake, Flag, X } from 'lucide-react';
import { calculateCourseHandicap } from './formats';
import { DEFAULT_PAR72_HOLES } from './seedData';

export { calculateCourseHandicap };

export function getStrokesOnHole(handicap, strokeIndex) {
  const hcp = Math.round(Number(handicap) || 0);
  if (hcp === 0) return 0;
  if (hcp > 0) {
    const base = Math.floor(hcp / 18);
    const rem = hcp % 18;
    return base + (strokeIndex <= rem ? 1 : 0);
  }
  const absHcp = Math.abs(hcp);
  const base = Math.floor(absHcp / 18);
  const rem = absHcp % 18;
  return -(base + (19 - strokeIndex <= rem ? 1 : 0));
}

export function getModifiedStablefordPoints(score, par) {
  if (score === null || score === undefined) return 0;
  const diff = score - par;
  if (diff <= -3) return 8;
  if (diff === -2) return 5;
  if (diff === -1) return 2;
  if (diff === 0) return 0;
  if (diff === 1) return -1;
  return -3;
}

export function formatToPar(diff) {
  if (diff === null || diff === undefined) return '–';
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function formatMatchPts(pts) {
  const num = Number(pts) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

export function getScoreTerm(score, par) {
  if (score === null || score === undefined) return '';
  if (score === 1) return 'Ace!';
  const diff = score - par;
  if (diff <= -3) return 'Albatross';
  if (diff === -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double';
  return `+${diff}`;
}

export function getHoleScoreFromMap(scoresMap, eventId, roundId, playerId, holeNum) {
  const docId = `${eventId}__${roundId}__${playerId}`;
  const val = scoresMap[docId]?.[`h${holeNum}`];
  return typeof val === 'number' ? val : null;
}

export function calculatePlayerRoundStats(
  rosterPlayer,
  eventId,
  round,
  course,
  scoresMap,
  useCourseHandicap = true
) {
  const holes = course?.holes || DEFAULT_PAR72_HOLES;
  const courseHcp = calculateCourseHandicap(
    rosterPlayer.handicap,
    course,
    course?.parTotal,
    useCourseHandicap
  );

  let grossFront = 0;
  let grossBack = 0;
  let netFront = 0;
  let netBack = 0;
  let parThru = 0;
  let thru = 0;
  let stableford = 0;
  const grossByHole = [];
  const netByHole = [];

  for (let i = 0; i < 18; i++) {
    const hole = holes[i];
    const gross = getHoleScoreFromMap(scoresMap, eventId, round.id, rosterPlayer.playerId, hole.number);
    grossByHole.push(gross);
    if (gross !== null) {
      const strokes = getStrokesOnHole(courseHcp, hole.si);
      const net = gross - strokes;
      netByHole.push(net);
      thru++;
      parThru += hole.par;
      stableford += getModifiedStablefordPoints(net, hole.par);
      if (i < 9) {
        grossFront += gross;
        netFront += net;
      } else {
        grossBack += gross;
        netBack += net;
      }
    } else {
      netByHole.push(null);
    }
  }

  const grossTotal = grossFront + grossBack;
  const netTotal = netFront + netBack;

  return {
    courseHandicap: courseHcp,
    thru,
    grossFront,
    grossBack,
    grossTotal,
    grossToPar: thru > 0 ? grossTotal - parThru : null,
    netFront,
    netBack,
    netTotal,
    netToPar: thru > 0 ? netTotal - parThru : null,
    stableford,
    parThru,
    grossByHole,
    netByHole
  };
}

export function generateJoinCode(name, year) {
  const clean = (name || 'GOLF').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'GOLF';
  const yr = String(year || new Date().getFullYear()).slice(-2);
  return `${clean}${yr}`;
}

export function timeAgo(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function ScoreBadge({ score, par, size = 'md' }) {
  if (score === null || score === undefined) {
    return <span className="inline-flex items-center justify-center text-stone-400 font-medium">–</span>;
  }
  const diff = score - par;
  const dims =
    size === 'lg'
      ? 'w-11 h-11 text-xl font-extrabold'
      : size === 'sm'
      ? 'w-7 h-7 text-xs font-bold'
      : 'w-8 h-8 text-sm font-bold';

  if (diff <= -2) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border-2 border-[#C8A24A] bg-[#C8A24A]/20 text-amber-950 ring-2 ring-[#C8A24A] ring-offset-1 ${dims}`}
        title={getScoreTerm(score, par)}
      >
        {score}
      </span>
    );
  }
  if (diff === -1) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border-2 border-red-700 bg-red-50 text-red-800 ${dims}`}
        title="Birdie"
      >
        {score}
      </span>
    );
  }
  if (diff === 0) {
    return (
      <span className={`inline-flex items-center justify-center text-stone-900 ${dims}`} title="Par">
        {score}
      </span>
    );
  }
  if (diff === 1) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[3px] border-2 border-stone-500 bg-stone-100 text-stone-800 ${dims}`}
        title="Bogey"
      >
        {score}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center rounded-[3px] border-2 border-slate-700 bg-slate-100 text-slate-900 ring-1 ring-slate-700 ring-offset-1 ${dims}`}
      title={getScoreTerm(score, par)}
    >
      {score}
    </span>
  );
}

export function StrokeDots({ strokes }) {
  if (!strokes) return null;
  if (strokes > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5"
        title={`Receives ${strokes} stroke${strokes > 1 ? 's' : ''}`}
      >
        {Array.from({ length: Math.min(strokes, 3) }).map((_, i) => (
          <span key={i} className="w-2 h-2 rounded-full bg-[#C8A24A] inline-block" />
        ))}
      </span>
    );
  }
  return (
    <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1 rounded">
      +{Math.abs(strokes)}
    </span>
  );
}

export function EventTypeBadge({ type }) {
  if (type === 'heater') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-700/10 text-[#8B1E24] border border-red-700/30">
        <Flame className="w-3 h-3 text-[#B91C1C]" /> The Heater
      </span>
    );
  }
  if (type === 'freezer') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-900 border border-sky-400/50">
        <Snowflake className="w-3 h-3 text-sky-600" /> The Freezer
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-700/15 text-[#0B3D2E] border border-emerald-700/30">
      <Flag className="w-3 h-3 text-emerald-700" /> Club Event
    </span>
  );
}

function resolveModalRoundCourse(roundsList, roundObj, coursesList, fallbackCourse) {
  if (!roundObj) return fallbackCourse;
  const rawCourse = (coursesList || []).find((c) => c.id === roundObj.courseId) || fallbackCourse;
  if (!rawCourse) return fallbackCourse;
  const teeBoxes = Array.isArray(rawCourse.teeBoxes) ? rawCourse.teeBoxes : [];
  const selectedTee = teeBoxes.find((t) => t.id === roundObj.teeId) || teeBoxes[0] || null;
  if (!selectedTee) {
    const holes = rawCourse.holes || DEFAULT_PAR72_HOLES;
    const parTotal =
      Number(rawCourse.parTotal) || holes.reduce((s, h) => s + (Number(h?.par) || 4), 0);
    return { ...rawCourse, parTotal, holes };
  }
  const baseHoles =
    selectedTee.usesWomensCard && Array.isArray(rawCourse.womensHoles) && rawCourse.womensHoles.length === 18
      ? rawCourse.womensHoles
      : rawCourse.holes || DEFAULT_PAR72_HOLES;
  const holeYardages = selectedTee.holeYardages || [];
  const resolvedHoles = baseHoles.map((h, idx) => ({
    ...h,
    yardage: Number(holeYardages[idx]) > 0 ? Number(holeYardages[idx]) : h.yardage ?? null
  }));
  const parTotal = resolvedHoles.reduce((s, h) => s + (Number(h?.par) || 4), 0);
  const resolvedRating =
    selectedTee.rating !== '' && selectedTee.rating !== null && selectedTee.rating !== undefined
      ? selectedTee.rating
      : rawCourse.rating ?? '';
  const resolvedSlope =
    selectedTee.slope !== '' && selectedTee.slope !== null && selectedTee.slope !== undefined
      ? selectedTee.slope
      : rawCourse.slope ?? '';

  return {
    ...rawCourse,
    tees: selectedTee.label || selectedTee.name || rawCourse.tees,
    rating: resolvedRating,
    slope: resolvedSlope,
    parTotal,
    holes: resolvedHoles
  };
}

export function PlayerScorecardModal({
  rosterPlayer,
  event,
  round,
  course,
  courses = [],
  scoresMap,
  team,
  theme,
  onClose
}) {
  const eventRounds = Array.isArray(event?.rounds) ? event.rounds : [];
  const [selectedRoundId, setSelectedRoundId] = useState(round?.id || eventRounds[0]?.id || null);

  useEffect(() => {
    setSelectedRoundId(round?.id || eventRounds[0]?.id || null);
  }, [round?.id, rosterPlayer?.playerId]);

  if (!rosterPlayer || !round) return null;

  const activeModalRound =
    eventRounds.find((r) => r.id === selectedRoundId) || round;
  const activeModalCourse =
    activeModalRound.id === round.id && course
      ? course
      : resolveModalRoundCourse(eventRounds, activeModalRound, courses, course);

  const holes = activeModalCourse?.holes || DEFAULT_PAR72_HOLES;
  const useCourseHcp = event?.useCourseHandicap !== false;
  const stats = calculatePlayerRoundStats(
    rosterPlayer,
    event.id,
    activeModalRound,
    activeModalCourse,
    scoresMap,
    useCourseHcp
  );
  const courseHcp = stats.courseHandicap;
  const hasRatingSlope = Number(activeModalCourse?.slope) > 0;

  const renderNine = (startIdx, title) => {
    const slice = holes.slice(startIdx, startIdx + 9);
    const parSum = slice.reduce((a, h) => a + h.par, 0);
    const gSum = startIdx === 0 ? stats.grossFront : stats.grossBack;
    const nSum = startIdx === 0 ? stats.netFront : stats.netBack;

    return (
      <div className="mb-4">
        <div className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5 flex justify-between">
          <span>{title}</span>
          <span className="text-stone-500">Par {parSum}</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full text-center text-xs border-collapse">
            <thead>
              <tr className={`${theme.headerBg} text-white`}>
                <th className="py-1.5 px-2 text-left">Hole</th>
                {slice.map((h) => (
                  <th key={h.number} className="py-1.5 px-1.5">
                    {h.number}
                  </th>
                ))}
                <th className="py-1.5 px-2 bg-black/20">{startIdx === 0 ? 'OUT' : 'IN'}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-stone-100 text-stone-600 border-b border-stone-200">
                <td className="py-1 px-2 text-left font-semibold">Par</td>
                {slice.map((h) => (
                  <td key={h.number} className="py-1 px-1">
                    {h.par}
                  </td>
                ))}
                <td className="py-1 px-2 font-bold text-stone-800">{parSum}</td>
              </tr>
              <tr className="text-stone-400 text-[10px] border-b border-stone-200">
                <td className="py-1 px-2 text-left">HCP</td>
                {slice.map((h) => (
                  <td key={h.number} className="py-1 px-1">
                    {h.si}
                  </td>
                ))}
                <td className="py-1 px-2">–</td>
              </tr>
              <tr className="border-b border-stone-200">
                <td className="py-2 px-2 text-left font-bold text-stone-800">Gross</td>
                {slice.map((h, idx) => {
                  const g = stats.grossByHole[startIdx + idx];
                  const strokes =
                    activeModalRound?.useNet !== false ? getStrokesOnHole(courseHcp, h.si) : 0;
                  return (
                    <td
                      key={h.number}
                      className="relative pt-3 pb-1.5 px-1 border-l border-stone-100 min-w-[44px]"
                      title={
                        strokes > 0
                          ? `Receives ${strokes} stroke${strokes > 1 ? 's' : ''}`
                          : strokes < 0
                          ? `Gives ${Math.abs(strokes)} stroke${Math.abs(strokes) > 1 ? 's' : ''}`
                          : undefined
                      }
                    >
                      {strokes > 0 && (
                        <span
                          className="absolute top-[3px] right-1 flex items-center gap-[2px] pointer-events-none"
                          aria-label={`Receives ${strokes} stroke${strokes > 1 ? 's' : ''}`}
                        >
                          {Array.from({ length: Math.min(strokes, 3) }).map((_, dotIdx) => (
                            <span
                              key={dotIdx}
                              className="w-[5px] h-[5px] rounded-full bg-amber-600 inline-block"
                            />
                          ))}
                        </span>
                      )}
                      {strokes < 0 && (
                        <span
                          className="absolute top-[2px] right-1 text-[8px] font-extrabold leading-none text-red-700 pointer-events-none"
                          aria-label={`Gives ${Math.abs(strokes)} stroke${Math.abs(strokes) > 1 ? 's' : ''}`}
                        >
                          +{Math.abs(strokes)}
                        </span>
                      )}
                      <div className="flex items-center justify-center">
                        <ScoreBadge score={g} par={h.par} size="sm" />
                      </div>
                    </td>
                  );
                })}
                <td className="py-2 px-2 font-bold bg-stone-50">{gSum || '–'}</td>
              </tr>
              <tr className="bg-[#FBF9F2]">
                <td className={`py-1.5 px-2 text-left font-bold ${theme.primaryText}`}>Net</td>
                {slice.map((h, idx) => {
                  const n = stats.netByHole[startIdx + idx];
                  return (
                    <td key={h.number} className={`py-1.5 px-1 font-semibold ${theme.primaryText}`}>
                      {n !== null ? n : '–'}
                    </td>
                  );
                })}
                <td className={`py-1.5 px-2 font-bold ${theme.primaryText} ${theme.softBg50}`}>
                  {nSum || '–'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FBF9F2] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-300 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              {team && (
                <span
                  className="w-3 h-3 rounded-full ring-2 ring-white/50"
                  style={{ backgroundColor: team.color }}
                />
              )}
              <h3 className="text-lg font-bold">{rosterPlayer.name}</h3>
              <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full">
                {useCourseHcp && hasRatingSlope
                  ? `CH ${courseHcp} (HI ${rosterPlayer.handicap})`
                  : `HCP ${courseHcp}`}
              </span>
            </div>
            <p className="text-xs text-white/75 mt-0.5">
              {activeModalRound.name} • {activeModalCourse?.name || 'Course'}
              {activeModalCourse?.tees ? ` · ${activeModalCourse.tees}` : ''}
              {team ? ` • ${team.name}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10"
            aria-label="Close scorecard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {eventRounds.length > 1 && (
          <div className="px-5 py-2 bg-stone-50 border-b border-stone-200 flex items-center gap-1.5 overflow-x-auto">
            {eventRounds.map((r, idx) => {
              const isSel = r.id === activeModalRound.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoundId(r.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                    isSel
                      ? `${theme.headerBg} text-white shadow-xs`
                      : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {r.name || `R${idx + 1}`}
                  {r.status === 'live' ? ' · LIVE' : ''}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-4 gap-2 px-5 py-3 bg-stone-100 border-b border-stone-200 text-center">
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Thru</div>
            <div className="text-base font-bold">{stats.thru === 18 ? 'F' : stats.thru || '–'}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Gross</div>
            <div className="text-base font-bold">
              {stats.grossTotal || '–'}{' '}
              <span className="text-xs text-stone-500">({formatToPar(stats.grossToPar)})</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Net</div>
            <div className={`text-base font-bold ${theme.primaryText}`}>
              {stats.netTotal || '–'}{' '}
              <span className="text-xs">({formatToPar(stats.netToPar)})</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Stableford</div>
            <div className="text-base font-bold text-amber-800">
              {stats.thru > 0 ? `${stats.stableford} pts` : '–'}
            </div>
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {renderNine(0, 'Front Nine')}
          {renderNine(9, 'Back Nine')}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-stone-600">
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={3} par={5} size="sm" /> Eagle+
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={3} par={4} size="sm" /> Birdie
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={4} par={4} size="sm" /> Par
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={5} par={4} size="sm" /> Bogey
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={6} par={4} size="sm" /> Double+
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const SCORECARD_HELPERS = {
  calculateCourseHandicap,
  getHoleScoreFromMap,
  getStrokesOnHole,
  getModifiedStablefordPoints,
  calculatePlayerRoundStats,
  getScoreTerm,
  formatToPar,
  ScoreBadge,
  StrokeDots
};

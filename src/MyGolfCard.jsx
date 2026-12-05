// src/MyGolfCard.jsx
// Personal "My Golf Card" summary panel shown when a player is selected in "Who Are You Playing As?"
// Displays active round stats (Gross, Net, To Par, Stableford, Thru, Course HCP),
// career Match Play W-L-H record (app-tracked + pre-app overrides), and Heater Jacket / Title counts.

import React, { useMemo } from 'react';
import { Award, ClipboardList, Crown, Flame, Shield, Trophy, UserCheck } from 'lucide-react';
import {
  calculateCourseHandicap,
  getFormatById,
  getScrambleTeamHandicap,
  getStrokesForHole
} from './formats';
import { calculatePlayerRoundStats, formatToPar } from './golfUtils';
import { DEFAULT_PAR72_HOLES } from './seedData';

const MATCH_PLAY_FORMATS = new Set([
  'best_ball_match',
  'singles_match',
  'best_ball_captains_choice',
  'match_play',
  'fourball_match'
]);

function normalizeName(name) {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function resolveCourseForRound(course, teeId) {
  if (!course) {
    return {
      parTotal: 72,
      rating: '',
      slope: '',
      holes: DEFAULT_PAR72_HOLES
    };
  }
  const teeBoxes = Array.isArray(course.teeBoxes) ? course.teeBoxes : [];
  const selectedTee = teeBoxes.find((t) => t.id === teeId) || teeBoxes[0] || null;
  if (!selectedTee) {
    const holes = course.holes || DEFAULT_PAR72_HOLES;
    const parTotal =
      Number(course.parTotal) || holes.reduce((s, h) => s + (Number(h?.par) || 4), 0);
    return { ...course, parTotal, holes };
  }
  const baseHoles =
    selectedTee.usesWomensCard && Array.isArray(course.womensHoles) && course.womensHoles.length === 18
      ? course.womensHoles
      : course.holes || DEFAULT_PAR72_HOLES;
  const parTotal = baseHoles.reduce((s, h) => s + (Number(h?.par) || 4), 0);
  return {
    ...course,
    rating: selectedTee.rating ?? course.rating ?? '',
    slope: selectedTee.slope ?? course.slope ?? '',
    parTotal,
    holes: baseHoles
  };
}

function getHoleGross(scoresMap, eventId, roundId, playerId, holeNumber) {
  const docId = `${eventId}__${roundId}__${playerId}`;
  const val = scoresMap?.[docId]?.[`h${holeNumber}`];
  return typeof val === 'number' && val > 0 ? val : null;
}

function evaluateMatchOutcome(match, round, event, course, scoresMap) {
  const sideAIds = (match.sideA || []).filter(Boolean);
  const sideBIds = (match.sideB || []).filter(Boolean);
  if (sideAIds.length === 0 || sideBIds.length === 0) return null;

  const rosterById = {};
  (event.roster || []).forEach((rp) => {
    rosterById[rp.playerId] = rp;
  });

  const format = getFormatById(round.format);
  const useCourseHandicap = event.useCourseHandicap !== false;
  const useNet = round.useNet !== false;
  const strokesOffLowMan = Boolean(round.strokesOffLowMan);
  const holes = course.holes || DEFAULT_PAR72_HOLES;
  const isScramble = format.isScramble;
  const isStrokeMatch = format.scoring === 'stroke';

  const getCourseHcp = (pid) => {
    const rp = rosterById[pid];
    return calculateCourseHandicap(
      rp?.handicap ?? 0,
      course,
      course.parTotal,
      useCourseHandicap
    );
  };

  const allPids = [...sideAIds, ...sideBIds];
  const lowManHcp =
    strokesOffLowMan && !isScramble && allPids.length > 0
      ? Math.min(...allPids.map(getCourseHcp))
      : 0;
  const getPlayingHcp = (pid) => {
    if (!useNet) return 0;
    const ch = getCourseHcp(pid);
    return strokesOffLowMan ? Math.max(0, ch - lowManHcp) : ch;
  };

  const sideATeamHcp = isScramble ? getScrambleTeamHandicap(sideAIds.map(getCourseHcp)) : 0;
  const sideBTeamHcp = isScramble ? getScrambleTeamHandicap(sideBIds.map(getCourseHcp)) : 0;

  let netUp = 0;
  let totalA = 0;
  let totalB = 0;
  let holesPlayed = 0;

  for (let i = 0; i < 18; i++) {
    const h = holes[i];
    if (!h) continue;

    let scoreA = null;
    let scoreB = null;

    if (isScramble) {
      const aVals = sideAIds
        .map((pid) => getHoleGross(scoresMap, event.id, round.id, pid, h.number))
        .filter((v) => v !== null);
      const bVals = sideBIds
        .map((pid) => getHoleGross(scoresMap, event.id, round.id, pid, h.number))
        .filter((v) => v !== null);
      if (aVals.length > 0) {
        scoreA = Math.min(...aVals) - (useNet ? getStrokesForHole(sideATeamHcp, h.si) : 0);
      }
      if (bVals.length > 0) {
        scoreB = Math.min(...bVals) - (useNet ? getStrokesForHole(sideBTeamHcp, h.si) : 0);
      }
    } else {
      const aNets = sideAIds
        .map((pid) => {
          const g = getHoleGross(scoresMap, event.id, round.id, pid, h.number);
          if (g === null) return null;
          return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
        })
        .filter((v) => v !== null);
      const bNets = sideBIds
        .map((pid) => {
          const g = getHoleGross(scoresMap, event.id, round.id, pid, h.number);
          if (g === null) return null;
          return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
        })
        .filter((v) => v !== null);
      if (aNets.length > 0) scoreA = Math.min(...aNets);
      if (bNets.length > 0) scoreB = Math.min(...bNets);
    }

    if (scoreA !== null && scoreB !== null) {
      holesPlayed += 1;
      totalA += scoreA;
      totalB += scoreB;
      if (scoreA < scoreB) netUp += 1;
      else if (scoreB < scoreA) netUp -= 1;
    }
  }

  if (holesPlayed === 0) return null;

  const holesRemaining = 18 - holesPlayed;
  const isClinched = !isStrokeMatch && Math.abs(netUp) > holesRemaining;
  const isFinal =
    holesPlayed === 18 ||
    isClinched ||
    round.status === 'completed' ||
    event.status === 'completed';

  if (!isFinal) return null;

  const diff = isStrokeMatch ? totalB - totalA : netUp;
  return {
    sideAIds,
    sideBIds,
    winner: diff > 0 ? 'A' : diff < 0 ? 'B' : 'H'
  };
}

export function computePlayerCareerStats(
  playerId,
  playerName,
  events = [],
  courses = [],
  masterPlayers = [],
  scoresMap = {}
) {
  const coursesById = {};
  (courses || []).forEach((c) => {
    coursesById[c.id] = c;
  });

  const normTarget = normalizeName(playerName);
  const master = (masterPlayers || []).find(
    (mp) => mp.id === playerId || (normTarget && normalizeName(mp.name) === normTarget)
  );

  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  const hr = master?.historicalRecord || {};
  let wins = n(hr.heater?.w) + n(hr.freezer?.w);
  let losses = n(hr.heater?.l) + n(hr.freezer?.l);
  let halves = n(hr.heater?.h) + n(hr.freezer?.h);

  const heaterJackets = [];
  const otherTitles = [];
  const eventsPlayed = new Set();

  (events || []).forEach((ev) => {
    const roster = ev.roster || [];
    const inRoster = roster.some(
      (rp) => rp.playerId === playerId || (normTarget && normalizeName(rp.name) === normTarget)
    );
    if (inRoster && !ev.isHistorical) {
      eventsPlayed.add(ev.id);
    }

    const isTeamOnlyChampion =
      Boolean(ev.championSummary?.isTeamOnly) ||
      Boolean(ev.teamOnlyChampion) ||
      ev.championSummary?.winningTeamName === 'Team Scramble Champion' ||
      ev.championSummary?.winningTeamName === 'Team Champion' ||
      (Array.isArray(ev.rounds) &&
        ev.rounds.length > 0 &&
        ev.rounds.every((r) => r.format === 'group_scramble'));
    const winnerName = ev.championSummary?.winnerName?.trim();
    if (!isTeamOnlyChampion && winnerName && winnerName.toUpperCase() !== 'TBD') {
      const matchedRoster = roster.find(
        (rp) => normalizeName(rp.name) === normalizeName(winnerName)
      );
      const isWinner =
        (matchedRoster && matchedRoster.playerId === playerId) ||
        (normTarget && normalizeName(winnerName) === normTarget);
      if (isWinner) {
        eventsPlayed.add(ev.id);
        if (ev.eventType === 'heater') {
          heaterJackets.push(ev.year || '');
        } else {
          otherTitles.push({ year: ev.year || '', name: ev.name });
        }
      }
    }

    if (!ev.isHistorical && Array.isArray(ev.rounds)) {
      const matchedRp = roster.find(
        (rp) => rp.playerId === playerId || (normTarget && normalizeName(rp.name) === normTarget)
      );
      const targetPid = matchedRp?.playerId || playerId;

      ev.rounds.forEach((round) => {
        if (!MATCH_PLAY_FORMATS.has(round.format)) return;
        const course = resolveCourseForRound(coursesById[round.courseId], round.teeId);
        (round.groups || []).forEach((group) => {
          (group.matches || []).forEach((match) => {
            const outcome = evaluateMatchOutcome(match, round, ev, course, scoresMap);
            if (!outcome) return;

            if (outcome.sideAIds.includes(targetPid)) {
              if (outcome.winner === 'A') wins += 1;
              else if (outcome.winner === 'B') losses += 1;
              else halves += 1;
            } else if (outcome.sideBIds.includes(targetPid)) {
              if (outcome.winner === 'B') wins += 1;
              else if (outcome.winner === 'A') losses += 1;
              else halves += 1;
            }
          });
        });
      });
    }
  });

  const totalMatches = wins + losses + halves;
  const points = wins + halves * 0.5;
  const winPct = totalMatches > 0 ? Math.round((points / totalMatches) * 100) : null;

  return {
    wins,
    losses,
    halves,
    totalMatches,
    points,
    winPct,
    heaterJackets: heaterJackets.sort((a, b) => Number(b) - Number(a)),
    otherTitles: otherTitles.sort((a, b) => Number(b.year) - Number(a.year)),
    totalTitles: heaterJackets.length + otherTitles.length,
    eventsCount: eventsPlayed.size
  };
}

export default function MyGolfCard({
  theme,
  rosterPlayer,
  activeEvent,
  activeRound,
  activeCourse,
  events = [],
  courses = [],
  masterPlayers = [],
  scoresMap = {},
  onOpenScorecard,
  onOpenFullModal,
  onSwitchPlayer,
  compact = false
}) {
  if (!rosterPlayer || !activeEvent || !activeRound) return null;

  const useCourseHcp = activeEvent?.useCourseHandicap !== false;
  const team = (activeEvent.teams || []).find((t) => t.id === rosterPlayer.teamId);

  const roundStats = useMemo(
    () =>
      calculatePlayerRoundStats(
        rosterPlayer,
        activeEvent.id,
        activeRound,
        activeCourse,
        scoresMap,
        useCourseHcp
      ),
    [rosterPlayer, activeEvent.id, activeRound, activeCourse, scoresMap, useCourseHcp]
  );

  const careerStats = useMemo(
    () =>
      computePlayerCareerStats(
        rosterPlayer.playerId,
        rosterPlayer.name,
        events,
        courses,
        masterPlayers,
        scoresMap
      ),
    [rosterPlayer.playerId, rosterPlayer.name, events, courses, masterPlayers, scoresMap]
  );

  const hasRatingSlope = Number(activeCourse?.slope) > 0;
  const thruLabel =
    roundStats.thru === 18 ? 'Final' : roundStats.thru > 0 ? `Thru ${roundStats.thru}` : 'Not started';

  return (
    <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden">
      {/* Top Bar */}
      <div className={`${theme.headerBg} text-white px-4 py-3 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          {team ? (
            <span
              className="w-3 h-3 rounded-full ring-2 ring-white/50 shrink-0"
              style={{ backgroundColor: team.color }}
            />
          ) : (
            <UserCheck className={`w-4 h-4 ${theme.accentText} shrink-0`} />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-sm sm:text-base truncate">
                {rosterPlayer.name}
              </span>
              <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-full font-semibold">
                {useCourseHcp && hasRatingSlope
                  ? `CH ${roundStats.courseHandicap} (HI ${rosterPlayer.handicap})`
                  : `HCP ${roundStats.courseHandicap}`}
              </span>
            </div>
            <div className="text-[11px] text-white/75 truncate">
              My Golf Card • {activeRound.name} ({thruLabel})
              {team ? ` • ${team.name}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenFullModal && (
            <button
              type="button"
              onClick={onOpenFullModal}
              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold transition-colors"
            >
              18-Hole Card
            </button>
          )}
          {onSwitchPlayer && (
            <button
              type="button"
              onClick={onSwitchPlayer}
              className="px-2.5 py-1 rounded-lg bg-black/25 hover:bg-black/35 text-[11px] font-semibold text-white/85 transition-colors"
            >
              Switch
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Stat Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-100">
        {/* 1. Active Round Net */}
        <div className="p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            {activeRound.name} Net
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className={`text-xl font-extrabold ${theme.primaryText} tabular-nums`}>
              {roundStats.thru > 0 ? formatToPar(roundStats.netToPar) : '–'}
            </span>
            {roundStats.thru > 0 && (
              <span className="text-xs font-semibold text-stone-500 tabular-nums">
                ({roundStats.netTotal})
              </span>
            )}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {roundStats.thru > 0
              ? `Gross ${roundStats.grossTotal} (${formatToPar(roundStats.grossToPar)})`
              : 'Awaiting tee-off'}
          </div>
        </div>

        {/* 2. Stableford & Thru */}
        <div className="p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Round Progress
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold text-stone-900 tabular-nums">
              {roundStats.thru === 18 ? 'F' : roundStats.thru > 0 ? `${roundStats.thru}/18` : '0/18'}
            </span>
            {roundStats.thru > 0 && (
              <span className="text-xs font-bold text-amber-800 tabular-nums">
                {roundStats.stableford} pts
              </span>
            )}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {roundStats.thru > 0 ? 'Modified Stableford' : 'Ready to score'}
          </div>
        </div>

        {/* 3. Career Match Play W-L-H */}
        <div className="p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
            <Shield className={`w-3 h-3 ${theme.primaryIconText}`} /> Career W–L–H
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            {careerStats.totalMatches > 0 ? (
              <>
                <span className="text-xl font-extrabold font-mono text-stone-900 tabular-nums">
                  <span className="text-emerald-700">{careerStats.wins}</span>–
                  <span className="text-red-700">{careerStats.losses}</span>–
                  <span className="text-stone-500">{careerStats.halves}</span>
                </span>
                {careerStats.winPct !== null && (
                  <span className="text-xs font-semibold text-stone-500">
                    ({careerStats.winPct}%)
                  </span>
                )}
              </>
            ) : (
              <span className="text-xl font-extrabold text-stone-300">0–0–0</span>
            )}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {careerStats.totalMatches > 0
              ? `${Number.isInteger(careerStats.points) ? careerStats.points : careerStats.points.toFixed(1)} career match pts`
              : 'No completed matches yet'}
          </div>
        </div>

        {/* 4. Heater Jackets & Titles */}
        <div className="p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
            <Crown className="w-3 h-3 text-[#C8A24A]" /> Jackets &amp; Titles
          </div>
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            <span className="text-xl font-extrabold text-stone-900 tabular-nums">
              {careerStats.totalTitles}
            </span>
            {careerStats.heaterJackets.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B1E24] text-[#FBF9F2] text-[10px] font-bold">
                <Flame className="w-3 h-3 text-[#C8A24A]" />
                {careerStats.heaterJackets.length} Jacket{careerStats.heaterJackets.length > 1 ? 's' : ''}
              </span>
            )}
            {careerStats.otherTitles.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[10px] font-bold">
                <Trophy className="w-3 h-3 text-sky-700" />
                {careerStats.otherTitles.length} Title{careerStats.otherTitles.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 truncate">
            {careerStats.heaterJackets.filter(Boolean).length > 0
              ? `Heater: ${careerStats.heaterJackets.filter(Boolean).join(', ')}`
              : careerStats.otherTitles.length > 0
              ? careerStats.otherTitles.map((t) => t.name).join(', ')
              : 'Chasing first jacket'}
          </div>
        </div>
      </div>

      {/* Optional Footer Action Bar */}
      {!compact && onOpenScorecard && (
        <div className="px-4 py-2.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
          <span className="text-stone-500 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#C8A24A]" />
            Scorecard auto-filtered to your group
          </span>
          <button
            type="button"
            onClick={onOpenScorecard}
            className={`font-bold ${theme.primaryText} hover:underline inline-flex items-center gap-1`}
          >
            <ClipboardList className="w-3.5 h-3.5" /> Enter My Scores
          </button>
        </div>
      )}
    </div>
  );
}

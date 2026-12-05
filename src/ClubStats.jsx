// src/ClubStats.jsx
// All-Time Club Stats: Career Match Play W-L-H (auto-tracked + optional pre-app/manual adjustment),
// Points / Win %, and Individual Championships ("Jacket Winners" for Heater events only).

import React, { useMemo, useState } from 'react';
import { Award, Check, Crown, Flame, Pencil, Shield, Snowflake, Trophy, X } from 'lucide-react';
import {
  calculateCourseHandicap,
  getFormatById,
  getScrambleTeamHandicap,
  getStrokesForHole
} from './formats';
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

  const sideATeamHcp = isScramble
    ? getScrambleTeamHandicap(sideAIds.map(getCourseHcp))
    : 0;
  const sideBTeamHcp = isScramble
    ? getScrambleTeamHandicap(sideBIds.map(getCourseHcp))
    : 0;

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
        const grossA = Math.min(...aVals);
        scoreA = grossA - (useNet ? getStrokesForHole(sideATeamHcp, h.si) : 0);
      }
      if (bVals.length > 0) {
        const grossB = Math.min(...bVals);
        scoreB = grossB - (useNet ? getStrokesForHole(sideBTeamHcp, h.si) : 0);
      }
    } else {
      const aNets = sideAIds
        .map((pid) => {
          const g = getHoleGross(scoresMap, event.id, round.id, pid, h.number);
          if (g === null) return null;
          const strokes = useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0;
          return g - strokes;
        })
        .filter((v) => v !== null);
      const bNets = sideBIds
        .map((pid) => {
          const g = getHoleGross(scoresMap, event.id, round.id, pid, h.number);
          if (g === null) return null;
          const strokes = useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0;
          return g - strokes;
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

function getManualRecordForSeries(histRec, seriesFilter) {
  const heater = histRec?.heater || { w: 0, l: 0, h: 0 };
  const freezer = histRec?.freezer || { w: 0, l: 0, h: 0 };
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));

  if (seriesFilter === 'heater') {
    return { w: n(heater.w), l: n(heater.l), h: n(heater.h) };
  }
  if (seriesFilter === 'freezer') {
    return { w: n(freezer.w), l: n(freezer.l), h: n(freezer.h) };
  }
  return {
    w: n(heater.w) + n(freezer.w),
    l: n(heater.l) + n(freezer.l),
    h: n(heater.h) + n(freezer.h)
  };
}

export default function ClubStats({
  theme,
  events = [],
  courses = [],
  masterPlayers = [],
  scoresMap = {},
  canManage = false,
  onUpdateMasterPlayer
}) {
  const [seriesFilter, setSeriesFilter] = useState('all'); // 'all' | 'heater' | 'freezer'
  const [sortBy, setSortBy] = useState('titles'); // 'titles' | 'points' | 'winPct'
  const [editingPlayerId, setEditingPlayerId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    heaterW: '0',
    heaterL: '0',
    heaterH: '0',
    freezerW: '0',
    freezerL: '0',
    freezerH: '0'
  });

  const masterPlayersById = useMemo(() => {
    const map = {};
    masterPlayers.forEach((mp) => {
      map[mp.id] = mp;
    });
    return map;
  }, [masterPlayers]);

  const coursesById = useMemo(() => {
    const map = {};
    courses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [courses]);

  const startEditingPlayer = (row) => {
    if (!row.playerId) return;
    const mp = masterPlayersById[row.playerId];
    const hr = mp?.historicalRecord || {};
    setEditingPlayerId(row.playerId);
    setEditDraft({
      heaterW: String(hr.heater?.w ?? 0),
      heaterL: String(hr.heater?.l ?? 0),
      heaterH: String(hr.heater?.h ?? 0),
      freezerW: String(hr.freezer?.w ?? 0),
      freezerL: String(hr.freezer?.l ?? 0),
      freezerH: String(hr.freezer?.h ?? 0)
    });
  };

  const handleSaveManualRecord = async (e) => {
    e.preventDefault();
    if (!editingPlayerId || !onUpdateMasterPlayer) return;
    const clean = (v) => Math.max(0, Math.round(Number(v) || 0));
    await onUpdateMasterPlayer(editingPlayerId, {
      historicalRecord: {
        heater: {
          w: clean(editDraft.heaterW),
          l: clean(editDraft.heaterL),
          h: clean(editDraft.heaterH)
        },
        freezer: {
          w: clean(editDraft.freezerW),
          l: clean(editDraft.freezerL),
          h: clean(editDraft.freezerH)
        }
      }
    });
    setEditingPlayerId(null);
  };

  const statsRows = useMemo(() => {
    const filteredEvents = events.filter((ev) => {
      if (seriesFilter === 'heater') return ev.eventType === 'heater';
      if (seriesFilter === 'freezer') return ev.eventType === 'freezer';
      return true;
    });

    const rowsByKey = {};
    const keyByPlayerId = {};
    const keyByNormName = {};

    const ensureRow = ({ playerId = null, name = 'Unknown' }) => {
      const norm = normalizeName(name);
      let key =
        (playerId && keyByPlayerId[playerId]) ||
        (norm && keyByNormName[norm]) ||
        playerId ||
        `name_${norm}`;

      if (!rowsByKey[key]) {
        rowsByKey[key] = {
          key,
          playerId,
          name: (name || 'Unknown').trim(),
          appWins: 0,
          appLosses: 0,
          appHalves: 0,
          manualWins: 0,
          manualLosses: 0,
          manualHalves: 0,
          eventsPlayed: new Set(),
          heaterJackets: [], // years
          otherTitles: [] // { year, name, eventType }
        };
      }
      if (playerId) {
        keyByPlayerId[playerId] = key;
        if (!rowsByKey[key].playerId) rowsByKey[key].playerId = playerId;
      }
      if (norm) keyByNormName[norm] = key;
      return rowsByKey[key];
    };

    // Seed with masterPlayers and their manual/pre-app W-L-H records
    masterPlayers.forEach((mp) => {
      const row = ensureRow({ playerId: mp.id, name: mp.name });
      const manual = getManualRecordForSeries(mp.historicalRecord, seriesFilter);
      row.manualWins = manual.w;
      row.manualLosses = manual.l;
      row.manualHalves = manual.h;
    });

    // Tally events played, match play W-L-H, and individual championships / jacket winners
    filteredEvents.forEach((ev) => {
      const rosterById = {};
      (ev.roster || []).forEach((rp) => {
        rosterById[rp.playerId] = rp;
        const row = ensureRow({ playerId: rp.playerId, name: rp.name });
        if (!ev.isHistorical) {
          row.eventsPlayed.add(ev.id);
        }
      });

      // Individual Championship / Heater Jacket Winner (skip team-only / group scramble events)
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
        const matchedRoster = (ev.roster || []).find(
          (rp) => normalizeName(rp.name) === normalizeName(winnerName)
        );
        const row = ensureRow({
          playerId: matchedRoster?.playerId || null,
          name: matchedRoster?.name || winnerName
        });
        row.eventsPlayed.add(ev.id);

        if (ev.eventType === 'heater') {
          row.heaterJackets.push(ev.year || '');
        } else {
          row.otherTitles.push({
            year: ev.year || '',
            name: ev.name,
            eventType: ev.eventType || 'custom'
          });
        }
      }

      // Match Play W-L-H across all match rounds
      if (!ev.isHistorical && Array.isArray(ev.rounds)) {
        ev.rounds.forEach((round) => {
          if (!MATCH_PLAY_FORMATS.has(round.format)) return;
          const course = resolveCourseForRound(coursesById[round.courseId], round.teeId);
          (round.groups || []).forEach((group) => {
            (group.matches || []).forEach((match) => {
              const outcome = evaluateMatchOutcome(match, round, ev, course, scoresMap);
              if (!outcome) return;

              outcome.sideAIds.forEach((pid) => {
                const rp = rosterById[pid];
                if (!rp) return;
                const row = ensureRow({ playerId: pid, name: rp.name });
                if (outcome.winner === 'A') row.appWins += 1;
                else if (outcome.winner === 'B') row.appLosses += 1;
                else row.appHalves += 1;
              });

              outcome.sideBIds.forEach((pid) => {
                const rp = rosterById[pid];
                if (!rp) return;
                const row = ensureRow({ playerId: pid, name: rp.name });
                if (outcome.winner === 'B') row.appWins += 1;
                else if (outcome.winner === 'A') row.appLosses += 1;
                else row.appHalves += 1;
              });
            });
          });
        });
      }
    });

    const list = Object.values(rowsByKey)
      .map((r) => {
        const wins = r.appWins + r.manualWins;
        const losses = r.appLosses + r.manualLosses;
        const halves = r.appHalves + r.manualHalves;
        const totalMatches = wins + losses + halves;
        const hasManual = r.manualWins > 0 || r.manualLosses > 0 || r.manualHalves > 0;
        const points = wins + halves * 0.5;
        const winPct = totalMatches > 0 ? (points / totalMatches) * 100 : null;
        const totalTitles = r.heaterJackets.length + r.otherTitles.length;
        return {
          ...r,
          wins,
          losses,
          halves,
          hasManual,
          totalMatches,
          points,
          winPct,
          totalTitles,
          eventsCount: r.eventsPlayed.size,
          heaterJackets: [...r.heaterJackets].sort((a, b) => Number(b) - Number(a)),
          otherTitles: [...r.otherTitles].sort((a, b) => Number(b.year) - Number(a.year))
        };
      })
      .filter((r) => {
        if (seriesFilter === 'heater') {
          return r.totalMatches > 0;
        }
        return canManage || r.totalMatches > 0 || r.totalTitles > 0 || r.eventsCount > 0;
      });

    list.sort((a, b) => {
      if (sortBy === 'points') {
        if (b.points !== a.points) return b.points - a.points;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.totalTitles !== a.totalTitles) return b.totalTitles - a.totalTitles;
      } else if (sortBy === 'winPct') {
        const aPct = a.winPct ?? -1;
        const bPct = b.winPct ?? -1;
        if (bPct !== aPct) return bPct - aPct;
        if (b.totalMatches !== a.totalMatches) return b.totalMatches - a.totalMatches;
      } else {
        if (b.totalTitles !== a.totalTitles) return b.totalTitles - a.totalTitles;
        if (b.heaterJackets.length !== a.heaterJackets.length) {
          return b.heaterJackets.length - a.heaterJackets.length;
        }
        if (b.points !== a.points) return b.points - a.points;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [events, coursesById, masterPlayers, scoresMap, seriesFilter, sortBy, canManage]);

  const totalMatchesLogged = useMemo(() => {
    const sumPlayerMatches = statsRows.reduce((s, r) => s + r.totalMatches, 0);
    return Math.round(sumPlayerMatches / 2);
  }, [statsRows]);

  const totalJackets = useMemo(
    () => statsRows.reduce((s, r) => s + r.heaterJackets.length, 0),
    [statsRows]
  );

  const totalOtherTitles = useMemo(
    () => statsRows.reduce((s, r) => s + r.otherTitles.length, 0),
    [statsRows]
  );

  const editingRow = editingPlayerId
    ? statsRows.find((r) => r.playerId === editingPlayerId)
    : null;

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#C8A24A]" /> All-Time Club Stats
          </h2>
          <p className="text-[11px] text-stone-500">
            Career Match Play W–L–H records, Heater Jacket Winners &amp; Individual Championships.
            {canManage && ' Tap the pencil icon on any golfer to add pre-app W–L–H.'}
          </p>
        </div>

        {/* Series Filter */}
        <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setSeriesFilter('all')}
            className={`px-2.5 py-1 rounded-lg transition-all ${
              seriesFilter === 'all'
                ? `${theme.headerBg} text-white shadow-xs`
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            All Events
          </button>
          <button
            type="button"
            onClick={() => setSeriesFilter('heater')}
            className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-all ${
              seriesFilter === 'heater'
                ? 'bg-[#8B1E24] text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Flame className="w-3 h-3 text-[#C8A24A]" /> Heater
          </button>
          <button
            type="button"
            onClick={() => setSeriesFilter('freezer')}
            className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-all ${
              seriesFilter === 'freezer'
                ? 'bg-[#0F2942] text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Snowflake className="w-3 h-3 text-sky-400" /> Freezer
          </button>
        </div>
      </div>

      {/* Inline Manual / Pre-App W-L-H Editor */}
      {canManage && editingRow && (
        <form
          onSubmit={handleSaveManualRecord}
          className="rounded-xl border border-amber-300 bg-amber-50/60 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-950">
                Pre-App / Manual W–L–H for {editingRow.name}
              </div>
              <div className="text-[11px] text-stone-600">
                Adds onto live app-tracked matches ({editingRow.appWins}–{editingRow.appLosses}–
                {editingRow.appHalves} in this view).
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingPlayerId(null)}
              className="p-1 rounded-lg text-stone-500 hover:bg-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white rounded-lg border border-stone-200 p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-[#8B1E24] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#C8A24A]" /> Heater Pre-App Record
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Wins
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.heaterW}
                    onChange={(e) => setEditDraft((p) => ({ ...p, heaterW: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Losses
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.heaterL}
                    onChange={(e) => setEditDraft((p) => ({ ...p, heaterL: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Halves
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.heaterH}
                    onChange={(e) => setEditDraft((p) => ({ ...p, heaterH: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-stone-200 p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-[#0F2942] flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5 text-sky-500" /> Freezer Pre-App Record
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Wins
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.freezerW}
                    onChange={(e) => setEditDraft((p) => ({ ...p, freezerW: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Losses
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.freezerL}
                    onChange={(e) => setEditDraft((p) => ({ ...p, freezerL: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                    Halves
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editDraft.freezerH}
                    onChange={(e) => setEditDraft((p) => ({ ...p, freezerH: e.target.value }))}
                    className="w-full px-2 py-1 rounded border border-stone-300 text-center text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingPlayerId(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg ${theme.headerBg} text-white text-xs font-bold`}
            >
              <Check className="w-3.5 h-3.5" /> Save Record
            </button>
          </div>
        </form>
      )}

      {/* Quick Summary Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          {seriesFilter !== 'freezer' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[#8B1E24] font-bold">
              <Crown className="w-3 h-3 text-[#C8A24A]" />
              {totalJackets} Heater Jacket{totalJackets === 1 ? '' : 's'}
            </span>
          )}
          {seriesFilter !== 'heater' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 font-bold">
              <Trophy className="w-3 h-3 text-sky-600" />
              {totalOtherTitles} {seriesFilter === 'freezer' ? 'Freezer' : 'Other'} Title
              {totalOtherTitles === 1 ? '' : 's'}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 font-semibold">
            <Shield className="w-3 h-3 text-stone-500" />
            {totalMatchesLogged} Decided Match{totalMatchesLogged === 1 ? '' : 'es'}
          </span>
        </div>

        {/* Sort Control */}
        <div className="flex items-center gap-1.5 text-stone-500">
          <span>Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-stone-50 border border-stone-200 rounded-lg px-2 py-1 text-[11px] font-bold text-stone-800"
          >
            <option value="titles">
              {seriesFilter === 'heater' ? 'Jackets Won' : 'Championships'}
            </option>
            <option value="points">Match Points</option>
            <option value="winPct">Win %</option>
          </select>
        </div>
      </div>

      {/* Stats Table */}
      {statsRows.length === 0 ? (
        <div className="text-xs text-stone-500 py-4 text-center bg-stone-50 rounded-xl border border-stone-100">
          No completed matches or crowned champions in this series yet.
        </div>
      ) : (
        <div className="overflow-x-auto border border-stone-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-500">
                <th className="py-2 px-3 font-bold">Golfer</th>
                <th className="py-2 px-2.5 font-bold text-center">W–L–H</th>
                <th className="py-2 px-2.5 font-bold text-center">Pts</th>
                <th className="py-2 px-2.5 font-bold text-center hidden sm:table-cell">Win %</th>
                <th className="py-2 px-3 font-bold text-right">
                  {seriesFilter === 'heater'
                    ? 'Jacket Winners'
                    : seriesFilter === 'freezer'
                    ? 'Individual Titles'
                    : 'Jackets / Titles'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {statsRows.map((row) => (
                <tr key={row.key} className="hover:bg-stone-50/70">
                  <td className="py-2.5 px-3 font-bold text-stone-900">
                    <div className="flex items-center gap-1.5">
                      <span>{row.name}</span>
                      {canManage && row.playerId && masterPlayersById[row.playerId] && (
                        <button
                          type="button"
                          onClick={() => startEditingPlayer(row)}
                          className={`p-1 text-stone-400 ${theme.primaryHoverText} rounded hover:bg-stone-100`}
                          title="Edit Pre-App / Manual W-L-H"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                  </td>
                  <td className="py-2.5 px-2.5 text-center font-mono font-bold text-stone-800 whitespace-nowrap">
                    {row.totalMatches > 0 ? (
                      <span>
                        <span className="text-emerald-700">{row.wins}</span>–
                        <span className="text-red-700">{row.losses}</span>–
                        <span className="text-stone-500">{row.halves}</span>
                      </span>
                    ) : (
                      <span className="text-stone-300">–</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-center font-bold text-stone-900">
                    {row.totalMatches > 0
                      ? Number.isInteger(row.points)
                        ? row.points
                        : row.points.toFixed(1)
                      : '–'}
                  </td>
                  <td className="py-2.5 px-2.5 text-center text-stone-600 hidden sm:table-cell">
                    {row.winPct !== null ? `${Math.round(row.winPct)}%` : '–'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {row.heaterJackets.length > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B1E24] text-[#FBF9F2] text-[10px] font-bold"
                          title={`Heater Jacket Winner: ${row.heaterJackets.join(', ')}`}
                        >
                          <Crown className="w-3 h-3 text-[#C8A24A]" />
                          {row.heaterJackets.length} Jacket
                          {row.heaterJackets.length > 1 ? 's' : ''}
                          {row.heaterJackets.filter(Boolean).length > 0 && (
                            <span className="text-[#C8A24A] font-normal">
                              ({row.heaterJackets.filter(Boolean).join(', ')})
                            </span>
                          )}
                        </span>
                      )}
                      {row.otherTitles.length > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[10px] font-bold"
                          title={row.otherTitles.map((t) => t.name).join(', ')}
                        >
                          <Trophy className="w-3 h-3 text-sky-700" />
                          {row.otherTitles.length} Title
                          {row.otherTitles.length > 1 ? 's' : ''}
                          {row.otherTitles.filter((t) => t.year).length > 0 && (
                            <span className="text-sky-700 font-normal">
                              ({row.otherTitles.map((t) => t.year).filter(Boolean).join(', ')})
                            </span>
                          )}
                        </span>
                      )}
                      {row.totalTitles === 0 && (
                        <span className="text-stone-300 text-xs">–</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

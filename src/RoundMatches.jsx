// src/RoundMatches.jsx
// Per-round format selector, foursome/pairing builder, and live match scoreboard.

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Lock,
  Plus,
  Settings2,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ROUND_FORMATS,
  createDefaultGroups,
  getFormatById,
  getScrambleTeamHandicap,
  summarizeRound,
} from './formats';

function formatToPar(val) {
  if (val === null || val === undefined) return 'E';
  if (val === 0) return 'E';
  return val > 0 ? `+${val}` : `${val}`;
}

function formatPoints(pts) {
  const num = Number(pts) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Preserves existing foursomes when switching between 2v2 and 1v1 formats.
function convertGroupsForFormat(existingGroups, nextFormatId) {
  const nextFormat = getFormatById(nextFormatId);
  if (!Array.isArray(existingGroups) || existingGroups.length === 0) return [];

  return existingGroups.map((group, gIdx) => {
    const allA = [];
    const allB = [];
    (group.matches || []).forEach((m) => {
      (m.sideA || []).forEach((id) => {
        if (id && !allA.includes(id)) allA.push(id);
      });
      (m.sideB || []).forEach((id) => {
        if (id && !allB.includes(id)) allB.push(id);
      });
    });

    if (nextFormat.mode === 'singles_1v1') {
      const pairCount = Math.max(2, allA.length, allB.length);
      const matches = [];
      for (let i = 0; i < pairCount; i++) {
        if (i < 2 || allA[i] || allB[i]) {
          matches.push({
            id: `${group.id || `g${gIdx + 1}`}-m${i + 1}`,
            sideA: allA[i] ? [allA[i]] : [],
            sideB: allB[i] ? [allB[i]] : [],
            pointsValue: nextFormat.defaultPoints,
          });
        }
      }
      return { ...group, matches };
    }

    return {
      ...group,
      matches: [
        {
          id: `${group.id || `g${gIdx + 1}`}-m1`,
          sideA: allA.slice(0, 2),
          sideB: allB.slice(0, 2),
          pointsValue: nextFormat.defaultPoints,
        },
      ],
    };
  });
}

export default function RoundMatches({
  round,
  teamA = { id: 'teamA', name: 'Team A', color: '#065f46' },
  teamB = { id: 'teamB', name: 'Team B', color: '#1e3a8a' },
  players = [],
  scoresByPlayerId = {},
  holes = [],
  canEdit = true,
  onUpdateRound,
  onSelectGroupForScoring,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [expandedMatches, setExpandedMatches] = useState({});

  const activeFormatId = round?.format || 'best_ball_match';
  const activeFormat = getFormatById(activeFormatId);
  const useNet = round?.useNet !== false;
  const strokesOffLowMan = Boolean(round?.strokesOffLowMan);
  const groups = Array.isArray(round?.groups) ? round.groups : [];

  const playersById = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      if (p?.id) map[p.id] = p;
    });
    return map;
  }, [players]);

  const { teamAPlayers, teamBPlayers } = useMemo(() => {
    const aList = players.filter((p) => (p.teamId ?? p.team) === teamA.id);
    const bList = players.filter((p) => (p.teamId ?? p.team) === teamB.id);

    // Fallback if players don't have explicit team IDs matching teamA/teamB
    if (aList.length === 0 && bList.length === 0 && players.length > 0) {
      const mid = Math.ceil(players.length / 2);
      return {
        teamAPlayers: players.slice(0, mid),
        teamBPlayers: players.slice(mid),
      };
    }
    return { teamAPlayers: aList, teamBPlayers: bList };
  }, [players, teamA.id, teamB.id]);

  const summary = useMemo(
    () =>
      summarizeRound(
        { ...round, format: activeFormatId, groups, strokesOffLowMan },
        {
          playersById,
          scoresByPlayerId,
          holes,
          useNet,
        }
      ),
    [round, activeFormatId, groups, strokesOffLowMan, playersById, scoresByPlayerId, holes, useNet]
  );

  // Track duplicate or unassigned players for editing guardrails
  const { duplicateIds, unassignedPlayers } = useMemo(() => {
    const counts = {};
    groups.forEach((g) => {
      (g.matches || []).forEach((m) => {
        [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
          if (!pid) return;
          counts[pid] = (counts[pid] || 0) + 1;
        });
      });
    });

    const dupes = new Set(Object.keys(counts).filter((pid) => counts[pid] > 1));
    const unassigned = players.filter((p) => !counts[p.id]);
    return { duplicateIds: dupes, unassignedPlayers: unassigned };
  }, [groups, players]);

  const commitRoundPatch = (patch) => {
    if (typeof onUpdateRound !== 'function') return;
    onUpdateRound({
      format: activeFormatId,
      useNet,
      strokesOffLowMan,
      groups,
      ...patch,
    });
  };

  const handleFormatChange = (nextFormatId) => {
    const nextGroups =
      groups.length > 0
        ? convertGroupsForFormat(groups, nextFormatId)
        : createDefaultGroups(
            teamAPlayers.map((p) => p.id),
            teamBPlayers.map((p) => p.id),
            nextFormatId
          );
    commitRoundPatch({ format: nextFormatId, groups: nextGroups });
  };

  const handleAutoGenerate = (shuffle = false) => {
    const aIds = teamAPlayers.map((p) => p.id);
    const bIds = teamBPlayers.map((p) => p.id);
    const nextGroups = createDefaultGroups(
      shuffle ? shuffleArray(aIds) : aIds,
      shuffle ? shuffleArray(bIds) : bIds,
      activeFormatId
    );
    commitRoundPatch({ groups: nextGroups });
  };

  const handleAddGroup = () => {
    const nextNum = groups.length + 1;
    const gId = `group-${Date.now()}`;
    const emptyMatches =
      activeFormat.mode === 'singles_1v1'
        ? [
            { id: `${gId}-m1`, sideA: [], sideB: [], pointsValue: activeFormat.defaultPoints },
            { id: `${gId}-m2`, sideA: [], sideB: [], pointsValue: activeFormat.defaultPoints },
          ]
        : [{ id: `${gId}-m1`, sideA: [], sideB: [], pointsValue: activeFormat.defaultPoints }];

    commitRoundPatch({
      groups: [
        ...groups,
        { id: gId, name: `Group ${nextNum}`, teeTime: '', matches: emptyMatches },
      ],
    });
  };

  const handleDeleteGroup = (groupIdx) => {
    commitRoundPatch({
      groups: groups.filter((_, i) => i !== groupIdx),
    });
  };

  const handleGroupField = (groupIdx, field, value) => {
    const updated = groups.map((g, i) => (i === groupIdx ? { ...g, [field]: value } : g));
    commitRoundPatch({ groups: updated });
  };

  const handleMatchPlayerChange = (groupIdx, matchIdx, sideKey, slotIdx, playerId) => {
    const slots = activeFormat.mode === 'singles_1v1' ? 1 : 2;
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      const matches = (g.matches || []).map((m, mi) => {
        if (mi !== matchIdx) return m;
        const nextSide = Array.from({ length: slots }, (_, idx) => (m[sideKey] || [])[idx] || '');
        nextSide[slotIdx] = playerId;
        return {
          ...m,
          [sideKey]: nextSide.filter(Boolean),
        };
      });
      return { ...g, matches };
    });
    commitRoundPatch({ groups: updated });
  };

  const handleMatchPointsChange = (groupIdx, matchIdx, rawValue) => {
    const val = Math.max(0.5, Number(rawValue) || 1);
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      const matches = (g.matches || []).map((m, mi) =>
        mi === matchIdx ? { ...m, pointsValue: val } : m
      );
      return { ...g, matches };
    });
    commitRoundPatch({ groups: updated });
  };

  const handleAddSinglesMatch = (groupIdx) => {
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      const nextMatches = [
        ...(g.matches || []),
        {
          id: `${g.id}-m${Date.now()}`,
          sideA: [],
          sideB: [],
          pointsValue: activeFormat.defaultPoints,
        },
      ];
      return { ...g, matches: nextMatches };
    });
    commitRoundPatch({ groups: updated });
  };

  const handleRemoveSinglesMatch = (groupIdx, matchIdx) => {
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      return { ...g, matches: (g.matches || []).filter((_, mi) => mi !== matchIdx) };
    });
    commitRoundPatch({ groups: updated });
  };

  const toggleExpandMatch = (key) => {
    setExpandedMatches((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderSideNames = (sideIds) => {
    if (!sideIds || sideIds.length === 0) {
      return <span className="italic text-stone-400">TBD</span>;
    }
    return sideIds.map((pid, idx) => {
      const p = playersById[pid];
      const hcp = p?.handicap ?? p?.hcp ?? 0;
      return (
        <span key={pid} className="inline-flex items-center gap-1">
          {idx > 0 && <span className="text-stone-400">&amp;</span>}
          <span className="font-semibold text-stone-800">{p?.name || 'Unknown'}</span>
          {useNet && !activeFormat.isScramble && (
            <span className="text-[11px] text-stone-500">({hcp})</span>
          )}
        </span>
      );
    });
  };

  const renderPlayerSelect = (groupIdx, matchIdx, sideKey, slotIdx, currentVal, primaryList, fallbackList) => {
    const isDuplicate = currentVal && duplicateIds.has(currentVal);
    return (
      <select
        value={currentVal || ''}
        onChange={(e) => handleMatchPlayerChange(groupIdx, matchIdx, sideKey, slotIdx, e.target.value)}
        className={`w-full rounded-lg border px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
          isDuplicate ? 'border-amber-500 bg-amber-50' : 'border-stone-300'
        }`}
      >
        <option value="">-- Select golfer --</option>
        <optgroup label={sideKey === 'sideA' ? teamA.name : teamB.name}>
          {primaryList.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.handicap ?? p.hcp ?? 0})
            </option>
          ))}
        </optgroup>
        {fallbackList.length > 0 && (
          <optgroup label="Other Roster">
            {fallbackList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.handicap ?? p.hcp ?? 0})
              </option>
            ))}
          </optgroup>
        )}
      </select>
    );
  };

  return (
    <div className="space-y-4">
      {/* Round Format & Team Points Banner */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white shadow-sm overflow-hidden">
        <div className="bg-emerald-950 text-stone-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-xs uppercase tracking-wider text-emerald-300 font-semibold">
                {round?.name || 'Round Matches'}
              </div>
              <div className="text-sm sm:text-base font-bold leading-tight">
                {activeFormat.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-900 text-emerald-100 border border-emerald-700/60">
              {useNet ? (strokesOffLowMan ? 'Net · Off Low' : 'Net · Full HCP') : 'Gross'}
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition ${
                  isEditing
                    ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {isEditing ? <Check className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
                {isEditing ? 'Done' : 'Format & Pairings'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300/80 px-2 py-1">
                <Lock className="w-3 h-3" /> Locked
              </span>
            )}
          </div>
        </div>

        {/* Team Points Strip */}
        <div className="grid grid-cols-3 items-center px-4 py-3 bg-stone-50 border-b border-stone-200">
          <div className="text-left">
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-500 truncate">
              {teamA.name}
            </div>
            <div
              className="text-2xl font-extrabold tabular-nums"
              style={{ color: teamA.color || '#065f46' }}
            >
              {formatPoints(summary.teamAPoints)}
            </div>
          </div>

          <div className="text-center">
            <div className="text-[11px] font-medium text-stone-500">Round Points</div>
            <div className="text-xs font-semibold text-stone-700 mt-0.5">
              {summary.completedMatches} / {summary.totalMatches} Final
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-500 truncate">
              {teamB.name}
            </div>
            <div
              className="text-2xl font-extrabold tabular-nums"
              style={{ color: teamB.color || '#1e3a8a' }}
            >
              {formatPoints(summary.teamBPoints)}
            </div>
          </div>
        </div>
      </div>

      {/* EDIT MODE: Format Selector & Foursome Pairing Builder */}
      {isEditing && canEdit && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 space-y-4">
          {/* Format Picker */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-2">
              Round Format
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {ROUND_FORMATS.map((fmt) => {
                const selected = fmt.id === activeFormatId;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => handleFormatChange(fmt.id)}
                    className={`text-left px-3 py-2.5 rounded-xl border text-sm transition ${
                      selected
                        ? 'bg-emerald-900 text-white border-emerald-900 shadow-sm'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-600'
                    }`}
                  >
                    <div className="font-semibold">{fmt.label}</div>
                    <div className={`text-[11px] mt-0.5 ${selected ? 'text-emerald-200' : 'text-stone-500'}`}>
                      {fmt.mode === 'singles_1v1' ? '1v1 Singles · 2 matches / group' : '2v2 Team · 1 match / group'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Handicap Options */}
          <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-amber-200/80">
            <label className="inline-flex items-center gap-2 text-sm text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={useNet}
                onChange={(e) => commitRoundPatch({ useNet: e.target.checked })}
                className="rounded border-stone-300 text-emerald-800 focus:ring-emerald-700"
              />
              <span className="font-medium">Use Net Handicaps</span>
            </label>

            {useNet && !activeFormat.isScramble && (
              <label className="inline-flex items-center gap-2 text-sm text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={strokesOffLowMan}
                  onChange={(e) => commitRoundPatch({ strokesOffLowMan: e.target.checked })}
                  className="rounded border-stone-300 text-emerald-800 focus:ring-emerald-700"
                />
                <span className="font-medium">Strokes Off Low Man in Match</span>
              </label>
            )}

            {useNet && activeFormat.isScramble && (
              <span className="text-xs text-stone-600">
                Captain&apos;s Choice uses USGA 35% low + 15% high team handicap.
              </span>
            )}
          </div>

          {/* Quick Pairing Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/80">
            <button
              type="button"
              onClick={() => handleAutoGenerate(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900"
            >
              <Users className="w-3.5 h-3.5" /> Auto-Build Foursomes
            </button>
            <button
              type="button"
              onClick={() => handleAutoGenerate(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-50"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle Pairings
            </button>
            <button
              type="button"
              onClick={handleAddGroup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-700 text-xs font-semibold hover:bg-stone-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Group
            </button>
          </div>

          {/* Warnings for Duplicate or Unassigned Golfers */}
          {duplicateIds.size > 0 && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-100 border border-amber-300 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Duplicate assignment detected:{' '}
                <strong>
                  {Array.from(duplicateIds)
                    .map((id) => playersById[id]?.name || id)
                    .join(', ')}
                </strong>{' '}
                appears more than once in this round.
              </span>
            </div>
          )}

          {/* Group Editor Cards */}
          <div className="space-y-3">
            {groups.map((group, gIdx) => (
              <div key={group.id || gIdx} className="rounded-xl bg-white border border-stone-200 p-3 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <input
                      type="text"
                      value={group.name || ''}
                      onChange={(e) => handleGroupField(gIdx, 'name', e.target.value)}
                      placeholder={`Group ${gIdx + 1}`}
                      className="w-28 sm:w-36 rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm font-semibold"
                    />
                    <div className="relative flex items-center">
                      <Clock className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={group.teeTime || ''}
                        onChange={(e) => handleGroupField(gIdx, 'teeTime', e.target.value)}
                        placeholder="8:10 AM"
                        className="w-28 rounded-lg border border-stone-300 pl-7 pr-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(gIdx)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50"
                    title="Delete group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Matches inside this group */}
                <div className="space-y-2.5">
                  {(group.matches || []).map((match, mIdx) => {
                    const isSingles = activeFormat.mode === 'singles_1v1';
                    return (
                      <div
                        key={match.id || mIdx}
                        className="rounded-lg bg-stone-50 border border-stone-2

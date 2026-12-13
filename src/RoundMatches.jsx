// src/RoundMatches.jsx
// Per-round format selector, multi-team foursome/pairing builder, USGA Course Handicap support,
// Individual Championship toggles, live match scoreboard, and clean read-only Spectator Mode.

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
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
  calculateCourseHandicap,
  createDefaultGroupsForTeams,
  getFormatById,
  getScrambleTeamHandicap,
  getTeamFormatHandicap,
  summarizeRound,
} from './formats';
import { EVENT_THEMES } from './seedData';

function formatToPar(val) {
  if (val === null || val === undefined) return 'E';
  if (val === 0) return 'E';
  return val > 0 ? `+${val}` : `${val}`;
}

function formatPoints(pts) {
  const num = Number(pts) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function getGroupSortNumber(groupName = '', groupId = '', fallbackIdx = 9999) {
  const fromName = String(groupName || '').match(/\d+/);
  if (fromName) return Number(fromName[0]);
  const fromId = String(groupId || '').match(/\d+/);
  if (fromId) return Number(fromId[0]);
  return fallbackIdx;
}

// Preserves existing groups when switching between 2v2, 1v1, and 2/3/4-person Group Scramble formats.
function convertGroupsForFormat(existingGroups, nextFormatId, scrambleGroupSize = 4) {
  const nextFormat = getFormatById(nextFormatId);
  if (!Array.isArray(existingGroups) || existingGroups.length === 0) return [];
  const defaultInd = Boolean(nextFormat.defaultCountsForIndividual);
  const result = [];

  existingGroups.forEach((group, gIdx) => {
    const allA = [];
    const allB = [];
    let sideATeamId = '';
    let sideBTeamId = '';
    (group.matches || []).forEach((m) => {
      if (!sideATeamId && m.sideATeamId) sideATeamId = m.sideATeamId;
      if (!sideBTeamId && m.sideBTeamId) sideBTeamId = m.sideBTeamId;
      (m.sideA || []).forEach((id) => {
        if (id && !allA.includes(id)) allA.push(id);
      });
      (m.sideB || []).forEach((id) => {
        if (id && !allB.includes(id)) allB.push(id);
      });
    });

    if (nextFormat.isGroupScramble) {
      if (scrambleGroupSize === 2) {
        const pairA =
          allB.length === 0 && allA.length > 2 ? allA.slice(0, 2) : allA.slice(0, 2);
        const pairB =
          allB.length === 0 && allA.length > 2 ? allA.slice(2, 4) : allB.slice(0, 2);
        result.push({
          ...group,
          matches: [
            {
              id: `${group.id || `g${gIdx + 1}`}-m1`,
              sideA: pairA,
              sideB: pairB,
              sideATeamId,
              sideBTeamId,
              pointsValue: 0,
              countsForIndividual: false,
            },
          ],
        });
        return;
      }

      const combined = [...allA, ...allB.filter((id) => !allA.includes(id))].slice(0, 4);
      result.push({
        ...group,
        matches: [
          {
            id: `${group.id || `g${gIdx + 1}`}-m1`,
            sideA: combined,
            sideB: [],
            sideATeamId,
            sideBTeamId: '',
            pointsValue: 0,
            countsForIndividual: false,
          },
        ],
      });
      return;
    }

    // If coming from a Group Scramble (all players in allA, allB empty), split across Side A & Side B
    const normA = allB.length === 0 && allA.length > 2 ? allA.slice(0, 2) : allA;
    const normB = allB.length === 0 && allA.length > 2 ? allA.slice(2, 4) : allB;

    if (nextFormat.mode === 'singles_1v1') {
      const pairCount = Math.max(2, normA.length, normB.length);
      const matches = [];
      for (let i = 0; i < pairCount; i++) {
        if (i < 2 || normA[i] || normB[i]) {
          matches.push({
            id: `${group.id || `g${gIdx + 1}`}-m${i + 1}`,
            sideA: normA[i] ? [normA[i]] : [],
            sideB: normB[i] ? [normB[i]] : [],
            sideATeamId,
            sideBTeamId,
            pointsValue: nextFormat.defaultPoints,
            countsForIndividual: defaultInd,
          });
        }
      }
      result.push({ ...group, matches });
      return;
    }

    result.push({
      ...group,
      matches: [
        {
          id: `${group.id || `g${gIdx + 1}`}-m1`,
          sideA: normA.slice(0, 2),
          sideB: normB.slice(0, 2),
          sideATeamId,
          sideBTeamId,
          pointsValue: nextFormat.defaultPoints,
          countsForIndividual: defaultInd,
        },
      ],
    });
  });

  return result;
}

export default function RoundMatches({
  theme = EVENT_THEMES.heater,
  round,
  teams = [],
  teamA = { id: 'teamA', name: 'Team A', color: '#065f46' },
  teamB = { id: 'teamB', name: 'Team B', color: '#1e3a8a' },
  players = [],
  scoresByPlayerId = {},
  holes = [],
  course = null,
  useCourseHandicap = true,
  canEdit = true,
  isSpectator = false,
  onUpdateRound,
  onSelectGroupForScoring,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [expandedMatches, setExpandedMatches] = useState({});
  const [pendingBulkAction, setPendingBulkAction] = useState(null); // 'shuffle' | 'autobuild' | null

  useEffect(() => {
    setPendingBulkAction(null);
  }, [round?.id, isEditing]);

  const activeFormatId = round?.format || 'best_ball_match';
  const activeFormat = getFormatById(activeFormatId);
  const scrambleGroupSize = [2, 3, 4].includes(Number(round?.scrambleGroupSize))
    ? Number(round.scrambleGroupSize)
    : 4;
  const useNet = round?.useNet !== false;
  const strokesOffLowMan = Boolean(round?.strokesOffLowMan);
  const groups = Array.isArray(round?.groups) ? round.groups : [];

  const effectiveTeams = useMemo(
    () => (Array.isArray(teams) && teams.length > 0 ? teams : [teamA, teamB]),
    [teams, teamA, teamB]
  );

  const isMultiTeam = effectiveTeams.length > 2;

  const teamsById = useMemo(() => {
    const map = {};
    effectiveTeams.forEach((t) => {
      if (t?.id) map[t.id] = t;
    });
    return map;
  }, [effectiveTeams]);

  const playersById = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      if (p?.id) map[p.id] = p;
    });
    return map;
  }, [players]);

  const getPlayerCH = (player) => {
    const raw = player?.handicap ?? player?.hcp ?? 0;
    return calculateCourseHandicap(raw, course, course?.parTotal, useCourseHandicap);
  };

  const { teamAPlayers, teamBPlayers } = useMemo(() => {
    const aList = players.filter((p) => (p.teamId ?? p.team) === teamA.id);
    const bList = players.filter((p) => (p.teamId ?? p.team) === teamB.id);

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
          course,
          useNet,
          useCourseHandicap,
        }
      ),
    [
      round,
      activeFormatId,
      groups,
      strokesOffLowMan,
      playersById,
      scoresByPlayerId,
      holes,
      course,
      useNet,
      useCourseHandicap,
    ]
  );

  // Sort Matches page cards by numeric group number (Group 1, Group 2, Group 3...) instead of alphabetically
  const sortedSummaryGroups = useMemo(() => {
    const list = Array.isArray(summary.groups) ? [...summary.groups] : [];
    return list
      .map((grp, idx) => ({ grp, idx }))
      .sort((a, b) => {
        const numA = getGroupSortNumber(a.grp?.name, a.grp?.id, a.idx + 1);
        const numB = getGroupSortNumber(b.grp?.name, b.grp?.id, b.idx + 1);
        if (numA !== numB) return numA - numB;
        return a.idx - b.idx;
      })
      .map((entry) => entry.grp);
  }, [summary.groups]);

  const sortedScrambleEntries = useMemo(() => {
    const list = Array.isArray(summary.groupScrambleStandings)
      ? [...summary.groupScrambleStandings]
      : [];
    const groupOrderById = new Map();
    groups.forEach((g, idx) => {
      if (g?.id) groupOrderById.set(g.id, idx + 1);
    });
    return list.sort((a, b) => {
      const numA = getGroupSortNumber(
        a.groupName,
        a.groupId,
        groupOrderById.get(a.groupId) ?? 9999
      );
      const numB = getGroupSortNumber(
        b.groupName,
        b.groupId,
        groupOrderById.get(b.groupId) ?? 9999
      );
      if (numA !== numB) return numA - numB;
      const sideOrder = (s) => (s === 'A' ? 0 : s === 'B' ? 1 : 2);
      const sA = sideOrder(a.sideKey);
      const sB = sideOrder(b.sideKey);
      if (sA !== sB) return sA - sB;
      return (a.displayName || a.groupName || '').localeCompare(
        b.displayName || b.groupName || ''
      );
    });
  }, [summary.groupScrambleStandings, groups]);

  const { duplicateIds, unassignedPlayers, playerGroupMap } = useMemo(() => {
    const counts = {};
    const groupByPlayer = {};
    groups.forEach((g, gIdx) => {
      const gLabel = g.name || `Group ${gIdx + 1}`;
      (g.matches || []).forEach((m) => {
        [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
          if (!pid) return;
          counts[pid] = (counts[pid] || 0) + 1;
          if (!groupByPlayer[pid]) groupByPlayer[pid] = gLabel;
        });
      });
    });

    const dupes = new Set(Object.keys(counts).filter((pid) => counts[pid] > 1));
    const unassigned = players.filter((p) => !counts[p.id]);
    return { duplicateIds: dupes, unassignedPlayers: unassigned, playerGroupMap: groupByPlayer };
  }, [groups, players]);

  const resolveSideTeam = (sideIds, explicitTeamId, fallbackTeam) => {
    for (const pid of sideIds || []) {
      const tId = playersById[pid]?.teamId ?? playersById[pid]?.team;
      if (tId && teamsById[tId]) return teamsById[tId];
    }
    if (explicitTeamId && teamsById[explicitTeamId]) return teamsById[explicitTeamId];
    return fallbackTeam;
  };

  const commitRoundPatch = (patch) => {
    if (typeof onUpdateRound !== 'function') return;
    onUpdateRound({
      format: activeFormatId,
      scrambleGroupSize,
      useNet,
      strokesOffLowMan,
      groups,
      ...patch,
    });
  };

  const handleFormatChange = (nextFormatId) => {
    const nextGroups =
      groups.length > 0
        ? convertGroupsForFormat(groups, nextFormatId, scrambleGroupSize)
        : createDefaultGroupsForTeams(effectiveTeams, players, nextFormatId, false, {
            groupSize: scrambleGroupSize,
          });
    commitRoundPatch({ format: nextFormatId, groups: nextGroups });
  };

  const hasRecordedScores = useMemo(() => {
    return Object.values(scoresByPlayerId || {}).some((arr) => {
      if (Array.isArray(arr)) return arr.some((v) => typeof v === 'number' && v > 0);
      if (arr && typeof arr === 'object') {
        return Object.values(arr).some((v) => typeof v === 'number' && v > 0);
      }
      return false;
    });
  }, [scoresByPlayerId]);

  const isRoundProtected =
    groups.length > 0 &&
    (round?.status === 'live' || round?.status === 'completed' || hasRecordedScores);

  const handleScrambleSizeChange = (nextSize) => {
    const cleanSize = [2, 3, 4].includes(Number(nextSize)) ? Number(nextSize) : 4;
    const nextGroups =
      groups.length > 0
        ? convertGroupsForFormat(groups, activeFormatId, cleanSize)
        : groups;
    commitRoundPatch({ scrambleGroupSize: cleanSize, groups: nextGroups });
  };

  const runAutoGenerate = (shuffle = false, overrideSize = null) => {
    const targetSize = [2, 3, 4].includes(Number(overrideSize))
      ? Number(overrideSize)
      : scrambleGroupSize;
    const nextGroups = createDefaultGroupsForTeams(
      effectiveTeams,
      players,
      activeFormatId,
      shuffle,
      { groupSize: targetSize }
    );
    const mergedGroups = nextGroups.map((g, idx) => {
      const prevName = groups[idx]?.name?.trim() || '';
      const keepPrevName = prevName && !/^(Team|Group)\s*\d+$/i.test(prevName);
      return {
        ...g,
        name: keepPrevName ? prevName : g.name,
        teeTime: groups[idx]?.teeTime || g.teeTime,
      };
    });
    setPendingBulkAction(null);
    commitRoundPatch({ scrambleGroupSize: targetSize, groups: mergedGroups });
  };

  const handleAutoGenerate = (shuffle = false) => {
    if (isRoundProtected) {
      setPendingBulkAction(shuffle ? 'shuffle' : 'autobuild');
      return;
    }
    runAutoGenerate(shuffle);
  };

  const handleAddGroup = () => {
    const nextNum = groups.length + 1;
    const gId = `group-${Date.now()}`;
    const defaultInd = Boolean(activeFormat.defaultCountsForIndividual);
    const emptyMatches =
      activeFormat.mode === 'singles_1v1'
        ? [
            {
              id: `${gId}-m1`,
              sideA: [],
              sideB: [],
              pointsValue: activeFormat.defaultPoints,
              countsForIndividual: defaultInd,
            },
            {
              id: `${gId}-m2`,
              sideA: [],
              sideB: [],
              pointsValue: activeFormat.defaultPoints,
              countsForIndividual: defaultInd,
            },
          ]
        : [
            {
              id: `${gId}-m1`,
              sideA: [],
              sideB: [],
              pointsValue: activeFormat.defaultPoints,
              countsForIndividual: defaultInd,
            },
          ];

    commitRoundPatch({
      groups: [
        ...groups,
        { id: gId, name: `Group ${nextNum}`, teeTime: '', startingHole: 1, matches: emptyMatches },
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
    const slots = activeFormat.isGroupScramble
      ? scrambleGroupSize === 2
        ? 2
        : 4
      : activeFormat.mode === 'singles_1v1'
      ? 1
      : 2;
    const teamKey = sideKey === 'sideA' ? 'sideATeamId' : 'sideBTeamId';
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      const matches = (g.matches || []).map((m, mi) => {
        if (mi !== matchIdx) return m;
        const nextSide = Array.from({ length: slots }, (_, idx) => (m[sideKey] || [])[idx] || '');
        nextSide[slotIdx] = playerId;
        const cleanedSide = nextSide.filter(Boolean);
        const inferredTeamId =
          cleanedSide.map((id) => playersById[id]?.teamId ?? playersById[id]?.team).find(Boolean) || '';
        return {
          ...m,
          [sideKey]: cleanedSide,
          [teamKey]: inferredTeamId,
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

  const handleMatchIndividualChange = (groupIdx, matchIdx, checked) => {
    if (activeFormat.allowIndividual === false) return;
    const updated = groups.map((g, gi) => {
      if (gi !== groupIdx) return g;
      const matches = (g.matches || []).map((m, mi) =>
        mi === matchIdx ? { ...m, countsForIndividual: checked } : m
      );
      return { ...g, matches };
    });
    commitRoundPatch({ groups: updated });
  };

  const handleSetAllIndividual = (checked) => {
    if (activeFormat.allowIndividual === false) return;
    const updated = groups.map((g) => ({
      ...g,
      matches: (g.matches || []).map((m) => ({ ...m, countsForIndividual: checked })),
    }));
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
          countsForIndividual: Boolean(activeFormat.defaultCountsForIndividual),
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
      const ch = getPlayerCH(p);
      return (
        <span key={pid} className="inline-flex items-center gap-1">
          {idx > 0 && <span className="text-stone-400">&amp;</span>}
          <span className="font-semibold text-stone-800">{p?.name || 'Unknown'}</span>
          {useNet && !activeFormat.isScramble && (
            <span className="text-[11px] text-stone-500">({ch})</span>
          )}
        </span>
      );
    });
  };

  const renderPlayerSelect = (groupIdx, matchIdx, sideKey, slotIdx, currentVal, primaryList, fallbackList) => {
    const isDuplicate = currentVal && duplicateIds.has(currentVal);

    const renderOption = (p) => {
      const assignedGroup = playerGroupMap[p.id];
      const takenElsewhere = Boolean(assignedGroup && p.id !== currentVal);
      return (
        <option key={p.id} value={p.id} disabled={takenElsewhere}>
          {p.name} (CH {getPlayerCH(p)})
          {takenElsewhere ? ` · In ${assignedGroup}` : ''}
        </option>
      );
    };

    if (isMultiTeam) {
      return (
        <select
          value={currentVal || ''}
          onChange={(e) => handleMatchPlayerChange(groupIdx, matchIdx, sideKey, slotIdx, e.target.value)}
          className={`w-full rounded-lg border px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 ${theme.primaryFocusRing} ${
            isDuplicate ? 'border-amber-500 bg-amber-50' : 'border-stone-300'
          }`}
        >
          <option value="">-- Select golfer --</option>
          {effectiveTeams.map((t) => {
            const members = players.filter((p) => (p.teamId ?? p.team) === t.id);
            if (members.length === 0) return null;
            return (
              <optgroup key={t.id} label={t.name}>
                {members.map(renderOption)}
              </optgroup>
            );
          })}
        </select>
      );
    }

    return (
      <select
        value={currentVal || ''}
        onChange={(e) => handleMatchPlayerChange(groupIdx, matchIdx, sideKey, slotIdx, e.target.value)}
        className={`w-full rounded-lg border px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 ${theme.primaryFocusRing} ${
          isDuplicate ? 'border-amber-500 bg-amber-50' : 'border-stone-300'
        }`}
      >
        <option value="">-- Select golfer --</option>
        <optgroup label={sideKey === 'sideA' ? teamA.name : teamB.name}>
          {primaryList.map(renderOption)}
        </optgroup>
        {fallbackList.length > 0 && (
          <optgroup label="Other Roster">
            {fallbackList.map(renderOption)}
          </optgroup>
        )}
      </select>
    );
  };

  return (
    <div className="space-y-4">
      {/* Round Format & Team Points Banner */}
      <div className={`rounded-2xl border ${theme.primaryBorderSubtle} bg-white shadow-sm overflow-hidden`}>
        <div className={`${theme.headerBgDark} text-stone-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2`}>
          <div className="flex items-center gap-2">
            <Trophy className={`w-4 h-4 ${theme.accentText} shrink-0`} />
            <div>
              <div className={`text-xs uppercase tracking-wider ${theme.headerSubtitleText} font-semibold`}>
                {round?.name || 'Round Matches'}
              </div>
              <div className="text-sm sm:text-base font-bold leading-tight">
                {activeFormat.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${theme.headerChipBg}`}>
              {useNet ? (strokesOffLowMan ? 'Net · Off Low' : 'Net · Full CH') : 'Gross'}
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition ${
                  isEditing
                    ? `${theme.toggleActive} hover:opacity-90`
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {isEditing ? <Check className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
                {isEditing ? 'Done' : 'Format & Pairings'}
              </button>
            ) : !isSpectator ? (
              <span className={`inline-flex items-center gap-1 text-[11px] ${theme.headerSubtitleText} opacity-80 px-2 py-1`}>
                <Lock className="w-3 h-3" /> Locked
              </span>
            ) : null}
          </div>
        </div>

        {/* Team Points Strip, Field Individual Leader Strip, or Group Scramble Leader Strip */}
        {activeFormat.isGroupScramble ? (
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-stone-800">
              {(() => {
                const top = (summary.groupScrambleStandings || [])[0];
                if (!top || top.holesPlayed === 0) return 'Low Team Overall · Awaiting scores';
                const leaders = summary.groupScrambleStandings.filter((g) => g.rankNum === 1);
                const toPar = useNet ? top.netToPar : top.grossToPar;
                const modeLbl = useNet ? 'Net' : 'Gross';
                return leaders.length > 1
                  ? `Tied for 1st: ${leaders.map((g) => g.displayName || g.groupName).join(' & ')} (${formatToPar(toPar)} ${modeLbl})`
                  : `Leader: ${top.displayName || top.groupName} (${formatToPar(toPar)} ${modeLbl})`;
              })()}
            </div>
            <span className="text-[11px] font-semibold text-stone-500 shrink-0">
              {(summary.groupScrambleStandings || []).length}{' '}
              {(summary.groupScrambleStandings || []).length === 1 ? 'Team' : 'Teams'} ·{' '}
              {summary.groups.length} {summary.groups.length === 1 ? 'Group' : 'Groups'} · Team Champion Only
            </span>
          </div>
        ) : activeFormat.isFieldIndividual ? (
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-stone-800">
              {(() => {
                const top = (summary.fieldStandings || [])[0];
                if (!top || top.holesPlayed === 0) {
                  return activeFormat.isStableford
                    ? 'Stableford Field Leaderboard · Awaiting scores'
                    : 'Individual Field Leaderboard · Awaiting scores';
                }
                const leaders = summary.fieldStandings.filter((s) => s.rankNum === 1);
                const metricText = activeFormat.isStableford
                  ? `${top.stablefordPoints} pts`
                  : `${formatToPar(useNet ? top.netToPar : top.grossToPar)} ${useNet ? 'Net' : 'Gross'}`;
                return leaders.length > 1
                  ? `Tied for 1st: ${leaders.map((s) => s.name.split(' ')[0]).join(' & ')} (${metricText})`
                  : `Leader: ${top.name} (${metricText})`;
              })()}
            </div>
            <span className="text-[11px] font-semibold text-stone-500 shrink-0">
              {(summary.fieldStandings || []).length} Golfers · {summary.groups.length}{' '}
              {summary.groups.length === 1 ? 'Group' : 'Groups'} · Individual Field
            </span>
          </div>
        ) : isMultiTeam ? (
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {effectiveTeams.map((t) => {
                const pts = summary.pointsByTeamId?.[t.id] || 0;
                return (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-stone-200 font-semibold"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: t.color || '#065f46' }}
                    />
                    <span className="text-stone-700">{t.name}:</span>
                    <span className="font-extrabold tabular-nums" style={{ color: t.color || '#065f46' }}>
                      {formatPoints(pts)}
                    </span>
                  </span>
                );
              })}
            </div>
            <span className="text-[11px] font-semibold text-stone-500 shrink-0">
              {summary.completedMatches} / {summary.totalMatches} Final
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-3 items-center px-4 py-3 bg-stone-50 border-b border-stone-200">
            <div className="text-left">
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500 truncate">
                {teamA.name}
              </div>
              <div
                className="text-2xl font-extrabold tabular-nums"
                style={{ color: teamA.color || '#065f46' }}
              >
                {formatPoints(summary.pointsByTeamId?.[teamA.id] ?? summary.teamAPoints)}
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
                {formatPoints(summary.pointsByTeamId?.[teamB.id] ?? summary.teamBPoints)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* EDIT MODE: Format Selector & Foursome Pairing Builder */}
      {isEditing && canEdit && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-4 space-y-4">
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
                        ? theme.formatOptionActive
                        : `bg-white text-stone-700 border-stone-200 ${theme.formatOptionHover}`
                    }`}
                  >
                    <div className="font-semibold">{fmt.label}</div>
                    <div className={`text-[11px] mt-0.5 ${selected ? theme.formatSubActive : 'text-stone-500'}`}>
                      {fmt.description ||
                        (fmt.isGroupScramble
                          ? '2, 3, or 4-Person Scramble · Low team overall'
                          : fmt.mode === 'singles_1v1'
                          ? '1v1 Singles · 2 matches / group'
                          : fmt.isScramble
                          ? '2v2 Team Only · 2 pair scorecards'
                          : '2v2 Team · 1 match / group')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-amber-200/80">
            <label className="inline-flex items-center gap-2 text-sm text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={useNet}
                onChange={(e) => commitRoundPatch({ useNet: e.target.checked })}
                className={`rounded border-stone-300 ${theme.checkboxText} ${theme.primaryAccent}`}
              />
              <span className="font-medium">Use Net Handicaps</span>
            </label>

            {activeFormat.isGroupScramble && (
              <div className="inline-flex items-center gap-1.5">
                <span className="text-xs font-semibold text-stone-600">Team Size:</span>
                <div className="inline-flex rounded-lg border border-stone-300 bg-white overflow-hidden">
                  {[2, 3, 4].map((sz) => {
                    const active = scrambleGroupSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => handleScrambleSizeChange(sz)}
                        className={`px-2.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? `${theme.solidBtn}`
                            : 'text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {sz}-Person
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {useNet && !activeFormat.isScramble && !activeFormat.isFieldIndividual && (
              <label className="inline-flex items-center gap-2 text-sm text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={strokesOffLowMan}
                  onChange={(e) => commitRoundPatch({ strokesOffLowMan: e.target.checked })}
                  className={`rounded border-stone-300 ${theme.checkboxText} ${theme.primaryAccent}`}
                />
                <span className="font-medium">Strokes Off Low Man in Match</span>
              </label>
            )}

            {useNet && activeFormat.isScramble && (
              <span className="text-xs text-stone-600">
                {activeFormat.isGroupScramble
                  ? scrambleGroupSize === 2
                    ? '2-Person Scramble plays in foursomes (2 teams per group) · USGA 35%/15% allowance · Low Team Overall.'
                    : 'Group Scramble uses USGA team allowance (35%/15% for 2-man, 20%/15%/10% for 3-man, 25%/20%/15%/10% for 4-man) · Team Champion only.'
                  : activeFormat.teamHcpRule === 'alt_shot'
                  ? 'Alternate Shot / Foursomes uses 50% of combined partner Course Handicaps (Team Cup only).'
                  : activeFormat.teamHcpRule === 'pinehurst'
                  ? 'Pinehurst / Chapman uses 60% low + 40% high partner Course Handicap (Team Cup only).'
                  : activeFormat.scoring === 'match'
                  ? '2v2 Scramble Match uses USGA 35% low + 15% high Course Handicap · Hole-by-hole Match Play.'
                  : "Captain's Choice uses USGA 35% low + 15% high Course Handicap (Team Cup only)."}
              </span>
            )}

            {!activeFormat.isScramble && (activeFormat.isShamble || activeFormat.scoring === 'high_low' || activeFormat.isSixes || activeFormat.isFieldIndividual) && (
              <span className="text-xs text-stone-600">
                {activeFormat.isShamble
                  ? 'Shamble applies 80% Course Handicap per player · Best drive, then play your own ball (Best Ball Match).'
                  : activeFormat.scoring === 'high_low'
                  ? 'High-Low awards 1 pt for Low Net Ball + 1 pt for High Net Ball on every hole (36 hole pts total).'
                  : activeFormat.isSixes
                  ? '6-6-6 automatically rotates partners inside each foursome on Holes 1–6, 7–12, and 13–18 (3 pts / group).'
                  : activeFormat.isStableford
                  ? 'Net Stableford points: Albatross+ 5, Eagle 4, Birdie 3, Par 2, Bogey 1, Double+ 0.'
                  : 'Individual Field Stroke Play across all tee-time groups · No head-to-head opponents.'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/80">
            <button
              type="button"
              onClick={() => handleAutoGenerate(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${theme.solidBtn} text-xs font-semibold`}
            >
              <Users className="w-3.5 h-3.5" />{' '}
              {activeFormat.isGroupScramble && scrambleGroupSize === 3
                ? 'Auto-Build Threesomes'
                : 'Auto-Build Foursomes'}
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
            {activeFormat.allowIndividual !== false && (
              <>
                <button
                  type="button"
                  onClick={() => handleSetAllIndividual(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-200"
                >
                  All Indiv. On
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllIndividual(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-600 text-xs font-semibold hover:bg-stone-50"
                >
                  All Indiv. Off
                </button>
              </>
            )}
          </div>

          {pendingBulkAction && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-red-900">
              <div className="flex items-start gap-2 flex-1 min-w-[200px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                <span>
                  <strong>
                    {round?.status === 'live'
                      ? 'This round is LIVE'
                      : round?.status === 'completed'
                      ? 'This round is Completed'
                      : 'Scores are already recorded'}
                    {hasRecordedScores && round?.status === 'live' ? ' with scores entered' : ''}.
                  </strong>{' '}
                  {pendingBulkAction === 'shuffle'
                    ? 'Shuffling pairings will reassign golfers into new groups mid-round.'
                    : 'Auto-building foursomes will replace the current groups.'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => runAutoGenerate(pendingBulkAction === 'shuffle')}
                  className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-bold hover:bg-red-800"
                >
                  {pendingBulkAction === 'shuffle' ? 'Yes, Shuffle Pairings' : 'Yes, Rebuild Groups'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingBulkAction(null)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-900 font-bold hover:bg-red-100/60"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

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

          <div className="space-y-3">
            {groups.map((group, gIdx) => (
              <div key={group.id || gIdx} className="rounded-xl bg-white border border-stone-200 p-3 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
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
                    <div className="relative flex items-center">
                      <Flag className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
                      <select
                        value={Number(group.startingHole) || 1}
                        onChange={(e) => handleGroupField(gIdx, 'startingHole', Number(e.target.value) || 1)}
                        aria-label={`Starting hole for ${group.name || `Group ${gIdx + 1}`}`}
                        title="Starting Hole (for split-tee or shotgun starts)"
                        className="rounded-lg border border-stone-300 bg-white pl-7 pr-2 py-1.5 text-xs font-semibold text-stone-700"
                      >
                        {Array.from({ length: 18 }, (_, i) => i + 1).map((hNum) => (
                          <option key={hNum} value={hNum}>
                            Start #{hNum}
                          </option>
                        ))}
                      </select>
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

                <div className="space-y-2.5">
                  {(group.matches || []).map((match, mIdx) => {
                    if (activeFormat.isGroupScramble) {
                      if (scrambleGroupSize === 2) {
                        const pairAIds = (match.sideA || []).slice(0, 2);
                        const pairBIds = (match.sideB || []).slice(0, 2);
                        const pairAHcp = getScrambleTeamHandicap(
                          pairAIds.map((pid) => getPlayerCH(playersById[pid]))
                        );
                        const pairBHcp = getScrambleTeamHandicap(
                          pairBIds.map((pid) => getPlayerCH(playersById[pid]))
                        );
                        const renderScrambleSelect = (sideKey, slotIdx, currentVal) => {
                          const isDuplicate = currentVal && duplicateIds.has(currentVal);
                          return (
                            <select
                              key={`${sideKey}-${slotIdx}`}
                              value={currentVal}
                              onChange={(e) =>
                                handleMatchPlayerChange(gIdx, mIdx, sideKey, slotIdx, e.target.value)
                              }
                              className={`w-full rounded-lg border px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 ${theme.primaryFocusRing} ${
                                isDuplicate ? 'border-amber-500 bg-amber-50' : 'border-stone-300'
                              }`}
                            >
                              <option value="">-- Golfer {slotIdx + 1} --</option>
                              {players.map((p) => {
                                const assignedGroup = playerGroupMap[p.id];
                                const takenElsewhere = Boolean(assignedGroup && p.id !== currentVal);
                                return (
                                  <option key={p.id} value={p.id} disabled={takenElsewhere}>
                                    {p.name} (CH {getPlayerCH(p)})
                                    {takenElsewhere ? ` · In ${assignedGroup}` : ''}
                                  </option>
                                );
                              })}
                            </select>
                          );
                        };
                        return (
                          <div
                            key={match.id || mIdx}
                            className="rounded-lg bg-stone-50 border border-stone-200/80 p-2.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-stone-700">
                                Two 2-Person Scramble Teams (Playing Together)
                              </span>
                              <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-600 font-semibold">
                                Low Team Overall · Field
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5 rounded-lg bg-white border border-stone-200 p-2">
                                <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
                                  <span>Team 1</span>
                                  {useNet && pairAIds.length > 0 && (
                                    <span className="text-stone-500">Team HCP {pairAHcp}</span>
                                  )}
                                </div>
                                {renderScrambleSelect('sideA', 0, pairAIds[0] || '')}
                                {renderScrambleSelect('sideA', 1, pairAIds[1] || '')}
                              </div>
                              <div className="space-y-1.5 rounded-lg bg-white border border-stone-200 p-2">
                                <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
                                  <span>Team 2</span>
                                  {useNet && pairBIds.length > 0 && (
                                    <span className="text-stone-500">Team HCP {pairBHcp}</span>
                                  )}
                                </div>
                                {renderScrambleSelect('sideB', 0, pairBIds[0] || '')}
                                {renderScrambleSelect('sideB', 1, pairBIds[1] || '')}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const squadIds = [
                        ...(match.sideA || []),
                        ...(match.sideB || []).filter((id) => !(match.sideA || []).includes(id)),
                      ].slice(0, 4);
                      const squadHcp = getScrambleTeamHandicap(
                        squadIds.map((pid) => getPlayerCH(playersById[pid]))
                      );
                      const slotCount = Math.min(4, Math.max(scrambleGroupSize, squadIds.length));
                      const slotIndices = Array.from({ length: slotCount }, (_, i) => i);
                      return (
                        <div
                          key={match.id || mIdx}
                          className="rounded-lg bg-stone-50 border border-stone-200/80 p-2.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-stone-700">
                              Scramble Team ({scrambleGroupSize}-Person)
                            </span>
                            <div className="flex items-center gap-2">
                              {useNet && squadIds.length > 0 && (
                                <span className="px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700 font-semibold">
                                  Team HCP {squadHcp}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-600 font-semibold">
                                Low Team Overall
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {slotIndices.map((slotIdx) => {
                              const currentVal = squadIds[slotIdx] || '';
                              const isDuplicate = currentVal && duplicateIds.has(currentVal);
                              return (
                                <select
                                  key={slotIdx}
                                  value={currentVal}
                                  onChange={(e) =>
                                    handleMatchPlayerChange(gIdx, mIdx, 'sideA', slotIdx, e.target.value)
                                  }
                                  className={`w-full rounded-lg border px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 ${theme.primaryFocusRing} ${
                                    isDuplicate ? 'border-amber-500 bg-amber-50' : 'border-stone-300'
                                  }`}
                                >
                                  <option value="">-- Golfer {slotIdx + 1} --</option>
                                  {players.map((p) => {
                                    const assignedGroup = playerGroupMap[p.id];
                                    const takenElsewhere = Boolean(assignedGroup && p.id !== currentVal);
                                    return (
                                      <option key={p.id} value={p.id} disabled={takenElsewhere}>
                                        {p.name} (CH {getPlayerCH(p)})
                                        {takenElsewhere ? ` · In ${assignedGroup}` : ''}
                                      </option>
                                    );
                                  })}
                                </select>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    const isSingles = activeFormat.mode === 'singles_1v1';
                    const sideATeam = resolveSideTeam(match.sideA, match.sideATeamId, teamA);
                    const sideBTeam = resolveSideTeam(match.sideB, match.sideBTeamId, teamB);
                    return (
                      <div
                        key={match.id || mIdx}
                        className="rounded-lg bg-stone-50 border border-stone-200/80 p-2.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-stone-600">
                            {isSingles ? `1v1 Match ${mIdx + 1}` : '2v2 Team Match'}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {activeFormat.allowIndividual === false ? (
                              <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-600 font-semibold">
                                Team Only
                              </span>
                            ) : (
                              <label className="inline-flex items-center gap-1 text-stone-700 cursor-pointer bg-white px-2 py-0.5 rounded border border-stone-200">
                                <input
                                  type="checkbox"
                                  checked={Boolean(match.countsForIndividual)}
                                  onChange={(e) => handleMatchIndividualChange(gIdx, mIdx, e.target.checked)}
                                  className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                                />
                                <span className="font-semibold">Indiv.</span>
                              </label>
                            )}
                            <label className="inline-flex items-center gap-1 text-stone-500">
                              <span>Pts:</span>
                              <input
                                type="number"
                                step="0.5"
                                min="0.5"
                                value={match.pointsValue ?? 1}
                                onChange={(e) => handleMatchPointsChange(gIdx, mIdx, e.target.value)}
                                className="w-14 rounded border border-stone-300 bg-white px-1.5 py-0.5 text-xs text-center font-semibold"
                              />
                            </label>
                            {isSingles && (group.matches || []).length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSinglesMatch(gIdx, mIdx)}
                                className="text-stone-400 hover:text-red-600"
                                title="Remove match"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1.5">
                            <div
                              className="text-[11px] font-bold uppercase tracking-wide"
                              style={{ color: sideATeam.color || '#065f46' }}
                            >
                              {isMultiTeam ? sideATeam.name || 'Side A' : teamA.name}
                            </div>
                            {renderPlayerSelect(gIdx, mIdx, 'sideA', 0, match.sideA?.[0], teamAPlayers, teamBPlayers)}
                            {!isSingles &&
                              renderPlayerSelect(gIdx, mIdx, 'sideA', 1, match.sideA?.[1], teamAPlayers, teamBPlayers)}
                          </div>

                          <div className="space-y-1.5">
                            <div
                              className="text-[11px] font-bold uppercase tracking-wide"
                              style={{ color: sideBTeam.color || '#1e3a8a' }}
                            >
                              {isMultiTeam ? sideBTeam.name || 'Side B' : teamB.name}
                            </div>
                            {renderPlayerSelect(gIdx, mIdx, 'sideB', 0, match.sideB?.[0], teamBPlayers, teamAPlayers)}
                            {!isSingles &&
                              renderPlayerSelect(gIdx, mIdx, 'sideB', 1, match.sideB?.[1], teamBPlayers, teamAPlayers)}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {activeFormat.mode === 'singles_1v1' && (
                    <button
                      type="button"
                      onClick={() => handleAddSinglesMatch(gIdx)}
                      className={`text-xs font-semibold ${theme.primaryText} ${theme.primaryHoverText} inline-flex items-center gap-1`}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add 1v1 Match to {group.name || `Group ${gIdx + 1}`}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {unassignedPlayers.length > 0 && (
            <div className="rounded-lg bg-white border border-stone-200 px-3 py-2 text-xs text-stone-600">
              <span className="font-semibold text-stone-700">Unassigned ({unassignedPlayers.length}): </span>
              {unassignedPlayers.map((p) => p.name).join(', ')}
            </div>
          )}
        </div>
      )}

      {/* LIVE MATCHES VIEW */}
      {summary.groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center space-y-3">
          <Users className="w-8 h-8 text-stone-400 mx-auto" />
          <div>
            <div className="font-bold text-stone-800">No groups or pairings set for this round</div>
            <p className="text-xs text-stone-500 mt-1">
              {isSpectator
                ? 'Pairings for this round have not been posted yet.'
                : `Build your foursomes for ${activeFormat.label} to track live head-to-head scoring.`}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                handleAutoGenerate(false);
                setIsEditing(true);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${theme.solidBtn} text-sm font-semibold`}
            >
              <Plus className="w-4 h-4" /> Set Up Round Pairings
            </button>
          )}
        </div>
      ) : activeFormat.isGroupScramble ? (
        <div className="space-y-3">
          {sortedScrambleEntries.map((sr, idx) => {
            const rawGroup = groups.find((g) => g.id === sr.groupId) || groups[idx];
            const expandKey = `scramble-${sr.entryKey || sr.groupId || idx}`;
            const isExpanded = Boolean(expandedMatches[expandKey]);
            const toPar = useNet ? sr.netToPar : sr.grossToPar;
            const totalScore = useNet ? sr.netTotal : sr.grossTotal;
            const groupTeam = sr.teamId ? teamsById[sr.teamId] : null;
            const isPairEntry = sr.sideKey === 'A' || sr.sideKey === 'B';
            const badgeColor =
              sr.holesPlayed === 0
                ? { backgroundColor: '#f5f5f4', color: '#57534e' }
                : toPar < 0
                ? { backgroundColor: '#b91c1c', color: '#ffffff' }
                : toPar === 0
                ? { backgroundColor: '#292524', color: '#ffffff' }
                : { backgroundColor: '#e7e5e4', color: '#292524' };

            const hasHeaderMeta =
              isPairEntry ||
              Boolean(sr.teeTime) ||
              Number(rawGroup?.startingHole) > 1 ||
              Boolean(rawGroup?.id && round?.groupAttestations?.[rawGroup.id]);

            return (
              <div
                key={expandKey}
                className={`rounded-2xl border bg-white shadow-xs overflow-hidden ${
                  sr.rankNum === 1 && sr.holesPlayed > 0 ? theme.primaryBorder : 'border-stone-200'
                }`}
              >
                <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-full bg-white border border-stone-200 text-xs font-extrabold text-stone-700 inline-flex items-center justify-center shrink-0">
                      {sr.rankLabel}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {groupTeam && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: groupTeam.color || '#8B1E24' }}
                          />
                        )}
                        <span className="font-bold text-sm text-stone-900 truncate">
                          {sr.displayName || sr.groupName}
                        </span>
                      </div>
                      {hasHeaderMeta && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          {isPairEntry && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 bg-white px-2 py-0.5 rounded-full border border-stone-200 leading-none shrink-0">
                              {sr.groupName}
                              {sr.teeTime ? ` · ${sr.teeTime}` : ''}
                            </span>
                          )}
                          {!isPairEntry && sr.teeTime && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 bg-white px-2 py-0.5 rounded-full border border-stone-200 leading-none shrink-0">
                              <Clock className="w-3 h-3" /> {sr.teeTime}
                            </span>
                          )}
                          {Number(rawGroup?.startingHole) > 1 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 leading-none shrink-0">
                              <Flag className="w-3 h-3" /> Hole {Number(rawGroup.startingHole)} Start
                            </span>
                          )}
                          {rawGroup?.id && round?.groupAttestations?.[rawGroup.id] && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 leading-none shrink-0">
                              <CheckCircle2 className="w-3 h-3" /> Attested
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {typeof onSelectGroupForScoring === 'function' && rawGroup && (
                    <button
                      type="button"
                      onClick={() => onSelectGroupForScoring(rawGroup)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.softBtn} px-2.5 py-1.5 rounded-lg shrink-0 whitespace-nowrap`}
                    >
                      <Flag className="w-3 h-3" /> Score Group
                    </button>
                  )}
                </div>

                <div className="p-3.5">
                  <button
                    type="button"
                    onClick={() => toggleExpandMatch(expandKey)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-semibold text-stone-800 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          {sr.playerIds.length > 0 ? (
                            sr.playerIds.map((pid, pIdx) => (
                              <span key={pid}>
                                {pIdx > 0 && <span className="text-stone-400 mr-1.5">·</span>}
                                {playersById[pid]?.name || 'Unknown'}
                              </span>
                            ))
                          ) : (
                            <span className="italic text-stone-400">No golfers assigned</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-500">
                          {useNet && sr.playerIds.length > 0 && <span>Team HCP {sr.scrambleHcp}</span>}
                          {useNet && sr.playerIds.length > 0 && <span>·</span>}
                          <span>
                            {sr.holesPlayed === 0
                              ? 'Not started'
                              : sr.isComplete
                              ? 'Final (18)'
                              : `Thru ${sr.holesPlayed}`}
                          </span>
                          {sr.holesPlayed > 0 && useNet && (
                            <>
                              <span>·</span>
                              <span>Gross {sr.grossTotal}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {sr.holesPlayed > 0 && (
                          <span className="text-sm font-bold tabular-nums text-stone-700">
                            {totalScore}
                          </span>
                        )}
                        <span
                          className="px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums min-w-[44px] text-center"
                          style={badgeColor}
                        >
                          {sr.holesPlayed > 0 ? formatToPar(toPar) : '–'}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-stone-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-stone-400" />
                        )}
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-stone-100 space-y-2">
                      {[0, 9].map((startIdx) => (
                        <div key={startIdx} className="overflow-x-auto">
                          <table className="w-full text-center text-[11px] border-collapse">
                            <thead>
                              <tr className="bg-stone-100 text-stone-600">
                                <th className="py-1 px-1.5 text-left font-semibold w-14">
                                  {startIdx === 0 ? 'Front' : 'Back'}
                                </th>
                                {sr.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                  <th key={h.holeNumber} className="py-1 px-1 font-semibold">
                                    {h.holeNumber}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              <tr className="text-stone-400">
                                <td className="py-1 px-1.5 text-left">Par</td>
                                {sr.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                  <td key={h.holeNumber} className="py-1 px-1">
                                    {h.par}
                                  </td>
                                ))}
                              </tr>
                              <tr>
                                <td className="py-1 px-1.5 text-left font-semibold text-stone-700">Gross</td>
                                {sr.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                  <td key={h.holeNumber} className="py-1 px-1 tabular-nums text-stone-800">
                                    {h.gross ?? '-'}
                                  </td>
                                ))}
                              </tr>
                              {useNet && (
                                <tr className="bg-stone-50/70">
                                  <td className={`py-1 px-1.5 text-left font-bold ${theme.primaryText}`}>Net</td>
                                  {sr.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                    <td
                                      key={h.holeNumber}
                                      className={`py-1 px-1 tabular-nums font-bold ${
                                        h.net !== null && h.net < h.par ? 'text-red-700' : theme.primaryText
                                      }`}
                                    >
                                      {h.net ?? '-'}
                                    </td>
                                  ))}
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : activeFormat.isFieldIndividual ? (
        <div className="space-y-4">
          {/* Tee-Time Groups Strip for quick "Score Group" access */}
          <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-wider text-stone-600">
                Tee-Time Groups ({summary.groups.length})
              </span>
              <span className="text-[11px] text-stone-500">Tap Score Group to enter scores</span>
            </div>
            <div className="divide-y divide-stone-100">
              {sortedSummaryGroups.map((grp, gIdx) => {
                const rawGroup = groups.find((g) => g.id === grp.id) || groups[gIdx];
                return (
                  <div
                    key={grp.id || gIdx}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-stone-800">
                          {grp.name || `Group ${gIdx + 1}`}
                        </span>
                        {grp.teeTime && (
                          <span className="inline-flex items-center gap-1 text-xs text-stone-500 bg-stone-50 px-2 py-0.5 rounded-full border border-stone-200">
                            <Clock className="w-3 h-3" /> {grp.teeTime}
                          </span>
                        )}
                        {Number(rawGroup?.startingHole) > 1 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            <Flag className="w-3 h-3" /> Hole {Number(rawGroup.startingHole)} Start
                          </span>
                        )}
                        {(rawGroup?.id || grp.id) && round?.groupAttestations?.[rawGroup?.id || grp.id] && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Attested
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5 truncate">
                        {(grp.memberIds || []).length > 0
                          ? grp.memberIds.map((pid) => playersById[pid]?.name || 'Unknown').join(' · ')
                          : 'No golfers assigned'}
                      </div>
                    </div>
                    {typeof onSelectGroupForScoring === 'function' && rawGroup && (
                      <button
                        type="button"
                        onClick={() => onSelectGroupForScoring(rawGroup)}
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.softBtn} px-2.5 py-1 rounded-lg shrink-0`}
                      >
                        <Flag className="w-3 h-3" /> Score Group
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Individual Field Leaderboard */}
          <div className="space-y-2.5">
            {(summary.fieldStandings || []).map((st, idx) => {
              const expandKey = `field-${st.playerId || idx}`;
              const isExpanded = Boolean(expandedMatches[expandKey]);
              const teamObj = st.teamId ? teamsById[st.teamId] : null;
              const toPar = useNet ? st.netToPar : st.grossToPar;
              const badgeStyle =
                st.holesPlayed === 0
                  ? { backgroundColor: '#f5f5f4', color: '#57534e' }
                  : activeFormat.isStableford
                  ? st.rankNum === 1
                    ? { backgroundColor: '#b45309', color: '#ffffff' }
                    : { backgroundColor: '#fef3c7', color: '#92400e' }
                  : toPar < 0
                  ? { backgroundColor: '#b91c1c', color: '#ffffff' }
                  : toPar === 0
                  ? { backgroundColor: '#292524', color: '#ffffff' }
                  : { backgroundColor: '#e7e5e4', color: '#292524' };

              return (
                <div
                  key={expandKey}
                  className={`rounded-2xl border bg-white shadow-xs overflow-hidden ${
                    st.rankNum === 1 && st.holesPlayed > 0 ? theme.primaryBorder : 'border-stone-200'
                  }`}
                >
                  <div className="p-3.5">
                    <button
                      type="button"
                      onClick={() => toggleExpandMatch(expandKey)}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-6 h-6 rounded-full bg-stone-50 border border-stone-200 text-xs font-extrabold text-stone-700 inline-flex items-center justify-center shrink-0">
                            {st.rankLabel}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {teamObj && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: teamObj.color || '#065f46' }}
                                />
                              )}
                              <span className="font-bold text-sm text-stone-900 truncate">
                                {st.name}
                              </span>
                              <span className="text-[11px] text-stone-400">
                                ({useNet ? `CH ${st.courseHcp}` : 'Gross'})
                              </span>
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-2 flex-wrap">
                              {st.groupName && <span>{st.groupName}</span>}
                              {st.groupName && <span>·</span>}
                              <span>
                                {st.holesPlayed === 0
                                  ? 'Not started'
                                  : st.isComplete
                                  ? 'Final (18)'
                                  : `Thru ${st.holesPlayed}`}
                              </span>
                              {st.holesPlayed > 0 && (
                                <>
                                  <span>·</span>
                                  <span>
                                    Gross {st.grossTotal} ({formatToPar(st.grossToPar)})
                                  </span>
                                  {useNet && (
                                    <>
                                      <span>·</span>
                                      <span>
                                        Net {st.netTotal} ({formatToPar(st.netToPar)})
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className="px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums min-w-[54px] text-center"
                            style={badgeStyle}
                          >
                            {st.holesPlayed === 0
                              ? '–'
                              : activeFormat.isStableford
                              ? `${st.stablefordPoints} pts`
                              : formatToPar(toPar)}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-stone-400" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-stone-400" />
                          )}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-stone-100 space-y-2">
                        {[0, 9].map((startIdx) => (
                          <div key={startIdx} className="overflow-x-auto">
                            <table className="w-full text-center text-[11px] border-collapse">
                              <thead>
                                <tr className="bg-stone-100 text-stone-600">
                                  <th className="py-1 px-1.5 text-left font-semibold w-14">
                                    {startIdx === 0 ? 'Front' : 'Back'}
                                  </th>
                                  {st.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                    <th key={h.holeNumber} className="py-1 px-1 font-semibold">
                                      {h.holeNumber}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100">
                                <tr className="text-stone-400">
                                  <td className="py-1 px-1.5 text-left">Par</td>
                                  {st.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                    <td key={h.holeNumber} className="py-1 px-1">
                                      {h.par}
                                    </td>
                                  ))}
                                </tr>
                                <tr>
                                  <td className="py-1 px-1.5 text-left font-semibold text-stone-700">Gross</td>
                                  {st.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                    <td key={h.holeNumber} className="py-1 px-1 tabular-nums text-stone-800">
                                      {h.gross ?? '-'}
                                    </td>
                                  ))}
                                </tr>
                                {useNet && (
                                  <tr className="bg-stone-50/70">
                                    <td className={`py-1 px-1.5 text-left font-bold ${theme.primaryText}`}>Net</td>
                                    {st.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                      <td
                                        key={h.holeNumber}
                                        className={`py-1 px-1 tabular-nums font-bold ${
                                          h.net !== null && h.net < h.par ? 'text-red-700' : theme.primaryText
                                        }`}
                                      >
                                        {h.net ?? '-'}
                                      </td>
                                    ))}
                                  </tr>
                                )}
                                {activeFormat.isStableford && (
                                  <tr className="bg-amber-50/70">
                                    <td className="py-1 px-1.5 text-left font-bold text-amber-900">Pts</td>
                                    {st.holeResults.slice(startIdx, startIdx + 9).map((h) => (
                                      <td
                                        key={h.holeNumber}
                                        className={`py-1 px-1 tabular-nums font-bold ${
                                          h.stablefordPoints >= 3
                                            ? 'text-emerald-700'
                                            : h.stablefordPoints === 0
                                            ? 'text-stone-400'
                                            : 'text-amber-900'
                                        }`}
                                      >
                                        {h.stablefordPoints ?? '-'}
                                      </td>
                                    ))}
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedSummaryGroups.map((group, gIdx) => (
            <div
              key={group.id || gIdx}
              className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-stone-800">
                    {group.name || `Group ${gIdx + 1}`}
                  </span>
                  {group.teeTime && (
                    <span className="inline-flex items-center gap-1 text-xs text-stone-500 bg-white px-2 py-0.5 rounded-full border border-stone-200">
                      <Clock className="w-3 h-3" /> {group.teeTime}
                    </span>
                  )}
                  {Number(group.startingHole) > 1 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      <Flag className="w-3 h-3" /> Hole {Number(group.startingHole)} Start
                    </span>
                  )}
                  {group.id && round?.groupAttestations?.[group.id] && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" /> Attested
                    </span>
                  )}
                </div>

                {typeof onSelectGroupForScoring === 'function' && (
                  <button
                    type="button"
                    onClick={() => onSelectGroupForScoring(group)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.softBtn} px-2.5 py-1 rounded-lg`}
                  >
                    <Flag className="w-3 h-3" /> Score Group
                  </button>
                )}
              </div>

              <div className="divide-y divide-stone-100">
                {group.evaluatedMatches.map((res, mIdx) => {
                  const expandKey = `${group.id || gIdx}-${res.matchId || mIdx}`;
                  const isExpanded = Boolean(expandedMatches[expandKey]);

                  const sideATeam = resolveSideTeam(res.sideA, res.sideATeamId, teamA);
                  const sideBTeam = resolveSideTeam(res.sideB, res.sideBTeamId, teamB);

                  const sideAScrambleHcp = activeFormat.isScramble
                    ? getTeamFormatHandicap(
                        res.sideA.map((pid) => getPlayerCH(playersById[pid])),
                        activeFormat.id
                      )
                    : null;
                  const sideBScrambleHcp = activeFormat.isScramble
                    ? getTeamFormatHandicap(
                        res.sideB.map((pid) => getPlayerCH(playersById[pid])),
                        activeFormat.id
                      )
                    : null;

                  const sideANamesShort = res.sideA
                    .map((pid) => (playersById[pid]?.name || '').split(' ')[0])
                    .filter(Boolean)
                    .join(' & ');
                  const sideBNamesShort = res.sideB
                    .map((pid) => (playersById[pid]?.name || '').split(' ')[0])
                    .filter(Boolean)
                    .join(' & ');

                  const sideALabelDisplay = activeFormat.isSixes
                    ? sideANamesShort || 'Pair A'
                    : sideATeam.name;
                  const sideBLabelDisplay = activeFormat.isSixes
                    ? sideBNamesShort || 'Pair B'
                    : sideBTeam.name;

                  const displayStatus = res.statusText
                    .replace(/^A /, `${sideALabelDisplay} `)
                    .replace(/^B /, `${sideBLabelDisplay} `);

                  const badgeStyle =
                    res.holesPlayed === 0
                      ? { backgroundColor: '#f5f5f4', color: '#57534e' }
                      : res.sideALead > 0
                      ? { backgroundColor: sideATeam.color || '#065f46', color: '#ffffff' }
                      : res.sideALead < 0
                      ? { backgroundColor: sideBTeam.color || '#1e3a8a', color: '#ffffff' }
                      : { backgroundColor: '#fef3c7', color: '#92400e' };

                  const holeSlices =
                    res.holeResults.length <= 9
                      ? [{ label: res.segmentLabel || 'Holes', rows: res.holeResults }]
                      : [
                          { label: 'Front', rows: res.holeResults.slice(0, 9) },
                          { label: 'Back', rows: res.holeResults.slice(9, 18) },
                        ];

                  return (
                    <div key={expandKey} className="p-3.5">
                      {res.segmentLabel && (
                        <div className="mb-2 flex items-center justify-between">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-extrabold uppercase tracking-wider">
                            6-6-6 · {res.segmentLabel}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleExpandMatch(expandKey)}
                        className="w-full text-left"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: sideATeam.color || '#065f46' }}
                                />
                                {renderSideNames(res.sideA)}
                                {useNet && activeFormat.isScramble && res.sideA.length > 0 && (
                                  <span className="text-[11px] text-stone-500">
                                    (Team HCP {sideAScrambleHcp})
                                  </span>
                                )}
                              </div>
                              {activeFormat.scoring === 'stroke' && res.sideATotalNet !== null && (
                                <span className="text-xs font-bold tabular-nums text-stone-700 shrink-0">
                                  {res.sideATotalNet}{' '}
                                  <span className="text-stone-500 font-medium">
                                    ({formatToPar(res.sideAToPar)})
                                  </span>
                                </span>
                              )}
                              {activeFormat.scoring === 'high_low' && res.holesPlayed > 0 && (
                                <span className="text-xs font-bold tabular-nums text-stone-700 shrink-0">
                                  {formatPoints(res.sideAHolePoints)} pts
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 text-sm">
                              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: sideBTeam.color || '#1e3a8a' }}
                                />
                                {renderSideNames(res.sideB)}
                                {useNet && activeFormat.isScramble && res.sideB.length > 0 && (
                                  <span className="text-[11px] text-stone-500">
                                    (Team HCP {sideBScrambleHcp})
                                  </span>
                                )}
                              </div>
                              {activeFormat.scoring === 'stroke' && res.sideBTotalNet !== null && (
                                <span className="text-xs font-bold tabular-nums text-stone-700 shrink-0">
                                  {res.sideBTotalNet}{' '}
                                  <span className="text-stone-500 font-medium">
                                    ({formatToPar(res.sideBToPar)})
                                  </span>
                                </span>
                              )}
                              {activeFormat.scoring === 'high_low' && res.holesPlayed > 0 && (
                                <span className="text-xs font-bold tabular-nums text-stone-700 shrink-0">
                                  {formatPoints(res.sideBHolePoints)} pts
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <div className="flex items-center gap-1.5">
                              {res.countsForIndividual && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-900 border border-amber-300"
                                  title="Counts toward Individual Championship"
                                >
                                  IND
                                </span>
                              )}
                              <span
                                className="px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap"
                                style={badgeStyle}
                              >
                                {displayStatus}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                              <span>
                                {res.holesPlayed === 0
                                  ? 'Not started'
                                  : res.isComplete
                                  ? 'Final'
                                  : `Thru ${res.holesPlayed}`}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-stone-700">
                                {formatPoints(res.sideAPoints)} - {formatPoints(res.sideBPoints)}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </div>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-stone-100 space-y-2">
                          {holeSlices.map((slice) => (
                            <div key={slice.label} className="overflow-x-auto">
                              <table className="w-full text-center text-[11px] border-collapse">
                                <thead>
                                  <tr className="bg-stone-100 text-stone-600">
                                    <th className="py-1 px-1.5 text-left font-semibold w-14">
                                      {slice.label}
                                    </th>
                                    {slice.rows.map((h) => (
                                      <th key={h.holeNumber} className="py-1 px-1 font-semibold">
                                        {h.holeNumber}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-stone-100">
                                  <tr className="text-stone-400">
                                    <td className="py-1 px-1.5 text-left">Par</td>
                                    {slice.rows.map((h) => (
                                      <td key={h.holeNumber} className="py-1 px-1">
                                        {h.par}
                                      </td>
                                    ))}
                                  </tr>
                                  <tr>
                                    <td
                                      className="py-1 px-1.5 text-left font-bold truncate max-w-[56px]"
                                      style={{ color: sideATeam.color || '#065f46' }}
                                    >
                                      {sideALabelDisplay}
                                    </td>
                                    {slice.rows.map((h) => (
                                      <td
                                        key={h.holeNumber}
                                        className={`py-1 px-1 tabular-nums ${
                                          h.winner === 'A' ? 'font-bold rounded' : 'text-stone-700'
                                        }`}
                                        style={
                                          h.winner === 'A'
                                            ? {
                                                backgroundColor: `${sideATeam.color || '#065f46'}22`,
                                                color: sideATeam.color || '#065f46'
                                              }
                                            : undefined
                                        }
                                      >
                                        {activeFormat.scoring === 'high_low' && h.sideAScore !== null
                                          ? `${h.holeAPts}`
                                          : h.sideAScore ?? '-'}
                                      </td>
                                    ))}
                                  </tr>
                                  <tr>
                                    <td
                                      className="py-1 px-1.5 text-left font-bold truncate max-w-[56px]"
                                      style={{ color: sideBTeam.color || '#1e3a8a' }}
                                    >
                                      {sideBLabelDisplay}
                                    </td>
                                    {slice.rows.map((h) => (
                                      <td
                                        key={h.holeNumber}
                                        className={`py-1 px-1 tabular-nums ${
                                          h.winner === 'B' ? 'font-bold rounded' : 'text-stone-700'
                                        }`}
                                        style={
                                          h.winner === 'B'
                                            ? {
                                                backgroundColor: `${sideBTeam.color || '#1e3a8a'}22`,
                                                color: sideBTeam.color || '#1e3a8a'
                                              }
                                            : undefined
                                        }
                                      >
                                        {activeFormat.scoring === 'high_low' && h.sideBScore !== null
                                          ? `${h.holeBPts}`
                                          : h.sideBScore ?? '-'}
                                      </td>
                                    ))}
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// src/ChampionshipBoard.jsx
// Dual Team Cup (Match Points & Field Low Net for 2 to 12 teams) + Individual Champion (Low Net).

import React, { useEffect, useMemo, useState } from 'react';
import { Award, Crown, Trophy } from 'lucide-react';
import { getFormatById, summarizeEventChampionships, summarizeRound } from './formats';
import { EVENT_THEMES } from './seedData';

function formatPts(val) {
  const num = Number(val) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function formatToPar(val) {
  if (val === null || val === undefined) return '–';
  if (val === 0) return 'E';
  return val > 0 ? `+${val}` : `${val}`;
}

export default function ChampionshipBoard({
  theme = EVENT_THEMES.heater,
  rounds = [],
  teams = [],
  teamA = { id: 'teamA', name: 'Team A', color: '#065f46' },
  teamB = { id: 'teamB', name: 'Team B', color: '#1e3a8a' },
  defaultTeamScoringMode = 'match_points',
  players = [],
  scoresByRoundId = {},
  holesByRoundId = {},
  fallbackHoles = [],
  onSelectPlayer,
  activeRoundName = '',
  courseByRoundId = {},
  useCourseHandicap = true,
  activeRoundId = null,
  hideIndividual = false,
}) {
  const [teamMode, setTeamMode] = useState(defaultTeamScoringMode); // 'match_points' | 'field_net'
  const [teamStrokeView, setTeamStrokeView] = useState('net'); // 'net' | 'gross'
  const [indViewMode, setIndViewMode] = useState('net'); // 'net' | 'gross'
  const [scrambleViewMode, setScrambleViewMode] = useState('net'); // 'net' | 'gross'

  useEffect(() => {
    setTeamMode(defaultTeamScoringMode || 'match_points');
  }, [defaultTeamScoringMode]);

  const effectiveTeams = useMemo(
    () => (Array.isArray(teams) && teams.length > 0 ? teams : [teamA, teamB]),
    [teams, teamA, teamB]
  );

  const champ = useMemo(
    () =>
      summarizeEventChampionships(rounds, {
        players,
        teams: effectiveTeams,
        scoresByRoundId,
        holesByRoundId,
        fallbackHoles,
        courseByRoundId,
        useCourseHandicap,
      }),
    [rounds, players, effectiveTeams, scoresByRoundId, holesByRoundId, fallbackHoles, courseByRoundId, useCourseHandicap]
  );

  const rankedTeams = useMemo(() => {
    const list =
      teamMode === 'field_net'
        ? [...champ.teamStandingsByNet]
        : [...champ.teamStandingsByPoints];

    if (teamMode === 'field_net' && teamStrokeView === 'gross') {
      list.sort((a, b) => {
        if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
        if (a.holesPlayed === 0) return 1;
        if (b.holesPlayed === 0) return -1;
        if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
        if (a.grossTotal !== b.grossTotal) return a.grossTotal - b.grossTotal;
        return a.name.localeCompare(b.name);
      });
    }

    const scoreFor = (t) => {
      if (teamMode === 'field_net') {
        if (t.holesPlayed === 0) return null;
        return teamStrokeView === 'gross' ? t.grossToPar : t.netToPar;
      }
      return t.matchesPlayed === 0 && t.matchPoints === 0 ? null : t.matchPoints;
    };

    return list.map((t) => {
      const val = scoreFor(t);
      if (val === null) return { ...t, rankLabel: '–', rankNum: 999 };
      const firstIdx = list.findIndex((x) => scoreFor(x) === val);
      const countSame = list.filter((x) => scoreFor(x) === val).length;
      const rankNum = firstIdx + 1;
      return { ...t, rankLabel: countSame > 1 ? `T${rankNum}` : String(rankNum), rankNum };
    });
  }, [champ.teamStandingsByNet, champ.teamStandingsByPoints, teamMode, teamStrokeView]);

  const rankedIndividuals = useMemo(() => {
    const list = [...champ.individualStandings];
    if (indViewMode === 'gross') {
      list.sort((a, b) => {
        if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
        if (a.holesPlayed === 0) return 1;
        if (b.holesPlayed === 0) return -1;
        if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
        if (a.grossTotal !== b.grossTotal) return a.grossTotal - b.grossTotal;
        return a.name.localeCompare(b.name);
      });
    }

    const scoreFor = (p) =>
      p.holesPlayed === 0 ? null : indViewMode === 'gross' ? p.grossToPar : p.netToPar;

    return list.map((p) => {
      const val = scoreFor(p);
      if (val === null) return { ...p, rankLabel: '–', rankNum: 999 };
      const firstIdx = list.findIndex((x) => scoreFor(x) === val);
      const countSame = list.filter((x) => scoreFor(x) === val).length;
      const rankNum = firstIdx + 1;
      const rankLabel = countSame > 1 ? `T${rankNum}` : String(rankNum);
      return { ...p, rankLabel, rankNum };
    });
  }, [champ.individualStandings, indViewMode]);

  const showIndividualCard = !hideIndividual && !champ.isTeamOnlyEvent;
  const showGroupScrambleHero = Boolean(champ.isGroupScrambleEvent);

  const rankedScrambleGroups = useMemo(() => {
    const list = [...(champ.groupScrambleStandings || [])];
    if (scrambleViewMode === 'gross') {
      list.sort((a, b) => {
        if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
        if (a.holesPlayed === 0) return 1;
        if (b.holesPlayed === 0) return -1;
        if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
        if (a.grossTotal !== b.grossTotal) return a.grossTotal - b.grossTotal;
        return a.name.localeCompare(b.name);
      });
    }
    const scoreFor = (g) =>
      g.holesPlayed === 0 ? null : scrambleViewMode === 'gross' ? g.grossToPar : g.netToPar;

    return list.map((g) => {
      const val = scoreFor(g);
      if (val === null) return { ...g, rankLabel: '–', rankNum: 999 };
      const firstIdx = list.findIndex((x) => scoreFor(x) === val);
      const countSame = list.filter((x) => scoreFor(x) === val).length;
      const rankNum = firstIdx + 1;
      return { ...g, rankLabel: countSame > 1 ? `T${rankNum}` : String(rankNum), rankNum };
    });
  }, [champ.groupScrambleStandings, scrambleViewMode]);

  const scrambleLeadText = useMemo(() => {
    const top = rankedScrambleGroups[0];
    if (!top || top.rankNum === 999) return 'Awaiting round scores';
    const leaders = rankedScrambleGroups.filter((g) => g.rankNum === 1);
    const toPar = scrambleViewMode === 'gross' ? top.grossToPar : top.netToPar;
    const total = scrambleViewMode === 'gross' ? top.grossTotal : top.netTotal;
    const modeLbl = scrambleViewMode === 'gross' ? 'Gross' : 'Net';
    return leaders.length > 1
      ? `Tied: ${leaders.map((g) => g.name).slice(0, 2).join(' & ')} (${formatToPar(toPar)} ${modeLbl})`
      : `Leader: ${top.name} (${formatToPar(toPar)} ${modeLbl} · ${total})`;
  }, [rankedScrambleGroups, scrambleViewMode]);

  const isTwoTeamPointsHero = effectiveTeams.length === 2 && teamMode === 'match_points';

  const teamLeadText = useMemo(() => {
    if (isTwoTeamPointsHero) {
      const t0 = effectiveTeams[0];
      const t1 = effectiveTeams[1];
      const p0 = champ.teamStandingsByPoints.find((t) => t.teamId === t0.id)?.matchPoints ?? champ.teamATotalPoints;
      const p1 = champ.teamStandingsByPoints.find((t) => t.teamId === t1.id)?.matchPoints ?? champ.teamBTotalPoints;
      if (p0 === p1) return p0 === 0 ? 'Event Not Started' : 'All Square';
      return p0 > p1
        ? `${t0.name} leads by ${formatPts(p0 - p1)}`
        : `${t1.name} leads by ${formatPts(p1 - p0)}`;
    }

    const top = rankedTeams[0];
    if (!top || top.rankNum === 999) return 'Awaiting round scores';
    const leaders = rankedTeams.filter((t) => t.rankNum === 1);
    const strokeToPar = teamStrokeView === 'gross' ? top.grossToPar : top.netToPar;
    const strokeTotal = teamStrokeView === 'gross' ? top.grossTotal : top.netTotal;
    const strokeLabel = teamStrokeView === 'gross' ? 'Gross' : 'Net';
    const valStr =
      teamMode === 'field_net'
        ? `${formatToPar(strokeToPar)} ${strokeLabel} · ${strokeTotal}`
        : `${formatPts(top.matchPoints)} pts`;
    return leaders.length > 1
      ? `Tied: ${leaders.map((t) => t.name).slice(0, 2).join(' & ')} (${valStr})`
      : `Leader: ${top.name} (${valStr})`;
  }, [isTwoTeamPointsHero, effectiveTeams, champ, rankedTeams, teamMode, teamStrokeView]);

  const topInd = rankedIndividuals[0];
  const hasIndLeader = Boolean(topInd && topInd.holesPlayed > 0);
  const topLeaders = hasIndLeader ? rankedIndividuals.filter((p) => p.rankNum === 1) : [];

  const leaderHeadline = !hasIndLeader
    ? champ.totalQualifyingMatches > 0
      ? 'Awaiting qualifying round scores'
      : 'Select IND matches in any round'
    : topLeaders.length > 1
    ? `Tied: ${topLeaders.map((p) => p.name.split(' ')[0]).join(' & ')} (${formatToPar(
        indViewMode === 'gross' ? topInd.grossToPar : topInd.netToPar
      )})`
    : `Leader: ${topInd.name} (${formatToPar(
        indViewMode === 'gross' ? topInd.grossToPar : topInd.netToPar
      )} · ${indViewMode === 'gross' ? topInd.grossTotal : topInd.netTotal})`;

  const qualifyingSubtitle =
    champ.qualifyingRoundNames.length > 0
      ? `Low ${indViewMode === 'gross' ? 'Gross' : 'Net'} · ${champ.qualifyingRoundNames.join(', ')}`
      : 'Low Net · No Qualifying Rounds';

  const teamById = useMemo(() => {
    const map = {};
    effectiveTeams.forEach((t) => {
      map[t.id] = t;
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

  const liveMatchesSummary = useMemo(() => {
    if (!Array.isArray(rounds) || rounds.length === 0) return null;
    const targetRound =
      rounds.find((r) => r.status === 'live') ||
      rounds.find((r) => r.id === activeRoundId) ||
      rounds[0];
    if (!targetRound || !Array.isArray(targetRound.groups) || targetRound.groups.length === 0) {
      return null;
    }
    const rId = targetRound.id;
    const roundCourse = courseByRoundId[rId] || null;
    const holes = holesByRoundId[rId] || roundCourse?.holes || fallbackHoles;
    const fmt = getFormatById(targetRound.format);
    const sum = summarizeRound(targetRound, {
      playersById,
      scoresByPlayerId: scoresByRoundId[rId] || {},
      holes,
      course: roundCourse,
      useNet: targetRound.useNet !== false,
      useCourseHandicap,
    });

    const matches = [];
    (sum.groups || []).forEach((grp, gIdx) => {
      (grp.evaluatedMatches || []).forEach((res, mIdx) => {
        if ((res.sideA || []).length === 0 && (res.sideB || []).length === 0) return;
        const tA = (res.sideATeamId && teamById[res.sideATeamId]) || effectiveTeams[0] || teamA;
        const tB = (res.sideBTeamId && teamById[res.sideBTeamId]) || effectiveTeams[1] || teamB;
        const sideANames = (res.sideA || [])
          .map((pid) => (playersById[pid]?.name || 'TBD').split(' ')[0])
          .join(' & ');
        const sideBNames = (res.sideB || [])
          .map((pid) => (playersById[pid]?.name || 'TBD').split(' ')[0])
          .join(' & ');
        const statusLabel = res.statusText
          .replace(/^A /, `${tA.name} `)
          .replace(/^B /, `${tB.name} `);
        const badgeColor =
          res.holesPlayed === 0
            ? '#78716c'
            : res.sideALead > 0
            ? tA.color || '#065f46'
            : res.sideALead < 0
            ? tB.color || '#1e3a8a'
            : '#b45309';

        matches.push({
          key: `${grp.id || gIdx}-${res.matchId || mIdx}`,
          groupName: grp.name || `G${gIdx + 1}`,
          sideANames: sideANames || tA.name,
          sideBNames: sideBNames || tB.name,
          tAColor: tA.color || '#065f46',
          tBColor: tB.color || '#1e3a8a',
          statusLabel,
          badgeColor,
          holesPlayed: res.holesPlayed,
          isComplete: res.isComplete,
        });
      });
    });

    if (matches.length === 0) return null;
    return {
      roundName: targetRound.name || 'Round',
      formatShort: fmt.shortLabel,
      isLive: targetRound.status === 'live',
      matches,
    };
  }, [rounds, activeRoundId, courseByRoundId, holesByRoundId, fallbackHoles, playersById, scoresByRoundId, useCourseHandicap, teamById, effectiveTeams, teamA, teamB]);

  if (showGroupScrambleHero) {
    return (
      <div className="space-y-4">
        <div className={`rounded-2xl border ${theme.primaryBorderSubtle} bg-white shadow-sm overflow-hidden`}>
          <div className={`${theme.headerBgDark} text-stone-50 px-4 py-3 flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 min-w-0">
              <Trophy className={`w-4 h-4 ${theme.accentText} shrink-0`} />
              <div className="min-w-0">
                <div className={`text-[11px] uppercase tracking-wider ${theme.headerSubtitleText} font-semibold truncate`}>
                  Team Champion · Low Team Overall ({scrambleViewMode === 'gross' ? 'Gross' : 'Net'})
                </div>
                <div className="text-sm font-bold truncate">{scrambleLeadText}</div>
              </div>
            </div>

            <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => setScrambleViewMode('net')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  scrambleViewMode === 'net' ? theme.toggleActive : theme.toggleInactive
                }`}
              >
                Net
              </button>
              <button
                type="button"
                onClick={() => setScrambleViewMode('gross')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  scrambleViewMode === 'gross' ? theme.toggleActive : theme.toggleInactive
                }`}
              >
                Gross
              </button>
            </div>
          </div>

          {rankedScrambleGroups.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500">
              No scramble teams set yet. Open <strong>Matches</strong> to build your groups.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {rankedScrambleGroups.map((g) => {
                const toPar = scrambleViewMode === 'gross' ? g.grossToPar : g.netToPar;
                const total = scrambleViewMode === 'gross' ? g.grossTotal : g.netTotal;
                return (
                  <div
                    key={g.groupId}
                    className={`px-4 py-3 flex items-center justify-between gap-2 text-xs ${
                      g.rankNum === 1 && g.holesPlayed > 0 ? theme.softBg50 : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 text-center font-bold text-stone-400 tabular-nums">
                        {g.rankLabel}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: g.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 truncate flex items-center gap-1.5">
                          <span>{g.name}</span>
                          {scrambleViewMode === 'net' && g.members.length > 0 && (
                            <span className="text-[10px] font-semibold text-stone-400">
                              (HCP {g.scrambleHcp})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500 truncate">
                          {g.isPairTeam
                            ? `${g.groupName || 'Group'}${g.teeTime ? ` · ${g.teeTime}` : ''}`
                            : g.members.map((m) => m.name.split(' ')[0]).join(' · ') || 'No golfers'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <span className="text-[11px] text-stone-400">
                        {g.holesPlayed > 0 ? `Thru ${g.holesPlayed}` : '–'}
                      </span>
                      <span className="text-stone-700 font-semibold w-8 text-right">
                        {g.holesPlayed > 0 ? total : '–'}
                      </span>
                      <span
                        className={`font-extrabold px-2.5 py-0.5 rounded-md min-w-[44px] text-center ${
                          g.holesPlayed === 0
                            ? 'text-stone-400'
                            : toPar < 0
                            ? 'bg-red-700 text-white'
                            : toPar === 0
                            ? 'bg-stone-800 text-white'
                            : 'bg-stone-100 text-stone-800'
                        }`}
                      >
                        {g.holesPlayed > 0 ? formatToPar(toPar) : '–'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* TEAM CUP CHAMPIONSHIP */}
      <div
        className={`rounded-2xl border ${theme.primaryBorderSubtle} bg-white shadow-sm overflow-hidden ${
          !showIndividualCard ? 'lg:col-span-2' : ''
        }`}
      >
        <div className={`${theme.headerBgDark} text-stone-50 px-4 py-3 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className={`w-4 h-4 ${theme.accentText} shrink-0`} />
            <div className="min-w-0">
              <div className={`text-[11px] uppercase tracking-wider ${theme.headerSubtitleText} font-semibold truncate`}>
                Team Cup ·{' '}
                {teamMode === 'field_net'
                  ? teamStrokeView === 'gross'
                    ? 'Field Low Gross'
                    : 'Field Low Net'
                  : 'Match Points'}
              </div>
              <div className="text-sm font-bold truncate">{teamLeadText}</div>
            </div>
          </div>

          <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setTeamMode('match_points')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                teamMode === 'match_points' ? theme.toggleActive : theme.toggleInactive
              }`}
            >
              Pts
            </button>
            <button
              type="button"
              onClick={() => setTeamMode('field_net')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                teamMode === 'field_net' ? theme.toggleActive : theme.toggleInactive
              }`}
            >
              Stroke
            </button>
          </div>
        </div>

        {teamMode === 'field_net' && (
          <div className="px-4 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2 text-[11px]">
            <div className="text-stone-500 font-semibold truncate">
              {champ.roundBreakdowns.length > 1
                ? `${champ.roundBreakdowns.length * 18}-Hole Total · ${champ.roundBreakdowns
                    .map((rb, idx) => `R${idx + 1} ${rb.formatLabel}`)
                    .join(' + ')}`
                : champ.roundBreakdowns[0]
                ? `18-Hole Team · ${champ.roundBreakdowns[0].formatLabel}`
                : 'Team Stroke Standings'}
            </div>
            <div className="flex rounded-lg bg-stone-200/80 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setTeamStrokeView('net')}
                className={`px-2 py-0.5 rounded-md font-bold transition ${
                  teamStrokeView === 'net'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Net
              </button>
              <button
                type="button"
                onClick={() => setTeamStrokeView('gross')}
                className={`px-2 py-0.5 rounded-md font-bold transition ${
                  teamStrokeView === 'gross'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Gross
              </button>
            </div>
          </div>
        )}

        {isTwoTeamPointsHero ? (
          <>
            <div className="grid grid-cols-2 divide-x divide-stone-200 bg-stone-50 border-b border-stone-200">
              {effectiveTeams.map((t, idx) => {
                const stat = champ.teamStandingsByPoints.find((s) => s.teamId === t.id);
                const pts = stat ? stat.matchPoints : idx === 0 ? champ.teamATotalPoints : champ.teamBTotalPoints;
                return (
                  <div key={t.id} className="p-4 text-center">
                    <div className="text-xs font-bold uppercase tracking-wide text-stone-500 truncate">
                      {t.name}
                    </div>
                    <div
                      className="text-3xl font-black tabular-nums mt-1"
                      style={{ color: t.color || '#065f46' }}
                    >
                      {formatPts(pts)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="divide-y divide-stone-100">
              {champ.roundBreakdowns.map((rb) => {
                const p0 = rb.pointsByTeamId?.[effectiveTeams[0].id] ?? rb.teamAPoints;
                const p1 = rb.pointsByTeamId?.[effectiveTeams[1].id] ?? rb.teamBPoints;
                return (
                  <div
                    key={rb.roundId}
                    className="px-4 py-2.5 flex items-center justify-between text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-stone-800">{rb.roundName}</span>
                      <span className="text-stone-400 ml-1.5">· {rb.formatLabel}</span>
                    </div>
                    <div className="flex items-center gap-2 font-bold tabular-nums shrink-0">
                      <span style={{ color: effectiveTeams[0].color || '#065f46' }}>
                        {formatPts(p0)}
                      </span>
                      <span className="text-stone-300">-</span>
                      <span style={{ color: effectiveTeams[1].color || '#1e3a8a' }}>
                        {formatPts(p1)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="divide-y divide-stone-100">
            {rankedTeams.map((t) => {
              const displayTotal = teamStrokeView === 'gross' ? t.grossTotal : t.netTotal;
              const displayToPar = teamStrokeView === 'gross' ? t.grossToPar : t.netToPar;
              const showRoundSplits =
                teamMode === 'field_net' && champ.roundBreakdowns.length > 1;
              return (
                <div
                  key={t.teamId}
                  className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${
                    t.rankNum === 1 ? theme.softBg50 : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 text-center font-bold text-stone-400 tabular-nums">
                      {t.rankLabel}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-stone-800 truncate">{t.name}</div>
                      <div className="text-[11px] text-stone-400 truncate">
                        {t.members.map((m) => m.name.split(' ')[0]).join(' & ') || 'No players'}
                      </div>
                      {showRoundSplits && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] font-semibold text-stone-500 tabular-nums">
                          {champ.roundBreakdowns.map((rb, rIdx) => {
                            const rt = t.roundTotals?.[rb.roundId];
                            const played = rt && rt.holesPlayed > 0;
                            const rTot =
                              teamStrokeView === 'gross' ? rt?.grossTotal : rt?.netTotal;
                            const rPar =
                              teamStrokeView === 'gross' ? rt?.grossToPar : rt?.netToPar;
                            return (
                              <span key={rb.roundId} className="whitespace-nowrap">
                                <span className="text-stone-400">R{rIdx + 1}:</span>{' '}
                                {played ? (
                                  <>
                                    <span className="text-stone-700">{rTot}</span>{' '}
                                    <span
                                      className={
                                        rPar < 0
                                          ? 'text-red-700 font-bold'
                                          : rPar === 0
                                          ? 'text-stone-700'
                                          : 'text-stone-500'
                                      }
                                    >
                                      ({formatToPar(rPar)})
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-stone-400">–</span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {teamMode === 'field_net' ? (
                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <span className="text-[11px] text-stone-400">
                        {t.holesPlayed > 0 ? `Thru ${t.holesPlayed}` : '–'}
                      </span>
                      <span className="text-stone-600 font-semibold w-8 text-right">
                        {t.holesPlayed > 0 ? displayTotal : '–'}
                      </span>
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-md min-w-[42px] text-center ${
                          t.holesPlayed === 0
                            ? 'text-stone-400'
                            : displayToPar < 0
                            ? 'bg-red-700 text-white'
                            : displayToPar === 0
                            ? 'bg-stone-800 text-white'
                            : 'bg-stone-100 text-stone-800'
                        }`}
                      >
                        {t.holesPlayed > 0 ? formatToPar(displayToPar) : '–'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 tabular-nums shrink-0">
                      <span className="text-[11px] text-stone-400">
                        {t.matchesPlayed} {t.matchesPlayed === 1 ? 'match' : 'matches'}
                      </span>
                      <span
                        className="font-extrabold px-2.5 py-0.5 rounded-md text-white min-w-[48px] text-center"
                        style={{ backgroundColor: t.color }}
                      >
                        {formatPts(t.matchPoints)} pts
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* INDIVIDUAL CHAMPIONSHIP (LOW NET OVER QUALIFYING ROUNDS) */}
      {showIndividualCard && (
      <div className="rounded-2xl border border-amber-900/15 bg-white shadow-sm overflow-hidden flex flex-col">
        <div className="bg-stone-900 text-stone-50 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold truncate">
                Individual Champion · {qualifyingSubtitle}
              </div>
              <div className="text-sm font-bold truncate">{leaderHeadline}</div>
            </div>
          </div>

          <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setIndViewMode('net')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                indViewMode === 'net' ? 'bg-amber-400 text-stone-950' : 'text-stone-300'
              }`}
            >
              Net
            </button>
            <button
              type="button"
              onClick={() => setIndViewMode('gross')}
              className={`px-2 py-1 rounded-md font-semibold transition ${
                indViewMode === 'gross' ? 'bg-amber-400 text-stone-950' : 'text-stone-300'
              }`}
            >
              Gross
            </button>
          </div>
        </div>

        {champ.totalQualifyingMatches === 0 ? (
          <div className="p-6 text-center text-xs text-stone-500 my-auto">
            <Award className="w-7 h-7 text-stone-300 mx-auto mb-2" />
            No rounds or matches are flagged for the Individual Championship yet. Open{' '}
            <strong>Format &amp; Pairings</strong> on any round and check <strong>Indiv.</strong> on
            the matches you want to count toward Low Net.
          </div>
        ) : (
          <>
            <div className="divide-y divide-stone-100">
              {rankedIndividuals.map((p) => {
                const teamColor = teamById[p.teamId]?.color || '#78716c';
                const toPar = indViewMode === 'gross' ? p.grossToPar : p.netToPar;
                const total = indViewMode === 'gross' ? p.grossTotal : p.netTotal;

                return (
                  <button
                    key={p.playerId}
                    type="button"
                    onClick={() => onSelectPlayer && onSelectPlayer(p.playerId)}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors ${
                      onSelectPlayer ? 'cursor-pointer hover:bg-stone-50' : 'cursor-default'
                    } ${p.rankNum === 1 && hasIndLeader ? 'bg-amber-50/70' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 text-center font-bold text-stone-400 tabular-nums">
                        {p.rankLabel}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: teamColor }}
                      />
                      <span className="font-semibold text-stone-800 truncate">{p.name}</span>
                      <span className="text-[11px] text-stone-400 shrink-0">
                        ({p.handicap})
                      </span>
                    </div>

                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <span className="text-[11px] text-stone-400">
                        {p.holesPlayed > 0 ? `Thru ${p.holesPlayed}` : '–'}
                      </span>
                      <span className="text-stone-600 font-semibold w-8 text-right">
                        {p.holesPlayed > 0 ? total : '–'}
                      </span>
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-md min-w-[42px] text-center ${
                          p.holesPlayed === 0
                            ? 'text-stone-400'
                            : toPar < 0
                            ? 'bg-red-700 text-white'
                            : toPar === 0
                            ? 'bg-stone-800 text-white'
                            : 'bg-stone-100 text-stone-800'
                        }`}
                      >
                        {p.holesPlayed > 0 ? formatToPar(toPar) : '–'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {onSelectPlayer && (
              <div className="px-4 py-2 bg-stone-50 border-t border-stone-100 text-[11px] text-stone-500">
                Tap any player for 18-hole scorecard{activeRoundName ? ` (${activeRoundName})` : ''}
              </div>
            )}
          </>
        )}
      </div>
      )}

      {/* LIVE MATCHES STRIP */}
      {liveMatchesSummary && (
        <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-stone-900">
                {liveMatchesSummary.roundName} Matches
              </span>
              <span className="text-stone-400">· {liveMatchesSummary.formatShort}</span>
            </div>
            {liveMatchesSummary.isLive && (
              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${theme.livePill}`}>
                Live
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-stone-100">
            {liveMatchesSummary.matches.map((m) => (
              <div
                key={m.key}
                className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-[10px] font-bold text-stone-400 shrink-0">
                      {m.groupName}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: m.tAColor }}
                    />
                    <span className="font-semibold text-stone-800 truncate">{m.sideANames}</span>
                    <span className="text-stone-400 shrink-0">vs</span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: m.tBColor }}
                    />
                    <span className="font-semibold text-stone-800 truncate">{m.sideBNames}</span>
                  </div>
                  <div className="text-[10px] text-stone-400 mt-0.5">
                    {m.holesPlayed === 0
                      ? 'Not started'
                      : m.isComplete
                      ? 'Final'
                      : `Thru ${m.holesPlayed}`}
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded-md text-[11px] font-extrabold text-white whitespace-nowrap shrink-0"
                  style={{ backgroundColor: m.badgeColor }}
                >
                  {m.statusLabel}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

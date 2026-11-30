// src/ChampionshipBoard.jsx
// Dual Team Cup (all rounds points) + Individual Champion (Low Net over qualifying rounds).

import React, { useMemo, useState } from 'react';
import { Award, Crown, Trophy } from 'lucide-react';
import { summarizeEventChampionships } from './formats';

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
  rounds = [],
  teamA = { id: 'teamA', name: 'Team A', color: '#065f46' },
  teamB = { id: 'teamB', name: 'Team B', color: '#1e3a8a' },
  players = [],
  scoresByRoundId = {},
  holesByRoundId = {},
  fallbackHoles = [],
  onSelectPlayer,
  activeRoundName = '',
}) {
  const [indViewMode, setIndViewMode] = useState('net'); // 'net' | 'gross'

  const champ = useMemo(
    () =>
      summarizeEventChampionships(rounds, {
        players,
        scoresByRoundId,
        holesByRoundId,
        fallbackHoles,
      }),
    [rounds, players, scoresByRoundId, holesByRoundId, fallbackHoles]
  );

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

  const teamLeadText =
    champ.teamATotalPoints === champ.teamBTotalPoints
      ? champ.teamATotalPoints === 0
        ? 'Event Not Started'
        : 'All Square'
      : champ.teamATotalPoints > champ.teamBTotalPoints
      ? `${teamA.name} leads by ${formatPts(champ.teamATotalPoints - champ.teamBTotalPoints)}`
      : `${teamB.name} leads by ${formatPts(champ.teamBTotalPoints - champ.teamATotalPoints)}`;

  const topInd = rankedIndividuals[0];
  const hasIndLeader = Boolean(topInd && topInd.holesPlayed > 0);
  const topLeaders = hasIndLeader
    ? rankedIndividuals.filter((p) => p.rankNum === 1)
    : [];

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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* TEAM CUP CHAMPIONSHIP (ALL ROUNDS) */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white shadow-sm overflow-hidden">
        <div className="bg-emerald-950 text-stone-50 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                Team Cup · All Rounds
              </div>
              <div className="text-sm font-bold">{teamLeadText}</div>
            </div>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-emerald-100">
            {rounds.length} {rounds.length === 1 ? 'Round' : 'Rounds'}
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-stone-200 bg-stone-50 border-b border-stone-200">
          <div className="p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wide text-stone-500 truncate">
              {teamA.name}
            </div>
            <div
              className="text-3xl font-black tabular-nums mt-1"
              style={{ color: teamA.color || '#065f46' }}
            >
              {formatPts(champ.teamATotalPoints)}
            </div>
          </div>
          <div className="p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wide text-stone-500 truncate">
              {teamB.name}
            </div>
            <div
              className="text-3xl font-black tabular-nums mt-1"
              style={{ color: teamB.color || '#1e3a8a' }}
            >
              {formatPts(champ.teamBTotalPoints)}
            </div>
          </div>
        </div>

        {/* Round-by-Round Points Breakdown */}
        <div className="divide-y divide-stone-100">
          {champ.roundBreakdowns.map((rb) => (
            <div
              key={rb.roundId}
              className="px-4 py-2.5 flex items-center justify-between text-xs gap-2"
            >
              <div className="min-w-0">
                <span className="font-semibold text-stone-800">{rb.roundName}</span>
                <span className="text-stone-400 ml-1.5">· {rb.formatLabel}</span>
              </div>
              <div className="flex items-center gap-2 font-bold tabular-nums shrink-0">
                <span style={{ color: teamA.color || '#065f46' }}>
                  {formatPts(rb.teamAPoints)}
                </span>
                <span className="text-stone-300">-</span>
                <span style={{ color: teamB.color || '#1e3a8a' }}>
                  {formatPts(rb.teamBPoints)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* INDIVIDUAL CHAMPIONSHIP (LOW NET OVER QUALIFYING ROUNDS) */}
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
                const teamColor =
                  p.teamId === teamA.id
                    ? teamA.color || '#065f46'
                    : p.teamId === teamB.id
                    ? teamB.color || '#1e3a8a'
                    : '#78716c';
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
                            ? 'bg-emerald-900 text-white'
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
    </div>
  );
}

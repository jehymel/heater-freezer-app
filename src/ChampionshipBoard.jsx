// src/ChampionshipBoard.jsx

// Dual Team Cup (all rounds) + Individual Champion (selected matches) standings board.

import React, { useMemo, useState } from 'react';

import { Award, Crown, Trophy } from 'lucide-react';

import { summarizeEventChampionships } from './formats';

function formatPts(val) {

  const num = Number(val) || 0;

  return Number.isInteger(num) ? String(num) : num.toFixed(1);

}

function formatToPar(val) {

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

}) {

  const [indSortMode, setIndSortMode] = useState('points'); // 'points' | 'net'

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

  const sortedIndividuals = useMemo(() => {

    const list = [...champ.individualStandings];

    if (indSortMode === 'net') {

      list.sort((a, b) => {

        if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);

        if (a.holesPlayed === 0) return 1;

        if (b.holesPlayed === 0) return -1;

        if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;

        return b.points - a.points;

      });

    }

    return list;

  }, [champ.individualStandings, indSortMode]);

  const teamLeadText =

    champ.teamATotalPoints === champ.teamBTotalPoints

      ? champ.teamATotalPoints === 0

        ? 'Event Not Started'

        : 'All Square'

      : champ.teamATotalPoints > champ.teamBTotalPoints

      ? `${teamA.name} leads by ${formatPts(champ.teamATotalPoints - champ.teamBTotalPoints)}`

      : `${teamB.name} leads by ${formatPts(champ.teamBTotalPoints - champ.teamATotalPoints)}`;

  const topInd = sortedIndividuals[0];

  const hasIndLeader =

    topInd && (indSortMode === 'points' ? topInd.points > 0 : topInd.holesPlayed > 0);

  return (
<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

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

              className="px-4 py-2 flex items-center justify-between text-xs gap-2"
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

      {/* INDIVIDUAL CHAMPIONSHIP (QUALIFYING MATCHES ONLY) */}
<div className="rounded-2xl border border-amber-900/15 bg-white shadow-sm overflow-hidden flex flex-col">
<div className="bg-stone-900 text-stone-50 px-4 py-3 flex items-center justify-between gap-2">
<div className="flex items-center gap-2 min-w-0">
<Crown className="w-4 h-4 text-amber-400 shrink-0" />
<div className="min-w-0">
<div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">

                Individual Champion · {champ.totalQualifyingMatches} Qualifying{' '}

                {champ.totalQualifyingMatches === 1 ? 'Match' : 'Matches'}
</div>
<div className="text-sm font-bold truncate">

                {hasIndLeader

                  ? `Leader: ${topInd.name} (${formatPts(topInd.points)} pts)`

                  : 'Select IND matches in any round'}
</div>
</div>
</div>
<div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] shrink-0">
<button

              type="button"

              onClick={() => setIndSortMode('points')}

              className={`px-2 py-1 rounded-md font-semibold transition ${

                indSortMode === 'points' ? 'bg-amber-400 text-stone-950' : 'text-stone-300'

              }`}
>

              Pts
</button>
<button

              type="button"

              onClick={() => setIndSortMode('net')}

              className={`px-2 py-1 rounded-md font-semibold transition ${

                indSortMode === 'net' ? 'bg-amber-400 text-stone-950' : 'text-stone-300'

              }`}
>

              Net
</button>
</div>
</div>

        {champ.totalQualifyingMatches === 0 ? (
<div className="p-6 text-center text-xs text-stone-500 my-auto">
<Award className="w-7 h-7 text-stone-300 mx-auto mb-2" />

            No matches are flagged for the Individual Championship yet. Open{' '}
<strong>Format &amp; Pairings</strong> on any round and check <strong>Indiv.</strong> on

            the matches you want to count.
</div>

        ) : (
<div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">

            {sortedIndividuals.map((p, idx) => {

              const teamColor =

                p.teamId === teamA.id

                  ? teamA.color || '#065f46'

                  : p.teamId === teamB.id

                  ? teamB.color || '#1e3a8a'

                  : '#78716c';

              return (
<div

                  key={p.playerId}

                  className={`px-4 py-2 flex items-center justify-between gap-2 text-xs ${

                    idx === 0 && hasIndLeader ? 'bg-amber-50/70' : ''

                  }`}
>
<div className="flex items-center gap-2.5 min-w-0">
<span className="w-5 text-center font-bold text-stone-400 tabular-nums">

                      {idx + 1}
</span>
<span

                      className="w-2 h-2 rounded-full shrink-0"

                      style={{ backgroundColor: teamColor }}

                    />
<span className="font-semibold text-stone-800 truncate">{p.name}</span>
<span className="text-[11px] text-stone-400">

                      ({p.wins}-{p.losses}-{p.halves})
</span>
</div>
<div className="flex items-center gap-3 tabular-nums shrink-0">

                    {p.holesPlayed > 0 && (
<span className="text-stone-500">

                        Net {formatToPar(p.netToPar)}
</span>

                    )}
<span className="font-extrabold text-stone-900 w-10 text-right">

                      {formatPts(p.points)} pt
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
 

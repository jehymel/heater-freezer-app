// src/formats.js
// Scoring engine for per-round formats, USGA Course Handicap (Rating/Slope),
// multi-team pairings (up to 12 teams / 24 golfers), Team Cup (Match Points & Field Low Net),
// and Individual Champion (Low Net).

export const ROUND_FORMATS = [
  {
    id: 'best_ball_match',
    label: 'Best Ball (Match)',
    shortLabel: 'BB Match',
    mode: 'team_2v2',
    scoring: 'match',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
  },
  {
    id: 'best_ball_stroke',
    label: 'Best Ball (Stroke)',
    shortLabel: 'BB Stroke',
    mode: 'team_2v2',
    scoring: 'stroke',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
  },
  {
    id: 'best_ball_captains_choice',
    label: "Best Ball (Captain's Choice)",
    shortLabel: "Capt's Choice",
    mode: 'team_2v2',
    scoring: 'stroke',
    isScramble: true,
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
  },
  {
    id: 'singles_match',
    label: 'Individual 1v1 (Match)',
    shortLabel: '1v1 Match',
    mode: 'singles_1v1',
    scoring: 'match',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
  },
  {
    id: 'singles_stroke',
    label: 'Individual 1v1 (Stroke)',
    shortLabel: '1v1 Stroke',
    mode: 'singles_1v1',
    scoring: 'stroke',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
  },
];

export function getFormatById(formatId) {
  return ROUND_FORMATS.find((f) => f.id === formatId) || ROUND_FORMATS[0];
}

/**
 * Computes USGA/WHS Course Handicap from a player's Handicap Index and the round's tee box:
 *   CH = round(HandicapIndex * (Slope / 113) + (CourseRating - Par))
 * Falls back to rounded Handicap Index if Rating/Slope is missing or useCourseHandicap is false.
 */
export function calculateCourseHandicap(
  handicapIndex,
  courseOrTee = null,
  parTotal = null,
  useCourseHandicap = true
) {
  const index = Number(handicapIndex);
  if (!Number.isFinite(index)) return 0;
  if (!useCourseHandicap || !courseOrTee) return Math.round(index);

  const slope = Number(courseOrTee.slope ?? courseOrTee.slopeRating);
  const rating = Number(courseOrTee.rating ?? courseOrTee.courseRating);
  if (!Number.isFinite(slope) || slope <= 0) {
    return Math.round(index);
  }

  const computedPar =
    Number(parTotal) ||
    Number(courseOrTee.parTotal) ||
    (Array.isArray(courseOrTee.holes) && courseOrTee.holes.length > 0
      ? courseOrTee.holes.reduce((sum, h) => sum + (Number(h?.par) || 4), 0)
      : 72);

  if (Number.isFinite(rating) && rating > 0) {
    return Math.round(index * (slope / 113) + (rating - computedPar));
  }
  return Math.round(index * (slope / 113));
}

export function getStrokesForHole(playingHandicap, strokeIndex) {
  const hcp = Math.round(Number(playingHandicap) || 0);
  const si = Number(strokeIndex) || 18;
  if (hcp === 0) return 0;

  if (hcp > 0) {
    const base = Math.floor(hcp / 18);
    const remainder = hcp % 18;
    return base + (si <= remainder ? 1 : 0);
  }

  const absHcp = Math.abs(hcp);
  const base = Math.floor(absHcp / 18);
  const remainder = absHcp % 18;
  const easiestRank = 19 - si;
  return -(base + (easiestRank <= remainder ? 1 : 0));
}

export function getScrambleTeamHandicap(hcps = []) {
  const valid = hcps.map((h) => Number(h) || 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  if (valid.length === 1) return Math.round(valid[0] * 0.5);
  return Math.round(valid[0] * 0.35 + valid[1] * 0.15);
}

function getHoleGross(playerScores, holeIndex) {
  if (!playerScores) return null;
  let val = null;
  if (Array.isArray(playerScores)) {
    val = playerScores[holeIndex];
  } else if (typeof playerScores === 'object') {
    val = playerScores[holeIndex + 1] ?? playerScores[String(holeIndex + 1)] ?? playerScores[holeIndex];
  }
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function getHolePar(holes, holeIndex) {
  const h = holes?.[holeIndex];
  return Number(h?.par) || 4;
}

function getHoleStrokeIndex(holes, holeIndex) {
  const h = holes?.[holeIndex];
  return Number(h?.strokeIndex ?? h?.si ?? h?.handicap) || holeIndex + 1;
}

function getPlayerCourseHandicap(playersById, playerId, course, holes, useCourseHandicap = true) {
  const p = playersById?.[playerId];
  const rawIndex = Number(p?.handicap ?? p?.hcp ?? 0);
  const parTotal =
    Number(course?.parTotal) ||
    (Array.isArray(holes) && holes.length > 0
      ? holes.reduce((s, h) => s + (Number(h?.par) || 4), 0)
      : 72);
  return calculateCourseHandicap(rawIndex, course, parTotal, useCourseHandicap);
}

function inferSideTeamId(sideIds, playersById, explicitTeamId) {
  for (const pid of sideIds || []) {
    const tId = playersById?.[pid]?.teamId ?? playersById?.[pid]?.team;
    if (tId) return tId;
  }
  if (explicitTeamId) return explicitTeamId;
  return '';
}

/**
 * Evaluates a single match (either 2v2 or 1v1) across 18 holes.
 */
export function evaluateMatch(match, formatId, context) {
  const format = getFormatById(formatId);
  const {
    playersById = {},
    scoresByPlayerId = {},
    holes = [],
    course = null,
    useNet = true,
    useCourseHandicap = true,
    strokesOffLowMan = false,
  } = context || {};

  const sideA = match?.sideA || [];
  const sideB = match?.sideB || [];
  const sideATeamId = inferSideTeamId(sideA, playersById, match?.sideATeamId);
  const sideBTeamId = inferSideTeamId(sideB, playersById, match?.sideBTeamId);
  const pointsValue = Number(match?.pointsValue ?? format.defaultPoints) || 1;
  const allMatchPlayers = [...sideA, ...sideB];

  const courseHcps = {};
  allMatchPlayers.forEach((pid) => {
    courseHcps[pid] = getPlayerCourseHandicap(playersById, pid, course, holes, useCourseHandicap);
  });

  const lowManHcp =
    strokesOffLowMan && allMatchPlayers.length > 0
      ? Math.min(...allMatchPlayers.map((pid) => courseHcps[pid]))
      : 0;

  const playingHcp = {};
  allMatchPlayers.forEach((pid) => {
    playingHcp[pid] = useNet
      ? strokesOffLowMan
        ? Math.max(0, courseHcps[pid] - lowManHcp)
        : courseHcps[pid]
      : 0;
  });

  const sideAScrambleHcp = useNet
    ? getScrambleTeamHandicap(sideA.map((pid) => courseHcps[pid]))
    : 0;
  const sideBScrambleHcp = useNet
    ? getScrambleTeamHandicap(sideB.map((pid) => courseHcps[pid]))
    : 0;

  const holeResults = [];
  let holesPlayed = 0;
  let sideAHolesWon = 0;
  let sideBHolesWon = 0;
  let sideATotal = 0;
  let sideBTotal = 0;
  let parPlayed = 0;

  const getSideHoleScore = (sideIds, scrambleHcp, holeIndex, si) => {
    if (format.isScramble) {
      const grossScores = sideIds
        .map((pid) => getHoleGross(scoresByPlayerId[pid], holeIndex))
        .filter((s) => s !== null);
      if (grossScores.length === 0) return null;
      const teamGross = Math.min(...grossScores);
      return teamGross - getStrokesForHole(scrambleHcp, si);
    }

    const netScores = sideIds
      .map((pid) => {
        const gross = getHoleGross(scoresByPlayerId[pid], holeIndex);
        if (gross === null) return null;
        return gross - getStrokesForHole(playingHcp[pid], si);
      })
      .filter((s) => s !== null);

    return netScores.length > 0 ? Math.min(...netScores) : null;
  };

  for (let i = 0; i < 18; i++) {
    const par = getHolePar(holes, i);
    const si = getHoleStrokeIndex(holes, i);
    const sideAScore = getSideHoleScore(sideA, sideAScrambleHcp, i, si);
    const sideBScore = getSideHoleScore(sideB, sideBScrambleHcp, i, si);

    let winner = null;
    if (sideAScore !== null && sideBScore !== null) {
      holesPlayed += 1;
      sideATotal += sideAScore;
      sideBTotal += sideBScore;
      parPlayed += par;

      if (sideAScore < sideBScore) {
        winner = 'A';
        sideAHolesWon += 1;
      } else if (sideBScore < sideAScore) {
        winner = 'B';
        sideBHolesWon += 1;
      } else {
        winner = 'TIE';
      }
    }

    holeResults.push({
      holeNumber: i + 1,
      par,
      strokeIndex: si,
      sideAScore,
      sideBScore,
      winner,
    });
  }

  const holesRemaining = 18 - holesPlayed;
  let sideALead = 0;
  let isComplete = false;
  let statusText = 'Not started';

  if (format.scoring === 'match') {
    sideALead = sideAHolesWon - sideBHolesWon;
    const absLead = Math.abs(sideALead);
    isComplete = holesPlayed === 18 || absLead > holesRemaining;

    if (holesPlayed === 0) {
      statusText = 'Not started';
    } else if (sideALead === 0) {
      statusText = holesPlayed === 18 ? 'A/S (Final)' : 'AS';
    } else {
      const leader = sideALead > 0 ? 'A' : 'B';
      if (absLead > holesRemaining && holesRemaining > 0) {
        statusText = `${leader} ${absLead} & ${holesRemaining}`;
      } else if (holesPlayed === 18) {
        statusText = `${leader} ${absLead} UP (Final)`;
      } else {
        statusText = `${leader} ${absLead} UP`;
      }
    }
  } else {
    sideALead = sideBTotal - sideATotal;
    isComplete = holesPlayed === 18;

    if (holesPlayed === 0) {
      statusText = 'Not started';
    } else if (sideALead === 0) {
      statusText = isComplete ? 'TIED (Final)' : 'TIED';
    } else {
      const leader = sideALead > 0 ? 'A' : 'B';
      statusText = `${leader} by ${Math.abs(sideALead)}`;
    }
  }

  let sideAPoints = 0;
  let sideBPoints = 0;
  if (holesPlayed > 0) {
    if (sideALead > 0) {
      sideAPoints = pointsValue;
    } else if (sideALead < 0) {
      sideBPoints = pointsValue;
    } else {
      sideAPoints = pointsValue / 2;
      sideBPoints = pointsValue / 2;
    }
  }

  const countsForIndividual =
    format.allowIndividual === false
      ? false
      : match?.countsForIndividual !== undefined
      ? Boolean(match.countsForIndividual)
      : Boolean(format.defaultCountsForIndividual);

  return {
    matchId: match?.id,
    countsForIndividual,
    pointsValue,
    format,
    sideA,
    sideB,
    sideATeamId,
    sideBTeamId,
    holesPlayed,
    holesRemaining,
    isComplete,
    sideALead,
    statusText,
    sideAPoints,
    sideBPoints,
    sideATotalNet: holesPlayed > 0 ? sideATotal : null,
    sideBTotalNet: holesPlayed > 0 ? sideBTotal : null,
    sideAToPar: holesPlayed > 0 ? sideATotal - parPlayed : null,
    sideBToPar: holesPlayed > 0 ? sideBTotal - parPlayed : null,
    holeResults,
  };
}

/**
 * Summarizes every group and match in a round.
 */
export function summarizeRound(round, context) {
  const format = getFormatById(round?.format);
  const groups = round?.groups || [];
  let teamAPoints = 0;
  let teamBPoints = 0;
  let completedMatches = 0;
  let totalMatches = 0;
  const pointsByTeamId = {};

  const evaluatedGroups = groups.map((group) => {
    const evaluatedMatches = (group.matches || []).map((m) => {
      const result = evaluateMatch(m, format.id, {
        ...context,
        strokesOffLowMan: Boolean(round?.strokesOffLowMan),
      });
      totalMatches += 1;
      teamAPoints += result.sideAPoints;
      teamBPoints += result.sideBPoints;
      if (result.sideATeamId) {
        pointsByTeamId[result.sideATeamId] =
          (pointsByTeamId[result.sideATeamId] || 0) + result.sideAPoints;
      }
      if (result.sideBTeamId) {
        pointsByTeamId[result.sideBTeamId] =
          (pointsByTeamId[result.sideBTeamId] || 0) + result.sideBPoints;
      }
      if (result.isComplete) completedMatches += 1;
      return result;
    });

    return {
      ...group,
      evaluatedMatches,
    };
  });

  return {
    format,
    teamAPoints,
    teamBPoints,
    pointsByTeamId,
    completedMatches,
    totalMatches,
    groups: evaluatedGroups,
  };
}

/**
 * Generates default 4-player groups for 2 big teams.
 */
export function createDefaultGroups(teamAIds = [], teamBIds = [], formatId = 'best_ball_match') {
  const format = getFormatById(formatId);
  const defaultInd = Boolean(format.defaultCountsForIndividual);
  const numGroups = Math.max(1, Math.ceil(Math.max(teamAIds.length, teamBIds.length) / 2));
  const groups = [];

  for (let g = 0; g < numGroups; g++) {
    const aPair = teamAIds.slice(g * 2, g * 2 + 2);
    const bPair = teamBIds.slice(g * 2, g * 2 + 2);
    if (aPair.length === 0 && bPair.length === 0) continue;

    const matches =
      format.mode === 'singles_1v1'
        ? [
            ...(aPair[0] || bPair[0]
              ? [
                  {
                    id: `g${g + 1}-m1`,
                    sideA: aPair[0] ? [aPair[0]] : [],
                    sideB: bPair[0] ? [bPair[0]] : [],
                    pointsValue: 1,
                    countsForIndividual: defaultInd,
                  },
                ]
              : []),
            ...(aPair[1] || bPair[1]
              ? [
                  {
                    id: `g${g + 1}-m2`,
                    sideA: aPair[1] ? [aPair[1]] : [],
                    sideB: bPair[1] ? [bPair[1]] : [],
                    pointsValue: 1,
                    countsForIndividual: defaultInd,
                  },
                ]
              : []),
          ]
        : [
            {
              id: `g${g + 1}-m1`,
              sideA: aPair,
              sideB: bPair,
              pointsValue: 1,
              countsForIndividual: defaultInd,
            },
          ];

    groups.push({
      id: `group-${g + 1}`,
      name: `Group ${g + 1}`,
      teeTime: '',
      matches,
    });
  }

  return groups;
}

/**
 * Generates default foursomes for any number of teams (2 big teams, teams of 4, teams of 2, or individual)
 * while guaranteeing at most Math.ceil(players.length / 4) groups so shuffling never spawns an extra group.
 */
export function createDefaultGroupsForTeams(teams = [], players = [], formatId = 'best_ball_match', shuffle = false) {
  const shuffleList = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  if (!Array.isArray(players) || players.length === 0) return [];

  const format = getFormatById(formatId);
  const defaultInd = Boolean(format.defaultCountsForIndividual);
  const targetGroups = Math.max(1, Math.ceil(players.length / 4));
  const maxSides = targetGroups * 2;

  // 1. Group active players by team (ignoring empty teams)
  const buckets = [];
  const assignedIds = new Set();

  (teams || []).forEach((t) => {
    if (!t?.id) return;
    const members = players
      .filter((p) => (p.teamId ?? p.team) === t.id)
      .map((p) => p.id);
    if (members.length > 0) {
      members.forEach((id) => assignedIds.add(id));
      buckets.push({
        teamId: t.id,
        playerIds: shuffle ? shuffleList(members) : members,
      });
    }
  });

  const unassigned = players
    .filter((p) => !assignedIds.has(p.id))
    .map((p) => p.id);

  // If no players belong to a configured team (e.g. Individual mode), split evenly across two virtual sides
  if (buckets.length === 0) {
    const ordered = shuffle ? shuffleList(unassigned) : unassigned;
    const mid = Math.ceil(ordered.length / 2);
    return createDefaultGroups(ordered.slice(0, mid), ordered.slice(mid), formatId);
  }

  if (unassigned.length > 0) {
    buckets.push({
      teamId: '',
      playerIds: shuffle ? shuffleList(unassigned) : unassigned,
    });
  }

  const orderedBuckets = shuffle ? shuffleList(buckets) : buckets;

  // 2. Split each team into sides of up to 2 players
  let sides = [];
  orderedBuckets.forEach((b) => {
    for (let i = 0; i < b.playerIds.length; i += 2) {
      sides.push({
        teamId: b.teamId,
        playerIds: b.playerIds.slice(i, i + 2),
      });
    }
  });

  // 3. If uneven/odd team counts produced more sides than 2 * targetGroups
  //    (e.g., 4 teams of 3 = 8 sides for 12 players, or 2 teams of 7 & 5 = 7 sides for 12 players),
  //    merge pairs of 1-player sides until everything fits cleanly in targetGroups foursomes.
  while (sides.length > maxSides) {
    const firstSingleIdx = sides.findIndex((s) => s.playerIds.length === 1);
    if (firstSingleIdx === -1) break;
    let secondSingleIdx = -1;
    for (let i = firstSingleIdx + 1; i < sides.length; i++) {
      if (sides[i].playerIds.length === 1) {
        secondSingleIdx = i;
        break;
      }
    }
    if (secondSingleIdx === -1) break;

    const side1 = sides[firstSingleIdx];
    const side2 = sides[secondSingleIdx];
    const count1 = sides.filter((s) => s.teamId === side1.teamId).length;
    const count2 = sides.filter((s) => s.teamId === side2.teamId).length;
    const keepTeam2First = Boolean(side2.teamId) && (!side1.teamId || count2 < count1);

    sides[firstSingleIdx] = {
      teamId: keepTeam2First ? side2.teamId : side1.teamId,
      playerIds: keepTeam2First
        ? [...side2.playerIds, ...side1.playerIds]
        : [...side1.playerIds, ...side2.playerIds],
    };
    sides.splice(secondSingleIdx, 1);
  }

  if (shuffle) {
    sides = shuffleList(sides);
  }

  // 4. Pair sides into foursomes, always prioritizing different teams and the team with the most remaining sides
  const remaining = sides.map((s, idx) => ({ ...s, _idx: idx }));
  let pairedGroups = [];

  const getTeamCounts = () => {
    const counts = {};
    remaining.forEach((s) => {
      const k = s.teamId || '__none__';
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  };

  while (remaining.length > 0) {
    const counts = getTeamCounts();
    remaining.sort((a, b) => {
      const ca = counts[a.teamId || '__none__'] || 0;
      const cb = counts[b.teamId || '__none__'] || 0;
      if (cb !== ca) return cb - ca;
      if (b.playerIds.length !== a.playerIds.length) return b.playerIds.length - a.playerIds.length;
      return a._idx - b._idx;
    });

    const sideA = remaining.shift();
    if (remaining.length === 0) {
      pairedGroups.push({ sideA, sideB: { teamId: '', playerIds: [] } });
      break;
    }

    const countsAfter = getTeamCounts();
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const diffTeam = cand.teamId && sideA.teamId ? (cand.teamId !== sideA.teamId ? 1 : 0) : 1;
      const teamCount = countsAfter[cand.teamId || '__none__'] || 0;
      const sameSize = cand.playerIds.length === sideA.playerIds.length ? 1 : 0;
      const score = diffTeam * 10000 + teamCount * 100 + sameSize * 10 + cand.playerIds.length;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const [sideB] = remaining.splice(bestIdx, 1);
    pairedGroups.push({ sideA, sideB });
  }

  // Keep Team A on the left (sideA) and Team B on the right (sideB) for standard 2-team events
  if (teams && teams.length === 2) {
    const tAId = teams[0]?.id;
    const tBId = teams[1]?.id;
    pairedGroups.forEach((pg) => {
      if (pg.sideA.teamId === tBId && pg.sideB.teamId === tAId) {
        const tmp = pg.sideA;
        pg.sideA = pg.sideB;
        pg.sideB = tmp;
      }
    });
  }

  if (shuffle && pairedGroups.length > 1) {
    pairedGroups = shuffleList(pairedGroups);
  }

  // 5. Build RoundMatches group objects
  return pairedGroups.map(({ sideA, sideB }, idx) => {
    const gNum = idx + 1;
    const aPair = sideA.playerIds;
    const bPair = sideB.playerIds;

    const matches =
      format.mode === 'singles_1v1'
        ? [
            ...(aPair[0] || bPair[0]
              ? [
                  {
                    id: `g${gNum}-m1`,
                    sideA: aPair[0] ? [aPair[0]] : [],
                    sideB: bPair[0] ? [bPair[0]] : [],
                    sideATeamId: sideA.teamId || '',
                    sideBTeamId: sideB.teamId || '',
                    pointsValue: 1,
                    countsForIndividual: defaultInd,
                  },
                ]
              : []),
            ...(aPair[1] || bPair[1]
              ? [
                  {
                    id: `g${gNum}-m2`,
                    sideA: aPair[1] ? [aPair[1]] : [],
                    sideB: bPair[1] ? [bPair[1]] : [],
                    sideATeamId: sideA.teamId || '',
                    sideBTeamId: sideB.teamId || '',
                    pointsValue: 1,
                    countsForIndividual: defaultInd,
                  },
                ]
              : []),
          ]
        : [
            {
              id: `g${gNum}-m1`,
              sideA: aPair,
              sideB: bPair,
              sideATeamId: sideA.teamId || '',
              sideBTeamId: sideB.teamId || '',
              pointsValue: 1,
              countsForIndividual: defaultInd,
            },
          ];

    return {
      id: `group-${gNum}`,
      name: `Group ${gNum}`,
      teeTime: '',
      matches,
    };
  });
}

/**
 * Aggregates cumulative Team Cup (Match Points AND Field Low Net for all teams)
 * and Individual Championship standings (Low Net across qualifying individual rounds).
 */
export function summarizeEventChampionships(rounds = [], context = {}) {
  const {
    players = [],
    teams = [],
    scoresByRoundId = {},
    holesByRoundId = {},
    courseByRoundId = {},
    useCourseHandicap = true,
    fallbackHoles = [],
  } = context;

  const playersById = {};
  const indStats = {};
  players.forEach((p) => {
    if (!p?.id) return;
    playersById[p.id] = p;
    indStats[p.id] = {
      playerId: p.id,
      name: p.name || 'Unknown',
      teamId: p.teamId ?? p.team ?? '',
      handicap: Number(p.handicap ?? p.hcp ?? 0),
      points: 0,
      wins: 0,
      losses: 0,
      halves: 0,
      qualifyingMatches: 0,
      qualifyingRounds: 0,
      holesPlayed: 0,
      grossTotal: 0,
      grossToPar: 0,
      netTotal: 0,
      netToPar: 0,
    };
  });

  const teamStatsById = {};
  (teams || []).forEach((t) => {
    if (!t?.id) return;
    const members = players.filter((p) => (p.teamId ?? p.team) === t.id);
    teamStatsById[t.id] = {
      teamId: t.id,
      name: t.name || 'Team',
      color: t.color || '#065f46',
      members,
      matchPoints: 0,
      matchesPlayed: 0,
      holesPlayed: 0,
      netTotal: 0,
      netToPar: 0,
      grossTotal: 0,
      grossToPar: 0,
      roundPoints: {},
    };
  });

  let teamATotalPoints = 0;
  let teamBTotalPoints = 0;
  let totalQualifyingMatches = 0;
  const qualifyingRoundNames = [];
  const roundBreakdowns = [];

  (rounds || []).forEach((round, rIdx) => {
    const rId = round?.id ?? String(rIdx);
    const scoresByPlayerId = scoresByRoundId[rId] || {};
    const roundCourse = courseByRoundId[rId] || null;
    const holes = holesByRoundId[rId] || roundCourse?.holes || fallbackHoles;
    const useNet = round?.useNet !== false;

    const rSummary = summarizeRound(round, {
      playersById,
      scoresByPlayerId,
      holes,
      course: roundCourse,
      useNet,
      useCourseHandicap,
    });

    teamATotalPoints += rSummary.teamAPoints;
    teamBTotalPoints += rSummary.teamBPoints;

    roundBreakdowns.push({
      roundId: rId,
      roundName: round?.name || `Round ${rIdx + 1}`,
      formatLabel: rSummary.format.shortLabel,
      teamAPoints: rSummary.teamAPoints,
      teamBPoints: rSummary.teamBPoints,
      pointsByTeamId: rSummary.pointsByTeamId,
      completedMatches: rSummary.completedMatches,
      totalMatches: rSummary.totalMatches,
    });

    // Accumulate Match Points per team
    rSummary.groups.forEach((group) => {
      group.evaluatedMatches.forEach((res) => {
        if (res.holesPlayed > 0) {
          if (res.sideATeamId && teamStatsById[res.sideATeamId]) {
            teamStatsById[res.sideATeamId].matchPoints += res.sideAPoints;
            teamStatsById[res.sideATeamId].matchesPlayed += 1;
            teamStatsById[res.sideATeamId].roundPoints[rId] =
              (teamStatsById[res.sideATeamId].roundPoints[rId] || 0) + res.sideAPoints;
          }
          if (res.sideBTeamId && teamStatsById[res.sideBTeamId]) {
            teamStatsById[res.sideBTeamId].matchPoints += res.sideBPoints;
            teamStatsById[res.sideBTeamId].matchesPlayed += 1;
            teamStatsById[res.sideBTeamId].roundPoints[rId] =
              (teamStatsById[res.sideBTeamId].roundPoints[rId] || 0) + res.sideBPoints;
          }
        }
      });
    });

    // Accumulate Field Low Net per team (Best Ball / Scramble Net per hole using Course Handicap)
    Object.values(teamStatsById).forEach((tStat) => {
      if (!tStat.members.length) return;
      const memberCourseHcps = tStat.members.map((m) =>
        getPlayerCourseHandicap(playersById, m.id, roundCourse, holes, useCourseHandicap)
      );
      const scrambleHcp = useNet ? getScrambleTeamHandicap(memberCourseHcps) : 0;

      for (let i = 0; i < 18; i++) {
        const par = getHolePar(holes, i);
        const si = getHoleStrokeIndex(holes, i);

        if (rSummary.format.isScramble) {
          const grossVals = tStat.members
            .map((m) => getHoleGross(scoresByPlayerId[m.id], i))
            .filter((v) => v !== null);
          if (grossVals.length === 0) continue;
          const bestGross = Math.min(...grossVals);
          const bestNet = bestGross - (useNet ? getStrokesForHole(scrambleHcp, si) : 0);
          tStat.holesPlayed += 1;
          tStat.grossTotal += bestGross;
          tStat.grossToPar += bestGross - par;
          tStat.netTotal += bestNet;
          tStat.netToPar += bestNet - par;
        } else {
          const netVals = [];
          const grossVals = [];
          tStat.members.forEach((m, mIdx) => {
            const g = getHoleGross(scoresByPlayerId[m.id], i);
            if (g === null) return;
            grossVals.push(g);
            const strokes = useNet ? getStrokesForHole(memberCourseHcps[mIdx], si) : 0;
            netVals.push(g - strokes);
          });
          if (netVals.length === 0) continue;
          const bestNet = Math.min(...netVals);
          const bestGross = Math.min(...grossVals);
          tStat.holesPlayed += 1;
          tStat.grossTotal += bestGross;
          tStat.grossToPar += bestGross - par;
          tStat.netTotal += bestNet;
          tStat.netToPar += bestNet - par;
        }
      }
    });

    // Track per-player net/gross stroke totals once per qualifying round
    const strokeCountedThisRound = new Set();
    let roundHasQualifying = false;

    rSummary.groups.forEach((group) => {
      group.evaluatedMatches.forEach((res) => {
        if (!res.countsForIndividual || rSummary.format.isScramble) return;
        totalQualifyingMatches += 1;
        roundHasQualifying = true;

        const recordSide = (sideIds, pts, lead) => {
          sideIds.forEach((pid) => {
            const stat = indStats[pid];
            if (!stat) return;
            if (res.holesPlayed > 0) {
              stat.qualifyingMatches += 1;
              stat.points += pts;
              if (lead > 0) stat.wins += 1;
              else if (lead < 0) stat.losses += 1;
              else stat.halves += 1;
            }

            if (!strokeCountedThisRound.has(pid)) {
              strokeCountedThisRound.add(pid);
              const courseHcp = getPlayerCourseHandicap(
                playersById,
                pid,
                roundCourse,
                holes,
                useCourseHandicap
              );
              let playedInRound = 0;
              for (let i = 0; i < 18; i++) {
                const gross = getHoleGross(scoresByPlayerId[pid], i);
                if (gross === null) continue;
                const par = getHolePar(holes, i);
                const si = getHoleStrokeIndex(holes, i);
                const net = gross - getStrokesForHole(courseHcp, si);
                playedInRound += 1;
                stat.holesPlayed += 1;
                stat.grossTotal += gross;
                stat.grossToPar += gross - par;
                stat.netTotal += net;
                stat.netToPar += net - par;
              }
              if (playedInRound > 0) {
                stat.qualifyingRounds += 1;
              }
            }
          });
        };

        recordSide(res.sideA, res.sideAPoints, res.sideALead);
        recordSide(res.sideB, res.sideBPoints, -res.sideALead);
      });
    });

    if (roundHasQualifying) {
      qualifyingRoundNames.push(round?.name || `Round ${rIdx + 1}`);
    }
  });

  const individualStandings = Object.values(indStats).sort((a, b) => {
    if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
    if (a.holesPlayed === 0) return 1;
    if (b.holesPlayed === 0) return -1;
    if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
    if (a.netTotal !== b.netTotal) return a.netTotal - b.netTotal;
    if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
    return a.name.localeCompare(b.name);
  });

  const teamStandingsByPoints = Object.values(teamStatsById).sort((a, b) => {
    if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
    if (a.holesPlayed > 0 && b.holesPlayed > 0 && a.netToPar !== b.netToPar) {
      return a.netToPar - b.netToPar;
    }
    return a.name.localeCompare(b.name);
  });

  const teamStandingsByNet = Object.values(teamStatsById).sort((a, b) => {
    if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
    if (a.holesPlayed === 0) return 1;
    if (b.holesPlayed === 0) return -1;
    if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
    if (a.netTotal !== b.netTotal) return a.netTotal - b.netTotal;
    return a.name.localeCompare(b.name);
  });

  return {
    teamATotalPoints,
    teamBTotalPoints,
    teamStandingsByPoints,
    teamStandingsByNet,
    roundBreakdowns,
    totalQualifyingMatches,
    qualifyingRoundNames,
    individualStandings,
  };
}

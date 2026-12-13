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
    description: '2v2 · Best net ball per side wins each hole (Match Play)',
  },
  {
    id: 'best_ball_stroke',
    label: 'Best Ball (Stroke)',
    shortLabel: 'BB Stroke',
    mode: 'team_2v2',
    scoring: 'stroke',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
    description: '2-man Best Ball Stroke Play · Counts for Individual & Team',
  },
  {
    id: 'best_ball_captains_choice',
    label: "Best Ball (Captain's Choice)",
    shortLabel: "Capt's Choice",
    mode: 'team_2v2',
    scoring: 'stroke',
    isScramble: true,
    teamHcpRule: 'scramble',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: '2v2 Scramble Stroke Play · 35% / 15% USGA team HCP',
  },
  {
    id: 'scramble_2v2_match',
    label: '2v2 Scramble (Match)',
    shortLabel: '2v2 Scramble',
    mode: 'team_2v2',
    scoring: 'match',
    isScramble: true,
    teamHcpRule: 'scramble',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: '2v2 Scramble hole-by-hole Match Play · 35% / 15% USGA HCP',
  },
  {
    id: 'alternate_shot_match',
    label: 'Alternate Shot / Foursomes (Match)',
    shortLabel: 'Alt Shot Match',
    mode: 'team_2v2',
    scoring: 'match',
    isScramble: true,
    teamHcpRule: 'alt_shot',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: 'Ryder Cup Foursomes Match Play · 50% combined team HCP',
  },
  {
    id: 'alternate_shot_stroke',
    label: 'Alternate Shot (Stroke)',
    shortLabel: 'Alt Shot',
    mode: 'team_2v2',
    scoring: 'stroke',
    isScramble: true,
    teamHcpRule: 'alt_shot',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: '2-man Alternate Shot Stroke Play · 50% combined team HCP · Team only',
  },
  {
    id: 'pinehurst_chapman_match',
    label: 'Pinehurst / Chapman (Match)',
    shortLabel: 'Pinehurst',
    mode: 'team_2v2',
    scoring: 'match',
    isScramble: true,
    teamHcpRule: 'pinehurst',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: 'Both tee off, swap 2nd shots, then alternate · 60% / 40% HCP',
  },
  {
    id: 'shamble_best_ball',
    label: 'Shamble (Best Ball Match)',
    shortLabel: 'Shamble',
    mode: 'team_2v2',
    scoring: 'match',
    isScramble: false,
    isShamble: true,
    shambleHcpPct: 0.8,
    allowIndividual: true,
    defaultCountsForIndividual: false,
    defaultPoints: 1,
    description: 'Best drive, then play own ball · Best net wins hole (80% HCP)',
  },
  {
    id: 'high_low_match',
    label: 'High-Low (2 Pts / Hole)',
    shortLabel: 'High-Low',
    mode: 'team_2v2',
    scoring: 'high_low',
    isScramble: false,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
    description: '1 pt Low Net Ball + 1 pt High Net Ball every hole (36 pts)',
  },
  {
    id: 'sixes_666',
    label: '6-6-6 (Rotating Partners)',
    shortLabel: '6-6-6 Sixes',
    mode: 'sixes_666',
    scoring: 'match',
    isScramble: false,
    isSixes: true,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 1,
    description: 'Three 6-hole Best Ball matches per foursome · Swap on 7 & 13',
  },
  {
    id: 'group_scramble',
    label: 'Group Scramble (Low Group)',
    shortLabel: 'Group Scramble',
    mode: 'group_scramble',
    scoring: 'stroke',
    isScramble: true,
    isGroupScramble: true,
    teamHcpRule: 'scramble',
    allowIndividual: false,
    defaultCountsForIndividual: false,
    defaultPoints: 0,
    description: '2-, 3-, or 4-person Scramble ranked low group across the field',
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
    description: 'Two 1v1 Match Play duels inside each tee-time foursome',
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
    description: 'Two 1v1 18-hole Stroke Play duels inside each foursome',
  },
  {
    id: 'field_stroke',
    label: 'Field Stroke Play (Individual)',
    shortLabel: 'Field Stroke',
    mode: 'field_individual',
    scoring: 'field_stroke',
    isScramble: false,
    isFieldIndividual: true,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 0,
    description: 'Individual Low Net & Gross across the whole field · No 1v1',
  },
  {
    id: 'stableford_field',
    label: 'Stableford / Quota (Individual)',
    shortLabel: 'Stableford',
    mode: 'field_individual',
    scoring: 'stableford',
    isScramble: false,
    isFieldIndividual: true,
    isStableford: true,
    allowIndividual: true,
    defaultCountsForIndividual: true,
    defaultPoints: 0,
    description: 'Net Stableford points (Eagle 4, Birdie 3, Par 2, Bogey 1, Dbl 0)',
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

  const explicitPar =
    typeof parTotal === 'number' || typeof parTotal === 'string' ? Number(parTotal) : NaN;
  const coursePar = Number(courseOrTee.parTotal);
  const computedPar =
    (Number.isFinite(explicitPar) && explicitPar >= 27 && explicitPar <= 90 ? explicitPar : 0) ||
    (Number.isFinite(coursePar) && coursePar >= 27 && coursePar <= 90 ? coursePar : 0) ||
    (Array.isArray(courseOrTee.holes) && courseOrTee.holes.length > 0
      ? courseOrTee.holes.reduce((sum, h) => sum + (Number(h?.par) || 4), 0)
      : 72);

  if (Number.isFinite(rating) && rating > 0) {
    return Math.round(index * (slope / 113) + (rating - computedPar)) || 0;
  }
  return Math.round(index * (slope / 113)) || 0;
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
  const gave = base + (easiestRank <= remainder ? 1 : 0);
  return gave === 0 ? 0 : -gave;
}

export function getScrambleTeamHandicap(hcps = []) {
  const valid = hcps.map((h) => Number(h) || 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  if (valid.length === 1) return Math.round(valid[0] * 0.5);
  if (valid.length === 2) return Math.round(valid[0] * 0.35 + valid[1] * 0.15);
  if (valid.length === 3) return Math.round(valid[0] * 0.2 + valid[1] * 0.15 + valid[2] * 0.1);
  return Math.round(
    valid[0] * 0.25 + valid[1] * 0.2 + valid[2] * 0.15 + valid[3] * 0.1
  );
}

/**
 * Computes USGA team-card playing handicap for Scramble, Alternate Shot, and Pinehurst/Chapman.
 */
export function getTeamFormatHandicap(hcps = [], formatId = 'best_ball_captains_choice') {
  const format = getFormatById(formatId);
  const valid = (hcps || []).map((h) => Number(h) || 0).sort((a, b) => a - b);
  if (valid.length === 0) return 0;
  if (format.teamHcpRule === 'alt_shot') {
    const sum = valid.reduce((acc, h) => acc + h, 0);
    return Math.round(sum * 0.5);
  }
  if (format.teamHcpRule === 'pinehurst') {
    if (valid.length === 1) return Math.round(valid[0] * 0.6);
    return Math.round(valid[0] * 0.6 + valid[1] * 0.4);
  }
  return getScrambleTeamHandicap(valid);
}

/**
 * Applies format-level individual handicap allowance (e.g., 80% for Shamble).
 */
export function getEffectiveIndividualHandicap(courseHcp, formatId = 'best_ball_match') {
  const format = getFormatById(formatId);
  const hcp = Number(courseHcp) || 0;
  if (format.shambleHcpPct) {
    return Math.round(hcp * format.shambleHcpPct);
  }
  return Math.round(hcp);
}

/**
 * Standard Stableford points based on net score relative to par:
 * Albatross+ (<= -3) = 5, Eagle (-2) = 4, Birdie (-1) = 3, Par (0) = 2, Bogey (+1) = 1, Double+ (>= +2) = 0.
 */
export function getStablefordHolePoints(netScore, par) {
  if (netScore === null || netScore === undefined || !Number.isFinite(Number(netScore))) return 0;
  const diff = Number(netScore) - (Number(par) || 4);
  if (diff <= -3) return 5;
  if (diff === -2) return 4;
  if (diff === -1) return 3;
  if (diff === 0) return 2;
  if (diff === 1) return 1;
  return 0;
}

function getHoleGross(playerScores, holeIndex) {
  if (!playerScores) return null;
  let val = null;
  if (Array.isArray(playerScores)) {
    val = playerScores[holeIndex];
  } else if (typeof playerScores === 'object') {
    const hKey = `h${holeIndex + 1}`;
    if (Object.prototype.hasOwnProperty.call(playerScores, hKey)) {
      val = playerScores[hKey];
    } else {
      val = playerScores[holeIndex + 1] ?? playerScores[String(holeIndex + 1)] ?? null;
    }
  }
  if (val === null || val === undefined || val === '') return null;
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
    holeStartIndex = 0,
    holeEndIndex = 17,
  } = context || {};

  const startIdx = Math.max(0, Math.min(17, Number(holeStartIndex) || 0));
  const endIdx = Math.max(startIdx, Math.min(17, Number(holeEndIndex ?? 17)));
  const totalHolesInMatch = endIdx - startIdx + 1;

  const sideA = match?.sideA || [];
  const sideB = match?.sideB || [];
  const sideATeamId = match?.ignoreTeamId ? '' : inferSideTeamId(sideA, playersById, match?.sideATeamId);
  const sideBTeamId = match?.ignoreTeamId ? '' : inferSideTeamId(sideB, playersById, match?.sideBTeamId);
  const pointsValue = Number(match?.pointsValue ?? format.defaultPoints) || 1;
  const allMatchPlayers = [...sideA, ...sideB];

  const courseHcps = {};
  const adjustedHcps = {};
  allMatchPlayers.forEach((pid) => {
    const ch = getPlayerCourseHandicap(playersById, pid, course, holes, useCourseHandicap);
    courseHcps[pid] = ch;
    adjustedHcps[pid] = getEffectiveIndividualHandicap(ch, format.id);
  });

  const lowManHcp =
    strokesOffLowMan && allMatchPlayers.length > 0
      ? Math.min(...allMatchPlayers.map((pid) => adjustedHcps[pid]))
      : 0;

  const playingHcp = {};
  allMatchPlayers.forEach((pid) => {
    playingHcp[pid] = useNet
      ? strokesOffLowMan
        ? Math.max(0, adjustedHcps[pid] - lowManHcp)
        : adjustedHcps[pid]
      : 0;
  });

  const sideAScrambleHcp = useNet
    ? getTeamFormatHandicap(sideA.map((pid) => courseHcps[pid]), format.id)
    : 0;
  const sideBScrambleHcp = useNet
    ? getTeamFormatHandicap(sideB.map((pid) => courseHcps[pid]), format.id)
    : 0;

  const holeResults = [];
  let holesPlayed = 0;
  let sideAHolesWon = 0;
  let sideBHolesWon = 0;
  let sideAHolePoints = 0;
  let sideBHolePoints = 0;
  let sideATotal = 0;
  let sideBTotal = 0;
  let parPlayed = 0;

  const getSideNetArray = (sideIds, holeIndex, si) =>
    sideIds
      .map((pid) => {
        const gross = getHoleGross(scoresByPlayerId[pid], holeIndex);
        if (gross === null) return null;
        return gross - getStrokesForHole(playingHcp[pid], si);
      })
      .filter((s) => s !== null)
      .sort((a, b) => a - b);

  const getSideHoleScore = (sideIds, scrambleHcp, holeIndex, si) => {
    if (format.isScramble) {
      const grossScores = sideIds
        .map((pid) => getHoleGross(scoresByPlayerId[pid], holeIndex))
        .filter((s) => s !== null);
      if (grossScores.length === 0) return null;
      const teamGross = Math.min(...grossScores);
      return teamGross - getStrokesForHole(scrambleHcp, si);
    }

    const netScores = getSideNetArray(sideIds, holeIndex, si);
    return netScores.length > 0 ? netScores[0] : null;
  };

  let closedOutLead = null;
  let closedOutHolesRemaining = null;

  for (let i = startIdx; i <= endIdx; i++) {
    const par = getHolePar(holes, i);
    const si = getHoleStrokeIndex(holes, i);

    if (format.scoring === 'high_low') {
      const netA = getSideNetArray(sideA, i, si);
      const netB = getSideNetArray(sideB, i, si);
      const lowA = netA.length > 0 ? netA[0] : null;
      const lowB = netB.length > 0 ? netB[0] : null;
      const highA = netA.length > 0 ? netA[netA.length - 1] : null;
      const highB = netB.length > 0 ? netB[netB.length - 1] : null;

      let winner = null;
      let lowWinner = null;
      let highWinner = null;
      let holeAPts = 0;
      let holeBPts = 0;

      if (lowA !== null && lowB !== null) {
        holesPlayed += 1;
        sideATotal += lowA;
        sideBTotal += lowB;
        parPlayed += par;

        if (lowA < lowB) {
          lowWinner = 'A';
          holeAPts += 1;
        } else if (lowB < lowA) {
          lowWinner = 'B';
          holeBPts += 1;
        } else {
          lowWinner = 'TIE';
          holeAPts += 0.5;
          holeBPts += 0.5;
        }

        if (highA < highB) {
          highWinner = 'A';
          holeAPts += 1;
        } else if (highB < highA) {
          highWinner = 'B';
          holeBPts += 1;
        } else {
          highWinner = 'TIE';
          holeAPts += 0.5;
          holeBPts += 0.5;
        }

        sideAHolePoints += holeAPts;
        sideBHolePoints += holeBPts;
        if (holeAPts > holeBPts) {
          winner = 'A';
          sideAHolesWon += 1;
        } else if (holeBPts > holeAPts) {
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
        sideAScore: lowA,
        sideBScore: lowB,
        sideAHigh: highA,
        sideBHigh: highB,
        lowWinner,
        highWinner,
        holeAPts,
        holeBPts,
        winner,
      });
      continue;
    }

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

      if (format.scoring === 'match' && closedOutLead === null) {
        const runningLead = sideAHolesWon - sideBHolesWon;
        const remainingAfterHole = totalHolesInMatch - holesPlayed;
        if (Math.abs(runningLead) > remainingAfterHole && remainingAfterHole > 0) {
          closedOutLead = runningLead;
          closedOutHolesRemaining = remainingAfterHole;
        }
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

  const holesRemaining = totalHolesInMatch - holesPlayed;
  let sideALead = 0;
  let isComplete = false;
  let statusText = 'Not started';

  if (format.scoring === 'match') {
    if (closedOutLead !== null) {
      sideALead = closedOutLead;
      isComplete = true;
      const leader = closedOutLead > 0 ? 'A' : 'B';
      statusText = `${leader} ${Math.abs(closedOutLead)} & ${closedOutHolesRemaining}`;
    } else {
      sideALead = sideAHolesWon - sideBHolesWon;
      const absLead = Math.abs(sideALead);
      isComplete = holesPlayed === totalHolesInMatch || absLead > holesRemaining;

      if (holesPlayed === 0) {
        statusText = 'Not started';
      } else if (sideALead === 0) {
        statusText = holesPlayed === totalHolesInMatch ? 'A/S (Final)' : 'AS';
      } else {
        const leader = sideALead > 0 ? 'A' : 'B';
        if (absLead > holesRemaining && holesRemaining > 0) {
          statusText = `${leader} ${absLead} & ${holesRemaining}`;
        } else if (holesPlayed === totalHolesInMatch) {
          statusText = `${leader} ${absLead} UP (Final)`;
        } else {
          statusText = `${leader} ${absLead} UP`;
        }
      }
    }
  } else if (format.scoring === 'high_low') {
    sideALead = Number((sideAHolePoints - sideBHolePoints).toFixed(1));
    isComplete = holesPlayed === totalHolesInMatch;

    if (holesPlayed === 0) {
      statusText = 'Not started';
    } else if (sideALead === 0) {
      statusText = isComplete
        ? `TIED ${sideAHolePoints}–${sideBHolePoints} (Final)`
        : `TIED ${sideAHolePoints}–${sideBHolePoints}`;
    } else {
      const leader = sideALead > 0 ? 'A' : 'B';
      statusText = `${leader} ${sideAHolePoints}–${sideBHolePoints}${isComplete ? ' (Final)' : ''}`;
    }
  } else {
    sideALead = sideBTotal - sideATotal;
    isComplete = holesPlayed === totalHolesInMatch;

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
    segmentLabel: match?.segmentLabel || null,
    holeRange: [startIdx + 1, endIdx + 1],
    countsForIndividual,
    pointsValue,
    format,
    sideA,
    sideB,
    sideATeamId,
    sideBTeamId,
    sideATeamHcp: sideAScrambleHcp,
    sideBTeamHcp: sideBScrambleHcp,
    holesPlayed,
    holesRemaining,
    isComplete,
    sideALead,
    sideAHolePoints,
    sideBHolePoints,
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
 * Evaluates a single scramble squad (2, 3, or 4 golfers) across 18 holes using USGA team handicap allowances.
 */
function evaluateScrambleSquad(
  { entryKey, groupId, groupName, teeTime, sideKey, displayName, playerIds, explicitTeamId },
  context
) {
  const {
    playersById = {},
    scoresByPlayerId = {},
    holes = [],
    course = null,
    useNet = true,
    useCourseHandicap = true,
  } = context || {};

  const teamId = inferSideTeamId(playerIds, playersById, explicitTeamId);
  const courseHcps = playerIds.map((pid) =>
    getPlayerCourseHandicap(playersById, pid, course, holes, useCourseHandicap)
  );
  const scrambleHcp = useNet ? getScrambleTeamHandicap(courseHcps) : 0;

  const holeResults = [];
  let holesPlayed = 0;
  let grossTotal = 0;
  let netTotal = 0;
  let parPlayed = 0;

  for (let i = 0; i < 18; i++) {
    const par = getHolePar(holes, i);
    const si = getHoleStrokeIndex(holes, i);
    const grossVals = playerIds
      .map((pid) => getHoleGross(scoresByPlayerId[pid], i))
      .filter((v) => v !== null);

    let gross = null;
    let net = null;
    const strokes = useNet ? getStrokesForHole(scrambleHcp, si) : 0;
    if (grossVals.length > 0) {
      gross = Math.min(...grossVals);
      net = gross - strokes;
      holesPlayed += 1;
      grossTotal += gross;
      netTotal += net;
      parPlayed += par;
    }

    holeResults.push({
      holeNumber: i + 1,
      par,
      strokeIndex: si,
      strokes,
      gross,
      net,
    });
  }

  return {
    entryKey: entryKey || groupId || '',
    groupId: groupId || '',
    groupName: groupName || 'Group',
    displayName: displayName || groupName || 'Group',
    sideKey: sideKey || 'all',
    teeTime: teeTime || '',
    playerIds,
    teamId,
    scrambleHcp,
    holesPlayed,
    isComplete: holesPlayed === 18,
    grossTotal: holesPlayed > 0 ? grossTotal : null,
    grossToPar: holesPlayed > 0 ? grossTotal - parPlayed : null,
    netTotal: holesPlayed > 0 ? netTotal : null,
    netToPar: holesPlayed > 0 ? netTotal - parPlayed : null,
    holeResults,
  };
}

/**
 * Evaluates all competing scramble team entries inside a tee-time group:
 * - In 2-person scramble (or when both sideA & sideB are populated), evaluates up to TWO 2-person teams playing together in the foursome.
 * - In 3- or 4-person scramble, evaluates the entire group as ONE scramble team.
 */
export function evaluateGroupScrambleEntries(group, context) {
  const { playersById = {}, scrambleGroupSize = 4 } = context || {};
  const groupId = group?.id || '';
  const groupName = group?.name || 'Group';
  const teeTime = group?.teeTime || '';

  const sideA = [];
  const sideB = [];
  let sideATeamId = '';
  let sideBTeamId = '';

  (group?.matches || []).forEach((m) => {
    if (!sideATeamId && m.sideATeamId) sideATeamId = m.sideATeamId;
    if (!sideBTeamId && m.sideBTeamId) sideBTeamId = m.sideBTeamId;
    (m.sideA || []).forEach((pid) => {
      if (pid && !sideA.includes(pid)) sideA.push(pid);
    });
    (m.sideB || []).forEach((pid) => {
      if (pid && !sideB.includes(pid)) sideB.push(pid);
    });
  });

  const isTwoPersonMode = Number(scrambleGroupSize) === 2 || (sideA.length > 0 && sideB.length > 0);
  const firstNamesOf = (ids) =>
    ids
      .map((pid) => (playersById[pid]?.name || '').trim().split(/\s+/)[0])
      .filter(Boolean)
      .join(' & ');

  if (isTwoPersonMode) {
    const entries = [];
    if (sideA.length > 0) {
      entries.push(
        evaluateScrambleSquad(
          {
            entryKey: `${groupId}-a`,
            groupId,
            groupName,
            teeTime,
            sideKey: 'A',
            displayName: firstNamesOf(sideA) || `${groupName} · Team 1`,
            playerIds: sideA,
            explicitTeamId: sideATeamId,
          },
          context
        )
      );
    }
    if (sideB.length > 0) {
      entries.push(
        evaluateScrambleSquad(
          {
            entryKey: `${groupId}-b`,
            groupId,
            groupName,
            teeTime,
            sideKey: 'B',
            displayName: firstNamesOf(sideB) || `${groupName} · Team 2`,
            playerIds: sideB,
            explicitTeamId: sideBTeamId,
          },
          context
        )
      );
    }
    if (entries.length === 0) {
      entries.push(
        evaluateScrambleSquad(
          {
            entryKey: `${groupId}-a`,
            groupId,
            groupName,
            teeTime,
            sideKey: 'A',
            displayName: `${groupName} · Team 1`,
            playerIds: [],
            explicitTeamId: sideATeamId,
          },
          context
        )
      );
    }
    return entries;
  }

  const combined = [...sideA, ...sideB.filter((pid) => !sideA.includes(pid))];
  return [
    evaluateScrambleSquad(
      {
        entryKey: groupId,
        groupId,
        groupName,
        teeTime,
        sideKey: 'all',
        displayName: groupName,
        playerIds: combined,
        explicitTeamId: sideATeamId,
      },
      context
    ),
  ];
}

/**
 * Evaluates a single Group Scramble squad (backwards-compatible wrapper).
 */
export function evaluateGroupScramble(group, context) {
  return evaluateGroupScrambleEntries(group, context)[0];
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

  if (format.isGroupScramble) {
    const useNet = round?.useNet !== false;
    const scrambleGroupSize = [2, 3, 4].includes(Number(round?.scrambleGroupSize))
      ? Number(round.scrambleGroupSize)
      : 4;
    const allScrambleEntries = [];

    const evaluatedGroups = groups.map((group, idx) => {
      const normalizedGroup = {
        ...group,
        id: group.id || `group-${idx + 1}`,
        name: group.name || `Group ${idx + 1}`,
      };
      const scrambleResults = evaluateGroupScrambleEntries(normalizedGroup, {
        ...context,
        useNet,
        scrambleGroupSize,
      });
      scrambleResults.forEach((sr) => {
        totalMatches += 1;
        if (sr.isComplete) completedMatches += 1;
        allScrambleEntries.push(sr);
      });
      return {
        ...normalizedGroup,
        evaluatedMatches: [],
        scrambleResults,
        scrambleResult: scrambleResults[0] || null,
      };
    });

    const sortedScramble = [...allScrambleEntries].sort((a, b) => {
      if (a.holesPlayed === 0 && b.holesPlayed === 0) {
        return a.displayName.localeCompare(b.displayName);
      }
      if (a.holesPlayed === 0) return 1;
      if (b.holesPlayed === 0) return -1;
      const aMetric = useNet ? a.netToPar : a.grossToPar;
      const bMetric = useNet ? b.netToPar : b.grossToPar;
      if (aMetric !== bMetric) return aMetric - bMetric;
      const aTot = useNet ? a.netTotal : a.grossTotal;
      const bTot = useNet ? b.netTotal : b.grossTotal;
      if (aTot !== bTot) return aTot - bTot;
      return a.displayName.localeCompare(b.displayName);
    });

    const metricFor = (g) => (g.holesPlayed === 0 ? null : useNet ? g.netToPar : g.grossToPar);
    const groupScrambleStandings = sortedScramble.map((g) => {
      const val = metricFor(g);
      if (val === null) return { ...g, rankLabel: '–', rankNum: 999 };
      const firstIdx = sortedScramble.findIndex((x) => metricFor(x) === val);
      const countSame = sortedScramble.filter((x) => metricFor(x) === val).length;
      const rankNum = firstIdx + 1;
      return { ...g, rankLabel: countSame > 1 ? `T${rankNum}` : String(rankNum), rankNum };
    });

    return {
      format,
      teamAPoints: 0,
      teamBPoints: 0,
      pointsByTeamId,
      completedMatches,
      totalMatches,
      groups: evaluatedGroups,
      groupScrambleStandings,
      fieldStandings: [],
    };
  }

  if (format.isFieldIndividual) {
    const {
      playersById = {},
      scoresByPlayerId = {},
      holes = [],
      course = null,
      useCourseHandicap = true,
    } = context || {};
    const useNet = round?.useNet !== false;
    const seenPlayerIds = new Set();
    const playerMetaById = {};

    const evaluatedGroups = groups.map((group, idx) => {
      const normalizedGroup = {
        ...group,
        id: group.id || `group-${idx + 1}`,
        name: group.name || `Group ${idx + 1}`,
      };
      const memberIds = [];
      (normalizedGroup.matches || []).forEach((m) => {
        [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
          if (pid && !memberIds.includes(pid)) {
            memberIds.push(pid);
          }
          if (pid && !seenPlayerIds.has(pid)) {
            seenPlayerIds.add(pid);
            playerMetaById[pid] = {
              groupId: normalizedGroup.id,
              groupName: normalizedGroup.name,
              teeTime: normalizedGroup.teeTime || '',
            };
          }
        });
      });
      return {
        ...normalizedGroup,
        memberIds,
        evaluatedMatches: [],
      };
    });

    // Also include any active roster player who has scored holes even if not yet placed in a group
    Object.keys(scoresByPlayerId || {}).forEach((pid) => {
      if (seenPlayerIds.has(pid) || !playersById[pid]) return;
      for (let i = 0; i < 18; i++) {
        if (getHoleGross(scoresByPlayerId[pid], i) !== null) {
          seenPlayerIds.add(pid);
          playerMetaById[pid] = { groupId: '', groupName: 'Unassigned', teeTime: '' };
          break;
        }
      }
    });

    const rawStandings = Array.from(seenPlayerIds)
      .filter((pid) => Boolean(playersById[pid]))
      .map((pid) => {
        const p = playersById[pid];
        const courseHcp = getPlayerCourseHandicap(playersById, pid, course, holes, useCourseHandicap);
        const holeResults = [];
        let holesPlayed = 0;
        let grossTotal = 0;
        let netTotal = 0;
        let parPlayed = 0;
        let stablefordPoints = 0;

        for (let i = 0; i < 18; i++) {
          const par = getHolePar(holes, i);
          const si = getHoleStrokeIndex(holes, i);
          const strokes = useNet ? getStrokesForHole(courseHcp, si) : 0;
          const gross = getHoleGross(scoresByPlayerId[pid], i);
          let net = null;
          let pts = null;
          if (gross !== null) {
            net = gross - strokes;
            pts = getStablefordHolePoints(net, par);
            holesPlayed += 1;
            grossTotal += gross;
            netTotal += net;
            parPlayed += par;
            stablefordPoints += pts;
          }
          holeResults.push({
            holeNumber: i + 1,
            par,
            strokeIndex: si,
            strokes,
            gross,
            net,
            stablefordPoints: pts,
          });
        }

        const isComplete = holesPlayed === 18;
        totalMatches += 1;
        if (isComplete) completedMatches += 1;

        return {
          playerId: pid,
          name: p?.name || 'Unknown',
          teamId: p?.teamId ?? p?.team ?? '',
          courseHcp,
          groupId: playerMetaById[pid]?.groupId || '',
          groupName: playerMetaById[pid]?.groupName || '',
          teeTime: playerMetaById[pid]?.teeTime || '',
          holesPlayed,
          isComplete,
          grossTotal: holesPlayed > 0 ? grossTotal : null,
          grossToPar: holesPlayed > 0 ? grossTotal - parPlayed : null,
          netTotal: holesPlayed > 0 ? netTotal : null,
          netToPar: holesPlayed > 0 ? netTotal - parPlayed : null,
          stablefordPoints: holesPlayed > 0 ? stablefordPoints : null,
          holeResults,
        };
      });

    const sortedField = [...rawStandings].sort((a, b) => {
      if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
      if (a.holesPlayed === 0) return 1;
      if (b.holesPlayed === 0) return -1;
      if (format.isStableford) {
        if (b.stablefordPoints !== a.stablefordPoints) return b.stablefordPoints - a.stablefordPoints;
        if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
        if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
        return a.name.localeCompare(b.name);
      }
      const aMetric = useNet ? a.netToPar : a.grossToPar;
      const bMetric = useNet ? b.netToPar : b.grossToPar;
      if (aMetric !== bMetric) return aMetric - bMetric;
      const aTot = useNet ? a.netTotal : a.grossTotal;
      const bTot = useNet ? b.netTotal : b.grossTotal;
      if (aTot !== bTot) return aTot - bTot;
      return a.name.localeCompare(b.name);
    });

    const metricFor = (s) => {
      if (s.holesPlayed === 0) return null;
      if (format.isStableford) return s.stablefordPoints;
      return useNet ? s.netToPar : s.grossToPar;
    };

    const fieldStandings = sortedField.map((s) => {
      const val = metricFor(s);
      if (val === null) return { ...s, rankLabel: '–', rankNum: 999 };
      const firstIdx = sortedField.findIndex((x) => metricFor(x) === val);
      const countSame = sortedField.filter((x) => metricFor(x) === val).length;
      const rankNum = firstIdx + 1;
      return { ...s, rankLabel: countSame > 1 ? `T${rankNum}` : String(rankNum), rankNum };
    });

    return {
      format,
      teamAPoints: 0,
      teamBPoints: 0,
      pointsByTeamId,
      completedMatches,
      totalMatches,
      groups: evaluatedGroups,
      groupScrambleStandings: [],
      fieldStandings,
    };
  }

  if (format.isSixes) {
    const playersById = context?.playersById || {};
    const sameTeamForSide = (sideIds) => {
      const tids = (sideIds || [])
        .map((pid) => playersById[pid]?.teamId ?? playersById[pid]?.team ?? '')
        .filter(Boolean);
      if (tids.length === 0 || tids.length !== sideIds.length) return '';
      return tids.every((t) => t === tids[0]) ? tids[0] : '';
    };

    const evaluatedGroups = groups.map((group, gIdx) => {
      const allIds = [];
      let basePoints = 1;
      let baseCountsInd = true;
      (group.matches || []).forEach((m, mIdx) => {
        if (mIdx === 0) {
          if (m.pointsValue !== undefined) basePoints = Number(m.pointsValue) || 1;
          if (m.countsForIndividual !== undefined) baseCountsInd = Boolean(m.countsForIndividual);
        }
        [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
          if (pid && !allIds.includes(pid)) allIds.push(pid);
        });
      });

      const segments = [];
      if (allIds.length >= 4) {
        const [p0, p1, p2, p3] = allIds;
        segments.push(
          { id: `${group.id || `g${gIdx + 1}`}-seg1`, segmentLabel: 'Holes 1–6', start: 0, end: 5, sideA: [p0, p1], sideB: [p2, p3] },
          { id: `${group.id || `g${gIdx + 1}`}-seg2`, segmentLabel: 'Holes 7–12', start: 6, end: 11, sideA: [p0, p2], sideB: [p1, p3] },
          { id: `${group.id || `g${gIdx + 1}`}-seg3`, segmentLabel: 'Holes 13–18', start: 12, end: 17, sideA: [p0, p3], sideB: [p1, p2] }
        );
      } else if (allIds.length === 3) {
        const [p0, p1, p2] = allIds;
        segments.push(
          { id: `${group.id || `g${gIdx + 1}`}-seg1`, segmentLabel: 'Holes 1–6', start: 0, end: 5, sideA: [p0, p1], sideB: [p2] },
          { id: `${group.id || `g${gIdx + 1}`}-seg2`, segmentLabel: 'Holes 7–12', start: 6, end: 11, sideA: [p0, p2], sideB: [p1] },
          { id: `${group.id || `g${gIdx + 1}`}-seg3`, segmentLabel: 'Holes 13–18', start: 12, end: 17, sideA: [p1, p2], sideB: [p0] }
        );
      } else if (allIds.length === 2) {
        const [p0, p1] = allIds;
        segments.push(
          { id: `${group.id || `g${gIdx + 1}`}-seg1`, segmentLabel: 'Holes 1–6', start: 0, end: 5, sideA: [p0], sideB: [p1] },
          { id: `${group.id || `g${gIdx + 1}`}-seg2`, segmentLabel: 'Holes 7–12', start: 6, end: 11, sideA: [p0], sideB: [p1] },
          { id: `${group.id || `g${gIdx + 1}`}-seg3`, segmentLabel: 'Holes 13–18', start: 12, end: 17, sideA: [p0], sideB: [p1] }
        );
      }

      const evaluatedMatches = segments.map((seg) => {
        const tA = sameTeamForSide(seg.sideA);
        const tB = sameTeamForSide(seg.sideB);
        const result = evaluateMatch(
          {
            id: seg.id,
            segmentLabel: seg.segmentLabel,
            sideA: seg.sideA,
            sideB: seg.sideB,
            sideATeamId: tA,
            sideBTeamId: tB,
            ignoreTeamId: !tA || !tB || tA === tB,
            pointsValue: basePoints,
            countsForIndividual: baseCountsInd,
          },
          format.id,
          {
            ...context,
            strokesOffLowMan: Boolean(round?.strokesOffLowMan),
            holeStartIndex: seg.start,
            holeEndIndex: seg.end,
          }
        );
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
      groupScrambleStandings: [],
      fieldStandings: [],
    };
  }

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
    groupScrambleStandings: [],
    fieldStandings: [],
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
export function createDefaultGroupsForTeams(
  teams = [],
  players = [],
  formatId = 'best_ball_match',
  shuffle = false,
  options = {}
) {
  const shuffleList = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  if (!Array.isArray(players) || players.length === 0) return [];

  const getPid = (p) => p?.id ?? p?.playerId;
  const format = getFormatById(formatId);
  const defaultInd = Boolean(format.defaultCountsForIndividual);
  const targetGroups = Math.max(1, Math.ceil(players.length / 4));
  const maxSides = targetGroups * 2;

  // Dedicated Field Individual (Field Stroke / Stableford) & 6-6-6 Sixes foursome builder:
  // Cleanly groups players into balanced tee-time foursomes without forcing 2-team splits.
  if (format.isFieldIndividual || format.isSixes) {
    const orderedIds = (shuffle ? shuffleList(players) : players).map(getPid).filter(Boolean);
    const chunks = Array.from({ length: targetGroups }, () => []);
    const baseSize = Math.floor(orderedIds.length / targetGroups);
    const extras = orderedIds.length % targetGroups;
    let cursor = 0;
    for (let g = 0; g < targetGroups; g++) {
      const size = baseSize + (g < extras ? 1 : 0);
      chunks[g] = orderedIds.slice(cursor, cursor + size);
      cursor += size;
    }

    return chunks.map((memberIds, idx) => {
      const gNum = idx + 1;
      const sideA = memberIds.slice(0, 2);
      const sideB = memberIds.slice(2, 4);
      const teamAId = sideA[0] ? players.find((p) => getPid(p) === sideA[0])?.teamId || '' : '';
      const teamBId = sideB[0] ? players.find((p) => getPid(p) === sideB[0])?.teamId || '' : '';
      return {
        id: `group-${gNum}`,
        name: `Group ${gNum}`,
        teeTime: '',
        matches: [
          {
            id: `g${gNum}-m1`,
            sideA,
            sideB,
            sideATeamId: teamAId,
            sideBTeamId: teamBId,
            pointsValue: format.isSixes ? 1 : 0,
            countsForIndividual: true,
          },
        ],
      };
    });
  }

  // Dedicated Group Scramble builder:
  // - 2-Person Scramble: builds foursome Groups (Math.ceil(N/4)) with TWO 2-person teams playing together in each group (sideA & sideB)
  // - 3-Person / 4-Person Scramble: each tee-time Group is one scramble team (sideA only, sideB empty)
  // All tee-time groups are consistently named "Group 1", "Group 2", etc.
  if (format.isGroupScramble) {
    const rawSize = Number(options?.groupSize ?? options?.scrambleGroupSize);
    const teamSize = [2, 3, 4].includes(rawSize) ? rawSize : 4;

    const populatedTeams = (teams || [])
      .map((t) => ({
        team: t,
        memberIds: players.filter((p) => (p.teamId ?? p.team) === t?.id).map(getPid).filter(Boolean),
      }))
      .filter((entry) => entry.memberIds.length > 0);

    const assignedSet = new Set(populatedTeams.flatMap((e) => e.memberIds));
    const hasUnassigned = players.some((p) => !assignedSet.has(getPid(p)));

    if (teamSize === 2) {
      let pairs = [];
      const canUseConfiguredPairs =
        !shuffle &&
        !hasUnassigned &&
        populatedTeams.length > 0 &&
        populatedTeams.every((e) => e.memberIds.length <= 2);

      if (canUseConfiguredPairs) {
        pairs = populatedTeams.map((e) => ({
          playerIds: e.memberIds,
          teamId: e.team.id,
        }));
      } else {
        const ordered = shuffle ? shuffleList(players) : players;
        for (let i = 0; i < ordered.length; i += 2) {
          const slice = ordered.slice(i, i + 2);
          pairs.push({
            playerIds: slice.map(getPid).filter(Boolean),
            teamId: slice[0]?.teamId ?? slice[0]?.team ?? '',
          });
        }
      }

      const foursomes = [];
      for (let i = 0; i < pairs.length; i += 2) {
        const gNum = foursomes.length + 1;
        const pairA = pairs[i];
        const pairB = pairs[i + 1] || null;
        foursomes.push({
          id: `group-${gNum}`,
          name: `Group ${gNum}`,
          teeTime: '',
          matches: [
            {
              id: `g${gNum}-m1`,
              sideA: pairA.playerIds,
              sideB: pairB ? pairB.playerIds : [],
              sideATeamId: pairA.teamId || '',
              sideBTeamId: pairB ? pairB.teamId || '' : '',
              pointsValue: 0,
              countsForIndividual: false,
            },
          ],
        });
      }
      return foursomes;
    }

    const scrambleTargetGroups = Math.max(1, Math.ceil(players.length / teamSize));
    const canMapTeamsDirectly =
      !shuffle &&
      !hasUnassigned &&
      populatedTeams.length === scrambleTargetGroups &&
      populatedTeams.every((e) => e.memberIds.length <= teamSize);

    if (canMapTeamsDirectly) {
      return populatedTeams.map((entry, idx) => {
        const gNum = idx + 1;
        return {
          id: `group-${gNum}`,
          name: `Group ${gNum}`,
          teeTime: '',
          matches: [
            {
              id: `g${gNum}-m1`,
              sideA: entry.memberIds,
              sideB: [],
              sideATeamId: entry.team.id,
              sideBTeamId: '',
              pointsValue: 0,
              countsForIndividual: false,
            },
          ],
        };
      });
    }

    const orderedIds = (shuffle ? shuffleList(players) : players).map(getPid).filter(Boolean);
    const chunks = Array.from({ length: scrambleTargetGroups }, () => []);
    const baseSize = Math.floor(orderedIds.length / scrambleTargetGroups);
    const extras = orderedIds.length % scrambleTargetGroups;
    let cursor = 0;
    for (let g = 0; g < scrambleTargetGroups; g++) {
      const size = baseSize + (g < extras ? 1 : 0);
      chunks[g] = orderedIds.slice(cursor, cursor + size);
      cursor += size;
    }

    return chunks.map((memberIds, idx) => {
      const gNum = idx + 1;
      const inferredTeamId =
        memberIds.length > 0
          ? players.find((p) => getPid(p) === memberIds[0])?.teamId || ''
          : '';
      return {
        id: `group-${gNum}`,
        name: `Group ${gNum}`,
        teeTime: '',
        matches: [
          {
            id: `g${gNum}-m1`,
            sideA: memberIds,
            sideB: [],
            sideATeamId: inferredTeamId,
            sideBTeamId: '',
            pointsValue: 0,
            countsForIndividual: false,
          },
        ],
      };
    });
  }

  // 1. Group active players by team (ignoring empty teams)
  const buckets = [];
  const assignedIds = new Set();

  (teams || []).forEach((t) => {
    if (!t?.id) return;
    const members = players
      .filter((p) => (p.teamId ?? p.team) === t.id)
      .map(getPid)
      .filter(Boolean);
    if (members.length > 0) {
      members.forEach((id) => assignedIds.add(id));
      buckets.push({
        teamId: t.id,
        playerIds: shuffle ? shuffleList(members) : members,
      });
    }
  });

  const unassigned = players
    .filter((p) => !assignedIds.has(getPid(p)))
    .map(getPid)
    .filter(Boolean);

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
      roundTotals: {},
    };
  });

  let teamATotalPoints = 0;
  let teamBTotalPoints = 0;
  let totalQualifyingMatches = 0;
  const qualifyingRoundNames = [];
  const roundBreakdowns = [];
  const groupScrambleByKey = {};
  const fallbackGroupColors = ['#8B1E24', '#0F2942', '#0B3D2E', '#B45309', '#0F766E', '#3730A3'];

  const isTeamOnlyEvent =
    Array.isArray(rounds) &&
    rounds.length > 0 &&
    rounds.every((r) => getFormatById(r?.format).allowIndividual === false);
  const isGroupScrambleEvent =
    Array.isArray(rounds) &&
    rounds.length > 0 &&
    rounds.every((r) => Boolean(getFormatById(r?.format).isGroupScramble));
  const hasGroupScrambleRound =
    Array.isArray(rounds) &&
    rounds.some((r) => Boolean(getFormatById(r?.format).isGroupScramble));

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

    if (rSummary.format.isGroupScramble) {
      let entryCounter = 0;
      (rSummary.groups || []).forEach((grp, gIdx) => {
        const entries =
          Array.isArray(grp.scrambleResults) && grp.scrambleResults.length > 0
            ? grp.scrambleResults
            : grp.scrambleResult
            ? [grp.scrambleResult]
            : [];
        entries.forEach((sr) => {
          const sortedMembersKey =
            sr.playerIds && sr.playerIds.length > 0
              ? [...sr.playerIds].sort().join('|')
              : '';
          const key = sortedMembersKey || sr.entryKey || sr.groupId || `group-${gIdx + 1}-${entryCounter}`;
          const matchedTeam = sr.teamId ? teamStatsById[sr.teamId] : null;
          const isPairTeam = sr.sideKey === 'A' || sr.sideKey === 'B';
          if (!groupScrambleByKey[key]) {
            groupScrambleByKey[key] = {
              groupId: key,
              teeGroupId: sr.groupId || `group-${gIdx + 1}`,
              groupName: sr.groupName || `Group ${gIdx + 1}`,
              teeTime: sr.teeTime || '',
              isPairTeam,
              name: sr.displayName || sr.groupName || `Group ${gIdx + 1}`,
              color:
                matchedTeam?.color ||
                fallbackGroupColors[entryCounter % fallbackGroupColors.length],
              members: sr.playerIds.map((pid) => playersById[pid]).filter(Boolean),
              scrambleHcp: sr.scrambleHcp,
              holesPlayed: 0,
              grossTotal: 0,
              grossToPar: 0,
              netTotal: 0,
              netToPar: 0,
            };
          }
          entryCounter += 1;
          const agg = groupScrambleByKey[key];
          agg.scrambleHcp = sr.scrambleHcp;
          agg.groupName = sr.groupName || agg.groupName;
          agg.teeTime = sr.teeTime || agg.teeTime;
          if (sr.holesPlayed > 0) {
            agg.holesPlayed += sr.holesPlayed;
            agg.grossTotal += sr.grossTotal;
            agg.grossToPar += sr.grossToPar;
            agg.netTotal += sr.netTotal;
            agg.netToPar += sr.netToPar;
          }
        });
      });
    }

    teamATotalPoints += rSummary.teamAPoints;
    teamBTotalPoints += rSummary.teamBPoints;

    roundBreakdowns.push({
      roundId: rId,
      roundName: round?.name || `Round ${rIdx + 1}`,
      formatId: rSummary.format.id,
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

    // Accumulate Field Low Net/Gross per team (Best Ball / Alt Shot / Scramble per hole using Course Handicap)
    Object.values(teamStatsById).forEach((tStat) => {
      if (!tStat.members.length) return;
      const memberCourseHcps = tStat.members.map((m) =>
        getPlayerCourseHandicap(playersById, m.id, roundCourse, holes, useCourseHandicap)
      );
      const teamCardHcp = useNet
        ? getTeamFormatHandicap(memberCourseHcps, rSummary.format.id)
        : 0;

      let rHolesPlayed = 0;
      let rGrossTotal = 0;
      let rGrossToPar = 0;
      let rNetTotal = 0;
      let rNetToPar = 0;

      for (let i = 0; i < 18; i++) {
        const par = getHolePar(holes, i);
        const si = getHoleStrokeIndex(holes, i);

        if (rSummary.format.isScramble) {
          const grossVals = tStat.members
            .map((m) => getHoleGross(scoresByPlayerId[m.id], i))
            .filter((v) => v !== null);
          if (grossVals.length === 0) continue;
          const bestGross = Math.min(...grossVals);
          const bestNet = bestGross - (useNet ? getStrokesForHole(teamCardHcp, si) : 0);
          rHolesPlayed += 1;
          rGrossTotal += bestGross;
          rGrossToPar += bestGross - par;
          rNetTotal += bestNet;
          rNetToPar += bestNet - par;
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
            const effHcp = getEffectiveIndividualHandicap(memberCourseHcps[mIdx], rSummary.format.id);
            const strokes = useNet ? getStrokesForHole(effHcp, si) : 0;
            netVals.push(g - strokes);
          });
          if (netVals.length === 0) continue;
          const bestNet = Math.min(...netVals);
          const bestGross = Math.min(...grossVals);
          rHolesPlayed += 1;
          rGrossTotal += bestGross;
          rGrossToPar += bestGross - par;
          rNetTotal += bestNet;
          rNetToPar += bestNet - par;
          tStat.holesPlayed += 1;
          tStat.grossTotal += bestGross;
          tStat.grossToPar += bestGross - par;
          tStat.netTotal += bestNet;
          tStat.netToPar += bestNet - par;
        }
      }

      tStat.roundTotals[rId] = {
        roundId: rId,
        roundName: round?.name || `Round ${rIdx + 1}`,
        formatLabel: rSummary.format.shortLabel,
        holesPlayed: rHolesPlayed,
        grossTotal: rGrossTotal,
        grossToPar: rGrossToPar,
        netTotal: rNetTotal,
        netToPar: rNetToPar,
      };
    });

    // Track per-player net/gross stroke totals once per qualifying round
    const strokeCountedThisRound = new Set();
    let roundHasQualifying = false;

    const addPlayerRoundStrokes = (pid) => {
      const stat = indStats[pid];
      if (!stat || strokeCountedThisRound.has(pid)) return;
      strokeCountedThisRound.add(pid);
      const courseHcp = getPlayerCourseHandicap(
        playersById,
        pid,
        roundCourse,
        holes,
        useCourseHandicap
      );
      const effHcp = getEffectiveIndividualHandicap(courseHcp, rSummary.format.id);
      let playedInRound = 0;
      for (let i = 0; i < 18; i++) {
        const gross = getHoleGross(scoresByPlayerId[pid], i);
        if (gross === null) continue;
        const par = getHolePar(holes, i);
        const si = getHoleStrokeIndex(holes, i);
        const net = gross - getStrokesForHole(effHcp, si);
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
    };

    if (rSummary.format.isFieldIndividual && round?.countsForIndividual !== false) {
      roundHasQualifying = true;
      (rSummary.fieldStandings || []).forEach((fs) => {
        if (fs.holesPlayed > 0) {
          addPlayerRoundStrokes(fs.playerId);
        }
      });
    }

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
            addPlayerRoundStrokes(pid);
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

  const groupScrambleStandings = Object.values(groupScrambleByKey).sort((a, b) => {
    if (a.holesPlayed === 0 && b.holesPlayed === 0) return a.name.localeCompare(b.name);
    if (a.holesPlayed === 0) return 1;
    if (b.holesPlayed === 0) return -1;
    if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
    if (a.netTotal !== b.netTotal) return a.netTotal - b.netTotal;
    if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
    return a.name.localeCompare(b.name);
  });

  return {
    teamATotalPoints,
    teamBTotalPoints,
    teamStandingsByPoints,
    teamStandingsByNet,
    groupScrambleStandings,
    isTeamOnlyEvent,
    isGroupScrambleEvent,
    hasGroupScrambleRound,
    roundBreakdowns,
    totalQualifyingMatches,
    qualifyingRoundNames,
    individualStandings,
  };
}

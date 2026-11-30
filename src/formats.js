// src/formats.js
// Standalone scoring engine for per-round formats and 8v8 pairings.
export const ROUND_FORMATS = [
 {
   id: 'best_ball_match',
   label: 'Best Ball (Match)',
   shortLabel: 'BB Match',
   mode: 'team_2v2',
   scoring: 'match',
   isScramble: false,
   defaultPoints: 1,
 },
 {
   id: 'best_ball_stroke',
   label: 'Best Ball (Stroke)',
   shortLabel: 'BB Stroke',
   mode: 'team_2v2',
   scoring: 'stroke',
   isScramble: false,
   defaultPoints: 1,
 },
 {
   id: 'best_ball_captains_choice',
   label: "Best Ball (Captain's Choice)",
   shortLabel: "Capt's Choice",
   mode: 'team_2v2',
   scoring: 'stroke',
   isScramble: true,
   defaultPoints: 1,
 },
 {
   id: 'singles_match',
   label: 'Individual 1v1 (Match)',
   shortLabel: '1v1 Match',
   mode: 'singles_1v1',
   scoring: 'match',
   isScramble: false,
   defaultPoints: 1,
 },
 {
   id: 'singles_stroke',
   label: 'Individual 1v1 (Stroke)',
   shortLabel: '1v1 Stroke',
   mode: 'singles_1v1',
   scoring: 'stroke',
   isScramble: false,
   defaultPoints: 1,
 },
];
export function getFormatById(formatId) {
 return ROUND_FORMATS.find((f) => f.id === formatId) || ROUND_FORMATS[0];
}
// Allocate handicap strokes for a single hole (supports 0, positive, and plus handicaps).
export function getStrokesForHole(playingHandicap, strokeIndex) {
 const hcp = Math.round(Number(playingHandicap) || 0);
 const si = Number(strokeIndex) || 18;
 if (hcp === 0) return 0;
 if (hcp > 0) {
   const base = Math.floor(hcp / 18);
   const remainder = hcp % 18;
   return base + (si <= remainder ? 1 : 0);
 }
 // Plus handicap (negative number): give strokes back on the easiest holes first
 const absHcp = Math.abs(hcp);
 const base = Math.floor(absHcp / 18);
 const remainder = absHcp % 18;
 const easiestRank = 19 - si;
 return -(base + (easiestRank <= remainder ? 1 : 0));
}
// USGA standard 2-person Captain's Choice (scramble) allowance: 35% low + 15% high.
export function getScrambleTeamHandicap(hcps = []) {
 const valid = hcps.map((h) => Number(h) || 0).sort((a, b) => a - b);
 if (valid.length === 0) return 0;
 if (valid.length === 1) return Math.round(valid[0] * 0.5);
 return Math.round(valid[0] * 0.35 + valid[1] * 0.15);
}
// Safely reads a player's gross score whether stored as an 18-item array or hole-number object.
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
function getPlayerHandicap(playersById, playerId) {
 const p = playersById?.[playerId];
 return Number(p?.handicap ?? p?.hcp ?? 0);
}
/**
* Evaluates a single match (either 2v2 or 1v1) across 18 holes.
*
* match: { id, sideA: [playerIds], sideB: [playerIds], pointsValue?: number }
* context: {
*   playersById: Record<string, { id, name, handicap }>,
*   scoresByPlayerId: Record<string, number[] | Record<number, number>>,
*   holes: Array<{ par, strokeIndex }>,
*   useNet?: boolean,
*   strokesOffLowMan?: boolean,
* }
*/
export function evaluateMatch(match, formatId, context) {
 const format = getFormatById(formatId);
 const {
   playersById = {},
   scoresByPlayerId = {},
   holes = [],
   useNet = true,
   strokesOffLowMan = false,
 } = context || {};
 const sideA = match?.sideA || [];
 const sideB = match?.sideB || [];
 const pointsValue = Number(match?.pointsValue ?? format.defaultPoints) || 1;
 const allMatchPlayers = [...sideA, ...sideB];
 // Determine playing handicaps (optionally off the lowest handicap in the match)
 const rawHcps = {};
 allMatchPlayers.forEach((pid) => {
   rawHcps[pid] = getPlayerHandicap(playersById, pid);
 });
 const lowManHcp =
   strokesOffLowMan && allMatchPlayers.length > 0
     ? Math.min(...allMatchPlayers.map((pid) => rawHcps[pid]))
     : 0;
 const playingHcp = {};
 allMatchPlayers.forEach((pid) => {
   playingHcp[pid] = useNet ? Math.max(0, rawHcps[pid] - lowManHcp) : 0;
 });
 // Scramble team handicaps (only used for Captain's Choice)
 const sideAScrambleHcp = useNet
   ? getScrambleTeamHandicap(sideA.map((pid) => rawHcps[pid]))
   : 0;
 const sideBScrambleHcp = useNet
   ? getScrambleTeamHandicap(sideB.map((pid) => rawHcps[pid]))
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
     // Either one partner or both can enter the team's gross score on the hole.
     const grossScores = sideIds
       .map((pid) => getHoleGross(scoresByPlayerId[pid], holeIndex))
       .filter((s) => s !== null);
     if (grossScores.length === 0) return null;
     const teamGross = Math.min(...grossScores);
     return teamGross - getStrokesForHole(scrambleHcp, si);
   }
   // Best Ball (2v2) or Singles (1v1): take lowest valid net score on the side.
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
   // Stroke play (Best Ball Stroke, Captain's Choice, 1v1 Stroke): lower total leads.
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
 return {
   matchId: match?.id,
   format,
   sideA,
   sideB,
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
* round: { id, format, strokesOffLowMan?: boolean, groups: [{ id, name, teeTime, matches: [...] }] }
*/
export function summarizeRound(round, context) {
 const format = getFormatById(round?.format);
 const groups = round?.groups || [];
 let teamAPoints = 0;
 let teamBPoints = 0;
 let completedMatches = 0;
 let totalMatches = 0;
 const evaluatedGroups = groups.map((group) => {
   const evaluatedMatches = (group.matches || []).map((m) => {
     const result = evaluateMatch(m, format.id, {
       ...context,
       strokesOffLowMan: Boolean(round?.strokesOffLowMan),
     });
     totalMatches += 1;
     teamAPoints += result.sideAPoints;
     teamBPoints += result.sideBPoints;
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
   completedMatches,
   totalMatches,
   groups: evaluatedGroups,
 };
}
/**
* Generates default 4-player groups (foursomes) for two teams of up to 8 players.
* - 2v2 formats: 4 foursomes, 1 match per foursome (4 total points).
* - 1v1 formats: 4 foursomes, 2 simultaneous 1v1 matches per foursome (8 total points).
*/
export function createDefaultGroups(teamAIds = [], teamBIds = [], formatId = 'best_ball_match') {
 const format = getFormatById(formatId);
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
             ? [{ id: `g${g + 1}-m1`, sideA: aPair[0] ? [aPair[0]] : [], sideB: bPair[0] ? [bPair[0]] : [], pointsValue: 1 }]
             : []),
           ...(aPair[1] || bPair[1]
             ? [{ id: `g${g + 1}-m2`, sideA: aPair[1] ? [aPair[1]] : [], sideB: bPair[1] ? [bPair[1]] : [], pointsValue: 1 }]
             : []),
         ]
       : [
           {
             id: `g${g + 1}-m1`,
             sideA: aPair,
             sideB: bPair,
             pointsValue: 1,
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

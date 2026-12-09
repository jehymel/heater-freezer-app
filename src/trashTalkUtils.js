// src/trashTalkUtils.js
// Pure helpers for:
// 1. Live "On the Course" Awards & Superlatives (standard & Group Scramble rounds)
// 2. Auto-generated Trash Talk callouts (ace, eagle, birdie, triple+, match closeout)
// 3. Client-side photo compression for instant Firestore Photo Drops

import {
  calculateCourseHandicap,
  getFormatById,
  getStrokesForHole,
  summarizeRound
} from './formats.js';

function pickDeterministic(list, seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return list[hash % list.length];
}

/**
 * Generates an auto trash-talk alert payload for notable hole scores, or null for routine pars/bogeys/doubles.
 */
export function buildHoleAutoAlert({ subjectName, holeNumber, gross, par, isTeam = false }) {
  const g = Number(gross);
  const p = Number(par);
  if (!Number.isFinite(g) || !Number.isFinite(p) || g <= 0 || p <= 0) return null;

  const diff = g - p;
  const seed = `${subjectName}|${holeNumber}|${g}`;
  const pronoun = isTeam ? 'them' : 'their';

  if (g === 1) {
    return {
      alertType: 'ace',
      badge: 'ACE',
      body: `HOLE-IN-ONE!! ${subjectName} just aced Hole ${holeNumber}! First round at the 19th hole is officially on ${isTeam ? 'them' : subjectName}!`
    };
  }

  if (diff <= -3) {
    return {
      alertType: 'eagle',
      badge: 'Albatross',
      body: `ALBATROSS! ${subjectName} just carded a ${g} on Par-${p} Hole ${holeNumber}. Someone check the scorecard!`
    };
  }

  if (diff === -2) {
    const quips = [
      `EAGLE ALERT! ${subjectName} just dropped a ${g} on Par-${p} Hole ${holeNumber}. Somebody check ${pronoun} handicap.`,
      `EAGLE! ${subjectName} just torched Hole ${holeNumber} with a ${g} (-2). Look out below!`,
      `BOOM — Eagle (${g}) for ${subjectName} on Hole ${holeNumber}! Putting the whole field on notice.`
    ];
    return {
      alertType: 'eagle',
      badge: 'Eagle',
      body: pickDeterministic(quips, seed)
    };
  }

  if (diff === -1) {
    const quips = [
      `Birdie alert! ${subjectName} just circled a ${g} on Hole ${holeNumber}.`,
      `${subjectName} rolls in a birdie (${g}) on Hole ${holeNumber} — heating up!`,
      `Circle it! ${subjectName} takes a stroke back with a ${g} on Hole ${holeNumber}.`
    ];
    return {
      alertType: 'birdie',
      badge: 'Birdie',
      body: pickDeterministic(quips, seed)
    };
  }

  if (diff >= 3) {
    if (g === 8) {
      const snowmanQuips = [
        `SNOWMAN ALERT: ${subjectName} just built an 8 (+${diff}) on Hole ${holeNumber}. Somebody check the bag for a shovel.`,
        `${subjectName} drops a frosty snowman (8) on Hole ${holeNumber}. Tough scene out there.`
      ];
      return {
        alertType: 'blowup',
        badge: 'Snowman',
        body: pickDeterministic(snowmanQuips, seed)
      };
    }
    const blowupQuips = [
      `Oof — ${subjectName} just carded a ${g} (+${diff}) on Hole ${holeNumber}. Send reinforcements and a cold one.`,
      `Rough stretch on Hole ${holeNumber}: ${subjectName} posts a ${g} (+${diff}). Shake it off on the next tee!`,
      `${subjectName} just donated a ${g} (+${diff}) to Hole ${holeNumber}. The woods are undefeated today.`
    ];
    return {
      alertType: 'blowup',
      badge: `+${diff}`,
      body: pickDeterministic(blowupQuips, seed)
    };
  }

  return null;
}

/**
 * Generates an auto trash-talk alert payload when a Match Play match closes out early (e.g., 4 & 3).
 */
export function buildCloseoutAutoAlert({ winnersLabel, losersLabel, marginText }) {
  if (!winnersLabel || !marginText) return null;
  const quips = [
    `MATCH OVER: ${winnersLabel} just closed out ${losersLabel} (${marginText})! Handshakes on the green.`,
    `Pack it in! ${winnersLabel} finishes off ${losersLabel} ${marginText}. Early trip to the clubhouse!`
  ];
  return {
    alertType: 'closeout',
    badge: marginText,
    body: pickDeterministic(quips, `${winnersLabel}|${losersLabel}|${marginText}`)
  };
}

/**
 * Resizes and compresses a user-selected image File into a crisp JPEG data URL safely under Firestore's 1MB doc limit.
 * Uses Object URLs (not huge base64 FileReader strings) + canvas cleanup for reliable iPhone / iOS PWA camera captures.
 */
export async function compressPhotoForFirestore(file, maxDimension = 960) {
  if (!file) {
    throw new Error('No photo selected.');
  }
  const isLikelyImage =
    !file.type ||
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name || '');
  if (!isLikelyImage) {
    throw new Error('Please select a valid image file.');
  }

  const loadWithObjectUrl = () =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          cleanup: () => URL.revokeObjectURL(objectUrl)
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not decode photo via object URL.'));
      };
      img.src = objectUrl;
    });

  const loadWithDataUrl = () =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read photo file.'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          resolve({
            source: img,
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            cleanup: () => {}
          });
        };
        img.onerror = () => reject(new Error('Could not decode photo.'));
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  let loaded = null;
  try {
    loaded = await loadWithObjectUrl();
  } catch {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        loaded = {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            try {
              bitmap.close?.();
            } catch {
              // ignore
            }
          }
        };
      } catch {
        loaded = await loadWithDataUrl();
      }
    } else {
      loaded = await loadWithDataUrl();
    }
  }

  const encodeAtDimension = (targetMax) => {
    let width = loaded.width || targetMax;
    let height = loaded.height || targetMax;
    if (width > targetMax || height > targetMax) {
      if (width >= height) {
        height = Math.max(1, Math.round((height * targetMax) / width));
        width = targetMax;
      } else {
        width = Math.max(1, Math.round((width * targetMax) / height));
        height = targetMax;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas not supported on this device.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(loaded.source, 0, 0, width, height);

    const qualities = [0.74, 0.62, 0.5, 0.38];
    let dataUrl = '';
    for (const q of qualities) {
      dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= 360000) break;
    }

    const finalW = canvas.width;
    const finalH = canvas.height;
    // Free iOS Safari canvas backing store immediately
    canvas.width = 0;
    canvas.height = 0;

    return { dataUrl, width: finalW, height: finalH };
  };

  try {
    let result = encodeAtDimension(maxDimension);
    if (!result.dataUrl.startsWith('data:image/jpeg;base64,') || result.dataUrl.length > 520000) {
      result = encodeAtDimension(640);
    }
    if (!result.dataUrl.startsWith('data:image/jpeg;base64,')) {
      throw new Error('Could not compress that photo on this device. Try taking a slightly smaller photo.');
    }

    return {
      dataUrl: result.dataUrl,
      width: result.width,
      height: result.height,
      sizeKB: Math.round((result.dataUrl.length * 0.75) / 1024)
    };
  } finally {
    loaded?.cleanup?.();
  }
}

function formatSigned(val) {
  if (val === 0) return 'E';
  return val > 0 ? `+${val}` : `${val}`;
}

function getHoleGrossFromScores(playerScores, idx) {
  if (!playerScores) return null;
  let raw = null;
  if (Array.isArray(playerScores)) {
    raw = playerScores[idx];
  } else if (typeof playerScores === 'object') {
    const hKey = `h${idx + 1}`;
    if (Object.prototype.hasOwnProperty.call(playerScores, hKey)) {
      raw = playerScores[hKey];
    } else {
      raw = playerScores[idx + 1] ?? playerScores[String(idx + 1)] ?? null;
    }
  }
  if (raw === null || raw === undefined || raw === '') return null;
  const v = Number(raw);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Computes live "On the Course" Awards & Superlatives for either the active round or the full event.
 */
export function computeCourseAwards({
  rounds = [],
  activeRoundId = null,
  players = [],
  teams = [],
  scoresByRoundId = {},
  holesByRoundId = {},
  courseByRoundId = {},
  fallbackHoles = [],
  useCourseHandicap = true,
  scope = 'round'
}) {
  const targetRounds =
    scope === 'round' && activeRoundId
      ? (rounds || []).filter((r) => r.id === activeRoundId)
      : rounds || [];

  if (targetRounds.length === 0) {
    return { hasData: false, isScrambleOnly: false, awards: [] };
  }

  const playersById = {};
  (players || []).forEach((p) => {
    const pid = p?.id ?? p?.playerId;
    if (pid) playersById[pid] = { ...p, id: pid };
  });

  const teamsById = {};
  (teams || []).forEach((t) => {
    if (t?.id) teamsById[t.id] = t;
  });

  const isScrambleOnly = targetRounds.every((r) => Boolean(getFormatById(r?.format).isScramble));

  // SCRAMBLE / CAPTAIN'S CHOICE AWARDS
  if (isScrambleOnly) {
    const squadMap = {};
    let worstHole = null;
    let totalHolesScored = 0;

    targetRounds.forEach((round) => {
      const rId = round.id;
      const roundCourse = courseByRoundId[rId] || null;
      const holes = holesByRoundId[rId] || roundCourse?.holes || fallbackHoles;
      const scoresByPlayerId = scoresByRoundId[rId] || {};
      const fmt = getFormatById(round.format);

      if (fmt.isGroupScramble) {
        const rSum = summarizeRound(round, {
          playersById,
          scoresByPlayerId,
          holes,
          course: roundCourse,
          useNet: round.useNet !== false,
          useCourseHandicap
        });

        (rSum.groupScrambleStandings || []).forEach((sr) => {
          if (sr.holesPlayed === 0) return;
          totalHolesScored += sr.holesPlayed;
          const key = sr.playerIds.slice().sort().join('|') || sr.entryKey || sr.groupId;
          const team = sr.teamId ? teamsById[sr.teamId] : null;
          if (!squadMap[key]) {
            squadMap[key] = {
              name: sr.displayName || sr.groupName,
              teamColor: team?.color || '#8B1E24',
              holesPlayed: 0,
              birdiesOrBetter: 0,
              eagles: 0,
              bogeysOrWorse: 0,
              netToPar: 0,
              grossToPar: 0,
              frontHoles: 0,
              frontToPar: 0,
              backHoles: 0,
              backToPar: 0
            };
          }
          const agg = squadMap[key];
          agg.holesPlayed += sr.holesPlayed;
          agg.netToPar += sr.netToPar ?? 0;
          agg.grossToPar += sr.grossToPar ?? 0;

          (sr.holeResults || []).forEach((hr, hIdx) => {
            if (hr.gross === null) return;
            const diff = hr.gross - hr.par;
            if (diff <= -2) agg.eagles += 1;
            if (diff <= -1) agg.birdiesOrBetter += 1;
            if (diff >= 1) agg.bogeysOrWorse += 1;
            if (hIdx < 9) {
              agg.frontHoles += 1;
              agg.frontToPar += diff;
            } else {
              agg.backHoles += 1;
              agg.backToPar += diff;
            }
            if (diff >= 1 && (!worstHole || diff > worstHole.diff || (diff === worstHole.diff && hr.gross > worstHole.gross))) {
              worstHole = {
                name: agg.name,
                teamColor: agg.teamColor,
                holeNumber: hr.holeNumber,
                gross: hr.gross,
                par: hr.par,
                diff,
                roundName: round.name || ''
              };
            }
          });
        });
      } else {
        // 2v2 Captain's Choice Scramble: evaluate each side in round.groups[*].matches
        const useNet = round.useNet !== false;
        const groups = Array.isArray(round.groups) ? round.groups : [];
        const parTotal =
          Number(roundCourse?.parTotal) ||
          (Array.isArray(holes) && holes.length > 0
            ? holes.reduce((s, h) => s + (Number(h?.par) || 4), 0)
            : 72);
        groups.forEach((group, gIdx) => {
          const sides = [];
          (group?.matches || []).forEach((m, mIdx) => {
            if (Array.isArray(m.sideA) && m.sideA.length > 0) {
              sides.push({
                ids: m.sideA,
                teamId: m.sideATeamId || null,
                label: `${group.name || `Group ${gIdx + 1}`} ${mIdx > 0 ? `M${mIdx + 1} ` : ''}A`
              });
            }
            if (Array.isArray(m.sideB) && m.sideB.length > 0) {
              sides.push({
                ids: m.sideB,
                teamId: m.sideBTeamId || null,
                label: `${group.name || `Group ${gIdx + 1}`} ${mIdx > 0 ? `M${mIdx + 1} ` : ''}B`
              });
            }
          });
          sides.forEach((side) => {
            const validIds = side.ids.filter((pid) => playersById[pid]);
            if (validIds.length === 0) return;
            const key = validIds.slice().sort().join('|');
            const names = validIds.map((pid) => playersById[pid]?.name?.split(' ')[0] || 'Player').join(' & ');
            const firstPlayer = playersById[validIds[0]];
            const team = (side.teamId && teamsById[side.teamId]) || (firstPlayer?.teamId && teamsById[firstPlayer.teamId]) || null;
            const memberHcps = validIds.map((pid) => {
              const p = playersById[pid];
              const idxVal = Number(p?.handicap ?? p?.hcp ?? 0);
              return calculateCourseHandicap(idxVal, roundCourse, parTotal, useCourseHandicap);
            });
            const scrambleHcp = useNet
              ? Math.round((memberHcps.reduce((s, v) => s + v, 0) / Math.max(1, memberHcps.length)) * 0.5)
              : 0;

            if (!squadMap[key]) {
              squadMap[key] = {
                name: names || side.label,
                teamColor: team?.color || '#8B1E24',
                holesPlayed: 0,
                birdiesOrBetter: 0,
                eagles: 0,
                bogeysOrWorse: 0,
                netToPar: 0,
                grossToPar: 0,
                frontHoles: 0,
                frontToPar: 0,
                backHoles: 0,
                backToPar: 0
              };
            }
            const agg = squadMap[key];

            for (let hIdx = 0; hIdx < 18; hIdx++) {
              const hole = holes[hIdx] || { number: hIdx + 1, par: 4, handicap: hIdx + 1 };
              const par = Number(hole.par) || 4;
              const si = Number(hole.handicap ?? hole.hcp ?? hole.strokeIndex ?? hIdx + 1) || hIdx + 1;
              const vals = validIds
                .map((pid) => getHoleGrossFromScores(scoresByPlayerId[pid], hIdx))
                .filter((v) => v !== null);
              if (vals.length === 0) continue;
              const gross = Math.min(...vals);
              const net = gross - (useNet ? getStrokesForHole(scrambleHcp, si) : 0);
              const diff = gross - par;

              totalHolesScored += 1;
              agg.holesPlayed += 1;
              agg.grossToPar += diff;
              agg.netToPar += net - par;
              if (diff <= -2) agg.eagles += 1;
              if (diff <= -1) agg.birdiesOrBetter += 1;
              if (diff >= 1) agg.bogeysOrWorse += 1;
              if (hIdx < 9) {
                agg.frontHoles += 1;
                agg.frontToPar += diff;
              } else {
                agg.backHoles += 1;
                agg.backToPar += diff;
              }
              if (diff >= 1 && (!worstHole || diff > worstHole.diff || (diff === worstHole.diff && gross > worstHole.gross))) {
                worstHole = {
                  name: agg.name,
                  teamColor: agg.teamColor,
                  holeNumber: hole.number || hIdx + 1,
                  gross,
                  par,
                  diff,
                  roundName: round.name || ''
                };
              }
            }
          });
        });
      }
    });

    const squads = Object.values(squadMap);
    if (totalHolesScored === 0 || squads.length === 0) {
      return { hasData: false, isScrambleOnly: true, awards: [] };
    }

    const awards = [];

    const topBirdie = [...squads].sort((a, b) => b.birdiesOrBetter - a.birdiesOrBetter || b.eagles - a.eagles)[0];
    if (topBirdie && topBirdie.birdiesOrBetter > 0) {
      const birdieOnly = topBirdie.birdiesOrBetter - topBirdie.eagles;
      const detail =
        topBirdie.eagles > 0
          ? `${topBirdie.eagles} Eagle${topBirdie.eagles > 1 ? 's' : ''}${birdieOnly > 0 ? `, ${birdieOnly} Birdie${birdieOnly > 1 ? 's' : ''}` : ''}`
          : `${topBirdie.birdiesOrBetter} Birdie${topBirdie.birdiesOrBetter > 1 ? 's' : ''}`;
      awards.push({
        id: 'birdie_machine',
        title: 'Birdie Machine',
        winnerName: topBirdie.name,
        detail,
        teamColor: topBirdie.teamColor,
        iconKey: 'flame'
      });
    }

    const lowNet = [...squads].filter((s) => s.holesPlayed >= 3).sort((a, b) => a.netToPar - b.netToPar)[0];
    if (lowNet) {
      awards.push({
        id: 'net_crusher',
        title: 'Net Crusher',
        winnerName: lowNet.name,
        detail: `${formatSigned(lowNet.netToPar)} Net thru ${lowNet.holesPlayed}`,
        teamColor: lowNet.teamColor,
        iconKey: 'trophy'
      });
    }

    const cleanest = [...squads]
      .filter((s) => s.holesPlayed >= 6)
      .sort((a, b) => a.bogeysOrWorse - b.bogeysOrWorse || b.holesPlayed - a.holesPlayed)[0];
    if (cleanest) {
      awards.push({
        id: 'clean_card',
        title: 'Cleanest Card',
        winnerName: cleanest.name,
        detail:
          cleanest.bogeysOrWorse === 0
            ? `Zero bogeys thru ${cleanest.holesPlayed}!`
            : `Only ${cleanest.bogeysOrWorse} bogey${cleanest.bogeysOrWorse > 1 ? 's' : ''}+ thru ${cleanest.holesPlayed}`,
        teamColor: cleanest.teamColor,
        iconKey: 'shield'
      });
    }

    const comeback = [...squads]
      .filter((s) => s.frontHoles >= 3 && s.backHoles >= 3)
      .map((s) => ({ ...s, swing: s.frontToPar - s.backToPar }))
      .filter((s) => s.swing > 0)
      .sort((a, b) => b.swing - a.swing)[0];
    if (comeback) {
      awards.push({
        id: 'comeback',
        title: 'Back 9 Surge',
        winnerName: comeback.name,
        detail: `${formatSigned(comeback.frontToPar)} Front → ${formatSigned(comeback.backToPar)} Back`,
        teamColor: comeback.teamColor,
        iconKey: 'trending'
      });
    }

    if (worstHole) {
      awards.push({
        id: 'blowup',
        title: 'Roughest Hole',
        winnerName: worstHole.name,
        detail: `+${worstHole.diff} (${worstHole.gross}) on Hole ${worstHole.holeNumber}`,
        teamColor: worstHole.teamColor,
        iconKey: 'skull'
      });
    }

    return { hasData: awards.length > 0, isScrambleOnly: true, awards };
  }

  // STANDARD INDIVIDUAL / BEST BALL / MATCH PLAY AWARDS
  const statsByPlayer = {};
  let worstHole = null;
  let anyScore = false;

  targetRounds.forEach((round) => {
    const fmt = getFormatById(round?.format);
    if (fmt.isScramble) return;
    const rId = round.id;
    const roundCourse = courseByRoundId[rId] || null;
    const holes = holesByRoundId[rId] || roundCourse?.holes || fallbackHoles;
    const scoresByPlayerId = scoresByRoundId[rId] || {};

    Object.values(playersById).forEach((p) => {
      const pScores = scoresByPlayerId[p.id];
      if (!pScores) return;

      const ch = calculateCourseHandicap(
        p.handicap ?? p.hcp ?? 0,
        roundCourse,
        roundCourse?.parTotal,
        useCourseHandicap
      );
      const team = teamsById[p.teamId ?? p.team];

      let roundFrontHoles = 0;
      let roundFrontToPar = 0;
      let roundBackHoles = 0;
      let roundBackToPar = 0;

      for (let i = 0; i < 18; i++) {
        const gross = getHoleGrossFromScores(pScores, i);
        if (gross === null) continue;
        anyScore = true;
        const hole = holes[i] || { number: i + 1, par: 4, si: i + 1 };
        const par = Number(hole.par || 4);
        const si = Number(hole.si || hole.strokeIndex || i + 1);
        const strokes = getStrokesForHole(ch, si);
        const net = gross - strokes;
        const grossDiff = gross - par;
        const netDiff = net - par;

        if (!statsByPlayer[p.id]) {
          statsByPlayer[p.id] = {
            playerId: p.id,
            name: p.name || 'Golfer',
            handicap: Number(p.handicap ?? p.hcp ?? 0),
            teamColor: team?.color || '#8B1E24',
            holesPlayed: 0,
            eagles: 0,
            birdiesOrBetter: 0,
            parsOrBetter: 0,
            netToPar: 0,
            grossToPar: 0,
            bestComeback: null
          };
        }

        const st = statsByPlayer[p.id];
        st.holesPlayed += 1;
        st.netToPar += netDiff;
        st.grossToPar += grossDiff;
        if (grossDiff <= -2) st.eagles += 1;
        if (grossDiff <= -1) st.birdiesOrBetter += 1;
        if (grossDiff <= 0) st.parsOrBetter += 1;

        if (i < 9) {
          roundFrontHoles += 1;
          roundFrontToPar += grossDiff;
        } else {
          roundBackHoles += 1;
          roundBackToPar += grossDiff;
        }

        if (
          grossDiff >= 2 &&
          (!worstHole ||
            grossDiff > worstHole.diff ||
            (grossDiff === worstHole.diff && gross > worstHole.gross))
        ) {
          worstHole = {
            name: st.name,
            teamColor: st.teamColor,
            holeNumber: hole.number || i + 1,
            gross,
            par,
            diff: grossDiff,
            roundName: round.name || ''
          };
        }
      }

      if (roundFrontHoles >= 3 && roundBackHoles >= 3 && statsByPlayer[p.id]) {
        const swing = roundFrontToPar - roundBackToPar;
        if (
          swing > 0 &&
          (!statsByPlayer[p.id].bestComeback || swing > statsByPlayer[p.id].bestComeback.swing)
        ) {
          statsByPlayer[p.id].bestComeback = {
            swing,
            frontToPar: roundFrontToPar,
            backToPar: roundBackToPar
          };
        }
      }
    });
  });

  const statList = Object.values(statsByPlayer);
  if (!anyScore || statList.length === 0) {
    return { hasData: false, isScrambleOnly: false, awards: [] };
  }

  const awards = [];

  // 1. Birdie Machine
  const birdieLeader = [...statList].sort(
    (a, b) => b.birdiesOrBetter - a.birdiesOrBetter || b.eagles - a.eagles
  )[0];
  if (birdieLeader && birdieLeader.birdiesOrBetter > 0) {
    const bOnly = birdieLeader.birdiesOrBetter - birdieLeader.eagles;
    const detail =
      birdieLeader.eagles > 0
        ? `${birdieLeader.eagles} Eagle${birdieLeader.eagles > 1 ? 's' : ''}${bOnly > 0 ? `, ${bOnly} Birdie${bOnly > 1 ? 's' : ''}` : ''}`
        : `${birdieLeader.birdiesOrBetter} Birdie${birdieLeader.birdiesOrBetter > 1 ? 's' : ''}`;
    awards.push({
      id: 'birdie_machine',
      title: 'Birdie Machine',
      winnerName: birdieLeader.name,
      detail,
      teamColor: birdieLeader.teamColor,
      iconKey: 'flame'
    });
  }

  // 2. Sandbagger Alert (lowest Net relative to par, min 3 holes, net under par)
  const sandbagger = [...statList]
    .filter((s) => s.holesPlayed >= 3 && s.netToPar < 0)
    .sort((a, b) => a.netToPar - b.netToPar || b.holesPlayed - a.holesPlayed)[0];
  if (sandbagger) {
    awards.push({
      id: 'sandbagger',
      title: 'Sandbagger Alert',
      winnerName: sandbagger.name,
      detail: `${formatSigned(sandbagger.netToPar)} Net thru ${sandbagger.holesPlayed} (Idx ${sandbagger.handicap})`,
      teamColor: sandbagger.teamColor,
      iconKey: 'alert'
    });
  }

  // 3. Iron Man (most Pars or better, min 3 holes)
  const ironMan = [...statList]
    .filter((s) => s.holesPlayed >= 3 && s.parsOrBetter > 0)
    .sort((a, b) => b.parsOrBetter - a.parsOrBetter || a.grossToPar - b.grossToPar)[0];
  if (ironMan) {
    awards.push({
      id: 'iron_man',
      title: 'Iron Man',
      winnerName: ironMan.name,
      detail: `${ironMan.parsOrBetter} Par${ironMan.parsOrBetter > 1 ? 's' : ''} or better thru ${ironMan.holesPlayed}`,
      teamColor: ironMan.teamColor,
      iconKey: 'shield'
    });
  }

  // 4. Back 9 Surge
  const surgeLeader = [...statList]
    .filter((s) => Boolean(s.bestComeback))
    .sort((a, b) => b.bestComeback.swing - a.bestComeback.swing)[0];
  if (surgeLeader) {
    awards.push({
      id: 'comeback',
      title: 'Back 9 Surge',
      winnerName: surgeLeader.name,
      detail: `${formatSigned(surgeLeader.bestComeback.frontToPar)} Front → ${formatSigned(surgeLeader.bestComeback.backToPar)} Back`,
      teamColor: surgeLeader.teamColor,
      iconKey: 'trending'
    });
  }

  // 5. Blow-Up Hole
  if (worstHole) {
    awards.push({
      id: 'blowup',
      title: 'Blow-Up Hole',
      winnerName: worstHole.name,
      detail: `+${worstHole.diff} (${worstHole.gross}) on Hole ${worstHole.holeNumber}`,
      teamColor: worstHole.teamColor,
      iconKey: 'skull'
    });
  }

  return { hasData: awards.length > 0, isScrambleOnly: false, awards };
}

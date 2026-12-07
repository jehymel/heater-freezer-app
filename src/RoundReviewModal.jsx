// src/RoundReviewModal.jsx
// End-of-round scorecard review & attest overlay: summarizes Front 9, Back 9, Total Gross/Net
// (and Stableford if applicable), flags missing holes and unusual scores with one-tap jump links,
// and lets golfers or the Commissioner confirm & attest the group's 18-hole card.

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  X
} from 'lucide-react';
import {
  calculateCourseHandicap,
  getEffectiveIndividualHandicap,
  getFormatById,
  getStablefordHolePoints
} from './formats';
import { DEFAULT_PAR72_HOLES } from './seedData';

function formatAttestTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function RoundReviewModal({
  isOpen,
  onClose,
  theme,
  activeEvent,
  activeRound,
  activeCourse,
  activeGroupMeta,
  isCaptainsChoiceRound,
  filteredPairCards,
  filteredScorecardPlayers,
  effectiveScoresMap,
  getPairHoleGross,
  getPairRoundStats,
  useCourseHandicap = true,
  canEditScores = true,
  commissionerUnlocked = false,
  playingAsPlayer = null,
  attestKey = '',
  existingAttestation = null,
  onAttestGroupCard,
  onClearGroupAttestation,
  onJumpToHole,
  helpers
}) {
  const [submitting, setSubmitting] = useState(false);

  const {
    getHoleScoreFromMap,
    getStrokesOnHole,
    calculatePlayerRoundStats,
    formatToPar
  } = helpers || {};

  const holesList = activeCourse?.holes || DEFAULT_PAR72_HOLES;
  const frontNine = holesList.slice(0, 9);
  const backNine = holesList.slice(9, 18);
  const frontPar = frontNine.reduce((s, h) => s + (Number(h.par) || 4), 0);
  const backPar = backNine.reduce((s, h) => s + (Number(h.par) || 4), 0);
  const totalPar = frontPar + backPar;

  const activeRoundFormat = getFormatById(activeRound?.format);
  const showNetCol = activeRound?.useNet !== false;
  const isStableford = Boolean(activeRoundFormat?.isStableford);

  const reviewData = useMemo(() => {
    if (!isOpen || !activeEvent || !activeRound) {
      return { rows: [], missingHoles: [], anomalyFlags: [], allComplete: false, anyScored: false };
    }

    const rows = isCaptainsChoiceRound
      ? (filteredPairCards || []).map((pair) => {
          const holeScores = holesList.map((h) => ({
            hole: h,
            gross: getPairHoleGross(pair.playerIds, h.number)
          }));
          const outScores = holeScores.slice(0, 9).filter((x) => x.gross !== null);
          const inScores = holeScores.slice(9, 18).filter((x) => x.gross !== null);
          const outGross = outScores.length > 0 ? outScores.reduce((s, x) => s + x.gross, 0) : null;
          const inGross = inScores.length > 0 ? inScores.reduce((s, x) => s + x.gross, 0) : null;
          const stats = getPairRoundStats(pair);
          return {
            id: pair.key,
            name: pair.label,
            color: pair.team?.color || '#0B3D2E',
            playerIds: pair.playerIds || [],
            holeScores,
            outGross,
            outCount: outScores.length,
            inGross,
            inCount: inScores.length,
            thru: stats.thru,
            grossTotal: stats.grossTotal,
            grossToPar: stats.grossToPar,
            netTotal: stats.netTotal,
            netToPar: stats.netToPar,
            stablefordTotal: null
          };
        })
      : (filteredScorecardPlayers || []).map((rp) => {
          const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
          const courseHcp = calculateCourseHandicap(
            rp.handicap,
            activeCourse,
            activeCourse?.parTotal,
            useCourseHandicap
          );
          const effHcp = getEffectiveIndividualHandicap(courseHcp, activeRoundFormat.id);

          let stablefordTotal = 0;
          const holeScores = holesList.map((h) => {
            const gross = getHoleScoreFromMap(
              effectiveScoresMap,
              activeEvent.id,
              activeRound.id,
              rp.playerId,
              h.number
            );
            if (gross !== null && isStableford) {
              const s = showNetCol ? getStrokesOnHole(effHcp, h.si) : 0;
              stablefordTotal += getStablefordHolePoints(gross - s, h.par);
            }
            return { hole: h, gross };
          });

          const outScores = holeScores.slice(0, 9).filter((x) => x.gross !== null);
          const inScores = holeScores.slice(9, 18).filter((x) => x.gross !== null);
          const outGross = outScores.length > 0 ? outScores.reduce((s, x) => s + x.gross, 0) : null;
          const inGross = inScores.length > 0 ? inScores.reduce((s, x) => s + x.gross, 0) : null;
          const stats = calculatePlayerRoundStats(
            rp,
            activeEvent.id,
            activeRound,
            activeCourse,
            effectiveScoresMap,
            useCourseHandicap
          );

          return {
            id: rp.playerId,
            name: rp.name,
            color: team?.color || '#0B3D2E',
            playerIds: [rp.playerId],
            holeScores,
            outGross,
            outCount: outScores.length,
            inGross,
            inCount: inScores.length,
            thru: stats.thru,
            grossTotal: stats.grossTotal,
            grossToPar: stats.grossToPar,
            netTotal: stats.netTotal,
            netToPar: stats.netToPar,
            stablefordTotal: isStableford ? stablefordTotal : null
          };
        });

    const missingHoles = [];
    holesList.forEach((h, holeIdx) => {
      const missingForHole = rows
        .filter((r) => r.holeScores[holeIdx]?.gross === null)
        .map((r) => r.name);
      if (missingForHole.length > 0) {
        missingHoles.push({
          holeIdx,
          holeNumber: h.number,
          names: missingForHole
        });
      }
    });

    const anomalyFlags = [];
    rows.forEach((row) => {
      row.holeScores.forEach(({ hole, gross }, holeIdx) => {
        if (gross === null) return;
        const par = Number(hole.par) || 4;
        if (gross === 1) {
          anomalyFlags.push({
            key: `${row.id}-h${hole.number}-ace`,
            kind: 'low',
            holeIdx,
            holeNumber: hole.number,
            playerName: row.name,
            gross,
            par,
            label: `Hole-in-One (${gross}) on #${hole.number}`
          });
        } else if (gross <= par - 2) {
          anomalyFlags.push({
            key: `${row.id}-h${hole.number}-eagle`,
            kind: 'low',
            holeIdx,
            holeNumber: hole.number,
            playerName: row.name,
            gross,
            par,
            label: `${gross === par - 3 ? 'Albatross' : 'Eagle'} (${gross} on Par ${par}) on #${hole.number}`
          });
        } else if (gross >= Math.max(9, par + 5)) {
          anomalyFlags.push({
            key: `${row.id}-h${hole.number}-high`,
            kind: 'high',
            holeIdx,
            holeNumber: hole.number,
            playerName: row.name,
            gross,
            par,
            label: `High score (${gross} on Par ${par}) on #${hole.number}`
          });
        }
      });
    });

    const allComplete = rows.length > 0 && missingHoles.length === 0;
    const anyScored = rows.some((r) => r.thru > 0);
    return { rows, missingHoles, anomalyFlags, allComplete, anyScored };
  }, [
    isOpen,
    activeEvent,
    activeRound,
    activeCourse,
    holesList,
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    effectiveScoresMap,
    getPairHoleGross,
    getPairRoundStats,
    getHoleScoreFromMap,
    getStrokesOnHole,
    calculatePlayerRoundStats,
    useCourseHandicap,
    activeRoundFormat.id,
    showNetCol,
    isStableford
  ]);

  if (!isOpen) return null;

  const canAttest =
    Boolean(attestKey) &&
    typeof onAttestGroupCard === 'function' &&
    canEditScores &&
    (commissionerUnlocked || Boolean(playingAsPlayer)) &&
    reviewData.anyScored;

  const handleConfirmAttest = async () => {
    if (!canAttest || submitting) return;
    setSubmitting(true);
    try {
      const playerIds = Array.from(
        new Set(reviewData.rows.flatMap((r) => r.playerIds || []).filter(Boolean))
      );
      await onAttestGroupCard(attestKey, {
        groupName: activeGroupMeta?.name || activeRound?.name || '',
        playerIds
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenAttest = async () => {
    if (!commissionerUnlocked || !attestKey || typeof onClearGroupAttestation !== 'function' || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onClearGroupAttestation(attestKey);
    } finally {
      setSubmitting(false);
    }
  };

  const highScoreFlags = reviewData.anomalyFlags.filter((f) => f.kind === 'high');
  const lowScoreFlags = reviewData.anomalyFlags.filter((f) => f.kind === 'low');

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`${theme.headerBg} text-white px-5 py-4 flex items-start justify-between gap-3`}>
          <div className="min-w-0">
            <div className={`text-[11px] uppercase tracking-widest font-bold ${theme.accentText}`}>
              {activeRound?.name} · End-of-Round Review
            </div>
            <h2 className="text-lg font-extrabold font-serif leading-tight mt-0.5 truncate">
              {activeGroupMeta?.name ? `${activeGroupMeta.name} Scorecard Summary` : '18-Hole Scorecard Summary'}
            </h2>
            {(activeGroupMeta?.teeTime || (Number(activeGroupMeta?.startingHole) || 1) > 1) && (
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-white/85">
                {activeGroupMeta?.teeTime && (
                  <span className="inline-flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-full">
                    <Clock className="w-3 h-3" /> {activeGroupMeta.teeTime}
                  </span>
                )}
                {(Number(activeGroupMeta?.startingHole) || 1) > 1 && (
                  <span className="inline-flex items-center gap-1 bg-white/15 px-2 py-0.5 rounded-full">
                    <Flag className="w-3 h-3" /> Started on Hole {Number(activeGroupMeta.startingHole)}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/15 text-white shrink-0"
            aria-label="Close round review"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Already Attested & Locked Status Banner */}
          {existingAttestation && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                {commissionerUnlocked ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                )}
                <div className="text-xs text-emerald-950">
                  <div className="font-extrabold">Scorecard Attested &amp; Locked</div>
                  <div className="text-emerald-800 mt-0.5">
                    Confirmed by <strong>{existingAttestation.attestedBy}</strong>
                    {existingAttestation.attestedAt ? ` at ${formatAttestTime(existingAttestation.attestedAt)}` : ''}.{' '}
                    {commissionerUnlocked
                      ? 'As Commissioner, you can edit scores directly or unlock the card so players can edit and re-attest.'
                      : 'Scores are locked. Ask the Commissioner to unlock if a correction is needed.'}
                  </div>
                </div>
              </div>
              {commissionerUnlocked && typeof onClearGroupAttestation === 'function' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleReopenAttest}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 shrink-0"
                >
                  <Unlock className="w-3.5 h-3.5" /> Unlock to Re-Attest
                </button>
              )}
            </div>
          )}

          {/* Missing Holes Warning */}
          {reviewData.missingHoles.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-start gap-2 text-xs text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">
                    {reviewData.missingHoles.length} hole{reviewData.missingHoles.length === 1 ? '' : 's'} still missing score{reviewData.missingHoles.length === 1 ? '' : 's'}
                  </div>
                  <div className="text-[11px] text-amber-800 mt-0.5">
                    Tap any hole below to jump straight there and fill it in before walking off the green.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {reviewData.missingHoles.map((m) => (
                  <button
                    key={m.holeNumber}
                    type="button"
                    onClick={() => onJumpToHole?.(m.holeIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-bold text-amber-950 hover:bg-amber-100 transition-colors"
                  >
                    <span>Hole {m.holeNumber}</span>
                    <span className="text-amber-700 font-semibold">
                      ({m.names.length <= 1 ? m.names[0] : `${m.names.length} blank`})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Possible Typo / High Score Check */}
          {highScoreFlags.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-start gap-2 text-xs text-rose-950">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold">Double-Check Unusual High Scores</div>
                  <div className="text-[11px] text-rose-800 mt-0.5">
                    Tap to verify these weren&apos;t bumpy-cart typos:
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {highScoreFlags.map((flag) => (
                  <button
                    key={flag.key}
                    type="button"
                    onClick={() => onJumpToHole?.(flag.holeIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-rose-200 text-[11px] font-bold text-rose-900 hover:bg-rose-100 transition-colors"
                  >
                    <span>{flag.playerName}:</span>
                    <span>
                      {flag.gross} on #{flag.holeNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Low Score / Eagle / Ace Confirmation */}
          {lowScoreFlags.length > 0 && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Highlights to Confirm</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {lowScoreFlags.map((flag) => (
                  <button
                    key={flag.key}
                    type="button"
                    onClick={() => onJumpToHole?.(flag.holeIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 transition-colors"
                  >
                    <span>{flag.playerName}:</span>
                    <span>{flag.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* All Clean Banner */}
          {reviewData.allComplete && highScoreFlags.length === 0 && !existingAttestation && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>All 18 holes entered with no missing scores or typo alerts.</span>
            </div>
          )}

          {/* Front / Back / Total Summary Table */}
          <div className="rounded-2xl border border-stone-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-center border-collapse">
                <thead>
                  <tr className="bg-stone-100 text-[10px] uppercase tracking-wider text-stone-500 border-b border-stone-200">
                    <th className="py-2.5 px-3 text-left font-bold">
                      {isCaptainsChoiceRound ? 'Team / Pair' : 'Golfer'}
                    </th>
                    <th className="py-2.5 px-2 font-bold">
                      OUT
                      <div className="text-[9px] font-semibold text-stone-400">P{frontPar}</div>
                    </th>
                    <th className="py-2.5 px-2 font-bold">
                      IN
                      <div className="text-[9px] font-semibold text-stone-400">P{backPar}</div>
                    </th>
                    <th className="py-2.5 px-2 font-bold bg-stone-200/60 text-stone-800">
                      GROSS
                      <div className="text-[9px] font-semibold text-stone-500">P{totalPar}</div>
                    </th>
                    {showNetCol && (
                      <th className={`py-2.5 px-2 font-bold ${theme.softBg50} ${theme.primaryText}`}>
                        NET
                      </th>
                    )}
                    {isStableford && (
                      <th className="py-2.5 px-2 font-bold bg-amber-50 text-amber-900">PTS</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {reviewData.rows.map((row) => (
                    <tr key={row.id} className="bg-white">
                      <td className="py-2.5 px-3 text-left">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="font-bold text-stone-900 truncate max-w-[140px]">
                            {row.name}
                          </span>
                        </div>
                        <div
                          className={`text-[10px] font-semibold mt-0.5 ${
                            row.thru === 18 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {row.thru}/18 holes
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-bold text-stone-700 tabular-nums">
                        {row.outGross !== null ? row.outGross : '–'}
                        {row.outCount > 0 && row.outCount < 9 && (
                          <div className="text-[9px] text-amber-600 font-semibold">
                            ({row.outCount}/9)
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-bold text-stone-700 tabular-nums">
                        {row.inGross !== null ? row.inGross : '–'}
                        {row.inCount > 0 && row.inCount < 9 && (
                          <div className="text-[9px] text-amber-600 font-semibold">
                            ({row.inCount}/9)
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-extrabold text-stone-900 bg-stone-50 tabular-nums">
                        {row.thru > 0 ? (
                          <div className="leading-tight">
                            <div>{row.grossTotal}</div>
                            <div className="text-[10px] font-bold text-stone-500">
                              {formatToPar(row.grossToPar)}
                            </div>
                          </div>
                        ) : (
                          '–'
                        )}
                      </td>
                      {showNetCol && (
                        <td className={`py-2.5 px-2 font-extrabold ${theme.primaryText} ${theme.softBg50} tabular-nums`}>
                          {row.thru > 0 ? (
                            <div className="leading-tight">
                              <div>{row.netTotal}</div>
                              <div className="text-[10px] font-bold opacity-80">
                                {formatToPar(row.netToPar)}
                              </div>
                            </div>
                          ) : (
                            '–'
                          )}
                        </td>
                      )}
                      {isStableford && (
                        <td className="py-2.5 px-2 font-extrabold text-amber-900 bg-amber-50/70 tabular-nums">
                          {row.thru > 0 ? row.stablefordTotal : '–'}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            Back to Scorecard
          </button>

          {!existingAttestation && canAttest && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmAttest}
              className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 shadow-sm transition-all disabled:opacity-50 ${
                reviewData.allComplete
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              {submitting
                ? 'Attesting...'
                : reviewData.allComplete
                ? 'Confirm, Attest & Lock Card'
                : `Attest & Lock (${reviewData.missingHoles.length} Blank)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

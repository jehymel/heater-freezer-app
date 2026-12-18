// src/ScorecardTab.jsx
// Mobile-first live score entry for both 4-player individual rounds and 2-pair Captain's Choice rounds.
// Uses USGA Course Handicap (from tee box Rating & Slope), locks non-active rounds for players,
// shows live Match Play status (UP / DN / ALL SQUARE / DORMIE / Final) for the group,
// includes dedicated Clear buttons for entered scores, and syncs Group filter pills with Matches/Pairings.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CloudOff,
  Eye,
  Flag,
  LayoutGrid,
  Lock,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Shield,
  ShieldCheck,
  Users,
  Wifi,
  X
} from 'lucide-react';
import {
  calculateCourseHandicap,
  getEffectiveIndividualHandicap,
  getFormatById,
  getStablefordHolePoints,
  getStrokesForHole,
  getTeamFormatHandicap
} from './formats';
import { DEFAULT_PAR72_HOLES } from './seedData';
import QuickScorecardChirpModal from './QuickScorecardChirpModal';
import RoundReviewModal from './RoundReviewModal';

function shortPlayerName(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Player';
  return `${parts[0]} ${parts[1][0]}.`;
}

export default function ScorecardTab({
  theme,
  activeEvent,
  activeRound,
  activeCourse,
  activeHole,
  activeHoleIdx,
  setActiveHoleIdx,
  playingAsPlayer,
  isCaptainsChoiceRound,
  isGroupScrambleRound = false,
  selectedMatchGroup,
  scorecardFilter,
  setScorecardFilter,
  roundPairCards,
  filteredPairCards,
  availableGroups,
  filteredScorecardPlayers,
  effectiveScoresMap,
  getPairHoleGross,
  getPairRoundStats,
  handlePairScoreChange,
  handleClearPairHoleScore,
  handleFillBlankPairPars,
  handleScoreChange,
  handleClearHoleScore,
  handleFillBlankPars,
  setActiveTab,
  canEditScores = true,
  commissionerUnlocked = false,
  playingAsGroupPlayerIds = null,
  onRequestPickPlayer,
  useCourseHandicap = true,
  liveRound = null,
  onJumpToLiveRound,
  isOnline = true,
  hasPendingWrites = false,
  offlineSavedCount = 0,
  remoteHoleEdits = {},
  recentRemoteBanner = null,
  onDismissRemoteBanner,
  onPostTrashTalk,
  onAttestGroupCard,
  onClearGroupAttestation,
  keepAwake = false,
  onToggleKeepAwake,
  helpers
}) {
  const {
    getHoleScoreFromMap,
    getStrokesOnHole,
    getModifiedStablefordPoints,
    calculatePlayerRoundStats,
    getScoreTerm,
    formatToPar,
    ScoreBadge,
    StrokeDots
  } = helpers;

  const [viewMode, setViewMode] = useState('hole'); // 'hole' | 'fullCard'
  const [showQuickChirp, setShowQuickChirp] = useState(false);
  const [showRoundReview, setShowRoundReview] = useState(false);
  const [missedHoleAlert, setMissedHoleAlert] = useState(null);
  const [undoAction, setUndoAction] = useState(null);
  const [justSyncedOnline, setJustSyncedOnline] = useState(false);

  const touchStartXRef = useRef(null);
  const holeButtonRefs = useRef({});
  const lastAutoLandKeyRef = useRef(null);
  const missedAlertTimerRef = useRef(null);
  const undoTimerRef = useRef(null);
  const wasOfflineOrPendingRef = useRef(false);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (missedAlertTimerRef.current) clearTimeout(missedAlertTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // Show brief "Back online — all scores synced" peace-of-mind pill after offline/pending clears
  useEffect(() => {
    if (!isOnline || hasPendingWrites) {
      wasOfflineOrPendingRef.current = true;
      setJustSyncedOnline(false);
      return;
    }
    if (wasOfflineOrPendingRef.current && isOnline && !hasPendingWrites) {
      wasOfflineOrPendingRef.current = false;
      setJustSyncedOnline(true);
      const t = setTimeout(() => setJustSyncedOnline(false), 4500);
      return () => clearTimeout(t);
    }
  }, [isOnline, hasPendingWrites]);

  const holesList = activeCourse?.holes || DEFAULT_PAR72_HOLES;
  const safeHoleIdx = Math.min(Math.max(0, activeHoleIdx), Math.max(0, holesList.length - 1));
  const currentHole = holesList[safeHoleIdx] || activeHole || DEFAULT_PAR72_HOLES[0];
  const isCurrentHoleComplete = useMemo(() => {
    if (isCaptainsChoiceRound) {
      return (
        filteredPairCards.length > 0 &&
        filteredPairCards.every((pair) => getPairHoleGross(pair.playerIds, currentHole.number) !== null)
      );
    }
    return (
      filteredScorecardPlayers.length > 0 &&
      filteredScorecardPlayers.every(
        (p) =>
          getHoleScoreFromMap(
            effectiveScoresMap,
            activeEvent.id,
            activeRound.id,
            p.playerId,
            currentHole.number
          ) !== null
      )
    );
  }, [
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    effectiveScoresMap,
    activeEvent.id,
    activeRound.id,
    currentHole.number,
    getPairHoleGross,
    getHoleScoreFromMap
  ]);

  const effectiveScorecardFilter = useMemo(() => {
    if (scorecardFilter === 'matchGroup' && !selectedMatchGroup) {
      return playingAsPlayer ? 'myGroup' : 'all';
    }
    if ((scorecardFilter === 'myGroup' || scorecardFilter === 'mine') && !playingAsPlayer) {
      return 'all';
    }
    if (scorecardFilter.startsWith('cc-group-')) {
      const targetId = scorecardFilter.replace('cc-group-', '');
      const exists = (activeRound?.groups || []).some(
        (g, idx) => (g.id || `group-${idx + 1}`) === targetId
      );
      if (!exists) return playingAsPlayer ? 'myGroup' : 'all';
    }
    if (scorecardFilter.startsWith('group-')) {
      const targetId = scorecardFilter.replace('group-', '');
      const exists = availableGroups.some((g) => String(g.id) === targetId);
      if (!exists) return playingAsPlayer ? 'myGroup' : 'all';
    }
    return scorecardFilter;
  }, [scorecardFilter, selectedMatchGroup, activeRound?.groups, availableGroups, playingAsPlayer]);

  const activeGroupMeta = useMemo(() => {
    const roundGroups = Array.isArray(activeRound?.groups) ? activeRound.groups : [];
    const normalizeGroup = (g, fallbackIdx = 0) => {
      if (!g) return null;
      return {
        id: g.id || g.groupId || `group-${fallbackIdx + 1}`,
        name: g.name || `Group ${fallbackIdx + 1}`,
        teeTime: g.teeTime || '',
        startingHole: Math.min(18, Math.max(1, Number(g.startingHole) || 1))
      };
    };

    if (effectiveScorecardFilter === 'matchGroup' && selectedMatchGroup) {
      const idx = roundGroups.findIndex(
        (g, i) => (g.id || `group-${i + 1}`) === selectedMatchGroup.groupId
      );
      if (idx >= 0) return normalizeGroup(roundGroups[idx], idx);
      return normalizeGroup(selectedMatchGroup, 0);
    }

    if (effectiveScorecardFilter === 'myGroup' || effectiveScorecardFilter === 'mine') {
      if (playingAsPlayer) {
        const idx = roundGroups.findIndex((g) =>
          (g.matches || []).some(
            (m) =>
              (m.sideA || []).includes(playingAsPlayer.playerId) ||
              (m.sideB || []).includes(playingAsPlayer.playerId)
          )
        );
        if (idx >= 0) return normalizeGroup(roundGroups[idx], idx);
        const avail = availableGroups.find((g) => g.ids?.includes(playingAsPlayer.playerId));
        if (avail) return normalizeGroup(avail, 0);
      }
      return null;
    }

    if (effectiveScorecardFilter.startsWith('cc-group-')) {
      const targetId = effectiveScorecardFilter.replace('cc-group-', '');
      const idx = roundGroups.findIndex((g, i) => (g.id || `group-${i + 1}`) === targetId);
      if (idx >= 0) return normalizeGroup(roundGroups[idx], idx);
    }

    if (effectiveScorecardFilter.startsWith('group-')) {
      const targetId = effectiveScorecardFilter.replace('group-', '');
      const idx = roundGroups.findIndex((g, i) => (g.id || `group-${i + 1}`) === targetId);
      if (idx >= 0) return normalizeGroup(roundGroups[idx], idx);
      const avail = availableGroups.find((g) => String(g.id) === targetId);
      if (avail) return normalizeGroup(avail, 0);
    }

    return null;
  }, [
    activeRound?.groups,
    effectiveScorecardFilter,
    selectedMatchGroup,
    playingAsPlayer,
    availableGroups
  ]);

  const startingHole = activeGroupMeta?.startingHole || 1;
  const startingHoleIdx = useMemo(() => {
    const idx = holesList.findIndex((h) => h.number === startingHole);
    return idx >= 0 ? idx : 0;
  }, [holesList, startingHole]);

  const orderedHoleIndices = useMemo(() => {
    const count = holesList.length;
    if (count === 0) return [];
    return Array.from({ length: count }, (_, step) => (startingHoleIdx + step) % count);
  }, [holesList.length, startingHoleIdx]);

  const currentPlayStep = useMemo(() => {
    const step = orderedHoleIndices.indexOf(safeHoleIdx);
    return step >= 0 ? step : 0;
  }, [orderedHoleIndices, safeHoleIdx]);

  const prevHoleIdx = currentPlayStep > 0 ? orderedHoleIndices[currentPlayStep - 1] : null;
  const nextHoleIdx =
    currentPlayStep < orderedHoleIndices.length - 1
      ? orderedHoleIndices[currentPlayStep + 1]
      : null;
  const prevHoleObj = prevHoleIdx !== null ? holesList[prevHoleIdx] : null;
  const nextHoleObj = nextHoleIdx !== null ? holesList[nextHoleIdx] : null;
  const isFirstPlayHole = prevHoleIdx === null;
  const isFinalPlayHole = nextHoleIdx === null;

  const attestKey = useMemo(() => {
    if (activeGroupMeta?.id) return activeGroupMeta.id;
    if (effectiveScorecardFilter === 'mine' && playingAsPlayer?.playerId) {
      return `player_${playingAsPlayer.playerId}`;
    }
    return 'all';
  }, [activeGroupMeta?.id, effectiveScorecardFilter, playingAsPlayer?.playerId]);

  const existingAttestation = activeRound?.groupAttestations?.[attestKey] || null;

  const isAll18Complete = useMemo(() => {
    const visibleCount = isCaptainsChoiceRound
      ? filteredPairCards.length
      : filteredScorecardPlayers.length;
    if (visibleCount === 0 || holesList.length === 0) return false;
    return holesList.every((h) =>
      isCaptainsChoiceRound
        ? filteredPairCards.every((pair) => getPairHoleGross(pair.playerIds, h.number) !== null)
        : filteredScorecardPlayers.every(
            (p) =>
              getHoleScoreFromMap(
                effectiveScoresMap,
                activeEvent.id,
                activeRound.id,
                p.playerId,
                h.number
              ) !== null
          )
    );
  }, [
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    holesList,
    effectiveScoresMap,
    activeEvent.id,
    activeRound.id,
    getPairHoleGross,
    getHoleScoreFromMap
  ]);

  // #2 Smart Landing: Auto-jump to the group's next unscored hole in play order (respecting Starting Hole)
  useEffect(() => {
    const autoKey = `${activeEvent?.id || ''}__${activeRound?.id || ''}__${effectiveScorecardFilter}__start${startingHole}`;
    if (!activeEvent?.id || !activeRound?.id) return;
    const visibleCount = isCaptainsChoiceRound
      ? filteredPairCards.length
      : filteredScorecardPlayers.length;
    if (visibleCount === 0) return;
    if (lastAutoLandKeyRef.current === autoKey) return;

    let firstUnscoredIdx = -1;
    let hasAnyScoredHole = false;

    for (let step = 0; step < orderedHoleIndices.length; step++) {
      const i = orderedHoleIndices[step];
      const holeNum = holesList[i]?.number ?? i + 1;
      const holeScores = isCaptainsChoiceRound
        ? filteredPairCards.map((pair) => getPairHoleGross(pair.playerIds, holeNum))
        : filteredScorecardPlayers.map((p) =>
            getHoleScoreFromMap(
              effectiveScoresMap,
              activeEvent.id,
              activeRound.id,
              p.playerId,
              holeNum
            )
          );
      const anyOnHole = holeScores.some((v) => v !== null);
      const allOnHole = holeScores.every((v) => v !== null);
      if (anyOnHole) hasAnyScoredHole = true;
      if (!allOnHole && firstUnscoredIdx === -1) {
        firstUnscoredIdx = i;
      }
    }

    lastAutoLandKeyRef.current = autoKey;
    if (hasAnyScoredHole && firstUnscoredIdx >= 0) {
      setActiveHoleIdx(firstUnscoredIdx);
    } else if (!hasAnyScoredHole && startingHoleIdx > 0) {
      setActiveHoleIdx(startingHoleIdx);
    }
  }, [
    activeEvent?.id,
    activeRound?.id,
    effectiveScorecardFilter,
    startingHole,
    startingHoleIdx,
    orderedHoleIndices,
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    holesList,
    effectiveScoresMap,
    getPairHoleGross,
    getHoleScoreFromMap,
    setActiveHoleIdx
  ]);

  // Smoothly scroll the active hole pill into center view in the 18-hole quick-jump strip
  useEffect(() => {
    const btn = holeButtonRefs.current[safeHoleIdx];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [safeHoleIdx, viewMode]);

  // #2 Missed-Score Guard: visible golfers/pairs missing a score on currentHole
  const currentHoleMissingInfo = useMemo(() => {
    const items = isCaptainsChoiceRound
      ? filteredPairCards.map((pair) => ({
          name: pair.label,
          gross: getPairHoleGross(pair.playerIds, currentHole.number)
        }))
      : filteredScorecardPlayers.map((p) => ({
          name: shortPlayerName(p.name),
          gross: getHoleScoreFromMap(
            effectiveScoresMap,
            activeEvent.id,
            activeRound.id,
            p.playerId,
            currentHole.number
          )
        }));
    const enteredCount = items.filter((x) => x.gross !== null).length;
    const missingNames = items.filter((x) => x.gross === null).map((x) => x.name);
    return { enteredCount, missingNames };
  }, [
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    currentHole.number,
    effectiveScoresMap,
    activeEvent.id,
    activeRound.id,
    getPairHoleGross,
    getHoleScoreFromMap
  ]);

  const showMissedHoleGuard = (holeIdxJustLeft, holeNumberJustLeft, missingNames) => {
    if (missedAlertTimerRef.current) clearTimeout(missedAlertTimerRef.current);
    setMissedHoleAlert({
      holeIdx: holeIdxJustLeft,
      holeNumber: holeNumberJustLeft,
      missingNames
    });
    missedAlertTimerRef.current = setTimeout(() => {
      setMissedHoleAlert(null);
    }, 7500);
  };

  const goToPrevHole = (scrollTop = false) => {
    if (prevHoleIdx === null) return;
    setMissedHoleAlert(null);
    setActiveHoleIdx(prevHoleIdx);
    if (scrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const advanceToNextHole = (scrollTop = false) => {
    if (nextHoleIdx === null) return;
    if (
      canEditScores &&
      !requiresPlayerProfile &&
      currentHoleMissingInfo.enteredCount > 0 &&
      currentHoleMissingInfo.missingNames.length > 0
    ) {
      showMissedHoleGuard(
        safeHoleIdx,
        currentHole.number,
        currentHoleMissingInfo.missingNames
      );
    } else {
      setMissedHoleAlert(null);
    }
    setActiveHoleIdx(nextHoleIdx);
    if (scrollTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBannerTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleBannerTouchEnd = (e) => {
    if (touchStartXRef.current === null || !e.changedTouches?.length) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 40) return;
    if (dx < 0) {
      advanceToNextHole(false);
    } else {
      goToPrevHole(false);
    }
  };

  // #2 Quick Undo helpers for bumpy-cart tap recovery
  const recordUndo = (payload) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoAction(payload);
    undoTimerRef.current = setTimeout(() => {
      setUndoAction(null);
    }, 6500);
  };

  const handleUndoLastScore = async () => {
    if (!undoAction) return;
    const action = undoAction;
    setUndoAction(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    if (action.kind === 'pair') {
      if (action.prevGross === null) {
        await handleClearPairHoleScore(action.target, action.holeIdx);
      } else {
        await handlePairScoreChange(action.target, action.holeIdx, 0, action.prevGross);
      }
    } else {
      if (action.prevGross === null) {
        await handleClearHoleScore(action.target, action.holeIdx);
      } else {
        await handleScoreChange(action.target, action.holeIdx, 0, action.prevGross);
      }
    }
  };

  const triggerTapHaptic = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore browsers blocking vibration
      }
    }
  };

  const onWrappedScoreChange = (rp, holeIdx, delta) => {
    triggerTapHaptic();
    const hole = holesList[holeIdx] || currentHole;
    const prevGross = getHoleScoreFromMap(
      effectiveScoresMap,
      activeEvent.id,
      activeRound.id,
      rp.playerId,
      hole.number
    );
    const nextVal =
      prevGross === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, prevGross + delta));
    if (nextVal !== prevGross) {
      recordUndo({
        kind: 'player',
        target: rp,
        holeIdx,
        prevGross,
        summary:
          prevGross === null
            ? `${shortPlayerName(rp.name)} #${hole.number}: set to ${nextVal}`
            : `${shortPlayerName(rp.name)} #${hole.number}: ${prevGross} → ${nextVal}`
      });
    }
    handleScoreChange(rp, holeIdx, delta);
  };

  const onWrappedClearHoleScore = (rp, holeIdx) => {
    triggerTapHaptic();
    const hole = holesList[holeIdx] || currentHole;
    const prevGross = getHoleScoreFromMap(
      effectiveScoresMap,
      activeEvent.id,
      activeRound.id,
      rp.playerId,
      hole.number
    );
    if (prevGross !== null) {
      recordUndo({
        kind: 'player',
        target: rp,
        holeIdx,
        prevGross,
        summary: `Cleared ${shortPlayerName(rp.name)} #${hole.number} (was ${prevGross})`
      });
    }
    handleClearHoleScore(rp, holeIdx);
  };

  const onWrappedPairScoreChange = (pair, holeIdx, delta) => {
    triggerTapHaptic();
    const hole = holesList[holeIdx] || currentHole;
    const prevGross = getPairHoleGross(pair.playerIds, hole.number);
    const nextVal =
      prevGross === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, prevGross + delta));
    if (nextVal !== prevGross) {
      recordUndo({
        kind: 'pair',
        target: pair,
        holeIdx,
        prevGross,
        summary:
          prevGross === null
            ? `${pair.label} #${hole.number}: set to ${nextVal}`
            : `${pair.label} #${hole.number}: ${prevGross} → ${nextVal}`
      });
    }
    handlePairScoreChange(pair, holeIdx, delta);
  };

  const onWrappedClearPairHoleScore = (pair, holeIdx) => {
    const hole = holesList[holeIdx] || currentHole;
    const prevGross = getPairHoleGross(pair.playerIds, hole.number);
    if (prevGross !== null) {
      recordUndo({
        kind: 'pair',
        target: pair,
        holeIdx,
        prevGross,
        summary: `Cleared ${pair.label} #${hole.number} (was ${prevGross})`
      });
    }
    handleClearPairHoleScore(pair, holeIdx);
  };

  // #4 Missing scores across played holes (respecting Starting Hole play order)
  const gridSkippedScores = useMemo(() => {
    const entries = isCaptainsChoiceRound
      ? filteredPairCards.map((pair) => ({
          id: pair.key,
          name: pair.label,
          scores: holesList.map((h) => getPairHoleGross(pair.playerIds, h.number))
        }))
      : filteredScorecardPlayers.map((rp) => ({
          id: rp.playerId,
          name: shortPlayerName(rp.name),
          scores: holesList.map((h) =>
            getHoleScoreFromMap(
              effectiveScoresMap,
              activeEvent.id,
              activeRound.id,
              rp.playerId,
              h.number
            )
          )
        }));

    let farthestPlayedStep = -1;
    entries.forEach((entry) => {
      orderedHoleIndices.forEach((holeIdx, step) => {
        if (entry.scores[holeIdx] !== null && step > farthestPlayedStep) {
          farthestPlayedStep = step;
        }
      });
    });
    if (farthestPlayedStep < 0) return [];

    const missing = [];
    for (let step = 0; step <= farthestPlayedStep; step++) {
      const holeIdx = orderedHoleIndices[step];
      const holeNum = holesList[holeIdx]?.number ?? holeIdx + 1;
      const names = entries.filter((e) => e.scores[holeIdx] === null).map((e) => e.name);
      if (names.length > 0) {
        missing.push({ holeIdx, holeNumber: holeNum, names });
      }
    }
    return missing;
  }, [
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    holesList,
    orderedHoleIndices,
    effectiveScoresMap,
    activeEvent.id,
    activeRound.id,
    getPairHoleGross,
    getHoleScoreFromMap
  ]);

  const isRoundLive = activeRound?.status === 'live';
  const requiresPlayerProfile = !commissionerUnlocked && !playingAsPlayer;

  const isPlayerAttested = (playerId) => {
    if (!playerId) return false;
    const atts = activeRound?.groupAttestations;
    if (!atts || typeof atts !== 'object') return false;
    if (atts.all || atts[`player_${playerId}`]) return true;
    for (const rec of Object.values(atts)) {
      if (rec && Array.isArray(rec.playerIds) && rec.playerIds.includes(playerId)) {
        return true;
      }
    }
    const groups = Array.isArray(activeRound?.groups) ? activeRound.groups : [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const gId = g.id || `group-${i + 1}`;
      if (!atts[gId]) continue;
      if ((g.matches || []).some((m) => (m.sideA || []).includes(playerId) || (m.sideB || []).includes(playerId))) {
        return true;
      }
    }
    return false;
  };

  const isPairAttested = (pair) => {
    if (pair?.groupId && activeRound?.groupAttestations?.[pair.groupId]) return true;
    return (pair?.playerIds || []).some((pid) => isPlayerAttested(pid));
  };

  const isPlayerEditable = (rp) => {
    if (!canEditScores) return false;
    if (commissionerUnlocked) return true;
    if (!playingAsPlayer || !rp?.playerId) return false;
    if (isPlayerAttested(rp.playerId)) return false;
    if (rp.playerId === playingAsPlayer.playerId) return true;
    return Boolean(playingAsGroupPlayerIds && playingAsGroupPlayerIds.has(rp.playerId));
  };

  const isPairEditable = (pair) => {
    if (!canEditScores) return false;
    if (commissionerUnlocked) return true;
    if (!playingAsPlayer) return false;
    if (isPairAttested(pair)) return false;
    const pIds = pair?.playerIds || [];
    if (pIds.includes(playingAsPlayer.playerId)) return true;
    return Boolean(playingAsGroupPlayerIds && pIds.some((id) => playingAsGroupPlayerIds.has(id)));
  };

  const isVisibleCardLockedByAttestation = useMemo(() => {
    if (commissionerUnlocked) return false;
    if (existingAttestation) return true;
    if (isCaptainsChoiceRound) {
      return filteredPairCards.length > 0 && filteredPairCards.every((pair) => isPairAttested(pair));
    }
    return (
      filteredScorecardPlayers.length > 0 &&
      filteredScorecardPlayers.every((rp) => isPlayerAttested(rp.playerId))
    );
  }, [
    commissionerUnlocked,
    existingAttestation,
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    activeRound?.groupAttestations,
    activeRound?.groups
  ]);
  const hasRatingSlope = Number(activeCourse?.slope) > 0;
  const activeRoundFormat = getFormatById(activeRound?.format);
  const isHeadToHeadRound =
    !activeRoundFormat.isGroupScramble && !activeRoundFormat.isFieldIndividual;

  const myRoundGroup = playingAsPlayer
    ? availableGroups.find((g) => g.ids?.includes(playingAsPlayer.playerId))
    : null;

  // Live Head-to-Head Match / Stroke / High-Low / 6-6-6 Status cards for the currently visible group / players
  const visibleMatchStatuses = useMemo(() => {
    if (!isHeadToHeadRound || !activeEvent || !activeRound) return [];
    const groups = Array.isArray(activeRound.groups) ? activeRound.groups : [];
    if (groups.length === 0) return [];

    const visibleIds = new Set(
      isCaptainsChoiceRound
        ? filteredPairCards.flatMap((p) => p.playerIds || [])
        : filteredScorecardPlayers.map((p) => p.playerId)
    );
    if (visibleIds.size === 0) return [];

    const rosterById = {};
    (activeEvent.roster || []).forEach((rp) => {
      rosterById[rp.playerId] = rp;
    });
    const teamsById = {};
    (activeEvent.teams || []).forEach((t) => {
      teamsById[t.id] = t;
    });
    const fallbackTeamA = activeEvent.teams?.[0] || { id: 't_1', name: 'Side A', color: '#0B3D2E' };
    const fallbackTeamB = activeEvent.teams?.[1] || { id: 't_2', name: 'Side B', color: '#991B1B' };

    const format = getFormatById(activeRound.format);
    const holes = activeCourse?.holes || DEFAULT_PAR72_HOLES;
    const useNet = activeRound.useNet !== false;
    const strokesOffLowMan = Boolean(activeRound.strokesOffLowMan);
    const isScramble = format.isScramble;
    const isStrokeMatch = format.scoring === 'stroke';
    const isHighLow = format.scoring === 'high_low';
    const isSixes = Boolean(format.isSixes);

    const getCourseHcp = (pid) => {
      const rp = rosterById[pid];
      return calculateCourseHandicap(
        rp?.handicap ?? 0,
        activeCourse,
        activeCourse?.parTotal,
        useCourseHandicap
      );
    };

    const getAdjustedHcp = (pid) => getEffectiveIndividualHandicap(getCourseHcp(pid), format.id);

    const results = [];

    groups.forEach((group, gIdx) => {
      const groupName = group.name || `Group ${gIdx + 1}`;
      let matchSpecs = [];

      if (isSixes) {
        const allIds = [];
        (group.matches || []).forEach((m) => {
          [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
            if (pid && !allIds.includes(pid)) allIds.push(pid);
          });
        });
        const holeNum = currentHole?.number || 1;
        const segIdx = holeNum <= 6 ? 0 : holeNum <= 12 ? 1 : 2;
        const startIdx = segIdx * 6;
        const endIdx = startIdx + 5;
        const segmentLabel =
          segIdx === 0 ? '6-6-6 · Holes 1–6' : segIdx === 1 ? '6-6-6 · Holes 7–12' : '6-6-6 · Holes 13–18';

        let sideA = [];
        let sideB = [];
        if (allIds.length >= 4) {
          const [p0, p1, p2, p3] = allIds;
          if (segIdx === 0) {
            sideA = [p0, p1];
            sideB = [p2, p3];
          } else if (segIdx === 1) {
            sideA = [p0, p2];
            sideB = [p1, p3];
          } else {
            sideA = [p0, p3];
            sideB = [p1, p2];
          }
        } else if (allIds.length === 3) {
          const [p0, p1, p2] = allIds;
          if (segIdx === 0) {
            sideA = [p0, p1];
            sideB = [p2];
          } else if (segIdx === 1) {
            sideA = [p0, p2];
            sideB = [p1];
          } else {
            sideA = [p1, p2];
            sideB = [p0];
          }
        } else if (allIds.length === 2) {
          sideA = [allIds[0]];
          sideB = [allIds[1]];
        }
        if (sideA.length > 0 && sideB.length > 0) {
          matchSpecs.push({
            id: `seg${segIdx + 1}`,
            sideA,
            sideB,
            startIdx,
            endIdx,
            segmentLabel
          });
        }
      } else {
        matchSpecs = (group.matches || []).map((match, mIdx) => ({
          ...match,
          id: match.id || mIdx,
          startIdx: 0,
          endIdx: 17,
          segmentLabel: null
        }));
      }

      matchSpecs.forEach((match, mIdx) => {
        const sideAIds = (match.sideA || []).filter(Boolean);
        const sideBIds = (match.sideB || []).filter(Boolean);
        if (sideAIds.length === 0 || sideBIds.length === 0) return;

        // Only include matches relevant to the currently filtered scorecard view
        const touchesVisible = [...sideAIds, ...sideBIds].some((pid) => visibleIds.has(pid));
        if (!touchesVisible) return;

        const sideAMembers = sideAIds.map((id) => rosterById[id]).filter(Boolean);
        const sideBMembers = sideBIds.map((id) => rosterById[id]).filter(Boolean);

        const teamAId = sideAMembers.find((m) => m.teamId)?.teamId || match.sideATeamId;
        const teamBId = sideBMembers.find((m) => m.teamId)?.teamId || match.sideBTeamId;
        const teamA = (teamAId && teamsById[teamAId]) || fallbackTeamA;
        const teamB = (teamBId && teamsById[teamBId]) || fallbackTeamB;

        const sideALabel =
          sideAMembers.length > 0
            ? sideAMembers.map((m) => shortPlayerName(m.name)).join(' & ')
            : teamA.name;
        const sideBLabel =
          sideBMembers.length > 0
            ? sideBMembers.map((m) => shortPlayerName(m.name)).join(' & ')
            : teamB.name;

        const allMatchPids = [...sideAIds, ...sideBIds];
        const lowManHcp =
          strokesOffLowMan && !isScramble && allMatchPids.length > 0
            ? Math.min(...allMatchPids.map(getAdjustedHcp))
            : 0;
        const getPlayingHcp = (pid) => {
          if (!useNet) return 0;
          const adj = getAdjustedHcp(pid);
          return strokesOffLowMan ? Math.max(0, adj - lowManHcp) : adj;
        };

        const sideATeamHcp = isScramble
          ? getTeamFormatHandicap(sideAIds.map(getCourseHcp), format.id)
          : 0;
        const sideBTeamHcp = isScramble
          ? getTeamFormatHandicap(sideBIds.map(getCourseHcp), format.id)
          : 0;

        const startIdx = match.startIdx ?? 0;
        const endIdx = match.endIdx ?? 17;
        const totalMatchHoles = endIdx - startIdx + 1;

        let netUp = 0; // positive = Side A leads, negative = Side B leads
        let totalA = 0;
        let totalB = 0;
        let ptsA = 0;
        let ptsB = 0;
        let holesPlayed = 0;
        let currentHoleResult = null;

        for (let i = startIdx; i <= endIdx; i++) {
          const h = holes[i];
          if (!h) continue;

          if (isHighLow) {
            const aNets = sideAIds
              .map((pid) => {
                const g = getHoleScoreFromMap(
                  effectiveScoresMap,
                  activeEvent.id,
                  activeRound.id,
                  pid,
                  h.number
                );
                if (g === null) return null;
                return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
              })
              .filter((v) => v !== null)
              .sort((a, b) => a - b);
            const bNets = sideBIds
              .map((pid) => {
                const g = getHoleScoreFromMap(
                  effectiveScoresMap,
                  activeEvent.id,
                  activeRound.id,
                  pid,
                  h.number
                );
                if (g === null) return null;
                return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
              })
              .filter((v) => v !== null)
              .sort((a, b) => a - b);

            if (aNets.length > 0 && bNets.length > 0) {
              const lowA = aNets[0];
              const lowB = bNets[0];
              const highA = aNets[aNets.length - 1];
              const highB = bNets[bNets.length - 1];
              let hA = 0;
              let hB = 0;
              if (lowA < lowB) hA += 1;
              else if (lowB < lowA) hB += 1;
              else {
                hA += 0.5;
                hB += 0.5;
              }
              if (highA < highB) hA += 1;
              else if (highB < highA) hB += 1;
              else {
                hA += 0.5;
                hB += 0.5;
              }
              holesPlayed += 1;
              ptsA += hA;
              ptsB += hB;
              if (h.number === currentHole?.number) {
                currentHoleResult = {
                  isHighLow: true,
                  winner: hA > hB ? 'A' : hB > hA ? 'B' : 'H',
                  holeAPts: hA,
                  holeBPts: hB,
                  scoreA: lowA,
                  scoreB: lowB,
                  highA,
                  highB
                };
              }
            }
            continue;
          }

          let scoreA = null;
          let scoreB = null;

          if (isScramble) {
            const aVals = sideAIds
              .map((pid) =>
                getHoleScoreFromMap(effectiveScoresMap, activeEvent.id, activeRound.id, pid, h.number)
              )
              .filter((v) => v !== null);
            const bVals = sideBIds
              .map((pid) =>
                getHoleScoreFromMap(effectiveScoresMap, activeEvent.id, activeRound.id, pid, h.number)
              )
              .filter((v) => v !== null);
            if (aVals.length > 0) {
              scoreA = Math.min(...aVals) - (useNet ? getStrokesForHole(sideATeamHcp, h.si) : 0);
            }
            if (bVals.length > 0) {
              scoreB = Math.min(...bVals) - (useNet ? getStrokesForHole(sideBTeamHcp, h.si) : 0);
            }
          } else {
            const aNets = sideAIds
              .map((pid) => {
                const g = getHoleScoreFromMap(
                  effectiveScoresMap,
                  activeEvent.id,
                  activeRound.id,
                  pid,
                  h.number
                );
                if (g === null) return null;
                return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
              })
              .filter((v) => v !== null);
            const bNets = sideBIds
              .map((pid) => {
                const g = getHoleScoreFromMap(
                  effectiveScoresMap,
                  activeEvent.id,
                  activeRound.id,
                  pid,
                  h.number
                );
                if (g === null) return null;
                return g - (useNet ? getStrokesForHole(getPlayingHcp(pid), h.si) : 0);
              })
              .filter((v) => v !== null);
            if (aNets.length > 0) scoreA = Math.min(...aNets);
            if (bNets.length > 0) scoreB = Math.min(...bNets);
          }

          if (scoreA !== null && scoreB !== null) {
            holesPlayed += 1;
            totalA += scoreA;
            totalB += scoreB;
            if (scoreA < scoreB) netUp += 1;
            else if (scoreB < scoreA) netUp -= 1;

            if (h.number === currentHole?.number) {
              currentHoleResult = {
                winner: scoreA < scoreB ? 'A' : scoreB < scoreA ? 'B' : 'H',
                scoreA,
                scoreB
              };
            }
          }
        }

        const holesRemaining = totalMatchHoles - holesPlayed;
        const effectiveLeadSigned = isHighLow
          ? Number((ptsA - ptsB).toFixed(1))
          : isStrokeMatch
          ? totalB - totalA
          : netUp;
        const lead = Math.abs(effectiveLeadSigned);
        const isClinched = !isStrokeMatch && !isHighLow && holesPlayed > 0 && lead > holesRemaining;
        const isFinal =
          holesPlayed > 0 &&
          (holesPlayed === totalMatchHoles || isClinched || activeRound.status === 'completed');
        const isDormie =
          !isStrokeMatch && !isHighLow && !isFinal && holesPlayed > 0 && lead > 0 && lead === holesRemaining;

        let statusText = isHighLow ? '0 – 0' : isStrokeMatch ? 'TIED' : 'ALL SQUARE';
        let thruText =
          holesPlayed === 0
            ? 'Not started'
            : isSixes
            ? `${holesPlayed}/${totalMatchHoles} played`
            : `Thru ${holesPlayed}`;
        let sideATag = isHighLow ? '0 pts' : isStrokeMatch ? 'EVEN' : 'AS';
        let sideBTag = isHighLow ? '0 pts' : isStrokeMatch ? 'EVEN' : 'AS';

        if (holesPlayed === 0) {
          statusText = isHighLow ? '0 – 0' : isStrokeMatch ? 'TIED' : 'ALL SQUARE';
          sideATag = isHighLow ? '0 pts' : isStrokeMatch ? 'EVEN' : 'AS';
          sideBTag = isHighLow ? '0 pts' : isStrokeMatch ? 'EVEN' : 'AS';
        } else if (isHighLow) {
          if (isFinal) thruText = 'FINAL';
          statusText = `${ptsA} – ${ptsB}`;
          sideATag = `${ptsA} pts`;
          sideBTag = `${ptsB} pts`;
        } else if (isStrokeMatch) {
          if (isFinal) thruText = 'FINAL';
          if (effectiveLeadSigned === 0) {
            statusText = 'TIED';
            sideATag = `${totalA}`;
            sideBTag = `${totalB}`;
          } else {
            statusText = `BY ${lead}`;
            sideATag =
              effectiveLeadSigned > 0 ? `${totalA} (-${lead})` : `${totalA} (+${lead})`;
            sideBTag =
              effectiveLeadSigned < 0 ? `${totalB} (-${lead})` : `${totalB} (+${lead})`;
          }
        } else if (isClinched && holesRemaining > 0) {
          statusText = `${lead} & ${holesRemaining}`;
          thruText = 'FINAL';
          sideATag = effectiveLeadSigned > 0 ? `WON ${lead}&${holesRemaining}` : `LOST`;
          sideBTag = effectiveLeadSigned < 0 ? `WON ${lead}&${holesRemaining}` : `LOST`;
        } else if (isFinal) {
          if (effectiveLeadSigned === 0) {
            statusText = 'HALVED';
            thruText = 'FINAL';
            sideATag = 'AS';
            sideBTag = 'AS';
          } else {
            statusText = `${lead} UP`;
            thruText = 'FINAL';
            sideATag = effectiveLeadSigned > 0 ? `WON ${lead} UP` : `${lead} DN`;
            sideBTag = effectiveLeadSigned < 0 ? `WON ${lead} UP` : `${lead} DN`;
          }
        } else if (effectiveLeadSigned === 0) {
          statusText = 'ALL SQUARE';
          sideATag = 'AS';
          sideBTag = 'AS';
        } else {
          statusText = `${lead} UP`;
          sideATag = effectiveLeadSigned > 0 ? `${lead} UP` : `${lead} DN`;
          sideBTag = effectiveLeadSigned < 0 ? `${lead} UP` : `${lead} DN`;
        }

        const leaderSide = effectiveLeadSigned > 0 ? 'A' : effectiveLeadSigned < 0 ? 'B' : null;
        const leaderName = leaderSide === 'A' ? sideALabel : leaderSide === 'B' ? sideBLabel : null;
        const leaderColor = leaderSide === 'A' ? teamA.color : leaderSide === 'B' ? teamB.color : null;

        results.push({
          key: `${group.id || gIdx}-${match.id || mIdx}`,
          groupName,
          segmentLabel: match.segmentLabel || null,
          sideALabel,
          sideBLabel,
          teamA,
          teamB,
          sideAHasMe: playingAsPlayer ? sideAIds.includes(playingAsPlayer.playerId) : false,
          sideBHasMe: playingAsPlayer ? sideBIds.includes(playingAsPlayer.playerId) : false,
          netUp: effectiveLeadSigned,
          holesPlayed,
          isFinal,
          isDormie,
          statusText,
          thruText,
          sideATag,
          sideBTag,
          leaderSide,
          leaderName,
          leaderColor,
          currentHoleResult
        });
      });
    });

    return results;
  }, [
    isHeadToHeadRound,
    activeEvent,
    activeRound,
    activeCourse,
    activeHole,
    currentHole,
    isCaptainsChoiceRound,
    filteredPairCards,
    filteredScorecardPlayers,
    effectiveScoresMap,
    useCourseHandicap,
    playingAsPlayer,
    getHoleScoreFromMap
  ]);

  return (
    <div className="space-y-4">
      {/* #5 Offline & Sync Peace-of-Mind Banner */}
      {!isOnline ? (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <CloudOff className="w-4 h-4 text-amber-700 shrink-0" />
            <div className="text-xs text-amber-950 leading-snug">
              <span className="font-bold">Offline — scores saved on phone</span>
              {offlineSavedCount > 0 && (
                <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 font-extrabold text-[10px]">
                  {offlineSavedCount} queued
                </span>
              )}
              <div className="text-[11px] text-amber-800">
                Keep scoring normally — everything syncs automatically once signal returns.
              </div>
            </div>
          </div>
        </div>
      ) : hasPendingWrites ? (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl px-3.5 py-2 text-xs font-semibold text-sky-900 flex items-center gap-2">
          <Wifi className="w-3.5 h-3.5 text-sky-600 animate-pulse shrink-0" />
          <span>Syncing saved scores to the clubhouse leaderboard...</span>
        </div>
      ) : justSyncedOnline ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Back online — all scores synced!</span>
        </div>
      ) : null}

      {/* Profile Required Banner when not logged in as commissioner */}
      {requiresPlayerProfile && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950">
              <div className="font-bold">Player profile required to edit scores</div>
              <div className="text-amber-800 mt-0.5">
                Pick who you&apos;re playing as to unlock score entry for golfers in your group.
              </div>
            </div>
          </div>
          {typeof onRequestPickPlayer === 'function' && (
            <button
              type="button"
              onClick={onRequestPickPlayer}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white shrink-0`}
            >
              Choose Profile
            </button>
          )}
        </div>
      )}

      {/* Locked Round Banner (for players viewing Upcoming or Completed rounds) */}
      {!canEditScores && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950">
              <div className="font-bold">
                {activeRound.name} is {activeRound.status === 'completed' ? 'Completed' : 'Upcoming'} (View Only)
              </div>
              <div className="text-amber-800 mt-0.5">
                Score entry is only open on the Active (LIVE) round to prevent accidental edits on the wrong day.
              </div>
            </div>
          </div>
          {liveRound && liveRound.id !== activeRound.id && typeof onJumpToLiveRound === 'function' && (
            <button
              type="button"
              onClick={onJumpToLiveRound}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white shrink-0`}
            >
              <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              Switch to {liveRound.name} (LIVE)
            </button>
          )}
        </div>
      )}

      {/* Group / Player Filter Chips */}
      {isCaptainsChoiceRound ? (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {selectedMatchGroup && (
            <button
              onClick={() => setScorecardFilter('matchGroup')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                effectiveScorecardFilter === 'matchGroup'
                  ? `${theme.pillActive} border-transparent`
                  : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              {selectedMatchGroup.name} (2 Pairs)
            </button>
          )}
          {playingAsPlayer && (
            <>
              <button
                onClick={() => setScorecardFilter('myGroup')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  effectiveScorecardFilter === 'myGroup'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Match (2 Pairs)
              </button>
              <button
                onClick={() => setScorecardFilter('mine')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  effectiveScorecardFilter === 'mine'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Pair Only
              </button>
            </>
          )}
          <button
            onClick={() => setScorecardFilter('all')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
              effectiveScorecardFilter === 'all'
                ? `${theme.pillActive} border-transparent`
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            All Pairs ({roundPairCards.length})
          </button>
          {(activeRound.groups || []).map((g, idx) => {
            const gId = g.id || `group-${idx + 1}`;
            return (
              <button
                key={gId}
                onClick={() => setScorecardFilter(`cc-group-${gId}`)}
                className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                  effectiveScorecardFilter === `cc-group-${gId}`
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-600 border-stone-200'
                }`}
              >
                {g.name || `Group ${idx + 1}`}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {selectedMatchGroup && (
            <button
              onClick={() => setScorecardFilter('matchGroup')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                effectiveScorecardFilter === 'matchGroup'
                  ? `${theme.pillActive} border-transparent`
                  : 'bg-white text-stone-700 border-stone-200'
              }`}
            >
              {selectedMatchGroup.name} ({selectedMatchGroup.ids.length})
            </button>
          )}
          {playingAsPlayer && (
            <>
              <button
                onClick={() => setScorecardFilter('myGroup')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  effectiveScorecardFilter === 'myGroup'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Group{myRoundGroup ? ` (${myRoundGroup.name})` : ''}
              </button>
              <button
                onClick={() => setScorecardFilter('mine')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  effectiveScorecardFilter === 'mine'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Score Only
              </button>
            </>
          )}
          <button
            onClick={() => setScorecardFilter('all')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
              effectiveScorecardFilter === 'all'
                ? `${theme.pillActive} border-transparent`
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            All ({activeEvent.roster.length})
          </button>
          {availableGroups.map((g) => (
            <button
              key={g.id}
              onClick={() => setScorecardFilter(`group-${g.id}`)}
              className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                effectiveScorecardFilter === `group-${g.id}`
                  ? `${theme.pillActive} border-transparent`
                  : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      {/* View Mode Toggle + On-Course Quick Utilities (Keep Awake & Quick Photo/Chirp) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl p-1.5 border border-stone-200 shadow-xs">
        <div className="grid grid-cols-2 gap-1 flex-1 min-w-[200px]">
          <button
            type="button"
            onClick={() => setViewMode('hole')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === 'hole'
                ? `${theme.headerBg} text-white shadow-xs`
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Hole View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('fullCard')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === 'fullCard'
                ? `${theme.headerBg} text-white shadow-xs`
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            18-Hole Grid
            {gridSkippedScores.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-950 text-[10px] font-extrabold">
                {gridSkippedScores.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {typeof onToggleKeepAwake === 'function' && (
            <button
              type="button"
              onClick={onToggleKeepAwake}
              aria-pressed={keepAwake}
              title="Keep your phone screen awake while scoring in the cart"
              className={`inline-flex items-center gap-1 py-2 px-2.5 rounded-lg text-[11px] font-bold border transition-all active:scale-95 ${
                keepAwake
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs'
                  : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Eye className={`w-3.5 h-3.5 ${keepAwake ? 'text-emerald-600' : 'text-stone-400'}`} />
              <span>{keepAwake ? 'Awake On' : 'Keep Awake'}</span>
            </button>
          )}

          {typeof onPostTrashTalk === 'function' && (
            <button
              type="button"
              onClick={() => setShowQuickChirp(true)}
              className={`inline-flex items-center gap-1 py-2 px-2.5 rounded-lg text-[11px] font-bold border transition-all ${theme.softBg} ${theme.softText} ${theme.softBorder} hover:opacity-90`}
              title="Drop a photo or chirp to Trash Talk without leaving this hole"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Photo / Chirp</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'fullCard' ? (
        <div className="space-y-4">
          {/* #4 Skipped / Missing Holes Quick-Fix Strip */}
          {gridSkippedScores.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 space-y-2 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {gridSkippedScores.length} skipped hole{gridSkippedScores.length > 1 ? 's' : ''} detected — tap to jump &amp; fill:
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {gridSkippedScores.map((item) => (
                  <button
                    key={item.holeNumber}
                    type="button"
                    onClick={() => {
                      setActiveHoleIdx(item.holeIdx);
                      setViewMode('hole');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-bold text-amber-950 hover:bg-amber-100 transition-colors"
                  >
                    <span>Hole {item.holeNumber}</span>
                    <span className="text-amber-700 font-semibold">
                      ({item.names.length <= 2 ? item.names.join(', ') : `${item.names.length} blank`})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="text-[11px] text-stone-500 px-1 flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                Tap any hole to edit · <span className="sm:hidden">Swipe → for more holes</span>
                <span className="hidden sm:inline">Full 18-hole overview</span>
              </span>
              {activeRound?.useNet !== false && (
                <span className="inline-flex items-center gap-1 text-stone-600 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
                  Stroke hole
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setShowRoundReview(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                existingAttestation
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : isAll18Complete
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs'
                  : 'bg-stone-100 text-stone-700 border border-stone-200 hover:bg-stone-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {existingAttestation ? 'Attested · View Summary' : 'Review & Attest'}
            </button>
          </div>
          {[0, 9].map((startIdx) => {
            const nineHoles = holesList.slice(startIdx, startIdx + 9);
            const ninePar = nineHoles.reduce((s, h) => s + (Number(h.par) || 4), 0);
            const isFront = startIdx === 0;
            const showNetCol = activeRound?.useNet !== false;
            const rows = isCaptainsChoiceRound
              ? filteredPairCards.map((pair) => ({
                  id: pair.key,
                  name: pair.label,
                  color: pair.team?.color || '#0B3D2E',
                  scores: nineHoles.map((h) => getPairHoleGross(pair.playerIds, h.number)),
                  strokesByHole: nineHoles.map((h, i) =>
                    showNetCol
                      ? getStrokesForHole(pair.teamHcp, h.si ?? h.handicap ?? i + startIdx + 1)
                      : 0
                  ),
                  stats: getPairRoundStats(pair)
                }))
              : filteredScorecardPlayers.map((rp) => {
                  const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
                  const courseHcp = calculateCourseHandicap(
                    rp.handicap,
                    activeCourse,
                    activeCourse?.parTotal,
                    useCourseHandicap
                  );
                  const effHcp = getEffectiveIndividualHandicap(courseHcp, activeRoundFormat.id);
                  return {
                    id: rp.playerId,
                    name: rp.name,
                    color: team?.color || '#0B3D2E',
                    scores: nineHoles.map((h) =>
                      getHoleScoreFromMap(
                        effectiveScoresMap,
                        activeEvent.id,
                        activeRound.id,
                        rp.playerId,
                        h.number
                      )
                    ),
                    strokesByHole: nineHoles.map((h, i) =>
                      showNetCol
                        ? getStrokesOnHole(effHcp, h.si ?? h.handicap ?? i + startIdx + 1)
                        : 0
                    ),
                    stats: calculatePlayerRoundStats(
                      rp,
                      activeEvent.id,
                      activeRound,
                      activeCourse,
                      effectiveScoresMap,
                      useCourseHandicap
                    )
                  };
                });

            return (
              <div
                key={startIdx}
                className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden"
              >
                <div className="px-3.5 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>{isFront ? 'Front 9 (Holes 1–9)' : 'Back 9 (Holes 10–18)'}</span>
                  <span className="text-stone-500">Par {ninePar}</span>
                </div>
                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-center text-xs border-collapse">
                    <thead>
                      <tr className={`${theme.headerBg} text-white`}>
                        <th className="py-2.5 px-2.5 text-left min-w-[108px] sticky left-0 z-20 bg-inherit shadow-[2px_0_6px_-2px_rgba(0,0,0,0.2)]">
                          {isGroupScrambleRound ? 'Group' : isCaptainsChoiceRound ? 'Pair' : 'Golfer'}
                        </th>
                        {nineHoles.map((h, i) => {
                          const isActiveCol = startIdx + i === safeHoleIdx;
                          return (
                            <th
                              key={h.number}
                              className={`py-2 px-1 min-w-[46px] ${
                                isActiveCol ? 'bg-amber-400/30 ring-1 ring-inset ring-amber-300/60' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveHoleIdx(startIdx + i);
                                  setViewMode('hole');
                                }}
                                className="w-full min-h-[28px] hover:underline"
                              >
                                {h.number}
                              </button>
                            </th>
                          );
                        })}
                        <th className="py-2 px-2 bg-black/20 min-w-[42px]">
                          {isFront ? 'OUT' : 'IN'}
                        </th>
                        {!isFront && (
                          <th className="py-2 px-2 bg-black/30 min-w-[44px]">TOT</th>
                        )}
                        {!isFront && showNetCol && (
                          <th className="py-2 px-2 bg-black/40 min-w-[48px]">NET</th>
                        )}
                      </tr>
                      <tr className="bg-stone-100 text-stone-600 text-[10px] border-b border-stone-200">
                        <td className="py-1.5 px-2.5 text-left font-bold sticky left-0 z-10 bg-stone-100 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]">
                          Par
                        </td>
                        {nineHoles.map((h, i) => (
                          <td
                            key={h.number}
                            className={`py-1.5 px-1 font-semibold ${
                              startIdx + i === safeHoleIdx ? 'bg-amber-100/60 text-stone-900' : ''
                            }`}
                          >
                            {h.par}
                          </td>
                        ))}
                        <td className="py-1.5 px-2 font-bold text-stone-800">{ninePar}</td>
                        {!isFront && (
                          <td className="py-1.5 px-2 font-bold text-stone-800">
                            {activeCourse?.parTotal || 72}
                          </td>
                        )}
                        {!isFront && showNetCol && (
                          <td className="py-1.5 px-2 font-bold text-stone-500">+/-</td>
                        )}
                      </tr>
                      <tr className="bg-stone-50 text-stone-400 text-[9px] border-b border-stone-200">
                        <td className="py-1 px-2.5 text-left font-semibold sticky left-0 z-10 bg-stone-50 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]">
                          HCP
                        </td>
                        {nineHoles.map((h, i) => (
                          <td
                            key={h.number}
                            className={`py-1 px-1 ${
                              startIdx + i === safeHoleIdx ? 'bg-amber-50/70 text-stone-600 font-bold' : ''
                            }`}
                          >
                            {h.si ?? h.handicap ?? i + startIdx + 1}
                          </td>
                        ))}
                        <td className="py-1 px-2">–</td>
                        {!isFront && <td className="py-1 px-2">–</td>}
                        {!isFront && showNetCol && <td className="py-1 px-2">–</td>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {rows.map((row) => {
                        const nineSum = row.scores.reduce((s, v) => s + (v || 0), 0);
                        const hasAny = row.scores.some((v) => v !== null);
                        return (
                          <tr key={row.id} className="hover:bg-stone-50/70">
                            <td className="py-2 px-2.5 text-left font-bold text-stone-900 sticky left-0 z-10 bg-white border-r border-stone-100 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]">
                              <div className="flex items-center gap-1.5 max-w-[115px]">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: row.color }}
                                />
                                <span className="truncate">{row.name}</span>
                              </div>
                            </td>
                            {nineHoles.map((h, i) => {
                              const g = row.scores[i];
                              const holeStrokes = row.strokesByHole[i] || 0;
                              const isActiveCol = startIdx + i === safeHoleIdx;
                              return (
                                <td
                                  key={h.number}
                                  className={`relative py-1 px-0.5 border-l border-stone-100/80 ${
                                    isActiveCol
                                      ? 'bg-amber-50/80'
                                      : g === null
                                      ? 'bg-stone-50/60'
                                      : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveHoleIdx(startIdx + i);
                                      setViewMode('hole');
                                    }}
                                    className="relative w-full min-h-[46px] flex items-center justify-center rounded-lg hover:bg-stone-100 active:bg-stone-200/70 pt-3 pb-1.5 px-1"
                                    title={`Edit Hole ${h.number}${
                                      holeStrokes > 0
                                        ? ` · Gets ${holeStrokes} stroke${holeStrokes > 1 ? 's' : ''}`
                                        : holeStrokes < 0
                                        ? ` · Gives ${Math.abs(holeStrokes)} stroke${Math.abs(holeStrokes) > 1 ? 's' : ''}`
                                        : ''
                                    }`}
                                  >
                                    {holeStrokes > 0 && (
                                      <span
                                        className="absolute top-[3px] right-1 flex items-center gap-[2px] pointer-events-none"
                                        aria-label={`Receives ${holeStrokes} stroke${holeStrokes > 1 ? 's' : ''}`}
                                      >
                                        {Array.from({ length: Math.min(holeStrokes, 3) }).map((_, dotIdx) => (
                                          <span
                                            key={dotIdx}
                                            className="w-[5px] h-[5px] rounded-full bg-amber-600 inline-block"
                                          />
                                        ))}
                                      </span>
                                    )}
                                    {holeStrokes < 0 && (
                                      <span
                                        className="absolute top-[2px] right-1 text-[8px] font-extrabold leading-none text-red-700 pointer-events-none"
                                        aria-label={`Gives ${Math.abs(holeStrokes)} stroke${Math.abs(holeStrokes) > 1 ? 's' : ''}`}
                                      >
                                        +{Math.abs(holeStrokes)}
                                      </span>
                                    )}
                                    <ScoreBadge score={g} par={h.par} size="sm" />
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 font-extrabold text-stone-800 bg-stone-50 tabular-nums">
                              {hasAny ? nineSum : '–'}
                            </td>
                            {!isFront && (
                              <td className="py-2 px-2 font-extrabold text-stone-900 bg-stone-100/70 tabular-nums">
                                {row.stats.grossTotal || '–'}
                              </td>
                            )}
                            {!isFront && showNetCol && (
                              <td className={`py-2 px-2 font-extrabold ${theme.primaryText} ${theme.softBg50} tabular-nums`}>
                                {row.stats.thru > 0 ? (
                                  <div className="leading-tight">
                                    <div>{row.stats.netTotal}</div>
                                    <div className="text-[9px] font-bold opacity-80">
                                      {formatToPar(row.stats.netToPar)}
                                    </div>
                                  </div>
                                ) : (
                                  '–'
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
      {/* Tee Time & Starting Hole Strip (shown when group has a tee time or shotgun/split-tee start) */}
      {(activeGroupMeta?.teeTime || startingHole > 1 || existingAttestation) && (
        <div className="bg-white rounded-2xl px-3.5 py-2 border border-stone-200 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {activeGroupMeta?.name && (
              <span className="font-extrabold text-stone-900">{activeGroupMeta.name}</span>
            )}
            {activeGroupMeta?.teeTime && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[11px] font-semibold">
                <Clock className="w-3 h-3 text-stone-500" /> {activeGroupMeta.teeTime}
              </span>
            )}
            {startingHole > 1 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                <Flag className="w-3 h-3 text-amber-700" /> Hole {startingHole} Start (wraps 18 → 1)
              </span>
            )}
          </div>
          {existingAttestation && (
            <button
              type="button"
              onClick={() => setShowRoundReview(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 transition-colors shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Attested
            </button>
          )}
        </div>
      )}

      {/* 18-Hole Quick-Jump Strip (Ordered in actual play sequence from Starting Hole) */}
      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {orderedHoleIndices.map((idx, step) => {
            const h = holesList[idx];
            if (!h) return null;
            const isCurrent = idx === safeHoleIdx;
            const isStartHole = startingHole > 1 && step === 0;
            const complete = isCaptainsChoiceRound
              ? filteredPairCards.length > 0 &&
                filteredPairCards.every((pair) => getPairHoleGross(pair.playerIds, h.number) !== null)
              : filteredScorecardPlayers.length > 0 &&
                filteredScorecardPlayers.every(
                  (p) =>
                    getHoleScoreFromMap(
                      effectiveScoresMap,
                      activeEvent.id,
                      activeRound.id,
                      p.playerId,
                      h.number
                    ) !== null
                );

            return (
              <button
                key={h.number}
                ref={(el) => {
                  holeButtonRefs.current[idx] = el;
                }}
                onClick={() => {
                  setMissedHoleAlert(null);
                  setActiveHoleIdx(idx);
                }}
                className={`relative flex flex-col items-center justify-center min-w-[44px] h-12 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  isCurrent
                    ? `${theme.headerBg} text-white shadow-md scale-105 ring-2 ${theme.accentRing}`
                    : complete
                    ? `${theme.softBg} ${theme.softText} border ${theme.softBorder}`
                    : 'bg-stone-50 text-stone-600 hover:bg-stone-100'
                }`}
              >
                <span>{h.number}</span>
                <span className={`text-[9px] ${isCurrent ? theme.accentText : 'text-stone-400'}`}>
                  {isStartHole ? 'START' : `P${h.par}`}
                </span>
                {complete && !isCurrent && (
                  <Check className={`w-2.5 h-2.5 ${theme.primaryIconText} absolute top-1 right-1`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Hole Hero Banner (Swipe Left/Right to change holes in play order) */}
      <div
        onTouchStart={handleBannerTouchStart}
        onTouchEnd={handleBannerTouchEnd}
        className={`${theme.headerBg} text-white rounded-2xl p-4 shadow-md border ${theme.headerBorder} flex items-center justify-between select-none touch-pan-y`}
      >
        <button
          onClick={() => goToPrevHole(false)}
          disabled={isFirstPlayHole}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Previous Hole"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="text-center">
          <div className={`text-[11px] uppercase tracking-widest font-bold ${theme.accentText}`}>
            {activeRound.name} • {safeHoleIdx < 9 ? 'Front 9' : 'Back 9'}
            {startingHole > 1 ? ` • #${currentPlayStep + 1} of 18` : ''}
          </div>
          <div className="text-3xl font-extrabold font-serif mt-0.5">
            Hole {currentHole.number}
          </div>
          <div className="flex items-center justify-center gap-2 mt-1 text-xs font-semibold text-white/90">
            <span className="bg-white/15 px-2.5 py-0.5 rounded-full">Par {currentHole.par}</span>
            {currentHole.yardage > 0 && (
              <span className="bg-white/15 px-2.5 py-0.5 rounded-full">{currentHole.yardage} yds</span>
            )}
            <span className="bg-white/15 px-2.5 py-0.5 rounded-full">HCP {currentHole.si}</span>
          </div>
        </div>

        <button
          onClick={() => advanceToNextHole(false)}
          disabled={isFinalPlayHole}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Next Hole"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      {/* Attested & Locked Banner */}
      {existingAttestation && (
        <div
          className={`rounded-2xl px-3.5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2.5 border ${
            commissionerUnlocked
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-stone-100 border-stone-300 text-stone-900'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {commissionerUnlocked ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <Lock className="w-4 h-4 text-stone-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs leading-snug">
              <div className="font-extrabold">
                {commissionerUnlocked
                  ? 'Scorecard Attested (Commissioner Can Edit or Unlock)'
                  : 'Scorecard Attested & Locked'}
              </div>
              <div className={`text-[11px] mt-0.5 ${commissionerUnlocked ? 'text-emerald-800' : 'text-stone-600'}`}>
                {commissionerUnlocked
                  ? `Confirmed by ${existingAttestation.attestedBy}. Edit any hole directly, or unlock so players can edit and re-attest.`
                  : `Confirmed by ${existingAttestation.attestedBy}. Ask the Commissioner to unlock if a correction is needed.`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {commissionerUnlocked && typeof onClearGroupAttestation === 'function' && (
              <button
                type="button"
                onClick={() => onClearGroupAttestation(attestKey)}
                className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 text-xs font-extrabold transition-colors"
              >
                Unlock Card
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRoundReview(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                commissionerUnlocked
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-stone-900 hover:bg-stone-800 text-white'
              }`}
            >
              Summary
            </button>
          </div>
        </div>
      )}

      {/* End-of-Round Ready Banner (appears once all 18 holes are entered and not yet attested) */}
      {isAll18Complete && !existingAttestation && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl px-3.5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-xs text-emerald-950">
              <div className="font-extrabold">All 18 Holes Entered!</div>
              <div className="text-[11px] text-emerald-800">
                Review Front/Back totals and attest the card to lock it in.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRoundReview(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shrink-0 shadow-xs transition-colors"
          >
            Review &amp; Attest
          </button>
        </div>
      )}

      {/* #2 Non-Blocking Missed-Score Guard Reminder */}
      {missedHoleAlert && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">
              <strong>Hole {missedHoleAlert.holeNumber}</strong> still blank for{' '}
              <strong>
                {missedHoleAlert.missingNames.length <= 2
                  ? missedHoleAlert.missingNames.join(' & ')
                  : `${missedHoleAlert.missingNames[0]} + ${missedHoleAlert.missingNames.length - 1} more`}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveHoleIdx(missedHoleAlert.holeIdx);
                setMissedHoleAlert(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold transition-colors"
            >
              Back to #{missedHoleAlert.holeNumber}
            </button>
            <button
              type="button"
              onClick={() => setMissedHoleAlert(null)}
              className="p-1 rounded-md text-amber-700 hover:bg-amber-100"
              aria-label="Dismiss reminder"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Live Group Match Status Strip */}
      {visibleMatchStatuses.length > 0 && (
        <div className="space-y-2">
          {visibleMatchStatuses.map((m) => (
            <div
              key={m.key}
              className="bg-white rounded-2xl border border-stone-200 p-3 shadow-xs space-y-2"
            >
              {/* Match Header */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-stone-500 inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-[#C8A24A]" />
                  {m.segmentLabel ? `${m.groupName} · ${m.segmentLabel}` : `${m.groupName} Match Status`}
                </span>
                <div className="flex items-center gap-1.5">
                  {m.isDormie && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold uppercase text-[10px]">
                      Dormie
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                      m.isFinal
                        ? 'bg-stone-900 text-white'
                        : m.holesPlayed > 0
                        ? `${theme.softBg} ${theme.softText} border ${theme.softBorder}`
                        : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {m.thruText}
                  </span>
                </div>
              </div>

              {/* Side A vs Center Status Pill vs Side B */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                {/* Side A */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.teamA.color }}
                    />
                    <span className="font-bold text-xs sm:text-sm text-stone-900 truncate">
                      {m.sideALabel}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className={`inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                        m.netUp > 0
                          ? 'text-white'
                          : m.netUp < 0
                          ? 'bg-red-50 text-red-700'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                      style={m.netUp > 0 ? { backgroundColor: m.teamA.color } : undefined}
                    >
                      {m.sideATag}
                    </span>
                    {m.sideAHasMe && (
                      <span className="text-[10px] font-semibold text-stone-400">You</span>
                    )}
                  </div>
                </div>

                {/* Center Status Pill */}
                <div className="text-center px-1">
                  <div
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold tracking-wide whitespace-nowrap shadow-xs ${
                      m.leaderSide ? 'text-white' : 'bg-stone-100 text-stone-800 border border-stone-200'
                    }`}
                    style={m.leaderColor ? { backgroundColor: m.leaderColor } : undefined}
                  >
                    {m.statusText}
                  </div>
                  {m.leaderName && (
                    <div className="text-[10px] font-bold text-stone-500 mt-0.5 max-w-[115px] truncate mx-auto">
                      {m.leaderName}
                    </div>
                  )}
                </div>

                {/* Side B */}
                <div className="min-w-0 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="font-bold text-xs sm:text-sm text-stone-900 truncate">
                      {m.sideBLabel}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.teamB.color }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1.5">
                    {m.sideBHasMe && (
                      <span className="text-[10px] font-semibold text-stone-400">You</span>
                    )}
                    <span
                      className={`inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                        m.netUp < 0
                          ? 'text-white'
                          : m.netUp > 0
                          ? 'bg-red-50 text-red-700'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                      style={m.netUp < 0 ? { backgroundColor: m.teamB.color } : undefined}
                    >
                      {m.sideBTag}
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Hole Outcome Note */}
              {m.currentHoleResult && (
                <div className="pt-1.5 border-t border-stone-100 text-[11px] text-center text-stone-500">
                  Hole {currentHole.number}:{' '}
                  {m.currentHoleResult.isHighLow ? (
                    <span className="font-semibold text-stone-700">
                      High-Low {m.currentHoleResult.holeAPts}–{m.currentHoleResult.holeBPts} pts (Low {m.currentHoleResult.scoreA} vs {m.currentHoleResult.scoreB} · High {m.currentHoleResult.highA} vs {m.currentHoleResult.highB})
                    </span>
                  ) : m.currentHoleResult.winner === 'H' ? (
                    <span className="font-semibold text-stone-700">
                      Halved (Net {m.currentHoleResult.scoreA})
                    </span>
                  ) : m.currentHoleResult.winner === 'A' ? (
                    <span className="font-bold" style={{ color: m.teamA.color }}>
                      {m.sideALabel} won hole ({m.currentHoleResult.scoreA} vs {m.currentHoleResult.scoreB})
                    </span>
                  ) : (
                    <span className="font-bold" style={{ color: m.teamB.color }}>
                      {m.sideBLabel} won hole ({m.currentHoleResult.scoreB} vs {m.currentHoleResult.scoreA})
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quick Convenience Bar */}
      <div className="flex items-center justify-between px-1 gap-2">
        <button
          disabled={!canEditScores || requiresPlayerProfile || isVisibleCardLockedByAttestation}
          onClick={() =>
            isCaptainsChoiceRound
              ? handleFillBlankPairPars(filteredPairCards, safeHoleIdx)
              : handleFillBlankPars(filteredScorecardPlayers, safeHoleIdx)
          }
          className={`text-xs font-bold px-3 py-1.5 rounded-lg border border-stone-300 ${theme.secondaryBg} text-stone-800 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          Fill Blanks with Par ({currentHole.par})
        </button>
        {!canEditScores ? (
          <span className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" />
            Locked (View Only)
          </span>
        ) : isVisibleCardLockedByAttestation ? (
          <span className="text-[11px] text-stone-600 font-semibold flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" />
            Attested &amp; Locked
          </span>
        ) : commissionerUnlocked && existingAttestation ? (
          <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Attested · Commish Edit
          </span>
        ) : commissionerUnlocked && !isRoundLive ? (
          <span className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Commish Override ({activeRound.status})
          </span>
        ) : (
          <span className="text-[11px] text-stone-500 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {isGroupScrambleRound
              ? Number(activeRound?.scrambleGroupSize) === 2
                ? '2-Person Scramble · 2 Cards / Group'
                : 'Group Scramble · 1 Card / Group'
              : activeRoundFormat.teamHcpRule === 'alt_shot'
              ? 'Alt Shot · 50% Team HCP'
              : activeRoundFormat.teamHcpRule === 'pinehurst'
              ? 'Pinehurst · 60/40 Team HCP'
              : isCaptainsChoiceRound
              ? `${activeRoundFormat.shortLabel} · 2 Pair Cards`
              : activeRoundFormat.isShamble
              ? 'Shamble · 80% HCP Allowance'
              : activeRoundFormat.isStableford
              ? 'Stableford · Net Points (0–5)'
              : activeRoundFormat.isSixes
              ? '6-6-6 Sixes · Partners Swap 7 & 13'
              : activeRoundFormat.scoring === 'high_low'
              ? 'High-Low · 2 Pts / Hole'
              : 'Auto-saves live'}
          </span>
        )}
      </div>

      {/* Live Remote-Edit Banner (when another device updates a score in your visible group) */}
      {(() => {
        if (!recentRemoteBanner || recentRemoteBanner.roundId !== activeRound?.id) return null;
        const visibleIds = isCaptainsChoiceRound
          ? new Set(filteredPairCards.flatMap((p) => p.playerIds || []))
          : new Set(filteredScorecardPlayers.map((p) => p.playerId));
        if (visibleIds.size > 0 && !visibleIds.has(recentRemoteBanner.playerId)) return null;
        const editorShort = shortPlayerName(recentRemoteBanner.editorName);
        const subjectLabel = isCaptainsChoiceRound
          ? filteredPairCards.find((p) => (p.playerIds || []).includes(recentRemoteBanner.playerId))?.label ||
            shortPlayerName(recentRemoteBanner.playerName)
          : shortPlayerName(recentRemoteBanner.playerName);
        const holeIdxTarget = holesList.findIndex((h) => h.number === recentRemoteBanner.holeNumber);
        return (
          <div className="bg-sky-50 border border-sky-300 text-sky-950 rounded-xl px-3 py-2 shadow-xs flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Radio className="w-3.5 h-3.5 text-sky-600 shrink-0 animate-pulse" />
              <span className="truncate">
                <strong>{editorShort}</strong>{' '}
                {recentRemoteBanner.score === null
                  ? `cleared ${subjectLabel} on Hole ${recentRemoteBanner.holeNumber}`
                  : `updated ${subjectLabel} Hole ${recentRemoteBanner.holeNumber} → ${recentRemoteBanner.score}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {holeIdxTarget >= 0 && holeIdxTarget !== safeHoleIdx && (
                <button
                  type="button"
                  onClick={() => setActiveHoleIdx(holeIdxTarget)}
                  className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold hover:bg-sky-700 transition-colors"
                >
                  Hole {recentRemoteBanner.holeNumber}
                </button>
              )}
              {typeof onDismissRemoteBanner === 'function' && (
                <button
                  type="button"
                  onClick={onDismissRemoteBanner}
                  className="p-0.5 rounded hover:bg-sky-200/70 text-sky-700"
                  aria-label="Dismiss live update notice"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Score Entry Cards */}
      {isCaptainsChoiceRound ? (
        filteredPairCards.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-6 text-center space-y-3">
            <Users className="w-8 h-8 text-stone-400 mx-auto" />
            <div>
              <div className="font-bold text-stone-900">
                {isGroupScrambleRound
                  ? 'Set up groups for Group Scramble'
                  : `Set up pairings for ${activeRoundFormat.label}`}
              </div>
              <p className="text-xs text-stone-500 mt-1">
                {isGroupScrambleRound
                  ? Number(activeRound?.scrambleGroupSize) === 2
                    ? '2-Person Scramble plays in foursomes with 2 team cards per group (Low Team Overall · Team Champion only). Build your groups on the Matches tab first.'
                    : 'Group Scramble uses 1 shared scorecard per group (Low Team Overall · Team Champion only). Build your groups on the Matches tab first.'
                  : `${activeRoundFormat.label} uses 2 combined pair scorecards per group (Team Cup only). Build your groups on the Matches tab first.`}
              </p>
            </div>
            <button
              onClick={() => setActiveTab('matches')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white`}
            >
              Go to Matches &amp; Pairings
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPairCards.map((pair) => {
              const gross = getPairHoleGross(pair.playerIds, currentHole.number);
              const useNet = activeRound?.useNet !== false;
              const strokes = useNet ? getStrokesForHole(pair.teamHcp, currentHole.si) : 0;
              const net = gross !== null ? gross - strokes : null;
              const stats = getPairRoundStats(pair);
              const term = getScoreTerm(gross, currentHole.par);
              const pairCanEdit = isPairEditable(pair);
              const pairRemoteEdit = (pair.playerIds || [])
                .map((pid) => remoteHoleEdits[`${activeRound.id}__${pid}__h${currentHole.number}`])
                .find(Boolean);

              return (
                <div
                  key={pair.key}
                  className={`bg-white rounded-2xl p-4 border shadow-xs flex items-center justify-between gap-3 transition-colors ${
                    pairRemoteEdit ? 'border-sky-300 ring-1 ring-sky-200' : 'border-stone-200'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: pair.team.color }}
                      />
                      <span className="font-bold text-base text-stone-900 truncate">
                        {pair.label}
                      </span>
                      <StrokeDots strokes={strokes} />
                      {pairRemoteEdit && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                          Updated by {shortPlayerName(pairRemoteEdit.editorName)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-stone-500">
                      <span className="font-semibold" style={{ color: pair.team.color }}>
                        {pair.team.name}
                      </span>
                      {pair.groupName && pair.groupName !== pair.team.name && (
                        <>
                          <span>•</span>
                          <span>{pair.groupName}</span>
                        </>
                      )}
                      {useNet && (
                        <>
                          <span>•</span>
                          <span>Team HCP {pair.teamHcp}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        Net: <strong className={theme.primaryText}>{net !== null ? net : '–'}</strong>
                      </span>
                      {term && (
                        <span
                          className={`font-bold px-1.5 py-0.2 rounded ${
                            gross < currentHole.par
                              ? 'bg-red-50 text-red-700'
                              : gross === currentHole.par
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'text-stone-600'
                          }`}
                        >
                          {term}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-400 mt-1">
                      Thru {stats.thru}: Gross {stats.grossTotal || '–'} ({formatToPar(stats.grossToPar)}) • Net {stats.netTotal || '–'} ({formatToPar(stats.netToPar)})
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-2">
                      <button
                        disabled={!pairCanEdit}
                        onClick={() => onWrappedPairScoreChange(pair, safeHoleIdx, -1)}
                        className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                        aria-label={`Decrease score for ${pair.label}`}
                      >
                        <Minus className="w-5 h-5 stroke-[2.5]" />
                      </button>

                      <button
                        disabled={!pairCanEdit || gross !== null}
                        onClick={() => onWrappedPairScoreChange(pair, safeHoleIdx, 0)}
                        title={!pairCanEdit ? 'Select your profile or group to edit' : gross === null ? 'Tap to set Par' : undefined}
                        className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                      >
                        <ScoreBadge score={gross} par={currentHole.par} size="lg" />
                      </button>

                      <button
                        disabled={!pairCanEdit}
                        onClick={() => onWrappedPairScoreChange(pair, safeHoleIdx, 1)}
                        className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                        aria-label={`Increase score for ${pair.label}`}
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    </div>

                    {pairCanEdit && gross !== null && (
                      <button
                        type="button"
                        onClick={() => onWrappedClearPairHoleScore(pair, safeHoleIdx)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                        aria-label={`Clear score for ${pair.label}`}
                      >
                        <X className="w-3 h-3" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {filteredScorecardPlayers.map((rp) => {
            const gross = getHoleScoreFromMap(
              effectiveScoresMap,
              activeEvent.id,
              activeRound.id,
              rp.playerId,
              currentHole.number
            );
            const playerCanEdit = isPlayerEditable(rp);
            const courseHcp = calculateCourseHandicap(
              rp.handicap,
              activeCourse,
              activeCourse?.parTotal,
              useCourseHandicap
            );
            const effHcp = getEffectiveIndividualHandicap(courseHcp, activeRoundFormat.id);
            const strokes = getStrokesOnHole(effHcp, currentHole.si);
            const net = gross !== null ? gross - strokes : null;
            const stab =
              net !== null
                ? activeRoundFormat.isStableford
                  ? getStablefordHolePoints(net, currentHole.par)
                  : getModifiedStablefordPoints(net, currentHole.par)
                : null;
            const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
            const stats = calculatePlayerRoundStats(
              rp,
              activeEvent.id,
              activeRound,
              activeCourse,
              effectiveScoresMap,
              useCourseHandicap
            );
            let roundStablefordTotal = 0;
            if (activeRoundFormat.isStableford) {
              holesList.forEach((h) => {
                const g = getHoleScoreFromMap(
                  effectiveScoresMap,
                  activeEvent.id,
                  activeRound.id,
                  rp.playerId,
                  h.number
                );
                if (g !== null) {
                  const s = activeRound?.useNet !== false ? getStrokesOnHole(effHcp, h.si) : 0;
                  roundStablefordTotal += getStablefordHolePoints(g - s, h.par);
                }
              });
            }
            const term = getScoreTerm(gross, currentHole.par);
            const playerRemoteEdit =
              remoteHoleEdits[`${activeRound.id}__${rp.playerId}__h${currentHole.number}`] || null;

            return (
              <div
                key={rp.playerId}
                className={`bg-white rounded-2xl p-4 border shadow-xs flex items-center justify-between gap-3 transition-colors ${
                  playerRemoteEdit ? 'border-sky-300 ring-1 ring-sky-200' : 'border-stone-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {team && (
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                    )}
                    <span className="font-bold text-base text-stone-900 truncate">{rp.name}</span>
                    <StrokeDots strokes={strokes} />
                    {playerRemoteEdit && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                        Updated by {shortPlayerName(playerRemoteEdit.editorName)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-stone-500">
                    <span>
                      {activeRoundFormat.isShamble
                        ? `80% HCP ${effHcp} (CH ${courseHcp})`
                        : useCourseHandicap && hasRatingSlope
                        ? `CH ${courseHcp} (HI ${rp.handicap})`
                        : `HCP ${courseHcp}`}
                    </span>
                    <span>•</span>
                    <span>
                      Net: <strong className={theme.primaryText}>{net !== null ? net : '–'}</strong>
                    </span>
                    {stab !== null && (
                      <>
                        <span>•</span>
                        <span
                          className={`font-bold ${
                            activeRoundFormat.isStableford
                              ? 'px-1.5 py-0.2 rounded bg-amber-50 text-amber-900 border border-amber-200'
                              : 'text-amber-800'
                          }`}
                        >
                          {activeRoundFormat.isStableford
                            ? `${stab} Stb pts`
                            : `${stab > 0 ? `+${stab}` : stab} pts`}
                        </span>
                      </>
                    )}
                    {term && (
                      <span
                        className={`font-bold px-1.5 py-0.2 rounded ${
                          gross < currentHole.par
                            ? 'bg-red-50 text-red-700'
                            : gross === currentHole.par
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'text-stone-600'
                        }`}
                      >
                        {term}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-400 mt-1">
                    {activeRoundFormat.isStableford
                      ? `Thru ${stats.thru}: ${roundStablefordTotal} Stableford pts • Gross ${stats.grossTotal || '–'} • Net ${stats.netTotal || '–'}`
                      : `Thru ${stats.thru}: Gross ${stats.grossTotal || '–'} (${formatToPar(stats.grossToPar)}) • Net ${stats.netTotal || '–'} (${formatToPar(stats.netToPar)})`}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      disabled={!playerCanEdit}
                      onClick={() => onWrappedScoreChange(rp, safeHoleIdx, -1)}
                      className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                      aria-label={`Decrease score for ${rp.name}`}
                    >
                      <Minus className="w-5 h-5 stroke-[2.5]" />
                    </button>

                    <button
                      disabled={!playerCanEdit || gross !== null}
                      onClick={() => onWrappedScoreChange(rp, safeHoleIdx, 0)}
                      title={!playerCanEdit ? 'Select your profile or group to edit' : gross === null ? 'Tap to set Par' : undefined}
                      className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                    >
                      <ScoreBadge score={gross} par={currentHole.par} size="lg" />
                    </button>

                    <button
                      disabled={!playerCanEdit}
                      onClick={() => onWrappedScoreChange(rp, safeHoleIdx, 1)}
                      className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                      aria-label={`Increase score for ${rp.name}`}
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  {playerCanEdit && gross !== null && (
                    <button
                      type="button"
                      onClick={() => onWrappedClearHoleScore(rp, safeHoleIdx)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-stone-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                      aria-label={`Clear score for ${rp.name}`}
                    >
                      <X className="w-3 h-3" />
                      Clear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* #2 Quick Undo Bar (Bumpy-Cart Tap Recovery) */}
      {undoAction && (
        <div className="bg-stone-900 text-white rounded-xl px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2">
          <span className="text-xs font-medium truncate">{undoAction.summary}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndoLastScore}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-extrabold transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => setUndoAction(null)}
              className="p-1 rounded-md text-stone-400 hover:text-white"
              aria-label="Dismiss undo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Sticky Thumb-Zone Hole Navigation Bar on Mobile (Wraps 18 -> 1 for shotgun/split-tee starts) */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:static z-20 flex items-center justify-between gap-2 p-2 rounded-2xl bg-white/95 backdrop-blur-md border border-stone-200/90 shadow-lg sm:bg-transparent sm:backdrop-blur-none sm:p-0 sm:pt-1 sm:border-0 sm:shadow-none">
        <button
          type="button"
          onClick={() => goToPrevHole(true)}
          disabled={isFirstPlayHole}
          className="flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl text-xs font-bold bg-white border border-stone-300 text-stone-700 hover:bg-stone-50 active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          {prevHoleObj && prevHoleObj.number === 18 && currentHole.number === 1 ? 'Prev (#18)' : 'Prev'}
        </button>

        {!isFinalPlayHole && nextHoleObj ? (
          <button
            type="button"
            onClick={() => advanceToNextHole(true)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl text-sm font-extrabold transition-all active:scale-[0.98] ${
              isCurrentHoleComplete
                ? `${theme.headerBg} text-white shadow-md ring-2 ${theme.accentRing}`
                : 'bg-white border border-stone-300 text-stone-800 hover:bg-stone-50'
            }`}
          >
            <span>
              {isCurrentHoleComplete ? 'Hole Complete · ' : ''}
              {currentHole.number === 18 && nextHoleObj.number === 1
                ? 'Turn → Hole 1'
                : `Next Hole (${nextHoleObj.number})`}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowRoundReview(true)}
            className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] rounded-xl text-sm font-extrabold transition-all active:scale-[0.98] ${
              existingAttestation
                ? 'bg-emerald-700 text-white shadow-md'
                : isCurrentHoleComplete
                ? `${theme.headerBg} text-white shadow-md ring-2 ${theme.accentRing}`
                : 'bg-white border border-stone-300 text-stone-800 hover:bg-stone-50'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            {existingAttestation ? 'View Attested Card' : 'Review & Attest 18-Hole Card'}
          </button>
        )}
      </div>
        </>
      )}

      {/* #6 Quick Photo & Trash Talk Drawer right from the Scorecard */}
      <QuickScorecardChirpModal
        isOpen={showQuickChirp}
        onClose={() => setShowQuickChirp(false)}
        theme={theme}
        playingAsPlayer={playingAsPlayer}
        onRequestPickPlayer={onRequestPickPlayer}
        onPostTrashTalk={onPostTrashTalk}
        currentHoleNumber={currentHole.number}
        activeRoundId={activeRound?.id}
        activeRoundName={activeRound?.name}
        isOnline={isOnline}
      />

      {/* End-of-Round Review & Attest Summary Modal */}
      <RoundReviewModal
        isOpen={showRoundReview}
        onClose={() => setShowRoundReview(false)}
        theme={theme}
        activeEvent={activeEvent}
        activeRound={activeRound}
        activeCourse={activeCourse}
        activeGroupMeta={activeGroupMeta}
        isCaptainsChoiceRound={isCaptainsChoiceRound}
        filteredPairCards={filteredPairCards}
        filteredScorecardPlayers={filteredScorecardPlayers}
        effectiveScoresMap={effectiveScoresMap}
        getPairHoleGross={getPairHoleGross}
        getPairRoundStats={getPairRoundStats}
        useCourseHandicap={useCourseHandicap}
        canEditScores={canEditScores}
        commissionerUnlocked={commissionerUnlocked}
        playingAsPlayer={playingAsPlayer}
        attestKey={attestKey}
        existingAttestation={existingAttestation}
        onAttestGroupCard={onAttestGroupCard}
        onClearGroupAttestation={onClearGroupAttestation}
        onJumpToHole={(holeIdx) => {
          setShowRoundReview(false);
          setActiveHoleIdx(holeIdx);
          setViewMode('hole');
          if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        helpers={helpers}
      />
    </div>
  );
}

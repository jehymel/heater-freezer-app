// src/ScorecardTab.jsx
// Mobile-first live score entry for both 4-player individual rounds and 2-pair Captain's Choice rounds.
// Uses USGA Course Handicap (from tee box Rating & Slope), locks non-active rounds for players,
// shows live Match Play status (UP / DN / ALL SQUARE / DORMIE / Final) for the group,
// includes dedicated Clear buttons for entered scores, and syncs Group filter pills with Matches/Pairings.

import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutGrid,
  Lock,
  Minus,
  Plus,
  Radio,
  Shield,
  Users,
  X
} from 'lucide-react';
import {
  calculateCourseHandicap,
  getFormatById,
  getScrambleTeamHandicap,
  getStrokesForHole
} from './formats';
import { DEFAULT_PAR72_HOLES } from './seedData';

const HEAD_TO_HEAD_FORMATS = new Set([
  'best_ball_match',
  'best_ball_stroke',
  'best_ball_captains_choice',
  'singles_match',
  'singles_stroke',
  'match_play',
  'fourball_match'
]);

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
  const touchStartXRef = useRef(null);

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
      setActiveHoleIdx((i) => Math.min(Math.max(0, holesList.length - 1), i + 1));
    } else {
      setActiveHoleIdx((i) => Math.max(0, i - 1));
    }
  };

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

  const isRoundLive = activeRound?.status === 'live';
  const requiresPlayerProfile = !commissionerUnlocked && !playingAsPlayer;

  const isPlayerEditable = (rp) => {
    if (!canEditScores) return false;
    if (commissionerUnlocked) return true;
    if (!playingAsPlayer || !rp?.playerId) return false;
    if (rp.playerId === playingAsPlayer.playerId) return true;
    return Boolean(playingAsGroupPlayerIds && playingAsGroupPlayerIds.has(rp.playerId));
  };

  const isPairEditable = (pair) => {
    if (!canEditScores) return false;
    if (commissionerUnlocked) return true;
    if (!playingAsPlayer) return false;
    const pIds = pair?.playerIds || [];
    if (pIds.includes(playingAsPlayer.playerId)) return true;
    return Boolean(playingAsGroupPlayerIds && pIds.some((id) => playingAsGroupPlayerIds.has(id)));
  };
  const hasRatingSlope = Number(activeCourse?.slope) > 0;
  const isHeadToHeadRound = HEAD_TO_HEAD_FORMATS.has(activeRound?.format);

  const myRoundGroup = playingAsPlayer
    ? availableGroups.find((g) => g.ids?.includes(playingAsPlayer.playerId))
    : null;

  // Live Head-to-Head Match / Stroke Status cards for the currently visible group / players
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

    const getCourseHcp = (pid) => {
      const rp = rosterById[pid];
      return calculateCourseHandicap(
        rp?.handicap ?? 0,
        activeCourse,
        activeCourse?.parTotal,
        useCourseHandicap
      );
    };

    const results = [];

    groups.forEach((group, gIdx) => {
      const groupName = group.name || `Group ${gIdx + 1}`;
      (group.matches || []).forEach((match, mIdx) => {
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
            ? Math.min(...allMatchPids.map(getCourseHcp))
            : 0;
        const getPlayingHcp = (pid) => {
          if (!useNet) return 0;
          const ch = getCourseHcp(pid);
          return strokesOffLowMan ? Math.max(0, ch - lowManHcp) : ch;
        };

        const sideATeamHcp = isScramble
          ? getScrambleTeamHandicap(sideAIds.map(getCourseHcp))
          : 0;
        const sideBTeamHcp = isScramble
          ? getScrambleTeamHandicap(sideBIds.map(getCourseHcp))
          : 0;

        let netUp = 0; // positive = Side A leads, negative = Side B leads
        let totalA = 0;
        let totalB = 0;
        let holesPlayed = 0;
        let currentHoleResult = null;

        for (let i = 0; i < 18; i++) {
          const h = holes[i];
          if (!h) continue;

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

        const holesRemaining = 18 - holesPlayed;
        const effectiveLeadSigned = isStrokeMatch ? totalB - totalA : netUp;
        const lead = Math.abs(effectiveLeadSigned);
        const isClinched = !isStrokeMatch && holesPlayed > 0 && lead > holesRemaining;
        const isFinal =
          holesPlayed > 0 &&
          (holesPlayed === 18 || isClinched || activeRound.status === 'completed');
        const isDormie =
          !isStrokeMatch && !isFinal && holesPlayed > 0 && lead > 0 && lead === holesRemaining;

        let statusText = isStrokeMatch ? 'TIED' : 'ALL SQUARE';
        let thruText = holesPlayed === 0 ? 'Not started' : `Thru ${holesPlayed}`;
        let sideATag = isStrokeMatch ? 'EVEN' : 'AS';
        let sideBTag = isStrokeMatch ? 'EVEN' : 'AS';

        if (holesPlayed === 0) {
          statusText = isStrokeMatch ? 'TIED' : 'ALL SQUARE';
          sideATag = isStrokeMatch ? 'EVEN' : 'AS';
          sideBTag = isStrokeMatch ? 'EVEN' : 'AS';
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

      {/* View Mode Toggle: Hole View vs Full 18-Hole Card */}
      <div className="flex items-center justify-between gap-2 bg-white rounded-xl p-1.5 border border-stone-200 shadow-xs">
        <div className="grid grid-cols-2 gap-1 flex-1">
          <button
            type="button"
            onClick={() => setViewMode('hole')}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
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
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              viewMode === 'fullCard'
                ? `${theme.headerBg} text-white shadow-xs`
                : 'text-stone-600 hover:bg-stone-50'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Full Card (18 Holes)
          </button>
        </div>
      </div>

      {viewMode === 'fullCard' ? (
        <div className="space-y-4">
          <div className="text-[11px] text-stone-500 px-1 flex items-center justify-between">
            <span>Tap any hole cell to jump directly to that hole to edit.</span>
            <span className="font-semibold text-stone-700">{activeRound.name}</span>
          </div>
          {[0, 9].map((startIdx) => {
            const nineHoles = holesList.slice(startIdx, startIdx + 9);
            const ninePar = nineHoles.reduce((s, h) => s + (Number(h.par) || 4), 0);
            const isFront = startIdx === 0;
            const rows = isCaptainsChoiceRound
              ? filteredPairCards.map((pair) => ({
                  id: pair.key,
                  name: pair.label,
                  color: pair.team?.color || '#0B3D2E',
                  scores: nineHoles.map((h) => getPairHoleGross(pair.playerIds, h.number)),
                  stats: getPairRoundStats(pair)
                }))
              : filteredScorecardPlayers.map((rp) => {
                  const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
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
                <div className="overflow-x-auto">
                  <table className="w-full text-center text-xs border-collapse">
                    <thead>
                      <tr className={`${theme.headerBg} text-white`}>
                        <th className="py-2 px-2.5 text-left min-w-[105px] sticky left-0 z-10 bg-inherit">
                          {isGroupScrambleRound ? 'Group' : isCaptainsChoiceRound ? 'Pair' : 'Golfer'}
                        </th>
                        {nineHoles.map((h, i) => (
                          <th key={h.number} className="py-1.5 px-1 min-w-[34px]">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveHoleIdx(startIdx + i);
                                setViewMode('hole');
                              }}
                              className="w-full hover:underline"
                            >
                              {h.number}
                            </button>
                          </th>
                        ))}
                        <th className="py-1.5 px-2 bg-black/20 min-w-[40px]">
                          {isFront ? 'OUT' : 'IN'}
                        </th>
                        {!isFront && (
                          <th className="py-1.5 px-2 bg-black/30 min-w-[44px]">TOT</th>
                        )}
                      </tr>
                      <tr className="bg-stone-100 text-stone-600 text-[10px] border-b border-stone-200">
                        <td className="py-1 px-2.5 text-left font-bold sticky left-0 bg-stone-100">
                          Par
                        </td>
                        {nineHoles.map((h) => (
                          <td key={h.number} className="py-1 px-1 font-semibold">
                            {h.par}
                          </td>
                        ))}
                        <td className="py-1 px-2 font-bold text-stone-800">{ninePar}</td>
                        {!isFront && (
                          <td className="py-1 px-2 font-bold text-stone-800">
                            {activeCourse?.parTotal || 72}
                          </td>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {rows.map((row) => {
                        const nineSum = row.scores.reduce((s, v) => s + (v || 0), 0);
                        const hasAny = row.scores.some((v) => v !== null);
                        return (
                          <tr key={row.id} className="hover:bg-stone-50/70">
                            <td className="py-2 px-2.5 text-left font-bold text-stone-900 sticky left-0 bg-white border-r border-stone-100">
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
                              return (
                                <td
                                  key={h.number}
                                  className={`py-1.5 px-0.5 ${
                                    g === null ? 'bg-amber-50/40' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveHoleIdx(startIdx + i);
                                      setViewMode('hole');
                                    }}
                                    className="w-full flex items-center justify-center rounded hover:bg-stone-100 py-0.5"
                                    title={`Edit Hole ${h.number}`}
                                  >
                                    <ScoreBadge score={g} par={h.par} size="sm" />
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 font-extrabold text-stone-800 bg-stone-50 tabular-nums">
                              {hasAny ? nineSum : '–'}
                            </td>
                            {!isFront && (
                              <td className={`py-2 px-2 font-extrabold ${theme.primaryText} ${theme.softBg50} tabular-nums`}>
                                {row.stats.grossTotal || '–'}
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
      {/* 18-Hole Quick-Jump Strip */}
      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(activeCourse.holes || DEFAULT_PAR72_HOLES).map((h, idx) => {
            const isCurrent = idx === safeHoleIdx;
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
                onClick={() => setActiveHoleIdx(idx)}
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
                  P{h.par}
                </span>
                {complete && !isCurrent && (
                  <Check className={`w-2.5 h-2.5 ${theme.primaryIconText} absolute top-1 right-1`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Hole Hero Banner (Swipe Left/Right to change holes) */}
      <div
        onTouchStart={handleBannerTouchStart}
        onTouchEnd={handleBannerTouchEnd}
        className={`${theme.headerBg} text-white rounded-2xl p-4 shadow-md border ${theme.headerBorder} flex items-center justify-between select-none touch-pan-y`}
      >
        <button
          onClick={() => setActiveHoleIdx((i) => Math.max(0, i - 1))}
          disabled={safeHoleIdx === 0}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Previous Hole"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="text-center">
          <div className={`text-[11px] uppercase tracking-widest font-bold ${theme.accentText}`}>
            {activeRound.name} • {safeHoleIdx < 9 ? 'Front 9' : 'Back 9'}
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
          onClick={() => setActiveHoleIdx((i) => Math.min(Math.max(0, holesList.length - 1), i + 1))}
          disabled={safeHoleIdx === holesList.length - 1}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Next Hole"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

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
                  {m.groupName} Match Status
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
                  {m.currentHoleResult.winner === 'H' ? (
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
          disabled={!canEditScores || requiresPlayerProfile}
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
              : isCaptainsChoiceRound
              ? 'Team Only · 2 Pair Cards'
              : 'Auto-saves live'}
          </span>
        )}
      </div>

      {/* Score Entry Cards */}
      {isCaptainsChoiceRound ? (
        filteredPairCards.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-6 text-center space-y-3">
            <Users className="w-8 h-8 text-stone-400 mx-auto" />
            <div>
              <div className="font-bold text-stone-900">
                {isGroupScrambleRound
                  ? 'Set up groups for Group Scramble'
                  : "Set up pairings for Captain's Choice"}
              </div>
              <p className="text-xs text-stone-500 mt-1">
                {isGroupScrambleRound
                  ? Number(activeRound?.scrambleGroupSize) === 2
                    ? '2-Person Scramble plays in foursomes with 2 team cards per group (Low Team Overall · Team Champion only). Build your groups on the Matches tab first.'
                    : 'Group Scramble uses 1 shared scorecard per group (Low Team Overall · Team Champion only). Build your groups on the Matches tab first.'
                  : "Captain's Choice uses 2 combined pair scorecards per group (Team Cup only). Build your groups on the Matches tab first."}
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

              return (
                <div
                  key={pair.key}
                  className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs flex items-center justify-between gap-3"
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
                        onClick={() => handlePairScoreChange(pair, safeHoleIdx, -1)}
                        className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                        aria-label={`Decrease score for ${pair.label}`}
                      >
                        <Minus className="w-5 h-5 stroke-[2.5]" />
                      </button>

                      <button
                        disabled={!pairCanEdit || gross !== null}
                        onClick={() => handlePairScoreChange(pair, safeHoleIdx, 0)}
                        title={!pairCanEdit ? 'Select your profile or group to edit' : gross === null ? 'Tap to set Par' : undefined}
                        className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                      >
                        <ScoreBadge score={gross} par={currentHole.par} size="lg" />
                      </button>

                      <button
                        disabled={!pairCanEdit}
                        onClick={() => handlePairScoreChange(pair, safeHoleIdx, 1)}
                        className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                        aria-label={`Increase score for ${pair.label}`}
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    </div>

                    {pairCanEdit && gross !== null && (
                      <button
                        type="button"
                        onClick={() => handleClearPairHoleScore(pair, safeHoleIdx)}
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
            const strokes = getStrokesOnHole(courseHcp, currentHole.si);
            const net = gross !== null ? gross - strokes : null;
            const stab = net !== null ? getModifiedStablefordPoints(net, currentHole.par) : null;
            const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
            const stats = calculatePlayerRoundStats(
              rp,
              activeEvent.id,
              activeRound,
              activeCourse,
              effectiveScoresMap,
              useCourseHandicap
            );
            const term = getScoreTerm(gross, currentHole.par);

            return (
              <div
                key={rp.playerId}
                className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {team && (
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                    )}
                    <span className="font-bold text-base text-stone-900 truncate">{rp.name}</span>
                    <StrokeDots strokes={strokes} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-stone-500">
                    <span>
                      {useCourseHandicap && hasRatingSlope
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
                        <span className="font-semibold text-amber-800">
                          {stab > 0 ? `+${stab}` : stab} pts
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
                    Thru {stats.thru}: Gross {stats.grossTotal || '–'} ({formatToPar(stats.grossToPar)}) • Net {stats.netTotal || '–'} ({formatToPar(stats.netToPar)})
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      disabled={!playerCanEdit}
                      onClick={() => handleScoreChange(rp, safeHoleIdx, -1)}
                      className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                      aria-label={`Decrease score for ${rp.name}`}
                    >
                      <Minus className="w-5 h-5 stroke-[2.5]" />
                    </button>

                    <button
                      disabled={!playerCanEdit || gross !== null}
                      onClick={() => handleScoreChange(rp, safeHoleIdx, 0)}
                      title={!playerCanEdit ? 'Select your profile or group to edit' : gross === null ? 'Tap to set Par' : undefined}
                      className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                    >
                      <ScoreBadge score={gross} par={currentHole.par} size="lg" />
                    </button>

                    <button
                      disabled={!playerCanEdit}
                      onClick={() => handleScoreChange(rp, safeHoleIdx, 1)}
                      className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                      aria-label={`Increase score for ${rp.name}`}
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  {playerCanEdit && gross !== null && (
                    <button
                      type="button"
                      onClick={() => handleClearHoleScore(rp, safeHoleIdx)}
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

      {/* Bottom Hole Navigation Bar (Highlights in Green/Gold once hole is complete) */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            setActiveHoleIdx((i) => Math.max(0, i - 1));
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          disabled={safeHoleIdx === 0}
          className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold bg-white border border-stone-300 text-stone-700 hover:bg-stone-50 disabled:opacity-35 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev Hole
        </button>

        {safeHoleIdx < holesList.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              setActiveHoleIdx((i) => Math.min(Math.max(0, holesList.length - 1), i + 1));
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-extrabold transition-all active:scale-[0.99] ${
              isCurrentHoleComplete
                ? `${theme.headerBg} text-white shadow-md ring-2 ${theme.accentRing}`
                : 'bg-white border border-stone-300 text-stone-800 hover:bg-stone-50'
            }`}
          >
            <span>
              {isCurrentHoleComplete ? 'Hole Complete · ' : ''}Next Hole ({currentHole.number + 1})
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setViewMode('fullCard');
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-extrabold transition-all ${
              isCurrentHoleComplete
                ? `${theme.headerBg} text-white shadow-md ring-2 ${theme.accentRing}`
                : 'bg-white border border-stone-300 text-stone-800 hover:bg-stone-50'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Review Full 18-Hole Card
          </button>
        )}
      </div>
        </>
      )}
    </div>
  );
}

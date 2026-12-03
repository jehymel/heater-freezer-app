// src/ScorecardTab.jsx
// Mobile-first live score entry for both 4-player individual rounds and 2-pair Captain's Choice rounds.
// Uses USGA Course Handicap (from tee box Rating & Slope), locks non-active rounds for players,
// includes dedicated Clear buttons for entered scores, and syncs Group filter pills with Matches/Pairings.

import React from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Minus,
  Plus,
  Radio,
  Users,
  X
} from 'lucide-react';
import { calculateCourseHandicap, getStrokesForHole } from './formats';
import { DEFAULT_PAR72_HOLES } from './seedData';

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

  const isRoundLive = activeRound?.status === 'live';
  const hasRatingSlope = Number(activeCourse?.slope) > 0;

  const myRoundGroup = playingAsPlayer
    ? availableGroups.find((g) => g.ids?.includes(playingAsPlayer.playerId))
    : null;

  return (
    <div className="space-y-4">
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
                scorecardFilter === 'matchGroup'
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
                  scorecardFilter === 'myGroup'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Match (2 Pairs)
              </button>
              <button
                onClick={() => setScorecardFilter('mine')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  scorecardFilter === 'mine'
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
              scorecardFilter === 'all'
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
                  scorecardFilter === `cc-group-${gId}`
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
                scorecardFilter === 'matchGroup'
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
                  scorecardFilter === 'myGroup'
                    ? `${theme.pillActive} border-transparent`
                    : 'bg-white text-stone-700 border-stone-200'
                }`}
              >
                My Group{myRoundGroup ? ` (${myRoundGroup.name})` : ''}
              </button>
              <button
                onClick={() => setScorecardFilter('mine')}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  scorecardFilter === 'mine'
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
              scorecardFilter === 'all'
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
                scorecardFilter === `group-${g.id}`
                  ? `${theme.pillActive} border-transparent`
                  : 'bg-white text-stone-600 border-stone-200'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      {/* 18-Hole Quick-Jump Strip */}
      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(activeCourse.holes || DEFAULT_PAR72_HOLES).map((h, idx) => {
            const isCurrent = idx === activeHoleIdx;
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
                    ? `${theme.headerBg} text-white shadow-md scale-105 ring-2 ring-[#C8A24A]`
                    : complete
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-stone-50 text-stone-600 hover:bg-stone-100'
                }`}
              >
                <span>{h.number}</span>
                <span className={`text-[9px] ${isCurrent ? theme.accentText : 'text-stone-400'}`}>
                  P{h.par}
                </span>
                {complete && !isCurrent && (
                  <Check className="w-2.5 h-2.5 text-emerald-600 absolute top-1 right-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Hole Hero Banner */}
      <div className={`${theme.headerBg} text-white rounded-2xl p-4 shadow-md border ${theme.headerBorder} flex items-center justify-between`}>
        <button
          onClick={() => setActiveHoleIdx((i) => Math.max(0, i - 1))}
          disabled={activeHoleIdx === 0}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Previous Hole"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="text-center">
          <div className={`text-[11px] uppercase tracking-widest font-bold ${theme.accentText}`}>
            {activeRound.name} • {activeHoleIdx < 9 ? 'Front 9' : 'Back 9'}
          </div>
          <div className="text-3xl font-extrabold font-serif mt-0.5">
            Hole {activeHole.number}
          </div>
          <div className="flex items-center justify-center gap-2 mt-1 text-xs font-semibold text-white/90">
            <span className="bg-white/15 px-2.5 py-0.5 rounded-full">Par {activeHole.par}</span>
            {activeHole.yardage > 0 && (
              <span className="bg-white/15 px-2.5 py-0.5 rounded-full">{activeHole.yardage} yds</span>
            )}
            <span className="bg-white/15 px-2.5 py-0.5 rounded-full">HCP {activeHole.si}</span>
          </div>
        </div>

        <button
          onClick={() => setActiveHoleIdx((i) => Math.min(17, i + 1))}
          disabled={activeHoleIdx === 17}
          className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 active:scale-95 transition-all"
          aria-label="Next Hole"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      {/* Quick Convenience Bar */}
      <div className="flex items-center justify-between px-1 gap-2">
        <button
          disabled={!canEditScores}
          onClick={() =>
            isCaptainsChoiceRound
              ? handleFillBlankPairPars(filteredPairCards, activeHoleIdx)
              : handleFillBlankPars(filteredScorecardPlayers, activeHoleIdx)
          }
          className={`text-xs font-bold px-3 py-1.5 rounded-lg border border-stone-300 ${theme.secondaryBg} text-stone-800 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          Fill Blanks with Par ({activeHole.par})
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
            {isCaptainsChoiceRound ? 'Team Only · 2 Pair Cards' : 'Auto-saves live'}
          </span>
        )}
      </div>

      {/* Score Entry Cards */}
      {isCaptainsChoiceRound ? (
        filteredPairCards.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-6 text-center space-y-3">
            <Users className="w-8 h-8 text-stone-400 mx-auto" />
            <div>
              <div className="font-bold text-stone-900">Set up pairings for Captain&apos;s Choice</div>
              <p className="text-xs text-stone-500 mt-1">
                Captain&apos;s Choice uses 2 combined pair scorecards per group (Team Cup only). Build your groups on the Matches tab first.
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
              const gross = getPairHoleGross(pair.playerIds, activeHole.number);
              const useNet = activeRound?.useNet !== false;
              const strokes = useNet ? getStrokesForHole(pair.teamHcp, activeHole.si) : 0;
              const net = gross !== null ? gross - strokes : null;
              const stats = getPairRoundStats(pair);
              const term = getScoreTerm(gross, activeHole.par);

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
                      <span>•</span>
                      <span>{pair.groupName}</span>
                      {useNet && (
                        <>
                          <span>•</span>
                          <span>Team HCP {pair.teamHcp}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        Net: <strong className="text-[#0B3D2E]">{net !== null ? net : '–'}</strong>
                      </span>
                      {term && (
                        <span
                          className={`font-bold px-1.5 py-0.2 rounded ${
                            gross < activeHole.par
                              ? 'bg-red-50 text-red-700'
                              : gross === activeHole.par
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
                        disabled={!canEditScores}
                        onClick={() => handlePairScoreChange(pair, activeHoleIdx, -1)}
                        className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                        aria-label={`Decrease score for ${pair.label}`}
                      >
                        <Minus className="w-5 h-5 stroke-[2.5]" />
                      </button>

                      <button
                        disabled={!canEditScores || gross !== null}
                        onClick={() => handlePairScoreChange(pair, activeHoleIdx, 0)}
                        title={!canEditScores ? 'Round locked' : gross === null ? 'Tap to set Par' : undefined}
                        className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                      >
                        <ScoreBadge score={gross} par={activeHole.par} size="lg" />
                      </button>

                      <button
                        disabled={!canEditScores}
                        onClick={() => handlePairScoreChange(pair, activeHoleIdx, 1)}
                        className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                        aria-label={`Increase score for ${pair.label}`}
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      </button>
                    </div>

                    {canEditScores && gross !== null && (
                      <button
                        type="button"
                        onClick={() => handleClearPairHoleScore(pair, activeHoleIdx)}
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
              activeHole.number
            );
            const courseHcp = calculateCourseHandicap(
              rp.handicap,
              activeCourse,
              activeCourse?.parTotal,
              useCourseHandicap
            );
            const strokes = getStrokesOnHole(courseHcp, activeHole.si);
            const net = gross !== null ? gross - strokes : null;
            const stab = net !== null ? getModifiedStablefordPoints(net, activeHole.par) : null;
            const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
            const stats = calculatePlayerRoundStats(
              rp,
              activeEvent.id,
              activeRound,
              activeCourse,
              effectiveScoresMap,
              useCourseHandicap
            );
            const term = getScoreTerm(gross, activeHole.par);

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
                      Net: <strong className="text-[#0B3D2E]">{net !== null ? net : '–'}</strong>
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
                          gross < activeHole.par
                            ? 'bg-red-50 text-red-700'
                            : gross === activeHole.par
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
                      disabled={!canEditScores}
                      onClick={() => handleScoreChange(rp, activeHoleIdx, -1)}
                      className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                      aria-label={`Decrease score for ${rp.name}`}
                    >
                      <Minus className="w-5 h-5 stroke-[2.5]" />
                    </button>

                    <button
                      disabled={!canEditScores || gross !== null}
                      onClick={() => handleScoreChange(rp, activeHoleIdx, 0)}
                      title={!canEditScores ? 'Round locked' : gross === null ? 'Tap to set Par' : undefined}
                      className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50 disabled:hover:bg-transparent disabled:cursor-default"
                    >
                      <ScoreBadge score={gross} par={activeHole.par} size="lg" />
                    </button>

                    <button
                      disabled={!canEditScores}
                      onClick={() => handleScoreChange(rp, activeHoleIdx, 1)}
                      className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-35 disabled:cursor-not-allowed`}
                      aria-label={`Increase score for ${rp.name}`}
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  {canEditScores && gross !== null && (
                    <button
                      type="button"
                      onClick={() => handleClearHoleScore(rp, activeHoleIdx)}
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
    </div>
  );
}

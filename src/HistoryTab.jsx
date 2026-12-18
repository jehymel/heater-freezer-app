// src/HistoryTab.jsx
// Dedicated History & Stats tab: Club Hall of Fame (Jacket Winners & Past Champions)
// above All-Time Club Stats (W-L-H, Heater Jacket Winners, Individual Titles).

import React, { useState } from 'react';
import { Check, ChevronRight, Crown, Plus, Trash2, Trophy, X } from 'lucide-react';
import ClubStats from './ClubStats';
import { getEventTheme } from './seedData';

export default function HistoryTab({
  theme,
  commissionerUnlocked,
  isSpectator = false,
  events = [],
  activeEvent,
  courses = [],
  masterPlayers = [],
  scoresMap = {},
  handleSelectEvent,
  handleCompleteAndCrownChampion,
  handleAddPastChampion,
  handleDeletePastChampion,
  handleRemoveFromHallOfFame,
  handleUpdateMasterPlayer,
  EventTypeBadge
}) {
  const [showPastChampForm, setShowPastChampForm] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [pastChampForm, setPastChampForm] = useState({
    name: '',
    year: String(new Date().getFullYear() - 1),
    eventType: 'heater',
    winnerName: '',
    winningTeamName: '',
    winningScoreLabel: ''
  });

  const handleSubmitPastChampion = async (e) => {
    e.preventDefault();
    if (!handleAddPastChampion) return;
    const ok = await handleAddPastChampion(pastChampForm);
    if (ok) {
      setPastChampForm({
        name: '',
        year: String(Math.max(1990, (Number(pastChampForm.year) || new Date().getFullYear()) - 1)),
        eventType: pastChampForm.eventType,
        winnerName: '',
        winningTeamName: '',
        winningScoreLabel: ''
      });
      setShowPastChampForm(false);
    }
  };

  const hallOfFameEvents = (events || [])
    .filter((ev) => ev.status === 'completed' || ev.championSummary || ev.isHistorical)
    .sort((a, b) => (b.year || 0) - (a.year || 0) || (b.createdAt || 0) - (a.createdAt || 0));

  const canManage = !isSpectator && commissionerUnlocked;

  return (
    <div className="space-y-4">
      {/* Club Hall of Fame (Jacket Winners & Past Champions) */}
      <section className="bg-white rounded-2xl border border-[#C8A24A]/50 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-[#C8A24A]" /> Club Hall of Fame
          </h2>
          {canManage && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowPastChampForm((v) => !v)}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 inline-flex items-center gap-1"
              >
                {showPastChampForm ? (
                  <>
                    <X className="w-3.5 h-3.5" /> Close
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Add Past Champion
                  </>
                )}
              </button>
              {activeEvent && activeEvent.status !== 'completed' && (
                <button
                  type="button"
                  onClick={handleCompleteAndCrownChampion}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg ${theme.accentBg} ${theme.accentDarkText} hover:opacity-90`}
                >
                  Crown {activeEvent.name} Winner
                </button>
              )}
            </div>
          )}
        </div>

        {/* Inline Add Past Champion Form (for pre-app historical events) */}
        {showPastChampForm && canManage && (
          <form
            onSubmit={handleSubmitPastChampion}
            className="rounded-xl border border-amber-300 bg-amber-50/60 p-3.5 space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-amber-950">
              Log Pre-App / Historical Champion
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Event Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., The Heater 2024"
                  value={pastChampForm.name}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Year *
                </label>
                <input
                  type="number"
                  required
                  min="1950"
                  max="2100"
                  value={pastChampForm.year}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, year: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Series
                </label>
                <select
                  value={pastChampForm.eventType}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, eventType: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                >
                  <option value="heater">The Heater (Summer)</option>
                  <option value="freezer">The Freezer (Winter)</option>
                  <option value="custom">Custom Club Event</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  {pastChampForm.eventType === 'heater'
                    ? 'Jacket Winner *'
                    : 'Individual Champion *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Mike S."
                  value={pastChampForm.winnerName}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, winnerName: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Winning Team (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Team Pine (14.5 pts)"
                  value={pastChampForm.winningTeamName}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, winningTeamName: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                  Score / Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., -5 Net · Pinehurst"
                  value={pastChampForm.winningScoreLabel}
                  onChange={(e) =>
                    setPastChampForm((prev) => ({ ...prev, winningScoreLabel: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPastChampForm(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-bold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg ${theme.headerBg} text-white text-xs font-bold`}
              >
                <Check className="w-3.5 h-3.5" /> Save to Hall of Fame
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {hallOfFameEvents.length === 0 ? (
            <p className="text-xs text-stone-500 py-2">
              Completed events and past champions will be archived here year over year.
            </p>
          ) : (
            hallOfFameEvents.map((ev) => {
              const isHist = Boolean(ev.isHistorical);
              return (
                <div
                  key={ev.id}
                  onClick={() => {
                    if (!isHist && !isSpectator && handleSelectEvent) {
                      handleSelectEvent(ev.id);
                    }
                  }}
                  className={`p-3.5 rounded-xl bg-gradient-to-r from-[#FBF9F2] to-white border border-[#C8A24A]/40 flex items-center justify-between gap-3 ${
                    isHist || isSpectator ? '' : 'cursor-pointer hover:shadow-xs'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Trophy className="w-4 h-4 text-[#C8A24A] shrink-0" />
                      <span className="font-bold text-sm text-stone-900">{ev.name}</span>
                      <EventTypeBadge type={ev.eventType} />
                      {isHist && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200">
                          Archive
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-700 mt-1">
                      {ev.eventType === 'heater' ? 'Jacket Winner:' : 'Champion:'}{' '}
                      <strong className={getEventTheme(ev.eventType).primaryText}>
                        {ev.championSummary?.winnerName || 'TBD'}
                      </strong>
                      {ev.championSummary?.winningScoreLabel && (
                        <> • {ev.championSummary.winningScoreLabel}</>
                      )}
                    </div>
                    {ev.championSummary?.winningTeamName && (
                      <div className="text-[11px] text-stone-500">
                        {ev.championSummary.winningTeamName}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {canManage &&
                      ((isHist && handleDeletePastChampion) || (!isHist && handleRemoveFromHallOfFame)) &&
                      (confirmRemoveId === ev.id ? (
                        <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                          <span className="text-[11px] font-bold text-red-800">Remove?</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (isHist) {
                                handleDeletePastChampion(ev.id);
                              } else {
                                handleRemoveFromHallOfFame(ev.id);
                              }
                              setConfirmRemoveId(null);
                            }}
                            className="px-2 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-2 py-0.5 rounded bg-white border border-stone-300 text-stone-700 text-[11px] font-bold"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(ev.id)}
                          className="p-1.5 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                          title={
                            isHist
                              ? 'Delete Archive Entry'
                              : 'Remove from Hall of Fame (keeps event & scores)'
                          }
                          aria-label={
                            isHist
                              ? `Delete ${ev.name} archive entry`
                              : `Remove ${ev.name} from Hall of Fame`
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                    {!isHist && !isSpectator && (
                      <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* All-Time Club Stats (Match Records) */}
      <ClubStats
        theme={theme}
        events={events}
        courses={courses}
        masterPlayers={masterPlayers}
        scoresMap={scoresMap}
        canManage={canManage}
        onUpdateMasterPlayer={handleUpdateMasterPlayer}
      />
    </div>
  );
}

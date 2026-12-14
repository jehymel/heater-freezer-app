// src/AppModals.jsx
// All overlay modals: Playing As, Event Switcher, Share/Join (with Family Spectator Link),
// Create Event, Commissioner PIN, and Player Scorecard.

import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, CheckCircle2, Clock, Copy, Eye, Link2, Lock, Share2, ShieldCheck, X } from 'lucide-react';
import { COMMISSIONER_PIN } from './seedData';
import { EventTypeBadge, PlayerScorecardModal } from './golfUtils';
import MyGolfCard from './MyGolfCard';
import PlayerGuideModal from './PlayerGuideModal';
import PWAInstallButton from './PWAInstallButton';
import PushNotificationPanel from './PushNotificationPanel';
import {
  formatHandicapIndex,
  parseHandicapIndex,
  sanitizeGhinNumber
} from './handicapCheckInUtils';

function HandicapCheckInCard({
  theme,
  playingAsPlayer,
  masterPlayer,
  onSubmitCheckIn
}) {
  const currentHcp = parseHandicapIndex(playingAsPlayer?.handicap) ?? 0;
  const savedGhin =
    playingAsPlayer?.pendingGhinNumber ??
    playingAsPlayer?.ghinNumber ??
    masterPlayer?.ghinNumber ??
    '';
  const initialIndex =
    playingAsPlayer?.checkInStatus === 'pending' && playingAsPlayer?.pendingHandicap != null
      ? String(playingAsPlayer.pendingHandicap)
      : String(currentHcp);

  const [indexInput, setIndexInput] = useState(initialIndex);
  const [ghinInput, setGhinInput] = useState(savedGhin);
  const [editingVerified, setEditingVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const nextIdx =
      playingAsPlayer?.checkInStatus === 'pending' && playingAsPlayer?.pendingHandicap != null
        ? String(playingAsPlayer.pendingHandicap)
        : String(parseHandicapIndex(playingAsPlayer?.handicap) ?? 0);
    const nextGhin =
      playingAsPlayer?.pendingGhinNumber ??
      playingAsPlayer?.ghinNumber ??
      masterPlayer?.ghinNumber ??
      '';
    setIndexInput(nextIdx);
    setGhinInput(nextGhin);
    setEditingVerified(false);
    setErrorMsg('');
  }, [
    playingAsPlayer?.playerId,
    playingAsPlayer?.handicap,
    playingAsPlayer?.pendingHandicap,
    playingAsPlayer?.ghinNumber,
    playingAsPlayer?.pendingGhinNumber,
    playingAsPlayer?.checkInStatus,
    masterPlayer?.ghinNumber
  ]);

  if (!playingAsPlayer || !onSubmitCheckIn) return null;

  const status = playingAsPlayer.checkInStatus;
  const parsedInput = parseHandicapIndex(indexInput);
  const isUnchanged = parsedInput !== null && Math.abs(parsedInput - currentHcp) < 0.001;
  const cleanGhin = sanitizeGhinNumber(ghinInput);

  const handleConfirm = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await onSubmitCheckIn({
      playerId: playingAsPlayer.playerId,
      mode: 'confirm',
      ghinNumber: cleanGhin
    });
    setSubmitting(false);
    if (res?.ok) {
      setEditingVerified(false);
    } else if (res?.error) {
      setErrorMsg(res.error);
    }
  };

  const handleSubmitUpdate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (parsedInput === null) {
      setErrorMsg('Enter a valid Handicap Index between -10.0 and 54.0.');
      return;
    }
    setSubmitting(true);
    const res = await onSubmitCheckIn({
      playerId: playingAsPlayer.playerId,
      mode: isUnchanged ? 'confirm' : 'update',
      proposedHandicap: parsedInput,
      ghinNumber: cleanGhin
    });
    setSubmitting(false);
    if (res?.ok) {
      setEditingVerified(false);
    } else if (res?.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
            <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Pre-Trip GHIN Check-In</span>
          </div>
          <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
            Confirm your current GHIN Handicap Index or submit an update for Commissioner approval.
          </p>
        </div>

        {status === 'verified' ? (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-bold">
            <CheckCircle2 className="w-3 h-3" /> Verified
          </span>
        ) : status === 'pending' ? (
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 border border-amber-300 text-[10px] font-bold">
            <Clock className="w-3 h-3" /> Pending
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-white text-amber-900 border border-amber-300 text-[10px] font-bold">
            Check In
          </span>
        )}
      </div>

      {status === 'verified' && !editingVerified ? (
        <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-emerald-200 px-3 py-2.5">
          <div className="text-xs text-stone-700">
            <span className="font-bold text-emerald-900">
              Index {formatHandicapIndex(currentHcp)}
            </span>{' '}
            confirmed
            {playingAsPlayer.ghinNumber && (
              <span className="text-stone-500"> · GHIN #{playingAsPlayer.ghinNumber}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setEditingVerified(true)}
            className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline shrink-0"
          >
            Update
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmitUpdate} className="space-y-2.5">
          {status === 'pending' && playingAsPlayer.pendingHandicap != null && (
            <div className="text-[11px] bg-white border border-amber-300 rounded-xl px-3 py-2 text-amber-950">
              Update queued:{' '}
              <strong>
                {formatHandicapIndex(currentHcp)} → {formatHandicapIndex(playingAsPlayer.pendingHandicap)}
              </strong>
              . Live handicaps stay unchanged until approved.
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wide mb-1">
                GHIN Index
              </label>
              <input
                type="number"
                step="0.1"
                min="-10"
                max="54"
                value={indexInput}
                onChange={(e) => setIndexInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-extrabold text-stone-900 text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="12.4"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-600 uppercase tracking-wide mb-1">
                GHIN # <span className="font-normal normal-case text-stone-400">(optional)</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={ghinInput}
                onChange={(e) => setGhinInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-900 text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="e.g. 2849103"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="text-[11px] font-semibold text-red-700">{errorMsg}</div>
          )}

          <div className="flex items-center gap-2">
            {isUnchanged ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className={`flex-1 py-2.5 px-3 rounded-xl ${theme.headerBg} text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 transition-opacity`}
              >
                {submitting
                  ? 'Saving…'
                  : `Confirm Index (${formatHandicapIndex(currentHcp)}) — No Change`}
              </button>
            ) : (
              <>
                <button
                  type="submit"
                  disabled={submitting || parsedInput === null}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-amber-900 text-white text-xs font-bold hover:bg-amber-950 disabled:opacity-50 transition-colors"
                >
                  {submitting
                    ? 'Submitting…'
                    : `Submit Update (${formatHandicapIndex(currentHcp)} → ${formatHandicapIndex(parsedInput)})`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setIndexInput(String(currentHcp));
                    setErrorMsg('');
                  }}
                  className="px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Reset
                </button>
              </>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export default function AppModals({
  theme,
  user,
  events,
  allEvents = [],
  masterPlayers = [],
  activeEvent,
  activeRound,
  activeCourse,
  courses = [],
  effectiveScoresMap,
  playingAsPlayer,
  showPlayingAsModal,
  setShowPlayingAsModal,
  handleSelectPlayingAs,
  handlePlayerHandicapCheckIn,
  showEventSwitcherModal,
  setShowEventSwitcherModal,
  handleSelectEvent,
  setActiveTab,
  setSetupSubTab,
  showShareModal,
  setShowShareModal,
  handleCopyGroupText,
  eventUrl,
  handleCopyEventLink,
  spectatorUrl,
  handleCopySpectatorLink,
  joinCodeInput,
  setJoinCodeInput,
  handleJoinByCode,
  showCreateEventModal,
  setShowCreateEventModal,
  createEventForm,
  setCreateEventForm,
  handleCreateEvent,
  showPinPrompt,
  setShowPinPrompt,
  pinInput,
  setPinInput,
  setCommissionerUnlocked,
  showToast,
  modalRosterPlayer,
  setModalPlayerId,
  showPlayerGuideModal = false,
  setShowPlayerGuideModal
}) {
  const playingAsMaster = playingAsPlayer
    ? masterPlayers.find((mp) => mp.id === playingAsPlayer.playerId)
    : null;

  const [copiedKey, setCopiedKey] = useState(null);
  const copiedTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const triggerCopyFeedback = async (key, fn) => {
    if (typeof fn !== 'function') return;
    await fn();
    setCopiedKey(key);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => setCopiedKey(null), 2200);
  };

  return (
    <>
      {showPlayingAsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
          onClick={() => setShowPlayingAsModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
              <div>
                <h3 className="font-bold text-base">Who Are You Playing As?</h3>
                <p className="text-xs text-white/75">
                  Auto-filters Scorecard to your foursome for {activeEvent.name}
                </p>
              </div>
              <button onClick={() => setShowPlayingAsModal(false)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3">
              {playingAsPlayer && activeEvent.handicapCheckInOpen && (
                <HandicapCheckInCard
                  theme={theme}
                  playingAsPlayer={playingAsPlayer}
                  masterPlayer={playingAsMaster}
                  onSubmitCheckIn={handlePlayerHandicapCheckIn}
                />
              )}

              {playingAsPlayer && (
                <MyGolfCard
                  theme={theme}
                  rosterPlayer={playingAsPlayer}
                  activeEvent={activeEvent}
                  activeRound={activeRound}
                  activeCourse={activeCourse}
                  events={allEvents.length > 0 ? allEvents : events}
                  courses={courses}
                  masterPlayers={masterPlayers}
                  scoresMap={effectiveScoresMap}
                  compact
                />
              )}

              <div className="space-y-2">
                {activeEvent.roster.map((rp) => {
                  const selected = playingAsPlayer?.playerId === rp.playerId;
                  return (
                    <button
                      key={rp.playerId}
                      onClick={() => handleSelectPlayingAs(rp.playerId)}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                        selected
                          ? `${theme.selectedOption} font-bold`
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-stone-900">{rp.name}</div>
                        <div className="flex items-center gap-2 text-xs text-stone-500">
                          <span>HCP {rp.handicap}</span>
                          {activeEvent.handicapCheckInOpen && rp.checkInStatus === 'verified' && (
                            <span className="text-[10px] font-bold text-emerald-700">· Verified</span>
                          )}
                          {activeEvent.handicapCheckInOpen && rp.checkInStatus === 'pending' && (
                            <span className="text-[10px] font-bold text-amber-700">
                              · Pending ({formatHandicapIndex(rp.pendingHandicap)})
                            </span>
                          )}
                        </div>
                      </div>
                      {selected && <CheckCircle2 className={`w-5 h-5 ${theme.primaryIconText}`} />}
                    </button>
                  );
                })}
                <button
                  onClick={() => handleSelectPlayingAs(null)}
                  className="w-full p-3 rounded-xl border border-dashed border-stone-300 text-xs font-bold text-stone-600 hover:bg-stone-50"
                >
                  Spectator / Show All Players
                </button>
              </div>

              <PushNotificationPanel
                theme={theme}
                eventId={activeEvent?.id}
                playerId={playingAsPlayer?.playerId || ''}
                playerName={playingAsPlayer?.name || ''}
                compact
              />

              <PWAInstallButton theme={theme} compact />
            </div>
          </div>
        </div>
      )}

      {showEventSwitcherModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
          onClick={() => setShowEventSwitcherModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
              <h3 className="font-bold text-base">Switch Tournament / Event</h3>
              <button onClick={() => setShowEventSwitcherModal(false)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {events.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => handleSelectEvent(ev.id)}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between ${
                    ev.id === activeEvent.id
                      ? theme.selectedOption
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-stone-900">{ev.name}</span>
                      <EventTypeBadge type={ev.eventType} />
                      {ev.isDefault && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-500 mt-1">
                      {ev.rounds?.length || 1} Round{(ev.rounds?.length || 1) > 1 ? 's' : ''} • Code: {ev.joinCode}
                    </div>
                  </div>
                  {ev.id === activeEvent.id && <CheckCircle2 className={`w-5 h-5 ${theme.primaryIconText}`} />}
                </button>
              ))}
              <button
                onClick={() => {
                  setShowEventSwitcherModal(false);
                  setActiveTab('setup');
                  setSetupSubTab('events');
                }}
                className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800"
              >
                Manage All Events &amp; Hall of Fame
              </button>
            </div>
          </div>
        </div>
      )}

      {showShareModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
              <h3 className="font-bold text-base flex items-center gap-2">
                <Share2 className="w-4 h-4" /> Share / Join Event
              </h3>
              <button onClick={() => setShowShareModal(false)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="text-center p-4 rounded-2xl bg-stone-50 border border-stone-200">
                <div className="text-[11px] uppercase font-bold tracking-wider text-stone-500">
                  Active Event Join Code
                </div>
                <div className="text-3xl font-mono font-extrabold tracking-widest text-stone-900 mt-1">
                  {activeEvent.joinCode}
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  All golfers connected to this app sync live in real time.
                </p>
                <button
                  type="button"
                  onClick={() => triggerCopyFeedback('recap', handleCopyGroupText)}
                  className={`mt-3 w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                    copiedKey === 'recap' ? 'bg-emerald-600' : theme.headerBg
                  }`}
                >
                  {copiedKey === 'recap' ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" /> Copied Standings!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" /> Copy Standings &amp; Join Code
                    </>
                  )}
                </button>
              </div>

              {(eventUrl || spectatorUrl) && (
                <div className={`p-4 rounded-2xl ${theme.softBg50} border ${theme.softBorder} space-y-2.5`}>
                  <div className={`flex items-center gap-1.5 text-xs font-bold ${theme.primaryText}`}>
                    <Link2 className={`w-4 h-4 ${theme.primaryIconText}`} />
                    Direct Event Links
                  </div>
                  <p className="text-xs text-stone-600">
                    Send the <strong>Event Link</strong> to golfers to open this tournament directly, or the <strong>Family Link</strong> to spectators for read-only live viewing.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {eventUrl && handleCopyEventLink && (
                      <button
                        type="button"
                        onClick={() => triggerCopyFeedback('event', handleCopyEventLink)}
                        className={`w-full py-2.5 px-3 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                          copiedKey === 'event'
                            ? 'bg-emerald-600'
                            : 'bg-stone-900 hover:bg-stone-800'
                        }`}
                      >
                        {copiedKey === 'event' ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" /> Event Link Copied!
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5 shrink-0" /> Copy Event Link
                          </>
                        )}
                      </button>
                    )}
                    {spectatorUrl && handleCopySpectatorLink && (
                      <button
                        type="button"
                        onClick={() => triggerCopyFeedback('family', handleCopySpectatorLink)}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                          copiedKey === 'family' ? 'bg-emerald-600 text-white' : theme.solidBtn
                        }`}
                      >
                        {copiedKey === 'family' ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" /> Family Link Copied!
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 shrink-0" /> Copy Family Link
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleJoinByCode} className="space-y-2">
                <label className="block text-xs font-bold text-stone-700">
                  Switch by Join Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. HEAT26 or FRZ26"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm font-mono uppercase"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
                  >
                    Join
                  </button>
                </div>
              </form>

              <PushNotificationPanel
                theme={theme}
                eventId={activeEvent?.id}
                playerId={playingAsPlayer?.playerId || ''}
                playerName={playingAsPlayer?.name || ''}
              />

              <PWAInstallButton theme={theme} />

              <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowShareModal(false);
                    setShowPlayerGuideModal?.(true);
                  }}
                  className={`inline-flex items-center gap-1.5 font-bold ${theme.primaryText} hover:underline`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#C8A24A]" />
                  <span>Open Player Guide</span>
                </button>
                {user && (
                  <span className="text-[10px] text-stone-400 font-mono truncate max-w-[170px]" title={user.uid}>
                    {user.uid}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateEventModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4"
          onClick={() => setShowCreateEventModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
              <h3 className="font-bold text-base">Create New Golf Event</h3>
              <button onClick={() => setShowCreateEventModal(false)} className="p-1.5 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">Event Name</label>
                <input
                  type="text"
                  value={createEventForm.name}
                  onChange={(e) => setCreateEventForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Year</label>
                  <input
                    type="number"
                    value={createEventForm.year}
                    onChange={(e) => setCreateEventForm((f) => ({ ...f, year: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Rounds (1–6)</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={createEventForm.roundsCount}
                    onChange={(e) =>
                      setCreateEventForm((f) => ({ ...f, roundsCount: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Series Theme</label>
                  <select
                    value={createEventForm.eventType}
                    onChange={(e) => setCreateEventForm((f) => ({ ...f, eventType: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold bg-white"
                  >
                    <option value="heater">The Heater (Summer)</option>
                    <option value="freezer">The Freezer (Winter)</option>
                    <option value="custom">Custom Event</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">Teams</label>
                  <select
                    value={createEventForm.teamMode}
                    onChange={(e) => setCreateEventForm((f) => ({ ...f, teamMode: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold bg-white"
                  >
                    <option value="teams">Team Competition</option>
                    <option value="individual">Individual Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Clone Roster &amp; Settings From (Optional)
                </label>
                <select
                  value={createEventForm.cloneFromId}
                  onChange={(e) => setCreateEventForm((f) => ({ ...f, cloneFromId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                >
                  <option value="">Start Fresh from Club Directory</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      Clone {ev.name} ({ev.roster?.length || 0} players)
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className={`w-full py-3 rounded-xl ${theme.headerBg} text-white font-bold text-sm`}
              >
                Create &amp; Launch Event
              </button>
            </form>
          </div>
        </div>
      )}

      {showPinPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowPinPrompt(false)}
        >
          <div
            className="w-full max-w-xs bg-white rounded-2xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-base text-stone-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-600" /> Unlock Commissioner Setup
            </h3>
            <p className="text-xs text-stone-500">
              Enter the commissioner PIN to edit handicaps, courses, or tournament settings.
            </p>
            <input
              type="password"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="w-full px-3 py-2 text-center text-lg tracking-widest font-mono border border-stone-300 rounded-xl"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowPinPrompt(false)}
                className="flex-1 py-2 rounded-xl bg-stone-100 text-xs font-bold text-stone-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (pinInput === COMMISSIONER_PIN) {
                    setCommissionerUnlocked(true);
                    setShowPinPrompt(false);
                    setPinInput('');
                    showToast('Commissioner Setup unlocked');
                  } else {
                    showToast('Incorrect PIN', 'error');
                  }
                }}
                className={`flex-1 py-2 rounded-xl ${theme.headerBg} text-white text-xs font-bold`}
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {modalRosterPlayer && (
        <PlayerScorecardModal
          rosterPlayer={modalRosterPlayer}
          event={activeEvent}
          round={activeRound}
          course={activeCourse}
          courses={courses}
          scoresMap={effectiveScoresMap}
          team={(activeEvent.teams || []).find((t) => t.id === modalRosterPlayer.teamId)}
          theme={theme}
          onClose={() => setModalPlayerId(null)}
        />
      )}

      <PlayerGuideModal
        isOpen={showPlayerGuideModal}
        onClose={() => setShowPlayerGuideModal?.(false)}
        activeEvent={activeEvent}
      />
    </>
  );
}

// src/TrashTalkBoard.jsx
// Real-time Course Trash Talk board on the Board tab, backed by Firestore (`golf_messages` with kind: 'trash_talk').
// Anyone with a selected player profile can post live messages for everyone in the round to see.

import React, { useMemo, useState } from 'react';
import { Flame, MessageCircle, Send, Trash2, UserCheck } from 'lucide-react';
import { timeAgo } from './golfUtils';

export default function TrashTalkBoard({
  theme,
  messages = [],
  activeEvent,
  activeRound,
  playingAsPlayer = null,
  teamsById = {},
  currentUid = null,
  isSpectator = false,
  canModerate = false,
  onSelectProfile,
  onPostMessage,
  onDeleteMessage
}) {
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scope, setScope] = useState('round'); // 'round' | 'event'

  const hasMultipleRounds = (activeEvent?.rounds || []).length > 1;

  const eventTrashTalk = useMemo(() => {
    if (!activeEvent) return [];
    return (messages || [])
      .filter((m) => m.kind === 'trash_talk' && m.eventId === activeEvent.id)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [messages, activeEvent]);

  const roundTrashTalk = useMemo(() => {
    if (!activeRound) return eventTrashTalk;
    return eventTrashTalk.filter((m) => !m.roundId || m.roundId === activeRound.id);
  }, [eventTrashTalk, activeRound]);

  const visibleMessages =
    scope === 'event' && hasMultipleRounds ? eventTrashTalk : roundTrashTalk;

  const myTeam = playingAsPlayer?.teamId ? teamsById[playingAsPlayer.teamId] : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanBody = body.trim();
    if (!cleanBody || submitting || !playingAsPlayer || typeof onPostMessage !== 'function') {
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onPostMessage({
        body: cleanBody,
        roundId: activeRound?.id || null,
        roundName: activeRound?.name || ''
      });
      if (ok) {
        setBody('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isSpectator && eventTrashTalk.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl ${theme.softBg50} border ${theme.softBorder} flex items-center justify-center ${theme.primaryText} shrink-0`}
          >
            <Flame className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
              <span>Trash Talk</span>
              {visibleMessages.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 tabular-nums">
                  {visibleMessages.length}
                </span>
              )}
            </h2>
            <p className="text-[11px] text-stone-500 truncate">
              {activeRound?.name
                ? `${activeRound.name} · Live chatter for everyone on the course`
                : 'Live chatter for everyone on the course'}
            </p>
          </div>
        </div>

        {hasMultipleRounds && (
          <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setScope('round')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                scope === 'round'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              This Round ({roundTrashTalk.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('event')}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                scope === 'event'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-700'
              }`}
            >
              All ({eventTrashTalk.length})
            </button>
          </div>
        )}
      </div>

      {/* Composer (requires selected player profile) */}
      {!isSpectator && (
        playingAsPlayer ? (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: myTeam?.color || '#8B1E24' }}
                />
                <span className="text-stone-500">Posting as</span>
                <span className="font-bold text-stone-900 truncate">
                  {playingAsPlayer.name}
                </span>
                {myTeam?.name && (
                  <span className="text-stone-400 truncate">· {myTeam.name}</span>
                )}
              </div>
              <span className="text-[10px] text-stone-400 tabular-nums shrink-0">
                {body.length}/240
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={240}
                placeholder={`Talk some trash for ${activeRound?.name || 'the round'}...`}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-label="Trash talk message"
                className={`flex-1 min-w-0 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 ${theme.primaryFocusRing}`}
              />
              <button
                type="submit"
                disabled={submitting || !body.trim()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold ${theme.headerBg} text-white hover:opacity-95 disabled:opacity-40 transition-all shrink-0`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Posting...' : 'Post'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl bg-stone-50 border border-dashed border-stone-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-stone-600">
              Select your player profile to post trash talk to the board.
            </div>
            {typeof onSelectProfile === 'function' && (
              <button
                type="button"
                onClick={onSelectProfile}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${theme.softBtn}`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Select Golfer
              </button>
            )}
          </div>
        )
      )}

      {/* Messages Feed */}
      {visibleMessages.length === 0 ? (
        <div className="text-center py-5 px-3 rounded-xl bg-stone-50/70 border border-dashed border-stone-200 text-xs text-stone-500">
          <MessageCircle className="w-4 h-4 text-stone-400 mx-auto mb-1" />
          Quiet on the course so far — stir the pot!
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
          {visibleMessages.map((msg) => {
            const msgTeam = msg.teamId ? teamsById[msg.teamId] : null;
            const dotColor = msg.teamColor || msgTeam?.color || '#8B1E24';
            const teamLabel = msg.teamName || msgTeam?.name || '';
            const isOwn =
              (currentUid && msg.authorUid === currentUid) ||
              (playingAsPlayer?.playerId && msg.playerId === playingAsPlayer.playerId);
            const allowDelete = !isSpectator && (canModerate || isOwn);

            return (
              <div
                key={msg.id}
                className="p-3 rounded-xl bg-[#FBF9F2] border border-stone-200/80 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="font-bold text-stone-900">
                      {msg.senderName || 'Golfer'}
                    </span>
                    {teamLabel && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-stone-200 text-stone-600">
                        {teamLabel}
                      </span>
                    )}
                    {scope === 'event' && msg.roundName && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 text-stone-500">
                        {msg.roundName}
                      </span>
                    )}
                    <span className="text-[10px] text-stone-400">
                      {timeAgo(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-800 mt-1 leading-relaxed break-words">
                    {msg.body}
                  </p>
                </div>

                {allowDelete && typeof onDeleteMessage === 'function' && (
                  <button
                    type="button"
                    onClick={() => onDeleteMessage(msg.id)}
                    className="p-1 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50 shrink-0"
                    title="Delete message"
                    aria-label="Delete message"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

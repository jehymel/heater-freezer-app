// src/SpectatorMessageBoard.jsx
// Real-time Loved Ones / Spectator Message Board backed by Firestore (`golf_messages`).
// Loved ones in Spectator Mode (`?spectator=1`) can post shoutouts/encouragement with their name,
// and golfers can read them live on the Board while playing or after the round.

import React, { useMemo, useState } from 'react';
import { Heart, MessageSquareHeart, Send, Trash2 } from 'lucide-react';
import { timeAgo } from './golfUtils';

const NAME_STORAGE_KEY = 'hf_spectator_sender_name';

function readSavedSenderName() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export default function SpectatorMessageBoard({
  theme,
  messages = [],
  activeEvent,
  activeRound,
  isSpectator = false,
  canDelete = false,
  onPostMessage,
  onDeleteMessage
}) {
  const [senderName, setSenderName] = useState(readSavedSenderName);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const eventMessages = useMemo(() => {
    if (!activeEvent) return [];
    return (messages || [])
      .filter((m) => m.eventId === activeEvent.id && m.kind !== 'trash_talk')
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [messages, activeEvent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanBody = body.trim();
    if (!cleanBody || submitting || typeof onPostMessage !== 'function') return;

    const cleanSender = senderName.trim() || 'Family / Spectator';
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NAME_STORAGE_KEY, cleanSender);
      } catch {}
    }

    setSubmitting(true);
    try {
      const ok = await onPostMessage({
        senderName: cleanSender,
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

  if (!isSpectator && eventMessages.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <MessageSquareHeart className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-stone-900">
              Loved Ones &amp; Gallery Notes
            </h2>
            <p className="text-[11px] text-stone-500">
              {isSpectator
                ? 'Leave a shoutout or cheering note for the golfers on the course.'
                : 'Live notes from family & friends following along.'}
            </p>
          </div>
        </div>
        {eventMessages.length > 0 && (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 shrink-0">
            {eventMessages.length}
          </span>
        )}
      </div>

      {/* Spectator Composer */}
      {isSpectator && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              maxLength={40}
              placeholder="Your name (e.g., Sarah, Mom, Leo)"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              aria-label="Your name"
              className={`sm:col-span-1 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900 focus:outline-none focus:ring-2 ${theme.primaryFocusRing}`}
            />
            <input
              type="text"
              maxLength={240}
              placeholder="Send a note or cheer for the trip..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              aria-label="Message for golfers"
              required
              className={`sm:col-span-2 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 ${theme.primaryFocusRing}`}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-stone-400">
              {body.length}/240{activeRound?.name ? ` • ${activeRound.name}` : ''}
            </span>
            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold ${theme.headerBg} text-white hover:opacity-95 disabled:opacity-40 transition-all`}
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Posting...' : 'Post Note'}
            </button>
          </div>
        </form>
      )}

      {/* Messages Feed */}
      {eventMessages.length === 0 ? (
        <div className="text-center py-4 px-3 rounded-xl bg-stone-50/70 border border-dashed border-stone-200 text-xs text-stone-500">
          <Heart className="w-4 h-4 text-rose-400 mx-auto mb-1" />
          No notes posted yet — be the first to send a cheer!
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
          {eventMessages.map((msg) => (
            <div
              key={msg.id}
              className="p-3 rounded-xl bg-[#FBF9F2] border border-stone-200/80 flex items-start justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="font-bold text-stone-900">
                    {msg.senderName || 'Spectator'}
                  </span>
                  {msg.roundName && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-stone-200 text-stone-500">
                      {msg.roundName}
                    </span>
                  )}
                  <span className="text-[10px] text-stone-400">
                    {timeAgo(msg.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-stone-700 mt-1 leading-relaxed break-words">
                  {msg.body}
                </p>
              </div>
              {canDelete && typeof onDeleteMessage === 'function' && (
                <button
                  type="button"
                  onClick={() => onDeleteMessage(msg.id)}
                  className="p-1 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50 shrink-0"
                  title="Delete note"
                  aria-label="Delete note"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

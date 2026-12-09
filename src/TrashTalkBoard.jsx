// src/TrashTalkBoard.jsx
// Real-time Course Trash Talk board on the Board tab, backed by Firestore (`golf_messages` with kind: 'trash_talk').
// Supports:
// - Player-profile gated trash talk posts
// - Live Photo Drops (client-side compressed JPEG) + Trip Highlight Reel + Lightbox viewer
// - Auto-generated live course alerts (ace, eagle, birdie, triple+, match play closeouts)

import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  Image as ImageIcon,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import { timeAgo } from './golfUtils';
import { compressPhotoForFirestore } from './trashTalkUtils';

const AUTO_ALERT_STYLES = {
  ace: 'bg-amber-50 border-amber-300',
  eagle: 'bg-amber-50/80 border-amber-300',
  birdie: 'bg-emerald-50/70 border-emerald-200',
  closeout: 'bg-red-50/70 border-red-200',
  blowup: 'bg-stone-100/90 border-stone-300'
};

const AUTO_BADGE_STYLES = {
  ace: 'bg-amber-500 text-white',
  eagle: 'bg-amber-600 text-white',
  birdie: 'bg-emerald-700 text-white',
  closeout: 'bg-red-700 text-white',
  blowup: 'bg-stone-700 text-white'
};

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
  const [photoDraft, setPhotoDraft] = useState(null); // { dataUrl, sizeKB }
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scope, setScope] = useState('round'); // 'round' | 'event'
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const fileInputRef = useRef(null);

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

  const tripPhotos = useMemo(() => {
    return eventTrashTalk.filter(
      (m) =>
        typeof m.photoDataUrl === 'string' &&
        /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(m.photoDataUrl)
    );
  }, [eventTrashTalk]);

  const myTeam = playingAsPlayer?.teamId ? teamsById[playingAsPlayer.teamId] : null;

  const handlePhotoSelect = async (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    setPhotoError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressPhotoForFirestore(file, 960);
      setPhotoDraft(compressed);
    } catch (err) {
      setPhotoError(err?.message || 'Could not process photo.');
    } finally {
      setPhotoBusy(false);
      if (inputEl) inputEl.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanBody = body.trim();
    if ((!cleanBody && !photoDraft) || submitting || !playingAsPlayer || typeof onPostMessage !== 'function') {
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onPostMessage({
        body: cleanBody,
        photoDataUrl: photoDraft?.dataUrl || null,
        roundId: activeRound?.id || null,
        roundName: activeRound?.name || ''
      });
      if (ok) {
        setBody('');
        setPhotoDraft(null);
        setPhotoError('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openLightboxForMessage = (msgId) => {
    const idx = tripPhotos.findIndex((p) => p.id === msgId);
    if (idx >= 0) setLightboxIdx(idx);
  };

  if (isSpectator && eventTrashTalk.length === 0) {
    return null;
  }

  const activeLightboxPhoto =
    lightboxIdx !== null && tripPhotos[lightboxIdx] ? tripPhotos[lightboxIdx] : null;

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl ${theme.softBg50} border ${theme.softBorder} flex items-center justify-center ${theme.primaryText} shrink-0`}
          >
            <Flame className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
              <span>Trash Talk &amp; Course Feed</span>
              {visibleMessages.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 tabular-nums">
                  {visibleMessages.length}
                </span>
              )}
            </h2>
            <p className="text-[11px] text-stone-500 truncate">
              {activeRound?.name
                ? `${activeRound.name} · Live chatter, photo drops & auto scoring alerts`
                : 'Live chatter, photo drops & auto scoring alerts'}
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

      {/* Trip Photo Highlight Reel */}
      {tripPhotos.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-stone-500 inline-flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5" />
              Trip Highlight Reel ({tripPhotos.length})
            </span>
            <span className="text-[10px] text-stone-400">Tap any photo to expand</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tripPhotos.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-stone-200 shrink-0 group focus:outline-none focus:ring-2 focus:ring-stone-400"
                title={p.body || `Photo by ${p.senderName}`}
              >
                <img
                  src={p.photoDataUrl}
                  alt={p.body || `Course photo by ${p.senderName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1 py-0.5 text-[9px] font-semibold text-white truncate text-left">
                  {(p.senderName || '').split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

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

            {photoDraft && (
              <div className="relative inline-block">
                <img
                  src={photoDraft.dataUrl}
                  alt="Photo preview"
                  referrerPolicy="no-referrer"
                  className="h-24 w-auto max-w-[180px] rounded-lg object-cover border border-stone-300 shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDraft(null)}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-stone-900 text-white flex items-center justify-center shadow hover:bg-red-700"
                  aria-label="Remove photo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {photoError && (
              <div className="text-[11px] font-semibold text-red-700">{photoError}</div>
            )}

            <div className="flex items-center gap-2">
              <label
                className={`p-2 rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 transition-colors shrink-0 cursor-pointer inline-flex items-center justify-center ${
                  photoBusy || submitting ? 'opacity-40 pointer-events-none' : ''
                }`}
                title="Drop a photo from the course"
                aria-label="Drop a photo from the course"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={photoBusy || submitting}
                  onChange={handlePhotoSelect}
                  className="sr-only"
                  aria-label="Attach course photo"
                />
                <Camera className={`w-4 h-4 ${photoBusy ? 'animate-pulse' : ''}`} />
              </label>
              <input
                type="text"
                maxLength={240}
                placeholder={
                  photoDraft
                    ? 'Add a caption (optional)...'
                    : `Talk some trash for ${activeRound?.name || 'the round'}...`
                }
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-label="Trash talk message"
                className={`flex-1 min-w-0 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 ${theme.primaryFocusRing}`}
              />
              <button
                type="submit"
                disabled={submitting || photoBusy || (!body.trim() && !photoDraft)}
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
              Select your player profile to post trash talk or drop course photos.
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
          Quiet on the course so far — stir the pot or drop a tee-box photo!
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
          {visibleMessages.map((msg) => {
            const msgTeam = msg.teamId ? teamsById[msg.teamId] : null;
            const dotColor = msg.teamColor || msgTeam?.color || '#8B1E24';
            const teamLabel = msg.teamName || msgTeam?.name || '';
            const isAuto = Boolean(msg.isAuto);
            const hasPhoto =
              typeof msg.photoDataUrl === 'string' && msg.photoDataUrl.startsWith('data:image/');
            const isOwn =
              !isAuto &&
              ((currentUid && msg.authorUid === currentUid) ||
                (playingAsPlayer?.playerId && msg.playerId === playingAsPlayer.playerId));
            const allowDelete = !isSpectator && (canModerate || isOwn);

            const cardClass = isAuto
              ? AUTO_ALERT_STYLES[msg.alertType] || 'bg-amber-50/70 border-amber-200'
              : 'bg-[#FBF9F2] border-stone-200/80';
            const badgeClass =
              AUTO_BADGE_STYLES[msg.alertType] || 'bg-stone-800 text-white';

            return (
              <div
                key={msg.id}
                className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${cardClass}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    {isAuto ? (
                      <>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded ${badgeClass}`}
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {msg.alertBadge || 'Live Alert'}
                        </span>
                        {msg.senderName && (
                          <span className="font-bold text-stone-900">{msg.senderName}</span>
                        )}
                      </>
                    ) : (
                      <>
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
                      </>
                    )}
                    {scope === 'event' && msg.roundName && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/80 border border-stone-200 text-stone-500">
                        {msg.roundName}
                      </span>
                    )}
                    <span className="text-[10px] text-stone-400">
                      {timeAgo(msg.createdAt)}
                    </span>
                  </div>

                  {msg.body && (
                    <p className="text-xs sm:text-sm text-stone-800 mt-1 leading-relaxed break-words">
                      {msg.body}
                    </p>
                  )}

                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={() => openLightboxForMessage(msg.id)}
                      className="mt-2 block rounded-xl overflow-hidden border border-stone-200 max-w-xs hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-stone-400"
                    >
                      <img
                        src={msg.photoDataUrl}
                        alt={msg.body || `Photo by ${msg.senderName}`}
                        referrerPolicy="no-referrer"
                        className="max-h-56 w-auto object-cover"
                      />
                    </button>
                  )}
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

      {/* Full-Screen Photo Lightbox */}
      {activeLightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative max-w-2xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold truncate">{activeLightboxPhoto.senderName}</span>
                {activeLightboxPhoto.roundName && (
                  <span className="text-white/60">· {activeLightboxPhoto.roundName}</span>
                )}
                <span className="text-white/50">
                  ({lightboxIdx + 1} / {tripPhotos.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close photo viewer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-full flex items-center justify-center">
              {tripPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((prev) => (prev - 1 + tripPhotos.length) % tripPhotos.length)
                  }
                  className="absolute left-2 z-10 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activeLightboxPhoto.photoDataUrl}
                alt={activeLightboxPhoto.body || 'Course photo'}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
              />

              {tripPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIdx((prev) => (prev + 1) % tripPhotos.length)}
                  className="absolute right-2 z-10 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {activeLightboxPhoto.body && (
              <p className="text-sm text-white/90 text-center max-w-lg px-2">
                {activeLightboxPhoto.body}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

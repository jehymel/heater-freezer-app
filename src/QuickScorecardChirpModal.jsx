// src/QuickScorecardChirpModal.jsx
// Lightweight on-course bottom sheet for dropping a Photo or quick Trash Talk message
// directly from the Scorecard without leaving the current hole.

import React, { useRef, useState } from 'react';
import { Camera, Flame, Loader2, Send, UserCheck, X } from 'lucide-react';
import { compressPhotoForFirestore } from './trashTalkUtils';

const QUICK_CHIRPS = [
  'Dart on the green!',
  'Found the pine straw...',
  'Press is ON!',
  'Beverage cart sighting!',
  'Put it on the board!'
];

export default function QuickScorecardChirpModal({
  isOpen,
  onClose,
  theme,
  playingAsPlayer,
  onRequestPickPlayer,
  onPostTrashTalk,
  currentHoleNumber,
  activeRoundId,
  activeRoundName,
  isOnline = true
}) {
  const [body, setBody] = useState('');
  const [tagHole, setTagHole] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const canPost = Boolean(playingAsPlayer?.playerId);
  const hasContent = Boolean(body.trim() || photoDataUrl);

  const handlePhotoChange = async (e) => {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressPhotoForFirestore(file);
      const nextDataUrl =
        typeof compressed === 'string' ? compressed : compressed?.dataUrl || null;
      if (!nextDataUrl) {
        throw new Error('Could not process that photo.');
      }
      setPhotoDataUrl(nextDataUrl);
    } catch (err) {
      setPhotoError(err?.message || 'Could not process that photo.');
    } finally {
      setPhotoBusy(false);
      if (inputEl) inputEl.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canPost || !hasContent || submitting || photoBusy) return;
    const rawText = body.trim();
    const holePrefix = tagHole && currentHoleNumber ? `[Hole ${currentHoleNumber}] ` : '';
    const finalText = rawText
      ? rawText.startsWith(`[Hole ${currentHoleNumber}]`)
        ? rawText
        : `${holePrefix}${rawText}`
      : holePrefix
      ? `${holePrefix.trim()} photo drop`
      : '';

    setSubmitting(true);
    try {
      const ok = await onPostTrashTalk?.({
        body: finalText,
        photoDataUrl,
        roundId: activeRoundId,
        roundName: activeRoundName
      });
      if (ok !== false) {
        setBody('');
        setPhotoDataUrl(null);
        setPhotoError('');
        onClose?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`${theme.headerBg} text-white px-4 py-3.5 flex items-center justify-between`}>
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight">Quick Photo / Trash Talk</div>
              <div className="text-[11px] text-white/75 truncate">
                {activeRoundName ? `${activeRoundName} · ` : ''}Hole {currentHoleNumber} · Posts to Board
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close quick chirp"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {!isOnline && (
            <div className="text-[11px] font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3 py-2">
              You&apos;re offline — your post will queue locally and appear on the Board once signal returns.
            </div>
          )}

          {!canPost ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center space-y-2.5">
              <p className="text-xs font-semibold text-amber-950">
                Select your golfer profile to drop a photo or post trash talk from the course.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onRequestPickPlayer?.();
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white shadow-xs`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Select Golfer Profile
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {/* Posting as + Hole tag toggle */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-stone-500">
                  Posting as <strong className="text-stone-900">{playingAsPlayer.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setTagHole((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    tagHole
                      ? `${theme.softBg} ${theme.softText} ${theme.softBorder}`
                      : 'bg-stone-100 text-stone-500 border-stone-200'
                  }`}
                >
                  {tagHole ? `✓ Tag Hole #${currentHoleNumber}` : `+ Tag Hole #${currentHoleNumber}`}
                </button>
              </div>

              {/* Quick 1-tap chirps */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {QUICK_CHIRPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setBody((prev) => (prev ? `${prev.trim()} ${chip}` : chip))}
                    className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Message input */}
              <textarea
                rows={2}
                maxLength={280}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={`Drop a chirp or caption from Hole ${currentHoleNumber}...`}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
              />

              {/* Photo preview */}
              {photoDataUrl && (
                <div className="relative inline-block">
                  <img
                    src={photoDataUrl}
                    alt="Course photo preview"
                    className="h-28 max-w-full rounded-xl object-cover border border-stone-200 shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(null)}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-stone-900 text-white flex items-center justify-center shadow"
                    aria-label="Remove photo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {photoError && (
                <p className="text-xs font-semibold text-red-600">{photoError}</p>
              )}

              {/* Actions row */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <label
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 transition-colors cursor-pointer select-none ${
                    photoBusy || submitting ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    disabled={photoBusy || submitting}
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                  {photoBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                  {photoBusy ? 'Processing...' : photoDataUrl ? 'Change Photo' : 'Snap / Add Photo'}
                </label>

                <button
                  type="submit"
                  disabled={!hasContent || submitting || photoBusy}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold ${theme.headerBg} text-white shadow-sm hover:opacity-95 disabled:opacity-40 transition-all`}
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Post to Board
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

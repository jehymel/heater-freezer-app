// src/handicapCheckInUtils.js
// Pure helpers for pre-trip Quick Player GHIN Handicap Check-In:
// validation, GHIN # sanitization, atomic roster state transitions, and summary counts.

export const MIN_HANDICAP_INDEX = -10.0;
export const MAX_HANDICAP_INDEX = 54.0;

export function sanitizeGhinNumber(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .trim()
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 16);
}

export function parseHandicapIndex(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  if (num < MIN_HANDICAP_INDEX || num > MAX_HANDICAP_INDEX) return null;
  const rounded = Math.round(num * 10) / 10;
  return rounded === 0 ? 0 : rounded;
}

export function formatHandicapIndex(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(1);
}

/**
 * Applies a player's pre-trip check-in action to an event roster array.
 * - mode === 'confirm' (or proposedHandicap matches current): immediately marks 'verified'
 * - mode === 'update' with a different index: queues pendingHandicap without altering live handicap
 */
export function applyPlayerCheckInToRoster(
  roster = [],
  { playerId, mode = 'confirm', proposedHandicap, ghinNumber, now = Date.now() }
) {
  const list = Array.isArray(roster) ? roster : [];
  const idx = list.findIndex((r) => r.playerId === playerId);
  if (idx === -1) {
    return { error: 'Player not found on this event roster.' };
  }

  const current = list[idx];
  const currentHcp = parseHandicapIndex(current.handicap) ?? 0;
  const hasGhinArg = ghinNumber !== undefined;
  const cleanGhin = hasGhinArg
    ? sanitizeGhinNumber(ghinNumber)
    : sanitizeGhinNumber(current.ghinNumber);

  if (mode === 'confirm') {
    const updatedEntry = {
      ...current,
      ghinNumber: cleanGhin,
      checkInStatus: 'verified',
      pendingHandicap: null,
      pendingGhinNumber: null,
      handicapVerifiedAt: now,
      checkInSubmittedAt: now
    };
    const nextRoster = list.map((r, i) => (i === idx ? updatedEntry : r));
    return { nextRoster, status: 'verified', changed: false, updatedEntry };
  }

  const parsedHcp = parseHandicapIndex(proposedHandicap);
  if (parsedHcp === null) {
    return {
      error: `Enter a valid GHIN Handicap Index between ${MIN_HANDICAP_INDEX.toFixed(1)} and ${MAX_HANDICAP_INDEX.toFixed(1)}.`
    };
  }

  // No change to index: verify immediately instead of queuing an unnecessary approval
  if (Math.abs(parsedHcp - currentHcp) < 0.001) {
    const updatedEntry = {
      ...current,
      ghinNumber: cleanGhin,
      checkInStatus: 'verified',
      pendingHandicap: null,
      pendingGhinNumber: null,
      handicapVerifiedAt: now,
      checkInSubmittedAt: now
    };
    const nextRoster = list.map((r, i) => (i === idx ? updatedEntry : r));
    return { nextRoster, status: 'verified', changed: false, updatedEntry };
  }

  const updatedEntry = {
    ...current,
    checkInStatus: 'pending',
    pendingHandicap: parsedHcp,
    pendingGhinNumber: cleanGhin,
    checkInSubmittedAt: now
  };
  const nextRoster = list.map((r, i) => (i === idx ? updatedEntry : r));
  return { nextRoster, status: 'pending', changed: true, updatedEntry };
}

export function applyApproveCheckInToRoster(roster = [], playerId, now = Date.now()) {
  const list = Array.isArray(roster) ? roster : [];
  let approvedEntry = null;
  const nextRoster = list.map((entry) => {
    if (entry.playerId !== playerId) return entry;
    if (entry.checkInStatus !== 'pending' || entry.pendingHandicap === null || entry.pendingHandicap === undefined) {
      return entry;
    }
    const nextHcp = parseHandicapIndex(entry.pendingHandicap);
    if (nextHcp === null) return entry;
    const nextGhin =
      entry.pendingGhinNumber !== undefined && entry.pendingGhinNumber !== null
        ? sanitizeGhinNumber(entry.pendingGhinNumber)
        : sanitizeGhinNumber(entry.ghinNumber);

    approvedEntry = {
      ...entry,
      handicap: nextHcp,
      ghinNumber: nextGhin,
      checkInStatus: 'verified',
      pendingHandicap: null,
      pendingGhinNumber: null,
      handicapVerifiedAt: now
    };
    return approvedEntry;
  });

  return { nextRoster, approvedEntry };
}

export function applyApproveAllCheckInsToRoster(roster = [], now = Date.now()) {
  const list = Array.isArray(roster) ? roster : [];
  const approvedEntries = [];
  const nextRoster = list.map((entry) => {
    if (entry.checkInStatus !== 'pending' || entry.pendingHandicap === null || entry.pendingHandicap === undefined) {
      return entry;
    }
    const nextHcp = parseHandicapIndex(entry.pendingHandicap);
    if (nextHcp === null) return entry;
    const nextGhin =
      entry.pendingGhinNumber !== undefined && entry.pendingGhinNumber !== null
        ? sanitizeGhinNumber(entry.pendingGhinNumber)
        : sanitizeGhinNumber(entry.ghinNumber);

    const updated = {
      ...entry,
      handicap: nextHcp,
      ghinNumber: nextGhin,
      checkInStatus: 'verified',
      pendingHandicap: null,
      pendingGhinNumber: null,
      handicapVerifiedAt: now
    };
    approvedEntries.push(updated);
    return updated;
  });

  return { nextRoster, approvedEntries };
}

export function applyRejectCheckInToRoster(roster = [], playerId) {
  const list = Array.isArray(roster) ? roster : [];
  let rejectedEntry = null;
  const nextRoster = list.map((entry) => {
    if (entry.playerId !== playerId) return entry;
    rejectedEntry = {
      ...entry,
      checkInStatus: null,
      pendingHandicap: null,
      pendingGhinNumber: null,
      checkInSubmittedAt: null
    };
    return rejectedEntry;
  });

  return { nextRoster, rejectedEntry };
}

export function summarizeCheckInRoster(roster = []) {
  const list = Array.isArray(roster) ? roster : [];
  let verifiedCount = 0;
  let pendingCount = 0;
  let unverifiedCount = 0;

  for (const entry of list) {
    if (entry.checkInStatus === 'verified') {
      verifiedCount += 1;
    } else if (entry.checkInStatus === 'pending') {
      pendingCount += 1;
    } else {
      unverifiedCount += 1;
    }
  }

  return {
    totalCount: list.length,
    verifiedCount,
    pendingCount,
    unverifiedCount
  };
}

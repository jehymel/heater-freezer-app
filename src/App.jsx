import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import heaterCrestRed from './assets/images/heater_crest_red_1796444424420.jpg';
import {
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  runTransaction,
  query,
  where,
  getDocs
} from 'firebase/firestore';
import {
  Trophy,
  ClipboardList,
  Settings,
  ChevronRight,
  Copy,
  Flag,
  Shield,
  CheckCircle2,
  AlertCircle,
  Flame,
  Snowflake,
  Radio,
  Share2,
  UserCheck,
  MapPin,
  Calendar,
  Camera,
  ExternalLink,
  Eye,
  WifiOff,
  Crown,
  Lock,
  Unlock,
  BookOpen,
  Trash2
} from 'lucide-react';
import { auth, db, publicCol, publicDoc, userPrefDoc } from './firebase';
import RoundMatches from './RoundMatches';
import ChampionshipBoard from './ChampionshipBoard';
import ScorecardTab from './ScorecardTab';
import SetupTab from './SetupTab';
import HistoryTab from './HistoryTab';
import AppModals from './AppModals';
import SpectatorMessageBoard from './SpectatorMessageBoard';
import TrashTalkBoard from './TrashTalkBoard';
import RoundAwards from './RoundAwards';
import PWAInstallButton from './PWAInstallButton';
import {
  applyApproveAllCheckInsToRoster,
  applyApproveCheckInToRoster,
  applyPlayerCheckInToRoster,
  applyRejectCheckInToRoster,
  formatHandicapIndex,
  sanitizeGhinNumber
} from './handicapCheckInUtils';
import {
  ROUND_FORMATS as MATCH_FORMATS,
  calculateCourseHandicap,
  getFormatById,
  getScrambleTeamHandicap,
  getTeamFormatHandicap,
  getStrokesForHole,
  summarizeEventChampionships,
  summarizeRound
} from './formats';
import { buildHoleAutoAlert, buildCloseoutAutoAlert } from './trashTalkUtils';
import { useKeepAwake } from './useKeepAwake';
import { dispatchEventPush } from './useWebPush';
import {
  EVENT_THEMES,
  getEventTheme,
  ROUND_FORMATS,
  TEAM_COLOR_PALETTE,
  DEFAULT_PAR72_HOLES,
  buildSeedData
} from './seedData';
import {
  formatToPar,
  formatMatchPts,
  getScoreTerm,
  getHoleScoreFromMap,
  calculatePlayerRoundStats,
  generateJoinCode,
  timeAgo,
  EventTypeBadge,
  SCORECARD_HELPERS
} from './golfUtils';

function resolveCourseForRound(course, teeId) {
  if (!course) {
    return {
      id: 'default',
      name: 'Standard Par 72',
      tees: 'Member Tees',
      parTotal: 72,
      rating: '',
      slope: '',
      holes: DEFAULT_PAR72_HOLES
    };
  }
  const teeBoxes = Array.isArray(course.teeBoxes) ? course.teeBoxes : [];
  const selectedTee = teeBoxes.find((t) => t.id === teeId) || teeBoxes[0] || null;
  if (!selectedTee) {
    const holes = course.holes || DEFAULT_PAR72_HOLES;
    const parTotal =
      Number(course.parTotal) || holes.reduce((s, h) => s + (Number(h?.par) || 4), 0);
    return { ...course, parTotal, holes };
  }

  const baseHoles =
    selectedTee.usesWomensCard && Array.isArray(course.womensHoles) && course.womensHoles.length === 18
      ? course.womensHoles
      : course.holes || DEFAULT_PAR72_HOLES;

  const holeYardages = selectedTee.holeYardages || [];
  const resolvedHoles = baseHoles.map((h, idx) => ({
    ...h,
    yardage: Number(holeYardages[idx]) > 0 ? Number(holeYardages[idx]) : h.yardage ?? null
  }));
  const parTotal = resolvedHoles.reduce((s, h) => s + (Number(h?.par) || 4), 0);

  const resolvedRating =
    selectedTee.rating !== '' && selectedTee.rating !== null && selectedTee.rating !== undefined
      ? selectedTee.rating
      : course.rating ?? '';
  const resolvedSlope =
    selectedTee.slope !== '' && selectedTee.slope !== null && selectedTee.slope !== undefined
      ? selectedTee.slope
      : course.slope ?? '';

  return {
    ...course,
    tees: selectedTee.label || selectedTee.name || course.tees,
    rating: resolvedRating,
    slope: resolvedSlope,
    parTotal,
    holes: resolvedHoles
  };
}

export default function App() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return { isSpectator: false, code: '', eventId: '' };
    const params = new URLSearchParams(window.location.search);
    const spec = params.get('spectator');
    return {
      isSpectator: spec === '1' || spec === 'true',
      code: (params.get('code') || '').trim().toUpperCase(),
      eventId: (params.get('event') || '').trim()
    };
  }, []);
  const isSpectator = urlParams.isSpectator;
  const appliedUrlEventRef = useRef(false);
  const appliedDefaultPinAtRef = useRef(0);
  const appMountTimeRef = useRef(Date.now());

  const getLastManualEventAt = () => {
    if (typeof window === 'undefined') return 0;
    try {
      return Number(window.localStorage.getItem('hf_last_manual_event_at') || 0);
    } catch {
      return 0;
    }
  };

  const markManualEventSelection = () => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('hf_last_manual_event_at', String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('connecting');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [offlineSavedCount, setOfflineSavedCount] = useState(0);
  const [loadingData, setLoadingData] = useState(true);
  const seedingRef = useRef(false);

  const [masterPlayers, setMasterPlayers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [events, setEvents] = useState([]);
  const [scoresMap, setScoresMap] = useState({});
  const [historicalScoresMap, setHistoricalScoresMap] = useState({});
  const historicalScoresLoadedRef = useRef(false);
  const [activities, setActivities] = useState([]);
  const [spectatorMessages, setSpectatorMessages] = useState([]);
  const [userPrefs, setUserPrefs] = useState({
    playingAsByEvent: {},
    lastEventId: null,
    entryMode: 'group'
  });
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const autoPromptedEventsRef = useRef(new Set());

  const [optimisticScores, setOptimisticScores] = useState({});
  const optimisticScoresRef = useRef({});
  const [pendingDebouncedCount, setPendingDebouncedCount] = useState(0);
  const pendingScoreWritesRef = useRef({});
  const writeSeqRef = useRef(0);
  const holeSeqRef = useRef({});
  const clientSessionIdRef = useRef(
    `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
  const prevEventScoresSnapRef = useRef({ eventId: null, initialized: false, docs: {} });
  const [remoteHoleEdits, setRemoteHoleEdits] = useState({});
  const [recentRemoteBanner, setRecentRemoteBanner] = useState(null);
  const remoteBannerTimerRef = useRef(null);
  const remoteEditsPruneTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const activeEventRef = useRef(null);
  const scoresByRoundIdRef = useRef({});
  const autoAlertTimersRef = useRef({});

  const flushAllPendingScoreWrites = useCallback(() => {
    const entries = Object.entries(pendingScoreWritesRef.current);
    if (entries.length === 0) return;
    pendingScoreWritesRef.current = {};
    setPendingDebouncedCount(0);
    entries.forEach(([, entry]) => {
      if (entry.timerId) clearTimeout(entry.timerId);
      entry.flush();
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushAllPendingScoreWrites();
      }
    };
    const handlePageHide = () => {
      flushAllPendingScoreWrites();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      flushAllPendingScoreWrites();
      Object.values(autoAlertTimersRef.current).forEach((t) => clearTimeout(t));
      if (remoteBannerTimerRef.current) clearTimeout(remoteBannerTimerRef.current);
      if (remoteEditsPruneTimerRef.current) clearTimeout(remoteEditsPruneTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [flushAllPendingScoreWrites]);

  const [activeEventId, setActiveEventId] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem('hf_last_event_id') || null;
    } catch {
      return null;
    }
  });
  const [activeRoundId, setActiveRoundId] = useState(null);
  const [activeTab, setActiveTab] = useState('leaderboard'); // 'leaderboard' | 'matches' | 'scorecard' | 'setup'
  const [setupSubTab, setSetupSubTab] = useState('events');

  const [activeHoleIdx, setActiveHoleIdx] = useState(0);
  const [scorecardFilter, setScorecardFilter] = useState('myGroup');
  const [selectedMatchGroup, setSelectedMatchGroup] = useState(null);

  const [modalPlayerId, setModalPlayerId] = useState(null);
  const [showPlayingAsModal, setShowPlayingAsModal] = useState(false);
  const [showEventSwitcherModal, setShowEventSwitcherModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showPlayerGuideModal, setShowPlayerGuideModal] = useState(false);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [toast, setToast] = useState(null);
  const [mobileHeaderCompact, setMobileHeaderCompact] = useState(false);
  const [isMobileKeyboardOpen, setIsMobileKeyboardOpen] = useState(false);
  const mobileNavRef = useRef(null);

  const [commissionerUnlocked, setCommissionerUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [confirmClearUpdates, setConfirmClearUpdates] = useState(false);
  const [clearingUpdates, setClearingUpdates] = useState(false);

  const [newMasterPlayerName, setNewMasterPlayerName] = useState('');
  const [newMasterPlayerHcp, setNewMasterPlayerHcp] = useState('12');
  const [newMasterPlayerNick, setNewMasterPlayerNick] = useState('');

  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseTees, setNewCourseTees] = useState('White Tees');
  const [editingCourseId, setEditingCourseId] = useState(null);

  const [createEventForm, setCreateEventForm] = useState({
    name: 'The Heater 2027',
    year: new Date().getFullYear() + 1,
    eventType: 'heater',
    roundsCount: 3,
    teamMode: 'teams',
    cloneFromId: ''
  });

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 2800);
  }, []);

  const { keepAwake, toggleKeepAwake } = useKeepAwake({ onFeedback: showToast });

  // 0. Network Online / Offline Detection for Dead-Zone Protection
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Back online — syncing any saved scores');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Offline mode — scores will save locally and sync automatically', 'info');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (isOnline && !hasPendingWrites) {
      setOfflineSavedCount(0);
    }
  }, [isOnline, hasPendingWrites]);

  // Compact the mobile sticky header after scrolling down to reclaim vertical space on phones
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      const y = window.scrollY || 0;
      setMobileHeaderCompact((prev) => {
        if (!prev && y > 64) return true;
        if (prev && y < 20) return false;
        return prev;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileHeaderCompact(false);
  }, [activeTab]);

  // Prevent iOS Safari / Standalone PWA from stranding `position: fixed; bottom: 0` nav mid-screen
  // after opening/closing the virtual keyboard, returning from the camera sheet, or resuming the app.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const NON_KEYBOARD_INPUT_TYPES = new Set([
      'checkbox',
      'radio',
      'file',
      'range',
      'button',
      'submit',
      'reset',
      'color',
      'hidden',
      'image'
    ]);

    const isEditableElement = (el) => {
      if (!el || el === document.body || el === document.documentElement) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return !el.disabled && !el.readOnly;
      if (tag === 'INPUT') {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        return !NON_KEYBOARD_INPUT_TYPES.has(type) && !el.disabled && !el.readOnly;
      }
      return Boolean(el.isContentEditable);
    };

    const isMobileViewport = () => window.innerWidth < 640;

    let closeTimer = null;
    let touchTimer = null;
    let reanchorTimers = [];

    const clearReanchorTimers = () => {
      reanchorTimers.forEach((id) => clearTimeout(id));
      reanchorTimers = [];
    };

    const isNavDrifted = () => {
      const nav = mobileNavRef.current;
      if (!nav) return false;
      const vv = window.visualViewport;
      const isZoomed = vv && vv.scale > 1.05;
      if (isZoomed) return false;
      const rect = nav.getBoundingClientRect();
      if (rect.height <= 0) return false;
      const targetBottom = vv ? Math.round(vv.height + vv.offsetTop) : window.innerHeight;
      return (
        Math.abs(rect.bottom - window.innerHeight) > 8 ||
        Math.abs(rect.bottom - targetBottom) > 8
      );
    };

    const forceReanchorNav = () => {
      if (!isMobileViewport()) return;
      const nav = mobileNavRef.current;
      if (!nav) return;

      const vv = window.visualViewport;
      const isZoomed = vv && vv.scale > 1.05;
      const keyboardStillUp =
        vv && !isZoomed && window.innerHeight - vv.height > 120;
      if (keyboardStillUp) return;

      // Force WebKit to drop any stale fixed compositing offset synchronously before paint
      const prevDisplay = nav.style.display;
      nav.style.display = 'none';
      void nav.offsetHeight;
      nav.style.display = prevDisplay;
      nav.style.bottom = '0px';
      nav.style.transform = 'translate3d(0, 0, 0)';

      // If WebKit's layout viewport is still stuck (nav floating >8px off the bottom edge),
      // perform an imperceptible 1px scroll nudge to snap the fixed layer back to the true bottom.
      if (!isZoomed && (isNavDrifted() || (vv && Math.abs(vv.offsetTop) > 2))) {
        const y = window.scrollY;
        window.scrollTo(0, y > 0 ? y - 1 : 1);
        window.requestAnimationFrame(() => {
          window.scrollTo(0, y);
        });
      }
    };

    const scheduleReanchor = () => {
      clearReanchorTimers();
      window.requestAnimationFrame(forceReanchorNav);
      reanchorTimers.push(setTimeout(forceReanchorNav, 160));
      reanchorTimers.push(setTimeout(forceReanchorNav, 420));
    };

    const syncKeyboardState = () => {
      if (!isMobileViewport()) {
        setIsMobileKeyboardOpen(false);
        return;
      }
      const vv = window.visualViewport;
      const isZoomed = vv && vv.scale > 1.05;
      const viewportShrunkForKeyboard =
        Boolean(vv) && !isZoomed && window.innerHeight - vv.height > 130;
      const editableFocused = isEditableElement(document.activeElement);

      if (editableFocused || viewportShrunkForKeyboard) {
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        setIsMobileKeyboardOpen(true);
      } else {
        setIsMobileKeyboardOpen((prev) => {
          if (prev) scheduleReanchor();
          return false;
        });
      }
    };

    const handleFocusIn = (e) => {
      if (!isMobileViewport()) return;
      if (isEditableElement(e.target)) {
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        setIsMobileKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      if (!isMobileViewport()) return;
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (!isEditableElement(document.activeElement)) {
          setIsMobileKeyboardOpen(false);
          scheduleReanchor();
        }
      }, 120);
    };

    const handleViewportResize = () => {
      syncKeyboardState();
      const vv = window.visualViewport;
      const isZoomed = vv && vv.scale > 1.05;
      if (!isZoomed && (!vv || window.innerHeight - vv.height < 100) && !isEditableElement(document.activeElement)) {
        scheduleReanchor();
      }
    };

    const handleViewportScroll = () => {
      if (!isMobileViewport() || isEditableElement(document.activeElement)) return;
      if (isNavDrifted()) {
        scheduleReanchor();
      }
    };

    const handleVisibilityOrResume = () => {
      if (document.visibilityState === 'hidden') return;
      syncKeyboardState();
      scheduleReanchor();
    };

    const handleTouchEnd = () => {
      if (!isMobileViewport()) return;
      if (touchTimer) clearTimeout(touchTimer);
      // Catches cases where an input inside a modal unmounted while focused (no focusout fired)
      touchTimer = setTimeout(() => {
        touchTimer = null;
        if (!isEditableElement(document.activeElement)) {
          const vv = window.visualViewport;
          const keyboardStillUp = vv && vv.scale <= 1.05 && window.innerHeight - vv.height > 130;
          if (!keyboardStillUp) {
            setIsMobileKeyboardOpen((prev) => {
              if (prev) scheduleReanchor();
              return false;
            });
            if (isNavDrifted()) {
              scheduleReanchor();
            }
          }
        }
      }, 160);
    };

    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
    document.addEventListener('visibilitychange', handleVisibilityOrResume);
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('pageshow', handleVisibilityOrResume);
    window.addEventListener('orientationchange', handleVisibilityOrResume);
    window.addEventListener('resize', handleViewportResize, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
      window.visualViewport.addEventListener('scroll', handleViewportScroll);
    }

    return () => {
      if (closeTimer) clearTimeout(closeTimer);
      if (touchTimer) clearTimeout(touchTimer);
      clearReanchorTimers();
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('focusout', handleFocusOut, true);
      document.removeEventListener('visibilitychange', handleVisibilityOrResume);
      document.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('pageshow', handleVisibilityOrResume);
      window.removeEventListener('orientationchange', handleVisibilityOrResume);
      window.removeEventListener('resize', handleViewportResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewportResize);
        window.visualViewport.removeEventListener('scroll', handleViewportScroll);
      }
    };
  }, []);

  // 1. Firebase Auth
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Firebase auth error:', err);
        setSyncStatus('error');
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // 2. Real-Time Firestore Listeners (with offline cache & pending-write tracking)
  useEffect(() => {
    if (!user) return;

    const seedIfEmpty = async () => {
      if (seedingRef.current) return;
      seedingRef.current = true;
      try {
        const seed = buildSeedData();
        const batch = writeBatch(db);
        seed.players.forEach((p) => batch.set(publicDoc('golf_players', p.id), p));
        seed.courses.forEach((c) => batch.set(publicDoc('golf_courses', c.id), c));
        seed.events.forEach((ev) => batch.set(publicDoc('golf_events', ev.id), ev));
        seed.scores.forEach((sc) => batch.set(publicDoc('golf_scores', sc.docId), sc.data));
        seed.activities.forEach((act) => batch.set(publicDoc('golf_activity', act.id), act));
        await batch.commit();
      } catch (err) {
        console.error('Auto-seed error:', err);
      }
    };

    const unsubPlayers = onSnapshot(
      publicCol('golf_players'),
      (snap) => {
        setMasterPlayers(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
        );
      },
      (err) => {
        console.error('Players listener error:', err);
        setSyncStatus('error');
      }
    );

    const unsubCourses = onSnapshot(
      publicCol('golf_courses'),
      (snap) => {
        setCourses(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
        );
      },
      (err) => {
        console.error('Courses listener error:', err);
        setSyncStatus('error');
      }
    );

    const unsubEvents = onSnapshot(
      publicCol('golf_events'),
      (snap) => {
        // Avoid seeding if the snapshot is empty only because we're offline before initial cache sync
        if (snap.empty && !snap.metadata.fromCache && !seedingRef.current) {
          seedIfEmpty();
          return;
        }
        setEvents(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.year || 0) - (a.year || 0) || (b.createdAt || 0) - (a.createdAt || 0))
        );
        setSyncStatus('live');
        setLoadingData(false);
      },
      (err) => {
        console.error('Events listener error:', err);
        setSyncStatus('error');
        setLoadingData(false);
      }
    );

    const unsubPrefs = onSnapshot(
      userPrefDoc(user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserPrefs((prev) => ({ ...prev, ...snap.data() }));
        }
        setPrefsLoaded(true);
      },
      (err) => {
        console.error('Prefs listener error:', err);
        setPrefsLoaded(true);
      }
    );

    return () => {
      unsubPlayers();
      unsubCourses();
      unsubEvents();
      unsubPrefs();
    };
  }, [user]);

  // Scope heavy live listeners (scores, activity, trash talk/photos) to ONLY the active event
  // so reads stay minimal as club history grows across seasons.
  useEffect(() => {
    if (!user || !activeEventId) return undefined;

    flushAllPendingScoreWrites();
    prevEventScoresSnapRef.current = { eventId: activeEventId, initialized: false, docs: {} };
    setRemoteHoleEdits({});
    setRecentRemoteBanner(null);

    const scoresQuery = query(
      publicCol('golf_scores'),
      where('eventId', '==', activeEventId)
    );
    const unsubScores = onSnapshot(
      scoresQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const nextMap = {};
        snap.docs.forEach((d) => {
          nextMap[d.id] = d.data();
        });
        setScoresMap(nextMap);
        setHasPendingWrites(Boolean(snap.metadata.hasPendingWrites));

        const prevState = prevEventScoresSnapRef.current;
        if (!prevState.initialized || prevState.eventId !== activeEventId) {
          prevEventScoresSnapRef.current = {
            eventId: activeEventId,
            initialized: true,
            docs: nextMap
          };
          return;
        }

        const now = Date.now();
        const detectedEdits = [];
        const roster = activeEventRef.current?.roster || [];

        snap.docChanges().forEach((change) => {
          if (change.type !== 'added' && change.type !== 'modified') return;
          if (change.doc.metadata.hasPendingWrites) return;
          const docId = change.doc.id;
          const data = change.doc.data() || {};
          if (data.updatedBySession && data.updatedBySession === clientSessionIdRef.current) {
            return;
          }
          const prevDoc = prevState.docs[docId] || {};
          for (let h = 1; h <= 18; h++) {
            const holeKey = `h${h}`;
            const nextVal = data[holeKey] ?? null;
            const prevVal = prevDoc[holeKey] ?? null;
            if (nextVal !== prevVal) {
              // Skip if this exact cell is currently being edited locally
              const localOptimistic = optimisticScoresRef.current[docId];
              if (localOptimistic && Object.prototype.hasOwnProperty.call(localOptimistic, holeKey)) {
                continue;
              }
              const rp = roster.find((p) => p.playerId === data.playerId);
              detectedEdits.push({
                key: `${data.roundId}__${data.playerId}__${holeKey}`,
                editorName: data.updatedBy || 'Another golfer',
                playerId: data.playerId,
                playerName: rp?.name || 'Golfer',
                roundId: data.roundId,
                holeNumber: h,
                score: nextVal,
                at: now
              });
            }
          }
        });

        prevEventScoresSnapRef.current = {
          eventId: activeEventId,
          initialized: true,
          docs: nextMap
        };

        if (detectedEdits.length > 0) {
          setRemoteHoleEdits((prev) => {
            const next = {};
            Object.entries(prev).forEach(([k, v]) => {
              if (v && now - v.at < 30000) next[k] = v;
            });
            detectedEdits.forEach((ed) => {
              next[ed.key] = ed;
            });
            return next;
          });
          const latest = detectedEdits[detectedEdits.length - 1];
          setRecentRemoteBanner({
            id: `${latest.key}_${now}`,
            ...latest
          });
          if (remoteBannerTimerRef.current) clearTimeout(remoteBannerTimerRef.current);
          remoteBannerTimerRef.current = setTimeout(() => {
            setRecentRemoteBanner((curr) => (curr && now === curr.at ? null : curr));
          }, 6500);
          if (remoteEditsPruneTimerRef.current) clearTimeout(remoteEditsPruneTimerRef.current);
          remoteEditsPruneTimerRef.current = setTimeout(() => {
            setRemoteHoleEdits((prev) => {
              const cutoff = Date.now() - 20000;
              let changed = false;
              const next = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (v && v.at > cutoff) {
                  next[k] = v;
                } else {
                  changed = true;
                }
              });
              return changed ? next : prev;
            });
          }, 20500);
        }
      },
      (err) => console.error('Scores listener error:', err)
    );

    const activityQuery = query(
      publicCol('golf_activity'),
      where('eventId', '==', activeEventId)
    );
    const unsubActivity = onSnapshot(
      activityQuery,
      (snap) => {
        setActivities(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        );
      },
      (err) => console.error('Activity listener error:', err)
    );

    const messagesQuery = query(
      publicCol('golf_messages'),
      where('eventId', '==', activeEventId)
    );
    const unsubMessages = onSnapshot(
      messagesQuery,
      (snap) => {
        setSpectatorMessages(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        );
      },
      (err) => console.error('Messages listener error:', err)
    );

    return () => {
      unsubScores();
      unsubActivity();
      unsubMessages();
    };
  }, [user, activeEventId, flushAllPendingScoreWrites]);

  // Load multi-event historical scores on-demand only when opening History / Profile stats
  useEffect(() => {
    if (!user) return;
    if (activeTab !== 'history' && !showPlayingAsModal) return;
    if (historicalScoresLoadedRef.current) return;
    historicalScoresLoadedRef.current = true;
    getDocs(publicCol('golf_scores'))
      .then((snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data();
        });
        setHistoricalScoresMap(map);
      })
      .catch((err) => {
        historicalScoresLoadedRef.current = false;
        console.error('Historical scores load error:', err);
      });
  }, [user, activeTab, showPlayingAsModal]);

  const playableEvents = useMemo(
    () => events.filter((e) => !e.isHistorical),
    [events]
  );

  useEffect(() => {
    const candidates = playableEvents.length > 0 ? playableEvents : events;
    if (!candidates.length) return;

    // 1. Explicit invite link (?code= or ?event=) always wins on initial load
    if (!appliedUrlEventRef.current && (urlParams.code || urlParams.eventId)) {
      const matched = candidates.find(
        (e) =>
          (urlParams.code && (e.joinCode || '').toUpperCase() === urlParams.code) ||
          (urlParams.eventId && e.id === urlParams.eventId)
      );
      if (matched) {
        appliedUrlEventRef.current = true;
        appliedDefaultPinAtRef.current = Number.MAX_SAFE_INTEGER;
        markManualEventSelection();
        if (activeEventId !== matched.id) {
          setActiveEventId(matched.id);
        }
        return;
      }
    }

    // 2. Commissioner-pinned Default Event ensures Home Screen PWA launches land on the active tournament
    //    and auto-switches devices that previously fell back to another event before the pin was set
    const defaultEv = candidates.find((e) => e.isDefault);
    if (defaultEv) {
      const pinnedAt = Number(defaultEv.defaultPinnedAt || 1);
      if (pinnedAt > appliedDefaultPinAtRef.current) {
        appliedDefaultPinAtRef.current = pinnedAt;
        const hasValidActive = Boolean(activeEventId && candidates.some((e) => e.id === activeEventId));
        const isStartupWindow = Date.now() - appMountTimeRef.current < 15000;
        const lastManualAt = getLastManualEventAt();
        if (!hasValidActive || (isStartupWindow && pinnedAt > lastManualAt)) {
          if (activeEventId !== defaultEv.id) {
            setActiveEventId(defaultEv.id);
            setActiveRoundId(null);
          }
          return;
        }
      }
    }

    // 3. Keep currently selected valid event
    if (activeEventId && candidates.some((e) => e.id === activeEventId)) return;

    // 4. Saved preference from Firestore (avoid landing on a completed event if an active one exists)
    const savedId = userPrefs.lastEventId;
    const savedEv = savedId ? candidates.find((e) => e.id === savedId) : null;
    const hasActiveCandidate = candidates.some((e) => e.status === 'active');
    if (savedEv && (!hasActiveCandidate || savedEv.status === 'active')) {
      setActiveEventId(savedEv.id);
      return;
    }

    // 5. Smart fallback when no Default Event is pinned yet:
    //    prefer an active event with a live round (most recently updated), then most recently updated active event
    const byRecency = (a, b) =>
      (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    const activeEvents = candidates.filter((e) => e.status === 'active');
    const liveActive = activeEvents
      .filter((e) => (e.rounds || []).some((r) => r.status === 'live'))
      .sort(byRecency)[0];
    const freshestActive = [...activeEvents].sort(byRecency)[0];
    const fallbackEv = defaultEv || liveActive || freshestActive || candidates[0];
    setActiveEventId(fallbackEv.id);
  }, [playableEvents, events, activeEventId, userPrefs.lastEventId, urlParams.code, urlParams.eventId]);

  useEffect(() => {
    if (!activeEventId || isSpectator || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('hf_last_event_id', activeEventId);
    } catch {
      // ignore storage errors (e.g., Safari Private Mode)
    }
  }, [activeEventId, isSpectator]);

  useEffect(() => {
    if (
      isSpectator &&
      activeTab !== 'leaderboard' &&
      activeTab !== 'matches' &&
      activeTab !== 'history'
    ) {
      setActiveTab('leaderboard');
    }
  }, [isSpectator, activeTab]);

  const activeEvent = useMemo(
    () =>
      playableEvents.find((e) => e.id === activeEventId) ||
      playableEvents[0] ||
      events[0] ||
      null,
    [playableEvents, events, activeEventId]
  );

  const useCourseHandicap = activeEvent?.useCourseHandicap !== false;

  useEffect(() => {
    if (!activeEvent?.rounds?.length) return;
    if (activeRoundId && activeEvent.rounds.some((r) => r.id === activeRoundId)) return;
    const liveRound = activeEvent.rounds.find((r) => r.status === 'live') || activeEvent.rounds[0];
    setActiveRoundId(liveRound.id);
  }, [activeEvent, activeRoundId]);

  const activeRound = useMemo(() => {
    if (!activeEvent?.rounds?.length) return null;
    return activeEvent.rounds.find((r) => r.id === activeRoundId) || activeEvent.rounds[0];
  }, [activeEvent, activeRoundId]);

  const liveRound = useMemo(() => {
    if (!activeEvent?.rounds?.length) return null;
    return activeEvent.rounds.find((r) => r.status === 'live') || null;
  }, [activeEvent]);

  const canEditActiveRoundScores = !isSpectator && (commissionerUnlocked || activeRound?.status === 'live');

  const coursesById = useMemo(() => {
    const map = {};
    courses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [courses]);

  const activeCourse = useMemo(() => {
    const rawCourse = activeRound
      ? coursesById[activeRound.courseId] || courses[0]
      : courses[0];
    return resolveCourseForRound(rawCourse, activeRound?.teeId);
  }, [activeRound, coursesById, courses]);

  const theme = useMemo(
    () => getEventTheme(activeEvent?.eventType),
    [activeEvent]
  );

  // Keep iOS status bar & overscroll backdrop matched to the active event theme (no white gradient)
  useEffect(() => {
    if (typeof document === 'undefined' || !theme?.primaryHex) return;
    document.documentElement.style.backgroundColor = theme.primaryHex;
    document.body.style.backgroundColor = theme.primaryHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme.primaryHex);
  }, [theme?.primaryHex]);

  const effectiveScoresMap = useMemo(() => {
    const merged = { ...scoresMap };
    Object.keys(optimisticScores).forEach((docId) => {
      merged[docId] = { ...(merged[docId] || {}), ...optimisticScores[docId] };
    });
    return merged;
  }, [scoresMap, optimisticScores]);

  const allEventsScoresMap = useMemo(
    () => ({ ...historicalScoresMap, ...effectiveScoresMap }),
    [historicalScoresMap, effectiveScoresMap]
  );

  useEffect(() => {
    activeEventRef.current = activeEvent;
  }, [activeEvent]);

  const playingAsPlayerId = activeEvent ? userPrefs.playingAsByEvent?.[activeEvent.id] || null : null;
  const playingAsPlayer = useMemo(() => {
    if (!activeEvent || !playingAsPlayerId) return null;
    return (activeEvent.roster || []).find((p) => p.playerId === playingAsPlayerId) || null;
  }, [activeEvent, playingAsPlayerId]);

  // Auto-open "Who Are You Playing As?" once per event for first-time golfers (never spectators)
  useEffect(() => {
    if (isSpectator || loadingData || !prefsLoaded || !activeEvent) return undefined;
    if ((urlParams.code || urlParams.eventId) && !appliedUrlEventRef.current) return undefined;
    if (playingAsPlayer || !(activeEvent.roster || []).length) return undefined;
    if (autoPromptedEventsRef.current.has(activeEvent.id)) return undefined;

    const sessionKey = `hf_profile_prompted_${activeEvent.id}`;
    try {
      if (window.sessionStorage.getItem(sessionKey) === '1') {
        autoPromptedEventsRef.current.add(activeEvent.id);
        return undefined;
      }
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => {
      autoPromptedEventsRef.current.add(activeEvent.id);
      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // ignore storage errors
      }
      setShowPlayingAsModal(true);
    }, 350);

    return () => clearTimeout(timer);
  }, [
    isSpectator,
    loadingData,
    prefsLoaded,
    activeEvent,
    playingAsPlayer,
    urlParams.code,
    urlParams.eventId
  ]);

  const playingAsGroupPlayerIds = useMemo(() => {
    if (!playingAsPlayer || !activeEvent) return null;
    const pid = playingAsPlayer.playerId;
    const roundGroups = Array.isArray(activeRound?.groups) ? activeRound.groups : [];

    if (roundGroups.length > 0) {
      const matchedIds = new Set();
      let foundInGroup = false;
      roundGroups.forEach((g) => {
        const gIds = [];
        (g.matches || []).forEach((m) => {
          [...(m.sideA || []), ...(m.sideB || [])].forEach((id) => {
            if (id && !gIds.includes(id)) gIds.push(id);
          });
        });
        if (gIds.includes(pid)) {
          foundInGroup = true;
          gIds.forEach((id) => matchedIds.add(id));
        }
      });
      if (foundInGroup) return matchedIds;
    }

    const myGroupNum = playingAsPlayer.group || 1;
    return new Set(
      (activeEvent.roster || [])
        .filter((rp) => (rp.group || 1) === myGroupNum)
        .map((rp) => rp.playerId)
    );
  }, [playingAsPlayer, activeEvent, activeRound]);

  const getPlayerAttestation = (round, playerId) => {
    if (!round || !playerId) return null;
    const atts = round.groupAttestations;
    if (!atts || typeof atts !== 'object') return null;
    if (atts.all) return atts.all;
    if (atts[`player_${playerId}`]) return atts[`player_${playerId}`];
    for (const rec of Object.values(atts)) {
      if (rec && Array.isArray(rec.playerIds) && rec.playerIds.includes(playerId)) {
        return rec;
      }
    }
    const groups = Array.isArray(round.groups) ? round.groups : [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const gId = g.id || `group-${i + 1}`;
      if (!atts[gId]) continue;
      const inGroup = (g.matches || []).some(
        (m) => (m.sideA || []).includes(playerId) || (m.sideB || []).includes(playerId)
      );
      if (inGroup) return atts[gId];
    }
    return null;
  };

  const canEditPlayerScore = (rosterPlayer) => {
    if (!canEditActiveRoundScores) {
      return {
        allowed: false,
        reason: 'This round is locked. Switch to the Active (LIVE) round to enter scores.',
        openPicker: false
      };
    }
    if (commissionerUnlocked) {
      return { allowed: true, reason: '', openPicker: false };
    }
    if (!playingAsPlayer) {
      return {
        allowed: false,
        reason: 'Select your player profile before editing scores.',
        openPicker: true
      };
    }
    if (
      rosterPlayer?.playerId !== playingAsPlayer.playerId &&
      (!playingAsGroupPlayerIds || !playingAsGroupPlayerIds.has(rosterPlayer?.playerId))
    ) {
      return {
        allowed: false,
        reason: `You can only edit scores for golfers in your group (${playingAsPlayer.name}).`,
        openPicker: false
      };
    }
    const att = getPlayerAttestation(activeRound, rosterPlayer?.playerId);
    if (att) {
      return {
        allowed: false,
        reason: 'This scorecard is attested and locked. Ask the Commissioner to unlock it.',
        openPicker: false
      };
    }
    return { allowed: true, reason: '', openPicker: false };
  };

  const canEditPairScore = (pair) => {
    if (!canEditActiveRoundScores) {
      return {
        allowed: false,
        reason: 'This round is locked. Switch to the Active (LIVE) round to enter scores.',
        openPicker: false
      };
    }
    if (commissionerUnlocked) {
      return { allowed: true, reason: '', openPicker: false };
    }
    if (!playingAsPlayer) {
      return {
        allowed: false,
        reason: 'Select your player profile before editing scores.',
        openPicker: true
      };
    }
    const pairIds = pair?.playerIds || [];
    const inGroup =
      pairIds.includes(playingAsPlayer.playerId) ||
      (playingAsGroupPlayerIds && pairIds.some((id) => playingAsGroupPlayerIds.has(id)));
    if (!inGroup) {
      return {
        allowed: false,
        reason: `You can only edit scores for pairs in your group (${playingAsPlayer.name}).`,
        openPicker: false
      };
    }
    const groupAttested = Boolean(pair?.groupId && activeRound?.groupAttestations?.[pair.groupId]);
    const anyPlayerAttested = pairIds.some((pid) => Boolean(getPlayerAttestation(activeRound, pid)));
    if (groupAttested || anyPlayerAttested) {
      return {
        allowed: false,
        reason: 'This scorecard is attested and locked. Ask the Commissioner to unlock it.',
        openPicker: false
      };
    }
    return { allowed: true, reason: '', openPicker: false };
  };

  // ============================================================================
  // FIRESTORE MUTATION HANDLERS
  // ============================================================================

  const saveUserPrefs = async (partial) => {
    if (!user) return;
    setUserPrefs((prev) => ({ ...prev, ...partial }));
    try {
      await setDoc(userPrefDoc(user.uid), partial, { merge: true });
    } catch (err) {
      console.error('Failed to save user prefs:', err);
    }
  };

  const handleSelectRound = (roundId) => {
    setActiveRoundId(roundId);
    setActiveHoleIdx(0);
    setSelectedMatchGroup(null);
    setScorecardFilter(playingAsPlayer ? 'myGroup' : 'all');
  };

  const handleSelectEvent = (eventId) => {
    setActiveEventId(eventId);
    markManualEventSelection();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('hf_last_event_id', eventId);
      } catch {}
    }
    setActiveRoundId(null);
    setActiveHoleIdx(0);
    setSelectedMatchGroup(null);
    setScorecardFilter(playingAsPlayerId ? 'myGroup' : 'all');
    setShowEventSwitcherModal(false);
    saveUserPrefs({ lastEventId: eventId });
  };

  const handleSelectPlayingAs = (playerId) => {
    if (!activeEvent) return;
    const nextMap = { ...(userPrefs.playingAsByEvent || {}), [activeEvent.id]: playerId };
    saveUserPrefs({ playingAsByEvent: nextMap });
    const chosen = (activeEvent.roster || []).find((p) => p.playerId === playerId);
    const shouldPromptCheckIn = Boolean(
      chosen && activeEvent.handicapCheckInOpen && chosen.checkInStatus !== 'verified'
    );
    if (!shouldPromptCheckIn) {
      setShowPlayingAsModal(false);
    }
    if (chosen) {
      setScorecardFilter('myGroup');
      showToast(
        shouldPromptCheckIn
          ? `Playing as ${chosen.name} — confirm your GHIN Index below`
          : `Playing as ${chosen.name}`
      );
    } else {
      setScorecardFilter('all');
      showToast('Viewing as Spectator (All Players)');
    }
  };

  const handleJoinByCode = (e) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    const match = events.find((ev) => (ev.joinCode || '').toUpperCase() === cleaned);
    if (match) {
      handleSelectEvent(match.id);
      setJoinCodeInput('');
      setShowShareModal(false);
      showToast(`Joined ${match.name}!`);
    } else {
      showToast(`No event found with code "${cleaned}"`, 'error');
    }
  };

  const setOptimisticHole = useCallback((docId, holeKey, val, seq) => {
    holeSeqRef.current[`${docId}__${holeKey}`] = seq;
    optimisticScoresRef.current = {
      ...optimisticScoresRef.current,
      [docId]: { ...(optimisticScoresRef.current[docId] || {}), [holeKey]: val }
    };
    setOptimisticScores((prev) => ({
      ...prev,
      [docId]: { ...(prev[docId] || {}), [holeKey]: val }
    }));
  }, []);

  const clearOptimisticHoleIfCurrent = useCallback((docId, holeKey, seq) => {
    if (holeSeqRef.current[`${docId}__${holeKey}`] !== seq) return;
    if (optimisticScoresRef.current[docId]) {
      const nextDoc = { ...optimisticScoresRef.current[docId] };
      delete nextDoc[holeKey];
      optimisticScoresRef.current = { ...optimisticScoresRef.current, [docId]: nextDoc };
    }
    setOptimisticScores((prev) => {
      if (!prev[docId] || !Object.prototype.hasOwnProperty.call(prev[docId], holeKey)) return prev;
      const copy = { ...prev, [docId]: { ...prev[docId] } };
      delete copy[docId][holeKey];
      return copy;
    });
  }, []);

  const scheduleDebouncedScoreWrite = useCallback((writeKey, flushFn, delayMs = 400) => {
    const existing = pendingScoreWritesRef.current[writeKey];
    if (existing?.timerId) clearTimeout(existing.timerId);

    const runFlush = () => {
      if (pendingScoreWritesRef.current[writeKey]) {
        delete pendingScoreWritesRef.current[writeKey];
        setPendingDebouncedCount(Object.keys(pendingScoreWritesRef.current).length);
      }
      return flushFn();
    };

    const timerId = setTimeout(runFlush, delayMs);
    pendingScoreWritesRef.current[writeKey] = { timerId, flush: runFlush };
    setPendingDebouncedCount(Object.keys(pendingScoreWritesRef.current).length);
  }, []);

  const handleScoreChange = async (rosterPlayer, holeIdx, delta, explicitScore = null) => {
    const check = canEditPlayerScore(rosterPlayer);
    if (!check.allowed) {
      showToast(check.reason, 'error');
      if (check.openPicker) setShowPlayingAsModal(true);
      return;
    }
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const docId = `${activeEvent.id}__${activeRound.id}__${rosterPlayer.playerId}`;
    const holeKey = `h${hole.number}`;

    // Read synchronously from optimisticScoresRef first so rapid back-to-back taps never lose increments
    const optDoc = optimisticScoresRef.current[docId];
    const currentVal =
      optDoc && Object.prototype.hasOwnProperty.call(optDoc, holeKey)
        ? optDoc[holeKey]
        : getHoleScoreFromMap(
            effectiveScoresMap,
            activeEvent.id,
            activeRound.id,
            rosterPlayer.playerId,
            hole.number
          );

    const nextVal =
      explicitScore !== null && explicitScore !== undefined
        ? Math.max(1, Math.min(15, Number(explicitScore)))
        : currentVal === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, currentVal + delta));

    const seq = ++writeSeqRef.current;
    setOptimisticHole(docId, holeKey, nextVal, seq);

    const eventSnap = activeEvent;
    const roundSnap = activeRound;
    const courseSnap = activeCourse;
    const editorName = playingAsPlayer?.name || 'Player';
    const sessionId = clientSessionIdRef.current;
    const writeKey = `p:${docId}__${holeKey}`;

    scheduleDebouncedScoreWrite(
      writeKey,
      async () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setOfflineSavedCount((c) => c + 1);
        }

        const term = getScoreTerm(nextVal, hole.par);
        const actId = `act_${eventSnap.id}_${roundSnap.id}_${rosterPlayer.playerId}_h${hole.number}`;
        const msg =
          nextVal - hole.par <= -1
            ? `${rosterPlayer.name} posted a ${term} (${nextVal}) on Hole ${hole.number}!`
            : `${rosterPlayer.name} scored ${nextVal} (${term}) on Hole ${hole.number}`;

        try {
          await Promise.all([
            setDoc(
              publicDoc('golf_scores', docId),
              {
                eventId: eventSnap.id,
                roundId: roundSnap.id,
                playerId: rosterPlayer.playerId,
                [holeKey]: nextVal,
                updatedAt: Date.now(),
                updatedBy: editorName,
                updatedBySession: sessionId
              },
              { merge: true }
            ),
            setDoc(publicDoc('golf_activity', actId), {
              eventId: eventSnap.id,
              roundId: roundSnap.id,
              playerId: rosterPlayer.playerId,
              playerName: rosterPlayer.name,
              holeNumber: hole.number,
              gross: nextVal,
              par: hole.par,
              term,
              message: msg,
              createdAt: Date.now()
            })
          ]);

          clearOptimisticHoleIfCurrent(docId, holeKey, seq);

          scheduleHoleAutoAlert({
            eventId: eventSnap.id,
            roundId: roundSnap.id,
            roundName: roundSnap.name || '',
            targetKey: rosterPlayer.playerId,
            subjectName: rosterPlayer.name,
            holeNumber: hole.number,
            gross: nextVal,
            par: hole.par,
            isTeam: false
          });

          const latestRoundScores = scoresByRoundIdRef.current[roundSnap.id] || {};
          const prevPlayerArr = Array.isArray(latestRoundScores[rosterPlayer.playerId])
            ? [...latestRoundScores[rosterPlayer.playerId]]
            : Array(18).fill(null);
          prevPlayerArr[holeIdx] = nextVal;
          const nextRoundScores = {
            ...latestRoundScores,
            [rosterPlayer.playerId]: prevPlayerArr
          };
          scheduleMatchCloseoutAlerts({
            event: eventSnap,
            round: roundSnap,
            course: courseSnap,
            nextRoundScores
          });
        } catch (err) {
          console.error('Score update failed:', err);
          if (typeof navigator === 'undefined' || navigator.onLine) {
            showToast('Sync error — retrying...', 'error');
          }
        }
      },
      400
    );
  };

  const handleClearHoleScore = async (rosterPlayer, holeIdx) => {
    const check = canEditPlayerScore(rosterPlayer);
    if (!check.allowed) {
      showToast(check.reason, 'error');
      if (check.openPicker) setShowPlayingAsModal(true);
      return;
    }
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const docId = `${activeEvent.id}__${activeRound.id}__${rosterPlayer.playerId}`;
    const holeKey = `h${hole.number}`;

    const seq = ++writeSeqRef.current;
    setOptimisticHole(docId, holeKey, null, seq);

    const eventSnap = activeEvent;
    const roundSnap = activeRound;
    const courseSnap = activeCourse;
    const editorName = playingAsPlayer?.name || 'Player';
    const sessionId = clientSessionIdRef.current;
    const writeKey = `p:${docId}__${holeKey}`;

    scheduleDebouncedScoreWrite(
      writeKey,
      async () => {
        try {
          await setDoc(
            publicDoc('golf_scores', docId),
            {
              eventId: eventSnap.id,
              roundId: roundSnap.id,
              playerId: rosterPlayer.playerId,
              [holeKey]: null,
              updatedAt: Date.now(),
              updatedBy: editorName,
              updatedBySession: sessionId
            },
            { merge: true }
          );
          clearOptimisticHoleIfCurrent(docId, holeKey, seq);

          scheduleHoleAutoAlert({
            eventId: eventSnap.id,
            roundId: roundSnap.id,
            roundName: roundSnap.name || '',
            targetKey: rosterPlayer.playerId,
            subjectName: rosterPlayer.name,
            holeNumber: hole.number,
            gross: null,
            par: hole.par,
            isTeam: false
          });

          const latestRoundScores = scoresByRoundIdRef.current[roundSnap.id] || {};
          const prevPlayerArr = Array.isArray(latestRoundScores[rosterPlayer.playerId])
            ? [...latestRoundScores[rosterPlayer.playerId]]
            : Array(18).fill(null);
          prevPlayerArr[holeIdx] = null;
          const nextRoundScores = {
            ...latestRoundScores,
            [rosterPlayer.playerId]: prevPlayerArr
          };
          scheduleMatchCloseoutAlerts({
            event: eventSnap,
            round: roundSnap,
            course: courseSnap,
            nextRoundScores
          });
        } catch (err) {
          console.error('Clear score error:', err);
        }
      },
      250
    );
  };

  const handleFillBlankPars = async (playersToFill, holeIdx) => {
    if (!canEditActiveRoundScores) {
      showToast('This round is locked. Switch to the Active (LIVE) round to enter scores.', 'error');
      return;
    }
    if (!commissionerUnlocked && !playingAsPlayer) {
      showToast('Select your player profile before editing scores.', 'error');
      setShowPlayingAsModal(true);
      return;
    }
    const editablePlayers = (playersToFill || []).filter((rp) => canEditPlayerScore(rp).allowed);
    if (editablePlayers.length === 0) {
      const firstBlocked = (playersToFill || []).map((rp) => canEditPlayerScore(rp)).find((r) => !r.allowed);
      showToast(firstBlocked?.reason || 'You can only fill scores for golfers in your group.', 'error');
      return;
    }
    if (!user || !activeEvent || !activeRound) return;
    flushAllPendingScoreWrites();
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;
    const batch = writeBatch(db);
    let count = 0;

    const filledPlayerIds = [];
    editablePlayers.forEach((rp) => {
      const existing = getHoleScoreFromMap(
        effectiveScoresMap,
        activeEvent.id,
        activeRound.id,
        rp.playerId,
        hole.number
      );
      if (existing === null) {
        const docId = `${activeEvent.id}__${activeRound.id}__${rp.playerId}`;
        batch.set(
          publicDoc('golf_scores', docId),
          {
            eventId: activeEvent.id,
            roundId: activeRound.id,
            playerId: rp.playerId,
            [holeKey]: hole.par,
            updatedAt: Date.now(),
            updatedBy: playingAsPlayer?.name || 'Group',
            updatedBySession: clientSessionIdRef.current
          },
          { merge: true }
        );
        filledPlayerIds.push(rp.playerId);
        count++;
      }
    });

    if (count > 0) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setOfflineSavedCount((c) => c + count);
      }
      showToast(
        isOnline
          ? `Set ${count} blank score${count > 1 ? 's' : ''} to Par (${hole.par})`
          : `Saved ${count} Par${count > 1 ? 's' : ''} locally (will sync when online)`
      );
      try {
        await batch.commit();
        const nextRoundScores = { ...(scoresByRoundIdRef.current[activeRound.id] || {}) };
        filledPlayerIds.forEach((pid) => {
          const arr = Array.isArray(nextRoundScores[pid])
            ? [...nextRoundScores[pid]]
            : Array(18).fill(null);
          arr[holeIdx] = hole.par;
          nextRoundScores[pid] = arr;
        });
        scheduleMatchCloseoutAlerts({
          event: activeEvent,
          round: activeRound,
          course: activeCourse,
          nextRoundScores
        });
      } catch (err) {
        console.error('Fill pars error:', err);
      }
    }
  };

  const updateActiveEventDoc = async (updates) => {
    if (!user || !activeEvent) return;
    try {
      await updateDoc(publicDoc('golf_events', activeEvent.id), {
        ...updates,
        updatedAt: Date.now()
      });
    } catch (err) {
      console.error('Update event error:', err);
      if (typeof navigator === 'undefined' || navigator.onLine) {
        showToast('Failed to save changes', 'error');
      }
    }
  };

  const updateActiveRoundFields = async (roundId, updater) => {
    if (!activeEvent) return;
    const nextRounds = activeEvent.rounds.map((r) => (r.id === roundId ? updater(r) : r));
    await updateActiveEventDoc({ rounds: nextRounds });
  };

  const handleSetActiveRound = async (roundId) => {
    if (!activeEvent) return;
    const targetIdx = activeEvent.rounds.findIndex((r) => r.id === roundId);
    if (targetIdx === -1) return;
    const nextRounds = activeEvent.rounds.map((r, idx) => {
      if (r.id === roundId) return { ...r, status: 'live' };
      if (r.status === 'live') {
        return { ...r, status: idx < targetIdx ? 'completed' : 'upcoming' };
      }
      return r;
    });
    await updateActiveEventDoc({ rounds: nextRounds });
    handleSelectRound(roundId);
    showToast(`${activeEvent.rounds[targetIdx].name} is now Active (LIVE)`);
  };

  const handleAddMasterPlayer = async (e) => {
    e.preventDefault();
    if (!user || !newMasterPlayerName.trim()) return;
    const id = `pl_${Date.now()}`;
    const parsedIndex = Math.max(-10, Math.min(54, Number(newMasterPlayerHcp) || 0));
    const newPlayer = {
      id,
      name: newMasterPlayerName.trim(),
      defaultHandicap: Math.round(parsedIndex * 10) / 10,
      nickname: newMasterPlayerNick.trim(),
      createdAt: Date.now()
    };
    try {
      await setDoc(publicDoc('golf_players', id), newPlayer);
      setNewMasterPlayerName('');
      setNewMasterPlayerNick('');
      showToast(`Added ${newPlayer.name} to Club Directory`);
    } catch (err) {
      console.error('Add player error:', err);
    }
  };

  const handleUpdateMasterPlayer = async (playerId, fields) => {
    if (!user) return;
    try {
      await updateDoc(publicDoc('golf_players', playerId), fields);
    } catch (err) {
      console.error('Update master player error:', err);
    }
  };

  const handleDeleteMasterPlayer = async (playerId) => {
    if (!user) return;
    try {
      await deleteDoc(publicDoc('golf_players', playerId));
      showToast('Removed player from directory');
    } catch (err) {
      console.error('Delete player error:', err);
    }
  };

  const handleAddCourse = async (e) => {
    e.preventDefault();
    if (!user || !newCourseName.trim()) return;
    const id = `crs_${Date.now()}`;
    const teeName = newCourseTees.trim() || 'Member Tees';
    const newCourse = {
      id,
      name: newCourseName.trim(),
      tees: teeName,
      parTotal: 72,
      teeBoxes: [
        {
          id: `tee_${Date.now()}`,
          name: teeName,
          yardage: '',
          rating: '',
          slope: '',
          usesWomensCard: false,
          holeYardages: Array(18).fill(null)
        }
      ],
      holes: DEFAULT_PAR72_HOLES.map((h) => ({ ...h }))
    };
    try {
      await setDoc(publicDoc('golf_courses', id), newCourse);
      setNewCourseName('');
      setEditingCourseId(id);
      showToast(`Added ${newCourse.name} to Course Library`);
    } catch (err) {
      console.error('Add course error:', err);
    }
  };

  const handleSaveScannedCourse = async ({ name, tees, teeBoxes = [], holes, womensHoles = [] }) => {
    if (!user || !name.trim()) return;
    const id = `crs_${Date.now()}`;
    const parTotal = holes.reduce((s, h) => s + (Number(h.par) || 4), 0);
    const newCourse = {
      id,
      name: name.trim(),
      tees: tees.trim() || teeBoxes[0]?.name || 'Member Tees',
      parTotal,
      teeBoxes,
      holes,
      womensHoles
    };
    try {
      await setDoc(publicDoc('golf_courses', id), newCourse);
      setEditingCourseId(id);
      showToast(`Saved ${newCourse.name} (${teeBoxes.length || 1} tee box${teeBoxes.length === 1 ? '' : 'es'})`);
    } catch (err) {
      console.error('Save scanned course error:', err);
      showToast('Failed to save scanned course', 'error');
    }
  };

  const handleUpdateCourseMeta = async (courseId, fields) => {
    if (!user) return;
    try {
      await updateDoc(publicDoc('golf_courses', courseId), fields);
    } catch (err) {
      console.error('Update course meta error:', err);
    }
  };

  const handleUpdateCourseHole = async (courseObj, holeIdx, field, val, teeId = null) => {
    if (!user) return;
    const parsedVal =
      field === 'yardage'
        ? val === '' || val === null
          ? null
          : Math.max(0, Math.round(Number(val) || 0))
        : Number(val);

    if (field === 'yardage' && teeId && Array.isArray(courseObj.teeBoxes) && courseObj.teeBoxes.length > 0) {
      const nextTeeBoxes = courseObj.teeBoxes.map((tb) => {
        if (tb.id !== teeId) return tb;
        const nextYds = Array.from({ length: 18 }, (_, i) =>
          i === holeIdx ? parsedVal : tb.holeYardages?.[i] ?? null
        );
        const sumYds = nextYds.reduce((s, y) => s + (Number(y) || 0), 0);
        return {
          ...tb,
          holeYardages: nextYds,
          yardage: sumYds > 0 ? `${sumYds.toLocaleString()} yds` : tb.yardage || ''
        };
      });
      try {
        await updateDoc(publicDoc('golf_courses', courseObj.id), { teeBoxes: nextTeeBoxes });
      } catch (err) {
        console.error('Update tee yardage error:', err);
      }
      return;
    }

    const nextHoles = courseObj.holes.map((h, idx) =>
      idx === holeIdx ? { ...h, [field]: parsedVal } : h
    );
    const parTotal = nextHoles.reduce((s, h) => s + h.par, 0);
    try {
      await updateDoc(publicDoc('golf_courses', courseObj.id), { holes: nextHoles, parTotal });
    } catch (err) {
      console.error('Update course hole error:', err);
    }
  };

  const handleDeleteCourse = async (courseId) => {
    if (!user || courses.length <= 1) {
      showToast('Keep at least one course in the library', 'error');
      return;
    }
    try {
      await deleteDoc(publicDoc('golf_courses', courseId));
      if (editingCourseId === courseId) setEditingCourseId(null);
      showToast('Course removed');
    } catch (err) {
      console.error('Delete course error:', err);
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!user || !createEventForm.name.trim()) return;

    const id = `evt_${Date.now()}`;
    const year = Number(createEventForm.year) || new Date().getFullYear();
    const defaultCourseId = courses[0]?.id || 'crs_wildwood';

    let teams = [];
    let roster = [];

    const cloneSource = createEventForm.cloneFromId
      ? events.find((ev) => ev.id === createEventForm.cloneFromId)
      : null;

    const isFreezerTeamEvent =
      createEventForm.eventType === 'freezer' && createEventForm.teamMode === 'teams';

    if (cloneSource) {
      teams = (cloneSource.teams || []).map((t) => ({ ...t }));
      if (createEventForm.teamMode === 'teams' && teams.length === 0) {
        teams =
          createEventForm.eventType === 'freezer'
            ? [
                { id: 't_ice', name: 'Team Frost', color: '#0F2942' },
                { id: 't_blizzard', name: 'Team Glacier', color: '#0F766E' }
              ]
            : [
                { id: 't_1', name: 'Team Pine', color: '#0B3D2E' },
                { id: 't_2', name: 'Team Palms', color: '#991B1B' }
              ];
      }
      roster = (cloneSource.roster || []).map((rp, idx) => {
        const master = masterPlayers.find((mp) => mp.id === rp.playerId);
        return {
          ...rp,
          handicap: master ? master.defaultHandicap : rp.handicap,
          ghinNumber: master?.ghinNumber || rp.ghinNumber || '',
          teamId: rp.teamId || (teams.length ? teams[idx % teams.length].id : ''),
          checkInStatus: null,
          pendingHandicap: null,
          pendingGhinNumber: null,
          handicapVerifiedAt: null,
          checkInSubmittedAt: null
        };
      });
    } else {
      if (createEventForm.teamMode === 'teams') {
        teams =
          createEventForm.eventType === 'freezer'
            ? [
                { id: 't_ice', name: 'Team Frost', color: '#0F2942' },
                { id: 't_blizzard', name: 'Team Glacier', color: '#0F766E' }
              ]
            : [
                { id: 't_1', name: 'Team Pine', color: '#0B3D2E' },
                { id: 't_2', name: 'Team Palms', color: '#991B1B' }
              ];
      }
      const count = createEventForm.eventType === 'freezer' ? 8 : 8;
      roster = masterPlayers.slice(0, count).map((mp, idx) => ({
        playerId: mp.id,
        name: mp.name,
        handicap: mp.defaultHandicap,
        ghinNumber: mp.ghinNumber || '',
        teamId: teams.length ? teams[idx % teams.length].id : '',
        group: Math.floor(idx / 4) + 1
      }));
    }

    const rCount = Math.max(1, Math.min(6, Number(createEventForm.roundsCount) || 1));
    const rounds = Array.from({ length: rCount }).map((_, idx) => {
      const clonedRound = cloneSource?.rounds?.[idx];
      const defaultFreezerName =
        isFreezerTeamEvent && rCount === 2
          ? idx === 0
            ? 'Round 1 · Best Ball'
            : 'Round 2 · Alt Shot'
          : rCount === 1
          ? 'Championship Round'
          : `Round ${idx + 1}`;
      const defaultFormat = isFreezerTeamEvent
        ? idx === 0
          ? 'best_ball_stroke'
          : 'alternate_shot_stroke'
        : clonedRound?.format || 'best_ball_match';
      const useClonedFormat =
        Boolean(clonedRound?.format) &&
        !(isFreezerTeamEvent && (cloneSource?.teamMode === 'individual' || (cloneSource?.rounds?.length || 0) < 2));
      return {
        id: `r${idx + 1}`,
        name: defaultFreezerName,
        dateLabel: rCount === 1 ? `${year} Outing` : `Day ${idx + 1}`,
        courseId: clonedRound?.courseId || courses[idx % Math.max(1, courses.length)]?.id || defaultCourseId,
        format: useClonedFormat ? clonedRound.format : defaultFormat,
        status: idx === 0 ? 'live' : 'upcoming',
        ctp: {},
        longDrive: {}
      };
    });

    const newEv = {
      id,
      name: createEventForm.name.trim(),
      year,
      eventType: createEventForm.eventType,
      status: 'active',
      joinCode: generateJoinCode(createEventForm.name, year),
      teamMode: createEventForm.teamMode,
      teamScoringMode: isFreezerTeamEvent ? 'field_net' : 'match_points',
      useCourseHandicap: true,
      handicapCheckInOpen: false,
      teams,
      roster,
      rounds,
      championSummary: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      await setDoc(publicDoc('golf_events', id), newEv);
      markManualEventSelection();
      setActiveEventId(id);
      setActiveRoundId(rounds[0].id);
      setShowCreateEventModal(false);
      setSetupSubTab('eventConfig');
      saveUserPrefs({ lastEventId: id });
      showToast(`Created ${newEv.name} (Code: ${newEv.joinCode})`);
    } catch (err) {
      console.error('Create event error:', err);
      showToast('Failed to create event', 'error');
    }
  };

  const handleSetDefaultEvent = async (eventId) => {
    if (!user || !eventId) return;
    const targetEv = events.find((e) => e.id === eventId);
    if (!targetEv) return;
    const now = Date.now();
    try {
      const batch = writeBatch(db);
      events.forEach((ev) => {
        if (ev.id === eventId) {
          batch.update(publicDoc('golf_events', ev.id), {
            isDefault: true,
            defaultPinnedAt: now,
            updatedAt: now
          });
        } else if (ev.isDefault) {
          batch.update(publicDoc('golf_events', ev.id), {
            isDefault: false,
            updatedAt: now
          });
        }
      });
      await batch.commit();
      appliedDefaultPinAtRef.current = now;
      handleSelectEvent(eventId);
      showToast(`${targetEv.name} pinned as Home Screen default`);
    } catch (err) {
      console.error('Set default event error:', err);
      showToast('Failed to set default event', 'error');
    }
  };

  const handleDeleteEvent = async (eventId) => {
    if (!user || !eventId) return;
    const remainingPlayable = playableEvents.filter((e) => e.id !== eventId);
    if (remainingPlayable.length === 0) {
      showToast('Keep at least one active event in the app', 'error');
      return;
    }
    const targetEv = events.find((e) => e.id === eventId);
    try {
      const [scoreSnap, actSnap, msgSnap] = await Promise.all([
        getDocs(query(publicCol('golf_scores'), where('eventId', '==', eventId))),
        getDocs(query(publicCol('golf_activity'), where('eventId', '==', eventId))),
        getDocs(query(publicCol('golf_messages'), where('eventId', '==', eventId)))
      ]);
      const refsToDelete = [
        publicDoc('golf_events', eventId),
        ...scoreSnap.docs.map((d) => d.ref),
        ...actSnap.docs.map((d) => d.ref),
        ...msgSnap.docs.map((d) => d.ref)
      ];

      const CHUNK_SIZE = 400;
      for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        refsToDelete.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }

      if (activeEventId === eventId) {
        const nextEv = remainingPlayable[0];
        handleSelectEvent(nextEv.id);
      }
      showToast(`Deleted ${targetEv?.name || 'event'}`);
    } catch (err) {
      console.error('Delete event error:', err);
      showToast('Failed to delete event', 'error');
    }
  };

  const applyQuickTemplate = (tpl) => {
    const nextYr = new Date().getFullYear();
    if (tpl === 'heater') {
      setCreateEventForm({
        name: `The Heater ${nextYr + 1}`,
        year: nextYr + 1,
        eventType: 'heater',
        roundsCount: 3,
        teamMode: 'teams',
        cloneFromId: events.find((e) => e.eventType === 'heater')?.id || ''
      });
    } else if (tpl === 'freezer') {
      setCreateEventForm({
        name: `The Freezer ${nextYr + 1}`,
        year: nextYr + 1,
        eventType: 'freezer',
        roundsCount: 2,
        teamMode: 'teams',
        cloneFromId: events.find((e) => e.eventType === 'freezer')?.id || ''
      });
    } else {
      setCreateEventForm({
        name: `Club Invitational ${nextYr}`,
        year: nextYr,
        eventType: 'custom',
        roundsCount: 2,
        teamMode: 'teams',
        cloneFromId: ''
      });
    }
    setShowCreateEventModal(true);
  };

  const handleTogglePlayerInEvent = async (masterPlayer) => {
    if (!activeEvent) return;
    const exists = (activeEvent.roster || []).some((r) => r.playerId === masterPlayer.id);
    const nextRoster = exists
      ? activeEvent.roster.filter((r) => r.playerId !== masterPlayer.id)
      : [
          ...(activeEvent.roster || []),
          {
            playerId: masterPlayer.id,
            name: masterPlayer.name,
            handicap: masterPlayer.defaultHandicap,
            ghinNumber: masterPlayer.ghinNumber || '',
            teamId: activeEvent.teamMode === 'teams' && activeEvent.teams?.[0] ? activeEvent.teams[0].id : '',
            group: Math.floor((activeEvent.roster?.length || 0) / 4) + 1
          }
        ];
    await updateActiveEventDoc({ roster: nextRoster });
  };

  const handleUpdateRosterPlayer = async (playerId, fields) => {
    if (!activeEvent) return;
    const nextRoster = (activeEvent.roster || []).map((rp) => {
      if (rp.playerId !== playerId) return rp;
      const merged = { ...rp, ...fields };
      if (fields.handicap !== undefined) {
        merged.pendingHandicap = null;
        merged.pendingGhinNumber = null;
        if (rp.checkInStatus === 'pending') {
          merged.checkInStatus = 'verified';
          merged.handicapVerifiedAt = Date.now();
        }
      }
      return merged;
    });
    await updateActiveEventDoc({ roster: nextRoster });
  };

  const handleToggleHandicapCheckIn = async (isOpen) => {
    if (!activeEvent) return;
    await updateActiveEventDoc({ handicapCheckInOpen: Boolean(isOpen) });
    showToast(
      isOpen
        ? 'Pre-trip GHIN check-in opened for players'
        : 'Handicap check-in locked — roster indexes are set'
    );
    if (isOpen) {
      dispatchEventPush({
        eventId: activeEvent.id,
        category: 'commissioner',
        title: `${activeEvent.name} · GHIN Check-In Open`,
        body: 'Tap Choose Profile to confirm or update your GHIN Index before Round 1.',
        url: '/',
        tag: `hf-ghin-${activeEvent.id}`,
      });
    }
  };

  const handleSendCommissionerPush = async ({ title, body }) => {
    if (!activeEvent) return { ok: false, sent: 0 };
    const cleanTitle = (title || `${activeEvent.name} Alert`).trim().slice(0, 80);
    const cleanBody = (body || '').trim().slice(0, 240);
    if (!cleanBody) {
      showToast('Enter an alert message first', 'error');
      return { ok: false, sent: 0 };
    }
    const res = await dispatchEventPush({
      eventId: activeEvent.id,
      category: 'commissioner',
      title: cleanTitle,
      body: cleanBody,
      url: '/',
      tag: `hf-comm-${Date.now()}`,
      includeSelf: true,
    });
    if (res?.ok) {
      if (res.sent > 0) {
        showToast(
          `Lock-screen alert sent to ${res.sent} subscribed device${res.sent === 1 ? '' : 's'}`
        );
      } else if (res.failed > 0 || res.pruned > 0) {
        showToast(
          res.lastError
            ? `Alert delivery failed: ${res.lastError}`
            : 'Subscribed devices expired or rejected delivery — have players re-enable alerts',
          'error'
        );
      } else {
        showToast('No players have enabled lock-screen alerts for this event yet');
      }
      return res;
    }
    showToast(res?.error || 'Could not send alert right now', 'error');
    return { ok: false, sent: 0 };
  };

  const handlePlayerHandicapCheckIn = async ({ playerId, mode = 'confirm', proposedHandicap, ghinNumber }) => {
    if (!user || !activeEvent || !playerId) {
      return { ok: false, error: 'Select your player profile first.' };
    }
    if (!activeEvent.handicapCheckInOpen) {
      showToast('Handicap check-in is locked by the commissioner', 'error');
      return { ok: false, error: 'Handicap check-in is locked by the commissioner.' };
    }

    const eventRef = publicDoc('golf_events', activeEvent.id);
    try {
      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(eventRef);
        if (!snap.exists()) {
          throw new Error('EVENT_NOT_FOUND');
        }
        const evData = snap.data();
        if (!evData.handicapCheckInOpen) {
          throw new Error('CHECKIN_LOCKED');
        }
        const applied = applyPlayerCheckInToRoster(evData.roster || [], {
          playerId,
          mode,
          proposedHandicap,
          ghinNumber,
          now: Date.now()
        });
        if (applied.error) {
          throw new Error(`VALIDATION:${applied.error}`);
        }
        tx.update(eventRef, {
          roster: applied.nextRoster,
          updatedAt: Date.now()
        });
        return applied;
      });

      if (txResult.status === 'verified' && txResult.updatedEntry) {
        const master = masterPlayers.find((mp) => mp.id === playerId);
        const cleanGhin = sanitizeGhinNumber(txResult.updatedEntry.ghinNumber);
        if (master && (master.ghinNumber || '') !== cleanGhin) {
          updateDoc(publicDoc('golf_players', playerId), { ghinNumber: cleanGhin }).catch((err) => {
            console.warn('Could not sync GHIN # to master roster:', err);
          });
        }
        showToast(
          `Handicap Index ${formatHandicapIndex(txResult.updatedEntry.handicap)} confirmed!`
        );
      } else if (txResult.status === 'pending' && txResult.updatedEntry) {
        showToast(
          `Update to ${formatHandicapIndex(txResult.updatedEntry.pendingHandicap)} sent for Commissioner approval`
        );
      }

      return { ok: true, status: txResult.status };
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg === 'CHECKIN_LOCKED') {
        showToast('Handicap check-in was just locked by the commissioner', 'error');
        return { ok: false, error: 'Handicap check-in is locked.' };
      }
      if (msg.startsWith('VALIDATION:')) {
        const clean = msg.slice('VALIDATION:'.length);
        showToast(clean, 'error');
        return { ok: false, error: clean };
      }
      console.error('Player handicap check-in error:', err);
      showToast('Could not save check-in. Please try again.', 'error');
      return { ok: false, error: 'Could not save check-in. Please try again.' };
    }
  };

  const handleApproveHandicapCheckIn = async (playerId) => {
    if (!user || !activeEvent || !playerId) return;
    const eventRef = publicDoc('golf_events', activeEvent.id);
    try {
      const approvedEntry = await runTransaction(db, async (tx) => {
        const snap = await tx.get(eventRef);
        if (!snap.exists()) return null;
        const evData = snap.data();
        const { nextRoster, approvedEntry: approved } = applyApproveCheckInToRoster(
          evData.roster || [],
          playerId,
          Date.now()
        );
        if (!approved) return null;
        tx.update(eventRef, { roster: nextRoster, updatedAt: Date.now() });
        return approved;
      });

      if (!approvedEntry) return;

      const master = masterPlayers.find((mp) => mp.id === playerId);
      if (master) {
        await updateDoc(publicDoc('golf_players', playerId), {
          defaultHandicap: approvedEntry.handicap,
          ghinNumber: approvedEntry.ghinNumber || ''
        }).catch((err) => console.warn('Master player sync warning:', err));
      }
      showToast(
        `Approved ${approvedEntry.name} (${formatHandicapIndex(approvedEntry.handicap)})`
      );
    } catch (err) {
      console.error('Approve handicap check-in error:', err);
      showToast('Failed to approve handicap update', 'error');
    }
  };

  const handleRejectHandicapCheckIn = async (playerId) => {
    if (!user || !activeEvent || !playerId) return;
    const eventRef = publicDoc('golf_events', activeEvent.id);
    try {
      const rejectedEntry = await runTransaction(db, async (tx) => {
        const snap = await tx.get(eventRef);
        if (!snap.exists()) return null;
        const evData = snap.data();
        const { nextRoster, rejectedEntry: rejected } = applyRejectCheckInToRoster(
          evData.roster || [],
          playerId
        );
        if (!rejected) return null;
        tx.update(eventRef, { roster: nextRoster, updatedAt: Date.now() });
        return rejected;
      });

      if (rejectedEntry) {
        showToast(`Declined pending update for ${rejectedEntry.name}`);
      }
    } catch (err) {
      console.error('Reject handicap check-in error:', err);
      showToast('Failed to decline handicap update', 'error');
    }
  };

  const handleApproveAllHandicapCheckIns = async () => {
    if (!user || !activeEvent) return;
    const eventRef = publicDoc('golf_events', activeEvent.id);
    try {
      const approvedEntries = await runTransaction(db, async (tx) => {
        const snap = await tx.get(eventRef);
        if (!snap.exists()) return [];
        const evData = snap.data();
        const { nextRoster, approvedEntries: approved } = applyApproveAllCheckInsToRoster(
          evData.roster || [],
          Date.now()
        );
        if (approved.length === 0) return [];
        tx.update(eventRef, { roster: nextRoster, updatedAt: Date.now() });
        return approved;
      });

      if (approvedEntries.length === 0) return;

      const masterIdSet = new Set(masterPlayers.map((mp) => mp.id));
      const toSync = approvedEntries.filter((e) => masterIdSet.has(e.playerId));
      if (toSync.length > 0) {
        const batch = writeBatch(db);
        toSync.forEach((entry) => {
          batch.update(publicDoc('golf_players', entry.playerId), {
            defaultHandicap: entry.handicap,
            ghinNumber: entry.ghinNumber || ''
          });
        });
        await batch.commit().catch((err) => console.warn('Master batch sync warning:', err));
      }

      showToast(
        `Approved ${approvedEntries.length} handicap update${approvedEntries.length === 1 ? '' : 's'}`
      );
    } catch (err) {
      console.error('Approve all handicap check-ins error:', err);
      showToast('Failed to approve pending updates', 'error');
    }
  };

  const handleAddTeamToEvent = async () => {
    if (!activeEvent || (activeEvent.teams?.length || 0) >= 12) return;
    const nextIdx = activeEvent.teams?.length || 0;
    const color = TEAM_COLOR_PALETTE[nextIdx % TEAM_COLOR_PALETTE.length].hex;
    await updateActiveEventDoc({
      teams: [...(activeEvent.teams || []), { id: `t_${Date.now()}`, name: `Team ${nextIdx + 1}`, color }]
    });
  };

  const handleApplyTeamPreset = async (preset) => {
    if (!activeEvent) return;
    const roster = activeEvent.roster || [];
    const totalPlayers = Math.max(2, roster.length);

    let teamCount = 2;
    if (preset === 'teams_of_4') {
      teamCount = Math.min(12, Math.max(2, Math.ceil(totalPlayers / 4)));
    } else if (preset === 'teams_of_2') {
      teamCount = Math.min(12, Math.max(2, Math.ceil(totalPlayers / 2)));
    }

    const nextTeams = Array.from({ length: teamCount }).map((_, idx) => {
      const existing = activeEvent.teams?.[idx];
      return {
        id: existing?.id || `t_${Date.now()}_${idx + 1}`,
        name: existing?.name || `Team ${idx + 1}`,
        color: existing?.color || TEAM_COLOR_PALETTE[idx % TEAM_COLOR_PALETTE.length].hex
      };
    });

    const teamSize = preset === 'teams_of_2' ? 2 : preset === 'teams_of_4' ? 4 : Math.ceil(roster.length / 2);
    const nextRoster = roster.map((rp, idx) => {
      const teamIdx =
        preset === 'two_big'
          ? idx % 2
          : Math.min(teamCount - 1, Math.floor(idx / Math.max(1, teamSize)));
      return { ...rp, teamId: nextTeams[teamIdx].id };
    });

    await updateActiveEventDoc({
      teamMode: 'teams',
      teams: nextTeams,
      roster: nextRoster
    });
    showToast(`Set up ${teamCount} teams and assigned ${roster.length} golfers`);
  };

  const handleShuffleTeams = async () => {
    if (!activeEvent) return;
    const teams = activeEvent.teams || [];
    const roster = activeEvent.roster || [];
    if (teams.length < 2) {
      showToast('Add at least 2 teams before shuffling');
      return;
    }
    if (roster.length < 2) {
      showToast('Add at least 2 attending golfers before shuffling');
      return;
    }

    const buildShuffledRoster = () => {
      const indices = roster.map((_, idx) => idx);
      for (let i = indices.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      const teamOffset = Math.floor(Math.random() * teams.length);
      const assignedTeamByIdx = new Array(roster.length);
      indices.forEach((rosterIdx, orderIdx) => {
        assignedTeamByIdx[rosterIdx] = teams[(orderIdx + teamOffset) % teams.length].id;
      });
      return roster.map((rp, idx) => ({ ...rp, teamId: assignedTeamByIdx[idx] }));
    };

    let nextRoster = buildShuffledRoster();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const changed = nextRoster.some((rp, idx) => rp.teamId !== roster[idx]?.teamId);
      if (changed) break;
      nextRoster = buildShuffledRoster();
    }

    await updateActiveEventDoc({
      teamMode: 'teams',
      roster: nextRoster
    });
    showToast(`Shuffled ${roster.length} golfers across ${teams.length} teams`);
  };

  const handleAddRoundToEvent = async () => {
    if (!activeEvent || (activeEvent.rounds?.length || 0) >= 6) return;
    const n = activeEvent.rounds.length + 1;
    const newRound = {
      id: `r_${Date.now()}`,
      name: `Round ${n}`,
      dateLabel: `Day ${n}`,
      courseId: activeRound?.courseId || courses[0]?.id || 'crs_wildwood',
      format: 'best_ball_match',
      status: 'upcoming',
      ctp: {},
      longDrive: {}
    };
    await updateActiveEventDoc({ rounds: [...activeEvent.rounds, newRound] });
    setActiveRoundId(newRound.id);
    showToast(`Added Round ${n}`);
  };

  // ============================================================================
  // MATCH ADAPTERS, CHAMPIONSHIPS & SCORECARD HELPERS
  // ============================================================================

  const matchPlayers = useMemo(
    () => (activeEvent?.roster || []).map((rp) => ({ ...rp, id: rp.playerId })),
    [activeEvent]
  );

  const matchTeams = activeEvent?.teams || [];
  const matchTeamA = matchTeams[0] || { id: 't_1', name: 'Team 1', color: '#0B3D2E' };
  const matchTeamB = matchTeams[1] || { id: 't_2', name: 'Team 2', color: '#991B1B' };

  const scoresByRoundId = useMemo(() => {
    if (!activeEvent) return {};
    const byRound = {};
    (activeEvent.rounds || []).forEach((r) => {
      const byPlayer = {};
      (activeEvent.roster || []).forEach((rp) => {
        const docId = `${activeEvent.id}__${r.id}__${rp.playerId}`;
        const docData = effectiveScoresMap[docId];
        if (docData) {
          byPlayer[rp.playerId] = Array.from({ length: 18 }, (_, i) => {
            const v = docData[`h${i + 1}`];
            return typeof v === 'number' ? v : null;
          });
        }
      });
      byRound[r.id] = byPlayer;
    });
    return byRound;
  }, [activeEvent, effectiveScoresMap]);

  useEffect(() => {
    scoresByRoundIdRef.current = scoresByRoundId;
  }, [scoresByRoundId]);

  const courseByRoundId = useMemo(() => {
    if (!activeEvent) return {};
    const map = {};
    (activeEvent.rounds || []).forEach((r) => {
      map[r.id] = resolveCourseForRound(coursesById[r.courseId], r.teeId);
    });
    return map;
  }, [activeEvent, coursesById]);

  const holesByRoundId = useMemo(() => {
    if (!activeEvent) return {};
    const map = {};
    (activeEvent.rounds || []).forEach((r) => {
      map[r.id] = courseByRoundId[r.id]?.holes || DEFAULT_PAR72_HOLES;
    });
    return map;
  }, [activeEvent, courseByRoundId]);

  const championshipSummary = useMemo(() => {
    if (!activeEvent) {
      return {
        teamATotalPoints: 0,
        teamBTotalPoints: 0,
        teamStandingsByPoints: [],
        teamStandingsByNet: [],
        roundBreakdowns: [],
        totalQualifyingMatches: 0,
        qualifyingRoundNames: [],
        individualStandings: []
      };
    }
    return summarizeEventChampionships(activeEvent.rounds || [], {
      players: matchPlayers,
      teams: matchTeams,
      scoresByRoundId,
      holesByRoundId,
      courseByRoundId,
      useCourseHandicap,
      fallbackHoles: DEFAULT_PAR72_HOLES
    });
  }, [
    activeEvent,
    matchPlayers,
    matchTeams,
    scoresByRoundId,
    holesByRoundId,
    courseByRoundId,
    useCourseHandicap
  ]);

  const fallbackNetStandings = useMemo(() => {
    if (!activeEvent?.roster?.length) return [];
    const nonScrambleRounds = (activeEvent.rounds || []).filter(
      (r) => !getFormatById(r.format).isScramble
    );
    return activeEvent.roster
      .map((rp) => {
        let grossTotal = 0;
        let netTotal = 0;
        let parThru = 0;
        let thru = 0;
        nonScrambleRounds.forEach((r) => {
          const crs = courseByRoundId[r.id] || resolveCourseForRound(coursesById[r.courseId], r.teeId);
          const st = calculatePlayerRoundStats(
            rp,
            activeEvent.id,
            r,
            crs,
            effectiveScoresMap,
            useCourseHandicap
          );
          grossTotal += st.grossTotal;
          netTotal += st.netTotal;
          parThru += st.parThru;
          thru += st.thru;
        });
        return {
          player: rp,
          thru,
          grossTotal,
          netTotal,
          netToPar: thru > 0 ? netTotal - parThru : null
        };
      })
      .sort((a, b) => {
        if (a.thru === 0 && b.thru > 0) return 1;
        if (b.thru === 0 && a.thru > 0) return -1;
        if (a.thru === 0 && b.thru === 0) return a.player.name.localeCompare(b.player.name);
        return (a.netToPar ?? 999) - (b.netToPar ?? 999);
      });
  }, [activeEvent, courseByRoundId, coursesById, effectiveScoresMap, useCourseHandicap]);

  const handleCompleteAndCrownChampion = async () => {
    if (!activeEvent) return;
    const isTeamOnly = Boolean(activeEvent.teamOnlyChampion) || championshipSummary.isTeamOnlyEvent;

    if (championshipSummary.isGroupScrambleEvent) {
      const topGroup = championshipSummary.groupScrambleStandings.find((g) => g.holesPlayed > 0);
      if (!topGroup) {
        showToast('Enter at least one hole score before crowning a champion.', 'error');
        return;
      }
      const memberNames = topGroup.members.map((m) => m.name.split(' ')[0]).join(', ');
      const winnerName = topGroup.isPairTeam
        ? topGroup.name
        : memberNames
        ? `${topGroup.name} (${memberNames})`
        : topGroup.name;
      const winningTeamName = 'Team Scramble Champion';
      const winningScoreLabel = `${formatToPar(topGroup.netToPar)} Net (${topGroup.netTotal} Net / ${topGroup.grossTotal} Gross)`;

      await updateActiveEventDoc({
        status: 'completed',
        championSummary: { winnerName, winningTeamName, winningScoreLabel, isTeamOnly: true }
      });
      showToast(`Crowned ${topGroup.name} as ${activeEvent.name} Team Champion!`);
      return;
    }

    if (isTeamOnly && activeEvent.teamMode === 'teams') {
      const mode = activeEvent.teamScoringMode || 'match_points';
      const topTeam =
        mode === 'field_net'
          ? championshipSummary.teamStandingsByNet[0]
          : championshipSummary.teamStandingsByPoints[0];
      if (!topTeam) return;
      const winnerName = topTeam.name;
      const winningTeamName = 'Team Champion';
      const winningScoreLabel =
        mode === 'field_net'
          ? `${formatToPar(topTeam.netToPar)} Net (${topTeam.netTotal} Net)`
          : `${formatMatchPts(topTeam.matchPoints)} pts`;

      await updateActiveEventDoc({
        status: 'completed',
        championSummary: { winnerName, winningTeamName, winningScoreLabel, isTeamOnly: true }
      });
      showToast(`Crowned ${winnerName} as ${activeEvent.name} Team Champion!`);
      return;
    }

    const topInd = championshipSummary.individualStandings.find((p) => p.holesPlayed > 0);
    const fallbackTop = fallbackNetStandings[0];
    if (!topInd && !fallbackTop) return;

    const winnerName = topInd ? topInd.name : fallbackTop.player.name;
    const winningScoreLabel = topInd
      ? `${formatToPar(topInd.netToPar)} Net (${topInd.netTotal} Net / ${topInd.grossTotal} Gross)`
      : `${formatToPar(fallbackTop.netToPar)} Net (${fallbackTop.grossTotal} Gross)`;

    let winningTeamName = 'Individual Champion';
    if (activeEvent.teamMode === 'teams') {
      const mode = activeEvent.teamScoringMode || 'match_points';
      const topTeam =
        mode === 'field_net'
          ? championshipSummary.teamStandingsByNet[0]
          : championshipSummary.teamStandingsByPoints[0];
      if (topTeam) {
        winningTeamName =
          mode === 'field_net'
            ? `${topTeam.name} (${formatToPar(topTeam.netToPar)} Net)`
            : `${topTeam.name} (${formatMatchPts(topTeam.matchPoints)} pts)`;
      }
    }

    await updateActiveEventDoc({
      status: 'completed',
      championSummary: { winnerName, winningTeamName, winningScoreLabel }
    });
    showToast(`Crowned ${winnerName} as ${activeEvent.name} Champion!`);
  };

  const handleAddPastChampion = async ({
    name,
    year,
    eventType,
    winnerName,
    winningTeamName,
    winningScoreLabel
  }) => {
    if (!user || !name?.trim() || !winnerName?.trim()) return false;
    const id = `hist_${Date.now()}`;
    const parsedYear = Number(year) || new Date().getFullYear();
    const record = {
      id,
      name: name.trim(),
      year: parsedYear,
      eventType: eventType || 'heater',
      status: 'completed',
      isHistorical: true,
      joinCode: '',
      teamMode: winningTeamName?.trim() ? 'teams' : 'individual',
      teams: [],
      roster: [],
      rounds: [],
      championSummary: {
        winnerName: winnerName.trim(),
        winningTeamName: winningTeamName?.trim() || '',
        winningScoreLabel: winningScoreLabel?.trim() || ''
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    try {
      await setDoc(publicDoc('golf_events', id), record);
      showToast(`Added ${record.name} to Hall of Fame!`);
      return true;
    } catch (err) {
      console.error('Add past champion error:', err);
      showToast('Failed to save past champion', 'error');
      return false;
    }
  };

  const handleDeletePastChampion = async (eventId) => {
    if (!user || !eventId) return;
    try {
      await deleteDoc(publicDoc('golf_events', eventId));
      showToast('Removed past champion entry');
    } catch (err) {
      console.error('Delete past champion error:', err);
      showToast('Failed to remove entry', 'error');
    }
  };

  const handleRemoveFromHallOfFame = async (eventId) => {
    if (!user || !eventId) return;
    const targetEv = events.find((e) => e.id === eventId);
    if (!targetEv) return;
    try {
      await updateDoc(publicDoc('golf_events', eventId), {
        status: 'active',
        championSummary: null,
        updatedAt: Date.now()
      });
      showToast(`Removed ${targetEv.name} from Hall of Fame (scores kept)`);
    } catch (err) {
      console.error('Remove from Hall of Fame error:', err);
      showToast('Failed to remove champion card', 'error');
    }
  };

  const handlePostSpectatorMessage = async ({ senderName, body, roundId, roundName }) => {
    if (!user || !activeEvent || !body?.trim()) return false;
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(publicDoc('golf_messages', id), {
        eventId: activeEvent.id,
        roundId: roundId || activeRound?.id || null,
        roundName: roundName || activeRound?.name || '',
        senderName: (senderName || 'Family / Spectator').trim().slice(0, 40),
        body: body.trim().slice(0, 240),
        authorUid: user.uid,
        createdAt: Date.now()
      });
      showToast('Note posted to the board!');
      dispatchEventPush({
        eventId: activeEvent.id,
        category: 'trashTalk',
        title: `${(senderName || 'Family / Spectator').trim().slice(0, 40)} cheered from home`,
        body: body.trim().slice(0, 200),
        url: '/',
        tag: `hf-spec-${activeEvent.id}`,
      });
      return true;
    } catch (err) {
      console.error('Post spectator message error:', err);
      showToast('Could not post note', 'error');
      return false;
    }
  };

  const scheduleHoleAutoAlert = ({
    eventId,
    roundId,
    roundName,
    targetKey,
    subjectName,
    holeNumber,
    gross,
    par,
    isTeam = false
  }) => {
    if (!user || !eventId || !roundId || !targetKey || !holeNumber) return;
    const cleanKey = String(targetKey).replace(/[^a-zA-Z0-9_-]/g, '_');
    const docId = `tt_auto_${eventId}_${roundId}_${cleanKey}_h${holeNumber}`;
    if (autoAlertTimersRef.current[docId]) {
      clearTimeout(autoAlertTimersRef.current[docId]);
    }
    autoAlertTimersRef.current[docId] = setTimeout(async () => {
      delete autoAlertTimersRef.current[docId];
      const alert =
        gross !== null && gross !== undefined
          ? buildHoleAutoAlert({ subjectName, holeNumber, gross, par, isTeam })
          : null;
      try {
        if (!alert) {
          await deleteDoc(publicDoc('golf_messages', docId));
        } else {
          await setDoc(publicDoc('golf_messages', docId), {
            kind: 'trash_talk',
            isAuto: true,
            alertType: alert.alertType,
            alertBadge: alert.badge,
            eventId,
            roundId,
            roundName: roundName || '',
            senderName: subjectName,
            body: alert.body,
            authorUid: user.uid,
            createdAt: Date.now()
          });
          dispatchEventPush({
            eventId,
            category: 'highlights',
            title: `${alert.badge || 'Course Alert'} · Hole ${holeNumber}`,
            body: alert.body,
            url: '/',
            tag: `hf-hole-${roundId}-${holeNumber}`,
          });
        }
      } catch {
        // Ignore silent delete of non-existent auto-alert doc or transient offline error
      }
    }, 1200);
  };

  const scheduleMatchCloseoutAlerts = ({ event, round, course, nextRoundScores }) => {
    if (!user || !event || !round) return;
    const fmt = getFormatById(round.format);
    if (fmt.scoring !== 'match') return;

    const timerKey = `closeout_${event.id}_${round.id}`;
    if (autoAlertTimersRef.current[timerKey]) {
      clearTimeout(autoAlertTimersRef.current[timerKey]);
    }
    autoAlertTimersRef.current[timerKey] = setTimeout(async () => {
      delete autoAlertTimersRef.current[timerKey];
      try {
        const playersById = {};
        (event.roster || []).forEach((rp) => {
          playersById[rp.playerId] = { ...rp, id: rp.playerId };
        });
        const holes = course?.holes || DEFAULT_PAR72_HOLES;
        const rSum = summarizeRound(round, {
          playersById,
          scoresByPlayerId: nextRoundScores,
          holes,
          course,
          useNet: round.useNet !== false,
          useCourseHandicap
        });

        const firstNames = (ids) =>
          (ids || [])
            .map((pid) => (playersById[pid]?.name || '').split(' ')[0])
            .filter(Boolean)
            .join(' & ');

        for (const grp of rSum.groups || []) {
          for (const res of grp.evaluatedMatches || []) {
            const matchId = String(res.matchId || 'm1').replace(/[^a-zA-Z0-9_-]/g, '_');
            const docId = `tt_auto_${event.id}_${round.id}_closeout_${matchId}`;
            const status = res.statusText || '';
            const ampMatch = status.match(/(\d+\s*&\s*\d+)/);
            if (res.isComplete && ampMatch && res.sideALead !== 0) {
              const aWon = res.sideALead > 0;
              const winnersLabel = firstNames(aWon ? res.sideA : res.sideB) || (aWon ? 'Side A' : 'Side B');
              const losersLabel = firstNames(aWon ? res.sideB : res.sideA) || (aWon ? 'Side B' : 'Side A');
              const alert = buildCloseoutAutoAlert({
                winnersLabel,
                losersLabel,
                marginText: ampMatch[1]
              });
              if (alert) {
                await setDoc(publicDoc('golf_messages', docId), {
                  kind: 'trash_talk',
                  isAuto: true,
                  alertType: alert.alertType,
                  alertBadge: alert.badge,
                  eventId: event.id,
                  roundId: round.id,
                  roundName: round.name || '',
                  senderName: winnersLabel,
                  body: alert.body,
                  authorUid: user.uid,
                  createdAt: Date.now()
                });
                dispatchEventPush({
                  eventId: event.id,
                  category: 'closeouts',
                  title: `Match Closed Out · ${ampMatch[1]}`,
                  body: alert.body,
                  url: '/',
                  tag: `hf-closeout-${round.id}-${matchId}`,
                });
              }
            } else {
              await deleteDoc(publicDoc('golf_messages', docId)).catch(() => {});
            }
          }
        }
      } catch {
        // Ignore transient sync errors
      }
    }, 1200);
  };

  const handlePostTrashTalk = async ({ body, photoDataUrl = null, roundId, roundName }) => {
    const cleanBody = (body || '').trim();
    const rawPhotoUrl =
      typeof photoDataUrl === 'string'
        ? photoDataUrl
        : typeof photoDataUrl?.dataUrl === 'string'
        ? photoDataUrl.dataUrl
        : null;
    const validPhoto =
      rawPhotoUrl &&
      /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawPhotoUrl) &&
      rawPhotoUrl.length <= 560000
        ? rawPhotoUrl
        : null;
    if (photoDataUrl && !validPhoto) {
      showToast('Photo could not be uploaded — please try again.', 'error');
      return false;
    }
    if (!user || !activeEvent || !playingAsPlayer || (!cleanBody && !validPhoto)) return false;
    const id = `tt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const playerTeam = (activeEvent.teams || []).find((t) => t.id === playingAsPlayer.teamId);
    try {
      await setDoc(publicDoc('golf_messages', id), {
        kind: 'trash_talk',
        eventId: activeEvent.id,
        roundId: roundId || activeRound?.id || null,
        roundName: roundName || activeRound?.name || '',
        playerId: playingAsPlayer.playerId,
        senderName: playingAsPlayer.name,
        teamId: playingAsPlayer.teamId || '',
        teamName: playerTeam?.name || '',
        teamColor: playerTeam?.color || '',
        body: cleanBody.slice(0, 240),
        ...(validPhoto ? { photoDataUrl: validPhoto } : {}),
        authorUid: user.uid,
        createdAt: Date.now()
      });
      showToast(validPhoto ? 'Photo dropped on the board!' : 'Trash talk posted!');
      dispatchEventPush({
        eventId: activeEvent.id,
        category: 'trashTalk',
        title: validPhoto
          ? `${playingAsPlayer.name} dropped a photo`
          : `${playingAsPlayer.name} in Trash Talk`,
        body: cleanBody || 'New clubhouse photo posted on the board!',
        url: '/',
        tag: `hf-tt-${activeEvent.id}`,
      });
      return true;
    } catch (err) {
      console.error('Post trash talk error:', err);
      showToast('Could not post message', 'error');
      return false;
    }
  };

  const handleDeleteSpectatorMessage = async (messageId) => {
    if (!user || !messageId) return;
    try {
      await deleteDoc(publicDoc('golf_messages', messageId));
      showToast('Message removed');
    } catch (err) {
      console.error('Delete spectator message error:', err);
      showToast('Failed to remove message', 'error');
    }
  };

  useEffect(() => {
    setConfirmClearUpdates(false);
  }, [activeEventId, commissionerUnlocked]);

  const handleClearLiveCourseUpdates = async () => {
    if (!user || !activeEvent || !commissionerUnlocked || clearingUpdates) return;
    setClearingUpdates(true);
    try {
      const actSnap = await getDocs(
        query(publicCol('golf_activity'), where('eventId', '==', activeEvent.id))
      );
      if (actSnap.empty) {
        showToast('Live Course Updates are already clear');
        setConfirmClearUpdates(false);
        return;
      }
      const refs = actSnap.docs.map((d) => d.ref);
      const CHUNK_SIZE = 400;
      for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        refs.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
      setConfirmClearUpdates(false);
      showToast(`Cleared ${refs.length} live course update${refs.length === 1 ? '' : 's'}`);
    } catch (err) {
      console.error('Clear live course updates error:', err);
      showToast('Failed to clear live course updates', 'error');
    } finally {
      setClearingUpdates(false);
    }
  };

  const totalEventActivitiesCount = useMemo(() => {
    if (!activeEvent) return 0;
    return activities.filter((a) => a.eventId === activeEvent.id).length;
  }, [activities, activeEvent]);

  const eventActivities = useMemo(() => {
    if (!activeEvent) return [];
    return activities.filter((a) => a.eventId === activeEvent.id).slice(0, 6);
  }, [activities, activeEvent]);

  const availableGroups = useMemo(() => {
    const roundGroups = activeRound?.groups || [];
    if (roundGroups.length > 0) {
      return roundGroups.map((g, idx) => {
        const ids = [];
        (g.matches || []).forEach((m) => {
          [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
            if (pid && !ids.includes(pid)) ids.push(pid);
          });
        });
        const startH = Math.min(18, Math.max(1, Number(g.startingHole) || 1));
        return {
          id: g.id || `group-${idx + 1}`,
          name: g.name || `Group ${idx + 1}`,
          teeTime: g.teeTime || '',
          startingHole: startH,
          ids
        };
      });
    }
    if (!activeEvent?.roster) return [];
    const nums = Array.from(new Set(activeEvent.roster.map((p) => p.group || 1))).sort((a, b) => a - b);
    return nums.map((num) => ({
      id: `legacy-${num}`,
      name: `Group ${num}`,
      teeTime: '',
      startingHole: 1,
      ids: activeEvent.roster.filter((p) => (p.group || 1) === num).map((p) => p.playerId)
    }));
  }, [activeEvent, activeRound]);

  const handleScoreMatchGroup = (group) => {
    const ids = [];
    (group.matches || []).forEach((m) => {
      [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
        if (pid && !ids.includes(pid)) ids.push(pid);
      });
    });
    const startH = Math.min(18, Math.max(1, Number(group.startingHole) || 1));
    if (ids.length > 0) {
      setSelectedMatchGroup({
        groupId: group.id,
        name: group.name || 'Match Group',
        teeTime: group.teeTime || '',
        startingHole: startH,
        ids
      });
      setScorecardFilter('matchGroup');
    }
    setActiveTab('scorecard');
  };

  const handleAttestGroupCard = async (attestKey, payload) => {
    if (!activeEvent || !activeRound || !attestKey) return;
    const actorName = playingAsPlayer?.name || (commissionerUnlocked ? 'Commissioner' : 'Golfer');
    const record = {
      attestedBy: payload?.attestedBy || actorName,
      attestedAt: Date.now(),
      groupName: payload?.groupName || '',
      playerIds: Array.isArray(payload?.playerIds) ? payload.playerIds : []
    };
    await updateActiveRoundFields(activeRound.id, (r) => ({
      ...r,
      groupAttestations: {
        ...(r.groupAttestations || {}),
        [attestKey]: record
      }
    }));
    showToast(`Card attested by ${record.attestedBy}`);
  };

  const handleClearGroupAttestation = async (attestKey) => {
    if (!activeEvent || !activeRound || !attestKey) return;
    if (!commissionerUnlocked) {
      showToast('Only the Commissioner can unlock an attested scorecard.', 'error');
      return;
    }
    await updateActiveRoundFields(activeRound.id, (r) => {
      const next = { ...(r.groupAttestations || {}) };
      delete next[attestKey];
      return { ...r, groupAttestations: next };
    });
    showToast('Card unlocked — golfers can now edit and re-attest');
  };

  const activeRoundFormat = getFormatById(activeRound?.format);
  const isGroupScrambleRound = Boolean(activeRoundFormat.isGroupScramble);
  const isCaptainsChoiceRound = Boolean(activeRoundFormat.isScramble);

  const roundPairCards = useMemo(() => {
    if (!activeEvent || !activeRound || !isCaptainsChoiceRound) return [];
    const rosterById = {};
    (activeEvent.roster || []).forEach((rp) => {
      rosterById[rp.playerId] = rp;
    });
    const teamsById = {};
    matchTeams.forEach((t) => {
      teamsById[t.id] = t;
    });

    const cards = [];
    (activeRound.groups || []).forEach((group, gIdx) => {
      const groupId = group.id || `group-${gIdx + 1}`;
      const groupName = group.name || `Group ${gIdx + 1}`;

      if (isGroupScrambleRound) {
        const scrambleSize = [2, 3, 4].includes(Number(activeRound?.scrambleGroupSize))
          ? Number(activeRound.scrambleGroupSize)
          : 4;
        const sideAIds = [];
        const sideBIds = [];
        let sideATeamId = '';
        let sideBTeamId = '';
        (group.matches || []).forEach((match) => {
          if (!sideATeamId && match.sideATeamId) sideATeamId = match.sideATeamId;
          if (!sideBTeamId && match.sideBTeamId) sideBTeamId = match.sideBTeamId;
          (match.sideA || []).forEach((id) => {
            if (id && !sideAIds.includes(id)) sideAIds.push(id);
          });
          (match.sideB || []).forEach((id) => {
            if (id && !sideBIds.includes(id)) sideBIds.push(id);
          });
        });

        const isTwoPersonInGroup =
          scrambleSize === 2 || (sideAIds.length > 0 && sideBIds.length > 0);

        if (isTwoPersonInGroup) {
          [
            { sideKey: 'A', ids: sideAIds, explicitTeamId: sideATeamId, colorIdx: gIdx * 2 },
            { sideKey: 'B', ids: sideBIds, explicitTeamId: sideBTeamId, colorIdx: gIdx * 2 + 1 }
          ].forEach(({ sideKey, ids, explicitTeamId, colorIdx }) => {
            const members = ids.map((id) => rosterById[id]).filter(Boolean);
            if (members.length === 0) return;
            const inferredTeamId = members.find((m) => m.teamId)?.teamId || explicitTeamId;
            const fallbackColor = TEAM_COLOR_PALETTE[colorIdx % TEAM_COLOR_PALETTE.length].hex;
            const team = (inferredTeamId && teamsById[inferredTeamId]) || {
              id: `${groupId}-${sideKey}`,
              name: `${groupName} · Team ${sideKey === 'A' ? '1' : '2'}`,
              color: fallbackColor
            };
            const memberCourseHcps = members.map((m) =>
              calculateCourseHandicap(
                m.handicap,
                activeCourse,
                activeCourse?.parTotal,
                useCourseHandicap
              )
            );
            cards.push({
              key: `${groupId}-scramble-${sideKey}`,
              groupId,
              groupName,
              teeTime: group.teeTime || '',
              team,
              players: members,
              playerIds: members.map((m) => m.playerId),
              label: members.map((m) => m.name.split(' ')[0]).join(' & '),
              teamHcp: getScrambleTeamHandicap(memberCourseHcps)
            });
          });
          return;
        }

        const allIds = [...sideAIds, ...sideBIds.filter((id) => !sideAIds.includes(id))];
        const members = allIds.map((id) => rosterById[id]).filter(Boolean);
        if (members.length === 0) return;
        const inferredTeamId = members.find((m) => m.teamId)?.teamId || sideATeamId;
        const fallbackColor = TEAM_COLOR_PALETTE[gIdx % TEAM_COLOR_PALETTE.length].hex;
        const team = (inferredTeamId && teamsById[inferredTeamId]) || {
          id: groupId,
          name: groupName,
          color: fallbackColor
        };
        const memberCourseHcps = members.map((m) =>
          calculateCourseHandicap(
            m.handicap,
            activeCourse,
            activeCourse?.parTotal,
            useCourseHandicap
          )
        );
        cards.push({
          key: `${groupId}-scramble`,
          groupId,
          groupName,
          teeTime: group.teeTime || '',
          team,
          players: members,
          playerIds: members.map((m) => m.playerId),
          label: members.map((m) => m.name.split(' ')[0]).join(' · '),
          teamHcp: getScrambleTeamHandicap(memberCourseHcps)
        });
        return;
      }

      (group.matches || []).forEach((match, mIdx) => {
        [
          { sideKey: 'A', ids: match.sideA || [], fallbackTeam: matchTeamA, explicitTeamId: match.sideATeamId },
          { sideKey: 'B', ids: match.sideB || [], fallbackTeam: matchTeamB, explicitTeamId: match.sideBTeamId }
        ].forEach(({ sideKey, ids, fallbackTeam, explicitTeamId }) => {
          const members = ids.map((id) => rosterById[id]).filter(Boolean);
          if (members.length === 0) return;
          const inferredTeamId = members.find((m) => m.teamId)?.teamId || explicitTeamId;
          const team = (inferredTeamId && teamsById[inferredTeamId]) || fallbackTeam;
          const memberCourseHcps = members.map((m) =>
            calculateCourseHandicap(
              m.handicap,
              activeCourse,
              activeCourse?.parTotal,
              useCourseHandicap
            )
          );
          cards.push({
            key: `${groupId}-${match.id || mIdx}-${sideKey}`,
            groupId,
            groupName,
            teeTime: group.teeTime || '',
            team,
            players: members,
            playerIds: members.map((m) => m.playerId),
            label: members.map((m) => m.name).join(' & '),
            teamHcp: getTeamFormatHandicap(memberCourseHcps, activeRound?.format)
          });
        });
      });
    });
    return cards;
  }, [
    activeEvent,
    activeRound,
    activeCourse,
    useCourseHandicap,
    isCaptainsChoiceRound,
    isGroupScrambleRound,
    matchTeams,
    matchTeamA,
    matchTeamB
  ]);

  const filteredPairCards = useMemo(() => {
    if (!isCaptainsChoiceRound) return [];
    if (scorecardFilter === 'matchGroup' && selectedMatchGroup) {
      const byGroup = roundPairCards.filter((c) => c.groupId === selectedMatchGroup.groupId);
      if (byGroup.length > 0) return byGroup;
      return roundPairCards.filter((c) =>
        c.playerIds.some((id) => selectedMatchGroup.ids?.includes(id))
      );
    }
    if (scorecardFilter.startsWith('cc-group-')) {
      const targetId = scorecardFilter.replace('cc-group-', '');
      return roundPairCards.filter((c) => c.groupId === targetId);
    }
    if (scorecardFilter === 'mine' && playingAsPlayer) {
      const mine = roundPairCards.filter((c) => c.playerIds.includes(playingAsPlayer.playerId));
      return mine.length > 0 ? mine : roundPairCards;
    }
    if (scorecardFilter === 'myGroup' && playingAsPlayer) {
      const myPair = roundPairCards.find((c) => c.playerIds.includes(playingAsPlayer.playerId));
      if (myPair) return roundPairCards.filter((c) => c.groupId === myPair.groupId);
    }
    return roundPairCards;
  }, [isCaptainsChoiceRound, roundPairCards, scorecardFilter, selectedMatchGroup, playingAsPlayer]);

  const getPairHoleGross = (playerIds, holeNum) => {
    const vals = (playerIds || [])
      .map((pid) =>
        getHoleScoreFromMap(effectiveScoresMap, activeEvent.id, activeRound.id, pid, holeNum)
      )
      .filter((v) => v !== null);
    return vals.length > 0 ? Math.min(...vals) : null;
  };

  const getPairRoundStats = (pair) => {
    const holes = activeCourse?.holes || DEFAULT_PAR72_HOLES;
    const useNet = activeRound?.useNet !== false;
    let grossTotal = 0;
    let netTotal = 0;
    let parThru = 0;
    let thru = 0;
    for (let i = 0; i < 18; i++) {
      const h = holes[i];
      const g = getPairHoleGross(pair.playerIds, h.number);
      if (g !== null) {
        const strokes = useNet ? getStrokesForHole(pair.teamHcp, h.si) : 0;
        grossTotal += g;
        netTotal += g - strokes;
        parThru += h.par;
        thru += 1;
      }
    }
    return {
      thru,
      grossTotal,
      grossToPar: thru > 0 ? grossTotal - parThru : null,
      netTotal,
      netToPar: thru > 0 ? netTotal - parThru : null
    };
  };

  const handlePairScoreChange = async (pair, holeIdx, delta, explicitScore = null) => {
    const check = canEditPairScore(pair);
    if (!check.allowed) {
      showToast(check.reason, 'error');
      if (check.openPicker) setShowPlayingAsModal(true);
      return;
    }
    if (!user || !activeEvent || !activeRound || !pair?.playerIds?.length) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;

    // Read synchronously from optimisticScoresRef first so rapid taps increment accurately
    const firstDocId = `${activeEvent.id}__${activeRound.id}__${pair.playerIds[0]}`;
    const optDoc = optimisticScoresRef.current[firstDocId];
    const currentVal =
      optDoc && Object.prototype.hasOwnProperty.call(optDoc, holeKey)
        ? optDoc[holeKey]
        : getPairHoleGross(pair.playerIds, hole.number);

    const nextVal =
      explicitScore !== null && explicitScore !== undefined
        ? Math.max(1, Math.min(15, Number(explicitScore)))
        : currentVal === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, currentVal + delta));

    const seq = ++writeSeqRef.current;
    pair.playerIds.forEach((pid) => {
      const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
      setOptimisticHole(docId, holeKey, nextVal, seq);
    });

    const eventSnap = activeEvent;
    const roundSnap = activeRound;
    const editorName = playingAsPlayer?.name || 'Pair';
    const sessionId = clientSessionIdRef.current;
    const writeKey = `pair:${eventSnap.id}__${roundSnap.id}__${pair.key}__${holeKey}`;

    scheduleDebouncedScoreWrite(
      writeKey,
      async () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setOfflineSavedCount((c) => c + 1);
        }

        const term = getScoreTerm(nextVal, hole.par);
        const actId = `act_${eventSnap.id}_${roundSnap.id}_${pair.key}_h${hole.number}`;
        const msg =
          nextVal - hole.par <= -1
            ? `${pair.label} posted a ${term} (${nextVal}) on Hole ${hole.number}!`
            : `${pair.label} scored ${nextVal} (${term}) on Hole ${hole.number}`;

        try {
          const batch = writeBatch(db);
          pair.playerIds.forEach((pid) => {
            const docId = `${eventSnap.id}__${roundSnap.id}__${pid}`;
            batch.set(
              publicDoc('golf_scores', docId),
              {
                eventId: eventSnap.id,
                roundId: roundSnap.id,
                playerId: pid,
                [holeKey]: nextVal,
                updatedAt: Date.now(),
                updatedBy: editorName,
                updatedBySession: sessionId
              },
              { merge: true }
            );
          });
          batch.set(publicDoc('golf_activity', actId), {
            eventId: eventSnap.id,
            roundId: roundSnap.id,
            playerId: pair.playerIds[0],
            playerName: pair.label,
            holeNumber: hole.number,
            gross: nextVal,
            par: hole.par,
            term,
            message: msg,
            createdAt: Date.now()
          });
          await batch.commit();

          pair.playerIds.forEach((pid) => {
            const docId = `${eventSnap.id}__${roundSnap.id}__${pid}`;
            clearOptimisticHoleIfCurrent(docId, holeKey, seq);
          });

          scheduleHoleAutoAlert({
            eventId: eventSnap.id,
            roundId: roundSnap.id,
            roundName: roundSnap.name || '',
            targetKey: pair.key,
            subjectName: pair.label,
            holeNumber: hole.number,
            gross: nextVal,
            par: hole.par,
            isTeam: true
          });
        } catch (err) {
          console.error('Pair score update failed:', err);
          if (typeof navigator === 'undefined' || navigator.onLine) {
            showToast('Sync error — retrying...', 'error');
          }
        }
      },
      400
    );
  };

  const handleClearPairHoleScore = async (pair, holeIdx) => {
    const check = canEditPairScore(pair);
    if (!check.allowed) {
      showToast(check.reason, 'error');
      if (check.openPicker) setShowPlayingAsModal(true);
      return;
    }
    if (!user || !activeEvent || !activeRound || !pair?.playerIds?.length) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;

    const seq = ++writeSeqRef.current;
    pair.playerIds.forEach((pid) => {
      const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
      setOptimisticHole(docId, holeKey, null, seq);
    });

    const eventSnap = activeEvent;
    const roundSnap = activeRound;
    const editorName = playingAsPlayer?.name || 'Pair';
    const sessionId = clientSessionIdRef.current;
    const writeKey = `pair:${eventSnap.id}__${roundSnap.id}__${pair.key}__${holeKey}`;

    scheduleDebouncedScoreWrite(
      writeKey,
      async () => {
        try {
          const batch = writeBatch(db);
          pair.playerIds.forEach((pid) => {
            const docId = `${eventSnap.id}__${roundSnap.id}__${pid}`;
            batch.set(
              publicDoc('golf_scores', docId),
              {
                eventId: eventSnap.id,
                roundId: roundSnap.id,
                playerId: pid,
                [holeKey]: null,
                updatedAt: Date.now(),
                updatedBy: editorName,
                updatedBySession: sessionId
              },
              { merge: true }
            );
          });
          await batch.commit();

          pair.playerIds.forEach((pid) => {
            const docId = `${eventSnap.id}__${roundSnap.id}__${pid}`;
            clearOptimisticHoleIfCurrent(docId, holeKey, seq);
          });

          scheduleHoleAutoAlert({
            eventId: eventSnap.id,
            roundId: roundSnap.id,
            roundName: roundSnap.name || '',
            targetKey: pair.key,
            subjectName: pair.label,
            holeNumber: hole.number,
            gross: null,
            par: hole.par,
            isTeam: true
          });
        } catch (err) {
          console.error('Clear pair score error:', err);
        }
      },
      250
    );
  };

  const handleFillBlankPairPars = async (pairsToFill, holeIdx) => {
    if (!canEditActiveRoundScores) {
      showToast('This round is locked. Switch to the Active (LIVE) round to enter scores.', 'error');
      return;
    }
    if (!commissionerUnlocked && !playingAsPlayer) {
      showToast('Select your player profile before editing scores.', 'error');
      setShowPlayingAsModal(true);
      return;
    }
    const editablePairs = (pairsToFill || []).filter((pair) => canEditPairScore(pair).allowed);
    if (editablePairs.length === 0) {
      const firstBlocked = (pairsToFill || []).map((pair) => canEditPairScore(pair)).find((r) => !r.allowed);
      showToast(firstBlocked?.reason || 'You can only fill scores for pairs in your group.', 'error');
      return;
    }
    if (!user || !activeEvent || !activeRound) return;
    flushAllPendingScoreWrites();
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;
    const batch = writeBatch(db);
    let count = 0;

    editablePairs.forEach((pair) => {
      if (getPairHoleGross(pair.playerIds, hole.number) === null) {
        pair.playerIds.forEach((pid) => {
          const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
          batch.set(
            publicDoc('golf_scores', docId),
            {
              eventId: activeEvent.id,
              roundId: activeRound.id,
              playerId: pid,
              [holeKey]: hole.par,
              updatedAt: Date.now(),
              updatedBy: playingAsPlayer?.name || 'Group',
              updatedBySession: clientSessionIdRef.current
            },
            { merge: true }
          );
        });
        count++;
      }
    });

    if (count > 0) {
      showToast(
        isOnline
          ? `Set ${count} blank pair${count > 1 ? 's' : ''} to Par (${hole.par})`
          : `Saved ${count} pair Par${count > 1 ? 's' : ''} locally (will sync when online)`
      );
      try {
        await batch.commit();
      } catch (err) {
        console.error('Fill pair pars error:', err);
      }
    }
  };

  const filteredScorecardPlayers = useMemo(() => {
    if (!activeEvent?.roster) return [];
    const rosterByIds = (ids) =>
      (ids || [])
        .map((pid) => activeEvent.roster.find((p) => p.playerId === pid))
        .filter(Boolean);

    if (scorecardFilter === 'matchGroup' && selectedMatchGroup?.ids?.length) {
      return rosterByIds(selectedMatchGroup.ids);
    }
    if (scorecardFilter === 'mine' && playingAsPlayer) return [playingAsPlayer];
    if (scorecardFilter === 'myGroup' && playingAsPlayer) {
      const myGroup = availableGroups.find((g) => g.ids.includes(playingAsPlayer.playerId));
      if (myGroup) return rosterByIds(myGroup.ids);
      return activeEvent.roster.filter((p) => (p.group || 1) === (playingAsPlayer.group || 1));
    }
    if (scorecardFilter.startsWith('group-')) {
      const targetId = scorecardFilter.replace('group-', '');
      const matched = availableGroups.find((g) => String(g.id) === targetId);
      if (matched) return rosterByIds(matched.ids);
    }
    return activeEvent.roster;
  }, [activeEvent, availableGroups, scorecardFilter, playingAsPlayer, selectedMatchGroup]);

  const handleCopyGroupText = async () => {
    if (!activeEvent || !activeRound) return;
    const emoji = activeEvent.eventType === 'freezer' ? '❄️' : '🔥';
    const lines = [];
    lines.push(`${emoji} ${activeEvent.name.toUpperCase()} — ${activeRound.name}`);
    lines.push(`⛳ ${activeCourse.name} | Join Code: ${activeEvent.joinCode}`);
    lines.push('');

    if (championshipSummary.isGroupScrambleEvent) {
      lines.push('🏆 GROUP SCRAMBLE STANDINGS (LOW GROUP):');
      championshipSummary.groupScrambleStandings.forEach((g, idx) => {
        const scoreStr =
          g.holesPlayed === 0
            ? '–'
            : `${formatToPar(g.netToPar)} (${g.netTotal} Net / ${g.grossTotal} Gross) [Thru ${g.holesPlayed}]`;
        lines.push(`${idx + 1}. ${g.name} — ${scoreStr}`);
      });
    } else {
      if (activeEvent.teamMode === 'teams') {
        const mode = activeEvent.teamScoringMode || 'match_points';
        if (mode === 'field_net') {
          lines.push('🏆 TEAM CUP (FIELD LOW NET):');
          championshipSummary.teamStandingsByNet.forEach((t, idx) => {
            lines.push(
              `${idx + 1}. ${t.name}: ${t.holesPlayed > 0 ? `${formatToPar(t.netToPar)} (${t.netTotal} Net)` : '–'}`
            );
          });
        } else {
          lines.push('🏆 TEAM CUP (MATCH POINTS):');
          championshipSummary.teamStandingsByPoints.forEach((t, idx) => {
            lines.push(`${idx + 1}. ${t.name}: ${formatMatchPts(t.matchPoints)} pts`);
          });
        }
        lines.push('');
      }

      if (!activeEvent.teamOnlyChampion && !championshipSummary.isTeamOnlyEvent) {
        const activeInd = championshipSummary.individualStandings.filter((p) => p.holesPlayed > 0);
        if (activeInd.length > 0) {
          lines.push(
            `👑 INDIVIDUAL CHAMPION (LOW NET · ${championshipSummary.qualifyingRoundNames.join(', ')}):`
          );
          activeInd.forEach((p, idx) => {
            lines.push(
              `${idx + 1}. ${p.name} — ${formatToPar(p.netToPar)} (${p.netTotal} Net) [Thru ${p.holesPlayed}]`
            );
          });
        } else if (fallbackNetStandings.some((r) => r.thru > 0)) {
          lines.push('📊 INDIVIDUAL NET STANDINGS:');
          fallbackNetStandings.forEach((row, idx) => {
            const scoreStr =
              row.thru === 0 ? '–' : `${formatToPar(row.netToPar)} (${row.netTotal} Net)`;
            lines.push(`${idx + 1}. ${row.player.name} — ${scoreStr} [Thru ${row.thru || '-'}]`);
          });
        }
      }
    }

    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Recap copied for group text!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Recap copied for group text!');
    }
  };

  const eventUrl = useMemo(() => {
    if (typeof window === 'undefined' || !activeEvent) return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    if (activeEvent.joinCode) {
      return `${base}?code=${encodeURIComponent(activeEvent.joinCode)}`;
    }
    return `${base}?event=${encodeURIComponent(activeEvent.id)}`;
  }, [activeEvent]);

  const copyTextSafely = async (value) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // fall back to hidden readonly textarea below
    }
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, value.length);
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  };

  const handleCopyEventLink = async () => {
    if (!eventUrl) return;
    await copyTextSafely(eventUrl);
    showToast('Event Link copied for golfers!');
  };

  const spectatorUrl = useMemo(() => {
    if (typeof window === 'undefined' || !activeEvent) return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    const eventParam = activeEvent.joinCode
      ? `&code=${encodeURIComponent(activeEvent.joinCode)}`
      : `&event=${encodeURIComponent(activeEvent.id)}`;
    return `${base}?spectator=1${eventParam}`;
  }, [activeEvent]);

  const handleCopySpectatorLink = async () => {
    if (!spectatorUrl) return;
    await copyTextSafely(spectatorUrl);
    showToast('Family Spectator Link copied!');
  };

  if (loadingData || !activeEvent || !activeRound) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#6E1419] via-[#5A1014] to-[#430A0D] text-[#FBF9F2] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl overflow-hidden shadow-2xl ring-1 ring-[#C8A24A]/50 mb-6 animate-pulse">
          <img
            src={heaterCrestRed}
            alt="The Sandhills Heater Classic Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight text-[#FBF9F2]">
          The Sandhills Heater Classic
        </h1>
        <p className="text-sm text-[#E3DEC9]/80 mt-2 max-w-xs">
          Connecting to live multiplayer leaderboard and syncing courses &amp; scorecards...
        </p>
      </div>
    );
  }

  const activeHole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[activeHoleIdx] || DEFAULT_PAR72_HOLES[0];
  const modalRosterPlayer = (activeEvent.roster || []).find((p) => p.playerId === modalPlayerId);

  const navTabs = [
    { id: 'leaderboard', label: 'Board', icon: Trophy },
    { id: 'matches', label: 'Matches', icon: Shield },
    ...(!isSpectator
      ? [{ id: 'scorecard', label: 'Scorecard', icon: ClipboardList }]
      : []),
    { id: 'history', label: 'History & Stats', mobileLabel: 'History', icon: Crown },
    ...(!isSpectator
      ? [{ id: 'setup', label: 'Events & Setup', mobileLabel: 'Setup', icon: Settings }]
      : [])
  ];

  return (
    <div
      className={`min-h-screen min-h-[100dvh] ${theme.surfaceBg} text-[#1C2421] ${
        activeTab === 'scorecard'
          ? 'pb-[calc(7.5rem+env(safe-area-inset-bottom))]'
          : 'pb-[calc(6rem+env(safe-area-inset-bottom))]'
      } sm:pb-12 font-sans`}
    >
      {toast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[80] pointer-events-none max-w-[92vw]"
          style={{ top: 'calc(1rem + env(safe-area-inset-top))' }}
        >
          <div
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full shadow-xl text-sm font-semibold border ${
              toast.type === 'error'
                ? 'bg-red-900 text-white border-red-700'
                : toast.type === 'info'
                ? 'bg-amber-900 text-white border-amber-600'
                : `${theme.headerBg} text-white ${theme.headerBorder}`
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-300" />
            ) : toast.type === 'info' ? (
              <WifiOff className="w-4 h-4 text-amber-300" />
            ) : (
              <CheckCircle2 className={`w-4 h-4 ${theme.accentText}`} />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* SOLID iOS STATUS-BAR SHIELD (prevents iOS Safari/PWA top-edge blur over scrolled content) */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-50 pointer-events-none"
        style={{
          height: 'env(safe-area-inset-top)',
          backgroundColor: theme.primaryHex
        }}
      />

      {/* TOP HEADER */}
      <header className={`${theme.headerBg} text-white border-b-4 ${theme.headerBorder} sticky top-0 z-30 shadow-md`} style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className={`max-w-4xl mx-auto px-3 sm:px-4 ${mobileHeaderCompact ? 'py-2 sm:py-2.5' : 'py-2.5'}`}>
          <div
            className={`${
              mobileHeaderCompact ? 'hidden sm:flex' : 'flex'
            } items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 text-[11px]`}
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/25 border border-white/10 font-semibold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    !isOnline
                      ? 'bg-amber-400'
                      : hasPendingWrites
                      ? 'bg-sky-400 animate-pulse'
                      : syncStatus === 'live'
                      ? 'bg-emerald-400 animate-pulse'
                      : syncStatus === 'error'
                      ? 'bg-red-400'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
                {!isOnline
                  ? hasPendingWrites
                    ? 'Offline · Saved Locally'
                    : 'Offline Mode'
                  : hasPendingWrites
                  ? 'Syncing Scores...'
                  : syncStatus === 'live'
                  ? 'Live Sync On'
                  : syncStatus === 'error'
                  ? 'Reconnecting'
                  : 'Syncing...'}
              </span>
              {!isSpectator && (
                <span className="hidden sm:inline text-white/60 font-mono">
                  Code: {activeEvent.joinCode}
                </span>
              )}
            </div>

            {isSpectator ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 font-bold text-white">
                <Eye className={`w-3.5 h-3.5 ${theme.accentText}`} />
                Family Spectator View
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    commissionerUnlocked
                      ? setCommissionerUnlocked(false)
                      : setShowPinPrompt(true)
                  }
                  className={`flex items-center gap-1 px-2 py-1 rounded-full transition-colors font-semibold ${
                    commissionerUnlocked
                      ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/40 hover:bg-emerald-500/35'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                  title={
                    commissionerUnlocked
                      ? 'Commissioner Mode Unlocked (Tap to lock)'
                      : 'Unlock Commissioner Mode'
                  }
                >
                  {commissionerUnlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-white/70" />
                  )}
                  <span className="hidden sm:inline">
                    {commissionerUnlocked ? 'Commish' : 'Lock'}
                  </span>
                </button>

                <button
                  onClick={() => setShowPlayingAsModal(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 transition-colors font-semibold"
                >
                  <UserCheck className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  <span className="max-w-[115px] truncate">
                    {playingAsPlayer ? playingAsPlayer.name.split(' ')[0] : 'Choose Profile'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPlayerGuideModal(true)}
                  className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/10 text-white/90 hover:bg-white/20 transition-colors font-semibold"
                  title="Player Quick-Start Guide"
                >
                  <BookOpen className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  <span className="hidden sm:inline">Guide</span>
                </button>

                <PWAInstallButton theme={theme} variant="header" />

                <button
                  onClick={() => setShowShareModal(true)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full ${theme.accentBg} ${theme.accentDarkText} font-bold hover:opacity-90`}
                  title="Share / Join Event"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Share / Join</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <button
              onClick={() => !isSpectator && setShowEventSwitcherModal(true)}
              className={`text-left group min-w-0 flex-1 ${isSpectator ? 'cursor-default' : ''}`}
              title={isSpectator ? activeEvent.name : 'Switch Event'}
            >
              <div className="flex items-center gap-2 min-w-0">
                {activeEvent.eventType === 'freezer' ? (
                  <Snowflake className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                ) : activeEvent.eventType === 'heater' ? (
                  <Flame className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                ) : (
                  <Flag className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                )}
                <h1 className={`text-lg sm:text-xl font-bold font-serif tracking-tight truncate ${!isSpectator ? 'group-hover:underline' : ''}`}>
                  {activeEvent.name}
                </h1>
                {!isSpectator && <ChevronRight className="w-4 h-4 text-white/60 shrink-0" />}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-white/80 mt-0.5 min-w-0">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeCourse.name}</span>
                <span className="shrink-0">•</span>
                <span className={`font-semibold shrink-0 ${theme.accentText}`}>
                  {MATCH_FORMATS.find((f) => f.id === activeRound.format)?.shortLabel ||
                    ROUND_FORMATS.find((f) => f.id === activeRound.format)?.short ||
                    'Stroke Play'}
                </span>
                {activeEvent.rounds.length > 1 && mobileHeaderCompact && (
                  <>
                    <span className="sm:hidden shrink-0">•</span>
                    <span className="sm:hidden text-white/90 font-semibold truncate">
                      {activeRound.name}
                    </span>
                  </>
                )}
                {activeRound.status === 'live' && activeEvent.rounds.length <= 1 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 text-[10px] font-extrabold uppercase tracking-wide shrink-0 leading-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    Live
                  </span>
                )}
              </div>
            </button>

            {/* Mobile: compact 1-tap round strip (only when event has 2+ rounds; collapses on scroll) */}
            {activeEvent.rounds.length > 1 && (
              <div
                className={`${
                  mobileHeaderCompact ? 'hidden' : 'flex'
                } sm:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5`}
                role="tablist"
                aria-label="Select Round"
              >
                {activeEvent.rounds.map((r) => {
                  const isActRound = r.id === activeRound.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSelectRound(r.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                        isActRound
                          ? 'bg-white text-stone-900 border-white shadow-xs'
                          : 'bg-black/25 text-white/85 border-white/20 hover:bg-black/35'
                      }`}
                    >
                      {r.status === 'live' && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isActRound ? 'bg-emerald-600 animate-pulse' : 'bg-emerald-300 animate-pulse'
                          }`}
                        />
                      )}
                      <span>{r.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Desktop: tidy round dropdown when 2+ rounds */}
            {activeEvent.rounds.length > 1 && (
              <div className="hidden sm:block shrink-0">
                <select
                  value={activeRound.id}
                  onChange={(e) => handleSelectRound(e.target.value)}
                  aria-label="Select Round"
                  className="bg-black/25 text-white text-xs font-bold px-2.5 py-2 rounded-lg border border-white/25 focus:outline-none focus:ring-2 focus:ring-white/50"
                >
                  {activeEvent.rounds.map((r) => (
                    <option key={r.id} value={r.id} className="text-stone-900">
                      {r.name} {r.status === 'live' ? '(LIVE)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <nav className="hidden sm:flex items-center gap-1 mt-3 pt-2 border-t border-white/10">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const isAct = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                    isAct ? 'bg-white text-stone-900 shadow-sm' : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isAct ? '' : theme.accentText}`} />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* OFFLINE DEAD-ZONE BANNER */}
      {!isOnline && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 px-3 py-2 text-xs font-medium">
          <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 text-center">
            <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>
              <strong>Dead-Zone Protection Active:</strong> Keep entering scores as normal — they&apos;re saved on this device and will sync automatically once signal returns.
            </span>
          </div>
        </div>
      )}

      {/* PRE-TRIP GHIN HANDICAP CHECK-IN BANNER */}
      {!isSpectator &&
        activeEvent.handicapCheckInOpen &&
        activeTab !== 'setup' &&
        (!playingAsPlayer || playingAsPlayer.checkInStatus !== 'verified') && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-3 py-2 text-xs">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                {!playingAsPlayer ? (
                  <span className="truncate sm:whitespace-normal">
                    <strong>Pre-Trip GHIN Check-In Open:</strong> Pick your name to confirm or update your Handicap Index.
                  </span>
                ) : playingAsPlayer.checkInStatus === 'pending' ? (
                  <span className="truncate sm:whitespace-normal">
                    <strong>GHIN Update Pending:</strong>{' '}
                    {formatHandicapIndex(playingAsPlayer.handicap)} →{' '}
                    {formatHandicapIndex(playingAsPlayer.pendingHandicap)} awaiting Commissioner approval.
                  </span>
                ) : (
                  <span className="truncate sm:whitespace-normal">
                    <strong>GHIN Check-In Open:</strong> Confirm your Index (
                    {formatHandicapIndex(playingAsPlayer.handicap)}) before tee-off.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowPlayingAsModal(true)}
                className="shrink-0 px-3 py-1 rounded-lg bg-amber-900 text-white font-bold text-[11px] hover:bg-amber-950 transition-colors"
              >
                {!playingAsPlayer
                  ? 'Choose Profile'
                  : playingAsPlayer.checkInStatus === 'pending'
                  ? 'View'
                  : 'Check In'}
              </button>
            </div>
          </div>
        )}

      {/* MAIN CONTENT */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4">

        {/* TAB 1: BOARD */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-4">
            {(activeEvent.location ||
              activeEvent.datesLabel ||
              activeEvent.tripNotes ||
              activeEvent.photoAlbumUrl) && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-stone-700">
                      {activeEvent.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className={`w-3.5 h-3.5 ${theme.primaryIconText}`} />
                          {activeEvent.location}
                        </span>
                      )}
                      {activeEvent.datesLabel && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-amber-600" />
                          {activeEvent.datesLabel}
                        </span>
                      )}
                    </div>
                    {activeEvent.tripNotes && (
                      <p className="text-xs text-stone-600 leading-relaxed">
                        {activeEvent.tripNotes}
                      </p>
                    )}
                  </div>
                  {(() => {
                    const rawUrl = String(activeEvent.photoAlbumUrl || '').trim();
                    if (!rawUrl) return null;
                    let safeHref = null;
                    try {
                      const candidate = /^https?:\/\//i.test(rawUrl)
                        ? rawUrl
                        : /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(rawUrl)
                        ? `https://${rawUrl}`
                        : null;
                      if (candidate) {
                        const parsed = new URL(candidate);
                        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                          safeHref = parsed.toString();
                        }
                      }
                    } catch {
                      safeHref = null;
                    }
                    if (!safeHref) return null;
                    return (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${theme.headerBg} text-white hover:opacity-95 shrink-0`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Trip Photo Album
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    );
                  })()}
                </div>

                {isSpectator && (activeEvent.rounds || []).length > 0 && (
                  <div className="pt-2 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeEvent.rounds.map((r) => {
                      const crs = coursesById[r.courseId];
                      const isLive = r.status === 'live';
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setActiveRoundId(r.id)}
                          className={`text-left px-2.5 py-2 rounded-xl border text-xs transition-all ${
                            r.id === activeRound.id
                              ? `${theme.primaryBorder} ${theme.softBg50}`
                              : 'border-stone-200 bg-stone-50/60 hover:bg-stone-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-stone-900 truncate">{r.name}</span>
                            {isLive ? (
                              <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded ${theme.livePill}`}>
                                Live
                              </span>
                            ) : r.status === 'completed' ? (
                              <span className="text-[10px] font-bold uppercase text-stone-400">
                                Final
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-stone-400">
                                Upcoming
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate mt-0.5">
                            {crs?.name || 'Course TBD'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <ChampionshipBoard
              theme={theme}
              rounds={activeEvent.rounds || []}
              teams={matchTeams}
              teamA={matchTeamA}
              teamB={matchTeamB}
              defaultTeamScoringMode={activeEvent.teamScoringMode || 'match_points'}
              players={matchPlayers}
              scoresByRoundId={scoresByRoundId}
              holesByRoundId={holesByRoundId}
              courseByRoundId={courseByRoundId}
              useCourseHandicap={useCourseHandicap}
              fallbackHoles={DEFAULT_PAR72_HOLES}
              onSelectPlayer={(playerId) => setModalPlayerId(playerId)}
              activeRoundName={activeRound.name}
              activeRoundId={activeRound.id}
              hideIndividual={Boolean(activeEvent.teamOnlyChampion) || championshipSummary.isTeamOnlyEvent}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl px-4 py-2.5 border border-stone-200 shadow-xs text-xs">
              <button
                type="button"
                onClick={handleCopyGroupText}
                className="font-bold text-stone-800 hover:underline inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5 text-stone-500" /> Copy Standings Recap
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className={`font-bold ${theme.primaryText} hover:underline inline-flex items-center gap-1`}
              >
                View Round Matches <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <RoundAwards
              theme={theme}
              rounds={activeEvent.rounds || []}
              activeRoundId={activeRound.id}
              activeRoundName={activeRound.name}
              players={matchPlayers}
              teams={matchTeams}
              scoresByRoundId={scoresByRoundId}
              holesByRoundId={holesByRoundId}
              courseByRoundId={courseByRoundId}
              fallbackHoles={DEFAULT_PAR72_HOLES}
              useCourseHandicap={useCourseHandicap}
            />

            <TrashTalkBoard
              theme={theme}
              messages={spectatorMessages}
              activeEvent={activeEvent}
              activeRound={activeRound}
              playingAsPlayer={playingAsPlayer}
              teamsById={Object.fromEntries((activeEvent.teams || []).map((t) => [t.id, t]))}
              currentUid={user?.uid || null}
              isSpectator={isSpectator}
              canModerate={!isSpectator && commissionerUnlocked}
              onSelectProfile={() => setShowPlayingAsModal(true)}
              onPostMessage={handlePostTrashTalk}
              onDeleteMessage={handleDeleteSpectatorMessage}
            />

            <SpectatorMessageBoard
              theme={theme}
              messages={spectatorMessages}
              activeEvent={activeEvent}
              activeRound={activeRound}
              isSpectator={isSpectator}
              canDelete={!isSpectator && commissionerUnlocked}
              onPostMessage={handlePostSpectatorMessage}
              onDeleteMessage={handleDeleteSpectatorMessage}
            />

            {eventActivities.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                    <Radio className={`w-3.5 h-3.5 ${theme.liveIcon}`} />
                    Live Course Updates
                  </div>
                  {!isSpectator && commissionerUnlocked && (
                    <div className="flex items-center gap-1.5">
                      {confirmClearUpdates ? (
                        <>
                          <button
                            type="button"
                            disabled={clearingUpdates}
                            onClick={handleClearLiveCourseUpdates}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 transition-colors"
                          >
                            {clearingUpdates ? 'Clearing...' : 'Confirm Clear'}
                          </button>
                          <button
                            type="button"
                            disabled={clearingUpdates}
                            onClick={() => setConfirmClearUpdates(false)}
                            className="text-[11px] font-bold px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearUpdates(true)}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" /> Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {eventActivities.slice(0, 4).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-stone-100 last:border-0"
                    >
                      <span className="text-stone-700 font-medium">{act.message}</span>
                      <span className="text-[10px] text-stone-400 shrink-0">
                        {timeAgo(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MATCHES & PAIRINGS */}
        {activeTab === 'matches' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(activeEvent.rounds || []).map((r) => {
                const isAct = r.id === activeRound.id;
                const fmtLabel = MATCH_FORMATS.find((f) => f.id === r.format)?.shortLabel;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRound(r.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                      isAct
                        ? `${theme.headerBg} text-white border-transparent shadow-sm`
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {r.name}
                    {fmtLabel ? ` · ${fmtLabel}` : ''}
                  </button>
                );
              })}
            </div>

            <RoundMatches
              theme={theme}
              round={activeRound}
              teams={matchTeams}
              teamA={matchTeamA}
              teamB={matchTeamB}
              players={matchPlayers}
              scoresByPlayerId={scoresByRoundId[activeRound.id] || {}}
              holes={activeCourse.holes || DEFAULT_PAR72_HOLES}
              course={activeCourse}
              useCourseHandicap={useCourseHandicap}
              canEdit={!isSpectator && commissionerUnlocked}
              isSpectator={isSpectator}
              onUpdateRound={(patch) =>
                updateActiveRoundFields(activeRound.id, (r) => ({ ...r, ...patch }))
              }
              onSelectGroupForScoring={isSpectator ? undefined : handleScoreMatchGroup}
            />
          </div>
        )}

        {/* TAB 3: SCORECARD */}
        {!isSpectator && activeTab === 'scorecard' && (
          <ScorecardTab
            theme={theme}
            activeEvent={activeEvent}
            activeRound={activeRound}
            activeCourse={activeCourse}
            activeHole={activeHole}
            activeHoleIdx={activeHoleIdx}
            setActiveHoleIdx={setActiveHoleIdx}
            playingAsPlayer={playingAsPlayer}
            isCaptainsChoiceRound={isCaptainsChoiceRound}
            isGroupScrambleRound={isGroupScrambleRound}
            selectedMatchGroup={selectedMatchGroup}
            scorecardFilter={scorecardFilter}
            setScorecardFilter={setScorecardFilter}
            roundPairCards={roundPairCards}
            filteredPairCards={filteredPairCards}
            availableGroups={availableGroups}
            filteredScorecardPlayers={filteredScorecardPlayers}
            effectiveScoresMap={effectiveScoresMap}
            getPairHoleGross={getPairHoleGross}
            getPairRoundStats={getPairRoundStats}
            handlePairScoreChange={handlePairScoreChange}
            handleClearPairHoleScore={handleClearPairHoleScore}
            handleFillBlankPairPars={handleFillBlankPairPars}
            handleScoreChange={handleScoreChange}
            handleClearHoleScore={handleClearHoleScore}
            handleFillBlankPars={handleFillBlankPars}
            setActiveTab={setActiveTab}
            canEditScores={canEditActiveRoundScores}
            commissionerUnlocked={commissionerUnlocked}
            playingAsGroupPlayerIds={playingAsGroupPlayerIds}
            onRequestPickPlayer={() => setShowPlayingAsModal(true)}
            useCourseHandicap={useCourseHandicap}
            liveRound={liveRound}
            onJumpToLiveRound={() => {
              if (liveRound) {
                handleSelectRound(liveRound.id);
              }
            }}
            isOnline={isOnline}
            hasPendingWrites={hasPendingWrites || pendingDebouncedCount > 0}
            offlineSavedCount={offlineSavedCount}
            remoteHoleEdits={remoteHoleEdits}
            recentRemoteBanner={recentRemoteBanner}
            onDismissRemoteBanner={() => setRecentRemoteBanner(null)}
            onPostTrashTalk={handlePostTrashTalk}
            onAttestGroupCard={handleAttestGroupCard}
            onClearGroupAttestation={handleClearGroupAttestation}
            keepAwake={keepAwake}
            onToggleKeepAwake={toggleKeepAwake}
            helpers={SCORECARD_HELPERS}
          />
        )}

        {/* TAB 4: HISTORY & CLUB STATS */}
        {activeTab === 'history' && (
          <HistoryTab
            theme={theme}
            commissionerUnlocked={commissionerUnlocked}
            isSpectator={isSpectator}
            events={events}
            activeEvent={activeEvent}
            courses={courses}
            masterPlayers={masterPlayers}
            scoresMap={allEventsScoresMap}
            handleSelectEvent={handleSelectEvent}
            handleCompleteAndCrownChampion={handleCompleteAndCrownChampion}
            handleAddPastChampion={handleAddPastChampion}
            handleDeletePastChampion={handleDeletePastChampion}
            handleRemoveFromHallOfFame={handleRemoveFromHallOfFame}
            handleUpdateMasterPlayer={handleUpdateMasterPlayer}
            EventTypeBadge={EventTypeBadge}
          />
        )}

        {/* TAB 5: EVENTS & SETUP */}
        {!isSpectator && activeTab === 'setup' && (
          <SetupTab
            theme={theme}
            commissionerUnlocked={commissionerUnlocked}
            setCommissionerUnlocked={setCommissionerUnlocked}
            setShowPinPrompt={setShowPinPrompt}
            setupSubTab={setupSubTab}
            setSetupSubTab={setSetupSubTab}
            events={events}
            activeEvent={activeEvent}
            courses={courses}
            masterPlayers={masterPlayers}
            scoresMap={allEventsScoresMap}
            applyQuickTemplate={applyQuickTemplate}
            handleSelectEvent={handleSelectEvent}
            handleSetDefaultEvent={handleSetDefaultEvent}
            handleDeleteEvent={handleDeleteEvent}
            handleCompleteAndCrownChampion={handleCompleteAndCrownChampion}
            handleAddPastChampion={handleAddPastChampion}
            handleDeletePastChampion={handleDeletePastChampion}
            updateActiveEventDoc={updateActiveEventDoc}
            updateActiveRoundFields={updateActiveRoundFields}
            handleSetActiveRound={handleSetActiveRound}
            handleCopyEventLink={handleCopyEventLink}
            handleCopySpectatorLink={handleCopySpectatorLink}
            handleAddRoundToEvent={handleAddRoundToEvent}
            handleAddTeamToEvent={handleAddTeamToEvent}
            handleApplyTeamPreset={handleApplyTeamPreset}
            handleShuffleTeams={handleShuffleTeams}
            handleTogglePlayerInEvent={handleTogglePlayerInEvent}
            handleUpdateRosterPlayer={handleUpdateRosterPlayer}
            handleToggleHandicapCheckIn={handleToggleHandicapCheckIn}
            handleSendCommissionerPush={handleSendCommissionerPush}
            eventActivityCount={totalEventActivitiesCount}
            clearingUpdates={clearingUpdates}
            handleClearLiveCourseUpdates={handleClearLiveCourseUpdates}
            handleApproveHandicapCheckIn={handleApproveHandicapCheckIn}
            handleRejectHandicapCheckIn={handleRejectHandicapCheckIn}
            handleApproveAllHandicapCheckIns={handleApproveAllHandicapCheckIns}
            newMasterPlayerName={newMasterPlayerName}
            setNewMasterPlayerName={setNewMasterPlayerName}
            newMasterPlayerNick={newMasterPlayerNick}
            setNewMasterPlayerNick={setNewMasterPlayerNick}
            newMasterPlayerHcp={newMasterPlayerHcp}
            setNewMasterPlayerHcp={setNewMasterPlayerHcp}
            handleAddMasterPlayer={handleAddMasterPlayer}
            handleUpdateMasterPlayer={handleUpdateMasterPlayer}
            handleDeleteMasterPlayer={handleDeleteMasterPlayer}
            newCourseName={newCourseName}
            setNewCourseName={setNewCourseName}
            newCourseTees={newCourseTees}
            setNewCourseTees={setNewCourseTees}
            handleAddCourse={handleAddCourse}
            handleSaveScannedCourse={handleSaveScannedCourse}
            editingCourseId={editingCourseId}
            setEditingCourseId={setEditingCourseId}
            handleUpdateCourseMeta={handleUpdateCourseMeta}
            handleUpdateCourseHole={handleUpdateCourseHole}
            handleDeleteCourse={handleDeleteCourse}
            EventTypeBadge={EventTypeBadge}
          />
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      {!isMobileKeyboardOpen && (
        <nav
          ref={mobileNavRef}
          className={`mobile-bottom-nav sm:hidden fixed bottom-0 inset-x-0 z-40 ${theme.navBg} text-white border-t-2 ${theme.headerBorder} shadow-2xl`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className={`grid ${isSpectator ? 'grid-cols-3' : 'grid-cols-5'} h-16`}>
            {navTabs.map((t) => {
              const Icon = t.icon;
              const act = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                    act ? `${theme.accentText} bg-white/10` : 'text-white/70'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${act ? 'stroke-[2.5]' : ''}`} />
                  <span className="text-[10px] font-bold">{t.mobileLabel || t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* MODALS */}
      <AppModals
        theme={theme}
        user={user}
        events={playableEvents}
        allEvents={events}
        masterPlayers={masterPlayers}
        activeEvent={activeEvent}
        activeRound={activeRound}
        activeCourse={activeCourse}
        courses={courses}
        effectiveScoresMap={allEventsScoresMap}
        playingAsPlayer={playingAsPlayer}
        showPlayingAsModal={showPlayingAsModal}
        setShowPlayingAsModal={setShowPlayingAsModal}
        handleSelectPlayingAs={handleSelectPlayingAs}
        handlePlayerHandicapCheckIn={handlePlayerHandicapCheckIn}
        showEventSwitcherModal={showEventSwitcherModal}
        setShowEventSwitcherModal={setShowEventSwitcherModal}
        handleSelectEvent={handleSelectEvent}
        setActiveTab={setActiveTab}
        setSetupSubTab={setSetupSubTab}
        showShareModal={showShareModal}
        setShowShareModal={setShowShareModal}
        handleCopyGroupText={handleCopyGroupText}
        eventUrl={eventUrl}
        handleCopyEventLink={handleCopyEventLink}
        spectatorUrl={spectatorUrl}
        handleCopySpectatorLink={handleCopySpectatorLink}
        joinCodeInput={joinCodeInput}
        setJoinCodeInput={setJoinCodeInput}
        handleJoinByCode={handleJoinByCode}
        showCreateEventModal={showCreateEventModal}
        setShowCreateEventModal={setShowCreateEventModal}
        createEventForm={createEventForm}
        setCreateEventForm={setCreateEventForm}
        handleCreateEvent={handleCreateEvent}
        showPinPrompt={showPinPrompt}
        setShowPinPrompt={setShowPinPrompt}
        pinInput={pinInput}
        setPinInput={setPinInput}
        setCommissionerUnlocked={setCommissionerUnlocked}
        showToast={showToast}
        modalRosterPlayer={modalRosterPlayer}
        setModalPlayerId={setModalPlayerId}
        showPlayerGuideModal={showPlayerGuideModal}
        setShowPlayerGuideModal={setShowPlayerGuideModal}
      />
    </div>
  );
}

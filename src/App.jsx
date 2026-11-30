import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
  writeBatch
} from 'firebase/firestore';
import {
  Trophy,
  ClipboardList,
  Settings,
  ChevronRight,
  Copy,
  Flag,
  X,
  Shield,
  CheckCircle2,
  AlertCircle,
  Flame,
  Snowflake,
  Radio,
  Lock,
  Share2,
  UserCheck,
  MapPin
} from 'lucide-react';
import RoundMatches from './RoundMatches';
import ChampionshipBoard from './ChampionshipBoard';
import ScorecardTab from './ScorecardTab';
import SetupTab from './SetupTab';
import {
  ROUND_FORMATS as MATCH_FORMATS,
  getScrambleTeamHandicap,
  getStrokesForHole,
  summarizeEventChampionships
} from './formats';
import {
  COMMISSIONER_PIN,
  EVENT_THEMES,
  ROUND_FORMATS,
  TEAM_COLOR_PALETTE,
  DEFAULT_PAR72_HOLES,
  buildSeedData
} from './seedData';

// ============================================================================
// FIREBASE INITIALIZATION
// ============================================================================

const firebaseConfig =
  typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

const publicCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const publicDoc = (name, id) => doc(db, 'artifacts', appId, 'public', 'data', name, id);
const userPrefDoc = (uid) => doc(db, 'artifacts', appId, 'users', uid, 'prefs', 'profile');

// ============================================================================
// GOLF SCORING & HANDICAP HELPERS
// ============================================================================

function getStrokesOnHole(handicap, strokeIndex) {
  const hcp = Math.round(Number(handicap) || 0);
  if (hcp === 0) return 0;
  if (hcp > 0) {
    const base = Math.floor(hcp / 18);
    const rem = hcp % 18;
    return base + (strokeIndex <= rem ? 1 : 0);
  }
  const absHcp = Math.abs(hcp);
  const base = Math.floor(absHcp / 18);
  const rem = absHcp % 18;
  return -(base + (19 - strokeIndex <= rem ? 1 : 0));
}

function getModifiedStablefordPoints(score, par) {
  if (score === null || score === undefined) return 0;
  const diff = score - par;
  if (diff <= -3) return 8;
  if (diff === -2) return 5;
  if (diff === -1) return 2;
  if (diff === 0) return 0;
  if (diff === 1) return -1;
  return -3;
}

function formatToPar(diff) {
  if (diff === null || diff === undefined) return '–';
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function formatMatchPts(pts) {
  const num = Number(pts) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function getScoreTerm(score, par) {
  if (score === null || score === undefined) return '';
  if (score === 1) return 'Ace!';
  const diff = score - par;
  if (diff <= -3) return 'Albatross';
  if (diff === -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double';
  return `+${diff}`;
}

function getHoleScoreFromMap(scoresMap, eventId, roundId, playerId, holeNum) {
  const docId = `${eventId}__${roundId}__${playerId}`;
  const val = scoresMap[docId]?.[`h${holeNum}`];
  return typeof val === 'number' ? val : null;
}

function calculatePlayerRoundStats(rosterPlayer, eventId, round, course, scoresMap) {
  const holes = course?.holes || DEFAULT_PAR72_HOLES;
  let grossFront = 0;
  let grossBack = 0;
  let netFront = 0;
  let netBack = 0;
  let parThru = 0;
  let thru = 0;
  let stableford = 0;
  const grossByHole = [];
  const netByHole = [];

  for (let i = 0; i < 18; i++) {
    const hole = holes[i];
    const gross = getHoleScoreFromMap(scoresMap, eventId, round.id, rosterPlayer.playerId, hole.number);
    grossByHole.push(gross);
    if (gross !== null) {
      const strokes = getStrokesOnHole(rosterPlayer.handicap, hole.si);
      const net = gross - strokes;
      netByHole.push(net);
      thru++;
      parThru += hole.par;
      stableford += getModifiedStablefordPoints(net, hole.par);
      if (i < 9) {
        grossFront += gross;
        netFront += net;
      } else {
        grossBack += gross;
        netBack += net;
      }
    } else {
      netByHole.push(null);
    }
  }

  const grossTotal = grossFront + grossBack;
  const netTotal = netFront + netBack;

  return {
    thru,
    grossFront,
    grossBack,
    grossTotal,
    grossToPar: thru > 0 ? grossTotal - parThru : null,
    netFront,
    netBack,
    netTotal,
    netToPar: thru > 0 ? netTotal - parThru : null,
    stableford,
    parThru,
    grossByHole,
    netByHole
  };
}

function generateJoinCode(name, year) {
  const clean = (name || 'GOLF').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'GOLF';
  const yr = String(year || new Date().getFullYear()).slice(-2);
  return `${clean}${yr}`;
}

function timeAgo(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ============================================================================
// UI SUB-COMPONENTS
// ============================================================================

function ScoreBadge({ score, par, size = 'md' }) {
  if (score === null || score === undefined) {
    return <span className="inline-flex items-center justify-center text-stone-400 font-medium">–</span>;
  }
  const diff = score - par;
  const dims =
    size === 'lg'
      ? 'w-11 h-11 text-xl font-extrabold'
      : size === 'sm'
      ? 'w-7 h-7 text-xs font-bold'
      : 'w-8 h-8 text-sm font-bold';

  if (diff <= -2) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border-2 border-[#C8A24A] bg-[#C8A24A]/20 text-[#0B3D2E] ring-2 ring-[#0B3D2E] ring-offset-1 ${dims}`}
        title={getScoreTerm(score, par)}
      >
        {score}
      </span>
    );
  }
  if (diff === -1) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full border-2 border-red-700 bg-red-50 text-red-800 ${dims}`}
        title="Birdie"
      >
        {score}
      </span>
    );
  }
  if (diff === 0) {
    return (
      <span className={`inline-flex items-center justify-center text-stone-900 ${dims}`} title="Par">
        {score}
      </span>
    );
  }
  if (diff === 1) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[3px] border-2 border-stone-500 bg-stone-100 text-stone-800 ${dims}`}
        title="Bogey"
      >
        {score}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center rounded-[3px] border-2 border-slate-700 bg-slate-100 text-slate-900 ring-1 ring-slate-700 ring-offset-1 ${dims}`}
      title={getScoreTerm(score, par)}
    >
      {score}
    </span>
  );
}

function StrokeDots({ strokes }) {
  if (!strokes) return null;
  if (strokes > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5"
        title={`Receives ${strokes} stroke${strokes > 1 ? 's' : ''}`}
      >
        {Array.from({ length: Math.min(strokes, 3) }).map((_, i) => (
          <span key={i} className="w-2 h-2 rounded-full bg-[#C8A24A] inline-block" />
        ))}
      </span>
    );
  }
  return (
    <span className="text-[10px] font-bold text-red-700 bg-red-100 px-1 rounded">
      +{Math.abs(strokes)}
    </span>
  );
}

function EventTypeBadge({ type }) {
  if (type === 'heater') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-800 border border-amber-500/40">
        <Flame className="w-3 h-3 text-amber-600" /> The Heater
      </span>
    );
  }
  if (type === 'freezer') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-900 border border-sky-400/50">
        <Snowflake className="w-3 h-3 text-sky-600" /> The Freezer
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-700/15 text-emerald-900 border border-emerald-700/30">
      <Flag className="w-3 h-3 text-emerald-700" /> Club Event
    </span>
  );
}

function PlayerScorecardModal({ rosterPlayer, event, round, course, scoresMap, team, theme, onClose }) {
  if (!rosterPlayer || !round) return null;
  const holes = course?.holes || DEFAULT_PAR72_HOLES;
  const stats = calculatePlayerRoundStats(rosterPlayer, event.id, round, course, scoresMap);

  const renderNine = (startIdx, title) => {
    const slice = holes.slice(startIdx, startIdx + 9);
    const parSum = slice.reduce((a, h) => a + h.par, 0);
    const gSum = startIdx === 0 ? stats.grossFront : stats.grossBack;
    const nSum = startIdx === 0 ? stats.netFront : stats.netBack;

    return (
      <div className="mb-4">
        <div className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5 flex justify-between">
          <span>{title}</span>
          <span className="text-stone-500">Par {parSum}</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full text-center text-xs border-collapse">
            <thead>
              <tr className={`${theme.headerBg} text-white`}>
                <th className="py-1.5 px-2 text-left">Hole</th>
                {slice.map((h) => (
                  <th key={h.number} className="py-1.5 px-1.5">
                    {h.number}
                  </th>
                ))}
                <th className="py-1.5 px-2 bg-black/20">{startIdx === 0 ? 'OUT' : 'IN'}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-stone-100 text-stone-600 border-b border-stone-200">
                <td className="py-1 px-2 text-left font-semibold">Par</td>
                {slice.map((h) => (
                  <td key={h.number} className="py-1 px-1">
                    {h.par}
                  </td>
                ))}
                <td className="py-1 px-2 font-bold text-stone-800">{parSum}</td>
              </tr>
              <tr className="text-stone-400 text-[10px] border-b border-stone-200">
                <td className="py-1 px-2 text-left">HCP</td>
                {slice.map((h) => (
                  <td key={h.number} className="py-1 px-1">
                    {h.si}
                  </td>
                ))}
                <td className="py-1 px-2">–</td>
              </tr>
              <tr className="border-b border-stone-200">
                <td className="py-2 px-2 text-left font-bold text-stone-800">Gross</td>
                {slice.map((h, idx) => {
                  const g = stats.grossByHole[startIdx + idx];
                  const strokes = getStrokesOnHole(rosterPlayer.handicap, h.si);
                  return (
                    <td key={h.number} className="py-1.5 px-1">
                      <div className="flex flex-col items-center gap-0.5">
                        <ScoreBadge score={g} par={h.par} size="sm" />
                        <div className="h-2 flex items-center">
                          <StrokeDots strokes={strokes} />
                        </div>
                      </div>
                    </td>
                  );
                })}
                <td className="py-2 px-2 font-bold bg-stone-50">{gSum || '–'}</td>
              </tr>
              <tr className="bg-[#FBF9F2]">
                <td className="py-1.5 px-2 text-left font-bold text-[#0B3D2E]">Net</td>
                {slice.map((h, idx) => {
                  const n = stats.netByHole[startIdx + idx];
                  return (
                    <td key={h.number} className="py-1.5 px-1 font-semibold text-[#0B3D2E]">
                      {n !== null ? n : '–'}
                    </td>
                  );
                })}
                <td className="py-1.5 px-2 font-bold text-[#0B3D2E] bg-[#0B3D2E]/5">
                  {nSum || '–'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FBF9F2] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-300 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`${theme.headerBg} text-white px-5 py-4 flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-2">
              {team && (
                <span
                  className="w-3 h-3 rounded-full ring-2 ring-white/50"
                  style={{ backgroundColor: team.color }}
                />
              )}
              <h3 className="text-lg font-bold">{rosterPlayer.name}</h3>
              <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full">
                HCP {rosterPlayer.handicap}
              </span>
            </div>
            <p className="text-xs text-white/75 mt-0.5">
              {round.name} • {course?.name || 'Course'} {team ? `• ${team.name}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10"
            aria-label="Close scorecard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 px-5 py-3 bg-stone-100 border-b border-stone-200 text-center">
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Thru</div>
            <div className="text-base font-bold">{stats.thru === 18 ? 'F' : stats.thru || '–'}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Gross</div>
            <div className="text-base font-bold">
              {stats.grossTotal || '–'}{' '}
              <span className="text-xs text-stone-500">({formatToPar(stats.grossToPar)})</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Net</div>
            <div className="text-base font-bold text-[#0B3D2E]">
              {stats.netTotal || '–'}{' '}
              <span className="text-xs">({formatToPar(stats.netToPar)})</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-500">Stableford</div>
            <div className="text-base font-bold text-amber-800">
              {stats.thru > 0 ? `${stats.stableford} pts` : '–'}
            </div>
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {renderNine(0, 'Front Nine')}
          {renderNine(9, 'Back Nine')}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] text-stone-600">
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={3} par={5} size="sm" /> Eagle+
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={3} par={4} size="sm" /> Birdie
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={4} par={4} size="sm" /> Par
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={5} par={4} size="sm" /> Bogey
            </span>
            <span className="flex items-center gap-1.5">
              <ScoreBadge score={6} par={4} size="sm" /> Double+
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const SCORECARD_HELPERS = {
  getHoleScoreFromMap,
  getStrokesOnHole,
  getModifiedStablefordPoints,
  calculatePlayerRoundStats,
  getScoreTerm,
  formatToPar,
  ScoreBadge,
  StrokeDots
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('connecting');
  const [loadingData, setLoadingData] = useState(true);
  const seedingRef = useRef(false);

  const [masterPlayers, setMasterPlayers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [events, setEvents] = useState([]);
  const [scoresMap, setScoresMap] = useState({});
  const [activities, setActivities] = useState([]);
  const [userPrefs, setUserPrefs] = useState({
    playingAsByEvent: {},
    lastEventId: null,
    entryMode: 'group'
  });

  const [optimisticScores, setOptimisticScores] = useState({});

  const [activeEventId, setActiveEventId] = useState(null);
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
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [toast, setToast] = useState(null);

  const [commissionerUnlocked, setCommissionerUnlocked] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [showPinPrompt, setShowPinPrompt] = useState(false);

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

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 2800);
  };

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

  // 2. Real-Time Firestore Listeners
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
        if (snap.empty && !seedingRef.current) {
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

    const unsubScores = onSnapshot(
      publicCol('golf_scores'),
      (snap) => {
        const nextMap = {};
        snap.docs.forEach((d) => {
          nextMap[d.id] = d.data();
        });
        setScoresMap(nextMap);
      },
      (err) => console.error('Scores listener error:', err)
    );

    const unsubActivity = onSnapshot(
      publicCol('golf_activity'),
      (snap) => {
        setActivities(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        );
      },
      (err) => console.error('Activity listener error:', err)
    );

    const unsubPrefs = onSnapshot(
      userPrefDoc(user.uid),
      (snap) => {
        if (snap.exists()) {
          setUserPrefs((prev) => ({ ...prev, ...snap.data() }));
        }
      },
      (err) => console.error('Prefs listener error:', err)
    );

    return () => {
      unsubPlayers();
      unsubCourses();
      unsubEvents();
      unsubScores();
      unsubActivity();
      unsubPrefs();
    };
  }, [user]);

  useEffect(() => {
    if (!events.length) return;
    if (activeEventId && events.some((e) => e.id === activeEventId)) return;
    const savedId = userPrefs.lastEventId;
    if (savedId && events.some((e) => e.id === savedId)) {
      setActiveEventId(savedId);
    } else {
      const liveEv = events.find((e) => e.status === 'active') || events[0];
      setActiveEventId(liveEv.id);
    }
  }, [events, activeEventId, userPrefs.lastEventId]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === activeEventId) || events[0] || null,
    [events, activeEventId]
  );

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

  const coursesById = useMemo(() => {
    const map = {};
    courses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [courses]);

  const activeCourse = useMemo(() => {
    if (!activeRound) return courses[0] || { id: 'default', name: 'Course', holes: DEFAULT_PAR72_HOLES };
    return (
      coursesById[activeRound.courseId] ||
      courses[0] || { id: 'default', name: 'Standard Par 72', holes: DEFAULT_PAR72_HOLES }
    );
  }, [activeRound, coursesById, courses]);

  const theme = useMemo(
    () => EVENT_THEMES[activeEvent?.eventType] || EVENT_THEMES.heater,
    [activeEvent]
  );

  const effectiveScoresMap = useMemo(() => {
    const merged = { ...scoresMap };
    Object.keys(optimisticScores).forEach((docId) => {
      merged[docId] = { ...(merged[docId] || {}), ...optimisticScores[docId] };
    });
    return merged;
  }, [scoresMap, optimisticScores]);

  const playingAsPlayerId = activeEvent ? userPrefs.playingAsByEvent?.[activeEvent.id] || null : null;
  const playingAsPlayer = useMemo(() => {
    if (!activeEvent || !playingAsPlayerId) return null;
    return (activeEvent.roster || []).find((p) => p.playerId === playingAsPlayerId) || null;
  }, [activeEvent, playingAsPlayerId]);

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

  const handleSelectEvent = (eventId) => {
    setActiveEventId(eventId);
    setActiveRoundId(null);
    setActiveHoleIdx(0);
    setSelectedMatchGroup(null);
    setShowEventSwitcherModal(false);
    saveUserPrefs({ lastEventId: eventId });
  };

  const handleSelectPlayingAs = (playerId) => {
    if (!activeEvent) return;
    const nextMap = { ...(userPrefs.playingAsByEvent || {}), [activeEvent.id]: playerId };
    saveUserPrefs({ playingAsByEvent: nextMap });
    setShowPlayingAsModal(false);
    const chosen = (activeEvent.roster || []).find((p) => p.playerId === playerId);
    if (chosen) {
      setScorecardFilter('myGroup');
      showToast(`Playing as ${chosen.name} (Group ${chosen.group || 1})`);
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

  const handleScoreChange = async (rosterPlayer, holeIdx, delta) => {
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const docId = `${activeEvent.id}__${activeRound.id}__${rosterPlayer.playerId}`;
    const holeKey = `h${hole.number}`;
    const currentVal = getHoleScoreFromMap(
      effectiveScoresMap,
      activeEvent.id,
      activeRound.id,
      rosterPlayer.playerId,
      hole.number
    );

    const nextVal =
      currentVal === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, currentVal + delta));

    setOptimisticScores((prev) => ({
      ...prev,
      [docId]: { ...(prev[docId] || {}), [holeKey]: nextVal }
    }));

    try {
      await setDoc(
        publicDoc('golf_scores', docId),
        {
          eventId: activeEvent.id,
          roundId: activeRound.id,
          playerId: rosterPlayer.playerId,
          [holeKey]: nextVal,
          updatedAt: Date.now(),
          updatedBy: playingAsPlayer?.name || 'Player'
        },
        { merge: true }
      );

      setOptimisticScores((prev) => {
        const copy = { ...prev };
        if (copy[docId]) delete copy[docId][holeKey];
        return copy;
      });

      const term = getScoreTerm(nextVal, hole.par);
      const actId = `act_${activeEvent.id}_${activeRound.id}_${rosterPlayer.playerId}_h${hole.number}`;
      const msg =
        nextVal - hole.par <= -1
          ? `${rosterPlayer.name} posted a ${term} (${nextVal}) on Hole ${hole.number}!`
          : `${rosterPlayer.name} scored ${nextVal} (${term}) on Hole ${hole.number}`;

      await setDoc(publicDoc('golf_activity', actId), {
        eventId: activeEvent.id,
        roundId: activeRound.id,
        playerId: rosterPlayer.playerId,
        playerName: rosterPlayer.name,
        holeNumber: hole.number,
        gross: nextVal,
        par: hole.par,
        term,
        message: msg,
        createdAt: Date.now()
      });
    } catch (err) {
      console.error('Score update failed:', err);
      showToast('Sync error — retrying...', 'error');
    }
  };

  const handleClearHoleScore = async (rosterPlayer, holeIdx) => {
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const docId = `${activeEvent.id}__${activeRound.id}__${rosterPlayer.playerId}`;
    const holeKey = `h${hole.number}`;

    setOptimisticScores((prev) => ({
      ...prev,
      [docId]: { ...(prev[docId] || {}), [holeKey]: null }
    }));

    try {
      await setDoc(
        publicDoc('golf_scores', docId),
        {
          eventId: activeEvent.id,
          roundId: activeRound.id,
          playerId: rosterPlayer.playerId,
          [holeKey]: null,
          updatedAt: Date.now()
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Clear score error:', err);
    }
  };

  const handleFillBlankPars = async (playersToFill, holeIdx) => {
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;
    const batch = writeBatch(db);
    let count = 0;

    playersToFill.forEach((rp) => {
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
            updatedBy: playingAsPlayer?.name || 'Group'
          },
          { merge: true }
        );
        count++;
      }
    });

    if (count > 0) {
      try {
        await batch.commit();
        showToast(`Set ${count} blank score${count > 1 ? 's' : ''} to Par (${hole.par})`);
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
      showToast('Failed to save changes', 'error');
    }
  };

  const updateActiveRoundFields = async (roundId, updater) => {
    if (!activeEvent) return;
    const nextRounds = activeEvent.rounds.map((r) => (r.id === roundId ? updater(r) : r));
    await updateActiveEventDoc({ rounds: nextRounds });
  };

  const handleAddMasterPlayer = async (e) => {
    e.preventDefault();
    if (!user || !newMasterPlayerName.trim()) return;
    const id = `pl_${Date.now()}`;
    const newPlayer = {
      id,
      name: newMasterPlayerName.trim(),
      defaultHandicap: Math.max(-10, Math.min(54, Number(newMasterPlayerHcp) || 0)),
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
    const newCourse = {
      id,
      name: newCourseName.trim(),
      tees: newCourseTees.trim() || 'Member Tees',
      parTotal: 72,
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

  const handleUpdateCourseHole = async (courseObj, holeIdx, field, val) => {
    if (!user) return;
    const nextHoles = courseObj.holes.map((h, idx) =>
      idx === holeIdx ? { ...h, [field]: Number(val) } : h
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

    if (cloneSource) {
      teams = (cloneSource.teams || []).map((t) => ({ ...t }));
      roster = (cloneSource.roster || []).map((rp) => {
        const master = masterPlayers.find((mp) => mp.id === rp.playerId);
        return { ...rp, handicap: master ? master.defaultHandicap : rp.handicap };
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
      const count = createEventForm.eventType === 'freezer' ? 6 : 8;
      roster = masterPlayers.slice(0, count).map((mp, idx) => ({
        playerId: mp.id,
        name: mp.name,
        handicap: mp.defaultHandicap,
        teamId: teams.length ? teams[idx % teams.length].id : '',
        group: Math.floor(idx / 4) + 1
      }));
    }

    const rCount = Math.max(1, Math.min(6, Number(createEventForm.roundsCount) || 1));
    const rounds = Array.from({ length: rCount }).map((_, idx) => {
      const clonedRound = cloneSource?.rounds?.[idx];
      return {
        id: `r${idx + 1}`,
        name: rCount === 1 ? 'Championship Round' : `Round ${idx + 1}`,
        dateLabel: rCount === 1 ? `${year} Outing` : `Day ${idx + 1}`,
        courseId: clonedRound?.courseId || courses[idx % Math.max(1, courses.length)]?.id || defaultCourseId,
        format: clonedRound?.format || 'best_ball_match',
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
      teams,
      roster,
      rounds,
      championSummary: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      await setDoc(publicDoc('golf_events', id), newEv);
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
        roundsCount: 1,
        teamMode: 'individual',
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
            teamId: activeEvent.teamMode === 'teams' && activeEvent.teams?.[0] ? activeEvent.teams[0].id : '',
            group: Math.floor((activeEvent.roster?.length || 0) / 4) + 1
          }
        ];
    await updateActiveEventDoc({ roster: nextRoster });
  };

  const handleUpdateRosterPlayer = async (playerId, fields) => {
    if (!activeEvent) return;
    const nextRoster = (activeEvent.roster || []).map((rp) =>
      rp.playerId === playerId ? { ...rp, ...fields } : rp
    );
    await updateActiveEventDoc({ roster: nextRoster });
  };

  const handleAddTeamToEvent = async () => {
    if (!activeEvent || (activeEvent.teams?.length || 0) >= 6) return;
    const nextIdx = activeEvent.teams?.length || 0;
    const color = TEAM_COLOR_PALETTE[nextIdx % TEAM_COLOR_PALETTE.length].hex;
    await updateActiveEventDoc({
      teams: [...(activeEvent.teams || []), { id: `t_${Date.now()}`, name: `Team ${nextIdx + 1}`, color }]
    });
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

  const matchTeamA = activeEvent?.teams?.[0] || { id: 't_1', name: 'Team 1', color: '#0B3D2E' };
  const matchTeamB = activeEvent?.teams?.[1] || { id: 't_2', name: 'Team 2', color: '#991B1B' };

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

  const holesByRoundId = useMemo(() => {
    if (!activeEvent) return {};
    const map = {};
    (activeEvent.rounds || []).forEach((r) => {
      map[r.id] = coursesById[r.courseId]?.holes || DEFAULT_PAR72_HOLES;
    });
    return map;
  }, [activeEvent, coursesById]);

  const championshipSummary = useMemo(() => {
    if (!activeEvent) {
      return {
        teamATotalPoints: 0,
        teamBTotalPoints: 0,
        roundBreakdowns: [],
        totalQualifyingMatches: 0,
        qualifyingRoundNames: [],
        individualStandings: []
      };
    }
    return summarizeEventChampionships(activeEvent.rounds || [], {
      players: matchPlayers,
      scoresByRoundId,
      holesByRoundId,
      fallbackHoles: DEFAULT_PAR72_HOLES
    });
  }, [activeEvent, matchPlayers, scoresByRoundId, holesByRoundId]);

  const fallbackNetStandings = useMemo(() => {
    if (!activeEvent?.roster?.length) return [];
    const nonScrambleRounds = (activeEvent.rounds || []).filter(
      (r) => r.format !== 'best_ball_captains_choice'
    );
    return activeEvent.roster
      .map((rp) => {
        let grossTotal = 0;
        let netTotal = 0;
        let parThru = 0;
        let thru = 0;
        nonScrambleRounds.forEach((r) => {
          const crs = coursesById[r.courseId] || { holes: DEFAULT_PAR72_HOLES };
          const st = calculatePlayerRoundStats(rp, activeEvent.id, r, crs, effectiveScoresMap);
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
  }, [activeEvent, coursesById, effectiveScoresMap]);

  const handleCompleteAndCrownChampion = async () => {
    if (!activeEvent) return;
    const topInd = championshipSummary.individualStandings.find((p) => p.holesPlayed > 0);
    const fallbackTop = fallbackNetStandings[0];
    if (!topInd && !fallbackTop) return;

    const winnerName = topInd ? topInd.name : fallbackTop.player.name;
    const winningScoreLabel = topInd
      ? `${formatToPar(topInd.netToPar)} Net (${topInd.netTotal} Net / ${topInd.grossTotal} Gross)`
      : `${formatToPar(fallbackTop.netToPar)} Net (${fallbackTop.grossTotal} Gross)`;

    let winningTeamName = 'Individual Champion';
    if (activeEvent.teamMode === 'teams') {
      const aPts = championshipSummary.teamATotalPoints;
      const bPts = championshipSummary.teamBTotalPoints;
      if (aPts > bPts) {
        winningTeamName = `${matchTeamA.name} (${formatMatchPts(aPts)} - ${formatMatchPts(bPts)} pts)`;
      } else if (bPts > aPts) {
        winningTeamName = `${matchTeamB.name} (${formatMatchPts(bPts)} - ${formatMatchPts(aPts)} pts)`;
      } else {
        winningTeamName = `Tied (${formatMatchPts(aPts)} - ${formatMatchPts(bPts)} pts)`;
      }
    }

    await updateActiveEventDoc({
      status: 'completed',
      championSummary: { winnerName, winningTeamName, winningScoreLabel }
    });
    showToast(`Crowned ${winnerName} as ${activeEvent.name} Champion!`);
  };

  const eventActivities = useMemo(() => {
    if (!activeEvent) return [];
    return activities.filter((a) => a.eventId === activeEvent.id).slice(0, 6);
  }, [activities, activeEvent]);

  const availableGroups = useMemo(() => {
    if (!activeEvent?.roster) return [];
    const set = new Set(activeEvent.roster.map((p) => p.group || 1));
    return Array.from(set).sort((a, b) => a - b);
  }, [activeEvent]);

  const handleScoreMatchGroup = (group) => {
    const ids = [];
    (group.matches || []).forEach((m) => {
      [...(m.sideA || []), ...(m.sideB || [])].forEach((pid) => {
        if (pid && !ids.includes(pid)) ids.push(pid);
      });
    });
    if (ids.length > 0) {
      setSelectedMatchGroup({ groupId: group.id, name: group.name || 'Match Group', ids });
      setScorecardFilter('matchGroup');
    }
    setActiveTab('scorecard');
  };

  const isCaptainsChoiceRound = activeRound?.format === 'best_ball_captains_choice';

  const roundPairCards = useMemo(() => {
    if (!activeEvent || !activeRound || !isCaptainsChoiceRound) return [];
    const rosterById = {};
    (activeEvent.roster || []).forEach((rp) => {
      rosterById[rp.playerId] = rp;
    });

    const cards = [];
    (activeRound.groups || []).forEach((group, gIdx) => {
      const groupId = group.id || `group-${gIdx + 1}`;
      const groupName = group.name || `Group ${gIdx + 1}`;
      (group.matches || []).forEach((match, mIdx) => {
        [
          { sideKey: 'A', ids: match.sideA || [], team: matchTeamA },
          { sideKey: 'B', ids: match.sideB || [], team: matchTeamB }
        ].forEach(({ sideKey, ids, team }) => {
          const members = ids.map((id) => rosterById[id]).filter(Boolean);
          if (members.length === 0) return;
          cards.push({
            key: `${groupId}-${match.id || mIdx}-${sideKey}`,
            groupId,
            groupName,
            teeTime: group.teeTime || '',
            team,
            players: members,
            playerIds: members.map((m) => m.playerId),
            label: members.map((m) => m.name).join(' & '),
            teamHcp: getScrambleTeamHandicap(members.map((m) => m.handicap))
          });
        });
      });
    });
    return cards;
  }, [activeEvent, activeRound, isCaptainsChoiceRound, matchTeamA, matchTeamB]);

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

  const handlePairScoreChange = async (pair, holeIdx, delta) => {
    if (!user || !activeEvent || !activeRound || !pair?.playerIds?.length) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;
    const currentVal = getPairHoleGross(pair.playerIds, hole.number);

    const nextVal =
      currentVal === null
        ? delta < 0
          ? Math.max(1, hole.par - 1)
          : hole.par
        : Math.max(1, Math.min(15, currentVal + delta));

    setOptimisticScores((prev) => {
      const next = { ...prev };
      pair.playerIds.forEach((pid) => {
        const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
        next[docId] = { ...(next[docId] || {}), [holeKey]: nextVal };
      });
      return next;
    });

    try {
      const batch = writeBatch(db);
      pair.playerIds.forEach((pid) => {
        const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
        batch.set(
          publicDoc('golf_scores', docId),
          {
            eventId: activeEvent.id,
            roundId: activeRound.id,
            playerId: pid,
            [holeKey]: nextVal,
            updatedAt: Date.now(),
            updatedBy: playingAsPlayer?.name || 'Pair'
          },
          { merge: true }
        );
      });
      await batch.commit();

      setOptimisticScores((prev) => {
        const copy = { ...prev };
        pair.playerIds.forEach((pid) => {
          const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
          if (copy[docId]) delete copy[docId][holeKey];
        });
        return copy;
      });

      const term = getScoreTerm(nextVal, hole.par);
      const actId = `act_${activeEvent.id}_${activeRound.id}_${pair.key}_h${hole.number}`;
      const msg =
        nextVal - hole.par <= -1
          ? `${pair.label} posted a ${term} (${nextVal}) on Hole ${hole.number}!`
          : `${pair.label} scored ${nextVal} (${term}) on Hole ${hole.number}`;

      await setDoc(publicDoc('golf_activity', actId), {
        eventId: activeEvent.id,
        roundId: activeRound.id,
        playerId: pair.playerIds[0],
        playerName: pair.label,
        holeNumber: hole.number,
        gross: nextVal,
        par: hole.par,
        term,
        message: msg,
        createdAt: Date.now()
      });
    } catch (err) {
      console.error('Pair score update failed:', err);
      showToast('Sync error — retrying...', 'error');
    }
  };

  const handleClearPairHoleScore = async (pair, holeIdx) => {
    if (!user || !activeEvent || !activeRound || !pair?.playerIds?.length) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;

    setOptimisticScores((prev) => {
      const next = { ...prev };
      pair.playerIds.forEach((pid) => {
        const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
        next[docId] = { ...(next[docId] || {}), [holeKey]: null };
      });
      return next;
    });

    try {
      const batch = writeBatch(db);
      pair.playerIds.forEach((pid) => {
        const docId = `${activeEvent.id}__${activeRound.id}__${pid}`;
        batch.set(
          publicDoc('golf_scores', docId),
          {
            eventId: activeEvent.id,
            roundId: activeRound.id,
            playerId: pid,
            [holeKey]: null,
            updatedAt: Date.now()
          },
          { merge: true }
        );
      });
      await batch.commit();
    } catch (err) {
      console.error('Clear pair score error:', err);
    }
  };

  const handleFillBlankPairPars = async (pairsToFill, holeIdx) => {
    if (!user || !activeEvent || !activeRound) return;
    const hole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[holeIdx];
    const holeKey = `h${hole.number}`;
    const batch = writeBatch(db);
    let count = 0;

    pairsToFill.forEach((pair) => {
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
              updatedBy: playingAsPlayer?.name || 'Group'
            },
            { merge: true }
          );
        });
        count++;
      }
    });

    if (count > 0) {
      try {
        await batch.commit();
        showToast(`Set ${count} blank pair${count > 1 ? 's' : ''} to Par (${hole.par})`);
      } catch (err) {
        console.error('Fill pair pars error:', err);
      }
    }
  };

  const filteredScorecardPlayers = useMemo(() => {
    if (!activeEvent?.roster) return [];
    if (scorecardFilter === 'matchGroup' && selectedMatchGroup?.ids?.length) {
      return activeEvent.roster.filter((p) => selectedMatchGroup.ids.includes(p.playerId));
    }
    if (scorecardFilter === 'mine' && playingAsPlayer) return [playingAsPlayer];
    if (scorecardFilter === 'myGroup' && playingAsPlayer) {
      return activeEvent.roster.filter((p) => (p.group || 1) === (playingAsPlayer.group || 1));
    }
    if (scorecardFilter.startsWith('group-')) {
      const g = Number(scorecardFilter.replace('group-', ''));
      return activeEvent.roster.filter((p) => (p.group || 1) === g);
    }
    return activeEvent.roster;
  }, [activeEvent, scorecardFilter, playingAsPlayer, selectedMatchGroup]);

  const handleCopyGroupText = async () => {
    if (!activeEvent || !activeRound) return;
    const emoji = activeEvent.eventType === 'freezer' ? '❄️' : '🔥';
    const lines = [];
    lines.push(`${emoji} ${activeEvent.name.toUpperCase()} — ${activeRound.name}`);
    lines.push(`⛳ ${activeCourse.name} | Join Code: ${activeEvent.joinCode}`);
    lines.push('');

    if (activeEvent.teamMode === 'teams') {
      lines.push('🏆 TEAM CUP (MATCH POINTS):');
      lines.push(`• ${matchTeamA.name}: ${formatMatchPts(championshipSummary.teamATotalPoints)} pts`);
      lines.push(`• ${matchTeamB.name}: ${formatMatchPts(championshipSummary.teamBTotalPoints)} pts`);
      lines.push('');
    }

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

  if (loadingData || !activeEvent || !activeRound) {
    return (
      <div className="min-h-screen bg-[#0B3D2E] text-[#FBF9F2] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#C8A24A]/20 border border-[#C8A24A] flex items-center justify-center mb-4 animate-pulse">
          <Flag className="w-8 h-8 text-[#C8A24A]" />
        </div>
        <h1 className="text-2xl font-serif font-bold tracking-tight">Clubhouse Live Scoring</h1>
        <p className="text-sm text-[#E3DEC9]/80 mt-2 max-w-xs">
          Connecting to live multiplayer leaderboard and syncing courses &amp; scorecards...
        </p>
      </div>
    );
  }

  const activeHole = (activeCourse.holes || DEFAULT_PAR72_HOLES)[activeHoleIdx] || DEFAULT_PAR72_HOLES[0];
  const modalRosterPlayer = (activeEvent.roster || []).find((p) => p.playerId === modalPlayerId);

  return (
    <div className={`min-h-screen ${theme.surfaceBg} text-[#1C2421] pb-24 sm:pb-12 font-sans`}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
          <div
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full shadow-xl text-sm font-semibold border ${
              toast.type === 'error'
                ? 'bg-red-900 text-white border-red-700'
                : `${theme.headerBg} text-white ${theme.headerBorder}`
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-300" />
            ) : (
              <CheckCircle2 className={`w-4 h-4 ${theme.accentText}`} />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* TOP HEADER */}
      <header className={`${theme.headerBg} text-white border-b-4 ${theme.headerBorder} sticky top-0 z-30 shadow-md`}>
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/25 border border-white/10 font-semibold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    syncStatus === 'live'
                      ? 'bg-emerald-400 animate-pulse'
                      : syncStatus === 'error'
                      ? 'bg-red-400'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
                {syncStatus === 'live' ? 'Live Sync On' : syncStatus === 'error' ? 'Reconnecting' : 'Syncing...'}
              </span>
              <span className="hidden sm:inline text-white/60 font-mono">
                Code: {activeEvent.joinCode}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowPlayingAsModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 transition-colors font-semibold"
              >
                <UserCheck className={`w-3.5 h-3.5 ${theme.accentText}`} />
                <span className="max-w-[115px] truncate">
                  {playingAsPlayer ? playingAsPlayer.name.split(' ')[0] : 'Select Player'}
                </span>
              </button>

              <button
                onClick={() => setShowShareModal(true)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full ${theme.accentBg} ${theme.accentDarkText} font-bold hover:opacity-90`}
                title="Share / Join Event"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share / Join</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => setShowEventSwitcherModal(true)}
              className="text-left group min-w-0 flex-1"
              title="Switch Event"
            >
              <div className="flex items-center gap-2">
                {activeEvent.eventType === 'freezer' ? (
                  <Snowflake className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                ) : activeEvent.eventType === 'heater' ? (
                  <Flame className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                ) : (
                  <Flag className={`w-5 h-5 ${theme.accentText} shrink-0`} />
                )}
                <h1 className="text-lg sm:text-xl font-bold font-serif tracking-tight truncate group-hover:underline">
                  {activeEvent.name}
                </h1>
                <ChevronRight className="w-4 h-4 text-white/60 shrink-0" />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-white/75 mt-0.5 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeCourse.name}</span>
                <span>•</span>
                <span className={`font-semibold ${theme.accentText}`}>
                  {MATCH_FORMATS.find((f) => f.id === activeRound.format)?.shortLabel ||
                    ROUND_FORMATS.find((f) => f.id === activeRound.format)?.short ||
                    'Stroke Play'}
                </span>
              </div>
            </button>

            <div className="shrink-0">
              <select
                value={activeRound.id}
                onChange={(e) => {
                  setActiveRoundId(e.target.value);
                  setActiveHoleIdx(0);
                }}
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
          </div>

          <nav className="hidden sm:flex items-center gap-1 mt-3 pt-2 border-t border-white/10">
            {[
              { id: 'leaderboard', label: 'Board', icon: Trophy },
              { id: 'matches', label: 'Matches', icon: Shield },
              { id: 'scorecard', label: 'Scorecard', icon: ClipboardList },
              { id: 'setup', label: 'Events & Setup', icon: Settings }
            ].map((t) => {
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

      {/* MAIN CONTENT */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4">
        {!playingAsPlayer && activeTab === 'scorecard' && (
          <div className="mb-4 bg-white rounded-2xl p-3.5 border-2 border-[#C8A24A]/60 shadow-xs flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <div className="font-bold text-stone-900">Who&apos;s holding this phone?</div>
              <div className="text-stone-500 text-xs">
                Pick your name to auto-filter to your group for one-handed scoring.
              </div>
            </div>
            <button
              onClick={() => setShowPlayingAsModal(true)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white shrink-0`}
            >
              Pick My Name
            </button>
          </div>
        )}

        {/* TAB 1: BOARD */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-4">
            {eventActivities.length > 0 && (
              <div className="bg-white rounded-xl px-3.5 py-2.5 border border-stone-200 shadow-xs flex items-center gap-2.5 overflow-hidden">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 shrink-0">
                  <Radio className="w-3 h-3 animate-pulse text-emerald-600" /> Live
                </span>
                <div className="text-xs font-medium text-stone-700 truncate flex-1">
                  {eventActivities[0].message}
                </div>
                <span className="text-[10px] text-stone-400 shrink-0">
                  {timeAgo(eventActivities[0].createdAt)}
                </span>
              </div>
            )}

            <ChampionshipBoard
              rounds={activeEvent.rounds || []}
              teamA={matchTeamA}
              teamB={matchTeamB}
              players={matchPlayers}
              scoresByRoundId={scoresByRoundId}
              holesByRoundId={holesByRoundId}
              fallbackHoles={DEFAULT_PAR72_HOLES}
              onSelectPlayer={(playerId) => setModalPlayerId(playerId)}
              activeRoundName={activeRound.name}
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
                className="font-bold text-[#0B3D2E] hover:underline inline-flex items-center gap-1"
              >
                View Round Matches <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {eventActivities.length > 1 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs">
                <div className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2.5 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-emerald-600" />
                  Live Course Updates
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
                    onClick={() => {
                      setActiveRoundId(r.id);
                      setActiveHoleIdx(0);
                    }}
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
              round={activeRound}
              teamA={matchTeamA}
              teamB={matchTeamB}
              players={matchPlayers}
              scoresByPlayerId={scoresByRoundId[activeRound.id] || {}}
              holes={activeCourse.holes || DEFAULT_PAR72_HOLES}
              canEdit={commissionerUnlocked}
              onUpdateRound={(patch) =>
                updateActiveRoundFields(activeRound.id, (r) => ({ ...r, ...patch }))
              }
              onSelectGroupForScoring={handleScoreMatchGroup}
            />
          </div>
        )}

        {/* TAB 3: SCORECARD */}
        {activeTab === 'scorecard' && (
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
            helpers={SCORECARD_HELPERS}
          />
        )}

        {/* TAB 4: EVENTS & SETUP */}
        {activeTab === 'setup' && (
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
            applyQuickTemplate={applyQuickTemplate}
            handleSelectEvent={handleSelectEvent}
            handleCompleteAndCrownChampion={handleCompleteAndCrownChampion}
            updateActiveEventDoc={updateActiveEventDoc}
            updateActiveRoundFields={updateActiveRoundFields}
            handleAddRoundToEvent={handleAddRoundToEvent}
            handleAddTeamToEvent={handleAddTeamToEvent}
            handleTogglePlayerInEvent={handleTogglePlayerInEvent}
            handleUpdateRosterPlayer={handleUpdateRosterPlayer}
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
            editingCourseId={editingCourseId}
            setEditingCourseId={setEditingCourseId}
            handleUpdateCourseHole={handleUpdateCourseHole}
            handleDeleteCourse={handleDeleteCourse}
            EventTypeBadge={EventTypeBadge}
          />
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className={`sm:hidden fixed bottom-0 inset-x-0 z-40 ${theme.navBg} text-white border-t-2 ${theme.headerBorder} shadow-2xl`}>
        <div className="grid grid-cols-4 h-16">
          {[
            { id: 'leaderboard', label: 'Board', icon: Trophy },
            { id: 'matches', label: 'Matches', icon: Shield },
            { id: 'scorecard', label: 'Scorecard', icon: ClipboardList },
            { id: 'setup', label: 'Events', icon: Settings }
          ].map((t) => {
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
                <span className="text-[11px] font-bold">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* MODALS */}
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
            <div className="p-4 overflow-y-auto space-y-2">
              {activeEvent.roster.map((rp) => {
                const selected = playingAsPlayer?.playerId === rp.playerId;
                return (
                  <button
                    key={rp.playerId}
                    onClick={() => handleSelectPlayingAs(rp.playerId)}
                    className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                      selected
                        ? 'border-[#0B3D2E] bg-emerald-50 font-bold'
                        : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-stone-900">{rp.name}</div>
                      <div className="text-xs text-stone-500">
                        HCP {rp.handicap} • Group {rp.group || 1}
                      </div>
                    </div>
                    {selected && <CheckCircle2 className="w-5 h-5 text-emerald-700" />}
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
                      ? 'border-[#0B3D2E] bg-emerald-50/70'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-stone-900">{ev.name}</span>
                      <EventTypeBadge type={ev.eventType} />
                    </div>
                    <div className="text-xs text-stone-500 mt-1">
                      {ev.rounds?.length || 1} Round{(ev.rounds?.length || 1) > 1 ? 's' : ''} • Code: {ev.joinCode}
                    </div>
                  </div>
                  {ev.id === activeEvent.id && <CheckCircle2 className="w-5 h-5 text-emerald-700" />}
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
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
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
            <div className="p-5 space-y-4">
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
                  onClick={handleCopyGroupText}
                  className={`mt-3 w-full py-2.5 rounded-xl ${theme.headerBg} text-white text-xs font-bold flex items-center justify-center gap-1.5`}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Standings &amp; Join Code
                </button>
              </div>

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

              {user && (
                <div className="pt-2 border-t border-stone-200 text-[10px] text-stone-400 break-all">
                  Connected Device User ID: <span className="font-mono text-stone-600">{user.uid}</span>
                </div>
              )}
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
              Enter PIN (default: <strong>{COMMISSIONER_PIN}</strong>) to edit handicaps, courses, or tournament settings.
            </p>
            <input
              type="password"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="1234"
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
                    showToast('Incorrect PIN (hint: 1234)', 'error');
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
          scoresMap={effectiveScoresMap}
          team={(activeEvent.teams || []).find((t) => t.id === modalRosterPlayer.teamId)}
          theme={theme}
          onClose={() => setModalPlayerId(null)}
        />
      )}
    </div>
  );
}

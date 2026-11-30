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
  Sparkles,
  Settings,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Users,
  Copy,
  Check,
  Trash2,
  Edit2,
  RotateCcw,
  Flag,
  Award,
  X,
  Target,
  Zap,
  Shield,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Flame,
  Snowflake,
  Radio,
  Lock,
  Unlock,
  Share2,
  UserCheck,
  MapPin,
  Layers,
  Crown,
  BookOpen,
  Hash
} from 'lucide-react';
import RoundMatches from './RoundMatches';
import ChampionshipBoard from './ChampionshipBoard';
import {
  ROUND_FORMATS as MATCH_FORMATS,
  getScrambleTeamHandicap,
  getStrokesForHole
} from './formats';

// ============================================================================
// FIREBASE INITIALIZATION (OUTSIDE COMPONENT - MANDATORY PATTERN)
// ============================================================================

const firebaseConfig =
  typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Strict Firestore Public & Private Collection Helpers
const publicCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const publicDoc = (name, id) => doc(db, 'artifacts', appId, 'public', 'data', name, id);
const userPrefDoc = (uid) => doc(db, 'artifacts', appId, 'users', uid, 'prefs', 'profile');

// ============================================================================
// CONSTANTS, THEMES & FORMATS
// ============================================================================

const COMMISSIONER_PIN = '1234';

const EVENT_THEMES = {
  heater: {
    id: 'heater',
    label: 'The Heater',
    subtitle: 'Summer Trip',
    headerBg: 'bg-[#0B3D2E]',
    headerBorder: 'border-[#C8A24A]',
    accentText: 'text-[#C8A24A]',
    accentBg: 'bg-[#C8A24A]',
    accentDarkText: 'text-[#0B3D2E]',
    badgeBg: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    pillActive: 'bg-[#0B3D2E] text-[#FBF9F2]',
    surfaceBg: 'bg-[#FBF9F2]',
    secondaryBg: 'bg-[#F3EFE3]',
    navBg: 'bg-[#0B3D2E]',
    primaryHex: '#0B3D2E',
    accentHex: '#C8A24A'
  },
  freezer: {
    id: 'freezer',
    label: 'The Freezer',
    subtitle: 'Winter Outing',
    headerBg: 'bg-[#0F2942]',
    headerBorder: 'border-[#38BDF8]',
    accentText: 'text-[#7DD3FC]',
    accentBg: 'bg-[#38BDF8]',
    accentDarkText: 'text-[#0F2942]',
    badgeBg: 'bg-sky-400/20 text-sky-100 border-sky-300/40',
    pillActive: 'bg-[#0F2942] text-[#F8FAFC]',
    surfaceBg: 'bg-[#F8FAFC]',
    secondaryBg: 'bg-[#EAF2F8]',
    navBg: 'bg-[#0F2942]',
    primaryHex: '#0F2942',
    accentHex: '#38BDF8'
  },
  custom: {
    id: 'custom',
    label: 'Club Event',
    subtitle: 'Custom Outing',
    headerBg: 'bg-[#14452F]',
    headerBorder: 'border-[#C8A24A]',
    accentText: 'text-[#DFC178]',
    accentBg: 'bg-[#C8A24A]',
    accentDarkText: 'text-[#14452F]',
    badgeBg: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40',
    pillActive: 'bg-[#14452F] text-[#FBF9F2]',
    surfaceBg: 'bg-[#FAF9F5]',
    secondaryBg: 'bg-[#F0EFE7]',
    navBg: 'bg-[#14452F]',
    primaryHex: '#14452F',
    accentHex: '#C8A24A'
  }
};

const ROUND_FORMATS = [
  { id: 'stroke', label: 'Stroke Play (Net/Gross)', short: 'Stroke Play' },
  { id: 'stableford', label: 'Modified Stableford', short: 'Stableford' },
  { id: 'bestball', label: 'Team Best Ball (Net)', short: 'Best Ball' },
  { id: 'scramble', label: 'Team Quota / Aggregate', short: 'Quota / Team' },
  { id: 'ryder', label: 'Ryder Cup Match Play', short: 'Match Play' }
];

const TEAM_COLOR_PALETTE = [
  { name: 'Augusta Pine', hex: '#0B3D2E' },
  { name: 'Club Crimson', hex: '#991B1B' },
  { name: 'Frost Navy', hex: '#0F2942' },
  { name: 'Burnished Gold', hex: '#B45309' },
  { name: 'Coastal Teal', hex: '#0F766E' },
  { name: 'Royal Indigo', hex: '#3730A3' },
  { name: 'Slate Charcoal', hex: '#334155' },
  { name: 'Emerald', hex: '#047857' }
];

const DEFAULT_PAR72_HOLES = [
  { number: 1, par: 4, si: 9 },
  { number: 2, par: 5, si: 5 },
  { number: 3, par: 3, si: 15 },
  { number: 4, par: 4, si: 1 },
  { number: 5, par: 4, si: 11 },
  { number: 6, par: 3, si: 17 },
  { number: 7, par: 5, si: 7 },
  { number: 8, par: 4, si: 3 },
  { number: 9, par: 4, si: 13 },
  { number: 10, par: 4, si: 10 },
  { number: 11, par: 4, si: 2 },
  { number: 12, par: 3, si: 16 },
  { number: 13, par: 5, si: 6 },
  { number: 14, par: 4, si: 4 },
  { number: 15, par: 4, si: 12 },
  { number: 16, par: 3, si: 18 },
  { number: 17, par: 5, si: 8 },
  { number: 18, par: 4, si: 14 }
];

// ============================================================================
// INITIAL REALISTIC SEED DATA (USED ONLY IF FIRESTORE IS EMPTY)
// ============================================================================

function buildSeedData() {
  const now = Date.now();

  // 1. Master Club Directory (10 golfers)
  const players = [
    { id: 'pl_jon', name: 'Jon Carter', defaultHandicap: 7, nickname: 'Commish', createdAt: now },
    { id: 'pl_mike', name: 'Mike Reynolds', defaultHandicap: 5, nickname: 'Lefty', createdAt: now },
    { id: 'pl_dave', name: 'Dave Callahan', defaultHandicap: 11, nickname: 'Big Cat', createdAt: now },
    { id: 'pl_chris', name: 'Chris Bennett', defaultHandicap: 9, nickname: 'CB', createdAt: now },
    { id: 'pl_tyler', name: 'Tyler Hayes', defaultHandicap: 14, nickname: 'Ty', createdAt: now },
    { id: 'pl_ryan', name: 'Ryan Foster', defaultHandicap: 8, nickname: 'Foz', createdAt: now },
    { id: 'pl_matt', name: 'Matt Alvarez', defaultHandicap: 16, nickname: 'Matty', createdAt: now },
    { id: 'pl_ben', name: 'Ben Kowalski', defaultHandicap: 12, nickname: 'Benny', createdAt: now },
    { id: 'pl_jake', name: 'Jake Morris', defaultHandicap: 4, nickname: 'Stick', createdAt: now },
    { id: 'pl_sam', name: 'Sam Holloway', defaultHandicap: 18, nickname: 'Sammy', createdAt: now }
  ];

  // 2. Persistent Course Library (3 courses including Wildwood Green GC)
  const courses = [
    {
      id: 'crs_wildwood',
      name: 'Wildwood Green Golf Club',
      tees: 'Blue Tees (6,420 yds)',
      parTotal: 72,
      holes: [
        { number: 1, par: 4, si: 7 },
        { number: 2, par: 4, si: 11 },
        { number: 3, par: 3, si: 15 },
        { number: 4, par: 5, si: 5 },
        { number: 5, par: 4, si: 1 },
        { number: 6, par: 3, si: 17 },
        { number: 7, par: 4, si: 9 },
        { number: 8, par: 5, si: 3 },
        { number: 9, par: 4, si: 13 },
        { number: 10, par: 4, si: 8 },
        { number: 11, par: 5, si: 4 },
        { number: 12, par: 3, si: 16 },
        { number: 13, par: 4, si: 2 },
        { number: 14, par: 4, si: 12 },
        { number: 15, par: 4, si: 6 },
        { number: 16, par: 3, si: 18 },
        { number: 17, par: 5, si: 10 },
        { number: 18, par: 4, si: 14 }
      ]
    },
    {
      id: 'crs_pinehurst',
      name: 'Pinehurst No. 2 Style',
      tees: 'Member Tees (6,610 yds)',
      parTotal: 72,
      holes: DEFAULT_PAR72_HOLES.map((h) => ({ ...h }))
    },
    {
      id: 'crs_oceanlinks',
      name: 'Ocean Links Resort',
      tees: 'Resort Tees (6,350 yds)',
      parTotal: 71,
      holes: [
        { number: 1, par: 4, si: 10 },
        { number: 2, par: 4, si: 4 },
        { number: 3, par: 3, si: 16 },
        { number: 4, par: 5, si: 6 },
        { number: 5, par: 4, si: 2 },
        { number: 6, par: 4, si: 12 },
        { number: 7, par: 3, si: 14 },
        { number: 8, par: 4, si: 8 },
        { number: 9, par: 4, si: 18 },
        { number: 10, par: 4, si: 5 },
        { number: 11, par: 5, si: 7 },
        { number: 12, par: 3, si: 15 },
        { number: 13, par: 4, si: 1 },
        { number: 14, par: 4, si: 9 },
        { number: 15, par: 5, si: 3 },
        { number: 16, par: 3, si: 17 },
        { number: 17, par: 4, si: 11 },
        { number: 18, par: 4, si: 13 }
      ]
    }
  ];

  // 3. Events: The Heater 2026 (Active) & The Freezer 2026 (Completed)
  const heaterEvent = {
    id: 'evt_heater_2026',
    name: 'The Heater 2026',
    year: 2026,
    eventType: 'heater',
    status: 'active',
    joinCode: 'HEAT26',
    teamMode: 'teams',
    teams: [
      { id: 't_pine', name: 'Team Pine', color: '#0B3D2E' },
      { id: 't_palms', name: 'Team Palms', color: '#991B1B' }
    ],
    roster: [
      { playerId: 'pl_jon', name: 'Jon Carter', handicap: 7, teamId: 't_pine', group: 1 },
      { playerId: 'pl_mike', name: 'Mike Reynolds', handicap: 5, teamId: 't_palms', group: 1 },
      { playerId: 'pl_dave', name: 'Dave Callahan', handicap: 11, teamId: 't_pine', group: 1 },
      { playerId: 'pl_chris', name: 'Chris Bennett', handicap: 9, teamId: 't_palms', group: 1 },
      { playerId: 'pl_tyler', name: 'Tyler Hayes', handicap: 14, teamId: 't_pine', group: 2 },
      { playerId: 'pl_ryan', name: 'Ryan Foster', handicap: 8, teamId: 't_palms', group: 2 },
      { playerId: 'pl_matt', name: 'Matt Alvarez', handicap: 16, teamId: 't_pine', group: 2 },
      { playerId: 'pl_ben', name: 'Ben Kowalski', handicap: 12, teamId: 't_palms', group: 2 }
    ],
    rounds: [
      {
        id: 'r1',
        name: 'Round 1',
        dateLabel: 'Fri • Day 1',
        courseId: 'crs_pinehurst',
        format: 'best_ball_match',
        status: 'completed',
        ctp: {
          3: { playerId: 'pl_mike', distance: "7' 2\"" },
          6: { playerId: 'pl_dave', distance: "11' 6\"" },
          12: { playerId: 'pl_jon', distance: "4' 9\"" },
          16: { playerId: 'pl_ryan', distance: "9' 1\"" }
        },
        longDrive: {
          9: { playerId: 'pl_mike', distance: '296 yds' },
          18: { playerId: 'pl_chris', distance: '284 yds' }
        }
      },
      {
        id: 'r2',
        name: 'Round 2',
        dateLabel: 'Sat • Day 2 (LIVE)',
        courseId: 'crs_oceanlinks',
        format: 'best_ball_stroke',
        status: 'live',
        ctp: {
          3: { playerId: 'pl_chris', distance: "6' 4\"" },
          7: { playerId: 'pl_tyler', distance: "10' 8\"" }
        },
        longDrive: {
          9: { playerId: 'pl_jon', distance: '289 yds' }
        }
      },
      {
        id: 'r3',
        name: 'Round 3',
        dateLabel: 'Sun • Singles',
        courseId: 'crs_wildwood',
        format: 'singles_match',
        status: 'upcoming',
        ctp: {},
        longDrive: {}
      }
    ],
    sideGames: {
      skinsBuyIn: 20,
      skinsCarryover: false,
      ctpPayout: 10,
      longDrivePayout: 15,
      longDriveHoles: [9, 18],
      mainPotBuyIn: 50
    },
    championSummary: null,
    createdAt: now - 86400000 * 2,
    updatedAt: now
  };

  const freezerEvent = {
    id: 'evt_freezer_2026',
    name: 'The Freezer 2026',
    year: 2026,
    eventType: 'freezer',
    status: 'completed',
    joinCode: 'FRZ26',
    teamMode: 'individual',
    teams: [],
    roster: [
      { playerId: 'pl_jon', name: 'Jon Carter', handicap: 8, teamId: '', group: 1 },
      { playerId: 'pl_mike', name: 'Mike Reynolds', handicap: 5, teamId: '', group: 1 },
      { playerId: 'pl_dave', name: 'Dave Callahan', handicap: 12, teamId: '', group: 1 },
      { playerId: 'pl_chris', name: 'Chris Bennett', handicap: 9, teamId: '', group: 2 },
      { playerId: 'pl_jake', name: 'Jake Morris', handicap: 4, teamId: '', group: 2 },
      { playerId: 'pl_sam', name: 'Sam Holloway', handicap: 18, teamId: '', group: 2 }
    ],
    rounds: [
      {
        id: 'r1',
        name: 'Winter Shootout',
        dateLabel: 'Jan 24, 2026',
        courseId: 'crs_wildwood',
        format: 'stroke',
        status: 'completed',
        ctp: {
          3: { playerId: 'pl_jake', distance: "5' 11\"" },
          6: { playerId: 'pl_jon', distance: "8' 3\"" },
          12: { playerId: 'pl_mike', distance: "9' 7\"" },
          16: { playerId: 'pl_dave', distance: "12' 1\"" }
        },
        longDrive: {
          8: { playerId: 'pl_jake', distance: '278 yds' },
          18: { playerId: 'pl_mike', distance: '271 yds' }
        }
      }
    ],
    sideGames: {
      skinsBuyIn: 15,
      skinsCarryover: true,
      ctpPayout: 10,
      longDrivePayout: 10,
      longDriveHoles: [8, 18],
      mainPotBuyIn: 40
    },
    championSummary: {
      winnerName: 'Jon Carter',
      winningTeamName: 'Individual Champion',
      winningScoreLabel: '-3 Net (77 Gross)'
    },
    createdAt: now - 86400000 * 150,
    updatedAt: now - 86400000 * 150
  };

  // Helper to turn array of numbers into { h1: 4, h2: 5, ... }
  const arrToScoreDoc = (eventId, roundId, playerId, arr) => {
    const obj = { eventId, roundId, playerId, updatedAt: now, updatedBy: 'Seed' };
    arr.forEach((val, idx) => {
      if (val !== null && val !== undefined) {
        obj[`h${idx + 1}`] = val;
      }
    });
    return {
      docId: `${eventId}__${roundId}__${playerId}`,
      data: obj
    };
  };

  // 4. Scorecards for Heater R1 (Complete), Heater R2 (Live thru 9-12), Freezer R1 (Complete)
  const scores = [
    // Heater R1 (Pinehurst No. 2 Style - Par 72) - Completed
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_jon', [4, 5, 3, 5, 4, 3, 5, 4, 4, 4, 5, 2, 5, 4, 5, 3, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_mike', [4, 4, 2, 5, 4, 3, 5, 4, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_dave', [5, 5, 4, 5, 4, 3, 6, 5, 5, 5, 5, 3, 5, 5, 4, 4, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_chris', [4, 5, 3, 5, 5, 4, 5, 4, 4, 5, 5, 4, 5, 4, 4, 3, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_tyler', [5, 6, 4, 5, 5, 3, 5, 5, 5, 4, 6, 4, 6, 5, 5, 3, 6, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_ryan', [5, 5, 3, 5, 4, 4, 5, 4, 5, 4, 5, 3, 4, 5, 4, 3, 6, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_matt', [5, 6, 4, 6, 5, 4, 6, 5, 5, 5, 6, 3, 5, 5, 5, 4, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_ben', [4, 5, 4, 5, 5, 3, 5, 5, 4, 5, 5, 4, 5, 5, 5, 3, 5, 4]),

    // Heater R2 (Ocean Links - Par 71) - LIVE IN PROGRESS (Group 1 thru 12, Group 2 thru 10)
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_jon', [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 5, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_mike', [4, 5, 3, 5, 4, 4, 2, 4, 4, 4, 4, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_dave', [5, 5, 4, 5, 5, 4, 4, 5, 4, 5, 5, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_chris', [4, 4, 2, 5, 5, 5, 3, 4, 5, 4, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_tyler', [5, 5, 4, 6, 5, 5, 3, 5, 4, 5]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_ryan', [4, 5, 3, 5, 4, 4, 3, 4, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_matt', [5, 6, 4, 5, 6, 5, 4, 5, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_ben', [5, 4, 3, 5, 5, 4, 3, 5, 4, 5]),

    // Freezer 2026 R1 (Wildwood Green GC - Par 72) - Completed
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_jon', [4, 5, 3, 5, 5, 3, 4, 5, 4, 5, 5, 3, 5, 4, 4, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_mike', [4, 4, 3, 5, 5, 3, 5, 5, 4, 4, 5, 3, 5, 4, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_dave', [5, 5, 3, 6, 5, 4, 4, 6, 4, 5, 5, 4, 5, 5, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_chris', [4, 5, 4, 5, 5, 3, 5, 5, 4, 5, 5, 3, 5, 4, 5, 4, 5, 4]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_jake', [4, 4, 2, 5, 5, 3, 4, 5, 4, 4, 5, 3, 5, 4, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_sam', [6, 5, 4, 6, 6, 4, 5, 6, 5, 5, 6, 4, 5, 5, 6, 4, 6, 5])
  ];

  // 5. Initial Live Activity Feed items for The Heater 2026
  const activities = [
    {
      id: 'act_1',
      eventId: 'evt_heater_2026',
      roundId: 'r2',
      playerId: 'pl_mike',
      playerName: 'Mike Reynolds',
      holeNumber: 11,
      gross: 4,
      par: 5,
      term: 'Birdie',
      message: 'Mike Reynolds posted a Birdie (4) on Hole 11',
      createdAt: now - 1000 * 60 * 3
    },
    {
      id: 'act_2',
      eventId: 'evt_heater_2026',
      roundId: 'r2',
      playerId: 'pl_chris',
      playerName: 'Chris Bennett',
      holeNumber: 3,
      gross: 2,
      par: 3,
      term: 'Birdie',
      message: 'Chris Bennett stuck it to 6\'4" and made Birdie (2) on Hole 3',
      createdAt: now - 1000 * 60 * 9
    },
    {
      id: 'act_3',
      eventId: 'evt_heater_2026',
      roundId: 'r2',
      playerId: 'pl_jon',
      playerName: 'Jon Carter',
      holeNumber: 4,
      gross: 4,
      par: 5,
      term: 'Birdie',
      message: 'Jon Carter posted a Birdie (4) on Hole 4',
      createdAt: now - 1000 * 60 * 14
    }
  ];

  return { players, courses, events: [heaterEvent, freezerEvent], scores, activities };
}

// ============================================================================
// GOLF SCORING & HANDICAP ENGINE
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

function calculateSkinsForRound(event, round, course, scoresMap, mode = 'net') {
  const holes = course?.holes || DEFAULT_PAR72_HOLES;
  const carryover = Boolean(event.sideGames?.skinsCarryover);
  const holeResults = [];
  let carried = 0;

  for (let i = 0; i < 18; i++) {
    const hole = holes[i];
    const entries = [];
    (event.roster || []).forEach((rp) => {
      const gross = getHoleScoreFromMap(scoresMap, event.id, round.id, rp.playerId, hole.number);
      if (gross !== null) {
        const strokes = getStrokesOnHole(rp.handicap, hole.si);
        const val = mode === 'net' ? gross - strokes : gross;
        entries.push({ player: rp, score: val, gross });
      }
    });

    if (entries.length < 2) {
      holeResults.push({
        holeNumber: hole.number,
        par: hole.par,
        status: 'pending',
        winner: null,
        winningScore: null,
        skinsValue: 1 + (carryover ? carried : 0),
        tiedCount: 0
      });
      continue;
    }

    const minScore = Math.min(...entries.map((e) => e.score));
    const leaders = entries.filter((e) => e.score === minScore);

    if (leaders.length === 1) {
      const value = 1 + (carryover ? carried : 0);
      carried = 0;
      holeResults.push({
        holeNumber: hole.number,
        par: hole.par,
        status: 'won',
        winner: leaders[0].player,
        winningScore: minScore,
        skinsValue: value,
        tiedCount: 0
      });
    } else {
      if (carryover) carried += 1;
      holeResults.push({
        holeNumber: hole.number,
        par: hole.par,
        status: 'tied',
        winner: null,
        winningScore: minScore,
        skinsValue: 0,
        tiedCount: leaders.length
      });
    }
  }

  const byPlayer = {};
  (event.roster || []).forEach((rp) => {
    byPlayer[rp.playerId] = { player: rp, count: 0, holes: [] };
  });

  let totalSkinsAwarded = 0;
  holeResults.forEach((hr) => {
    if (hr.status === 'won' && hr.winner) {
      byPlayer[hr.winner.playerId].count += hr.skinsValue;
      byPlayer[hr.winner.playerId].holes.push(hr.holeNumber);
      totalSkinsAwarded += hr.skinsValue;
    }
  });

  return {
    holeResults,
    playerSkins: Object.values(byPlayer).sort((a, b) => b.count - a.count),
    totalSkinsAwarded,
    unclaimedCarry: carryover ? carried : 0
  };
}

function calculateTeamStandings(event, targetRounds, coursesById, scoresMap) {
  if (event.teamMode !== 'teams' || !event.teams?.length) {
    return { standings: [], ryderMatches: [] };
  }

  const teamAcc = {};
  event.teams.forEach((t) => {
    teamAcc[t.id] = {
      team: t,
      members: (event.roster || []).filter((p) => p.teamId === t.id),
      netToPar: 0,
      bestBallToPar: 0,
      stableford: 0,
      matchPoints: 0,
      holesCounted: 0
    };
  });

  const ryderMatches = [];

  targetRounds.forEach((round) => {
    const course = coursesById[round.courseId] || { holes: DEFAULT_PAR72_HOLES };
    const holes = course.holes || DEFAULT_PAR72_HOLES;

    // 1. Ryder Cup 1v1 Net Match Play (between Team 0 and Team 1)
    if (round.format === 'ryder' && event.teams.length >= 2) {
      const tA = event.teams[0];
      const tB = event.teams[1];
      const mA = teamAcc[tA.id]?.members || [];
      const mB = teamAcc[tB.id]?.members || [];
      const count = Math.min(mA.length, mB.length);
      for (let m = 0; m < count; m++) {
        const pA = mA[m];
        const pB = mB[m];
        let diff = 0;
        let played = 0;
        for (let i = 0; i < 18; i++) {
          const gA = getHoleScoreFromMap(scoresMap, event.id, round.id, pA.playerId, holes[i].number);
          const gB = getHoleScoreFromMap(scoresMap, event.id, round.id, pB.playerId, holes[i].number);
          if (gA !== null && gB !== null) {
            const nA = gA - getStrokesOnHole(pA.handicap, holes[i].si);
            const nB = gB - getStrokesOnHole(pB.handicap, holes[i].si);
            if (nA < nB) diff++;
            else if (nB < nA) diff--;
            played++;
          }
        }
        let statusText = 'Scheduled';
        let ptsA = 0;
        let ptsB = 0;
        if (played > 0) {
          if (diff > 0) {
            statusText = `${pA.name.split(' ')[0]} ${diff} UP`;
            ptsA = 1;
          } else if (diff < 0) {
            statusText = `${pB.name.split(' ')[0]} ${Math.abs(diff)} UP`;
            ptsB = 1;
          } else {
            statusText = 'All Square';
            ptsA = 0.5;
            ptsB = 0.5;
          }
          teamAcc[tA.id].matchPoints += ptsA;
          teamAcc[tB.id].matchPoints += ptsB;
          teamAcc[tA.id].holesCounted += played;
          teamAcc[tB.id].holesCounted += played;
        }
        ryderMatches.push({
          id: `${round.id}_m${m}`,
          roundName: round.name,
          playerA: pA,
          playerB: pB,
          teamA: tA,
          teamB: tB,
          diff,
          played,
          statusText
        });
      }
    }

    // 2. Best Ball & Aggregate Stroke/Stableford per Team
    event.teams.forEach((t) => {
      const members = teamAcc[t.id].members;
      if (!members.length) return;

      for (let i = 0; i < 18; i++) {
        const hole = holes[i];
        const netScoresOnHole = [];
        members.forEach((m) => {
          const g = getHoleScoreFromMap(scoresMap, event.id, round.id, m.playerId, hole.number);
          if (g !== null) {
            const net = g - getStrokesOnHole(m.handicap, hole.si);
            netScoresOnHole.push(net);
            teamAcc[t.id].netToPar += net - hole.par;
            teamAcc[t.id].stableford += getModifiedStablefordPoints(net, hole.par);
            teamAcc[t.id].holesCounted += 1;
          }
        });
        if (netScoresOnHole.length > 0) {
          const bestNet = Math.min(...netScoresOnHole);
          teamAcc[t.id].bestBallToPar += bestNet - hole.par;
        }
      }
    });
  });

  const singleFormat = targetRounds.length === 1 ? targetRounds[0].format : 'stroke';

  const standings = Object.values(teamAcc).map((entry) => {
    let displayValue = '–';
    let sortKey = 0;
    if (entry.holesCounted > 0) {
      if (singleFormat === 'ryder') {
        displayValue = `${entry.matchPoints} pts`;
        sortKey = -entry.matchPoints;
      } else if (singleFormat === 'bestball') {
        displayValue = formatToPar(entry.bestBallToPar);
        sortKey = entry.bestBallToPar;
      } else if (singleFormat === 'stableford' || singleFormat === 'scramble') {
        displayValue = `${entry.stableford > 0 ? '+' : ''}${entry.stableford} pts`;
        sortKey = -entry.stableford;
      } else {
        displayValue = formatToPar(entry.netToPar);
        sortKey = entry.netToPar;
      }
    } else {
      sortKey = 9999;
    }
    return { ...entry, displayValue, sortKey, singleFormat };
  });

  standings.sort((a, b) => a.sortKey - b.sortKey);
  return { standings, ryderMatches };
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

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  // Auth & Sync State
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'live' | 'error'
  const [loadingData, setLoadingData] = useState(true);
  const seedingRef = useRef(false);

  // Firestore Collections State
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

  // Optimistic score overlay for 0ms thumb taps on the course
  const [optimisticScores, setOptimisticScores] = useState({});

  // UI Navigation State
  const [activeEventId, setActiveEventId] = useState(null);
  const [activeRoundId, setActiveRoundId] = useState(null);
  const [activeTab, setActiveTab] = useState('leaderboard'); // 'leaderboard' | 'matches' | 'scorecard' | 'sidegames' | 'setup'
  const [setupSubTab, setSetupSubTab] = useState('events'); // 'events' | 'eventConfig' | 'roster' | 'courses'

  // Leaderboard & Scorecard View Controls
  const [leaderboardScope, setLeaderboardScope] = useState('overall'); // 'overall' | 'round'
  const [leaderboardMode, setLeaderboardMode] = useState('net'); // 'net' | 'gross' | 'stableford' | 'teams'
  const [activeHoleIdx, setActiveHoleIdx] = useState(0);
  const [scorecardFilter, setScorecardFilter] = useState('myGroup'); // 'matchGroup' | 'myGroup' | 'mine' | 'all' | 'group-X' | 'cc-group-X'
  const [selectedMatchGroup, setSelectedMatchGroup] = useState(null);
  const [skinsMode, setSkinsMode] = useState('net'); // 'net' | 'gross'

  // Modals & Overlays
  const [modalPlayerId, setModalPlayerId] = useState(null);
  const [showPlayingAsModal, setShowPlayingAsModal] = useState(false);
  const [showEventSwitcherModal, setShowEventSwitcherModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [toast, setToast] = useState(null);

  // Commissioner Lock (optional protection for setup/pars/handicaps)
  const [commissionerUnlocked, setCommissionerUnlocked] = useState(true);
  const [pinInput, setPinInput] = useState('');
  const [showPinPrompt, setShowPinPrompt] = useState(false);

  // Form States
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

  // ============================================================================
  // 1. FIREBASE AUTHENTICATION (MANDATORY RULE 3 - AUTH FIRST)
  // ============================================================================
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
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsub();
  }, []);

  // ============================================================================
  // 2. REAL-TIME FIRESTORE LISTENERS (onSnapshot - NO COMPLEX QUERIES)
  // ============================================================================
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
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setMasterPlayers(list);
      },
      (err) => {
        console.error('Players listener error:', err);
        setSyncStatus('error');
      }
    );

    const unsubCourses = onSnapshot(
      publicCol('golf_courses'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setCourses(list);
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
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.year || 0) - (a.year || 0) || (b.createdAt || 0) - (a.createdAt || 0));
        setEvents(list);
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
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setActivities(list);
      },
      (err) => console.error('Activity listener error:', err)
    );

    const unsubPrefs = onSnapshot(
      userPrefDoc(user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setUserPrefs((prev) => ({ ...prev, ...data }));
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

  // Select default active event when events load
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

  // Derived active event, round, course, and theme
  const activeEvent = useMemo(
    () => events.find((e) => e.id === activeEventId) || events[0] || null,
    [events, activeEventId]
  );

  useEffect(() => {
    if (!activeEvent?.rounds?.length) return;
    if (activeRoundId && activeEvent.rounds.some((r) => r.id === activeRoundId)) return;
    const liveRound =
      activeEvent.rounds.find((r) => r.status === 'live') || activeEvent.rounds[0];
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

  const theme = useMemo(() => {
    return EVENT_THEMES[activeEvent?.eventType] || EVENT_THEMES.heater;
  }, [activeEvent]);

  // Merged scores (Firestore + Optimistic local edits)
  const effectiveScoresMap = useMemo(() => {
    const merged = { ...scoresMap };
    Object.keys(optimisticScores).forEach((docId) => {
      merged[docId] = { ...(merged[docId] || {}), ...optimisticScores[docId] };
    });
    return merged;
  }, [scoresMap, optimisticScores]);

  // Current "Playing As" player for this device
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

  // Real-time Score Update (Optimistic + Concurrent-Safe Firestore Merge + Activity Ticker)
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

    let nextVal;
    if (currentVal === null) {
      nextVal = delta < 0 ? Math.max(1, hole.par - 1) : hole.par;
    } else {
      nextVal = Math.max(1, Math.min(15, currentVal + delta));
    }

    // Optimistic update immediately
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

      // Clear optimistic slot once committed
      setOptimisticScores((prev) => {
        const copy = { ...prev };
        if (copy[docId]) {
          delete copy[docId][holeKey];
        }
        return copy;
      });

      // Push notable live activity feed update
      const term = getScoreTerm(nextVal, hole.par);
      const actId = `act_${activeEvent.id}_${activeRound.id}_${rosterPlayer.playerId}_h${hole.number}`;
      const diff = nextVal - hole.par;
      const msg =
        diff <= -1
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
    const nextRounds = activeEvent.rounds.map((r) =>
      r.id === roundId ? updater(r) : r
    );
    await updateActiveEventDoc({ rounds: nextRounds });
  };

  // Master Player CRUD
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

  // Course Library CRUD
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
      await updateDoc(publicDoc('golf_courses', courseObj.id), {
        holes: nextHoles,
        parTotal
      });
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

  // Create New Event (from scratch, template, or clone)
  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!user || !createEventForm.name.trim()) return;

    const id = `evt_${Date.now()}`;
    const year = Number(createEventForm.year) || new Date().getFullYear();
    const defaultCourseId = courses[0]?.id || 'crs_wildwood';

    let teams = [];
    let roster = [];
    let sideGames = {
      skinsBuyIn: createEventForm.eventType === 'freezer' ? 15 : 20,
      skinsCarryover: createEventForm.eventType === 'freezer',
      ctpPayout: 10,
      longDrivePayout: 15,
      longDriveHoles: [9, 18],
      mainPotBuyIn: createEventForm.eventType === 'freezer' ? 40 : 50
    };

    const cloneSource = createEventForm.cloneFromId
      ? events.find((ev) => ev.id === createEventForm.cloneFromId)
      : null;

    if (cloneSource) {
      teams = (cloneSource.teams || []).map((t) => ({ ...t }));
      roster = (cloneSource.roster || []).map((rp) => {
        const master = masterPlayers.find((mp) => mp.id === rp.playerId);
        return {
          ...rp,
          handicap: master ? master.defaultHandicap : rp.handicap
        };
      });
      sideGames = { ...cloneSource.sideGames };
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
      sideGames,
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

  // Toggle attendance of a Master Player in the active event
  const handleTogglePlayerInEvent = async (masterPlayer) => {
    if (!activeEvent) return;
    const exists = (activeEvent.roster || []).some((r) => r.playerId === masterPlayer.id);
    let nextRoster;
    if (exists) {
      nextRoster = activeEvent.roster.filter((r) => r.playerId !== masterPlayer.id);
    } else {
      const defaultTeam = activeEvent.teamMode === 'teams' && activeEvent.teams?.[0] ? activeEvent.teams[0].id : '';
      const nextGroup = Math.floor((activeEvent.roster?.length || 0) / 4) + 1;
      nextRoster = [
        ...(activeEvent.roster || []),
        {
          playerId: masterPlayer.id,
          name: masterPlayer.name,
          handicap: masterPlayer.defaultHandicap,
          teamId: defaultTeam,
          group: nextGroup
        }
      ];
    }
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
    const newTeam = {
      id: `t_${Date.now()}`,
      name: `Team ${nextIdx + 1}`,
      color
    };
    await updateActiveEventDoc({ teams: [...(activeEvent.teams || []), newTeam] });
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

  const handleCompleteAndCrownChampion = async () => {
    if (!activeEvent || !leaderboardRows.length) return;
    const top = leaderboardRows[0];
    const topTeam = teamSummary.standings[0];
    const championSummary = {
      winnerName: top.player.name,
      winningTeamName:
        activeEvent.teamMode === 'teams' && topTeam
          ? `${topTeam.team.name} (${topTeam.displayValue})`
          : 'Individual Champion',
      winningScoreLabel: `${formatToPar(top.netToPar)} Net (${top.grossTotal} Gross)`
    };
    await updateActiveEventDoc({
      status: 'completed',
      championSummary
    });
    showToast(`Crowned ${top.player.name} as ${activeEvent.name} Champion!`);
  };

  // ============================================================================
  // COMPUTED LEADERBOARD, TEAMS, SKINS & PAYOUTS
  // ============================================================================

  const targetRoundsForLeaderboard = useMemo(() => {
    if (!activeEvent?.rounds?.length) return [];
    if (leaderboardScope === 'round' && activeRound) return [activeRound];
    return activeEvent.rounds.filter((r) => r.format !== 'best_ball_captains_choice');
  }, [activeEvent, activeRound, leaderboardScope]);

  const leaderboardRows = useMemo(() => {
    if (!activeEvent?.roster?.length) return [];
    const rows = activeEvent.roster.map((rp) => {
      let grossTotal = 0;
      let netTotal = 0;
      let parThru = 0;
      let thru = 0;
      let stableford = 0;

      targetRoundsForLeaderboard.forEach((r) => {
        const crs = coursesById[r.courseId] || { holes: DEFAULT_PAR72_HOLES };
        const st = calculatePlayerRoundStats(rp, activeEvent.id, r, crs, effectiveScoresMap);
        grossTotal += st.grossTotal;
        netTotal += st.netTotal;
        parThru += st.parThru;
        thru += st.thru;
        stableford += st.stableford;
      });

      const todayStats = activeRound
        ? calculatePlayerRoundStats(rp, activeEvent.id, activeRound, activeCourse, effectiveScoresMap)
        : null;

      return {
        player: rp,
        thru,
        todayThru: todayStats?.thru || 0,
        todayNetToPar: todayStats?.netToPar ?? null,
        todayGrossToPar: todayStats?.grossToPar ?? null,
        grossTotal,
        grossToPar: thru > 0 ? grossTotal - parThru : null,
        netTotal,
        netToPar: thru > 0 ? netTotal - parThru : null,
        stableford
      };
    });

    rows.sort((a, b) => {
      if (a.thru === 0 && b.thru > 0) return 1;
      if (b.thru === 0 && a.thru > 0) return -1;
      if (a.thru === 0 && b.thru === 0) return a.player.name.localeCompare(b.player.name);

      if (leaderboardMode === 'stableford') return b.stableford - a.stableford;
      if (leaderboardMode === 'gross') return (a.grossToPar ?? 999) - (b.grossToPar ?? 999);
      return (a.netToPar ?? 999) - (b.netToPar ?? 999);
    });

    let prevVal = null;
    let prevRank = 1;
    return rows.map((r, idx) => {
      const val =
        r.thru === 0
          ? null
          : leaderboardMode === 'stableford'
          ? r.stableford
          : leaderboardMode === 'gross'
          ? r.grossToPar
          : r.netToPar;
      let rank = idx + 1;
      if (val !== null && val === prevVal) {
        rank = prevRank;
      } else {
        prevRank = rank;
        prevVal = val;
      }
      return { ...r, rank };
    });
  }, [
    activeEvent,
    activeRound,
    activeCourse,
    targetRoundsForLeaderboard,
    coursesById,
    effectiveScoresMap,
    leaderboardMode
  ]);

  const teamSummary = useMemo(() => {
    if (!activeEvent) return { standings: [], ryderMatches: [] };
    return calculateTeamStandings(
      activeEvent,
      targetRoundsForLeaderboard,
      coursesById,
      effectiveScoresMap
    );
  }, [activeEvent, targetRoundsForLeaderboard, coursesById, effectiveScoresMap]);

  const activeSkins = useMemo(() => {
    if (!activeEvent || !activeRound) {
      return { holeResults: [], playerSkins: [], totalSkinsAwarded: 0, unclaimedCarry: 0 };
    }
    return calculateSkinsForRound(
      activeEvent,
      activeRound,
      activeCourse,
      effectiveScoresMap,
      skinsMode
    );
  }, [activeEvent, activeRound, activeCourse, effectiveScoresMap, skinsMode]);

  const par3Holes = useMemo(
    () => (activeCourse?.holes || DEFAULT_PAR72_HOLES).filter((h) => h.par === 3),
    [activeCourse]
  );

  // Complete Payout Ledger (Main Pot + Skins + CTP + Long Drive)
  const payoutLedger = useMemo(() => {
    if (!activeEvent || !activeRound) {
      return { skinsPot: 0, skinValue: 0, mainPot: 0, rows: [] };
    }
    const roster = activeEvent.roster || [];
    const sg = activeEvent.sideGames || {};
    const skinsPot = roster.length * (Number(sg.skinsBuyIn) || 0);
    const skinValue = activeSkins.totalSkinsAwarded > 0 ? skinsPot / activeSkins.totalSkinsAwarded : 0;
    const mainPot = roster.length * (Number(sg.mainPotBuyIn) || 0);

    const map = {};
    roster.forEach((rp) => {
      map[rp.playerId] = {
        player: rp,
        skinsCount: 0,
        skinsAmt: 0,
        ctpAmt: 0,
        ldAmt: 0,
        mainPotAmt: 0,
        total: 0
      };
    });

    activeSkins.playerSkins.forEach((ps) => {
      if (map[ps.player.playerId]) {
        map[ps.player.playerId].skinsCount = ps.count;
        map[ps.player.playerId].skinsAmt = ps.count * skinValue;
      }
    });

    const ctpPay = Number(sg.ctpPayout) || 0;
    Object.values(activeRound.ctp || {}).forEach((e) => {
      if (e?.playerId && map[e.playerId]) map[e.playerId].ctpAmt += ctpPay;
    });

    const ldPay = Number(sg.longDrivePayout) || 0;
    Object.values(activeRound.longDrive || {}).forEach((e) => {
      if (e?.playerId && map[e.playerId]) map[e.playerId].ldAmt += ldPay;
    });

    const rankedActive = leaderboardRows.filter((r) => r.thru > 0);
    if (mainPot > 0 && rankedActive.length >= 2) {
      const firstId = rankedActive[0].player.playerId;
      const secondId = rankedActive[1].player.playerId;
      if (map[firstId]) map[firstId].mainPotAmt += mainPot * 0.7;
      if (map[secondId]) map[secondId].mainPotAmt += mainPot * 0.3;
    } else if (mainPot > 0 && rankedActive.length === 1) {
      const firstId = rankedActive[0].player.playerId;
      if (map[firstId]) map[firstId].mainPotAmt += mainPot;
    }

    const rows = Object.values(map)
      .map((r) => ({ ...r, total: r.skinsAmt + r.ctpAmt + r.ldAmt + r.mainPotAmt }))
      .sort((a, b) => b.total - a.total);

    return { skinsPot, skinValue, mainPot, rows };
  }, [activeEvent, activeRound, activeSkins, leaderboardRows]);

  // Event-specific live activity feed
  const eventActivities = useMemo(() => {
    if (!activeEvent) return [];
    return activities.filter((a) => a.eventId === activeEvent.id).slice(0, 6);
  }, [activities, activeEvent]);

  // Scorecard player filter list
  const availableGroups = useMemo(() => {
    if (!activeEvent?.roster) return [];
    const set = new Set(activeEvent.roster.map((p) => p.group || 1));
    return Array.from(set).sort((a, b) => a - b);
  }, [activeEvent]);

  // Adapters for per-round matches & Team/Individual championships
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

  // Captain's Choice: 2 combined pair scorecards per group (syncs both partners in Firestore)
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
      const diff = nextVal - hole.par;
      const msg =
        diff <= -1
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
    if (scorecardFilter === 'mine' && playingAsPlayer) {
      return [playingAsPlayer];
    }
    if (scorecardFilter === 'myGroup' && playingAsPlayer) {
      return activeEvent.roster.filter((p) => (p.group || 1) === (playingAsPlayer.group || 1));
    }
    if (scorecardFilter.startsWith('group-')) {
      const g = Number(scorecardFilter.replace('group-', ''));
      return activeEvent.roster.filter((p) => (p.group || 1) === g);
    }
    return activeEvent.roster;
  }, [activeEvent, scorecardFilter, playingAsPlayer, selectedMatchGroup]);

  // Copy Group Text Summary
  const handleCopyGroupText = async () => {
    if (!activeEvent || !activeRound) return;
    const emoji = activeEvent.eventType === 'freezer' ? '❄️' : '🔥';
    const lines = [];
    lines.push(`${emoji} ${activeEvent.name.toUpperCase()} — ${activeRound.name}`);
    lines.push(`⛳ ${activeCourse.name} | Join Code: ${activeEvent.joinCode}`);
    lines.push('');

    if (activeEvent.teamMode === 'teams' && teamSummary.standings.length) {
      lines.push('🏆 TEAM STANDINGS:');
      teamSummary.standings.forEach((ts, idx) => {
        lines.push(`${idx + 1}. ${ts.team.name}: ${ts.displayValue}`);
      });
      lines.push('');
    }

    lines.push(`📊 LEADERBOARD (${leaderboardScope === 'overall' ? 'OVERALL' : activeRound.name} - ${leaderboardMode.toUpperCase()}):`);
    leaderboardRows.forEach((row) => {
      const thruStr = row.thru === 0 ? '-' : leaderboardScope === 'round' && row.thru === 18 ? 'F' : `${row.thru}`;
      const scoreStr =
        row.thru === 0
          ? '–'
          : leaderboardMode === 'stableford'
          ? `${row.stableford} pts`
          : leaderboardMode === 'gross'
          ? `${formatToPar(row.grossToPar)} (${row.grossTotal})`
          : `${formatToPar(row.netToPar)} (${row.netTotal})`;
      lines.push(`${row.rank}. ${row.player.name} — ${scoreStr} [Thru ${thruStr}]`);
    });

    const skinWinners = activeSkins.playerSkins.filter((ps) => ps.count > 0);
    if (skinWinners.length) {
      lines.push('');
      lines.push(`💰 ${skinsMode.toUpperCase()} SKINS ($${payoutLedger.skinValue.toFixed(2)}/skin):`);
      skinWinners.forEach((w) => {
        lines.push(`• ${w.player.name}: ${w.count} (Holes ${w.holes.join(', ')})`);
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

  // ============================================================================
  // LOADING SCREEN
  // ============================================================================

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

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <div className={`min-h-screen ${theme.surfaceBg} text-[#1C2421] pb-24 sm:pb-12 font-sans`}>
      {/* Floating Toast */}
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

      {/* ==================================================================== */}
      {/* TOP HEADER (EVENT-THEMED + LIVE SYNC + PLAYING AS)                   */}
      {/* ==================================================================== */}
      <header className={`${theme.headerBg} text-white border-b-4 ${theme.headerBorder} sticky top-0 z-30 shadow-md`}>
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5">
          {/* Top Utility Strip: Live Sync + Playing As + Share */}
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
              {/* Playing As Selector Button */}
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

          {/* Main Event Title Row */}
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

            {/* Quick Round Selector */}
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

          {/* Desktop Navigation Tabs */}
          <nav className="hidden sm:flex items-center gap-1 mt-3 pt-2 border-t border-white/10">
            {[
              { id: 'leaderboard', label: 'Live Leaderboard', icon: Trophy },
              { id: 'matches', label: 'Matches', icon: Shield },
              { id: 'scorecard', label: 'Scorecard', icon: ClipboardList },
              { id: 'sidegames', label: 'Side Games & Payouts', icon: Sparkles },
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

      {/* ==================================================================== */}
      {/* MAIN CONTENT AREA                                                    */}
      {/* ==================================================================== */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4">
        {/* Prompt Banner if player hasn't selected "Playing As" yet */}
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

        {/* ================================================================== */}
        {/* TAB 1: LIVE LEADERBOARD                                            */}
        {/* ================================================================== */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-4">
            {/* Live Activity Ticker */}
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

            {/* Team Standings Banner (when Team Mode is enabled) */}
            {activeEvent.teamMode === 'teams' && teamSummary.standings.length > 0 && (
              <div className="rounded-2xl overflow-hidden shadow-sm border border-stone-200 bg-white">
                <div className={`${theme.headerBg} px-4 py-2 flex items-center justify-between`}>
                  <span className={`text-[11px] font-bold uppercase tracking-widest ${theme.accentText} flex items-center gap-1.5`}>
                    <Shield className="w-3.5 h-3.5" />
                    Team Cup Standings ({leaderboardScope === 'overall' ? 'Overall' : activeRound.name})
                  </span>
                  <span className="text-[11px] text-white/75">
                    {leaderboardScope === 'round'
                      ? MATCH_FORMATS.find((f) => f.id === activeRound.format)?.shortLabel ||
                        ROUND_FORMATS.find((f) => f.id === activeRound.format)?.short
                      : 'Cumulative Net'}
                  </span>
                </div>

                <div
                  className={`grid ${
                    teamSummary.standings.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-2 sm:grid-cols-3'
                  } divide-x divide-y divide-stone-200`}
                >
                  {teamSummary.standings.map((ts, idx) => (
                    <div
                      key={ts.team.id}
                      className="p-3.5 flex items-center justify-between bg-gradient-to-br from-white to-stone-50/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: ts.team.color }}
                          />
                          <span className="font-bold text-sm sm:text-base truncate text-stone-900">
                            {ts.team.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500 pl-5 mt-0.5">
                          {idx === 0 && ts.holesCounted > 0 ? 'Leading • ' : ''}
                          {ts.members.length} players
                        </div>
                      </div>
                      <div
                        className="text-xl sm:text-2xl font-extrabold font-serif pl-2"
                        style={{ color: ts.team.color }}
                      >
                        {ts.displayValue}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Ryder Cup Head-to-Head Match Pills */}
                {teamSummary.ryderMatches.length > 0 && (
                  <div className="bg-stone-50 border-t border-stone-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {teamSummary.ryderMatches.map((m, i) => (
                      <div
                        key={m.id}
                        className="bg-white rounded-xl px-3 py-2 border border-stone-200 flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-stone-700 truncate">
                          <span className="text-stone-400 mr-1.5">M{i + 1}</span>
                          {m.playerA.name.split(' ')[0]} vs {m.playerB.name.split(' ')[0]}
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full text-[11px] shrink-0 ${
                            m.diff > 0
                              ? 'bg-emerald-100 text-emerald-900'
                              : m.diff < 0
                              ? 'bg-red-100 text-red-900'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {m.statusText}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Leaderboard Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`inline-flex rounded-xl ${theme.secondaryBg} p-1 border border-stone-200`}>
                {[
                  { id: 'net', label: 'Net' },
                  { id: 'gross', label: 'Gross' },
                  { id: 'stableford', label: 'Stableford' },
                  ...(activeEvent.teamMode === 'teams' ? [{ id: 'teams', label: 'Teams' }] : [])
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setLeaderboardMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      leaderboardMode === m.id
                        ? `${theme.pillActive} shadow-sm`
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {activeEvent.rounds.length > 1 && (
                <div className={`inline-flex rounded-xl ${theme.secondaryBg} p-1 border border-stone-200 text-xs`}>
                  <button
                    onClick={() => setLeaderboardScope('overall')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                      leaderboardScope === 'overall' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    Overall
                  </button>
                  <button
                    onClick={() => setLeaderboardScope('round')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                      leaderboardScope === 'round' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    {activeRound.name}
                  </button>
                </div>
              )}
            </div>

            {/* Teams Detailed Breakdown View */}
            {leaderboardMode === 'teams' && activeEvent.teamMode === 'teams' ? (
              <div className="space-y-3">
                {teamSummary.standings.map((ts, idx) => (
                  <div
                    key={ts.team.id}
                    className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs"
                  >
                    <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-full text-white text-xs font-extrabold flex items-center justify-center"
                          style={{ backgroundColor: ts.team.color }}
                        >
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="font-bold text-stone-900">{ts.team.name}</div>
                          <div className="text-[11px] text-stone-500">
                            Best Ball: {formatToPar(ts.bestBallToPar)} • Aggregate Net: {formatToPar(ts.netToPar)} • Stableford: {ts.stableford} pts
                          </div>
                        </div>
                      </div>
                      <div className="text-xl font-extrabold font-serif" style={{ color: ts.team.color }}>
                        {ts.displayValue}
                      </div>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {leaderboardRows
                        .filter((r) => r.player.teamId === ts.team.id)
                        .map((row) => (
                          <div
                            key={row.player.playerId}
                            onClick={() => setModalPlayerId(row.player.playerId)}
                            className="px-4 py-2.5 flex items-center justify-between text-sm hover:bg-stone-50 cursor-pointer"
                          >
                            <div>
                              <span className="font-bold text-stone-800">{row.player.name}</span>
                              <span className="text-xs text-stone-500 ml-2">HCP {row.player.handicap}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs font-bold">
                              <span className="text-stone-500">Thru {row.thru || '–'}</span>
                              <span className="text-[#0B3D2E]">{formatToPar(row.netToPar)} Net</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Main Player Leaderboard Table */
              <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className={`${theme.headerBg} text-white text-[11px] uppercase tracking-wider`}>
                        <th className="py-3 pl-3 pr-1.5 w-11 text-center">Pos</th>
                        <th className="py-3 px-2">Player</th>
                        <th className="py-3 px-1.5 text-center w-12">Thru</th>
                        {leaderboardScope === 'overall' && activeEvent.rounds.length > 1 && (
                          <th className="py-3 px-1.5 text-center w-14 hidden sm:table-cell">Today</th>
                        )}
                        <th className="py-3 px-2 text-center w-16">
                          {leaderboardMode === 'stableford' ? 'Pts' : 'To Par'}
                        </th>
                        <th className="py-3 pl-1.5 pr-3 text-right w-14">Tot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {leaderboardRows.map((row) => {
                        const team = (activeEvent.teams || []).find((t) => t.id === row.player.teamId);
                        const isMe = playingAsPlayer?.playerId === row.player.playerId;
                        const toParVal = leaderboardMode === 'gross' ? row.grossToPar : row.netToPar;
                        const totalVal = leaderboardMode === 'gross' ? row.grossTotal : row.netTotal;
                        const todayVal =
                          leaderboardMode === 'gross' ? row.todayGrossToPar : row.todayNetToPar;

                        return (
                          <tr
                            key={row.player.playerId}
                            onClick={() => setModalPlayerId(row.player.playerId)}
                            className={`cursor-pointer transition-colors hover:bg-stone-50 ${
                              isMe ? 'bg-amber-50/70' : row.rank === 1 && row.thru > 0 ? 'bg-emerald-50/40' : ''
                            }`}
                          >
                            <td className="py-3 pl-3 pr-1.5 text-center">
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-extrabold ${
                                  row.thru === 0
                                    ? 'text-stone-400'
                                    : row.rank === 1
                                    ? `${theme.accentBg} ${theme.accentDarkText}`
                                    : row.rank === 2
                                    ? 'bg-stone-200 text-stone-800'
                                    : row.rank === 3
                                    ? 'bg-amber-900/15 text-amber-900'
                                    : 'text-stone-600'
                                }`}
                              >
                                {row.thru === 0 ? '–' : row.rank}
                              </span>
                            </td>
                            <td className="py-3 px-2">
                              <div className="flex items-center gap-2">
                                {team && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: team.color }}
                                    title={team.name}
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-sm sm:text-base text-stone-900 truncate flex items-center gap-1.5">
                                    <span>{row.player.name}</span>
                                    {isMe && (
                                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950">
                                        You
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-stone-500 flex items-center gap-1.5">
                                    <span>HCP {row.player.handicap}</span>
                                    {team && (
                                      <>
                                        <span>•</span>
                                        <span className="truncate">{team.name}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-1.5 text-center text-xs font-bold text-stone-500">
                              {row.thru === 0
                                ? '–'
                                : leaderboardScope === 'round' && row.thru === 18
                                ? 'F'
                                : leaderboardScope === 'overall' && row.todayThru > 0 && row.todayThru < 18
                                ? `${row.todayThru}*`
                                : row.thru}
                            </td>
                            {leaderboardScope === 'overall' && activeEvent.rounds.length > 1 && (
                              <td className="py-3 px-1.5 text-center text-xs font-semibold text-stone-600 hidden sm:table-cell">
                                {row.todayThru > 0 ? formatToPar(todayVal) : '–'}
                              </td>
                            )}
                            <td className="py-3 px-2 text-center">
                              {row.thru === 0 ? (
                                <span className="text-stone-400">–</span>
                              ) : leaderboardMode === 'stableford' ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-sm font-extrabold ${
                                    row.stableford > 0
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : row.stableford < 0
                                      ? 'bg-red-50 text-red-700'
                                      : 'text-stone-700'
                                  }`}
                                >
                                  {row.stableford > 0 ? `+${row.stableford}` : row.stableford}
                                </span>
                              ) : (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-sm font-extrabold ${
                                    toParVal < 0
                                      ? 'bg-red-700 text-white'
                                      : toParVal === 0
                                      ? `${theme.headerBg} text-white`
                                      : 'text-stone-800'
                                  }`}
                                >
                                  {formatToPar(toParVal)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pl-1.5 pr-3 text-right font-bold text-sm text-stone-800">
                              {row.thru > 0 ? totalVal : '–'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 py-2.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
                  <span>Tap any player for 18-hole scorecard ({activeRound.name})</span>
                  <button
                    onClick={handleCopyGroupText}
                    className="font-bold text-stone-800 hover:underline flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copy Recap
                  </button>
                </div>
              </div>
            )}

            {/* Recent Activity Feed Card */}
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

        {/* ================================================================== */}
        {/* TAB 1B: MATCHES, PAIRINGS & TEAM/INDIVIDUAL CHAMPIONSHIPS          */}
        {/* ================================================================== */}
        {activeTab === 'matches' && (
          <div className="space-y-5">
            <ChampionshipBoard
              rounds={activeEvent.rounds || []}
              teamA={matchTeamA}
              teamB={matchTeamB}
              players={matchPlayers}
              scoresByRoundId={scoresByRoundId}
              holesByRoundId={holesByRoundId}
              fallbackHoles={DEFAULT_PAR72_HOLES}
            />

            {/* Quick Round Switcher Pills */}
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

        {/* ================================================================== */}
        {/* TAB 2: MOBILE-FIRST LIVE SCORECARD                                 */}
        {/* ================================================================== */}
        {activeTab === 'scorecard' && (
          <div className="space-y-4">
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
                      My Group (G{playingAsPlayer.group || 1})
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
                    key={g}
                    onClick={() => setScorecardFilter(`group-${g}`)}
                    className={`px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                      scorecardFilter === `group-${g}`
                        ? `${theme.pillActive} border-transparent`
                        : 'bg-white text-stone-600 border-stone-200'
                    }`}
                  >
                    Group {g}
                  </button>
                ))}
              </div>
            )}

            {/* 18-Hole Quick-Jump Strip with Checkmarks */}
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
            <div className="flex items-center justify-between px-1">
              <button
                onClick={() =>
                  isCaptainsChoiceRound
                    ? handleFillBlankPairPars(filteredPairCards, activeHoleIdx)
                    : handleFillBlankPars(filteredScorecardPlayers, activeHoleIdx)
                }
                className={`text-xs font-bold px-3 py-1.5 rounded-lg border border-stone-300 ${theme.secondaryBg} text-stone-800 hover:opacity-90`}
              >
                Fill Blanks with Par ({activeHole.par})
              </button>
              <span className="text-[11px] text-stone-500 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {isCaptainsChoiceRound ? 'Team Only · 2 Pair Cards' : 'Auto-saves live'}
              </span>
            </div>

            {/* Score Entry Cards: 2 Combined Pair Cards (Captain's Choice) OR 4 Individual Cards */}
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

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handlePairScoreChange(pair, activeHoleIdx, -1)}
                            className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all"
                            aria-label={`Decrease score for ${pair.label}`}
                          >
                            <Minus className="w-5 h-5 stroke-[2.5]" />
                          </button>

                          <button
                            onClick={() =>
                              gross !== null
                                ? handleClearPairHoleScore(pair, activeHoleIdx)
                                : handlePairScoreChange(pair, activeHoleIdx, 0)
                            }
                            title={gross !== null ? 'Tap to clear score' : 'Tap to set Par'}
                            className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50"
                          >
                            <ScoreBadge score={gross} par={activeHole.par} size="lg" />
                          </button>

                          <button
                            onClick={() => handlePairScoreChange(pair, activeHoleIdx, 1)}
                            className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all`}
                            aria-label={`Increase score for ${pair.label}`}
                          >
                            <Plus className="w-5 h-5 stroke-[2.5]" />
                          </button>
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
                  const strokes = getStrokesOnHole(rp.handicap, activeHole.si);
                  const net = gross !== null ? gross - strokes : null;
                  const stab = net !== null ? getModifiedStablefordPoints(net, activeHole.par) : null;
                  const team = (activeEvent.teams || []).find((t) => t.id === rp.teamId);
                  const stats = calculatePlayerRoundStats(rp, activeEvent.id, activeRound, activeCourse, effectiveScoresMap);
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
                          <span>HCP {rp.handicap}</span>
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

                      {/* Tactile +/- Controls */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleScoreChange(rp, activeHoleIdx, -1)}
                          className="w-12 h-12 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-800 flex items-center justify-center border border-stone-300 transition-all"
                          aria-label={`Decrease score for ${rp.name}`}
                        >
                          <Minus className="w-5 h-5 stroke-[2.5]" />
                        </button>

                        <button
                          onClick={() =>
                            gross !== null
                              ? handleClearHoleScore(rp, activeHoleIdx)
                              : handleScoreChange(rp, activeHoleIdx, 0)
                          }
                          title={gross !== null ? 'Tap to clear score' : 'Tap to set Par'}
                          className="w-12 h-12 flex items-center justify-center rounded-xl hover:bg-stone-50"
                        >
                          <ScoreBadge score={gross} par={activeHole.par} size="lg" />
                        </button>

                        <button
                          onClick={() => handleScoreChange(rp, activeHoleIdx, 1)}
                          className={`w-12 h-12 rounded-xl ${theme.headerBg} hover:opacity-90 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all`}
                          aria-label={`Increase score for ${rp.name}`}
                        >
                          <Plus className="w-5 h-5 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 3: SIDE GAMES, SKINS & PAYOUTS                                 */}
        {/* ================================================================== */}
        {activeTab === 'sidegames' && (
          <div className="space-y-5">
            {/* Skins Card */}
            <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
              <div className={`${theme.headerBg} text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2`}>
                <div className="flex items-center gap-2">
                  <Zap className={`w-4 h-4 ${theme.accentText}`} />
                  <h2 className="font-bold text-sm sm:text-base">
                    Skins Game — {activeRound.name}
                  </h2>
                </div>
                <div className="inline-flex rounded-lg bg-black/25 p-0.5 text-xs">
                  <button
                    onClick={() => setSkinsMode('net')}
                    className={`px-3 py-1 rounded-md font-bold ${
                      skinsMode === 'net' ? `${theme.accentBg} ${theme.accentDarkText}` : 'text-white/80'
                    }`}
                  >
                    Net Skins
                  </button>
                  <button
                    onClick={() => setSkinsMode('gross')}
                    className={`px-3 py-1 rounded-md font-bold ${
                      skinsMode === 'gross' ? `${theme.accentBg} ${theme.accentDarkText}` : 'text-white/80'
                    }`}
                  >
                    Gross Skins
                  </button>
                </div>
              </div>

              <div className={`grid grid-cols-3 divide-x divide-stone-200 ${theme.secondaryBg} border-b border-stone-200 text-center py-2.5`}>
                <div>
                  <div className="text-[10px] uppercase font-semibold text-stone-500">Skins Pot</div>
                  <div className="text-base font-extrabold text-stone-900">${payoutLedger.skinsPot}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase font-semibold text-stone-500">Skins Won</div>
                  <div className="text-base font-extrabold text-stone-900">
                    {activeSkins.totalSkinsAwarded}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase font-semibold text-stone-500">Value / Skin</div>
                  <div className="text-base font-extrabold text-[#0B3D2E]">
                    ${payoutLedger.skinValue.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 text-xs">
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-stone-600">Skins Buy-In:</label>
                  <input
                    type="number"
                    min="0"
                    value={activeEvent.sideGames?.skinsBuyIn ?? 20}
                    onChange={(e) =>
                      updateActiveEventDoc({
                        sideGames: {
                          ...activeEvent.sideGames,
                          skinsBuyIn: Math.max(0, Number(e.target.value))
                        }
                      })
                    }
                    className="w-16 px-2 py-1 rounded-lg border border-stone-300 font-bold text-center"
                  />
                  <span className="text-stone-400">/player</span>
                </div>

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-700">
                  <input
                    type="checkbox"
                    checked={Boolean(activeEvent.sideGames?.skinsCarryover)}
                    onChange={(e) =>
                      updateActiveEventDoc({
                        sideGames: {
                          ...activeEvent.sideGames,
                          skinsCarryover: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 accent-[#0B3D2E]"
                  />
                  Carryovers on Ties
                </label>
              </div>

              <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeSkins.holeResults.map((hr) => (
                  <div
                    key={hr.holeNumber}
                    className={`rounded-xl p-2.5 border text-xs ${
                      hr.status === 'won'
                        ? 'bg-emerald-50/70 border-[#C8A24A] shadow-xs'
                        : hr.status === 'tied'
                        ? 'bg-stone-50 border-stone-200 text-stone-500'
                        : 'bg-white border-dashed border-stone-200 text-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-stone-800">
                        Hole {hr.holeNumber} <span className="text-[10px] font-normal text-stone-500">(P{hr.par})</span>
                      </span>
                      {hr.status === 'won' && (
                        <span className="bg-[#C8A24A] text-[#0B3D2E] text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                          {hr.skinsValue} Skin{hr.skinsValue > 1 ? 's' : ''}
                        </span>
                      )}
                      {hr.status === 'tied' && (
                        <span className="text-[10px] font-semibold text-stone-400">
                          {activeEvent.sideGames?.skinsCarryover ? 'Carry' : 'Tied'}
                        </span>
                      )}
                    </div>
                    {hr.status === 'won' ? (
                      <div className="flex items-center justify-between font-bold text-[#0B3D2E]">
                        <span className="truncate">{hr.winner.name}</span>
                        <span>({hr.winningScore})</span>
                      </div>
                    ) : hr.status === 'tied' ? (
                      <div className="text-[11px]">
                        Tied at {hr.winningScore} ({hr.tiedCount} tied)
                      </div>
                    ) : (
                      <div className="text-[11px]">Awaiting scores</div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* CTP & Longest Drive */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* CTP */}
              <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
                <div className={`${theme.secondaryBg} px-4 py-3 border-b border-stone-200 flex items-center justify-between`}>
                  <div className="flex items-center gap-2 font-bold text-sm text-stone-900">
                    <Target className="w-4 h-4 text-[#C8A24A]" /> Closest to Pin (Par 3s)
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    <span>$</span>
                    <input
                      type="number"
                      min="0"
                      value={activeEvent.sideGames?.ctpPayout ?? 10}
                      onChange={(e) =>
                        updateActiveEventDoc({
                          sideGames: {
                            ...activeEvent.sideGames,
                            ctpPayout: Math.max(0, Number(e.target.value))
                          }
                        })
                      }
                      className="w-12 px-1 py-0.5 rounded border border-stone-300 bg-white font-bold text-center"
                    />
                  </div>
                </div>
                <div className="p-4 space-y-2.5">
                  {par3Holes.map((h) => {
                    const entry = activeRound.ctp?.[h.number] || { playerId: '', distance: '' };
                    return (
                      <div
                        key={h.number}
                        className="flex items-center gap-2 bg-stone-50 p-2 rounded-xl border border-stone-200"
                      >
                        <span className="w-14 text-xs font-bold text-stone-800 shrink-0">
                          Hole {h.number}
                        </span>
                        <select
                          value={entry.playerId}
                          onChange={(e) =>
                            updateActiveRoundFields(activeRound.id, (r) => ({
                              ...r,
                              ctp: { ...(r.ctp || {}), [h.number]: { ...entry, playerId: e.target.value } }
                            }))
                          }
                          className="flex-1 min-w-0 text-xs bg-white border border-stone-300 rounded-lg px-2 py-1.5 font-medium"
                        >
                          <option value="">Select Winner...</option>
                          {activeEvent.roster.map((p) => (
                            <option key={p.playerId} value={p.playerId}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Dist"
                          value={entry.distance}
                          onChange={(e) =>
                            updateActiveRoundFields(activeRound.id, (r) => ({
                              ...r,
                              ctp: { ...(r.ctp || {}), [h.number]: { ...entry, distance: e.target.value } }
                            }))
                          }
                          className="w-20 text-xs bg-white border border-stone-300 rounded-lg px-2 py-1.5"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Long Drive */}
              <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
                <div className={`${theme.secondaryBg} px-4 py-3 border-b border-stone-200 flex items-center justify-between`}>
                  <div className="flex items-center gap-2 font-bold text-sm text-stone-900">
                    <Award className="w-4 h-4 text-[#C8A24A]" /> Longest Drive
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    <span>$</span>
                    <input
                      type="number"
                      min="0"
                      value={activeEvent.sideGames?.longDrivePayout ?? 15}
                      onChange={(e) =>
                        updateActiveEventDoc({
                          sideGames: {
                            ...activeEvent.sideGames,
                            longDrivePayout: Math.max(0, Number(e.target.value))
                          }
                        })
                      }
                      className="w-12 px-1 py-0.5 rounded border border-stone-300 bg-white font-bold text-center"
                    />
                  </div>
                </div>
                <div className="p-4 space-y-2.5">
                  {(activeEvent.sideGames?.longDriveHoles || [9, 18]).map((holeNum, idx) => {
                    const entry = activeRound.longDrive?.[holeNum] || { playerId: '', distance: '' };
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 bg-stone-50 p-2 rounded-xl border border-stone-200"
                      >
                        <select
                          value={holeNum}
                          onChange={(e) => {
                            const nextHoles = [...(activeEvent.sideGames?.longDriveHoles || [9, 18])];
                            nextHoles[idx] = Number(e.target.value);
                            updateActiveEventDoc({
                              sideGames: { ...activeEvent.sideGames, longDriveHoles: nextHoles }
                            });
                          }}
                          className="w-20 text-xs font-bold bg-white border border-stone-300 rounded-lg px-1.5 py-1.5"
                        >
                          {(activeCourse.holes || DEFAULT_PAR72_HOLES)
                            .filter((h) => h.par >= 4)
                            .map((h) => (
                              <option key={h.number} value={h.number}>
                                Hole {h.number}
                              </option>
                            ))}
                        </select>
                        <select
                          value={entry.playerId}
                          onChange={(e) =>
                            updateActiveRoundFields(activeRound.id, (r) => ({
                              ...r,
                              longDrive: {
                                ...(r.longDrive || {}),
                                [holeNum]: { ...entry, playerId: e.target.value }
                              }
                            }))
                          }
                          className="flex-1 min-w-0 text-xs bg-white border border-stone-300 rounded-lg px-2 py-1.5 font-medium"
                        >
                          <option value="">Select Winner...</option>
                          {activeEvent.roster.map((p) => (
                            <option key={p.playerId} value={p.playerId}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Yds"
                          value={entry.distance}
                          onChange={(e) =>
                            updateActiveRoundFields(activeRound.id, (r) => ({
                              ...r,
                              longDrive: {
                                ...(r.longDrive || {}),
                                [holeNum]: { ...entry, distance: e.target.value }
                              }
                            }))
                          }
                          className="w-20 text-xs bg-white border border-stone-300 rounded-lg px-2 py-1.5"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Complete Payout Ledger */}
            <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
              <div className={`${theme.headerBg} text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2`}>
                <div>
                  <h3 className="font-bold text-sm">Payout Ledger</h3>
                  <div className="text-[11px] text-white/75">
                    Main Pot: ${payoutLedger.mainPot} (70/30) • Skins: ${payoutLedger.skinsPot}
                  </div>
                </div>
                <button
                  onClick={handleCopyGroupText}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${theme.accentBg} ${theme.accentDarkText}`}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Text Recap
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100 text-stone-600 border-b border-stone-200">
                      <th className="py-2 px-3 text-left">Player</th>
                      <th className="py-2 px-2 text-center">Main Pot</th>
                      <th className="py-2 px-2 text-center">Skins</th>
                      <th className="py-2 px-2 text-center">CTP/LD</th>
                      <th className="py-2 px-3 text-right font-bold text-stone-900">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {payoutLedger.rows.map((r) => (
                      <tr key={r.player.playerId}>
                        <td className="py-2.5 px-3 font-bold text-stone-800">{r.player.name}</td>
                        <td className="py-2.5 px-2 text-center text-stone-600">
                          {r.mainPotAmt > 0 ? `$${r.mainPotAmt.toFixed(0)}` : '–'}
                        </td>
                        <td className="py-2.5 px-2 text-center text-stone-600">
                          {r.skinsCount > 0 ? `$${r.skinsAmt.toFixed(2)} (${r.skinsCount})` : '–'}
                        </td>
                        <td className="py-2.5 px-2 text-center text-stone-600">
                          {r.ctpAmt + r.ldAmt > 0 ? `$${(r.ctpAmt + r.ldAmt).toFixed(0)}` : '–'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-[#0B3D2E]">
                          ${r.total.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 4: EVENTS HUB, HALL OF FAME, CLUB ROSTER & COURSE LIBRARY      */}
        {/* ================================================================== */}
        {activeTab === 'setup' && (
          <div className="space-y-4">
            {/* Commissioner Lock Bar */}
            <div className="bg-white rounded-2xl px-4 py-3 border border-stone-200 shadow-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                {commissionerUnlocked ? (
                  <Unlock className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-600" />
                )}
                <div>
                  <span className="font-bold text-stone-800">
                    Commissioner Mode: {commissionerUnlocked ? 'Unlocked' : 'Locked'}
                  </span>
                  <span className="text-stone-500 ml-1.5 hidden sm:inline">
                    (Protects handicaps, courses &amp; event settings • PIN: {COMMISSIONER_PIN})
                  </span>
                </div>
              </div>
              {commissionerUnlocked ? (
                <button
                  onClick={() => setCommissionerUnlocked(false)}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  Lock Setup
                </button>
              ) : (
                <button
                  onClick={() => setShowPinPrompt(true)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg ${theme.headerBg} text-white`}
                >
                  Unlock (PIN {COMMISSIONER_PIN})
                </button>
              )}
            </div>

            {/* Setup Sub-Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'events', label: 'Events & History', icon: Crown },
                { id: 'eventConfig', label: 'This Event', icon: Settings },
                { id: 'roster', label: 'Club Roster', icon: Users },
                { id: 'courses', label: 'Course Library', icon: BookOpen }
              ].map((st) => {
                const Icon = st.icon;
                const act = setupSubTab === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => setSetupSubTab(st.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      act
                        ? `${theme.headerBg} text-white border-transparent shadow-sm`
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {st.label}
                  </button>
                );
              })}
            </div>

            {/* SUB-TAB A: EVENTS HUB & HALL OF FAME */}
            {setupSubTab === 'events' && (
              <div className="space-y-4">
                {/* Quick Create Templates */}
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-[#C8A24A]" /> Start Next Year&apos;s Event
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      disabled={!commissionerUnlocked}
                      onClick={() => applyQuickTemplate('heater')}
                      className="p-3 rounded-xl border border-amber-300 bg-gradient-to-br from-[#0B3D2E] to-[#14533C] text-white text-left hover:opacity-95 disabled:opacity-50 transition-all"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-sm">
                        <Flame className="w-4 h-4 text-[#C8A24A]" /> New Heater
                      </div>
                      <div className="text-[11px] text-white/75 mt-1">
                        3-Day Summer Trip • Teams &amp; Multi-Round
                      </div>
                    </button>

                    <button
                      disabled={!commissionerUnlocked}
                      onClick={() => applyQuickTemplate('freezer')}
                      className="p-3 rounded-xl border border-sky-300 bg-gradient-to-br from-[#0F2942] to-[#1D4E7A] text-white text-left hover:opacity-95 disabled:opacity-50 transition-all"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-sm">
                        <Snowflake className="w-4 h-4 text-sky-300" /> New Freezer
                      </div>
                      <div className="text-[11px] text-white/75 mt-1">
                        1-Day Winter Outing • Net &amp; Skins
                      </div>
                    </button>

                    <button
                      disabled={!commissionerUnlocked}
                      onClick={() => applyQuickTemplate('custom')}
                      className="p-3 rounded-xl border border-stone-300 bg-stone-50 text-stone-900 text-left hover:bg-stone-100 disabled:opacity-50 transition-all"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-sm">
                        <Layers className="w-4 h-4 text-emerald-700" /> Custom / Clone
                      </div>
                      <div className="text-[11px] text-stone-500 mt-1">
                        1–6 Rounds • Any Format &amp; Courses
                      </div>
                    </button>
                  </div>
                </section>

                {/* All Events List */}
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#C8A24A]" /> Active &amp; Upcoming Events
                  </h2>
                  <div className="space-y-2.5">
                    {events.map((ev) => {
                      const isSelected = ev.id === activeEvent.id;
                      return (
                        <div
                          key={ev.id}
                          onClick={() => handleSelectEvent(ev.id)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-wrap items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-[#0B3D2E] bg-emerald-50/40 ring-1 ring-[#0B3D2E]'
                              : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-stone-900">{ev.name}</span>
                              <EventTypeBadge type={ev.eventType} />
                              {ev.status === 'completed' && (
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">
                                  Completed
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-stone-500 mt-1">
                              {ev.rounds?.length || 1} Round{(ev.rounds?.length || 1) > 1 ? 's' : ''} •{' '}
                              {ev.roster?.length || 0} Golfers • Code:{' '}
                              <strong className="font-mono text-stone-700">{ev.joinCode}</strong>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-bold px-3 py-1.5 rounded-lg ${
                              isSelected ? `${theme.headerBg} text-white` : 'bg-white border border-stone-300 text-stone-700'
                            }`}
                          >
                            {isSelected ? 'Viewing' : 'Open'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Hall of Fame / Past Champions */}
                <section className="bg-white rounded-2xl border border-[#C8A24A]/50 p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-[#C8A24A]" /> Club Hall of Fame
                    </h2>
                    {activeEvent.status !== 'completed' && commissionerUnlocked && (
                      <button
                        onClick={handleCompleteAndCrownChampion}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#C8A24A] text-[#0B3D2E] hover:opacity-90"
                      >
                        Crown {activeEvent.name} Winner
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {events.filter((e) => e.status === 'completed' || e.championSummary).length === 0 ? (
                      <p className="text-xs text-stone-500 py-2">
                        Completed events and their champions will be archived here year over year.
                      </p>
                    ) : (
                      events
                        .filter((e) => e.status === 'completed' || e.championSummary)
                        .map((ev) => (
                          <div
                            key={ev.id}
                            onClick={() => handleSelectEvent(ev.id)}
                            className="p-3.5 rounded-xl bg-gradient-to-r from-[#FBF9F2] to-white border border-[#C8A24A]/40 flex items-center justify-between gap-3 cursor-pointer hover:shadow-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <Trophy className="w-4 h-4 text-[#C8A24A]" />
                                <span className="font-bold text-sm text-stone-900">{ev.name}</span>
                                <EventTypeBadge type={ev.eventType} />
                              </div>
                              <div className="text-xs text-stone-700 mt-1">
                                Champion:{' '}
                                <strong className="text-[#0B3D2E]">
                                  {ev.championSummary?.winnerName || 'TBD'}
                                </strong>{' '}
                                • {ev.championSummary?.winningScoreLabel}
                              </div>
                              {ev.championSummary?.winningTeamName && (
                                <div className="text-[11px] text-stone-500">
                                  {ev.championSummary.winningTeamName}
                                </div>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-stone-400" />
                          </div>
                        ))
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* SUB-TAB B: CURRENT EVENT CONFIGURATION */}
            {setupSubTab === 'eventConfig' && (
              <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
                {/* Event Details */}
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <h2 className="font-bold text-sm text-stone-900">Event Settings</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                        Event Name
                      </label>
                      <input
                        type="text"
                        value={activeEvent.name}
                        onChange={(e) => updateActiveEventDoc({ name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                        Theme / Series
                      </label>
                      <select
                        value={activeEvent.eventType}
                        onChange={(e) => updateActiveEventDoc({ eventType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                      >
                        <option value="heater">The Heater (Summer)</option>
                        <option value="freezer">The Freezer (Winter)</option>
                        <option value="custom">Custom Club Event</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                        Competition Mode
                      </label>
                      <select
                        value={activeEvent.teamMode}
                        onChange={(e) => {
                          const mode = e.target.value;
                          const updates = { teamMode: mode };
                          if (mode === 'teams' && (!activeEvent.teams || activeEvent.teams.length < 2)) {
                            updates.teams = [
                              { id: 't_1', name: 'Team Pine', color: '#0B3D2E' },
                              { id: 't_2', name: 'Team Palms', color: '#991B1B' }
                            ];
                          }
                          updateActiveEventDoc(updates);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                      >
                        <option value="teams">Team Competition</option>
                        <option value="individual">Individual Only</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* Rounds Configuration */}
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm text-stone-900">
                      Rounds ({activeEvent.rounds.length} / 6)
                    </h2>
                    {activeEvent.rounds.length < 6 && (
                      <button
                        onClick={handleAddRoundToEvent}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg ${theme.headerBg} text-white flex items-center gap-1`}
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Round
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {activeEvent.rounds.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-stone-50 border border-stone-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) =>
                            updateActiveRoundFields(r.id, (rd) => ({ ...rd, name: e.target.value }))
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 text-xs font-bold bg-white border border-stone-300 rounded-lg"
                        />
                        <select
                          value={r.courseId}
                          onChange={(e) =>
                            updateActiveRoundFields(r.id, (rd) => ({ ...rd, courseId: e.target.value }))
                          }
                          className="sm:col-span-4 px-2 py-1.5 text-xs bg-white border border-stone-300 rounded-lg"
                        >
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} (Par {c.parTotal})
                            </option>
                          ))}
                        </select>
                        <select
                          value={r.format}
                          onChange={(e) =>
                            updateActiveRoundFields(r.id, (rd) => ({ ...rd, format: e.target.value }))
                          }
                          className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-stone-300 rounded-lg"
                        >
                          {MATCH_FORMATS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.shortLabel}
                            </option>
                          ))}
                        </select>
                        <div className="sm:col-span-2 flex items-center justify-end gap-1">
                          <select
                            value={r.status}
                            onChange={(e) =>
                              updateActiveRoundFields(r.id, (rd) => ({ ...rd, status: e.target.value }))
                            }
                            className="px-1.5 py-1 text-[11px] bg-white border border-stone-300 rounded"
                          >
                            <option value="upcoming">Sched</option>
                            <option value="live">Live</option>
                            <option value="completed">Done</option>
                          </select>
                          {activeEvent.rounds.length > 1 && (
                            <button
                              onClick={() =>
                                updateActiveEventDoc({
                                  rounds: activeEvent.rounds.filter((rd) => rd.id !== r.id)
                                })
                              }
                              className="p-1 text-stone-400 hover:text-red-700"
                              title="Delete Round"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Teams Editor */}
                {activeEvent.teamMode === 'teams' && (
                  <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-sm text-stone-900">
                        Teams ({activeEvent.teams?.length || 0} / 6)
                      </h2>
                      {(activeEvent.teams?.length || 0) < 6 && (
                        <button
                          onClick={handleAddTeamToEvent}
                          className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Team
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(activeEvent.teams || []).map((t) => (
                        <div key={t.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={t.name}
                              onChange={(e) =>
                                updateActiveEventDoc({
                                  teams: activeEvent.teams.map((tm) =>
                                    tm.id === t.id ? { ...tm, name: e.target.value } : tm
                                  )
                                })
                              }
                              className="flex-1 px-2.5 py-1.5 text-sm font-bold bg-white border border-stone-300 rounded-lg"
                            />
                            {activeEvent.teams.length > 2 && (
                              <button
                                onClick={() =>
                                  updateActiveEventDoc({
                                    teams: activeEvent.teams.filter((tm) => tm.id !== t.id)
                                  })
                                }
                                className="p-1.5 text-stone-400 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {TEAM_COLOR_PALETTE.map((c) => (
                              <button
                                key={c.hex}
                                onClick={() =>
                                  updateActiveEventDoc({
                                    teams: activeEvent.teams.map((tm) =>
                                      tm.id === t.id ? { ...tm, color: c.hex } : tm
                                    )
                                  })
                                }
                                className={`w-5 h-5 rounded-full ${
                                  t.color === c.hex ? 'ring-2 ring-offset-1 ring-stone-900 scale-110' : 'opacity-70'
                                }`}
                                style={{ backgroundColor: c.hex }}
                                title={c.name}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Event Attendance & Event-Specific Handicaps/Groups */}
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
                  <div>
                    <h2 className="font-bold text-sm text-stone-900">
                      Attending Golfers ({activeEvent.roster.length})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Check golfers from your Master Club Roster and set their course handicap, team, and foursome for {activeEvent.name}.
                    </p>
                  </div>
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                    {masterPlayers.map((mp) => {
                      const entry = (activeEvent.roster || []).find((r) => r.playerId === mp.id);
                      return (
                        <div
                          key={mp.id}
                          className={`p-3 flex flex-wrap items-center justify-between gap-2 ${
                            entry ? 'bg-white' : 'bg-stone-50/70'
                          }`}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer min-w-[140px]">
                            <input
                              type="checkbox"
                              checked={Boolean(entry)}
                              onChange={() => handleTogglePlayerInEvent(mp)}
                              className="w-4 h-4 accent-[#0B3D2E]"
                            />
                            <div>
                              <div className="font-bold text-sm text-stone-900">{mp.name}</div>
                              <div className="text-[11px] text-stone-400">
                                Default HCP {mp.defaultHandicap}
                              </div>
                            </div>
                          </label>

                          {entry && (
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex items-center gap-1 text-xs">
                                <span className="text-stone-500">HCP:</span>
                                <input
                                  type="number"
                                  value={entry.handicap}
                                  onChange={(e) =>
                                    handleUpdateRosterPlayer(mp.id, { handicap: Number(e.target.value) })
                                  }
                                  className="w-14 px-2 py-1 border border-stone-300 rounded-lg text-center font-bold"
                                />
                              </div>

                              {activeEvent.teamMode === 'teams' && (
                                <select
                                  value={entry.teamId || ''}
                                  onChange={(e) =>
                                    handleUpdateRosterPlayer(mp.id, { teamId: e.target.value })
                                  }
                                  className="px-2 py-1 text-xs border border-stone-300 rounded-lg bg-white"
                                >
                                  {(activeEvent.teams || []).map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.name}
                                    </option>
                                  ))}
                                </select>
                              )}

                              <select
                                value={entry.group || 1}
                                onChange={(e) =>
                                  handleUpdateRosterPlayer(mp.id, { group: Number(e.target.value) })
                                }
                                className="px-2 py-1 text-xs border border-stone-300 rounded-lg bg-white"
                              >
                                {[1, 2, 3, 4, 5, 6].map((g) => (
                                  <option key={g} value={g}>
                                    Grp {g}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* SUB-TAB C: REUSABLE MASTER CLUB ROSTER */}
            {setupSubTab === 'roster' && (
              <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-4">
                  <div>
                    <h2 className="font-bold text-sm text-stone-900">
                      Master Club Directory ({masterPlayers.length} Golfers)
                    </h2>
                    <p className="text-xs text-stone-500">
                      Persistent pool of everyone in your golf group. Add new guests once and reuse them across future Heaters &amp; Freezers.
                    </p>
                  </div>

                  <form
                    onSubmit={handleAddMasterPlayer}
                    className="grid grid-cols-2 sm:grid-cols-12 gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200"
                  >
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={newMasterPlayerName}
                      onChange={(e) => setNewMasterPlayerName(e.target.value)}
                      className="col-span-2 sm:col-span-5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Nickname"
                      value={newMasterPlayerNick}
                      onChange={(e) => setNewMasterPlayerNick(e.target.value)}
                      className="col-span-1 sm:col-span-3 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                    <input
                      type="number"
                      placeholder="HCP"
                      value={newMasterPlayerHcp}
                      onChange={(e) => setNewMasterPlayerHcp(e.target.value)}
                      className="col-span-1 sm:col-span-2 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                    <button
                      type="submit"
                      className={`col-span-2 sm:col-span-2 ${theme.headerBg} text-white font-bold text-xs rounded-lg py-2 px-3 flex items-center justify-center gap-1`}
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </form>

                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                    {masterPlayers.map((mp) => (
                      <div key={mp.id} className="p-3 flex items-center justify-between gap-2 bg-white">
                        <div>
                          <div className="font-bold text-sm text-stone-900">
                            {mp.name}{' '}
                            {mp.nickname && (
                              <span className="text-xs font-normal text-stone-500">
                                &ldquo;{mp.nickname}&rdquo;
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500">Default Index: {mp.defaultHandicap}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={mp.defaultHandicap}
                            onChange={(e) =>
                              handleUpdateMasterPlayer(mp.id, { defaultHandicap: Number(e.target.value) })
                            }
                            className="w-16 px-2 py-1 text-xs font-bold border border-stone-300 rounded-lg text-center"
                            title="Default Handicap Index"
                          />
                          <button
                            onClick={() => handleDeleteMasterPlayer(mp.id)}
                            className="p-1.5 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50"
                            title="Delete Player"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* SUB-TAB D: PERSISTENT COURSE LIBRARY */}
            {setupSubTab === 'courses' && (
              <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
                <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-4">
                  <div>
                    <h2 className="font-bold text-sm text-stone-900">
                      Course Library ({courses.length} Courses)
                    </h2>
                    <p className="text-xs text-stone-500">
                      Save 18-hole pars and stroke indexes once and assign any course to any round.
                    </p>
                  </div>

                  <form
                    onSubmit={handleAddCourse}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200"
                  >
                    <input
                      type="text"
                      placeholder="Course Name (e.g., Tobacco Road)"
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      className="sm:col-span-6 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Tees (e.g., Blue Tees)"
                      value={newCourseTees}
                      onChange={(e) => setNewCourseTees(e.target.value)}
                      className="sm:col-span-4 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                    <button
                      type="submit"
                      className={`sm:col-span-2 ${theme.headerBg} text-white font-bold text-xs rounded-lg py-2 px-3 flex items-center justify-center gap-1`}
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </form>

                  <div className="space-y-3">
                    {courses.map((c) => {
                      const isExpanded = editingCourseId === c.id;
                      return (
                        <div key={c.id} className="border border-stone-200 rounded-xl overflow-hidden">
                          <div className="p-3.5 bg-stone-50 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-stone-900">{c.name}</div>
                              <div className="text-xs text-stone-500">
                                Par {c.parTotal} • {c.tees}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setEditingCourseId(isExpanded ? null : c.id)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-stone-300 text-stone-700 hover:bg-stone-100"
                              >
                                {isExpanded ? 'Close Holes' : 'Edit Holes'}
                              </button>
                              {courses.length > 1 && (
                                <button
                                  onClick={() => handleDeleteCourse(c.id)}
                                  className="p-1.5 text-stone-400 hover:text-red-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="p-3.5 bg-white border-t border-stone-200 grid grid-cols-3 sm:grid-cols-6 gap-2">
                              {c.holes.map((h, idx) => (
                                <div
                                  key={h.number}
                                  className="p-2 rounded-lg bg-stone-50 border border-stone-200 text-xs space-y-1"
                                >
                                  <div className="font-extrabold text-center text-stone-800 border-b border-stone-200 pb-0.5">
                                    H{h.number}
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-stone-500">Par</span>
                                    <select
                                      value={h.par}
                                      onChange={(e) =>
                                        handleUpdateCourseHole(c, idx, 'par', e.target.value)
                                      }
                                      className="bg-white border border-stone-300 rounded px-1 py-0.5 font-bold"
                                    >
                                      <option value={3}>3</option>
                                      <option value={4}>4</option>
                                      <option value={5}>5</option>
                                    </select>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] text-stone-500">SI</span>
                                    <select
                                      value={h.si}
                                      onChange={(e) =>
                                        handleUpdateCourseHole(c, idx, 'si', e.target.value)
                                      }
                                      className="bg-white border border-stone-300 rounded px-1 py-0.5 font-bold"
                                    >
                                      {Array.from({ length: 18 }, (_, i) => i + 1).map((n) => (
                                        <option key={n} value={n}>
                                          {n}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================================================================== */}
      {/* MOBILE BOTTOM NAVIGATION BAR                                         */}
      {/* ==================================================================== */}
      <nav className={`sm:hidden fixed bottom-0 inset-x-0 z-40 ${theme.navBg} text-white border-t-2 ${theme.headerBorder} shadow-2xl`}>
        <div className="grid grid-cols-5 h-16">
          {[
            { id: 'leaderboard', label: 'Board', icon: Trophy },
            { id: 'matches', label: 'Matches', icon: Shield },
            { id: 'scorecard', label: 'Scorecard', icon: ClipboardList },
            { id: 'sidegames', label: 'Skins', icon: Sparkles },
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

      {/* ==================================================================== */}
      {/* MODALS: PLAYING AS, EVENT SWITCHER, SHARE/JOIN, CREATE EVENT, PIN    */}
      {/* ==================================================================== */}

      {/* 1. Playing As Profile Modal */}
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

      {/* 2. Quick Event Switcher Modal */}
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

      {/* 3. Share & Join Event Modal */}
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
                  <Copy className="w-3.5 h-3.5" /> Copy Leaderboard &amp; Join Code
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

      {/* 4. Create New Event Modal */}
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

      {/* 5. Commissioner PIN Unlock Modal */}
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

      {/* 6. Full 18-Hole Player Scorecard Modal */}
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

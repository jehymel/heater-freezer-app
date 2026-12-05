// src/seedData.js
// Constants, event themes, color palettes, default course holes, and initial seed data.

export const COMMISSIONER_PIN = '1976';

export const EVENT_THEMES = {
  heater: {
    id: 'heater',
    label: 'The Heater',
    subtitle: 'Summer Trip',
    headerBg: 'bg-[#8B1E24]',
    headerBgDark: 'bg-[#68141A]',
    headerSubtitleText: 'text-red-200',
    headerChipBg: 'bg-[#8B1E24] text-red-100 border-red-400/40',
    headerBorder: 'border-[#C8A24A]',
    accentText: 'text-[#C8A24A]',
    accentBg: 'bg-[#C8A24A]',
    accentRing: 'ring-[#C8A24A]',
    accentDarkText: 'text-[#5C1116]',
    badgeBg: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    pillActive: 'bg-[#8B1E24] text-[#FBF9F2]',
    surfaceBg: 'bg-[#FBF9F2]',
    secondaryBg: 'bg-[#F3EFE3]',
    navBg: 'bg-[#8B1E24]',
    primaryText: 'text-[#8B1E24]',
    primaryHoverText: 'hover:text-[#68141A]',
    primaryIconText: 'text-[#991B1B]',
    primaryBorder: 'border-[#8B1E24]',
    primaryBorderSubtle: 'border-[#8B1E24]/20',
    primaryFocusRing: 'focus:ring-[#8B1E24]',
    primaryAccent: 'accent-[#8B1E24]',
    softBg: 'bg-red-50',
    softBg50: 'bg-red-50/50',
    softBorder: 'border-red-200',
    softText: 'text-[#8B1E24]',
    selectedCard: 'border-[#8B1E24] bg-red-50/50 ring-1 ring-[#8B1E24]',
    selectedOption: 'border-[#8B1E24] bg-red-50',
    softBtn: 'bg-red-50 text-[#8B1E24] border border-red-200 hover:bg-red-100',
    outlineBtn: 'bg-white border border-[#8B1E24] text-[#8B1E24] hover:bg-red-50',
    solidBtn: 'bg-[#8B1E24] text-white hover:bg-[#68141A]',
    activeDot: 'bg-[#8B1E24]',
    livePill: 'bg-red-100 text-[#8B1E24]',
    liveIcon: 'text-[#991B1B]',
    toggleActive: 'bg-[#C8A24A] text-[#5C1116]',
    toggleInactive: 'text-red-100',
    checkboxText: 'text-[#8B1E24] focus:ring-[#8B1E24]',
    formatOptionActive: 'bg-[#8B1E24] text-white border-[#8B1E24] shadow-sm',
    formatOptionHover: 'hover:border-[#8B1E24]/60',
    formatSubActive: 'text-red-200',
    primaryHex: '#8B1E24',
    accentHex: '#C8A24A'
  },
  freezer: {
    id: 'freezer',
    label: 'The Freezer',
    subtitle: 'Winter Outing',
    headerBg: 'bg-[#0F2942]',
    headerBgDark: 'bg-[#0B1F33]',
    headerSubtitleText: 'text-sky-300',
    headerChipBg: 'bg-[#163A5C] text-sky-100 border-sky-400/40',
    headerBorder: 'border-[#38BDF8]',
    accentText: 'text-[#7DD3FC]',
    accentBg: 'bg-[#38BDF8]',
    accentRing: 'ring-[#38BDF8]',
    accentDarkText: 'text-[#0F2942]',
    badgeBg: 'bg-sky-400/20 text-sky-100 border-sky-300/40',
    pillActive: 'bg-[#0F2942] text-[#F8FAFC]',
    surfaceBg: 'bg-[#F8FAFC]',
    secondaryBg: 'bg-[#EAF2F8]',
    navBg: 'bg-[#0F2942]',
    primaryText: 'text-[#0F2942]',
    primaryHoverText: 'hover:text-[#0B1F33]',
    primaryIconText: 'text-sky-700',
    primaryBorder: 'border-[#0F2942]',
    primaryBorderSubtle: 'border-[#0F2942]/20',
    primaryFocusRing: 'focus:ring-sky-700',
    primaryAccent: 'accent-[#0F2942]',
    softBg: 'bg-sky-50',
    softBg50: 'bg-sky-50/50',
    softBorder: 'border-sky-200',
    softText: 'text-[#0F2942]',
    selectedCard: 'border-[#0F2942] bg-sky-50/50 ring-1 ring-[#0F2942]',
    selectedOption: 'border-[#0F2942] bg-sky-50',
    softBtn: 'bg-sky-50 text-[#0F2942] border border-sky-200 hover:bg-sky-100',
    outlineBtn: 'bg-white border border-[#0F2942] text-[#0F2942] hover:bg-sky-50',
    solidBtn: 'bg-[#0F2942] text-white hover:bg-[#0B1F33]',
    activeDot: 'bg-sky-700',
    livePill: 'bg-sky-100 text-[#0F2942]',
    liveIcon: 'text-sky-600',
    toggleActive: 'bg-[#38BDF8] text-[#0F2942]',
    toggleInactive: 'text-sky-100',
    checkboxText: 'text-[#0F2942] focus:ring-sky-700',
    formatOptionActive: 'bg-[#0F2942] text-white border-[#0F2942] shadow-sm',
    formatOptionHover: 'hover:border-sky-600',
    formatSubActive: 'text-sky-200',
    primaryHex: '#0F2942',
    accentHex: '#38BDF8'
  },
  custom: {
    id: 'custom',
    label: 'Club Event',
    subtitle: 'Custom Outing',
    headerBg: 'bg-[#0B3D2E]',
    headerBgDark: 'bg-[#072B20]',
    headerSubtitleText: 'text-emerald-300',
    headerChipBg: 'bg-emerald-900 text-emerald-100 border-emerald-700/60',
    headerBorder: 'border-[#C8A24A]',
    accentText: 'text-[#C8A24A]',
    accentBg: 'bg-[#C8A24A]',
    accentRing: 'ring-[#C8A24A]',
    accentDarkText: 'text-[#0B3D2E]',
    badgeBg: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40',
    pillActive: 'bg-[#0B3D2E] text-[#FBF9F2]',
    surfaceBg: 'bg-[#FBF9F2]',
    secondaryBg: 'bg-[#F3EFE3]',
    navBg: 'bg-[#0B3D2E]',
    primaryText: 'text-[#0B3D2E]',
    primaryHoverText: 'hover:text-[#072B20]',
    primaryIconText: 'text-emerald-700',
    primaryBorder: 'border-[#0B3D2E]',
    primaryBorderSubtle: 'border-emerald-900/20',
    primaryFocusRing: 'focus:ring-emerald-700',
    primaryAccent: 'accent-[#0B3D2E]',
    softBg: 'bg-emerald-50',
    softBg50: 'bg-emerald-50/50',
    softBorder: 'border-emerald-200',
    softText: 'text-emerald-900',
    selectedCard: 'border-[#0B3D2E] bg-emerald-50/40 ring-1 ring-[#0B3D2E]',
    selectedOption: 'border-[#0B3D2E] bg-emerald-50',
    softBtn: 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100',
    outlineBtn: 'bg-white border border-emerald-700 text-emerald-900 hover:bg-emerald-50',
    solidBtn: 'bg-[#0B3D2E] text-white hover:bg-[#072B20]',
    activeDot: 'bg-emerald-700',
    livePill: 'bg-emerald-100 text-emerald-900',
    liveIcon: 'text-emerald-600',
    toggleActive: 'bg-amber-400 text-emerald-950',
    toggleInactive: 'text-emerald-100',
    checkboxText: 'text-emerald-800 focus:ring-emerald-700',
    formatOptionActive: 'bg-emerald-900 text-white border-emerald-900 shadow-sm',
    formatOptionHover: 'hover:border-emerald-600',
    formatSubActive: 'text-emerald-200',
    primaryHex: '#0B3D2E',
    accentHex: '#C8A24A'
  }
};

export function getEventTheme(eventType) {
  if (!eventType || eventType === 'heater') return EVENT_THEMES.heater;
  if (eventType === 'freezer') return EVENT_THEMES.freezer;
  return EVENT_THEMES.custom;
}

export const ROUND_FORMATS = [
  { id: 'stroke', label: 'Stroke Play (Net/Gross)', short: 'Stroke Play' },
  { id: 'stableford', label: 'Modified Stableford', short: 'Stableford' },
  { id: 'bestball', label: 'Team Best Ball (Net)', short: 'Best Ball' },
  { id: 'scramble', label: 'Team Quota / Aggregate', short: 'Quota / Team' },
  { id: 'ryder', label: 'Ryder Cup Match Play', short: 'Match Play' }
];

export const TEAM_COLOR_PALETTE = [
  { name: 'Augusta Pine', hex: '#0B3D2E' },
  { name: 'Club Crimson', hex: '#991B1B' },
  { name: 'Frost Navy', hex: '#0F2942' },
  { name: 'Burnished Gold', hex: '#B45309' },
  { name: 'Coastal Teal', hex: '#0F766E' },
  { name: 'Royal Indigo', hex: '#3730A3' },
  { name: 'Slate Charcoal', hex: '#334155' },
  { name: 'Emerald', hex: '#047857' }
];

export const DEFAULT_PAR72_HOLES = [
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

export function buildSeedData() {
  const now = Date.now();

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
        ctp: {},
        longDrive: {}
      },
      {
        id: 'r2',
        name: 'Round 2',
        dateLabel: 'Sat • Day 2 (LIVE)',
        courseId: 'crs_oceanlinks',
        format: 'best_ball_stroke',
        status: 'live',
        ctp: {},
        longDrive: {}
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
        ctp: {},
        longDrive: {}
      }
    ],
    championSummary: {
      winnerName: 'Jon Carter',
      winningTeamName: 'Individual Champion',
      winningScoreLabel: '-3 Net (77 Gross)'
    },
    createdAt: now - 86400000 * 150,
    updatedAt: now - 86400000 * 150
  };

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

  const scores = [
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_jon', [4, 5, 3, 5, 4, 3, 5, 4, 4, 4, 5, 2, 5, 4, 5, 3, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_mike', [4, 4, 2, 5, 4, 3, 5, 4, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_dave', [5, 5, 4, 5, 4, 3, 6, 5, 5, 5, 5, 3, 5, 5, 4, 4, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_chris', [4, 5, 3, 5, 5, 4, 5, 4, 4, 5, 5, 4, 5, 4, 4, 3, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_tyler', [5, 6, 4, 5, 5, 3, 5, 5, 5, 4, 6, 4, 6, 5, 5, 3, 6, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_ryan', [5, 5, 3, 5, 4, 4, 5, 4, 5, 4, 5, 3, 4, 5, 4, 3, 6, 4]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_matt', [5, 6, 4, 6, 5, 4, 6, 5, 5, 5, 6, 3, 5, 5, 5, 4, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r1', 'pl_ben', [4, 5, 4, 5, 5, 3, 5, 5, 4, 5, 5, 4, 5, 5, 5, 3, 5, 4]),

    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_jon', [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 5, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_mike', [4, 5, 3, 5, 4, 4, 2, 4, 4, 4, 4, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_dave', [5, 5, 4, 5, 5, 4, 4, 5, 4, 5, 5, 3]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_chris', [4, 4, 2, 5, 5, 5, 3, 4, 5, 4, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_tyler', [5, 5, 4, 6, 5, 5, 3, 5, 4, 5]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_ryan', [4, 5, 3, 5, 4, 4, 3, 4, 5, 4]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_matt', [5, 6, 4, 5, 6, 5, 4, 5, 5, 5]),
    arrToScoreDoc('evt_heater_2026', 'r2', 'pl_ben', [5, 4, 3, 5, 5, 4, 3, 5, 4, 5]),

    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_jon', [4, 5, 3, 5, 5, 3, 4, 5, 4, 5, 5, 3, 5, 4, 4, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_mike', [4, 4, 3, 5, 5, 3, 5, 5, 4, 4, 5, 3, 5, 4, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_dave', [5, 5, 3, 6, 5, 4, 4, 6, 4, 5, 5, 4, 5, 5, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_chris', [4, 5, 4, 5, 5, 3, 5, 5, 4, 5, 5, 3, 5, 4, 5, 4, 5, 4]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_jake', [4, 4, 2, 5, 5, 3, 4, 5, 4, 4, 5, 3, 5, 4, 5, 3, 5, 5]),
    arrToScoreDoc('evt_freezer_2026', 'r1', 'pl_sam', [6, 5, 4, 6, 6, 4, 5, 6, 5, 5, 6, 4, 5, 5, 6, 4, 6, 5])
  ];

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

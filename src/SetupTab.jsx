// src/SetupTab.jsx
// Commissioner lock bar + Events/Hall of Fame (with Add Past Champion form for pre-app history),
// Event Config (USGA Course Handicap toggle, Trip Info/Spectator Banner, per-round Tee selector &
// Set Active round), Master Club Roster (decimal Handicap Index), and Course Library
// (editable Rating & Slope per tee + AI Scanner).

import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Layers,
  Loader2,
  Lock,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Shuffle,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X
} from 'lucide-react';
import { auth } from './firebase';
import { ROUND_FORMATS as MATCH_FORMATS } from './formats';
import { TEAM_COLOR_PALETTE } from './seedData';
import {
  formatHandicapIndex,
  sanitizeGhinNumber,
  summarizeCheckInRoster
} from './handicapCheckInUtils';

function compressImageToBase64(file, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const drawAndResolve = (img, cleanup) => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas not supported.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.width = 0;
        canvas.height = 0;
        cleanup?.();
        resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
      } catch (err) {
        cleanup?.();
        reject(err);
      }
    };

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => drawAndResolve(img, () => URL.revokeObjectURL(objectUrl));
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = () => {
        const fallbackImg = new Image();
        fallbackImg.onerror = () => reject(new Error('Unsupported image format.'));
        fallbackImg.onload = () => drawAndResolve(fallbackImg);
        fallbackImg.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

function formatTeeLabel(tee) {
  if (!tee) return 'Member Tees';
  const extras = [];
  if (tee.yardage) extras.push(tee.yardage);
  if (tee.rating && tee.slope) extras.push(`${tee.rating}/${tee.slope}`);
  return extras.length > 0 ? `${tee.name} (${extras.join(' · ')})` : tee.name;
}

export default function SetupTab({
  theme,
  commissionerUnlocked,
  setCommissionerUnlocked,
  setShowPinPrompt,
  setupSubTab,
  setSetupSubTab,
  events,
  activeEvent,
  courses,
  masterPlayers,
  scoresMap,
  applyQuickTemplate,
  handleSelectEvent,
  handleSetDefaultEvent,
  handleDeleteEvent,
  handleCompleteAndCrownChampion,
  handleAddPastChampion,
  handleDeletePastChampion,
  updateActiveEventDoc,
  updateActiveRoundFields,
  handleSetActiveRound,
  handleCopyEventLink,
  handleCopySpectatorLink,
  handleAddRoundToEvent,
  handleAddTeamToEvent,
  handleApplyTeamPreset,
  handleShuffleTeams,
  handleTogglePlayerInEvent,
  handleUpdateRosterPlayer,
  handleToggleHandicapCheckIn,
  handleSendCommissionerPush,
  eventActivityCount = 0,
  clearingUpdates = false,
  handleClearLiveCourseUpdates,
  handleApproveHandicapCheckIn,
  handleRejectHandicapCheckIn,
  handleApproveAllHandicapCheckIns,
  newMasterPlayerName,
  setNewMasterPlayerName,
  newMasterPlayerNick,
  setNewMasterPlayerNick,
  newMasterPlayerHcp,
  setNewMasterPlayerHcp,
  handleAddMasterPlayer,
  handleUpdateMasterPlayer,
  handleDeleteMasterPlayer,
  newCourseName,
  setNewCourseName,
  newCourseTees,
  setNewCourseTees,
  handleAddCourse,
  handleSaveScannedCourse,
  editingCourseId,
  setEditingCourseId,
  handleUpdateCourseMeta,
  handleUpdateCourseHole,
  handleDeleteCourse,
  EventTypeBadge
}) {
  const fileInputRef = useRef(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scannedDraft, setScannedDraft] = useState(null);
  const [commPushTitle, setCommPushTitle] = useState('');
  const [commPushBody, setCommPushBody] = useState('');
  const [commPushSending, setCommPushSending] = useState(false);
  const [copiedLinkKey, setCopiedLinkKey] = useState(null);
  const copiedLinkTimerRef = useRef(null);

  const [tripInfoDraft, setTripInfoDraft] = useState(() => ({
    location: activeEvent?.location || '',
    datesLabel: activeEvent?.datesLabel || '',
    photoAlbumUrl: activeEvent?.photoAlbumUrl || '',
    tripNotes: activeEvent?.tripNotes || ''
  }));
  const tripInfoTimerRef = useRef(null);

  useEffect(() => {
    setTripInfoDraft({
      location: activeEvent?.location || '',
      datesLabel: activeEvent?.datesLabel || '',
      photoAlbumUrl: activeEvent?.photoAlbumUrl || '',
      tripNotes: activeEvent?.tripNotes || ''
    });
  }, [activeEvent?.id, activeEvent?.location, activeEvent?.datesLabel, activeEvent?.photoAlbumUrl, activeEvent?.tripNotes]);

  useEffect(() => {
    return () => {
      if (tripInfoTimerRef.current) clearTimeout(tripInfoTimerRef.current);
      if (copiedLinkTimerRef.current) clearTimeout(copiedLinkTimerRef.current);
    };
  }, []);

  const triggerSetupCopy = async (key, fn) => {
    if (typeof fn !== 'function') return;
    await fn();
    setCopiedLinkKey(key);
    if (copiedLinkTimerRef.current) clearTimeout(copiedLinkTimerRef.current);
    copiedLinkTimerRef.current = setTimeout(() => setCopiedLinkKey(null), 2200);
  };

  const handleTripInfoChange = (field, value) => {
    setTripInfoDraft((prev) => ({ ...prev, [field]: value }));
    if (tripInfoTimerRef.current) clearTimeout(tripInfoTimerRef.current);
    tripInfoTimerRef.current = setTimeout(() => {
      updateActiveEventDoc({ [field]: value });
    }, 500);
  };

  const handleTripInfoBlur = (field) => {
    if (tripInfoTimerRef.current) {
      clearTimeout(tripInfoTimerRef.current);
      tripInfoTimerRef.current = null;
    }
    const val = tripInfoDraft[field] || '';
    if ((activeEvent?.[field] || '') !== val) {
      updateActiveEventDoc({ [field]: val });
    }
  };
  const [showYardagesByCourseId, setShowYardagesByCourseId] = useState({});
  const [selectedTeeByCourseId, setSelectedTeeByCourseId] = useState({});
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState(null);
  const [confirmClearUpdates, setConfirmClearUpdates] = useState(false);

  useEffect(() => {
    setConfirmClearUpdates(false);
  }, [activeEvent?.id, commissionerUnlocked]);

  const playableEvents = (events || []).filter((ev) => !ev.isHistorical);

  const handleScorecardFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanError('');
    setIsScanning(true);
    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      const getToken = async (force = false) =>
        auth.currentUser ? await auth.currentUser.getIdToken(force) : '';
      let idToken = await getToken(false);
      let res = await fetch('/api/parse-scorecard', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'X-Firebase-Auth': idToken } : {}),
        },
        body: JSON.stringify({ imageBase64: base64, mimeType })
      });
      if (res.status === 401 && auth.currentUser) {
        idToken = await getToken(true);
        res = await fetch('/api/parse-scorecard', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { 'X-Firebase-Auth': idToken } : {}),
          },
          body: JSON.stringify({ imageBase64: base64, mimeType })
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not scan scorecard.');
      }

      const rawTees =
        Array.isArray(data.tees) && data.tees.length > 0
          ? data.tees
          : [
              {
                name: 'Standard Tees',
                yardage: '',
                rating: '',
                slope: '',
                usesWomensCard: false,
                holeYardages: Array(18).fill(null)
              }
            ];

      const teesWithIds = rawTees.map((t, idx) => ({
        ...t,
        id: `tee_${Date.now()}_${idx + 1}`,
        holeYardages: Array.from({ length: 18 }, (_, i) =>
          Number(t.holeYardages?.[i]) > 0 ? Number(t.holeYardages[i]) : null
        )
      }));

      setScannedDraft({
        courseName: data.courseName || '',
        tees: teesWithIds,
        selectedTeeIdx: 0,
        mensHoles: (data.mensHoles || []).map((h) => ({ ...h })),
        womensHoles: (data.womensHoles || []).map((h) => ({ ...h }))
      });
    } catch (err) {
      setScanError(err.message || 'Failed to read scorecard photo.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpdateDraftTeeField = (field, val) => {
    setScannedDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tees: prev.tees.map((t, idx) =>
          idx === prev.selectedTeeIdx ? { ...t, [field]: val } : t
        )
      };
    });
  };

  const handleUpdateDraftHole = (holeIdx, field, val) => {
    setScannedDraft((prev) => {
      if (!prev) return prev;
      const activeTee = prev.tees[prev.selectedTeeIdx];
      if (field === 'yardage') {
        const parsedYds = val === '' ? null : Math.max(0, Math.round(Number(val) || 0));
        const nextTees = prev.tees.map((t, idx) => {
          if (idx !== prev.selectedTeeIdx) return t;
          const nextYds = Array.from({ length: 18 }, (_, i) =>
            i === holeIdx ? parsedYds : t.holeYardages?.[i] ?? null
          );
          const sum = nextYds.reduce((s, y) => s + (Number(y) || 0), 0);
          return {
            ...t,
            holeYardages: nextYds,
            yardage: sum > 0 ? `${sum.toLocaleString()} yds` : t.yardage
          };
        });
        return { ...prev, tees: nextTees };
      }

      const useWomens = activeTee?.usesWomensCard && prev.womensHoles.length === 18;
      const key = useWomens ? 'womensHoles' : 'mensHoles';
      return {
        ...prev,
        [key]: prev[key].map((h, i) => (i === holeIdx ? { ...h, [field]: Number(val) } : h))
      };
    });
  };

  const handleConfirmScannedCourse = async () => {
    if (!scannedDraft || !scannedDraft.courseName.trim()) {
      setScanError('Please enter a course name before saving.');
      return;
    }
    if (typeof handleSaveScannedCourse === 'function') {
      const teeBoxes = scannedDraft.tees.map((t) => ({
        ...t,
        label: formatTeeLabel(t)
      }));
      const firstTeeYds = teeBoxes[0]?.holeYardages || [];
      const defaultHoles = scannedDraft.mensHoles.map((h, idx) => ({
        ...h,
        yardage: firstTeeYds[idx] ?? null
      }));

      await handleSaveScannedCourse({
        name: scannedDraft.courseName,
        tees: teeBoxes[0]?.label || 'Member Tees',
        teeBoxes,
        holes: defaultHoles,
        womensHoles: scannedDraft.womensHoles
      });
      setScannedDraft(null);
      setScanError('');
    }
  };

  const handleAddTeeBoxToCourse = (course) => {
    if (!handleUpdateCourseMeta) return;
    const existing = Array.isArray(course.teeBoxes) ? course.teeBoxes : [];
    const newTee = {
      id: `tee_${Date.now()}`,
      name: `Tee ${existing.length + 1}`,
      yardage: '',
      rating: '',
      slope: '',
      usesWomensCard: false,
      holeYardages: Array(18).fill(null)
    };
    const nextTeeBoxes =
      existing.length > 0
        ? [...existing, newTee]
        : [
            {
              id: `tee_${Date.now()}_0`,
              name: course.tees || 'Default Tees',
              yardage: '',
              rating: course.rating || '',
              slope: course.slope || '',
              usesWomensCard: false,
              holeYardages: (course.holes || []).map((h) => h.yardage ?? null)
            },
            newTee
          ];
    handleUpdateCourseMeta(course.id, { teeBoxes: nextTeeBoxes });
    setSelectedTeeByCourseId((prev) => ({ ...prev, [course.id]: newTee.id }));
    setShowYardagesByCourseId((prev) => ({ ...prev, [course.id]: true }));
  };

  const handleUpdateTeeBoxField = (course, teeId, field, nextVal) => {
    if (!handleUpdateCourseMeta) return;
    const nextTeeBoxes = (course.teeBoxes || []).map((tb) => {
      if (tb.id !== teeId) return tb;
      const updated = { ...tb, [field]: nextVal };
      return { ...updated, label: formatTeeLabel(updated) };
    });
    const updates = { teeBoxes: nextTeeBoxes };
    if (nextTeeBoxes[0]?.id === teeId) {
      updates.tees = nextTeeBoxes[0].label || nextTeeBoxes[0].name;
    }
    handleUpdateCourseMeta(course.id, updates);
  };

  const handleDeleteTeeBox = (course, teeId) => {
    if (!handleUpdateCourseMeta) return;
    const nextTeeBoxes = (course.teeBoxes || []).filter((tb) => tb.id !== teeId);
    handleUpdateCourseMeta(course.id, {
      teeBoxes: nextTeeBoxes,
      tees: nextTeeBoxes[0]?.label || nextTeeBoxes[0]?.name || course.tees
    });
    if (selectedTeeByCourseId[course.id] === teeId) {
      setSelectedTeeByCourseId((prev) => ({ ...prev, [course.id]: nextTeeBoxes[0]?.id || null }));
    }
  };

  return (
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
              (Protects handicaps, courses &amp; event settings)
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
            Unlock
          </button>
        )}
      </div>

      {/* Setup Sub-Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'events', label: 'Events', icon: Calendar },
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
                className="p-3 rounded-xl border border-amber-300 bg-gradient-to-br from-[#8B1E24] to-[#B42830] text-white text-left hover:opacity-95 disabled:opacity-50 transition-all"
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
                  36-Hole Winter Outing • Best Ball + Alt Shot
                </div>
              </button>

              <button
                disabled={!commissionerUnlocked}
                onClick={() => applyQuickTemplate('custom')}
                className="p-3 rounded-xl border border-amber-300/70 bg-gradient-to-br from-[#0B3D2E] to-[#14533C] text-white text-left hover:opacity-95 disabled:opacity-50 transition-all"
              >
                <div className="flex items-center gap-1.5 font-bold text-sm">
                  <Layers className="w-4 h-4 text-[#C8A24A]" /> Custom / Clone
                </div>
                <div className="text-[11px] text-white/75 mt-1">
                  1–6 Rounds • Any Format &amp; Courses
                </div>
              </button>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <div>
              <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#C8A24A]" /> Active &amp; Upcoming Events
              </h2>
              <p className="text-[11px] text-stone-500 mt-0.5">
                The <strong className="text-stone-700">Default</strong> event is where golfers land automatically when opening the Home Screen app.
              </p>
            </div>
            <div className="space-y-2.5">
              {playableEvents.map((ev) => {
                const isSelected = ev.id === activeEvent.id;
                return (
                  <div
                    key={ev.id}
                    onClick={() => handleSelectEvent(ev.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-wrap items-center justify-between gap-2 ${
                      isSelected
                        ? theme.selectedCard
                        : 'border-stone-200 bg-stone-50/50 hover:bg-stone-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-stone-900">{ev.name}</span>
                        <EventTypeBadge type={ev.eventType} />
                        {ev.isDefault && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" /> Default
                          </span>
                        )}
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
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {commissionerUnlocked && handleSetDefaultEvent && !ev.isDefault && ev.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultEvent(ev.id)}
                          className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1 transition-colors"
                          title={`Make ${ev.name} the default Home Screen event`}
                        >
                          <Star className="w-3.5 h-3.5 text-amber-600" /> Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectEvent(ev.id)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg ${
                          isSelected
                            ? `${theme.headerBg} text-white`
                            : 'bg-white border border-stone-300 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {isSelected ? 'Viewing' : 'Open'}
                      </button>
                      {commissionerUnlocked && handleDeleteEvent && playableEvents.length > 1 && (
                        confirmDeleteEventId === ev.id ? (
                          <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                            <span className="text-[11px] font-bold text-red-800">Delete?</span>
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteEvent(ev.id);
                                setConfirmDeleteEventId(null);
                              }}
                              className="px-2 py-0.5 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(null)}
                              className="px-2 py-0.5 rounded bg-white border border-stone-300 text-stone-700 text-[11px] font-bold"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEventId(ev.id)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                            title={`Delete ${ev.name}`}
                            aria-label={`Delete ${ev.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

        </div>
      )}

      {/* SUB-TAB B: CURRENT EVENT CONFIGURATION */}
      {setupSubTab === 'eventConfig' && (
        <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <BellRing className={`w-4 h-4 ${theme.primaryIconText}`} />
                  <span>Send Lock-Screen Group Alert</span>
                </h2>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Buzz every golfer who enabled Lock-Screen Alerts for {activeEvent.name} (tee time shifts, weather delays, dinner calls).
                </p>
              </div>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!commPushBody.trim() || commPushSending) return;
                setCommPushSending(true);
                try {
                  const res = await handleSendCommissionerPush?.({
                    title: commPushTitle.trim() || `${activeEvent.name} Alert`,
                    body: commPushBody.trim(),
                  });
                  if (res?.ok) {
                    setCommPushBody('');
                  }
                } finally {
                  setCommPushSending(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Alert Title
                </label>
                <input
                  type="text"
                  maxLength={80}
                  placeholder={`${activeEvent.name} Alert`}
                  value={commPushTitle}
                  onChange={(e) => setCommPushTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Message
                </label>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="e.g. Tee times pushed 15 min — meet at range by 8:15 AM"
                  value={commPushBody}
                  onChange={(e) => setCommPushBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={!commPushBody.trim() || commPushSending}
                  className={`w-full py-2.5 px-3 rounded-xl ${theme.headerBg} text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50`}
                >
                  <Send className="w-3.5 h-3.5" />
                  {commPushSending ? 'Sending…' : 'Send Alert'}
                </button>
              </div>
            </form>

            {handleClearLiveCourseUpdates && (
              <div className="pt-3 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-stone-800">
                    Live Course Updates Feed
                  </div>
                  <p className="text-[11px] text-stone-500">
                    {eventActivityCount > 0
                      ? `${eventActivityCount} update${eventActivityCount === 1 ? '' : 's'} currently shown on the Board for ${activeEvent.name}.`
                      : 'No live course updates in the feed right now.'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {confirmClearUpdates ? (
                    <>
                      <button
                        type="button"
                        disabled={clearingUpdates}
                        onClick={async () => {
                          await handleClearLiveCourseUpdates();
                          setConfirmClearUpdates(false);
                        }}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 transition-colors"
                      >
                        {clearingUpdates ? 'Clearing...' : 'Confirm Clear'}
                      </button>
                      <button
                        type="button"
                        disabled={clearingUpdates}
                        onClick={() => setConfirmClearUpdates(false)}
                        className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={eventActivityCount === 0 || clearingUpdates}
                      onClick={() => setConfirmClearUpdates(true)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-700 hover:text-red-700 border border-stone-200 flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear Live Course Updates
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <h2 className="font-bold text-sm text-stone-900">Event Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                  Handicap Basis
                </label>
                <select
                  value={activeEvent.useCourseHandicap === false ? 'flat' : 'usga'}
                  onChange={(e) =>
                    updateActiveEventDoc({ useCourseHandicap: e.target.value === 'usga' })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                >
                  <option value="usga">USGA Course HCP (Rating &amp; Slope)</option>
                  <option value="flat">Flat Handicap (No Slope Adj.)</option>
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
              {activeEvent.teamMode === 'teams' && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                      Team Cup Scoring
                    </label>
                    <select
                      value={activeEvent.teamScoringMode || 'match_points'}
                      onChange={(e) => updateActiveEventDoc({ teamScoringMode: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                    >
                      <option value="match_points">Match Points (Head-to-Head)</option>
                      <option value="field_net">Field Low Net (Stroke)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                      Championship Awards
                    </label>
                    <select
                      value={activeEvent.teamOnlyChampion ? 'team_only' : 'both'}
                      onChange={(e) =>
                        updateActiveEventDoc({ teamOnlyChampion: e.target.value === 'team_only' })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold bg-white"
                    >
                      <option value="both">Team + Individual Champion</option>
                      <option value="team_only">Team Champion Only (No Individual)</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-stone-900">
                  Trip Info &amp; Family Spectator Banner (Optional)
                </h2>
                <p className="text-[11px] text-stone-500">
                  Displayed at the top of the Board and Family Spectator page. Leave blank to hide.
                </p>
              </div>
              {(handleCopyEventLink || handleCopySpectatorLink) && (
                <div className="flex flex-wrap items-center gap-2">
                  {handleCopyEventLink && (
                    <button
                      type="button"
                      onClick={() => triggerSetupCopy('event', handleCopyEventLink)}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg transition-all active:scale-[0.98] ${
                        copiedLinkKey === 'event'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-900 text-white hover:bg-stone-800'
                      }`}
                    >
                      {copiedLinkKey === 'event' ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied!
                        </>
                      ) : (
                        'Copy Event Link'
                      )}
                    </button>
                  )}
                  {handleCopySpectatorLink && (
                    <button
                      type="button"
                      onClick={() => triggerSetupCopy('family', handleCopySpectatorLink)}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg transition-all active:scale-[0.98] ${
                        copiedLinkKey === 'family' ? 'bg-emerald-600 text-white' : theme.softBtn
                      }`}
                    >
                      {copiedLinkKey === 'family' ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied!
                        </>
                      ) : (
                        'Copy Family Link'
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Trip Location
                </label>
                <input
                  type="text"
                  placeholder="e.g., Pinehurst, NC"
                  value={tripInfoDraft.location}
                  onChange={(e) => handleTripInfoChange('location', e.target.value)}
                  onBlur={() => handleTripInfoBlur('location')}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Trip Dates
                </label>
                <input
                  type="text"
                  placeholder="e.g., May 14–17, 2026"
                  value={tripInfoDraft.datesLabel}
                  onChange={(e) => handleTripInfoChange('datesLabel', e.target.value)}
                  onBlur={() => handleTripInfoBlur('datesLabel')}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Shared Photo Album Link (iCloud / Google Photos)
                </label>
                <input
                  type="url"
                  placeholder="https://photos.app.goo.gl/..."
                  value={tripInfoDraft.photoAlbumUrl}
                  onChange={(e) => handleTripInfoChange('photoAlbumUrl', e.target.value)}
                  onBlur={() => handleTripInfoBlur('photoAlbumUrl')}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  Welcome / Schedule Note for Families
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., Tee times start at 8:00 AM daily. Follow along live!"
                  value={tripInfoDraft.tripNotes}
                  onChange={(e) => handleTripInfoChange('tripNotes', e.target.value)}
                  onBlur={() => handleTripInfoBlur('tripNotes')}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>
          </section>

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
              {activeEvent.rounds.map((r) => {
                const roundCourse = courses.find((c) => c.id === r.courseId) || courses[0];
                const courseTees = Array.isArray(roundCourse?.teeBoxes) ? roundCourse.teeBoxes : [];
                return (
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
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs font-bold bg-white border border-stone-300 rounded-lg"
                    />
                    <select
                      value={r.courseId}
                      onChange={(e) => {
                        const nextCourse = courses.find((c) => c.id === e.target.value);
                        const defaultTeeId = nextCourse?.teeBoxes?.[0]?.id || '';
                        updateActiveRoundFields(r.id, (rd) => ({
                          ...rd,
                          courseId: e.target.value,
                          teeId: defaultTeeId
                        }));
                      }}
                      className="sm:col-span-3 px-2 py-1.5 text-xs bg-white border border-stone-300 rounded-lg"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (Par {c.parTotal})
                        </option>
                      ))}
                    </select>
                    <select
                      value={r.teeId || courseTees[0]?.id || ''}
                      onChange={(e) =>
                        updateActiveRoundFields(r.id, (rd) => ({ ...rd, teeId: e.target.value }))
                      }
                      disabled={courseTees.length === 0}
                      title="Select Tees for this round"
                      className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-stone-300 rounded-lg disabled:opacity-60"
                    >
                      {courseTees.length > 0 ? (
                        courseTees.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {tb.name}
                            {tb.rating && tb.slope
                              ? ` (${tb.rating}/${tb.slope})`
                              : tb.yardage
                              ? ` (${tb.yardage})`
                              : ''}
                          </option>
                        ))
                      ) : (
                        <option value="">{roundCourse?.tees || 'Default Tees'}</option>
                      )}
                    </select>
                    <div className="sm:col-span-2 flex items-center gap-1">
                      <select
                        value={r.format}
                        onChange={(e) =>
                          updateActiveRoundFields(r.id, (rd) => ({ ...rd, format: e.target.value }))
                        }
                        className="w-full min-w-0 px-2 py-1.5 text-xs bg-white border border-stone-300 rounded-lg"
                      >
                        {MATCH_FORMATS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.shortLabel}
                          </option>
                        ))}
                      </select>
                      {r.format === 'group_scramble' && (
                        <select
                          value={[2, 3, 4].includes(Number(r.scrambleGroupSize)) ? Number(r.scrambleGroupSize) : 4}
                          onChange={(e) =>
                            updateActiveRoundFields(r.id, (rd) => ({
                              ...rd,
                              scrambleGroupSize: Number(e.target.value)
                            }))
                          }
                          title="Golfers per scramble group"
                          className="shrink-0 px-1.5 py-1.5 text-xs bg-white border border-stone-300 rounded-lg font-semibold"
                        >
                          <option value={2}>2-Man</option>
                          <option value={3}>3-Man</option>
                          <option value={4}>4-Man</option>
                        </select>
                      )}
                    </div>
                    <div className="sm:col-span-3 flex items-center justify-end gap-1">
                      {r.status === 'live' ? (
                        <span className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded ${theme.livePill} border ${theme.softBorder}`}>
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetActiveRound && handleSetActiveRound(r.id)}
                          className={`px-2 py-1 text-[10px] font-bold rounded ${theme.outlineBtn} whitespace-nowrap`}
                          title="Make this the active round for live player scoring"
                        >
                          Set Active
                        </button>
                      )}
                      <select
                        value={r.status}
                        onChange={(e) =>
                          updateActiveRoundFields(r.id, (rd) => ({ ...rd, status: e.target.value }))
                        }
                        className="px-1 py-1 text-[11px] bg-white border border-stone-300 rounded"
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
                );
              })}
            </div>
          </section>

          {activeEvent.teamMode === 'teams' && (
            <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm text-stone-900">
                    Teams ({activeEvent.teams?.length || 0} / 12)
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Supports up to 12 teams (24 golfers). Use a quick preset or shuffle attending golfers randomly.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShuffleTeams}
                    disabled={(activeEvent.teams?.length || 0) < 2 || (activeEvent.roster?.length || 0) < 2}
                    title={
                      (activeEvent.teams?.length || 0) < 2
                        ? 'Add at least 2 teams to shuffle'
                        : (activeEvent.roster?.length || 0) < 2
                        ? 'Add at least 2 attending golfers to shuffle'
                        : 'Randomly split attending golfers evenly across teams'
                    }
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${theme.softBtn}`}
                  >
                    <Shuffle className="w-3.5 h-3.5" /> Shuffle Teams
                  </button>
                  {(activeEvent.teams?.length || 0) < 12 && (
                    <button
                      type="button"
                      onClick={handleAddTeamToEvent}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Team
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleApplyTeamPreset('two_big')}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg ${theme.softBtn}`}
                >
                  2 Big Teams (Ryder Cup)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyTeamPreset('teams_of_4')}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 text-stone-800 border border-stone-200 hover:bg-stone-200"
                >
                  Teams of 4
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyTeamPreset('teams_of_2')}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100"
                >
                  Teams of 2
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(activeEvent.teams || []).map((t) => {
                  const members = (activeEvent.roster || []).filter((rp) => rp.teamId === t.id);
                  const avgHcp =
                    members.length > 0
                      ? (
                          members.reduce((sum, rp) => sum + (Number(rp.handicap) || 0), 0) /
                          members.length
                        ).toFixed(1)
                      : null;

                  return (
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
                            type="button"
                            onClick={() => {
                              const nextTeams = activeEvent.teams.filter((tm) => tm.id !== t.id);
                              const fallbackTeamId = nextTeams[0]?.id || '';
                              const nextRoster = (activeEvent.roster || []).map((rp) =>
                                rp.teamId === t.id ? { ...rp, teamId: fallbackTeamId } : rp
                              );
                              updateActiveEventDoc({
                                teams: nextTeams,
                                roster: nextRoster
                              });
                            }}
                            className="p-1.5 text-stone-400 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {TEAM_COLOR_PALETTE.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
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
                        <span className="text-[11px] font-semibold text-stone-500">
                          {members.length} {members.length === 1 ? 'golfer' : 'golfers'}
                          {avgHcp !== null ? ` · Avg ${avgHcp}` : ''}
                        </span>
                      </div>
                      {members.length > 0 && (
                        <div className="text-[11px] text-stone-600 leading-snug pt-1 border-t border-stone-200/70">
                          {members.map((m) => m.name).join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-stone-900">
                  Attending Golfers ({activeEvent.roster.length})
                </h2>
                <p className="text-xs text-stone-500">
                  Enter each golfer&apos;s Handicap Index (decimals supported, e.g., 12.4). Course Handicaps adjust automatically per round using each tee box&apos;s Rating &amp; Slope.
                </p>
              </div>
            </div>

            {/* Pre-Trip GHIN Check-In Control & Approval Summary */}
            {(() => {
              const summary = summarizeCheckInRoster(activeEvent.roster || []);
              const isOpen = Boolean(activeEvent.handicapCheckInOpen);
              return (
                <div
                  className={`rounded-xl border p-3 space-y-2.5 ${
                    isOpen
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-stone-50 border-stone-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                        <ShieldCheck
                          className={`w-4 h-4 shrink-0 ${
                            isOpen ? 'text-emerald-700' : 'text-stone-500'
                          }`}
                        />
                        <span>Pre-Trip GHIN Handicap Check-In</span>
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5">
                        {isOpen
                          ? 'Open — players can confirm their Index or submit an update from Choose Profile.'
                          : 'Locked — open check-in before Round 1 so players can verify their GHIN Index.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleHandicapCheckIn?.(!isOpen)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                        isOpen
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-stone-900 text-white hover:bg-stone-800'
                      }`}
                    >
                      {isOpen ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Check-In Open (Tap to Lock)
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Open Check-In
                        </>
                      )}
                    </button>
                  </div>

                  {(isOpen || summary.verifiedCount > 0 || summary.pendingCount > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/80 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                          <CheckCircle2 className="w-3 h-3" /> {summary.verifiedCount} Verified
                        </span>
                        {summary.pendingCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                            <Clock className="w-3 h-3" /> {summary.pendingCount} Pending Approval
                          </span>
                        )}
                        <span className="text-stone-500">
                          {summary.unverifiedCount} Waiting
                        </span>
                      </div>

                      {summary.pendingCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleApproveAllHandicapCheckIns?.()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-900 text-white font-bold hover:bg-amber-950 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve All ({summary.pendingCount})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {masterPlayers.map((mp) => {
                const entry = (activeEvent.roster || []).find((r) => r.playerId === mp.id);
                const isPending =
                  entry?.checkInStatus === 'pending' && entry?.pendingHandicap != null;
                const isVerified = entry?.checkInStatus === 'verified';
                const displayGhin = entry?.ghinNumber || mp.ghinNumber || '';
                return (
                  <div
                    key={mp.id}
                    className={`p-3 space-y-2 ${
                      isPending
                        ? 'bg-amber-50/50'
                        : entry
                        ? 'bg-white'
                        : 'bg-stone-50/70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={Boolean(entry)}
                          onChange={() => handleTogglePlayerInEvent(mp)}
                          className={`w-4 h-4 shrink-0 ${theme.primaryAccent}`}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-stone-900">{mp.name}</span>
                            {entry && isVerified && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                              </span>
                            )}
                            {entry && isPending && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-bold">
                                <Clock className="w-2.5 h-2.5" /> Pending
                              </span>
                            )}
                            {entry &&
                              !isVerified &&
                              !isPending &&
                              activeEvent.handicapCheckInOpen && (
                                <span className="text-[10px] font-semibold text-stone-400">
                                  Not checked in
                                </span>
                              )}
                          </div>
                          <div className="text-[11px] text-stone-400 truncate">
                            Default Index {mp.defaultHandicap}
                            {displayGhin ? ` · GHIN #${displayGhin}` : ''}
                          </div>
                        </div>
                      </label>

                      {entry && (
                        <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                          <div className="flex items-center gap-1.5 text-xs shrink-0">
                            <span className="text-stone-500">Index:</span>
                            <input
                              type="number"
                              step="0.1"
                              value={entry.handicap}
                              onChange={(e) =>
                                handleUpdateRosterPlayer(mp.id, { handicap: Number(e.target.value) })
                              }
                              className="w-16 px-2 py-1 border border-stone-300 rounded-lg text-center font-bold bg-white tabular-nums"
                            />
                          </div>

                          {activeEvent.teamMode === 'teams' && (
                            <select
                              value={entry.teamId || ''}
                              onChange={(e) =>
                                handleUpdateRosterPlayer(mp.id, { teamId: e.target.value })
                              }
                              className="flex-1 sm:flex-none min-w-0 px-2 py-1 text-xs border border-stone-300 rounded-lg bg-white"
                            >
                              {(activeEvent.teams || []).map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>

                    {entry && isPending && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pl-6 pt-1.5 border-t border-amber-200/70 text-xs">
                        <div className="text-amber-950">
                          Requested Index:{' '}
                          <span className="font-extrabold">
                            {formatHandicapIndex(entry.handicap)} →{' '}
                            {formatHandicapIndex(entry.pendingHandicap)}
                          </span>
                          {entry.pendingGhinNumber && (
                            <span className="text-stone-600">
                              {' '}
                              · GHIN #{entry.pendingGhinNumber}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleApproveHandicapCheckIn?.(mp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800"
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectHandicapCheckIn?.(mp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-stone-700 text-[11px] font-bold hover:bg-stone-100"
                          >
                            <X className="w-3 h-3" /> Decline
                          </button>
                        </div>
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
                Persistent pool of everyone in your golf group. Enter each golfer&apos;s Handicap Index (decimals supported) to reuse across future Heaters &amp; Freezers.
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
                step="0.1"
                placeholder="Index"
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
                <div
                  key={mp.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-white"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-stone-900 truncate">
                      {mp.name}{' '}
                      {mp.nickname && (
                        <span className="text-xs font-normal text-stone-500">
                          &ldquo;{mp.nickname}&rdquo;
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-500 truncate">
                      Default Index: {mp.defaultHandicap}
                      {mp.ghinNumber ? ` · GHIN #${mp.ghinNumber}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <div className="flex-1 sm:flex-none sm:w-32 flex items-center rounded-lg border border-stone-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-stone-300">
                      <span className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-stone-400 bg-stone-50 border-r border-stone-200 shrink-0">
                        GHIN
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={16}
                        placeholder="Optional"
                        defaultValue={mp.ghinNumber || ''}
                        key={`ghin_${mp.id}_${mp.ghinNumber || ''}`}
                        onBlur={(e) => {
                          const clean = sanitizeGhinNumber(e.target.value);
                          if (clean !== (mp.ghinNumber || '')) {
                            handleUpdateMasterPlayer(mp.id, { ghinNumber: clean });
                          }
                        }}
                        className="w-full min-w-0 px-2 py-1.5 text-xs font-semibold text-stone-900 text-center focus:outline-none placeholder:text-stone-400 tabular-nums"
                        title="Optional GHIN Number"
                      />
                    </div>
                    <div className="w-24 sm:w-24 shrink-0 flex items-center rounded-lg border border-stone-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-stone-300">
                      <span className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-stone-400 bg-stone-50 border-r border-stone-200 shrink-0">
                        Idx
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        value={mp.defaultHandicap}
                        onChange={(e) =>
                          handleUpdateMasterPlayer(mp.id, { defaultHandicap: Number(e.target.value) })
                        }
                        className="w-full min-w-0 px-1.5 py-1.5 text-xs font-bold text-stone-900 text-center focus:outline-none tabular-nums"
                        title="Default Handicap Index"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMasterPlayer(mp.id)}
                      className="p-1.5 text-stone-400 hover:text-red-700 rounded-lg hover:bg-red-50 shrink-0"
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

      {/* SUB-TAB D: PERSISTENT COURSE LIBRARY + AI SCORECARD SCANNER */}
      {setupSubTab === 'courses' && (
        <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
          {/* AI Scorecard Scanner Card */}
          <section className={`bg-white rounded-2xl border ${theme.primaryBorderSubtle} p-4 shadow-xs space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C8A24A]" /> Scan Scorecard Photo
                </h2>
                <p className="text-xs text-stone-500">
                  Imports all tee boxes, Course Ratings, Slopes, 18-hole yardages, pars, and handicaps at once.
                </p>
              </div>
              <label
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white hover:opacity-95 cursor-pointer select-none ${
                  isScanning ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={isScanning}
                  onChange={handleScorecardFile}
                  className="sr-only"
                />
                {isScanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Reading Scorecard...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" /> Upload Scorecard
                  </>
                )}
              </label>
            </div>

            {scanError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800 font-medium">
                {scanError}
              </div>
            )}

            {/* Scanned Scorecard Review (All Tees Imported) */}
            {scannedDraft && (() => {
              const activeTee = scannedDraft.tees[scannedDraft.selectedTeeIdx] || scannedDraft.tees[0];
              const activeHoles =
                activeTee?.usesWomensCard && scannedDraft.womensHoles.length === 18
                  ? scannedDraft.womensHoles
                  : scannedDraft.mensHoles;
              const activeYardages = activeTee?.holeYardages || [];
              const totalYds = activeYardages.reduce((s, y) => s + (Number(y) || 0), 0);

              return (
                <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                      Review Scanned Scorecard (All {scannedDraft.tees.length} Tees Will Be Saved)
                    </span>
                    <button
                      type="button"
                      onClick={() => setScannedDraft(null)}
                      className="p-1 rounded-lg text-stone-500 hover:bg-white"
                      title="Discard scan"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                      Course Name
                    </label>
                    <input
                      type="text"
                      placeholder="Enter course name"
                      value={scannedDraft.courseName}
                      onChange={(e) =>
                        setScannedDraft((prev) => ({ ...prev, courseName: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1.5">
                      Preview / Edit Tee Yardages, Rating &amp; Slope ({scannedDraft.tees.length} Detected)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {scannedDraft.tees.map((tee, idx) => {
                        const active = idx === scannedDraft.selectedTeeIdx;
                        return (
                          <button
                            key={tee.id}
                            type="button"
                            onClick={() =>
                              setScannedDraft((prev) => ({ ...prev, selectedTeeIdx: idx }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                              active
                                ? `${theme.headerBg} text-white border-transparent shadow-xs`
                                : `bg-white text-stone-700 border-stone-300 ${theme.formatOptionHover}`
                            }`}
                          >
                            {formatTeeLabel(tee)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                        Tee Name
                      </label>
                      <input
                        type="text"
                        value={activeTee?.name || ''}
                        onChange={(e) => handleUpdateDraftTeeField('name', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                        Course Rating
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 71.4"
                        value={activeTee?.rating ?? ''}
                        onChange={(e) => handleUpdateDraftTeeField('rating', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-stone-500 mb-0.5">
                        Slope Rating
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 128"
                        value={activeTee?.slope ?? ''}
                        onChange={(e) => handleUpdateDraftTeeField('slope', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-bold text-stone-700 pt-1">
                    <span>Showing: {activeTee?.name}</span>
                    <span>
                      Par {activeHoles.reduce((s, h) => s + (Number(h.par) || 4), 0)}
                      {totalYds > 0 && ` · ${totalYds.toLocaleString()} yds`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {activeHoles.map((h, idx) => (
                      <div
                        key={h.number}
                        className="p-2 rounded-lg bg-white border border-stone-200 text-xs space-y-1"
                      >
                        <div className="font-extrabold text-center text-stone-800 border-b border-stone-100 pb-0.5">
                          H{h.number}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-stone-500">Par</span>
                          <select
                            value={h.par}
                            onChange={(e) => handleUpdateDraftHole(idx, 'par', e.target.value)}
                            className="bg-stone-50 border border-stone-300 rounded px-1 py-0.5 font-bold"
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
                            onChange={(e) => handleUpdateDraftHole(idx, 'si', e.target.value)}
                            className="bg-stone-50 border border-stone-300 rounded px-1 py-0.5 font-bold"
                          >
                            {Array.from({ length: 18 }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-stone-500">Yds</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="–"
                            value={activeYardages[idx] ?? ''}
                            onChange={(e) => handleUpdateDraftHole(idx, 'yardage', e.target.value)}
                            className="w-12 bg-stone-50 border border-stone-300 rounded px-1 py-0.5 text-right font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setScannedDraft(null)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-stone-300 text-xs font-bold text-stone-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmScannedCourse}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${theme.headerBg} text-white text-xs font-bold`}
                    >
                      <Check className="w-4 h-4" /> Save Course &amp; All Tees
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-4">
            <div>
              <h2 className="font-bold text-sm text-stone-900">
                Course Library ({courses.length} Courses)
              </h2>
              <p className="text-xs text-stone-500">
                Save 18-hole pars, stroke indexes, and tee box Rating/Slope once. Course Handicaps calculate automatically for each round.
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
                placeholder="Primary Tee Name (e.g., Blue)"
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
                const teeBoxes = Array.isArray(c.teeBoxes) ? c.teeBoxes : [];
                const activeTeeId = selectedTeeByCourseId[c.id] || teeBoxes[0]?.id || null;
                const activeTee = teeBoxes.find((tb) => tb.id === activeTeeId) || teeBoxes[0] || null;
                const activeYds = activeTee
                  ? activeTee.holeYardages || []
                  : (c.holes || []).map((h) => h.yardage ?? null);
                const courseHasYardages = activeYds.some((y) => Number(y) > 0);
                const totalHoleYardage = activeYds.reduce((s, y) => s + (Number(y) || 0), 0);
                const showYardages =
                  showYardagesByCourseId[c.id] !== undefined
                    ? showYardagesByCourseId[c.id]
                    : courseHasYardages;

                return (
                  <div key={c.id} className="border border-stone-200 rounded-xl overflow-hidden">
                    <div className="p-3.5 bg-stone-50 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-stone-900">{c.name}</div>
                        <div className="text-xs text-stone-500">
                          Par {c.parTotal} •{' '}
                          {teeBoxes.length > 0
                            ? `${teeBoxes.length} Tee Box${teeBoxes.length > 1 ? 'es' : ''} (${teeBoxes
                                .map((t) =>
                                  t.rating && t.slope ? `${t.name} ${t.rating}/${t.slope}` : t.name
                                )
                                .join(', ')})`
                            : c.rating && c.slope
                            ? `${c.tees} (${c.rating}/${c.slope})`
                            : c.tees}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingCourseId(isExpanded ? null : c.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-stone-300 text-stone-700 hover:bg-stone-100"
                        >
                          {isExpanded ? 'Close' : 'Edit Course'}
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
                      <div className="p-3.5 bg-white border-t border-stone-200 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-5">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Course Name
                            </label>
                            <input
                              type="text"
                              value={c.name || ''}
                              onChange={(e) =>
                                handleUpdateCourseMeta &&
                                handleUpdateCourseMeta(c.id, { name: e.target.value })
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              {activeTee ? 'Selected Tee' : 'Tees'}
                            </label>
                            {activeTee ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={activeTee.name || ''}
                                  onChange={(e) =>
                                    handleUpdateTeeBoxField(c, activeTee.id, 'name', e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-sm"
                                />
                                {teeBoxes.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTeeBox(c, activeTee.id)}
                                    className="p-1.5 text-stone-400 hover:text-red-700 shrink-0"
                                    title="Delete Tee Box"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <input
                                type="text"
                                value={c.tees || ''}
                                onChange={(e) =>
                                  handleUpdateCourseMeta &&
                                  handleUpdateCourseMeta(c.id, { tees: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-sm"
                              />
                            )}
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Rating
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              placeholder="71.4"
                              value={activeTee ? activeTee.rating ?? '' : c.rating ?? ''}
                              onChange={(e) =>
                                activeTee
                                  ? handleUpdateTeeBoxField(c, activeTee.id, 'rating', e.target.value)
                                  : handleUpdateCourseMeta &&
                                    handleUpdateCourseMeta(c.id, { rating: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Slope
                            </label>
                            <input
                              type="number"
                              placeholder="128"
                              value={activeTee ? activeTee.slope ?? '' : c.slope ?? ''}
                              onChange={(e) =>
                                activeTee
                                  ? handleUpdateTeeBoxField(c, activeTee.id, 'slope', e.target.value)
                                  : handleUpdateCourseMeta &&
                                    handleUpdateCourseMeta(c.id, { slope: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-sm font-semibold"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {teeBoxes.map((tb) => {
                            const isSelected = tb.id === activeTee?.id;
                            return (
                              <button
                                key={tb.id}
                                type="button"
                                onClick={() =>
                                  setSelectedTeeByCourseId((prev) => ({ ...prev, [c.id]: tb.id }))
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                  isSelected
                                    ? `${theme.headerBg} text-white border-transparent`
                                    : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                                }`}
                              >
                                {tb.name}
                                {tb.rating && tb.slope
                                  ? ` · ${tb.rating}/${tb.slope}`
                                  : tb.yardage
                                  ? ` · ${tb.yardage}`
                                  : ''}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => handleAddTeeBoxToCourse(c)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Tee
                          </button>
                        </div>

                        {teeBoxes.length > 0 && (
                          <div className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 space-y-2">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                              Tee Box Ratings &amp; Slopes
                            </div>
                            <div className="divide-y divide-stone-200/80">
                              {teeBoxes.map((tb) => {
                                const isSel = tb.id === activeTee?.id;
                                return (
                                  <div
                                    key={tb.id}
                                    className={`py-2 first:pt-0 last:pb-0 grid grid-cols-12 gap-2 items-center ${
                                      isSel ? `${theme.softBg50} -mx-1 px-1 rounded-lg` : ''
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedTeeByCourseId((prev) => ({ ...prev, [c.id]: tb.id }))
                                      }
                                      className="col-span-5 text-left text-xs font-bold text-stone-900 truncate flex items-center gap-1.5"
                                    >
                                      <span
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                          isSel ? theme.activeDot : 'bg-stone-300'
                                        }`}
                                      />
                                      <span className="truncate">{tb.name}</span>
                                    </button>
                                    <div className="col-span-3 flex items-center gap-1">
                                      <span className="text-[10px] text-stone-400">Rtg</span>
                                      <input
                                        type="number"
                                        step="0.1"
                                        placeholder="71.4"
                                        aria-label={`${tb.name} Course Rating`}
                                        value={tb.rating ?? ''}
                                        onChange={(e) =>
                                          handleUpdateTeeBoxField(c, tb.id, 'rating', e.target.value)
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-stone-300 bg-white text-xs font-semibold text-center"
                                      />
                                    </div>
                                    <div className="col-span-4 flex items-center gap-1">
                                      <span className="text-[10px] text-stone-400">Slp</span>
                                      <input
                                        type="number"
                                        placeholder="128"
                                        aria-label={`${tb.name} Slope Rating`}
                                        value={tb.slope ?? ''}
                                        onChange={(e) =>
                                          handleUpdateTeeBoxField(c, tb.id, 'slope', e.target.value)
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-stone-300 bg-white text-xs font-semibold text-center"
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={showYardages}
                              onChange={(e) =>
                                setShowYardagesByCourseId((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.checked
                                }))
                              }
                              className={`w-4 h-4 ${theme.primaryAccent}`}
                            />
                            Edit hole yardages{activeTee ? ` (${activeTee.name})` : ''}
                          </label>
                          {showYardages && totalHoleYardage > 0 && (
                            <span className="text-xs font-bold text-stone-600">
                              Total: {totalHoleYardage.toLocaleString()} yds
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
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
                              {showYardages && (
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] text-stone-500">Yds</span>
                                  <input
                                    type="number"
                                    min="0"
                                    placeholder="–"
                                    value={activeYds[idx] ?? ''}
                                    onChange={(e) =>
                                      handleUpdateCourseHole(
                                        c,
                                        idx,
                                        'yardage',
                                        e.target.value,
                                        activeTee?.id || null
                                      )
                                    }
                                    className="w-12 bg-white border border-stone-300 rounded px-1 py-0.5 text-right font-bold"
                                  />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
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
  );
}

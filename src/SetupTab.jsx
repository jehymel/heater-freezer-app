// src/SetupTab.jsx
// Commissioner lock bar + Events/Hall of Fame, Event Config, Master Club Roster, and Course Library (with AI Scorecard Scanner & hole yardages).

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Crown,
  Flame,
  Layers,
  Loader2,
  Lock,
  Plus,
  Settings,
  Snowflake,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X
} from 'lucide-react';
import { ROUND_FORMATS as MATCH_FORMATS } from './formats';
import { TEAM_COLOR_PALETTE } from './seedData';

function compressImageToBase64(file, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function formatTeeLabel(tee) {
  if (!tee) return 'Member Tees';
  const extras = [];
  if (tee.yardage) extras.push(tee.yardage);
  if (tee.rating && tee.slope) extras.push(`${tee.rating}/${tee.slope}`);
  return extras.length > 0 ? `${tee.name} (${extras.join(' · ')})` : tee.name;
}

function buildHolesWithTeeYardages(baseHoles, tee) {
  const yardages = tee?.holeYardages || [];
  return (baseHoles || []).map((h, idx) => ({
    ...h,
    yardage: Number(yardages[idx]) > 0 ? Number(yardages[idx]) : null
  }));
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
  applyQuickTemplate,
  handleSelectEvent,
  handleCompleteAndCrownChampion,
  updateActiveEventDoc,
  updateActiveRoundFields,
  handleAddRoundToEvent,
  handleAddTeamToEvent,
  handleApplyTeamPreset,
  handleTogglePlayerInEvent,
  handleUpdateRosterPlayer,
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
  const [showYardagesByCourseId, setShowYardagesByCourseId] = useState({});

  const handleScorecardFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanError('');
    setIsScanning(true);
    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      const res = await fetch('/api/parse-scorecard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not scan scorecard.');
      }

      const firstTee = data.tees?.[0] || {
        name: 'Standard Tees',
        usesWomensCard: false,
        holeYardages: Array(18).fill(null)
      };
      const baseHoles =
        firstTee.usesWomensCard && data.womensHoles?.length === 18
          ? data.womensHoles
          : data.mensHoles;
      const holesWithYds = buildHolesWithTeeYardages(baseHoles, firstTee);
      const hasAnyYds = holesWithYds.some((h) => h.yardage > 0);

      setScannedDraft({
        courseName: data.courseName || '',
        tees: data.tees || [firstTee],
        selectedTeeIdx: 0,
        customTeesLabel: formatTeeLabel(firstTee),
        includeYardages: hasAnyYds,
        mensHoles: data.mensHoles,
        womensHoles: data.womensHoles || [],
        holes: holesWithYds
      });
    } catch (err) {
      setScanError(err.message || 'Failed to read scorecard photo.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSelectScannedTee = (idx) => {
    if (!scannedDraft) return;
    const tee = scannedDraft.tees[idx];
    const baseHoles =
      tee?.usesWomensCard && scannedDraft.womensHoles?.length === 18
        ? scannedDraft.womensHoles
        : scannedDraft.mensHoles;
    const nextHoles = buildHolesWithTeeYardages(baseHoles, tee);
    setScannedDraft((prev) => ({
      ...prev,
      selectedTeeIdx: idx,
      customTeesLabel: formatTeeLabel(tee),
      holes: nextHoles
    }));
  };

  const handleUpdateDraftHole = (holeIdx, field, val) => {
    const parsedVal =
      field === 'yardage'
        ? val === ''
          ? null
          : Math.max(0, Math.round(Number(val) || 0))
        : Number(val);
    setScannedDraft((prev) => ({
      ...prev,
      holes: prev.holes.map((h, i) => (i === holeIdx ? { ...h, [field]: parsedVal } : h))
    }));
  };

  const handleConfirmScannedCourse = async () => {
    if (!scannedDraft || !scannedDraft.courseName.trim()) {
      setScanError('Please enter a course name before saving.');
      return;
    }
    if (typeof handleSaveScannedCourse === 'function') {
      const finalHoles = scannedDraft.holes.map((h) =>
        scannedDraft.includeYardages
          ? h
          : { number: h.number, par: h.par, si: h.si, yardage: null }
      );
      await handleSaveScannedCourse({
        name: scannedDraft.courseName,
        tees: scannedDraft.customTeesLabel,
        holes: finalHoles
      });
      setScannedDraft(null);
      setScanError('');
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
                  1-Day Winter Outing • Individual Low Net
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
          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <h2 className="font-bold text-sm text-stone-900">Event Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
              {activeEvent.teamMode === 'teams' && (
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
              )}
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

          {activeEvent.teamMode === 'teams' && (
            <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm text-stone-900">
                    Teams ({activeEvent.teams?.length || 0} / 12)
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Supports up to 12 teams (24 golfers). Use a quick preset to auto-split attending golfers.
                  </p>
                </div>
                {(activeEvent.teams?.length || 0) < 12 && (
                  <button
                    onClick={handleAddTeamToEvent}
                    className="text-xs font-bold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Team
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleApplyTeamPreset('two_big')}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100"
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

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-3">
            <div>
              <h2 className="font-bold text-sm text-stone-900">
                Attending Golfers ({activeEvent.roster.length})
              </h2>
              <p className="text-xs text-stone-500">
                Check golfers from your Master Club Roster and set their course handicap and team for {activeEvent.name}. Groups &amp; pairings are configured per round on the Matches tab.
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

      {/* SUB-TAB D: PERSISTENT COURSE LIBRARY + AI SCORECARD SCANNER */}
      {setupSubTab === 'courses' && (
        <div className={`space-y-4 ${!commissionerUnlocked ? 'opacity-60 pointer-events-none' : ''}`}>
          {/* AI Scorecard Scanner Card */}
          <section className="bg-white rounded-2xl border border-emerald-900/20 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C8A24A]" /> Scan Scorecard Photo
                </h2>
                <p className="text-xs text-stone-500">
                  Upload a photo or screenshot of any scorecard to auto-fill all 18 pars, handicaps, tees, and hole yardages.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleScorecardFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${theme.headerBg} text-white hover:opacity-95 disabled:opacity-60`}
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Reading Scorecard...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" /> Upload Scorecard
                  </>
                )}
              </button>
            </div>

            {scanError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800 font-medium">
                {scanError}
              </div>
            )}

            {/* Scanned Scorecard Review & Tee Picker */}
            {scannedDraft && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Review Scanned Scorecard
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                    <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                      Selected Tees Label
                    </label>
                    <input
                      type="text"
                      value={scannedDraft.customTeesLabel}
                      onChange={(e) =>
                        setScannedDraft((prev) => ({ ...prev, customTeesLabel: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                  </div>
                </div>

                {/* Detected Tee Boxes */}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1.5">
                    Select Tees ({scannedDraft.tees.length} Detected)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {scannedDraft.tees.map((tee, idx) => {
                      const active = idx === scannedDraft.selectedTeeIdx;
                      return (
                        <button
                          key={`${tee.name}-${idx}`}
                          type="button"
                          onClick={() => handleSelectScannedTee(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                            active
                              ? `${theme.headerBg} text-white border-transparent shadow-xs`
                              : 'bg-white text-stone-700 border-stone-300 hover:border-emerald-700'
                          }`}
                        >
                          {formatTeeLabel(tee)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Hole Yardages Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(scannedDraft.includeYardages)}
                      onChange={(e) =>
                        setScannedDraft((prev) => ({ ...prev, includeYardages: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#0B3D2E]"
                    />
                    Include hole yardages
                  </label>
                  <span className="text-[11px] font-bold text-stone-700">
                    Par {scannedDraft.holes.reduce((s, h) => s + (Number(h.par) || 4), 0)}
                    {scannedDraft.includeYardages &&
                      scannedDraft.holes.some((h) => h.yardage > 0) &&
                      ` · ${scannedDraft.holes
                        .reduce((s, h) => s + (Number(h.yardage) || 0), 0)
                        .toLocaleString()} yds`}
                  </span>
                </div>

                {/* Editable 18-Hole Preview Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {scannedDraft.holes.map((h, idx) => (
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
                      {scannedDraft.includeYardages && (
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-stone-500">Yds</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="–"
                            value={h.yardage ?? ''}
                            onChange={(e) => handleUpdateDraftHole(idx, 'yardage', e.target.value)}
                            className="w-12 bg-stone-50 border border-stone-300 rounded px-1 py-0.5 text-right font-bold"
                          />
                        </div>
                      )}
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
                    <Check className="w-4 h-4" /> Save Course to Library
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-4">
            <div>
              <h2 className="font-bold text-sm text-stone-900">
                Course Library ({courses.length} Courses)
              </h2>
              <p className="text-xs text-stone-500">
                Save 18-hole pars, stroke indexes, and optional hole yardages once and assign any course to any round.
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
                const courseHasYardages = (c.holes || []).some((h) => Number(h.yardage) > 0);
                const totalHoleYardage = (c.holes || []).reduce(
                  (s, h) => s + (Number(h.yardage) || 0),
                  0
                );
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
                          Par {c.parTotal} • {c.tees}
                          {totalHoleYardage > 0 && ` • ${totalHoleYardage.toLocaleString()} yds`}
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
                        {/* Edit Course Name & Tees */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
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
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                              Tees
                            </label>
                            <input
                              type="text"
                              value={c.tees || ''}
                              onChange={(e) =>
                                handleUpdateCourseMeta &&
                                handleUpdateCourseMeta(c.id, { tees: e.target.value })
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-sm"
                            />
                          </div>
                        </div>

                        {/* Optional Hole Yardages Toggle */}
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
                              className="w-4 h-4 accent-[#0B3D2E]"
                            />
                            Include hole yardages
                          </label>
                          {showYardages && totalHoleYardage > 0 && (
                            <span className="text-xs font-bold text-stone-600">
                              Total: {totalHoleYardage.toLocaleString()} yds
                            </span>
                          )}
                        </div>

                        {/* 18-Hole Grid */}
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
                                    value={h.yardage ?? ''}
                                    onChange={(e) =>
                                      handleUpdateCourseHole(c, idx, 'yardage', e.target.value)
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

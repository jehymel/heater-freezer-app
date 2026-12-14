// src/PlayerGuideModal.jsx
// Visual, in-theme Player Guide document for The Sandhills Heater Classic.
// Features realistic sample screen previews of every current feature with minimal text,
// plus a Print / Save PDF button for sharing in group chats.

import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  CloudOff,
  Copy,
  Download,
  Eye,
  Flame,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Trophy,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import heaterCrestRed from './assets/images/heater_crest_red_1796444424420.jpg';
import sandhillsSampleDrop from './assets/images/sandhills_sample_drop_1796492610067.jpg';

function PhoneMockFrame({ label, children }) {
  return (
    <div className="bg-stone-100/90 rounded-2xl p-2.5 border border-stone-200/90">
      <div className="bg-[#FAF7F2] rounded-xl border border-stone-200 shadow-xs overflow-hidden text-left">
        <div className="bg-[#7A181D] text-white px-3 py-1.5 flex items-center justify-between text-[10px]">
          <span className="font-serif font-bold tracking-tight">The Sandhills Heater Classic</span>
          <span className="text-[#E7C97B] font-semibold">{label}</span>
        </div>
        <div className="p-2.5 space-y-2">{children}</div>
      </div>
    </div>
  );
}

function SampleScoreCircle({ score, par }) {
  const diff = score - par;
  const cls =
    diff <= -1
      ? 'bg-red-700 text-white rounded-full'
      : diff === 0
      ? 'bg-stone-900 text-white rounded-md'
      : diff === 1
      ? 'bg-stone-200 text-stone-900 rounded-md'
      : 'bg-amber-200 text-amber-950 rounded-md';
  return (
    <span className={`inline-flex items-center justify-center w-6 h-6 text-[11px] font-extrabold tabular-nums ${cls}`}>
      {score}
    </span>
  );
}

export default function PlayerGuideModal({ isOpen, onClose, activeEvent }) {
  const [pdfStatus, setPdfStatus] = useState('idle'); // 'idle' | 'generating' | 'saved' | 'error'

  if (!isOpen) return null;

  const eventName = activeEvent?.name || 'The Sandhills Heater Classic';
  const joinCode = activeEvent?.joinCode || 'HEAT26';

  const handleDownloadPdf = async () => {
    if (pdfStatus === 'generating') return;
    setPdfStatus('generating');
    try {
      const { downloadPlayerGuidePdf } = await import('./playerGuidePdf');
      await downloadPlayerGuidePdf({ activeEvent });
      setPdfStatus('saved');
      setTimeout(() => setPdfStatus('idle'), 2600);
    } catch (err) {
      console.error('Player guide PDF generation failed:', err);
      setPdfStatus('error');
      setTimeout(() => setPdfStatus('idle'), 3000);
    }
  };

  return (
    <div
      id="player-guide-print-root"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-0 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#FAF7F2] sm:rounded-3xl shadow-2xl border border-stone-300/80 overflow-hidden my-auto max-h-[100dvh] sm:max-h-[92vh] flex flex-col print:max-h-none print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clubhouse Hero Header */}
        <div className="bg-gradient-to-br from-[#8B1E24] via-[#7A181D] to-[#561014] text-white px-5 py-5 sm:px-7 sm:py-6 border-b-2 border-[#C8A24A] shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#FAF7F2] p-1 shadow-md ring-2 ring-[#C8A24A]/70 shrink-0 overflow-hidden">
                <img
                  src={heaterCrestRed}
                  alt="The Sandhills Heater Classic Crest"
                  className="w-full h-full object-cover rounded-xl"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold tracking-wider text-[#E7C97B]">
                  Player Quick-Start Guide
                </div>
                <h2 className="text-xl sm:text-2xl font-serif font-extrabold tracking-tight leading-tight text-white">
                  The Sandhills Heater Classic
                </h2>
                <p className="text-xs text-white/80 mt-0.5">
                  {eventName} · Join Code <span className="font-mono font-bold text-[#E7C97B]">{joinCode}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfStatus === 'generating'}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold shadow-xs transition-colors ${
                  pdfStatus === 'saved'
                    ? 'bg-emerald-500 text-white'
                    : pdfStatus === 'error'
                    ? 'bg-red-200 text-red-950'
                    : 'bg-[#C8A24A] hover:bg-[#d4b05a] text-stone-950'
                } disabled:opacity-75`}
              >
                {pdfStatus === 'generating' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : pdfStatus === 'saved' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>PDF Saved</span>
                  </>
                ) : pdfStatus === 'error' ? (
                  <span>Try Again</span>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Download PDF</span>
                    <span className="sm:hidden">PDF</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Close Player Guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Visual Guide Body */}
        <div className="overflow-y-auto p-4 sm:p-7 space-y-6 print:overflow-visible print:p-5">
          {/* 6 Visual Chapters in a Clean 2-Column Booklet Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2 print:gap-4">
            {/* 01. Pick Your Profile & Save to Phone */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  01. Pick Yourself &amp; Confirm GHIN
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Tap <strong className="text-stone-900">Choose Profile</strong> to lock onto your foursome, confirm or update your <strong className="text-stone-900">GHIN Index</strong> before tee-off, and post in Trash Talk.
                </p>
              </div>

              <PhoneMockFrame label="Profile & GHIN">
                <div className="flex items-center justify-between bg-[#8B1E24] text-white rounded-lg px-2.5 py-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={heaterCrestRed}
                      alt=""
                      className="w-6 h-6 rounded-md object-cover bg-white"
                    />
                    <span className="text-[11px] font-bold">Tap here first</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C8A24A] text-stone-950 text-[10px] font-extrabold">
                    <UserCheck className="w-3 h-3" /> Choose Profile
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#8B1E24]/8 border border-[#8B1E24]/30">
                    <div>
                      <div className="text-xs font-extrabold text-stone-900">Mike Reynolds</div>
                      <div className="text-[10px] text-stone-500">Heaters · GHIN 10.4 · Verified</div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Checked In
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-stone-200">
                    <div>
                      <div className="text-xs font-bold text-stone-800">Dave Kowalski</div>
                      <div className="text-[10px] text-stone-500">Freezers · HCP 14.2</div>
                    </div>
                    <span className="text-[10px] text-stone-400 font-semibold">Tap</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-stone-600 pt-1 border-t border-stone-200">
                  <Smartphone className="w-3.5 h-3.5 text-[#8B1E24] shrink-0" />
                  <span>
                    <strong className="text-stone-800">Phone App &amp; Alerts:</strong> Add to Home Screen, then turn on <strong className="text-stone-800">Lock-Screen Alerts</strong>.
                  </span>
                </div>
              </PhoneMockFrame>
            </section>

            {/* 02. Score Fast on Hole View */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  02. Score Fast on Hole View
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Starts on your group&apos;s tee hole (<strong className="text-stone-900">#1–#18</strong>, auto-wraps 18→1). Tap center for Par, <strong className="text-stone-900">−/+</strong> to adjust, with missed-hole guards &amp; <strong className="text-stone-900">Undo</strong>.
                </p>
              </div>

              <PhoneMockFrame label="Scorecard">
                <div className="bg-[#8B1E24] text-white rounded-xl px-3 py-2 text-center">
                  <div className="text-[9px] text-[#E7C97B] font-bold">Round 1 · Front 9</div>
                  <div className="text-lg font-serif font-extrabold leading-tight">Hole 7</div>
                  <div className="text-[10px] text-white/85">Par 4 · 398 yds · HCP 5</div>
                </div>

                {/* Mini Match Status */}
                <div className="bg-white rounded-lg border border-stone-200 px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="font-bold text-stone-800">Mike &amp; Chris</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#8B1E24] text-white font-extrabold">
                    1 UP · Thru 6
                  </span>
                  <span className="font-bold text-stone-800">Dave &amp; Pat</span>
                </div>

                {/* Mini Score Row */}
                <div className="bg-white rounded-lg border border-stone-200 px-2.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-stone-900 truncate">Mike Reynolds · •</div>
                    <div className="text-[10px] text-stone-500">Net 2 · Birdie</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-7 h-7 rounded-lg bg-stone-100 border border-stone-300 flex items-center justify-center text-stone-800">
                      <Minus className="w-3.5 h-3.5" />
                    </span>
                    <SampleScoreCircle score={3} par={4} />
                    <span className="w-7 h-7 rounded-lg bg-[#8B1E24] text-white flex items-center justify-center">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                {/* Undo + Guard Preview */}
                <div className="bg-stone-900 text-white rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span>Mike #7: 4 → 3</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-stone-950 font-extrabold">
                    <RotateCcw className="w-2.5 h-2.5" /> Undo
                  </span>
                </div>
              </PhoneMockFrame>
            </section>

            {/* 03. 18-Hole Grid, Review & Attest, Offline */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  03. 18-Hole Grid, Attest &amp; Offline
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Check totals in <strong className="text-stone-900">18-Hole Grid</strong> &amp; toggle <strong className="text-stone-900">Keep Awake</strong> (auto-saves offline). After 18, tap <strong className="text-stone-900">Review &amp; Attest</strong> to lock your card.
                </p>
              </div>

              <PhoneMockFrame label="On-Course Tools">
                {/* Offline Peace-of-Mind Banner */}
                <div className="bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-[10px] text-amber-950">
                  <CloudOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>
                    <strong>Offline — saved on phone</strong> (2 queued, auto-syncs)
                  </span>
                </div>

                {/* Utility Bar */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-stone-200 text-[10px] font-bold">
                  <span className="px-2 py-1 rounded text-stone-500 flex items-center gap-1">
                    <ClipboardList className="w-3 h-3" /> Hole
                  </span>
                  <span className="px-2 py-1 rounded bg-[#8B1E24] text-white flex items-center gap-1">
                    <LayoutGrid className="w-3 h-3" /> 18-Hole
                  </span>
                  <span className="ml-auto px-2 py-1 rounded bg-emerald-50 border border-emerald-400 text-emerald-900 flex items-center gap-1">
                    <Eye className="w-3 h-3 text-emerald-600" /> Awake On
                  </span>
                </div>

                {/* Mini 18-Hole Grid */}
                <div className="bg-white rounded-lg border border-stone-200 overflow-hidden text-[10px] tabular-nums">
                  <div className="grid grid-cols-7 bg-[#8B1E24] text-white font-bold text-center py-1">
                    <span className="text-left pl-2 col-span-2">Golfer</span>
                    <span>7</span>
                    <span>8</span>
                    <span>9</span>
                    <span className="bg-black/20">OUT</span>
                    <span className="bg-black/35">NET</span>
                  </div>
                  <div className="grid grid-cols-7 text-center py-1.5 items-center border-b border-stone-100">
                    <span className="text-left pl-2 col-span-2 font-bold text-stone-900 truncate">Mike R.</span>
                    <span className="font-extrabold text-red-700">3</span>
                    <span>4</span>
                    <span>4</span>
                    <span className="font-bold">39</span>
                    <span className="font-extrabold text-[#8B1E24]">34</span>
                  </div>
                  <div className="grid grid-cols-7 text-center py-1.5 items-center">
                    <span className="text-left pl-2 col-span-2 font-bold text-stone-900 truncate">Dave K.</span>
                    <span className="bg-amber-100 text-amber-800 font-bold rounded mx-0.5">–</span>
                    <span>5</span>
                    <span>4</span>
                    <span className="font-bold">41</span>
                    <span className="font-extrabold text-[#8B1E24]">35</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 text-[10px] text-emerald-950 bg-emerald-50 border border-emerald-300 rounded-lg px-2 py-1.5">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    Review &amp; Attest after 18
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 shrink-0">
                    <Lock className="w-3 h-3" /> Locks Card
                  </span>
                </div>
              </PhoneMockFrame>
            </section>

            {/* 04. Matches, Tee Times & 15 Formats */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  04. Matches, Shotgun Starts &amp; 15 Formats
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Supports <strong className="text-stone-900">15 formats</strong> (Best Ball, <strong className="text-stone-900">Alt Shot Match &amp; Stroke</strong>, 2v2/Group Scramble, 1v1, Pinehurst, Shamble, High-Low, 6-6-6 &amp; Stableford) plus shotgun starts.
                </p>
              </div>

              <PhoneMockFrame label="Matches Tab">
                <div className="bg-white rounded-lg border border-stone-200 p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-extrabold text-stone-900 flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#8B1E24]" /> Group 1 · 8:20 AM
                    </span>
                    <span className="text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full font-bold text-[9px]">
                      Hole 10 Start
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <div className="bg-[#FAF7F2] rounded-lg p-2 border border-stone-200">
                      <div className="font-extrabold text-stone-900">Mike &amp; Dave</div>
                      <div className="text-stone-500 mt-0.5"><strong className="text-[#8B1E24]">1 UP</strong> · Thru 4</div>
                    </div>
                    <div className="bg-[#FAF7F2] rounded-lg p-2 border border-stone-200">
                      <div className="font-extrabold text-stone-900">Chris &amp; Pat</div>
                      <div className="text-stone-500 mt-0.5"><strong className="text-stone-800">1 DN</strong> · Swaps #13</div>
                    </div>
                  </div>
                  <div className="text-[10px] text-stone-500 flex items-center justify-between pt-1 border-t border-stone-100">
                    <span>Auto USGA HCP &amp; 36-hole Net/Gross splits</span>
                    <span className="font-bold text-[#8B1E24]">Score Group →</span>
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-stone-200 px-2.5 py-2 flex items-center justify-between text-[10px]">
                  <span className="inline-flex items-center gap-1 font-bold text-stone-800">
                    <Shield className="w-3.5 h-3.5 text-[#C8A24A]" /> Alt Shot (Match/Stroke) · Scramble
                  </span>
                  <span className="font-extrabold text-[#8B1E24]">Heaters 3 &amp; 2</span>
                </div>
              </PhoneMockFrame>
            </section>

            {/* 05. Live Awards, Trash Talk & Photo Drops */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  05. Live Awards, Trash Talk &amp; Photos
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Track live <strong className="text-stone-900">On-the-Course Awards</strong>, automatic Birdie/Snowman/Closeout alerts, and snap photos right from the Board or Scorecard.
                </p>
              </div>

              <PhoneMockFrame label="Board Tab">
                {/* Mini Awards Row */}
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <div className="bg-white rounded-lg border border-stone-200 p-2">
                    <div className="text-[9px] font-bold text-stone-500 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[#8B1E24]" /> Birdie Machine
                    </div>
                    <div className="font-extrabold text-stone-900 mt-0.5">Mike Reynolds</div>
                    <div className="text-stone-500">4 Birdies</div>
                  </div>
                  <div className="bg-white rounded-lg border border-stone-200 p-2">
                    <div className="text-[9px] font-bold text-stone-500 flex items-center gap-1">
                      <Award className="w-3 h-3 text-amber-600" /> Sandbagger Alert
                    </div>
                    <div className="font-extrabold text-stone-900 mt-0.5">Dave Kowalski</div>
                    <div className="text-stone-500">-4 Net thru 12</div>
                  </div>
                </div>

                {/* Auto Alert */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-[10px] text-stone-800">
                  <span className="font-extrabold text-amber-900 mr-1.5">SNOWMAN · #11</span>
                  Pat just built an 8 on Hole 11. Grab a carrot for the nose!
                </div>

                {/* Sample Photo Drop */}
                <div className="bg-white rounded-lg border border-stone-200 p-2 flex items-center gap-2.5">
                  <img
                    src={sandhillsSampleDrop}
                    alt="Sample Sandhills fairway photo drop"
                    className="w-16 h-12 rounded-lg object-cover shrink-0 border border-stone-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold text-stone-900">Mike Reynolds</div>
                    <div className="text-[10px] text-stone-600 leading-snug">
                      [Hole 7] Dart to 4 feet—carts ready!
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#8B1E24]/10 text-[#8B1E24] text-[10px] font-bold shrink-0">
                    <Camera className="w-3 h-3" /> Drop
                  </span>
                </div>
              </PhoneMockFrame>
            </section>

            {/* 06. Share Event & Family Links */}
            <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3.5 break-inside-avoid">
              <div className="space-y-1">
                <h3 className="font-serif font-extrabold text-base text-stone-900">
                  06. Share Event &amp; Family Links
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Tap <strong className="text-stone-900">Share / Join</strong> to send golfers a one-tap <strong className="text-stone-900">Copy Event Link</strong> or share a view-only <strong className="text-stone-900">Family Link</strong> for live boards &amp; photos.
                </p>
              </div>

              <PhoneMockFrame label="Share &amp; Join">
                <div className="bg-white rounded-lg border border-stone-200 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-stone-500">Event Join Code</span>
                  <span className="text-base font-mono font-extrabold tracking-widest text-[#8B1E24]">
                    {joinCode}
                  </span>
                </div>
                <div className="bg-[#FAF7F2] rounded-lg border border-stone-200 p-2 space-y-1.5">
                  <div className="w-full py-1.5 rounded-lg bg-stone-900 text-white text-[10px] font-bold flex items-center justify-center gap-1.5">
                    <Link2 className="w-3 h-3" /> Copy Event Link (Golfers)
                  </div>
                  <div className="w-full py-1.5 rounded-lg bg-[#8B1E24] text-white text-[10px] font-bold flex items-center justify-center gap-1.5">
                    <Copy className="w-3 h-3" /> Copy Family Link (View Only)
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-stone-500 px-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-[#C8A24A]" /> Opens straight to event
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <Check className="w-3 h-3" /> Family is view-only
                  </span>
                </div>
              </PhoneMockFrame>
            </section>
          </div>

          {/* Compact Clubhouse Footer Bar */}
          <div className="border-t border-stone-300/70 pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#8B1E24] shrink-0" />
              <span>
                <strong className="text-stone-900">Quick Tip:</strong> Only one golfer per cart needs to keep score—everyone updates live, and attesting after 18 locks the card (Commish can unlock if needed).
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#8B1E24] hover:bg-[#72171C] text-white text-xs font-extrabold transition-colors print:hidden"
            >
              Back to the Course
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

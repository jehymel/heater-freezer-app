// src/playerGuidePdf.js
// Generates a crisp, 1-page printable & shareable PDF of the Player Quick-Start Guide
// using jsPDF (works reliably inside iframes, iOS Safari, Android Chrome, and desktop browsers).

import { jsPDF } from 'jspdf';
import heaterCrestRed from './assets/images/heater_crest_red_1796444424420.jpg';
import sandhillsSampleDrop from './assets/images/sandhills_sample_drop_1796492610067.jpg';

const COLORS = {
  burgundy: [139, 30, 36],
  burgundyDark: [107, 20, 25],
  gold: [200, 162, 74],
  goldLight: [231, 201, 123],
  cream: [250, 247, 242],
  creamSoft: [245, 241, 234],
  white: [255, 255, 255],
  stone900: [28, 25, 23],
  stone700: [68, 64, 60],
  stone500: [120, 113, 108],
  stone300: [214, 211, 209],
  stone200: [231, 229, 228],
  stone100: [245, 245, 244],
  amber50: [255, 251, 235],
  amber200: [253, 230, 138],
  amber400: [251, 191, 36],
  amber900: [120, 53, 15],
  emerald50: [236, 253, 245],
  emerald400: [52, 211, 153],
  emerald800: [6, 95, 70],
  red700: [185, 28, 28],
};

function loadImageAsDataUrl(src) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 400;
          canvas.height = img.naturalHeight || img.height || 400;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.9));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    } catch {
      resolve(null);
    }
  });
}

function setFill(doc, rgb) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}

function setDraw(doc, rgb) {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}

function setText(doc, rgb) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function drawRoundedBox(doc, x, y, w, h, r, fillRgb, strokeRgb = null, lineWidth = 0.6) {
  if (fillRgb) setFill(doc, fillRgb);
  if (strokeRgb) {
    setDraw(doc, strokeRgb);
    doc.setLineWidth(lineWidth);
  }
  const style = fillRgb && strokeRgb ? 'FD' : fillRgb ? 'F' : 'S';
  doc.roundedRect(x, y, w, h, r, r, style);
}

function drawCardShell(doc, x, y, w, h, title, descLines, mockLabel) {
  // Outer white card
  drawRoundedBox(doc, x, y, w, h, 8, COLORS.white, COLORS.stone200, 0.8);

  // Section heading
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  setText(doc, COLORS.stone900);
  doc.text(title, x + 11, y + 17);

  // Concise 2-line description
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  setText(doc, COLORS.stone700);
  descLines.forEach((line, idx) => {
    doc.text(line, x + 11, y + 28 + idx * 9.5);
  });

  // Mini phone preview frame
  const fx = x + 10;
  const fy = y + 46;
  const fw = w - 20;
  const fh = h - 55;
  drawRoundedBox(doc, fx, fy, fw, fh, 6, COLORS.cream, COLORS.stone200, 0.7);

  // Phone top bar
  setFill(doc, COLORS.burgundyDark);
  doc.roundedRect(fx, fy, fw, 15, 6, 6, 'F');
  doc.rect(fx, fy + 8, fw, 7, 'F');

  doc.setFont('times', 'bold');
  doc.setFontSize(7.2);
  setText(doc, COLORS.white);
  doc.text('The Sandhills Heater Classic', fx + 7, fy + 10.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  setText(doc, COLORS.goldLight);
  doc.text(mockLabel, fx + fw - 7, fy + 10.2, { align: 'right' });

  return { bx: fx + 7, by: fy + 21, bw: fw - 14, bh: fh - 26 };
}

export async function downloadPlayerGuidePdf({ activeEvent } = {}) {
  const eventName = activeEvent?.name || 'The Sandhills Heater Classic';
  const joinCode = activeEvent?.joinCode || 'HEAT26';

  const [crestDataUrl, fairwayDataUrl] = await Promise.all([
    loadImageAsDataUrl(heaterCrestRed),
    loadImageAsDataUrl(sandhillsSampleDrop),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter', // 612 x 792 pt
    compress: true,
  });

  const pageW = 612;
  const pageH = 792;

  // Warm cream page canvas
  setFill(doc, COLORS.cream);
  doc.rect(0, 0, pageW, pageH, 'F');

  // --- CLUBHOUSE HERO BANNER ---
  const heroH = 78;
  setFill(doc, COLORS.burgundyDark);
  doc.rect(0, 0, pageW, heroH, 'F');
  setFill(doc, COLORS.burgundy);
  doc.rect(0, 0, pageW, heroH - 18, 'F');

  // Gold accent border at bottom of hero
  setFill(doc, COLORS.gold);
  doc.rect(0, heroH, pageW, 2.5, 'F');

  // Crest badge
  drawRoundedBox(doc, 26, 14, 50, 50, 8, COLORS.cream, COLORS.gold, 1.4);
  if (crestDataUrl) {
    doc.addImage(crestDataUrl, 'JPEG', 29, 17, 44, 44);
  }

  // Hero text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setText(doc, COLORS.goldLight);
  doc.text('PLAYER QUICK-START GUIDE', 88, 27);

  doc.setFont('times', 'bold');
  doc.setFontSize(19);
  setText(doc, COLORS.white);
  doc.text('The Sandhills Heater Classic', 88, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  setText(doc, [242, 232, 224]);
  doc.text(`${eventName}  •  Live Scoring, Match Play, Awards & Trip Photos`, 88, 61);

  // Join Code pill on right
  drawRoundedBox(doc, pageW - 126, 20, 100, 38, 7, [92, 16, 20], COLORS.gold, 0.9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  setText(doc, COLORS.goldLight);
  doc.text('EVENT JOIN CODE', pageW - 76, 33, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.setFontSize(14);
  setText(doc, COLORS.white);
  doc.text(String(joinCode), pageW - 76, 50, { align: 'center' });

  // --- 2-COLUMN x 3-ROW VISUAL GUIDE GRID ---
  const marginX = 26;
  const gapX = 12;
  const gapY = 10;
  const cardW = (pageW - marginX * 2 - gapX) / 2; // 274 pt
  const cardH = 212;
  const startY = 92;

  const col1 = marginX;
  const col2 = marginX + cardW + gapX;
  const row1 = startY;
  const row2 = startY + cardH + gapY;
  const row3 = startY + (cardH + gapY) * 2;

  // =========================================================================
  // 01. PICK YOURSELF & SAVE TO PHONE
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col1,
      row1,
      cardW,
      cardH,
      '01. Pick Yourself & Confirm GHIN',
      [
        'Tap Choose Profile to lock onto your foursome, confirm or',
        'update your GHIN Index pre-trip, and post in Trash Talk.',
      ],
      'Profile & GHIN'
    );

    // Top prompt bar
    drawRoundedBox(doc, bx, by, bw, 22, 5, COLORS.burgundy);
    if (crestDataUrl) {
      drawRoundedBox(doc, bx + 5, by + 3.5, 15, 15, 3, COLORS.white);
      doc.addImage(crestDataUrl, 'JPEG', bx + 6, by + 4.5, 13, 13);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(doc, COLORS.white);
    doc.text('Tap here first', bx + 25, by + 13.5);

    drawRoundedBox(doc, bx + bw - 74, by + 4, 69, 14, 7, COLORS.gold);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone900);
    doc.text('Choose Profile', bx + bw - 39.5, by + 13, { align: 'center' });

    // Selected player row
    drawRoundedBox(doc, bx, by + 28, bw, 28, 5, [250, 240, 240], COLORS.burgundy, 0.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setText(doc, COLORS.stone900);
    doc.text('Mike Reynolds', bx + 8, by + 40);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Heaters  •  HCP 10.4', bx + 8, by + 50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, COLORS.burgundy);
    doc.text('Selected', bx + bw - 8, by + 44, { align: 'right' });

    // Second player row
    drawRoundedBox(doc, bx, by + 61, bw, 25, 5, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    setText(doc, COLORS.stone900);
    doc.text('Dave Kowalski', bx + 8, by + 72);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Freezers  •  HCP 14.2', bx + 8, by + 81.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Tap', bx + bw - 8, by + 76, { align: 'right' });

    // Home screen & alerts tip
    setDraw(doc, COLORS.stone200);
    doc.setLineWidth(0.5);
    doc.line(bx, by + 95, bx + bw, by + 95);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    setText(doc, COLORS.burgundy);
    doc.text('iPhone:', bx + 2, by + 107);
    doc.setFont('helvetica', 'normal');
    setText(doc, COLORS.stone700);
    doc.text('Share -> Add to Home Screen (needed for alerts)', bx + 31, by + 107);
    doc.setFont('helvetica', 'bold');
    setText(doc, COLORS.burgundy);
    doc.text('Alerts:', bx + 2, by + 118);
    doc.setFont('helvetica', 'normal');
    setText(doc, COLORS.stone700);
    doc.text('Turn on Lock-Screen Alerts inside Choose Profile', bx + 31, by + 118);
  }

  // =========================================================================
  // 02. SCORE FAST ON HOLE VIEW
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col2,
      row1,
      cardW,
      cardH,
      '02. Score Fast on Hole View',
      [
        'Starts on your tee hole (#1-#18, wraps 18->1). Tap center for',
        'Par, -/+ to adjust, with missed-hole guards & quick Undo.',
      ],
      'Scorecard'
    );

    // Hole hero banner
    drawRoundedBox(doc, bx, by, bw, 36, 6, COLORS.burgundy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setText(doc, COLORS.goldLight);
    doc.text('ROUND 1  •  FRONT 9', bx + bw / 2, by + 10, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    setText(doc, COLORS.white);
    doc.text('Hole 7', bx + bw / 2, by + 23, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, [242, 232, 224]);
    doc.text('Par 4  •  398 yds  •  HCP 5', bx + bw / 2, by + 32, { align: 'center' });

    // Match status strip
    drawRoundedBox(doc, bx, by + 42, bw, 19, 4, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, COLORS.stone900);
    doc.text('Mike & Chris', bx + 7, by + 54);
    drawRoundedBox(doc, bx + bw / 2 - 33, by + 45.5, 66, 12, 3, COLORS.burgundy);
    doc.setFontSize(6.5);
    setText(doc, COLORS.white);
    doc.text('1 UP • Thru 6', bx + bw / 2, by + 53.5, { align: 'center' });
    setText(doc, COLORS.stone900);
    doc.setFontSize(7);
    doc.text('Dave & Pat', bx + bw - 7, by + 54, { align: 'right' });

    // Golfer score row
    drawRoundedBox(doc, bx, by + 66, bw, 28, 5, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setText(doc, COLORS.stone900);
    doc.text('Mike Reynolds  •', bx + 8, by + 78);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Net 2  •  Birdie', bx + 8, by + 88);

    // - [3] + controls
    const cx = bx + bw - 62;
    drawRoundedBox(doc, cx, by + 71, 17, 17, 4, COLORS.stone100, COLORS.stone300, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    setText(doc, COLORS.stone900);
    doc.text('-', cx + 8.5, by + 82.5, { align: 'center' });

    setFill(doc, COLORS.red700);
    doc.circle(cx + 28, by + 79.5, 8.5, 'F');
    doc.setFontSize(8.5);
    setText(doc, COLORS.white);
    doc.text('3', cx + 28, by + 82.5, { align: 'center' });

    drawRoundedBox(doc, cx + 40, by + 71, 17, 17, 4, COLORS.burgundy);
    doc.setFontSize(10);
    setText(doc, COLORS.white);
    doc.text('+', cx + 48.5, by + 82.5, { align: 'center' });

    // Undo bar
    drawRoundedBox(doc, bx, by + 100, bw, 20, 5, COLORS.stone900);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    setText(doc, COLORS.white);
    doc.text('Mike #7:  4 -> 3', bx + 8, by + 112.5);
    drawRoundedBox(doc, bx + bw - 42, by + 103.5, 36, 13, 3, COLORS.amber400);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone900);
    doc.text('Undo', bx + bw - 24, by + 112, { align: 'center' });
  }

  // =========================================================================
  // 03. 18-HOLE GRID, KEEP AWAKE & OFFLINE
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col1,
      row2,
      cardW,
      cardH,
      '03. 18-Hole Grid, Attest & Offline',
      [
        'Check totals in 18-Hole Grid & toggle Keep Awake (auto-saves',
        'offline). After 18, tap Review & Attest to lock your card.',
      ],
      'On-Course Tools'
    );

    // Offline banner
    drawRoundedBox(doc, bx, by, bw, 18, 4, COLORS.amber50, COLORS.amber200, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    setText(doc, COLORS.amber900);
    doc.text('Offline — saved on phone (2 queued, auto-syncs)', bx + 7, by + 11.2);

    // Utility toolbar
    drawRoundedBox(doc, bx, by + 23, bw, 20, 4, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Hole', bx + 12, by + 35.5);

    drawRoundedBox(doc, bx + 35, by + 26, 44, 14, 3, COLORS.burgundy);
    setText(doc, COLORS.white);
    doc.text('18-Hole', bx + 57, by + 35.2, { align: 'center' });

    drawRoundedBox(doc, bx + bw - 56, by + 26, 52, 14, 3, COLORS.emerald50, COLORS.emerald400, 0.7);
    setText(doc, COLORS.emerald800);
    doc.text('Awake On', bx + bw - 30, by + 35.2, { align: 'center' });

    // Mini 18-Hole table
    const ty = by + 49;
    drawRoundedBox(doc, bx, ty, bw, 48, 4, COLORS.white, COLORS.stone200, 0.7);
    setFill(doc, COLORS.burgundy);
    doc.roundedRect(bx, ty, bw, 14, 4, 4, 'F');
    doc.rect(bx, ty + 7, bw, 7, 'F');

    const cols = [0, 74, 102, 130, 158, 196];
    const hdrs = ['Golfer', '7', '8', '9', 'OUT', 'NET'];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    setText(doc, COLORS.white);
    hdrs.forEach((h, i) => {
      const cx = i === 0 ? bx + 7 : bx + cols[i] + (i >= 4 ? 17 : 12);
      doc.text(h, cx, ty + 9.5, i === 0 ? undefined : { align: 'center' });
    });

    // Row 1: Mike R.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, COLORS.stone900);
    doc.text('Mike R.', bx + 7, ty + 25.5);
    setText(doc, COLORS.red700);
    doc.text('3', bx + cols[1] + 12, ty + 25.5, { align: 'center' });
    setText(doc, COLORS.stone700);
    doc.setFont('helvetica', 'normal');
    doc.text('4', bx + cols[2] + 12, ty + 25.5, { align: 'center' });
    doc.text('4', bx + cols[3] + 12, ty + 25.5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text('39', bx + cols[4] + 17, ty + 25.5, { align: 'center' });
    setText(doc, COLORS.burgundy);
    doc.text('34', bx + cols[5] + 17, ty + 25.5, { align: 'center' });

    setDraw(doc, COLORS.stone100);
    doc.line(bx + 2, ty + 31, bx + bw - 2, ty + 31);

    // Row 2: Dave K. (with skipped hole 7)
    setText(doc, COLORS.stone900);
    doc.text('Dave K.', bx + 7, ty + 42);
    drawRoundedBox(doc, bx + cols[1] + 3, ty + 33.5, 18, 11, 2, COLORS.amber200);
    setText(doc, COLORS.amber900);
    doc.text('-', bx + cols[1] + 12, ty + 41.5, { align: 'center' });
    setText(doc, COLORS.stone700);
    doc.setFont('helvetica', 'normal');
    doc.text('5', bx + cols[2] + 12, ty + 42, { align: 'center' });
    doc.text('4', bx + cols[3] + 12, ty + 42, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text('41', bx + cols[4] + 17, ty + 42, { align: 'center' });
    setText(doc, COLORS.burgundy);
    doc.text('35', bx + cols[5] + 17, ty + 42, { align: 'center' });

    // Review & Attest lock bar
    drawRoundedBox(doc, bx, by + 103, bw, 17, 4, COLORS.emerald50, COLORS.emerald400, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    setText(doc, COLORS.emerald800);
    doc.text('Review & Attest after 18 -> Locks Card', bx + 7, by + 114);
    doc.setFont('helvetica', 'normal');
    doc.text('Commish can unlock', bx + bw - 7, by + 114, { align: 'right' });
  }

  // =========================================================================
  // 04. MATCHES, SHOTGUN STARTS & 15 FORMATS
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col2,
      row2,
      cardW,
      cardH,
      '04. Matches, Shotgun Starts & 15 Formats',
      [
        '15 formats: Best Ball, Alt Shot (Match/Stroke), Scramble, 1v1,',
        'Pinehurst, Shamble, High-Low, 6-6-6, Stableford & shotgun starts.',
      ],
      'Matches Tab'
    );

    // Main group card
    drawRoundedBox(doc, bx, by, bw, 86, 5, COLORS.white, COLORS.stone200, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    setText(doc, COLORS.stone900);
    doc.text('Group 1  •  8:20 AM', bx + 8, by + 13);
    drawRoundedBox(doc, bx + bw - 62, by + 4.5, 55, 12, 6, COLORS.amber50, COLORS.amber200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    setText(doc, COLORS.amber900);
    doc.text('Hole 10 Start', bx + bw - 34.5, by + 12.2, { align: 'center' });

    const halfW = (bw - 22) / 2;
    drawRoundedBox(doc, bx + 8, by + 20, halfW, 38, 4, COLORS.cream, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(doc, COLORS.stone900);
    doc.text('Mike & Dave', bx + 14, by + 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    setText(doc, COLORS.burgundy);
    doc.text('1 UP', bx + 14, by + 48);
    doc.setFont('helvetica', 'normal');
    setText(doc, COLORS.stone500);
    doc.text('• Thru 4', bx + 36, by + 48);

    drawRoundedBox(doc, bx + 14 + halfW, by + 20, halfW, 38, 4, COLORS.cream, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setText(doc, COLORS.stone900);
    doc.text('Chris & Pat', bx + 20 + halfW, by + 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    setText(doc, COLORS.stone900);
    doc.text('1 DN', bx + 20 + halfW, by + 48);
    doc.setFont('helvetica', 'normal');
    setText(doc, COLORS.stone500);
    doc.text('• Swaps #13', bx + 42 + halfW, by + 48);

    setDraw(doc, COLORS.stone100);
    doc.line(bx + 8, by + 66, bx + bw - 8, by + 66);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    setText(doc, COLORS.stone500);
    doc.text('Auto USGA HCP & 36-hole Net/Gross splits', bx + 8, by + 78);
    doc.setFont('helvetica', 'bold');
    setText(doc, COLORS.burgundy);
    doc.text('Score Group ->', bx + bw - 8, by + 78, { align: 'right' });

    // Format highlights strip
    drawRoundedBox(doc, bx, by + 93, bw, 26, 5, COLORS.white, COLORS.stone200, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, COLORS.stone900);
    doc.text('Alt Shot (Match/Stroke) • Scramble', bx + 8, by + 109);
    setText(doc, COLORS.burgundy);
    doc.text('Heaters 3 & 2', bx + bw - 8, by + 109, { align: 'right' });
  }

  // =========================================================================
  // 05. LIVE AWARDS, TRASH TALK & PHOTOS
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col1,
      row3,
      cardW,
      cardH,
      '05. Live Awards, Trash Talk & Photos',
      [
        'Track live On-the-Course Awards, auto Birdie/Snowman/Closeout',
        'alerts, and snap photos from the Board or Scorecard.',
      ],
      'Board Tab'
    );

    // 2 Award mini-cards
    const halfW = (bw - 6) / 2;
    drawRoundedBox(doc, bx, by, halfW, 38, 4, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setText(doc, COLORS.burgundy);
    doc.text('BIRDIE MACHINE', bx + 7, by + 11);
    doc.setFontSize(7.8);
    setText(doc, COLORS.stone900);
    doc.text('Mike Reynolds', bx + 7, by + 23);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    setText(doc, COLORS.stone500);
    doc.text('4 Birdies', bx + 7, by + 33);

    drawRoundedBox(doc, bx + halfW + 6, by, halfW, 38, 4, COLORS.white, COLORS.stone200, 0.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setText(doc, COLORS.amber900);
    doc.text('SANDBAGGER ALERT', bx + halfW + 13, by + 11);
    doc.setFontSize(7.8);
    setText(doc, COLORS.stone900);
    doc.text('Dave Kowalski', bx + halfW + 13, by + 23);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    setText(doc, COLORS.stone500);
    doc.text('-4 Net thru 12', bx + halfW + 13, by + 33);

    // Auto Trash Talk Alert
    drawRoundedBox(doc, bx, by + 44, bw, 23, 4, COLORS.amber50, COLORS.amber200, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    setText(doc, COLORS.amber900);
    doc.text('SNOWMAN • #11', bx + 7, by + 54);
    doc.setFont('helvetica', 'normal');
    setText(doc, COLORS.stone900);
    doc.text('Pat built an 8 on Hole 11. Grab a carrot for the nose!', bx + 7, by + 63);

    // Photo Drop with embedded Sandhills image
    drawRoundedBox(doc, bx, by + 73, bw, 47, 5, COLORS.white, COLORS.stone200, 0.7);
    if (fairwayDataUrl) {
      doc.addImage(fairwayDataUrl, 'JPEG', bx + 6, by + 78, 52, 37);
    } else {
      drawRoundedBox(doc, bx + 6, by + 78, 52, 37, 4, COLORS.creamSoft, COLORS.stone200);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    setText(doc, COLORS.stone900);
    doc.text('Mike Reynolds', bx + 65, by + 89);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone700);
    doc.text('[Hole 7] Dart to 4 feet —', bx + 65, by + 99);
    doc.text('carts ready!', bx + 65, by + 108);

    drawRoundedBox(doc, bx + bw - 34, by + 88, 28, 16, 4, [250, 238, 238]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    setText(doc, COLORS.burgundy);
    doc.text('Drop', bx + bw - 20, by + 98.5, { align: 'center' });
  }

  // =========================================================================
  // 06. SHARE EVENT & FAMILY LINKS
  // =========================================================================
  {
    const { bx, by, bw } = drawCardShell(
      doc,
      col2,
      row3,
      cardW,
      cardH,
      '06. Share Event & Family Links',
      [
        'Tap Share / Join to send golfers a direct Copy Event Link or',
        'share a view-only Family Link for live boards & trip photos.',
      ],
      'Share & Join'
    );

    // Compact Join code bar
    drawRoundedBox(doc, bx, by, bw, 26, 5, COLORS.white, COLORS.stone200, 0.7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, COLORS.stone500);
    doc.text('EVENT JOIN CODE', bx + 10, by + 15.5);
    doc.setFont('courier', 'bold');
    doc.setFontSize(14);
    setText(doc, COLORS.burgundy);
    doc.text(String(joinCode), bx + bw - 10, by + 17, { align: 'right' });

    // Two one-tap share buttons card
    drawRoundedBox(doc, bx, by + 32, bw, 68, 5, COLORS.creamSoft, COLORS.stone200, 0.7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    setText(doc, COLORS.stone700);
    doc.text('Direct Event Link & Family Spectator Link', bx + 9, by + 44);

    drawRoundedBox(doc, bx + 9, by + 50, bw - 18, 20, 5, COLORS.stone900);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    setText(doc, COLORS.white);
    doc.text('Copy Event Link (Golfers)', bx + bw / 2, by + 62.5, { align: 'center' });

    drawRoundedBox(doc, bx + 9, by + 74, bw - 18, 20, 5, COLORS.burgundy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    setText(doc, COLORS.white);
    doc.text('Copy Family Link (View Only)', bx + bw / 2, by + 86.5, { align: 'center' });

    // Footer status strip
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, COLORS.stone500);
    doc.text('Opens straight to event', bx + 2, by + 114);
    doc.setFont('helvetica', 'bold');
    setText(doc, COLORS.emerald800);
    doc.text('Family is Read-Only', bx + bw - 2, by + 114, { align: 'right' });
  }

  // --- CLUBHOUSE FOOTER ---
  const footerY = pageH - 26;
  setDraw(doc, COLORS.stone300);
  doc.setLineWidth(0.6);
  doc.line(marginX, footerY - 10, pageW - marginX, footerY - 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  setText(doc, COLORS.burgundy);
  doc.text('Quick Tip:', marginX, footerY + 2);
  doc.setFont('helvetica', 'normal');
  setText(doc, COLORS.stone700);
  doc.text(
    'One golfer per cart keeps score — attest after 18 to lock (Commish can unlock if needed).',
    marginX + 44,
    footerY + 2
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(8);
  setText(doc, COLORS.stone500);
  doc.text('Heater & Freezer Golf Club', pageW - marginX, footerY + 2, { align: 'right' });

  // Trigger clean file download via Blob URL (works inside sandboxed iframes & mobile)
  const safeSlug = String(eventName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const filename = `${safeSlug || 'sandhills-heater'}-player-guide.pdf`;

  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);

  return filename;
}

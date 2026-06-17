// ---------- Data ----------
const STORAGE_KEY = 'migraine-tracker-episodes';

const SYMPTOMS = [
  'Nausea', 'Vomiting', 'Light sensitivity', 'Sound sensitivity',
  'Aura', 'Dizziness', 'Blurred vision', 'Neck stiffness', 'Fatigue'
];

const TRIGGERS = [
  'Stress', 'Poor sleep', 'Dehydration', 'Skipped meal', 'Alcohol',
  'Caffeine', 'Bright light', 'Weather change', 'Hormonal', 'Screen time', 'Strong smell'
];

function loadEpisodes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveEpisodes(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

let episodes = loadEpisodes();

// ---------- Landing / Navigation ----------
const landing = document.getElementById('landing');
const appView = document.getElementById('app-view');

function goToApp(tab) {
  landing.classList.add('hidden');
  appView.classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
  if (tab === 'history') renderHistory();
  if (tab === 'insights') renderInsights();
  if (tab === 'report') renderReportPreview();
}

function goHome() {
  appView.classList.add('hidden');
  landing.classList.remove('hidden');
}

document.getElementById('landing-log').addEventListener('click', () => goToApp('log'));
document.getElementById('landing-history').addEventListener('click', () => goToApp('history'));
document.getElementById('home-link').addEventListener('click', goHome);

// Start on landing page
appView.classList.add('hidden');

// ---------- Starfield ----------
const starfield = document.getElementById('starfield');
if (starfield) {
  const STAR_COUNT = 70;
  for (let i = 0; i < STAR_COUNT; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 1.8 + 0.6;
    star.style.left = Math.random() * 100 + '%';
    star.style.top = Math.random() * 100 + '%';
    star.style.width = size + 'px';
    star.style.height = size + 'px';
    star.style.animationDuration = (2 + Math.random() * 4) + 's';
    star.style.animationDelay = (Math.random() * 4) + 's';
    starfield.appendChild(star);
  }
}

// ---------- Brain interaction: a flock of tiny brains ----------
const brainStage = document.getElementById('brain-stage');
const brainCanvas = document.getElementById('brain-canvas');
const brainRipples = document.getElementById('brain-ripples');
const landingGlow = document.querySelector('.landing-glow');
const ctx = brainCanvas.getContext('2d');

landing.addEventListener('mousemove', e => {
  if (!landingGlow) return;
  const landingRect = landing.getBoundingClientRect();
  landingGlow.style.left = (e.clientX - landingRect.left) + 'px';
  landingGlow.style.top = (e.clientY - landingRect.top) + 'px';
});

// --- Brain silhouette mask ---
// A real brain-icon outline (anatomical-style: frontal lobe, temporal lobe,
// cerebellum, brain stem, central fissure) is rasterized once into an
// offscreen canvas, and we sample its alpha channel to decide which points
// count as "inside the brain". This guarantees the overall shape actually
// reads as a brain, not just a blob.
const VB_W = 400, VB_H = 340;

const BRAIN_PATHS = [
  // left cerebral hemisphere (frontal lobe at top, temporal lobe bulge below)
  `M198,40
   C160,32 122,42 100,66
   C80,68 62,82 60,104
   C40,110 30,134 42,156
   C28,168 28,194 46,210
   C40,228 50,250 72,256
   C70,276 88,292 110,288
   C118,304 140,308 158,296
   C176,300 192,288 196,272
   C200,200 200,110 198,40 Z`,
  // right cerebral hemisphere (mirrored)
  `M202,40
   C240,32 278,42 300,66
   C320,68 338,82 340,104
   C360,110 370,134 358,156
   C372,168 372,194 354,210
   C360,228 350,250 328,256
   C330,276 312,292 290,288
   C282,304 260,308 242,296
   C224,300 208,288 204,272
   C200,200 200,110 202,40 Z`,
  // cerebellum, left + right lobes near the back-base
  `M118,262 C108,272 106,290 120,300 C134,308 152,302 156,288 C158,274 142,256 118,262 Z`,
  `M282,262 C292,272 294,290 280,300 C266,308 248,302 244,288 C242,274 258,256 282,262 Z`,
  // brain stem
  `M186,288 C190,308 198,322 200,326 C202,322 210,308 214,288 C208,296 192,296 186,288 Z`
];

let brainMaskData = null;

function buildBrainMask() {
  const off = document.createElement('canvas');
  off.width = VB_W;
  off.height = VB_H;
  const octx = off.getContext('2d');
  octx.fillStyle = '#fff';
  BRAIN_PATHS.forEach(d => octx.fill(new Path2D(d)));
  brainMaskData = octx.getImageData(0, 0, VB_W, VB_H).data;
}

function inBrainSilhouette(vbx, vby) {
  if (vbx < 0 || vby < 0 || vbx >= VB_W || vby >= VB_H) return false;
  const idx = (Math.floor(vby) * VB_W + Math.floor(vbx)) * 4;
  return brainMaskData[idx + 3] > 20;
}

buildBrainMask();

// --- Build the flock ---
const PARTICLE_COUNT = 420;
let particles = [];
let stageW = 0, stageH = 0;

function buildParticles() {
  particles = [];
  let attempts = 0;
  while (particles.length < PARTICLE_COUNT && attempts < PARTICLE_COUNT * 60) {
    attempts++;
    const vbx = Math.random() * VB_W;
    const vby = Math.random() * VB_H;
    if (!inBrainSilhouette(vbx, vby)) continue;
    const hx = (vbx / VB_W) * stageW;
    const hy = (vby / VB_H) * stageH;
    particles.push({
      hx, hy,
      x: hx, y: hy,
      vx: 0, vy: 0,
      size: 4 + Math.random() * 4,
      depth: 0.5 + Math.random() * 0.5,
      shape: Math.random() < 0.55 ? 'dot' : 'plus',
      // gentle, continuous drift so the flock never sits perfectly still —
      // smooth sine motion, not the jittery per-frame flicker emoji had
      phase: Math.random() * Math.PI * 2,
      freqX: 0.18 + Math.random() * 0.14,
      freqY: 0.16 + Math.random() * 0.14,
      amp: 2.5 + Math.random() * 2.5
    });
  }
}

function resizeCanvas() {
  const rect = brainStage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  stageW = rect.width;
  stageH = rect.height;
  brainCanvas.width = stageW * dpr;
  brainCanvas.height = stageH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildParticles();
}

window.addEventListener('resize', resizeCanvas);

// --- Mouse tracking relative to the stage ---
let mouseX = null, mouseY = null, mouseActive = false;

brainStage.addEventListener('mousemove', e => {
  const rect = brainStage.getBoundingClientRect();
  mouseX = e.clientX - rect.left;
  mouseY = e.clientY - rect.top;
  mouseActive = true;
});

brainStage.addEventListener('mouseleave', () => {
  mouseActive = false;
  mouseX = null;
  mouseY = null;
});

// Click: scatter the flock outward from the click point + a ripple pulse
brainStage.addEventListener('click', e => {
  const rect = brainStage.getBoundingClientRect();
  const cx = e.clientX - rect.left;
  const cy = e.clientY - rect.top;

  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = cx + 'px';
  ripple.style.top = cy + 'px';
  brainRipples.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove());

  particles.forEach(p => {
    const dx = p.x - cx, dy = p.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const force = Math.max(0, 1 - d / 160) * 9;
    p.vx += (dx / d) * force;
    p.vy += (dy / d) * force;
  });
});

// --- Drift simulation: each particle is a damped spring toward a target
// that itself wanders smoothly (sine-based) around its "home" position.
// That gives constant, fluid, continuous movement — never the per-frame
// flicker the emoji had — while the cursor can still nudge particles aside
// and a click can still scatter them. ---
const FLEE_R = 65;
const SPRING_K = 0.045;
const DAMPING = 0.9;

function stepFlock(t) {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];

    const tx = p.hx + Math.sin(t * p.freqX + p.phase) * p.amp;
    const ty = p.hy + Math.cos(t * p.freqY + p.phase) * p.amp;

    let ax = (tx - p.x) * SPRING_K;
    let ay = (ty - p.y) * SPRING_K;

    // gently displaced by a nearby cursor, like brushing past it
    if (mouseActive && mouseX !== null) {
      const dx = p.x - mouseX, dy = p.y - mouseY;
      const d2 = dx * dx + dy * dy;
      if (d2 < FLEE_R * FLEE_R) {
        const d = Math.sqrt(d2) || 1;
        const force = (FLEE_R - d) / FLEE_R;
        ax += (dx / d) * force * 1.1;
        ay += (dy / d) * force * 1.1;
      }
    }

    p.vx = (p.vx + ax) * DAMPING;
    p.vy = (p.vy + ay) * DAMPING;

    p.x += p.vx;
    p.y += p.vy;
  }
}

// --- Each particle renders as a plain dot or a plus mark, neutral white ---
function drawDot(c, size) {
  c.beginPath();
  c.arc(0, 0, size / 2, 0, Math.PI * 2);
  c.fill();
}

function drawPlus(c, size) {
  const thickness = Math.max(1, size * 0.28);
  c.fillRect(-size / 2, -thickness / 2, size, thickness);
  c.fillRect(-thickness / 2, -size / 2, thickness, size);
}

function renderFlock() {
  ctx.clearRect(0, 0, stageW, stageH);
  particles.forEach(p => {
    const alpha = 0.45 + p.depth * 0.45;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    if (p.shape === 'plus') drawPlus(ctx, p.size); else drawDot(ctx, p.size);
    ctx.restore();
  });
}

function animateBrain(now) {
  stepFlock((now || 0) / 1000);
  renderFlock();
  requestAnimationFrame(animateBrain);
}

resizeCanvas();
animateBrain(0);

// ---------- Editable "New Episode" heading ----------
const LOG_HEADING_KEY = 'migraine-tracker-log-heading';
const logHeading = document.getElementById('log-heading');
const savedHeading = localStorage.getItem(LOG_HEADING_KEY);
if (savedHeading) logHeading.textContent = savedHeading;

logHeading.addEventListener('blur', () => {
  const text = logHeading.textContent.trim() || 'New Episode';
  logHeading.textContent = text;
  localStorage.setItem(LOG_HEADING_KEY, text);
});

logHeading.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    logHeading.blur();
  }
});

// ---------- Tabs ----------
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'history') renderHistory();
    if (btn.dataset.tab === 'insights') renderInsights();
    if (btn.dataset.tab === 'report') renderReportPreview();
  });
});

// ---------- Chips (with an "Other" option + free-text box) ----------
function buildChips(container, options, otherInput) {
  container.innerHTML = '';
  [...options, 'Other'].forEach(opt => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.textContent = opt;
    chip.dataset.value = opt;
    chip.addEventListener('click', () => {
      chip.classList.toggle('selected');
      if (opt === 'Other' && otherInput) {
        otherInput.classList.toggle('hidden', !chip.classList.contains('selected'));
        if (chip.classList.contains('selected')) otherInput.focus();
        else otherInput.value = '';
      }
    });
    container.appendChild(chip);
  });
}

const symptomOtherInput = document.getElementById('symptom-other-text');
const triggerOtherInput = document.getElementById('trigger-other-text');

buildChips(document.getElementById('symptom-chips'), SYMPTOMS, symptomOtherInput);
buildChips(document.getElementById('trigger-chips'), TRIGGERS, triggerOtherInput);

function getSelectedChips(container, otherInput) {
  const values = [...container.querySelectorAll('.chip.selected')].map(c => c.dataset.value);
  return values
    .filter(v => v !== 'Other')
    .concat(
      values.includes('Other') && otherInput && otherInput.value.trim()
        ? [otherInput.value.trim()]
        : []
    );
}

function clearChips(container, otherInput) {
  container.querySelectorAll('.chip.selected').forEach(c => c.classList.remove('selected'));
  if (otherInput) {
    otherInput.value = '';
    otherInput.classList.add('hidden');
  }
}

// ---------- Pain slider ----------
const painInput = document.getElementById('f-pain');
const painValue = document.getElementById('pain-value');
painInput.addEventListener('input', () => painValue.textContent = painInput.value);

// ---------- Form submit ----------
document.getElementById('episode-form').addEventListener('submit', e => {
  e.preventDefault();

  const start = document.getElementById('f-start').value;
  if (!start) return;

  const episode = {
    id: Date.now().toString(36),
    start,
    end: document.getElementById('f-end').value || null,
    pain: Number(painInput.value),
    location: document.getElementById('f-location').value,
    symptoms: getSelectedChips(document.getElementById('symptom-chips'), symptomOtherInput),
    triggers: getSelectedChips(document.getElementById('trigger-chips'), triggerOtherInput),
    medName: document.getElementById('f-med-name').value.trim(),
    medDose: document.getElementById('f-med-dose').value.trim(),
    medEffect: document.getElementById('f-med-effect').value,
    notes: document.getElementById('f-notes').value.trim()
  };

  episodes.push(episode);
  saveEpisodes(episodes);

  e.target.reset();
  painInput.value = 5;
  painValue.textContent = 5;
  clearChips(document.getElementById('symptom-chips'), symptomOtherInput);
  clearChips(document.getElementById('trigger-chips'), triggerOtherInput);

  flashSaved();
});

function flashSaved() {
  const btn = document.querySelector('#episode-form button[type="submit"]');
  const original = btn.textContent;
  btn.textContent = '✓ Saved';
  setTimeout(() => btn.textContent = original, 1200);
}

// ---------- Helpers ----------
function painColor(pain) {
  if (pain <= 3) return 'var(--good)';
  if (pain <= 6) return 'var(--warn)';
  return 'var(--danger)';
}

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function durationLabel(ep) {
  if (!ep.end) return '';
  const ms = new Date(ep.end) - new Date(ep.start);
  if (ms <= 0) return '';
  const hrs = ms / 3600000;
  if (hrs < 1) return Math.round(ms / 60000) + ' min';
  return hrs.toFixed(1) + ' hrs';
}

function sortedEpisodes() {
  return [...episodes].sort((a, b) => new Date(b.start) - new Date(a.start));
}

// ---------- History ----------
function renderHistory() {
  const container = document.getElementById('history-list');
  const list = sortedEpisodes();

  if (list.length === 0) {
    container.innerHTML = '<div class="empty-state">No episodes logged yet.</div>';
    return;
  }

  container.innerHTML = list.map(ep => {
    const tags = [...ep.symptoms, ...ep.triggers].map(t => `<span class="tag">${t}</span>`).join('');
    const med = ep.medName ? `<div class="entry-meta">💊 ${ep.medName}${ep.medDose ? ' · ' + ep.medDose : ''}${ep.medEffect ? ' · ' + ep.medEffect : ''}</div>` : '';
    const dur = durationLabel(ep);
    return `
      <div class="entry" data-id="${ep.id}">
        <button class="entry-delete" data-id="${ep.id}"><span class="x-icon">✕</span><span>Delete</span></button>
        <div class="entry-top">
          <span class="entry-date">${fmtDateTime(ep.start)}</span>
        </div>
        <div class="entry-characteristics">
          <span class="pain-badge" style="background:${painColor(ep.pain)}">${ep.pain}/10</span>
          ${ep.location ? `<span class="tag">${ep.location}</span>` : ''}
          ${dur ? `<span class="tag">${dur}</span>` : ''}
        </div>
        ${tags ? `<div class="entry-tags">${tags}</div>` : ''}
        ${med}
        ${ep.notes ? `<div class="entry-notes">${escapeHtml(ep.notes)}</div>` : ''}
      </div>
    `;
  }).join('');

  container.querySelectorAll('.entry-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      episodes = episodes.filter(e => e.id !== btn.dataset.id);
      saveEpisodes(episodes);
      renderHistory();
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Insights ----------
let chartType = 'bar'; // 'bar' | 'line'

document.querySelectorAll('.chart-toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.chart-toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    chartType = btn.dataset.chartType;
    renderInsights();
  });
});

function renderInsights() {
  const statsGrid = document.getElementById('stats-grid');
  const monthChart = document.getElementById('month-chart');
  const triggerChart = document.getElementById('trigger-chart');
  const symptomChart = document.getElementById('symptom-chart');

  if (episodes.length === 0) {
    statsGrid.innerHTML = '<div class="empty-state">Log some episodes to see insights.</div>';
    monthChart.innerHTML = '';
    triggerChart.innerHTML = '';
    symptomChart.innerHTML = '';
    return;
  }

  const avgPain = (episodes.reduce((s, e) => s + e.pain, 0) / episodes.length).toFixed(1);
  const last30 = episodes.filter(e => (Date.now() - new Date(e.start)) <= 30 * 86400000).length;
  const total = episodes.length;
  const avgDuration = avgDurationLabel(episodes);

  const counts = countBy(episodes, 'triggers');
  const topTrigger = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  statsGrid.innerHTML = `
    <div class="stat"><div class="value">${total}</div><div class="label">Total episodes</div></div>
    <div class="stat"><div class="value">${last30}</div><div class="label">Last 30 days</div></div>
    <div class="stat"><div class="value">${avgPain}</div><div class="label">Avg pain level</div></div>
    <div class="stat"><div class="value">${avgDuration}</div><div class="label">Avg duration</div></div>
    <div class="stat"><div class="value">${topTrigger ? topTrigger[0] : '—'}</div><div class="label">Top trigger</div></div>
  `;

  renderChart(monthChart, monthCounts(episodes), { sortByCount: false });
  renderChart(triggerChart, countBy(episodes, 'triggers'), { sortByCount: true });
  renderChart(symptomChart, countBy(episodes, 'symptoms'), { sortByCount: true });
}

function avgDurationLabel(list) {
  const withDuration = list.filter(ep => ep.end && new Date(ep.end) > new Date(ep.start));
  if (withDuration.length === 0) return '—';
  const totalMs = withDuration.reduce((s, ep) => s + (new Date(ep.end) - new Date(ep.start)), 0);
  const avgMs = totalMs / withDuration.length;
  const hrs = avgMs / 3600000;
  if (hrs < 1) return Math.round(avgMs / 60000) + ' min';
  return hrs.toFixed(1) + ' hrs';
}

function countBy(list, field) {
  const counts = {};
  list.forEach(ep => {
    (ep[field] || []).forEach(v => counts[v] = (counts[v] || 0) + 1);
  });
  return counts;
}

function monthCounts(list) {
  const sorted = [...list].sort((a, b) => new Date(a.start) - new Date(b.start));
  const counts = {};
  sorted.forEach(ep => {
    const d = new Date(ep.start);
    const key = d.toLocaleString(undefined, { month: 'short', year: 'numeric' });
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}

function renderChart(container, counts, { sortByCount }) {
  const entries = sortByCount
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])
    : Object.entries(counts);

  if (entries.length === 0) {
    container.innerHTML = '<div class="empty-state">No data yet.</div>';
    return;
  }

  if (chartType === 'line') {
    renderLineChart(container, entries);
  } else {
    renderBarChart(container, entries);
  }
}

function renderBarChart(container, entries) {
  const max = Math.max(...entries.map(e => e[1]));
  container.innerHTML = entries.map(([label, count]) => `
    <div class="bar-row">
      <div class="bar-label">${label}</div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${(count / max) * 100}%">${count}</div>
      </div>
    </div>
  `).join('');
}

function renderLineChart(container, entries) {
  const W = 560, H = 200, padX = 30, padY = 24;
  const max = Math.max(...entries.map(e => e[1]), 1);
  const n = entries.length;
  const step = n > 1 ? (W - padX * 2) / (n - 1) : 0;

  const points = entries.map(([label, count], i) => {
    const x = padX + step * i;
    const y = H - padY - (count / max) * (H - padY * 2);
    return { x, y, label, count };
  });

  const linePath = points.map((p, i) => (i === 0 ? 'M' : 'L') + p.x + ',' + p.y).join(' ');
  const areaPath = linePath +
    ` L${points[points.length - 1].x},${H - padY} L${points[0].x},${H - padY} Z`;

  const dots = points.map(p => `<circle class="line-chart-dot" cx="${p.x}" cy="${p.y}" r="3.5"></circle>`).join('');
  const values = points.map(p => `<text class="line-chart-value" x="${p.x}" y="${p.y - 10}">${p.count}</text>`).join('');
  const labels = points.map(p => `<text class="line-chart-label" x="${p.x}" y="${H - padY + 16}">${p.label}</text>`).join('');

  container.innerHTML = `
    <svg class="line-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      <path class="line-chart-area" d="${areaPath}"></path>
      <path class="line-chart-path" d="${linePath}"></path>
      ${dots}
      ${values}
      ${labels}
    </svg>
  `;
}

// ---------- Report ----------
const rFrom = document.getElementById('r-from');
const rTo = document.getElementById('r-to');
rFrom.addEventListener('change', renderReportPreview);
rTo.addEventListener('change', renderReportPreview);

function filteredForReport() {
  const from = rFrom.value ? new Date(rFrom.value) : null;
  const to = rTo.value ? new Date(rTo.value + 'T23:59:59') : null;
  return sortedEpisodes().filter(ep => {
    const d = new Date(ep.start);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });
}

function renderReportPreview() {
  const list = filteredForReport();
  const container = document.getElementById('report-preview');

  if (list.length === 0) {
    container.innerHTML = '<div class="empty-state">No episodes in this range.</div>';
    return;
  }

  container.innerHTML = `<h3>${list.length} episode(s)</h3>` + list.map(ep => `
    <div class="report-entry">
      <strong>${fmtDateTime(ep.start)}</strong> — Pain ${ep.pain}/10
      ${ep.location ? ' · ' + ep.location : ''}
      ${durationLabel(ep) ? ' · ' + durationLabel(ep) : ''}<br>
      ${ep.symptoms.length ? 'Symptoms: ' + ep.symptoms.join(', ') + '<br>' : ''}
      ${ep.triggers.length ? 'Triggers: ' + ep.triggers.join(', ') + '<br>' : ''}
      ${ep.medName ? `Medication: ${ep.medName} ${ep.medDose} (${ep.medEffect || 'effect unrecorded'})<br>` : ''}
      ${ep.notes ? 'Notes: ' + escapeHtml(ep.notes) : ''}
    </div>
  `).join('');
}

document.getElementById('r-print').addEventListener('click', () => {
  renderReportPreview();
  window.print();
});

document.getElementById('r-csv').addEventListener('click', () => {
  const list = filteredForReport();
  if (list.length === 0) { alert('No episodes in selected range.'); return; }

  const headers = ['Start', 'End', 'Pain', 'Location', 'Symptoms', 'Triggers', 'Medication', 'Dose', 'Effectiveness', 'Notes'];
  const rows = list.map(ep => [
    ep.start, ep.end || '', ep.pain, ep.location || '',
    ep.symptoms.join('; '), ep.triggers.join('; '),
    ep.medName || '', ep.medDose || '', ep.medEffect || '',
    (ep.notes || '').replace(/\n/g, ' ')
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `migraine-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// ---------- Init ----------
renderHistory();

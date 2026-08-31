'use strict';
/* ==========================================================================
   PART 1 — LATIN SQUARE ENGINE
   Generation, solving, uniqueness verification, difficulty scoring.
   (Mirrors engine.js, verified separately under Node before being placed
   here — see project notes.)
   ========================================================================== */

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const SIZE = 5;

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cloneGrid(grid) {
  return grid.map(row => row.slice());
}

function generateLatinSquare() {
  let grid = [];
  for (let r = 0; r < SIZE; r++) {
    grid.push([]);
    for (let c = 0; c < SIZE; c++) grid[r].push((r + c) % SIZE);
  }
  const symbolMap = shuffle([0, 1, 2, 3, 4]);
  grid = grid.map(row => row.map(v => symbolMap[v]));
  const rowOrder = shuffle([0, 1, 2, 3, 4]);
  grid = rowOrder.map(r => grid[r]);
  const colOrder = shuffle([0, 1, 2, 3, 4]);
  grid = grid.map(row => colOrder.map(c => row[c]));
  return grid;
}

function isValidLatinSquare(grid) {
  for (let i = 0; i < SIZE; i++) {
    const rowSet = new Set(grid[i]);
    const colSet = new Set(grid.map(row => row[i]));
    if (rowSet.size !== SIZE || colSet.size !== SIZE) return false;
  }
  return true;
}

function getCandidates(grid, r, c) {
  const used = new Set();
  for (let i = 0; i < SIZE; i++) {
    if (grid[r][i] !== null) used.add(grid[r][i]);
    if (grid[i][c] !== null) used.add(grid[i][c]);
  }
  const cands = [];
  for (let v = 0; v < SIZE; v++) if (!used.has(v)) cands.push(v);
  return cands;
}

function isCompletable(grid) {
  let best = null;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] === null) {
        const cands = getCandidates(grid, r, c);
        if (cands.length === 0) return false;
        if (!best || cands.length < best.cands.length) {
          best = { r, c, cands };
          if (cands.length === 1) break;
        }
      }
    }
  }
  if (!best) return true;
  for (const v of best.cands) {
    grid[best.r][best.c] = v;
    if (isCompletable(grid)) {
      grid[best.r][best.c] = null;
      return true;
    }
    grid[best.r][best.c] = null;
  }
  return false;
}

function solveTargetCandidates(puzzle, r, c) {
  const basicCands = getCandidates(puzzle, r, c);
  const valid = [];
  for (const cand of basicCands) {
    const test = cloneGrid(puzzle);
    test[r][c] = cand;
    if (isCompletable(test)) valid.push(cand);
  }
  return valid;
}

const DIFFICULTY_LEVELS = ['beginner', 'easy', 'medium', 'hard', 'veryhard'];

const CLUE_RANGES = {
  beginner: [15, 19],
  easy: [12, 16],
  medium: [9, 13],
  hard: [7, 10],
  veryhard: [5, 8],
};

const SCORE_BANDS = [
  { level: 'beginner', min: 0, max: 20 },
  { level: 'easy', min: 21, max: 40 },
  { level: 'medium', min: 41, max: 60 },
  { level: 'hard', min: 61, max: 80 },
  { level: 'veryhard', min: 81, max: Infinity },
];

function classifyScore(score) {
  for (const band of SCORE_BANDS) if (score >= band.min && score <= band.max) return band.level;
  return 'veryhard';
}

function propagationDepthToTarget(puzzle, r, c) {
  const work = cloneGrid(puzzle);
  work[r][c] = null;
  for (let round = 1; round <= 12; round++) {
    const targetCands = getCandidates(work, r, c);
    if (targetCands.length === 1) return round - 1 === 0 ? 1 : round - 1;
    let changed = false;
    const toFill = [];
    for (let rr = 0; rr < SIZE; rr++) {
      for (let cc = 0; cc < SIZE; cc++) {
        if (work[rr][cc] === null && !(rr === r && cc === c)) {
          const cands = getCandidates(work, rr, cc);
          if (cands.length === 1) toFill.push([rr, cc, cands[0]]);
        }
      }
    }
    if (toFill.length === 0) break;
    for (const [rr, cc, v] of toFill) { work[rr][cc] = v; changed = true; }
    if (!changed) break;
  }
  const finalCands = getCandidates(work, r, c);
  if (finalCands.length === 1) return 12;
  return null;
}

function scorePuzzle(puzzle, r, c) {
  let clueCount = 0;
  for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) if (puzzle[rr][cc] !== null) clueCount++;
  const emptyCells = SIZE * SIZE - clueCount;

  const rowUsed = new Set(puzzle[r].filter(v => v !== null));
  const colUsed = new Set(puzzle.map(row => row[c]).filter(v => v !== null));
  const rowOnlyCands = LETTERS.filter((_, i) => !rowUsed.has(i));
  const colOnlyCands = LETTERS.filter((_, i) => !colUsed.has(i));
  const intersection = rowOnlyCands.filter(v => colOnlyCands.includes(v));

  let candidateFactor;
  if (rowOnlyCands.length === 1) candidateFactor = 0;
  else if (colOnlyCands.length === 1) candidateFactor = 8;
  else if (intersection.length === 1) candidateFactor = 18;
  else candidateFactor = 32;

  const clueFactor = Math.max(0, (19 - clueCount) * 2.2);
  const depth = propagationDepthToTarget(puzzle, r, c);
  const deductionDepth = depth === null ? 34 : Math.min(30, depth * 6);
  const targetComplexity = emptyCells * 0.6;
  const score = clueFactor + candidateFactor + deductionDepth + targetComplexity;

  return {
    score: Math.round(score),
    clueCount,
    emptyCells,
    rowOnlySolvable: rowOnlyCands.length === 1,
    colOnlySolvable: colOnlyCands.length === 1,
    intersectionSolvable: intersection.length === 1,
    needsBacktracking: depth === null,
    propagationRounds: depth,
    breakdown: { clueFactor, candidateFactor, deductionDepth, targetComplexity },
  };
}

function buildExplanation(puzzle, r, c, answerLetter) {
  const rowUsed = puzzle[r].filter(v => v !== null).map(v => LETTERS[v]);
  const colUsed = puzzle.map(row => row[c]).filter(v => v !== null).map(v => LETTERS[v]);
  const rowMissing = LETTERS.filter(l => !rowUsed.includes(l));
  const colMissing = LETTERS.filter(l => !colUsed.includes(l));
  let text;
  if (rowMissing.length === 1) {
    text = `Row ${r + 1} already contains ${rowUsed.slice().sort().join(', ')}, so the only letter left for that row is ${answerLetter}.`;
  } else if (colMissing.length === 1) {
    text = `Column ${c + 1} already contains ${colUsed.slice().sort().join(', ')}, so the only letter left for that column is ${answerLetter}.`;
  } else {
    text = `Row ${r + 1} could still take ${rowMissing.slice().sort().join(', ')}, and column ${c + 1} could still take ${colMissing.slice().sort().join(', ')}. `;
    const intersection = rowMissing.filter(l => colMissing.includes(l));
    if (intersection.length === 1) {
      text += `The only letter satisfying both is ${answerLetter}.`;
    } else {
      text += `Working out the letters already fixed elsewhere in the grid narrows this down to ${answerLetter} as the only value consistent with every row and column.`;
    }
  }
  return text;
}

function bandCenter(level) {
  const band = SCORE_BANDS.find(b => b.level === level);
  if (!band) return 0;
  return band.max === Infinity ? band.min + 15 : (band.min + band.max) / 2;
}

function finalizePuzzle(candidate) {
  const { puzzle, solution, target, answer, scoreInfo } = candidate;
  const explanation = buildExplanation(puzzle, target.r, target.c, answer);
  const display = puzzle.map((row, r) => row.map((v, c) => {
    if (r === target.r && c === target.c) return '?';
    return v === null ? null : LETTERS[v];
  }));
  return {
    display,
    target,
    answer,
    difficulty: candidate.difficulty,
    actualDifficulty: candidate.classified,
    score: scoreInfo.score,
    scoreInfo,
    explanation,
    options: shuffle(LETTERS),
  };
}

function createPuzzle(difficulty, maxAttempts = 400) {
  const [minClues, maxClues] = CLUE_RANGES[difficulty];
  let best = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const solution = generateLatinSquare();
    const r = randInt(0, SIZE - 1);
    const c = randInt(0, SIZE - 1);
    const clueCount = randInt(minClues, maxClues);
    const blanksNeeded = SIZE * SIZE - clueCount;

    const otherCells = [];
    for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) if (!(rr === r && cc === c)) otherCells.push([rr, cc]);
    const shuffledCells = shuffle(otherCells);
    const blankSet = new Set([`${r},${c}`]);
    for (let i = 0; i < blanksNeeded - 1 && i < shuffledCells.length; i++) blankSet.add(`${shuffledCells[i][0]},${shuffledCells[i][1]}`);

    const puzzle = cloneGrid(solution);
    for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) if (blankSet.has(`${rr},${cc}`)) puzzle[rr][cc] = null;

    const validValues = solveTargetCandidates(puzzle, r, c);
    if (validValues.length !== 1) continue;
    if (validValues[0] !== solution[r][c]) continue;

    const scoreInfo = scorePuzzle(puzzle, r, c);
    const classified = classifyScore(scoreInfo.score);
    const candidate = { puzzle, solution, target: { r, c }, answer: LETTERS[solution[r][c]], difficulty, scoreInfo, classified };

    if (classified === difficulty) return finalizePuzzle(candidate);
    if (!best || Math.abs(bandCenter(classified) - bandCenter(difficulty)) < Math.abs(bandCenter(best.classified) - bandCenter(difficulty))) {
      best = candidate;
    }
  }
  return finalizePuzzle(best);
}

/* ==========================================================================
   PART 2 — APPLICATION STATE & CONSTANTS
   ========================================================================== */

const DIFFICULTY_META = {
  beginner: { label: 'Beginner', desc: 'Learn the basics', bars: 1 },
  easy: { label: 'Easy', desc: 'Build your confidence', bars: 2 },
  medium: { label: 'Medium', desc: 'Test your deduction', bars: 3 },
  hard: { label: 'Hard', desc: 'Challenge your reasoning', bars: 4 },
  veryhard: { label: 'Very Hard', desc: 'Maximum challenge', bars: 5 },
};

const STORAGE_KEYS = {
  stats: 'dmat_lsq_stats_v1',
  prefs: 'dmat_lsq_prefs_v1',
  totals: 'dmat_lsq_totals_v1',
  progressive: 'dmat_lsq_progressive_v1',
};

const TIME_PER_QUESTION = 180; // seconds, 3 minutes default

const state = {
  mode: null,            // 'practice' | 'test'
  testName: '',          // e.g. '40-Question Test'
  difficultySelection: 'medium', // selection on home screen (may be 'mixed')
  timerEnabled: true,
  questions: [],          // array of puzzle objects for the current run
  currentIndex: 0,
  answers: [],             // per-question: {selected, correct, timeSpent, unanswered}
  timerId: null,
  timeRemaining: TIME_PER_QUESTION,
  questionStartTs: null,
  paused: false,
  submitted: false,
  progressiveActive: false,
  solverOpen: false,
};

/* ==========================================================================
   PART 3 — PERSISTENCE
   ========================================================================== */

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
}

function defaultStats() {
  const s = {};
  DIFFICULTY_LEVELS.forEach(l => { s[l] = { solved: 0, correct: 0, totalTimeMs: 0 }; });
  return s;
}
function getStats() { return loadJSON(STORAGE_KEYS.stats, defaultStats()); }
function saveStats(s) { saveJSON(STORAGE_KEYS.stats, s); }

function recordAnswer(difficulty, wasCorrect, timeMs) {
  const stats = getStats();
  if (!stats[difficulty]) stats[difficulty] = { solved: 0, correct: 0, totalTimeMs: 0 };
  stats[difficulty].solved += 1;
  if (wasCorrect) stats[difficulty].correct += 1;
  stats[difficulty].totalTimeMs += timeMs;
  saveStats(stats);

  const totals = getTotals();
  totals.totalAttempted += 1;
  if (wasCorrect) totals.totalCorrect += 1;
  saveJSON(STORAGE_KEYS.totals, totals);
}

function defaultTotals() { return { bestScore: 0, testsCompleted: 0, totalAttempted: 0, totalCorrect: 0 }; }
function getTotals() { return loadJSON(STORAGE_KEYS.totals, defaultTotals()); }

function getPrefs() { return loadJSON(STORAGE_KEYS.prefs, { difficulty: 'medium', timerOn: true }); }
function savePrefs(p) { saveJSON(STORAGE_KEYS.prefs, p); }

function defaultProgressive() { return { levelIndex: 0, streak: 0, unlockedIndex: 0 }; }
function getProgressive() { return loadJSON(STORAGE_KEYS.progressive, defaultProgressive()); }
function saveProgressive(p) { saveJSON(STORAGE_KEYS.progressive, p); }

/* ==========================================================================
   PART 4 — DOM REFERENCES
   ========================================================================== */

const $ = sel => document.querySelector(sel);
const els = {
  screens: {
    home: $('#screen-home'),
    custom: $('#screen-custom'),
    question: $('#screen-question'),
    results: $('#screen-results'),
    review: $('#screen-review'),
  },
  formCode: $('#formCode'),
  homeBtn: $('#homeBtn'),
  difficultyGrid: $('#difficultyGrid'),
  startPracticeBtn: $('#startPracticeBtn'),
  fortyQBtn: $('#fortyQBtn'),
  quickTestBtn: $('#quickTestBtn'),
  customBtn: $('#customBtn'),
  progressiveBtn: $('#progressiveBtn'),
  statsGrid: $('#statsGrid'),

  customCount: $('#customCount'),
  customDifficulty: $('#customDifficulty'),
  customTimer: $('#customTimer'),
  customCancelBtn: $('#customCancelBtn'),
  customStartBtn: $('#customStartBtn'),

  questionHeading: $('#questionHeading'),
  difficultyPill: $('#difficultyPill'),
  timerDisplay: $('#timerDisplay'),
  pauseBtn: $('#pauseBtn'),
  progressFill: $('#progressFill'),
  progressLabel: $('#progressLabel'),
  gridWrap: $('#gridWrap'),
  latinGrid: $('#latinGrid'),
  gridPaneLabel: $('#gridPaneLabel'),
  solverToggleBtn: $('#solverToggleBtn'),
  solverToggleLabel: $('#solverToggleLabel'),
  solverRecommendBadge: $('#solverRecommendBadge'),
  solverClearBtn: $('#solverClearBtn'),
  solverHint: $('#solverHint'),
  omrRow: $('#omrRow'),
  feedbackPanel: $('#feedbackPanel'),
  feedbackStatus: $('#feedbackStatus'),
  feedbackExplanation: $('#feedbackExplanation'),
  submitBtn: $('#submitBtn'),
  nextBtn: $('#nextBtn'),

  scoreValue: $('#scoreValue'),
  resultsGrid: $('#resultsGrid'),
  reviewBtn: $('#reviewBtn'),
  practiceAgainBtn: $('#practiceAgainBtn'),
  newTestBtn: $('#newTestBtn'),
  resultsHomeBtn: $('#resultsHomeBtn'),

  reviewList: $('#reviewList'),
  reviewBackBtn: $('#reviewBackBtn'),

  levelUpToast: $('#levelUpToast'),
  levelUpBody: $('#levelUpBody'),
};

function showScreen(name) {
  Object.entries(els.screens).forEach(([key, el]) => el.classList.toggle('active', key === name));
  window.scrollTo(0, 0);
}

/* ==========================================================================
   PART 5 — HOME SCREEN RENDERING
   ========================================================================== */

function renderDifficultySelector() {
  const prefs = getPrefs();
  state.difficultySelection = prefs.difficulty || 'medium';
  const progressive = getProgressive();
  const unlockedIndex = progressive.unlockedIndex;

  els.difficultyGrid.innerHTML = '';
  const allOptions = [...DIFFICULTY_LEVELS, 'mixed'];

  allOptions.forEach(level => {
    const meta = level === 'mixed'
      ? { label: 'Mixed', desc: 'All levels, blended', bars: 0 }
      : DIFFICULTY_META[level];
    const locked = level !== 'mixed' && DIFFICULTY_LEVELS.indexOf(level) > unlockedIndex;

    const btn = document.createElement('button');
    btn.className = 'difficulty-option';
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(level === state.difficultySelection));
    btn.dataset.level = level;
    if (locked) btn.title = 'Unlock this level in Progressive Mode';

    let barsHtml = '';
    if (meta.bars > 0) {
      barsHtml = '<div class="difficulty-bars">' +
        [1, 2, 3, 4, 5].map(i => `<span class="difficulty-bar ${i <= meta.bars ? 'filled' : ''}"></span>`).join('') +
        '</div>';
    }

    btn.innerHTML = `
      <div class="difficulty-option-head">
        <span class="difficulty-dot" aria-hidden="true"></span>
        <span class="difficulty-name">${meta.label}${locked ? ' 🔒' : ''}</span>
        ${barsHtml}
      </div>
      <p class="difficulty-desc">${meta.desc}</p>
    `;
    if (locked) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
    } else {
      btn.addEventListener('click', () => {
        state.difficultySelection = level;
        const prefsNow = getPrefs();
        prefsNow.difficulty = level;
        savePrefs(prefsNow);
        renderDifficultySelector();
      });
    }
    els.difficultyGrid.appendChild(btn);
  });
}

function fmtTime(ms) {
  if (!ms || ms <= 0) return '00:00';
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function fmtSeconds(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderStats() {
  const stats = getStats();
  els.statsGrid.innerHTML = '';
  DIFFICULTY_LEVELS.forEach(level => {
    const s = stats[level] || { solved: 0, correct: 0, totalTimeMs: 0 };
    const accuracy = s.solved > 0 ? Math.round((s.correct / s.solved) * 100) : 0;
    const avgTime = s.solved > 0 ? s.totalTimeMs / s.solved : 0;
    const block = document.createElement('div');
    block.className = 'stat-block';
    block.innerHTML = `
      <p class="stat-block-title">${DIFFICULTY_META[level].label}</p>
      <div class="stat-row"><span>Accuracy</span><strong>${s.solved ? accuracy + '%' : '—'}</strong></div>
      <div class="stat-row"><span>Avg. Time</span><strong>${s.solved ? fmtTime(avgTime) : '—'}</strong></div>
      <div class="stat-row"><span>Solved</span><strong>${s.solved}</strong></div>
    `;
    els.statsGrid.appendChild(block);
  });
}

function updateFormCode() {
  const totals = getTotals();
  els.formCode.textContent = `FORM No. LSQ-${String(totals.testsCompleted + 1).padStart(3, '0')}`;
}

/* ==========================================================================
   PART 6 — QUESTION SET BUILDING
   ========================================================================== */

function mixedDifficultySequence(count) {
  // balanced distribution across the 5 levels, in ascending order of
  // difficulty (as requested: earlier blocks easier, later blocks harder)
  const seq = [];
  const per = Math.floor(count / 5);
  let remainder = count - per * 5;
  DIFFICULTY_LEVELS.forEach(level => {
    let n = per;
    if (remainder > 0) { n += 1; remainder -= 1; }
    for (let i = 0; i < n; i++) seq.push(level);
  });
  return seq;
}

function fortyQuestionSequence() {
  const counts = { beginner: 5, easy: 7, medium: 10, hard: 10, veryhard: 8 };
  const seq = [];
  DIFFICULTY_LEVELS.forEach(level => { for (let i = 0; i < counts[level]; i++) seq.push(level); });
  return seq;
}

function buildQuestionSequence(difficultySelection, count) {
  if (difficultySelection === 'mixed') return mixedDifficultySequence(count);
  const seq = [];
  for (let i = 0; i < count; i++) seq.push(difficultySelection);
  return seq;
}

function generateQuestionSet(sequence) {
  return sequence.map(level => createPuzzle(level));
}

/* ==========================================================================
   PART 7 — RUN LIFECYCLE
   ========================================================================== */

function startRun({ mode, testName, sequence, timerEnabled }) {
  state.mode = mode;
  state.testName = testName;
  state.timerEnabled = timerEnabled;
  state.questions = generateQuestionSet(sequence);
  state.currentIndex = 0;
  state.answers = new Array(state.questions.length).fill(null);
  state.progressiveActive = mode === 'progressive';
  showScreen('question');
  renderQuestion();
}

function startPracticeSingle(difficulty) {
  // "Unlimited random questions" practice mode: generate one at a time,
  // looping indefinitely. We model this as a growing sequence.
  startRun({
    mode: 'practice',
    testName: 'Practice',
    sequence: [difficulty === 'mixed' ? mixedDifficultySequence(5)[0] : difficulty],
    timerEnabled: getPrefs().timerOn !== false,
  });
}

function currentQuestion() { return state.questions[state.currentIndex]; }

/* ==========================================================================
   PART 8 — QUESTION RENDERING
   ========================================================================== */

function renderQuestion() {
  const q = currentQuestion();
  state.submitted = false;
  state.timeRemaining = TIME_PER_QUESTION;
  state.questionStartTs = Date.now();
  state.paused = false;

  els.questionHeading.textContent = `Question ${String(state.currentIndex + 1).padStart(2, '0')}`;
  els.difficultyPill.textContent = `Difficulty: ${DIFFICULTY_META[q.difficulty].label.toUpperCase()}`;

  const total = state.questions.length;
  const pct = Math.round(((state.currentIndex) / total) * 100);
  els.progressFill.style.width = `${pct}%`;
  els.progressLabel.textContent = `Question ${state.currentIndex + 1} of ${total}`;

  q.selectedLetter = null;
  q._revealState = null;
  // fresh scratch grid for the full-table solver: given clues pre-filled,
  // every blank (including the target) starts empty for the user to fill in
  q.solverValues = q.display.map(row => row.slice().map(v => (v === '?' ? null : v)));

  renderOptions(q, null);

  els.feedbackPanel.hidden = true;
  els.submitBtn.hidden = false;
  els.submitBtn.disabled = true;
  els.nextBtn.hidden = true;

  els.pauseBtn.hidden = !state.timerEnabled;
  els.timerDisplay.hidden = !state.timerEnabled;
  if (state.timerEnabled) startTimer(); else stopTimer();

  // Suggest the full-table solver more visibly on the harder tiers, but
  // leave it available (and its open/closed state persistent) on every
  // difficulty since any square can occasionally be fiddly by eye.
  const recommend = q.difficulty === 'hard' || q.difficulty === 'veryhard';
  els.solverRecommendBadge.hidden = !recommend;
  updateSolverToggleUI();
  renderGrid(q, null);
}

/* ---------------------------------------------------------------------
   Single grid, two modes:
   - Read-only "Puzzle" view (default): exactly as printed, with the
     target showing "?".
   - Editable "working grid" view (toggled on via the button below):
     a clone of the same puzzle where every blank, including the target,
     is a fillable box. Solving the target cell here automatically
     selects that answer in the option bubbles.
   Submitting reveals the answer in whichever view is currently showing.
   --------------------------------------------------------------------- */

function renderGrid(q, revealState) {
  const solverMode = state.solverOpen;
  els.latinGrid.classList.toggle('solver-grid', solverMode);
  els.latinGrid.innerHTML = '';

  const conflicts = (solverMode && !revealState) ? computeConflictCells(q.solverValues) : new Set();

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cellVal = q.display[r][c];
      const isTarget = r === q.target.r && c === q.target.c;
      const isGiven = cellVal !== null && cellVal !== '?';

      if (isGiven) {
        const cell = document.createElement('div');
        cell.setAttribute('role', 'cell');
        cell.className = solverMode ? 'grid-cell solver-cell solver-given' : 'grid-cell';
        cell.textContent = cellVal;
        els.latinGrid.appendChild(cell);
        continue;
      }

      if (!solverMode) {
        // plain read-only puzzle cell (blank, or the "?" target)
        const cell = document.createElement('div');
        cell.setAttribute('role', 'cell');
        cell.className = 'grid-cell';
        if (isTarget) {
          cell.classList.add('cell-target');
          if (revealState) {
            cell.classList.add('cell-revealed');
            if (!revealState.wasCorrect) cell.classList.add('wrong-target');
            cell.innerHTML = `<span class="qmark">${q.answer}</span>`;
          } else {
            cell.innerHTML = `<span class="qmark">?</span>`;
          }
        } else {
          cell.classList.add('cell-empty');
        }
        els.latinGrid.appendChild(cell);
        continue;
      }

      // editable working-grid cell
      const input = document.createElement('input');
      input.setAttribute('role', 'cell');
      input.className = 'grid-cell solver-cell';
      input.type = 'text';
      input.maxLength = 1;
      // Defensive attributes: a grid of adjacent single-character inputs
      // can otherwise get mistaken by the browser for a "verification
      // code" field group and have its autofill heuristics try to spread
      // a value across neighbouring boxes. These opt every cell out of
      // that behaviour individually.
      input.autocomplete = 'off';
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('autocapitalize', 'characters');
      input.spellcheck = false;
      input.setAttribute('inputmode', 'text');
      input.setAttribute('data-lpignore', 'true');
      input.setAttribute('data-1p-ignore', 'true');
      input.name = `lsq-cell-r${r}c${c}-${Math.random().toString(36).slice(2, 7)}`;
      input.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}${isTarget ? ' (target cell)' : ''}`);
      input.dataset.r = String(r);
      input.dataset.c = String(c);
      if (isTarget) input.classList.add('solver-target-cell');

      if (revealState) {
        input.disabled = true;
        input.value = isTarget ? q.answer : (q.solverValues[r][c] || '');
        if (isTarget) input.classList.add(revealState.wasCorrect ? 'solver-correct-fill' : 'solver-wrong-fill');
      } else {
        input.value = q.solverValues[r][c] || '';
        if (conflicts.has(`${r},${c}`)) input.classList.add('solver-conflict');
      }

      els.latinGrid.appendChild(input);
    }
  }
}

function renderOptions(q, revealState) {
  els.omrRow.innerHTML = '';
  q.options.forEach(letter => {
    const btn = document.createElement('button');
    btn.className = 'omr-bubble';
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(q.selectedLetter === letter));
    btn.setAttribute('aria-label', `Answer ${letter}`);
    btn.textContent = letter;

    if (revealState) {
      btn.disabled = true;
      if (letter === q.answer) btn.classList.add('correct-choice');
      else if (letter === revealState.selected) btn.classList.add('wrong-choice');
    } else {
      btn.addEventListener('click', () => selectAnswer(q, letter));
    }
    els.omrRow.appendChild(btn);
  });
}

// Central place for "the user has chosen letter X as their answer" — used
// by both the OMR bubbles and the full-table solver's target cell, so the
// two stay in sync no matter which one the user works from.
function selectAnswer(q, letter) {
  q.selectedLetter = letter;
  renderOptions(q, null);
  els.submitBtn.disabled = false;
  syncSolverTargetDisplay(q);
}

function updateSolverToggleUI() {
  els.solverToggleBtn.setAttribute('aria-pressed', String(state.solverOpen));
  els.solverToggleLabel.textContent = state.solverOpen
    ? 'Back to puzzle view'
    : "Difficult? Let's solve the full table";
  els.gridPaneLabel.textContent = state.solverOpen ? 'Your working grid' : 'Puzzle';
  els.solverClearBtn.hidden = !state.solverOpen || state.submitted;
  els.solverHint.hidden = !state.solverOpen;
}

els.solverToggleBtn.addEventListener('click', () => {
  state.solverOpen = !state.solverOpen;
  updateSolverToggleUI();
  renderGrid(currentQuestion(), currentQuestion()._revealState);
});

els.solverClearBtn.addEventListener('click', () => {
  const q = currentQuestion();
  if (state.submitted) return;
  q.solverValues = q.display.map(row => row.slice().map(v => (v === '?' ? null : v)));
  renderGrid(q, null);
});

function computeConflictCells(valuesGrid) {
  const conflicts = new Set();
  for (let r = 0; r < SIZE; r++) {
    const seen = new Map();
    for (let c = 0; c < SIZE; c++) {
      const v = valuesGrid[r][c];
      if (!v) continue;
      if (seen.has(v)) { conflicts.add(`${r},${c}`); conflicts.add(`${r},${seen.get(v)}`); }
      else seen.set(v, c);
    }
  }
  for (let c = 0; c < SIZE; c++) {
    const seen = new Map();
    for (let r = 0; r < SIZE; r++) {
      const v = valuesGrid[r][c];
      if (!v) continue;
      if (seen.has(v)) { conflicts.add(`${r},${c}`); conflicts.add(`${seen.get(v)},${c}`); }
      else seen.set(v, r);
    }
  }
  return conflicts;
}

// Event delegation: ONE listener on the grid container itself, rather
// than one per cell. This is both more efficient and immune to any
// stale-closure risk — the row/column always come straight off the
// exact element that fired the event, never a captured variable.
els.latinGrid.addEventListener('input', (e) => {
  const input = e.target;
  if (!input || input.tagName !== 'INPUT' || !input.classList.contains('solver-cell')) return;
  if (state.submitted || !state.solverOpen) return;
  const r = Number(input.dataset.r);
  const c = Number(input.dataset.c);
  handleSolverInput(currentQuestion(), r, c, input);
});

function handleSolverInput(q, r, c, input) {
  let val = input.value.toUpperCase().replace(/[^A-E]/g, '').slice(0, 1);
  input.value = val;
  q.solverValues[r][c] = val || null;

  const conflicts = computeConflictCells(q.solverValues);
  els.latinGrid.querySelectorAll('.solver-cell:not(.solver-given)').forEach(cell => {
    const rr = Number(cell.dataset.r), cc = Number(cell.dataset.c);
    cell.classList.toggle('solver-conflict', conflicts.has(`${rr},${cc}`));
  });

  const isTarget = r === q.target.r && c === q.target.c;
  if (isTarget && val && !conflicts.has(`${r},${c}`)) {
    selectAnswer(q, val);
  }
}

// Keeps the working grid's target cell showing whatever letter is
// currently selected (e.g. if the user picks an OMR bubble directly
// instead of typing into the working grid).
function syncSolverTargetDisplay(q) {
  if (!state.solverOpen || state.submitted) return;
  const targetInput = els.latinGrid.querySelector(
    `input[data-r="${q.target.r}"][data-c="${q.target.c}"]`
  );
  if (targetInput && targetInput.value !== (q.selectedLetter || '')) {
    targetInput.value = q.selectedLetter || '';
    q.solverValues[q.target.r][q.target.c] = q.selectedLetter || null;
    const conflicts = computeConflictCells(q.solverValues);
    targetInput.classList.toggle('solver-conflict', conflicts.has(`${q.target.r},${q.target.c}`));
  }
}

/* ==========================================================================
   PART 9 — TIMER
   ========================================================================== */

function startTimer() {
  stopTimer();
  updateTimerDisplay();
  state.timerId = setInterval(() => {
    if (state.paused) return;
    state.timeRemaining -= 1;
    if (state.timeRemaining <= 0) {
      state.timeRemaining = 0;
      updateTimerDisplay();
      stopTimer();
      handleTimeout();
      return;
    }
    updateTimerDisplay();
  }, 1000);
}
function stopTimer() {
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
}
function updateTimerDisplay() {
  els.timerDisplay.textContent = `⏱ ${fmtSeconds(state.timeRemaining)}`;
  els.timerDisplay.classList.toggle('timer-low', state.timeRemaining <= 20);
}
els.pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  els.pauseBtn.textContent = state.paused ? '▶' : '⏸';
  els.pauseBtn.setAttribute('aria-label', state.paused ? 'Resume timer' : 'Pause timer');
});

function handleTimeout() {
  if (state.submitted) return;
  submitAnswer(true);
}

/* ==========================================================================
   PART 10 — SUBMIT / SCORE / NEXT
   ========================================================================== */

els.submitBtn.addEventListener('click', () => submitAnswer(false));
els.nextBtn.addEventListener('click', () => advanceQuestion());

function submitAnswer(timedOut) {
  if (state.submitted) return;
  state.submitted = true;
  stopTimer();

  const q = currentQuestion();
  const timeSpentMs = Date.now() - state.questionStartTs;
  const selected = timedOut ? null : q.selectedLetter;
  const wasCorrect = !timedOut && selected === q.answer;

  state.answers[state.currentIndex] = {
    difficulty: q.difficulty,
    selected,
    correct: q.answer,
    wasCorrect,
    unanswered: timedOut || selected === null,
    timeMs: timeSpentMs,
    puzzle: q,
  };

  recordAnswer(q.difficulty, wasCorrect, timeSpentMs);
  if (state.progressiveActive) handleProgressiveResult(wasCorrect);

  const revealState = { wasCorrect, selected };
  q._revealState = revealState;
  renderGrid(q, revealState);
  renderOptions(q, revealState);

  els.feedbackPanel.hidden = false;
  els.feedbackPanel.classList.toggle('is-wrong', !wasCorrect);
  if (timedOut) {
    els.feedbackStatus.textContent = "Time's up — marked unanswered.";
  } else {
    els.feedbackStatus.textContent = wasCorrect ? 'Correct!' : 'Incorrect.';
  }
  els.feedbackExplanation.textContent = `Correct answer: ${q.answer}. ${q.explanation}`;

  els.submitBtn.hidden = true;
  els.nextBtn.hidden = false;
  els.solverClearBtn.hidden = true;
  els.nextBtn.focus();
}

function advanceQuestion() {
  const isPracticeInfinite = state.mode === 'practice';

  if (isPracticeInfinite) {
    // Practice mode is unlimited: generate one more question on the fly.
    const level = state.difficultySelection === 'mixed'
      ? mixedDifficultySequence(5)[randInt(0, 4)]
      : state.difficultySelection;
    state.questions.push(createPuzzle(level));
    state.answers.push(null);
    state.currentIndex += 1;
    renderQuestion();
    return;
  }

  if (state.currentIndex + 1 < state.questions.length) {
    state.currentIndex += 1;
    renderQuestion();
  } else {
    finishRun();
  }
}

/* ==========================================================================
   PART 11 — PROGRESSIVE MODE
   ========================================================================== */

function handleProgressiveResult(wasCorrect) {
  const p = getProgressive();
  if (wasCorrect) {
    p.streak += 1;
    if (p.streak >= 3 && p.levelIndex < DIFFICULTY_LEVELS.length - 1) {
      p.levelIndex += 1;
      p.streak = 0;
      if (p.levelIndex > p.unlockedIndex) p.unlockedIndex = p.levelIndex;
      showLevelUpToast(DIFFICULTY_META[DIFFICULTY_LEVELS[p.levelIndex]].label);
    }
  } else {
    p.streak = 0;
    if (p.levelIndex > 0) p.levelIndex -= 1;
  }
  saveProgressive(p);

  // queue the next question at the (possibly updated) level if we're mid-run
  if (state.mode === 'progressive' && state.currentIndex + 1 >= state.questions.length) {
    state.questions.push(createPuzzle(DIFFICULTY_LEVELS[p.levelIndex]));
    state.answers.push(null);
  }
}

function showLevelUpToast(levelLabel) {
  els.levelUpBody.textContent = `You've unlocked ${levelLabel} difficulty.`;
  els.levelUpToast.hidden = false;
  clearTimeout(showLevelUpToast._t);
  showLevelUpToast._t = setTimeout(() => { els.levelUpToast.hidden = true; }, 3200);
}

function startProgressiveRun() {
  const p = getProgressive();
  const startLevel = DIFFICULTY_LEVELS[p.levelIndex];
  startRun({
    mode: 'progressive',
    testName: 'Progressive Mode',
    sequence: [startLevel],
    timerEnabled: getPrefs().timerOn !== false,
  });
}

/* ==========================================================================
   PART 12 — RESULTS
   ========================================================================== */

function finishRun() {
  stopTimer();
  const answered = state.answers.filter(Boolean);
  const correct = answered.filter(a => a.wasCorrect).length;
  const incorrect = answered.filter(a => !a.wasCorrect && !a.unanswered).length;
  const unanswered = answered.filter(a => a.unanswered).length;
  const total = state.questions.length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const avgTimeMs = answered.length ? answered.reduce((sum, a) => sum + a.timeMs, 0) / answered.length : 0;

  if (state.mode === 'test' || state.mode === 'progressive') {
    const totals = getTotals();
    totals.testsCompleted += 1;
    if (correct > totals.bestScore) totals.bestScore = correct;
    saveJSON(STORAGE_KEYS.totals, totals);
  }

  els.scoreValue.textContent = `${correct} / ${total}`;
  els.resultsGrid.innerHTML = '';
  const rows = [
    ['Accuracy', `${accuracy}%`],
    ['Correct', correct],
    ['Incorrect', incorrect],
    ['Unanswered', unanswered],
    ['Average Time', fmtTime(avgTimeMs)],
  ];
  rows.forEach(([label, value]) => {
    const block = document.createElement('div');
    block.className = 'stat-block';
    block.innerHTML = `<p class="stat-block-title">${label}</p><p class="stat-value">${value}</p>`;
    els.resultsGrid.appendChild(block);
  });

  showScreen('results');
  renderStats();
  updateFormCode();
}

/* ==========================================================================
   PART 13 — REVIEW
   ========================================================================== */

function renderReview() {
  els.reviewList.innerHTML = '';
  state.answers.forEach((a, idx) => {
    if (!a) return;
    const q = a.puzzle;
    const item = document.createElement('div');
    item.className = 'review-item';

    const miniGrid = document.createElement('div');
    miniGrid.className = 'review-mini-grid';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'review-mini-cell';
        const isTarget = r === q.target.r && c === q.target.c;
        if (isTarget) { cell.classList.add('mini-target'); cell.textContent = q.answer; }
        else cell.textContent = q.display[r][c] || '';
        miniGrid.appendChild(cell);
      }
    }

    const meta = document.createElement('div');
    meta.className = 'review-meta';
    const statusClass = a.unanswered ? 'unanswered' : (a.wasCorrect ? 'correct' : 'incorrect');
    const statusText = a.unanswered ? 'Unanswered' : (a.wasCorrect ? 'Correct' : 'Incorrect');
    meta.innerHTML = `
      <span class="review-status ${statusClass}">${statusText}</span>
      <p class="review-line"><strong>Question ${idx + 1}</strong> · ${DIFFICULTY_META[q.difficulty].label}</p>
      <p class="review-line">Your answer: <strong>${a.selected || '—'}</strong> &nbsp; Correct answer: <strong>${q.answer}</strong></p>
      <p class="review-explanation">${q.explanation}</p>
    `;

    item.appendChild(miniGrid);
    item.appendChild(meta);
    els.reviewList.appendChild(item);
  });
  showScreen('review');
}

/* ==========================================================================
   PART 14 — EVENT WIRING
   ========================================================================== */

els.homeBtn.addEventListener('click', goHome);
els.resultsHomeBtn.addEventListener('click', goHome);

function goHome() {
  stopTimer();
  renderDifficultySelector();
  renderStats();
  updateFormCode();
  showScreen('home');
}

els.startPracticeBtn.addEventListener('click', () => {
  startPracticeSingle(state.difficultySelection);
});

els.fortyQBtn.addEventListener('click', () => {
  startRun({ mode: 'test', testName: '40-Question Test', sequence: fortyQuestionSequence(), timerEnabled: true });
});

els.quickTestBtn.addEventListener('click', () => {
  startRun({ mode: 'test', testName: 'Quick Test', sequence: mixedDifficultySequence(10), timerEnabled: true });
});

els.progressiveBtn.addEventListener('click', () => {
  startProgressiveRun();
});

els.customBtn.addEventListener('click', () => {
  const prefs = getPrefs();
  els.customDifficulty.value = state.difficultySelection || prefs.difficulty || 'medium';
  els.customTimer.setAttribute('aria-checked', String(prefs.timerOn !== false));
  showScreen('custom');
});
els.customCancelBtn.addEventListener('click', goHome);
els.customTimer.addEventListener('click', () => {
  const on = els.customTimer.getAttribute('aria-checked') === 'true';
  els.customTimer.setAttribute('aria-checked', String(!on));
});
els.customStartBtn.addEventListener('click', () => {
  const count = parseInt(els.customCount.value, 10);
  const difficulty = els.customDifficulty.value;
  const timerOn = els.customTimer.getAttribute('aria-checked') === 'true';
  const prefs = getPrefs();
  prefs.timerOn = timerOn;
  prefs.difficulty = difficulty;
  savePrefs(prefs);
  startRun({
    mode: 'test',
    testName: 'Custom Practice',
    sequence: buildQuestionSequence(difficulty, count),
    timerEnabled: timerOn,
  });
});

els.reviewBtn.addEventListener('click', renderReview);
els.reviewBackBtn.addEventListener('click', () => showScreen('results'));

els.practiceAgainBtn.addEventListener('click', () => {
  startPracticeSingle(state.difficultySelection);
});
els.newTestBtn.addEventListener('click', () => {
  const seq = state.mode === 'test' && state.testName === '40-Question Test'
    ? fortyQuestionSequence()
    : buildQuestionSequence(state.difficultySelection, state.questions.length || 10);
  startRun({ mode: 'test', testName: state.testName || 'New Test', sequence: seq, timerEnabled: state.timerEnabled });
});

// keyboard support for OMR bubbles (arrow-key navigation within the group)
els.omrRow.addEventListener('keydown', e => {
  if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
  const buttons = Array.from(els.omrRow.querySelectorAll('.omr-bubble:not(:disabled)'));
  const idx = buttons.indexOf(document.activeElement);
  if (idx === -1) return;
  const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % buttons.length : (idx - 1 + buttons.length) % buttons.length;
  buttons[nextIdx].focus();
});

/* ==========================================================================
   PART 15 — INIT
   ========================================================================== */

function init() {
  const prefs = getPrefs();
  state.difficultySelection = prefs.difficulty || 'medium';
  state.timerEnabled = prefs.timerOn !== false;
  renderDifficultySelector();
  renderStats();
  updateFormCode();
  showScreen('home');
}

init();

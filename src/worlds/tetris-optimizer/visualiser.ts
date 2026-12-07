import { TO_FIXTURES, pieceHue } from '@/lib/data/tetris-optimizer/fixtures';
import {
  createTraceSession,
  describeTraceFrame,
  formatStoppedLabel,
  pumpTraceChunk,
  translatedCellsForPiece,
  validateTetrominoInput,
  type TraceFrame,
  type TraceSession,
} from '@/lib/data/tetris-optimizer/visualiser-helpers';
import type { Piece } from '@/lib/algorithms/tetris';

export function mountTetrisVisualiser(root: HTMLElement): () => void {
  const fixtureSelect = root.querySelector<HTMLSelectElement>('[data-to-fixture]');
  const capSelect = root.querySelector<HTMLSelectElement>('[data-to-cap]');
  const speedSelect = root.querySelector<HTMLSelectElement>('[data-to-speed]');
  const textarea = root.querySelector<HTMLTextAreaElement>('[data-to-input]');
  const errorBox = root.querySelector<HTMLElement>('[data-to-error]');
  const errorCodeEl = root.querySelector<HTMLElement>('[data-to-error-code]');
  const errorMsgEl = root.querySelector<HTMLElement>('[data-to-error-msg]');

  const backBtn = root.querySelector<HTMLButtonElement>('[data-to-back]');
  const stepBtn = root.querySelector<HTMLButtonElement>('[data-to-step]');
  const runBtn = root.querySelector<HTMLButtonElement>('[data-to-run]');
  const applyBtn = root.querySelector<HTMLButtonElement>('[data-to-apply]');

  const badgeEl = root.querySelector<HTMLElement>('[data-to-badge]');
  const boardStage = root.querySelector<HTMLElement>('[data-to-stage]');
  const boardGrid = root.querySelector<HTMLElement>('[data-to-board]');
  const stopBanner = root.querySelector<HTMLElement>('[data-to-stop-banner]');
  const stopText = root.querySelector<HTMLElement>('[data-to-stop-text]');

  const triesEl = root.querySelector<HTMLElement>('[data-to-stat="tries"]');
  const placementsEl = root.querySelector<HTMLElement>('[data-to-stat="placements"]');
  const backtracksEl = root.querySelector<HTMLElement>('[data-to-stat="backtracks"]');
  const sizeEl = root.querySelector<HTMLElement>('[data-to-stat="size"]');

  const depthTextEl = root.querySelector<HTMLElement>('[data-to-depth-text]');
  const depthBarEl = root.querySelector<HTMLElement>('[data-to-depth-bar]');
  const queueEl = root.querySelector<HTMLElement>('[data-to-queue]');
  const liveRegion = root.querySelector<HTMLElement>('[data-to-live]');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let session: TraceSession | null = null;
  let pieces: Piece[] = [];
  let frameCursor = 0;
  let running = false;
  let rafOrTimer: number | null = null;
  let stepsPerTick = 5;
  let maxSteps = 1000;
  let destroyed = false;

  const stopRun = () => {
    running = false;
    if (rafOrTimer !== null) {
      window.clearTimeout(rafOrTimer);
      rafOrTimer = null;
    }
    if (runBtn) {
      runBtn.setAttribute('aria-pressed', 'false');
      runBtn.textContent = '▶ Run';
    }
  };

  const currentFrame = (): TraceFrame | null => {
    if (!session) return null;
    return session.frames[frameCursor] ?? null;
  };

  const renderQueue = (frame: TraceFrame | null) => {
    if (!queueEl || !depthBarEl) return;

    const barFrag = document.createDocumentFragment();
    const qFrag = document.createDocumentFragment();

    const activeLabel = frame?.activePiece ?? null;
    const placedCount = frame?.depth ?? 0;

    pieces.forEach((p, idx) => {
      const seg = document.createElement('span');
      seg.className = 'to-depth__seg';
      const isPlaced = idx < placedCount || frame?.eventType === 'done';
      const isActive = p.label === activeLabel;
      if (isPlaced) {
        seg.classList.add('is-placed');
        seg.style.background = pieceHue(p.label);
      } else if (isActive) {
        seg.classList.add('is-active');
      }
      barFrag.appendChild(seg);

      const chip = document.createElement('div');
      chip.className = 'to-queue-piece';
      if (isPlaced) chip.classList.add('is-placed');
      if (isActive) chip.classList.add('is-active');

      const mini = document.createElement('div');
      mini.className = 'to-queue-mini';
      let maxX = 0;
      let maxY = 0;
      for (const c of p.cells) {
        if (c.x > maxX) maxX = c.x;
        if (c.y > maxY) maxY = c.y;
      }
      mini.style.gridTemplateColumns = `repeat(${maxX + 1}, 6px)`;
      const occ = new Set(p.cells.map((c) => `${c.x},${c.y}`));
      const hue = pieceHue(p.label);
      for (let y = 0; y <= maxY; y++) {
        for (let x = 0; x <= maxX; x++) {
          const cell = document.createElement('span');
          cell.className = 'to-queue-mini__cell';
          if (occ.has(`${x},${y}`)) cell.style.background = hue;
          mini.appendChild(cell);
        }
      }

      const labelSpan = document.createElement('span');
      labelSpan.textContent = p.label;
      chip.append(mini, labelSpan);
      qFrag.appendChild(chip);
    });

    depthBarEl.replaceChildren(barFrag);
    queueEl.replaceChildren(qFrag);
    if (depthTextEl) {
      const shownDepth = frame?.eventType === 'done' ? pieces.length : placedCount;
      depthTextEl.textContent = `${shownDepth} / ${pieces.length} PLACED`;
    }
  };

  const renderBoard = (frame: TraceFrame | null) => {
    if (!boardGrid || !frame) return;
    const size = Math.max(1, frame.size);
    boardGrid.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;

    const probeSet = new Set(
      frame.eventType === 'try'
        ? translatedCellsForPiece(pieces, frame.activePiece, frame.probeX, frame.probeY).map((c) => `${c.x},${c.y}`)
        : [],
    );
    const undoSet = new Set(
      frame.lastUndo
        ? translatedCellsForPiece(pieces, frame.lastUndo.piece, frame.lastUndo.x, frame.lastUndo.y).map((c) => `${c.x},${c.y}`)
        : [],
    );

    const frag = document.createDocumentFragment();
    for (let y = 0; y < size; y++) {
      const rowStr = frame.board[y] ?? '.'.repeat(size);
      for (let x = 0; x < size; x++) {
        const ch = rowStr[x] ?? '.';
        const key = `${x},${y}`;
        const cell = document.createElement('div');
        cell.className = 'to-cell';

        const isProbe = probeSet.has(key);
        const isUndo = undoSet.has(key);

        if (ch !== '.') {
          cell.classList.add('is-filled');
          cell.style.backgroundColor = pieceHue(ch);
          cell.textContent = ch;
        } else if (isProbe && frame.activePiece) {
          cell.textContent = frame.activePiece.toLowerCase();
        } else {
          cell.textContent = '.';
        }

        if (isProbe) cell.classList.add('is-probe');
        if (isUndo) cell.classList.add('is-undo');

        frag.appendChild(cell);
      }
    }
    boardGrid.replaceChildren(frag);
    boardGrid.setAttribute('aria-label', `${size} by ${size} Tetris Optimizer square board`);
  };

  const renderStatus = (frame: TraceFrame | null, announce = true) => {
    if (!session || !frame) return;

    if (triesEl) triesEl.textContent = frame.tries.toLocaleString('en-US');
    if (placementsEl) placementsEl.textContent = frame.placements.toLocaleString('en-US');
    if (backtracksEl) backtracksEl.textContent = frame.backtracks.toLocaleString('en-US');
    if (sizeEl) sizeEl.textContent = `${frame.size}×${frame.size} (min ${session.minSize})`;

    if (backBtn) backBtn.disabled = frameCursor <= 0;
    const atTerminal = frame.eventType === 'done' || frame.eventType === 'aborted' || session.status === 'error';
    if (stepBtn) stepBtn.disabled = atTerminal && frameCursor >= session.frames.length - 1;

    if (badgeEl) {
      if (frame.eventType === 'done') {
        badgeEl.textContent = `SOLVED · ${frame.size}×${frame.size}`;
        badgeEl.dataset.state = 'solved';
      } else if (frame.eventType === 'aborted') {
        badgeEl.textContent = `STOPPED AT ${frame.tries} STEPS`;
        badgeEl.dataset.state = 'aborted';
      } else if (running) {
        badgeEl.textContent = `RUNNING · ${frame.eventType.toUpperCase()}`;
        badgeEl.dataset.state = 'running';
      } else {
        badgeEl.textContent = `STEP ${frame.index} · ${frame.eventType.toUpperCase()}`;
        badgeEl.dataset.state = 'ready';
      }
    }

    if (stopBanner && stopText) {
      const showStop = frame.eventType === 'aborted';
      stopBanner.hidden = !showStop;
      if (showStop) {
        stopText.textContent = `${formatStoppedLabel(frame.tries, session.maxSteps)}. Increase step cap or simplify input to continue.`;
      }
    }

    if (announce && liveRegion) {
      liveRegion.textContent = describeTraceFrame(frame, pieces.length, session.maxSteps);
    }
  };

  const renderAll = (announce = true) => {
    const frame = currentFrame();
    renderBoard(frame);
    renderQueue(frame);
    renderStatus(frame, announce);
  };

  const loadFromInput = () => {
    stopRun();
    const raw = textarea?.value ?? '';
    const parsed = validateTetrominoInput(raw);

    if (!parsed.ok) {
      session = null;
      pieces = [];
      frameCursor = 0;
      if (errorBox) errorBox.hidden = false;
      if (errorCodeEl) errorCodeEl.textContent = parsed.code.toUpperCase();
      if (errorMsgEl) errorMsgEl.textContent = parsed.message;
      if (badgeEl) {
        badgeEl.textContent = 'INVALID INPUT';
        badgeEl.dataset.state = 'error';
      }
      if (stepBtn) stepBtn.disabled = true;
      if (runBtn) runBtn.disabled = true;
      if (backBtn) backBtn.disabled = true;
      if (liveRegion) liveRegion.textContent = `Validation error: ${parsed.message}`;
      return;
    }

    if (errorBox) errorBox.hidden = true;
    if (stepBtn) stepBtn.disabled = false;
    if (runBtn) runBtn.disabled = false;
    if (stopBanner) stopBanner.hidden = true;

    pieces = parsed.pieces;
    session = createTraceSession(pieces, maxSteps);
    frameCursor = 0;
    renderAll(true);
  };

  const stepForward = (count = 1, announce = true): boolean => {
    if (!session) return false;
    const needed = frameCursor + count - (session.frames.length - 1);
    if (needed > 0 && !session.exhausted) {
      pumpTraceChunk(session, needed, 10);
    }
    const nextIdx = Math.min(session.frames.length - 1, frameCursor + count);
    if (nextIdx === frameCursor) return false;
    frameCursor = nextIdx;
    renderAll(announce);
    const frame = currentFrame();
    if (frame?.eventType === 'done' || frame?.eventType === 'aborted' || session.status === 'error') {
      return false;
    }
    return true;
  };

  const stepBack = () => {
    stopRun();
    if (!session || frameCursor <= 0) return;
    frameCursor -= 1;
    renderAll(true);
  };

  const tickRun = () => {
    if (destroyed || !running || !session) return;
    const canContinue = stepForward(stepsPerTick, false);
    if (!canContinue) {
      stopRun();
      renderAll(true);
      return;
    }
    const delayMs = stepsPerTick >= 20 ? 16 : stepsPerTick >= 5 ? 40 : 120;
    rafOrTimer = window.setTimeout(tickRun, delayMs);
  };

  const toggleRun = () => {
    if (!session) return;
    if (running) {
      stopRun();
      renderAll(true);
      return;
    }
    const cur = currentFrame();
    if (cur && (cur.eventType === 'done' || cur.eventType === 'aborted')) {
      frameCursor = 0;
    }
    if (reducedMotion) {
      // Under reduced motion, compute synchronously in bounded chunks up to maxSteps and jump to result
      while (!session.exhausted) {
        pumpTraceChunk(session, 500, 12);
      }
      frameCursor = session.frames.length - 1;
      renderAll(true);
      return;
    }
    running = true;
    if (runBtn) {
      runBtn.setAttribute('aria-pressed', 'true');
      runBtn.textContent = '⏸ Pause';
    }
    renderStatus(currentFrame(), false);
    tickRun();
  };

  const onFixtureChange = () => {
    const id = fixtureSelect?.value ?? 'goodexample02';
    const found = TO_FIXTURES.find((f) => f.id === id) ?? TO_FIXTURES[0]!;
    if (textarea) textarea.value = found.input;
    loadFromInput();
  };

  const onCapChange = () => {
    const raw = Number(capSelect?.value ?? '1000');
    maxSteps = Number.isFinite(raw) ? raw : 1000;
    loadFromInput();
  };

  const onSpeedChange = () => {
    const raw = Number(speedSelect?.value ?? '5');
    stepsPerTick = Number.isFinite(raw) ? Math.max(1, raw) : 5;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName ?? '';
    if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'INPUT') return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stopRun();
      stepForward(1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBack();
    } else if (e.key === ' ' && tag !== 'BUTTON') {
      e.preventDefault();
      toggleRun();
    } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      loadFromInput();
    }
  };

  const onDemoReset = () => {
    if (fixtureSelect) fixtureSelect.value = 'goodexample02';
    if (capSelect) capSelect.value = '1000';
    if (speedSelect) speedSelect.value = '5';
    maxSteps = 1000;
    stepsPerTick = 5;
    onFixtureChange();
  };

  const onStepClick = () => {
    stopRun();
    stepForward(1, true);
  };

  fixtureSelect?.addEventListener('change', onFixtureChange);
  capSelect?.addEventListener('change', onCapChange);
  speedSelect?.addEventListener('change', onSpeedChange);
  textarea?.addEventListener('input', loadFromInput);
  applyBtn?.addEventListener('click', loadFromInput);
  backBtn?.addEventListener('click', stepBack);
  stepBtn?.addEventListener('click', onStepClick);
  runBtn?.addEventListener('click', toggleRun);
  root.addEventListener('keydown', onKeyDown);
  root.closest('[data-demo-frame]')?.addEventListener('demo:reset', onDemoReset);

  // Focusable board stage hints keyboard users
  boardStage?.setAttribute('tabindex', '0');

  onFixtureChange();

  return () => {
    destroyed = true;
    stopRun();
    fixtureSelect?.removeEventListener('change', onFixtureChange);
    capSelect?.removeEventListener('change', onCapChange);
    speedSelect?.removeEventListener('change', onSpeedChange);
    textarea?.removeEventListener('input', loadFromInput);
    applyBtn?.removeEventListener('click', loadFromInput);
    backBtn?.removeEventListener('click', stepBack);
    stepBtn?.removeEventListener('click', onStepClick);
    runBtn?.removeEventListener('click', toggleRun);
    root.removeEventListener('keydown', onKeyDown);
    root.closest('[data-demo-frame]')?.removeEventListener('demo:reset', onDemoReset);
  };
}

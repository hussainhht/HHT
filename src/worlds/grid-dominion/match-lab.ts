import {
  EMPTY,
  OWNER_ENEMY,
  OWNER_ME,
  OWNER_TIED,
  type Position,
  type SimulationResult,
} from '@/lib/algorithms/filler';
import { GD_BOARD_PRESETS, GD_OPPONENTS, GD_PALETTE } from '@/lib/data/grid-dominion/fixtures';
import {
  boardFromFlatString,
  buildTurnInspection,
  cellAtPointer,
  computeBoardViewport,
  describeTurnSummary,
  finalizeMatchRunner,
  formatDistance,
  getFreshSummary,
  getTerritoryForOrigin,
  initMatchRunner,
  originKey,
  rankColor,
  stepMatchChunk,
  type BoardViewport,
  type MatchRunnerState,
  type TurnInspection,
} from '@/lib/data/grid-dominion/lab-helpers';

const SPEEDS = [0.5, 1, 2, 4, 8] as const;

function requestIdle(cb: () => void): number {
  const w = window as unknown as { requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number };
  if (typeof w.requestIdleCallback === 'function') {
    return w.requestIdleCallback(cb, { timeout: 60 });
  }
  return window.setTimeout(cb, 0);
}

function cancelIdle(id: number): void {
  const w = window as unknown as { cancelIdleCallback?: (handle: number) => void };
  if (typeof w.cancelIdleCallback === 'function') {
    w.cancelIdleCallback(id);
  } else {
    window.clearTimeout(id);
  }
}

export function mountMatchLab(root: HTMLElement): () => void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-gd-canvas]');
  const ctx = canvas?.getContext('2d') ?? null;
  if (!canvas || !ctx) return () => {};

  const sizeSelect = root.querySelector<HTMLSelectElement>('[data-gd-size]');
  const opponentSelect = root.querySelector<HTMLSelectElement>('[data-gd-opponent]');
  const seedInput = root.querySelector<HTMLInputElement>('[data-gd-seed]');
  const seedRerollBtn = root.querySelector<HTMLButtonElement>('[data-gd-reroll]');
  const speedSelect = root.querySelector<HTMLSelectElement>('[data-gd-speed]');

  const prevBtn = root.querySelector<HTMLButtonElement>('[data-gd-prev]');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-gd-play]');
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-gd-next]');
  const scrubInput = root.querySelector<HTMLInputElement>('[data-gd-scrub]');

  const statusBadge = root.querySelector<HTMLElement>('[data-gd-badge]');
  const progressBar = root.querySelector<HTMLElement>('[data-gd-progress-fill]');
  const turnCounter = root.querySelector<HTMLElement>('[data-gd-turn-counter]');
  const configSubtitle = root.querySelector<HTMLElement>('[data-gd-config]');

  const telTurn = root.querySelector<HTMLElement>('[data-gd-tel="turn"]');
  const telPlayer = root.querySelector<HTMLElement>('[data-gd-tel="player"]');
  const telBoard = root.querySelector<HTMLElement>('[data-gd-tel="board"]');
  const telPiece = root.querySelector<HTMLElement>('[data-gd-tel="piece"]');
  const telMove = root.querySelector<HTMLElement>('[data-gd-tel="move"]');
  const telLegal = root.querySelector<HTMLElement>('[data-gd-tel="legal"]');

  const p1ScoreEl = root.querySelector<HTMLElement>('[data-gd-p1-score]');
  const p2ScoreEl = root.querySelector<HTMLElement>('[data-gd-p2-score]');
  const p1FillEl = root.querySelector<HTMLElement>('[data-gd-p1-fill]');
  const p2FillEl = root.querySelector<HTMLElement>('[data-gd-p2-fill]');

  const pieceGridEl = root.querySelector<HTMLElement>('[data-gd-piece-grid]');
  const inspectOriginEl = root.querySelector<HTMLElement>('[data-gd-inspect="origin"]');
  const inspectRankEl = root.querySelector<HTMLElement>('[data-gd-inspect="rank"]');
  const inspectLeadEl = root.querySelector<HTMLElement>('[data-gd-inspect="lead"]');
  const inspectDistEl = root.querySelector<HTMLElement>('[data-gd-inspect="dist"]');
  const inspectFreshEl = root.querySelector<HTMLElement>('[data-gd-inspect="fresh"]');

  const candidatesListEl = root.querySelector<HTMLElement>('[data-gd-candidates]');
  const candidatesMetaEl = root.querySelector<HTMLElement>('[data-gd-candidates-meta]');
  const liveRegion = root.querySelector<HTMLElement>('[data-gd-live]');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let runner: MatchRunnerState | null = null;
  let simResult: SimulationResult | null = null;
  let idleHandle: number | null = null;
  let playTimer: number | null = null;
  let playing = false;
  let currentTurnIdx = 0; // 0 = initial board, 1..turns.length = after turn k (or inspecting turn k)
  let speed = 1;
  let lastViewport: BoardViewport | null = null;
  let currentInspection: TurnInspection | null = null;
  let inspectedOrigin: Position | null = null;
  let hoveredBoardOrigin: Position | null = null;
  let destroyed = false;

  const getBoardPreset = () => {
    const id = sizeSelect?.value ?? '20x15';
    return GD_BOARD_PRESETS.find((p) => p.id === id) ?? GD_BOARD_PRESETS[0]!;
  };

  const getOpponentPreset = () => {
    const id = opponentSelect?.value ?? 'random';
    return GD_OPPONENTS.find((o) => o.id === id) ?? GD_OPPONENTS[0]!;
  };

  const getSeed = () => {
    const raw = Number(seedInput?.value ?? '42');
    return Number.isFinite(raw) ? Math.max(1, Math.min(999999, Math.trunc(raw))) : 42;
  };

  const stopPlay = () => {
    playing = false;
    if (playTimer !== null) {
      window.clearInterval(playTimer);
      playTimer = null;
    }
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.textContent = '▶ Play';
    }
  };

  const schedulePlayTick = () => {
    if (playTimer !== null) window.clearInterval(playTimer);
    if (!playing || reducedMotion) return;
    const intervalMs = Math.max(45, Math.round(320 / speed));
    playTimer = window.setInterval(() => {
      if (!simResult) return;
      if (currentTurnIdx < simResult.turns.length) {
        setTurn(currentTurnIdx + 1, false);
      } else if (runner && !runner.done) {
        // Wait for chunk generator to produce more turns
      } else {
        stopPlay();
        announceCurrentTurn();
      }
    }, intervalMs);
  };

  const startPlay = () => {
    if (!simResult) return;
    if (currentTurnIdx >= simResult.turns.length && (!runner || runner.done)) {
      currentTurnIdx = 0;
    }
    playing = true;
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.textContent = '⏸ Pause';
    }
    schedulePlayTick();
    updateStatusBadge();
  };

  const updateStatusBadge = () => {
    if (!statusBadge || !runner || !simResult) return;
    const total = simResult.turns.length;
    if (!runner.done) {
      const pct = Math.min(99, Math.round((total / Math.max(1, runner.maxTurns)) * 100));
      statusBadge.textContent = `COMPUTING · TURN ${total}`;
      statusBadge.dataset.state = 'computing';
      if (progressBar) progressBar.style.width = `${Math.max(8, pct)}%`;
    } else {
      if (progressBar) progressBar.style.width = '100%';
      if (playing) {
        statusBadge.textContent = `PLAYING · ${speed}×`;
        statusBadge.dataset.state = 'playing';
      } else if (currentTurnIdx === total && simResult.finished) {
        statusBadge.textContent = 'MATCH COMPLETE';
        statusBadge.dataset.state = 'done';
      } else {
        statusBadge.textContent = `READY · ${total} TURNS`;
        statusBadge.dataset.state = 'ready';
      }
    }
  };

  const announceCurrentTurn = () => {
    if (!liveRegion || !simResult) return;
    const total = simResult.turns.length;
    const turn = currentTurnIdx > 0 ? (simResult.turns[currentTurnIdx - 1] ?? null) : null;
    const scores = turn ? turn.scores : { p1: 1, p2: 1 };
    liveRegion.textContent = describeTurnSummary(currentTurnIdx, total, turn, scores, simResult.finished, !runner?.done);
  };

  const inspectTurnState = () => {
    if (!simResult) {
      currentInspection = null;
      inspectedOrigin = null;
      return;
    }
    // When at turnIdx = 0, preview turn 1's upcoming decision on the initial board if available.
    // When at turnIdx >= 1, show the board state AFTER turn `turnIdx`, OR inspect turn `turnIdx`'s decision
    // on the board BEFORE turn `turnIdx` so users can see the candidates and territory for that turn!
    const targetIdx = currentTurnIdx === 0 ? 0 : currentTurnIdx - 1;
    const turn = simResult.turns[targetIdx];
    if (!turn) {
      currentInspection = null;
      inspectedOrigin = null;
      return;
    }
    const boardBeforeStr = targetIdx === 0 ? simResult.initial : (simResult.turns[targetIdx - 1]?.board ?? simResult.initial);
    const boardBefore = boardFromFlatString(boardBeforeStr, simResult.width, simResult.height);
    currentInspection = buildTurnInspection(boardBefore, turn.piece, turn.player);
    inspectedOrigin = turn.move ? { row: turn.move.y, column: turn.move.x } : null;
  };

  const renderPiecePanel = () => {
    if (!pieceGridEl || !currentInspection) return;
    const { piece } = currentInspection;
    pieceGridEl.style.gridTemplateColumns = `repeat(${piece.width}, 12px)`;
    const occupiedSet = new Set(piece.occupied.map((c) => `${c.row},${c.column}`));
    const frag = document.createDocumentFragment();
    for (let r = 0; r < piece.height; r++) {
      for (let c = 0; c < piece.width; c++) {
        const cell = document.createElement('span');
        cell.className = occupiedSet.has(`${r},${c}`) ? 'gd-piece-cell is-on' : 'gd-piece-cell';
        frag.appendChild(cell);
      }
    }
    pieceGridEl.replaceChildren(frag);
  };

  const renderInspectReadout = (origin: Position | null) => {
    if (!currentInspection || !origin) {
      if (inspectOriginEl) inspectOriginEl.textContent = '—';
      if (inspectRankEl) inspectRankEl.textContent = '—';
      if (inspectLeadEl) inspectLeadEl.textContent = '—';
      if (inspectDistEl) inspectDistEl.textContent = '—';
      if (inspectFreshEl) inspectFreshEl.textContent = '—';
      return;
    }

    const cand = currentInspection.candidateByOrigin.get(originKey(origin.column, origin.row));
    if (cand) {
      if (inspectOriginEl) inspectOriginEl.textContent = `(${cand.x}, ${cand.y})`;
      if (inspectRankEl) inspectRankEl.textContent = `#${cand.rank} / ${currentInspection.candidates.length}`;
      if (inspectLeadEl) inspectLeadEl.textContent = cand.lead > 0 ? `+${cand.lead}` : String(cand.lead);
      if (inspectDistEl) inspectDistEl.textContent = formatDistance(cand.distance);
      if (inspectFreshEl) inspectFreshEl.textContent = `+${cand.fresh}`;
    } else {
      const freshInfo = getFreshSummary(currentInspection.boardBefore, currentInspection.piece, origin, currentInspection.player);
      if (inspectOriginEl) inspectOriginEl.textContent = `(${origin.column}, ${origin.row})`;
      if (inspectRankEl) inspectRankEl.textContent = 'LEGAL';
      if (inspectLeadEl) inspectLeadEl.textContent = '—';
      if (inspectDistEl) inspectDistEl.textContent = '—';
      if (inspectFreshEl) inspectFreshEl.textContent = `+${freshInfo.fresh}`;
    }
  };

  const renderCandidatesList = () => {
    if (!candidatesListEl || !currentInspection || !simResult) return;
    const targetIdx = currentTurnIdx === 0 ? 0 : currentTurnIdx - 1;
    const turn = simResult.turns[targetIdx];
    const top10 = currentInspection.candidates.slice(0, 10);

    if (candidatesMetaEl) {
      candidatesMetaEl.textContent = `${currentInspection.legalOrigins.length} LEGAL · SHOWING TOP ${top10.length}`;
    }

    if (top10.length === 0) {
      const empty = document.createElement('p');
      empty.className = 't-label';
      empty.textContent = 'No legal placements on this turn.';
      candidatesListEl.replaceChildren(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const cand of top10) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gd-cand-btn';
      const isChosen = turn?.move?.x === cand.x && turn?.move?.y === cand.y;
      if (isChosen) btn.classList.add('is-chosen');
      const isActive = hoveredBoardOrigin
        ? hoveredBoardOrigin.column === cand.x && hoveredBoardOrigin.row === cand.y
        : inspectedOrigin?.column === cand.x && inspectedOrigin?.row === cand.y;
      if (isActive) btn.classList.add('is-active');

      btn.setAttribute(
        'aria-description',
        `Rank ${cand.rank}, origin column ${cand.x} row ${cand.y}, territory lead ${cand.lead}, distance ${formatDistance(cand.distance)}, ${cand.fresh} fresh cells`,
      );

      const rankSpan = document.createElement('span');
      rankSpan.className = 'gd-cand-btn__rank';
      rankSpan.textContent = `#${cand.rank}`;

      const posSpan = document.createElement('span');
      posSpan.textContent = `(${cand.x},${cand.y})`;

      const leadSpan = document.createElement('span');
      leadSpan.className = cand.lead < 0 ? 'gd-cand-btn__lead is-neg' : 'gd-cand-btn__lead';
      leadSpan.textContent = `LEAD ${cand.lead > 0 ? '+' : ''}${cand.lead}`;

      const distSpan = document.createElement('span');
      distSpan.className = 'gd-cand-btn__dist';
      distSpan.textContent = `D ${formatDistance(cand.distance)}`;

      btn.append(rankSpan, posSpan, leadSpan, distSpan);

      const previewCand = () => {
        hoveredBoardOrigin = { row: cand.y, column: cand.x };
        syncCandidateActiveClasses(cand.x, cand.y);
        renderInspectReadout(hoveredBoardOrigin);
        drawBoard();
      };

      const clearCand = () => {
        if (document.activeElement === btn) return;
        hoveredBoardOrigin = null;
        syncCandidateActiveClasses(inspectedOrigin?.column ?? -1, inspectedOrigin?.row ?? -1);
        renderInspectReadout(inspectedOrigin);
        drawBoard();
      };

      btn.addEventListener('mouseenter', previewCand);
      btn.addEventListener('focus', previewCand);
      btn.addEventListener('mouseleave', clearCand);
      btn.addEventListener('blur', clearCand);
      btn.addEventListener('click', () => {
        inspectedOrigin = { row: cand.y, column: cand.x };
        hoveredBoardOrigin = null;
        syncCandidateActiveClasses(cand.x, cand.y);
        renderInspectReadout(inspectedOrigin);
        drawBoard();
      });

      frag.appendChild(btn);
    }
    candidatesListEl.replaceChildren(frag);
  };

  const syncCandidateActiveClasses = (activeX: number, activeY: number) => {
    if (!candidatesListEl) return;
    const btns = candidatesListEl.querySelectorAll<HTMLButtonElement>('.gd-cand-btn');
    const top10 = currentInspection?.candidates.slice(0, 10) ?? [];
    btns.forEach((b, i) => {
      const c = top10[i];
      b.classList.toggle('is-active', !!c && c.x === activeX && c.y === activeY);
    });
  };

  const renderTelemetry = () => {
    if (!simResult) return;
    const total = simResult.turns.length;
    const turn = currentTurnIdx > 0 ? simResult.turns[currentTurnIdx - 1] : null;
    const upcoming = currentTurnIdx === 0 ? simResult.turns[0] : turn;
    const scores = turn ? turn.scores : { p1: 1, p2: 1 };

    if (turnCounter) {
      turnCounter.textContent = `${String(currentTurnIdx).padStart(3, '0')} / ${String(total).padStart(3, '0')}`;
    }
    if (scrubInput) {
      scrubInput.max = String(total);
      scrubInput.value = String(currentTurnIdx);
    }
    if (prevBtn) prevBtn.disabled = currentTurnIdx <= 0;
    if (nextBtn) nextBtn.disabled = currentTurnIdx >= total;

    if (telTurn) telTurn.textContent = `${currentTurnIdx} / ${total}`;
    if (telPlayer) {
      telPlayer.textContent = upcoming ? `P${upcoming.player} · ${upcoming.kind.toUpperCase()}` : '—';
    }
    if (telBoard) telBoard.textContent = `${simResult.width} × ${simResult.height}`;
    if (telPiece) {
      telPiece.textContent = upcoming ? `${upcoming.piece.width} × ${upcoming.piece.height}` : '—';
    }
    if (telMove) {
      if (currentTurnIdx === 0) {
        telMove.textContent = upcoming?.move ? `NEXT: ${upcoming.move.x} ${upcoming.move.y}` : 'INITIAL';
      } else {
        telMove.textContent = turn?.move ? `${turn.move.x} ${turn.move.y}` : '0 0 (PASS)';
      }
    }
    if (telLegal) {
      telLegal.textContent = upcoming ? `${upcoming.legal} (${upcoming.evaluated || upcoming.legal} scored)` : '0';
    }

    if (p1ScoreEl) p1ScoreEl.textContent = `P1: ${scores.p1}`;
    if (p2ScoreEl) p2ScoreEl.textContent = `P2: ${scores.p2}`;
    const totalOwned = Math.max(1, scores.p1 + scores.p2);
    if (p1FillEl) p1FillEl.style.width = `${(scores.p1 / totalOwned) * 100}%`;
    if (p2FillEl) p2FillEl.style.width = `${(scores.p2 / totalOwned) * 100}%`;

    canvas.setAttribute(
      'aria-label',
      `Filler board ${simResult.width} by ${simResult.height}, turn ${currentTurnIdx} of ${total}, P1 ${scores.p1} cells, P2 ${scores.p2} cells`,
    );
  };

  const drawBoard = () => {
    if (!simResult || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(260, Math.floor(rect.width || 640));
    const cssH = Math.max(220, Math.floor((cssW * simResult.height) / simResult.width + 38));
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      canvas.style.aspectRatio = `${cssW} / ${cssH}`;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = GD_PALETTE.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const vp = computeBoardViewport(cssW, cssH, simResult.width, simResult.height, 10);
    lastViewport = vp;

    // Draw column & row index headers
    ctx.fillStyle = GD_PALETTE.muted;
    ctx.font = `${Math.max(8, Math.min(11, Math.floor(vp.cellSize * 0.48)))}px "JetBrains Mono Variable", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const colStep = simResult.width > 24 ? 2 : 1;
    for (let c = 0; c < simResult.width; c += colStep) {
      ctx.fillText(String(c), vp.gridX + c * vp.cellSize + vp.cellSize / 2, vp.gridY - 10);
    }
    ctx.textAlign = 'right';
    const rowStep = simResult.height > 20 ? 2 : 1;
    for (let r = 0; r < simResult.height; r += rowStep) {
      ctx.fillText(String(r), vp.gridX - 6, vp.gridY + r * vp.cellSize + vp.cellSize / 2);
    }

    const activeBoard = currentInspection
      ? currentInspection.boardBefore
      : boardFromFlatString(
          currentTurnIdx === 0 ? simResult.initial : (simResult.turns[currentTurnIdx - 1]?.board ?? simResult.initial),
          simResult.width,
          simResult.height,
        );

    const activeOrigin = hoveredBoardOrigin ?? inspectedOrigin;
    const territory =
      currentInspection && activeOrigin
        ? getTerritoryForOrigin(currentInspection, activeOrigin.column, activeOrigin.row)
        : null;

    // Draw grid cells + territory tint
    for (let r = 0; r < simResult.height; r++) {
      for (let c = 0; c < simResult.width; c++) {
        const idx = r * simResult.width + c;
        const ch = activeBoard.cells[idx] ?? EMPTY;
        const x = vp.gridX + c * vp.cellSize;
        const y = vp.gridY + r * vp.cellSize;

        let fill: string = GD_PALETTE.empty;
        if (ch === '@' || ch === 'a') fill = GD_PALETTE.p1;
        else if (ch === '$' || ch === 's') fill = GD_PALETTE.p2;
        else if (territory) {
          const owner = territory[idx];
          if (owner === OWNER_ME) fill = '#1E3A59';
          else if (owner === OWNER_ENEMY) fill = '#4A2133';
          else if (owner === OWNER_TIED) fill = '#433A2D';
        }

        ctx.fillStyle = fill;
        ctx.fillRect(x, y, vp.cellSize, vp.cellSize);

        // Latest-turn cell inner accent
        if (ch === 'a' || ch === 's') {
          ctx.strokeStyle = 'rgba(227, 235, 246, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1.5, y + 1.5, Math.max(1, vp.cellSize - 3), Math.max(1, vp.cellSize - 3));
        }

        ctx.strokeStyle = GD_PALETTE.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, vp.cellSize - 1, vp.cellSize - 1);
      }
    }

    // Draw all legal candidate markers coloured by rank
    if (currentInspection) {
      const totalCands = Math.max(1, currentInspection.candidates.length);
      for (const origin of currentInspection.legalOrigins) {
        const cand = currentInspection.candidateByOrigin.get(originKey(origin.column, origin.row));
        const color = cand ? rankColor(cand.rank, totalCands) : GD_PALETTE.valid;
        const x = vp.gridX + origin.column * vp.cellSize;
        const y = vp.gridY + origin.row * vp.cellSize;
        const markerSize = Math.max(3, Math.floor(vp.cellSize * 0.28));
        ctx.fillStyle = color;
        ctx.fillRect(x + 2, y + 2, markerSize, markerSize);
      }

      // Draw inspected / chosen piece placement footprint
      if (activeOrigin) {
        const isChosen =
          inspectedOrigin !== null &&
          activeOrigin.column === inspectedOrigin.column &&
          activeOrigin.row === inspectedOrigin.row;

        for (const off of currentInspection.piece.occupied) {
          const r = activeOrigin.row + off.row;
          const c = activeOrigin.column + off.column;
          const idx = r * simResult.width + c;
          const ch = activeBoard.cells[idx];
          const x = vp.gridX + c * vp.cellSize;
          const y = vp.gridY + r * vp.cellSize;
          const isOverlap = ch === '@' || ch === 'a' || ch === '$' || ch === 's';

          ctx.fillStyle = isOverlap ? GD_PALETTE.overlap : GD_PALETTE.fresh;
          ctx.globalAlpha = 0.86;
          ctx.fillRect(x + 2, y + 2, Math.max(2, vp.cellSize - 4), Math.max(2, vp.cellSize - 4));
          ctx.globalAlpha = 1;

          ctx.strokeStyle = isChosen ? GD_PALETTE.selected : GD_PALETTE.text;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 1, y + 1, Math.max(2, vp.cellSize - 2), Math.max(2, vp.cellSize - 2));
        }

        // Gold origin ring for chosen move
        const ox = vp.gridX + activeOrigin.column * vp.cellSize;
        const oy = vp.gridY + activeOrigin.row * vp.cellSize;
        ctx.strokeStyle = GD_PALETTE.selected;
        ctx.lineWidth = 2;
        ctx.strokeRect(ox + 0.5, oy + 0.5, vp.cellSize - 1, vp.cellSize - 1);
      }
    }

    ctx.restore();
  };

  const setTurn = (idx: number, announce = true) => {
    if (!simResult) return;
    currentTurnIdx = Math.max(0, Math.min(simResult.turns.length, idx));
    hoveredBoardOrigin = null;
    inspectTurnState();
    renderTelemetry();
    renderPiecePanel();
    renderCandidatesList();
    renderInspectReadout(inspectedOrigin);
    updateStatusBadge();
    drawBoard();
    if (announce) announceCurrentTurn();
  };

  const startSimulation = () => {
    if (idleHandle !== null) {
      cancelIdle(idleHandle);
      idleHandle = null;
    }
    stopPlay();

    const preset = getBoardPreset();
    const opp = getOpponentPreset();
    const seed = getSeed();

    if (configSubtitle) {
      configSubtitle.textContent = `${preset.width}×${preset.height} · SEED ${seed} · ${opp.label.toUpperCase()}`;
    }

    runner = initMatchRunner({
      seed,
      width: preset.width,
      height: preset.height,
      players: [...opp.players],
      topN: 10,
    });
    // Compute first turn synchronously so turn 1 is immediately inspectable on load
    stepMatchChunk(runner, 8);
    simResult = finalizeMatchRunner(runner);
    currentTurnIdx = 0;
    inspectTurnState();
    renderTelemetry();
    renderPiecePanel();
    renderCandidatesList();
    renderInspectReadout(inspectedOrigin);
    updateStatusBadge();
    drawBoard();
    announceCurrentTurn();

    const pump = () => {
      if (destroyed || !runner || runner.done) {
        idleHandle = null;
        return;
      }
      stepMatchChunk(runner, 12);
      simResult = finalizeMatchRunner(runner);
      renderTelemetry();
      updateStatusBadge();
      if (!runner.done) {
        idleHandle = requestIdle(pump);
      } else {
        idleHandle = null;
        announceCurrentTurn();
      }
    };

    if (!runner.done) {
      idleHandle = requestIdle(pump);
    }
  };

  // Event handlers
  const onPrev = () => {
    stopPlay();
    setTurn(currentTurnIdx - 1, true);
  };
  const onNext = () => {
    stopPlay();
    setTurn(currentTurnIdx + 1, true);
  };
  const onPlay = () => {
    if (playing) {
      stopPlay();
      updateStatusBadge();
      announceCurrentTurn();
    } else {
      startPlay();
    }
  };
  const onScrub = () => {
    stopPlay();
    const v = Number(scrubInput?.value ?? '0');
    setTurn(Number.isFinite(v) ? v : 0, true);
  };
  const onReroll = () => {
    const nextSeed = Math.floor(1 + Math.random() * 9999);
    if (seedInput) seedInput.value = String(nextSeed);
    startSimulation();
  };
  const onSpeed = () => {
    const raw = Number(speedSelect?.value ?? '1');
    speed = SPEEDS.includes(raw as (typeof SPEEDS)[number]) ? raw : 1;
    if (playing) schedulePlayTick();
    updateStatusBadge();
  };

  const onCanvasMove = (e: PointerEvent) => {
    if (!lastViewport || !simResult || !currentInspection) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cell = cellAtPointer(px, py, lastViewport, simResult.width, simResult.height);
    if (!cell) {
      if (hoveredBoardOrigin !== null) {
        hoveredBoardOrigin = null;
        renderInspectReadout(inspectedOrigin);
        drawBoard();
      }
      return;
    }
    const isLegal = currentInspection.legalOrigins.some((o) => o.row === cell.row && o.column === cell.column);
    if (isLegal) {
      if (hoveredBoardOrigin?.row !== cell.row || hoveredBoardOrigin?.column !== cell.column) {
        hoveredBoardOrigin = cell;
        syncCandidateActiveClasses(cell.column, cell.row);
        renderInspectReadout(cell);
        drawBoard();
      }
    }
  };

  const onCanvasLeave = () => {
    if (hoveredBoardOrigin !== null) {
      hoveredBoardOrigin = null;
      syncCandidateActiveClasses(inspectedOrigin?.column ?? -1, inspectedOrigin?.row ?? -1);
      renderInspectReadout(inspectedOrigin);
      drawBoard();
    }
  };

  const onCanvasClick = (e: MouseEvent) => {
    if (!lastViewport || !simResult || !currentInspection) return;
    const rect = canvas.getBoundingClientRect();
    const cell = cellAtPointer(e.clientX - rect.left, e.clientY - rect.top, lastViewport, simResult.width, simResult.height);
    if (!cell) return;
    const isLegal = currentInspection.legalOrigins.some((o) => o.row === cell.row && o.column === cell.column);
    if (isLegal) {
      inspectedOrigin = cell;
      hoveredBoardOrigin = null;
      syncCandidateActiveClasses(cell.column, cell.row);
      renderInspectReadout(cell);
      drawBoard();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName ?? '';
    if (tag === 'INPUT' && (target as HTMLInputElement).type === 'number') return;
    if (tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowLeft') {
      if (target === scrubInput) return; // range input handles arrows natively + fires input event
      e.preventDefault();
      onPrev();
    } else if (e.key === 'ArrowRight') {
      if (target === scrubInput) return;
      e.preventDefault();
      onNext();
    } else if (e.key === ' ' && tag !== 'BUTTON') {
      e.preventDefault();
      onPlay();
    } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      setTurn(0, true);
    }
  };

  const onDemoReset = () => {
    if (sizeSelect) sizeSelect.value = '20x15';
    if (opponentSelect) opponentSelect.value = 'random';
    if (seedInput) seedInput.value = '42';
    if (speedSelect) speedSelect.value = '1';
    speed = 1;
    startSimulation();
  };

  prevBtn?.addEventListener('click', onPrev);
  nextBtn?.addEventListener('click', onNext);
  playBtn?.addEventListener('click', onPlay);
  scrubInput?.addEventListener('input', onScrub);
  sizeSelect?.addEventListener('change', startSimulation);
  opponentSelect?.addEventListener('change', startSimulation);
  seedInput?.addEventListener('change', startSimulation);
  seedRerollBtn?.addEventListener('click', onReroll);
  speedSelect?.addEventListener('change', onSpeed);
  canvas.addEventListener('pointermove', onCanvasMove);
  canvas.addEventListener('pointerleave', onCanvasLeave);
  canvas.addEventListener('click', onCanvasClick);
  root.addEventListener('keydown', onKeyDown);
  root.closest('[data-demo-frame]')?.addEventListener('demo:reset', onDemoReset);

  const ro = new ResizeObserver(() => drawBoard());
  ro.observe(canvas);

  startSimulation();

  return () => {
    destroyed = true;
    stopPlay();
    if (idleHandle !== null) cancelIdle(idleHandle);
    ro.disconnect();
    prevBtn?.removeEventListener('click', onPrev);
    nextBtn?.removeEventListener('click', onNext);
    playBtn?.removeEventListener('click', onPlay);
    scrubInput?.removeEventListener('input', onScrub);
    sizeSelect?.removeEventListener('change', startSimulation);
    opponentSelect?.removeEventListener('change', startSimulation);
    seedInput?.removeEventListener('change', startSimulation);
    seedRerollBtn?.removeEventListener('click', onReroll);
    speedSelect?.removeEventListener('change', onSpeed);
    canvas.removeEventListener('pointermove', onCanvasMove);
    canvas.removeEventListener('pointerleave', onCanvasLeave);
    canvas.removeEventListener('click', onCanvasClick);
    root.removeEventListener('keydown', onKeyDown);
    root.closest('[data-demo-frame]')?.removeEventListener('demo:reset', onDemoReset);
  };
}

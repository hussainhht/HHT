/**
 * `<ll-lab>`: the exact RREF lab. The markup is server-rendered by Lab.astro; this element takes it
 * over, keeps the state through the pure reducer and redraws the output regions with the same
 * renderers. State is small and linear, so no framework is needed.
 */
import { describeError, initialState, isIncomplete, labReducer, LIMITS, type CellError, type LabAction, type LabState } from '@/lib/data/linearlab/matrix';
import { PRESETS } from '@/lib/data/linearlab/presets';
import {
  compute,
  gridHtml,
  plotHtml,
  sizeLabel,
  stepListHtml,
  stepView,
  summaryHtml,
  type Computation,
} from '@/lib/data/linearlab/render';

const PLAY_MS = 1500;

class RrefLab extends HTMLElement {
  #state: LabState = initialState();
  #computation: Computation | null = null;
  #errors: readonly CellError[] = [];
  /** Cells still being typed: their errors wait until the field is left. */
  #pending = new Set<string>();
  #timer: number | undefined;
  #abort: AbortController | undefined;
  #observer: IntersectionObserver | undefined;
  #reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  connectedCallback(): void {
    this.#abort = new AbortController();
    const { signal } = this.#abort;

    this.addEventListener('click', this.#onClick, { signal });
    this.addEventListener('input', this.#onInput, { signal });
    this.addEventListener('change', this.#onChange, { signal });
    this.addEventListener('keydown', this.#onKeydown, { signal });
    this.addEventListener('focusout', this.#onFocusOut, { signal });
    this.closest('[data-demo-frame]')?.addEventListener('demo:reset', this.#onReset, { signal });
    this.#reduced.addEventListener('change', () => this.#syncMotion(), { signal });
    window.addEventListener('pagehide', () => this.#stop(), { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.#stop(), { signal });
    this.#observer = new IntersectionObserver((entries) => {
      if (entries.every((e) => !e.isIntersecting)) this.#stop();
    });
    this.#observer.observe(this);

    /* A browser may restore typed values after back navigation; start from the markup's preset. */
    this.#renderGrid();
    this.#recompute();
    this.#syncMotion();
    this.dataset.ready = 'true';
  }

  disconnectedCallback(): void {
    this.#stop();
    this.#abort?.abort();
    this.#observer?.disconnect();
  }

  #part<T extends Element = HTMLElement>(name: string): T | null {
    return this.querySelector<T>(`[data-part="${name}"]`);
  }

  #dispatch(action: LabAction): void {
    const next = labReducer(this.#state, action);
    if (next === this.#state) return;
    const matrixChanged = next.cells !== this.#state.cells || next.augmented !== this.#state.augmented;
    const structureChanged = action.type !== 'cell' && matrixChanged;
    this.#state = next;
    if (matrixChanged) {
      this.#stop();
      if (structureChanged) {
        this.#pending.clear();
        this.#renderGrid();
      }
      this.#recompute();
    } else {
      this.#renderStep(true);
    }
  }

  #max(): number {
    return this.#computation?.result.steps.length ?? 0;
  }

  #recompute(): void {
    const outcome = compute(this.#state.cells, this.#state.augmented);
    if (outcome.ok) {
      this.#computation = outcome.value;
      this.#errors = [];
    } else {
      this.#errors = outcome.errors;
    }
    this.#renderErrors();
    this.#renderControls();

    /* While a cell is invalid the last valid trace stays on screen, marked as paused. */
    const stale = this.#errors.length > 0;
    this.toggleAttribute('data-stale', stale);
    const note = this.#part('stale');
    if (note) note.hidden = !stale;
    if (!stale) {
      const summary = this.#part('summary');
      if (summary && this.#computation) summary.innerHTML = summaryHtml(this.#computation);
    }
    this.#renderStep(false);
  }

  #renderGrid(): void {
    const grid = this.#part('grid');
    if (grid) grid.innerHTML = gridHtml(this.#state.cells, this.#state.augmented, this.dataset.uid ?? 'll');
  }

  #renderControls(): void {
    const { cells, augmented, presetId } = this.#state;
    const rows = cells.length;
    const cols = cells[0]?.length ?? 0;
    const size = sizeLabel(cells);
    const rowsOut = this.#part('rows');
    const colsOut = this.#part('cols');
    if (rowsOut) rowsOut.textContent = size.rows;
    if (colsOut) colsOut.textContent = size.cols;
    const disable = (action: string, off: boolean): void => {
      const button = this.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
      if (button) button.setAttribute('aria-disabled', String(off));
    };
    disable('addRow', rows >= LIMITS.maxRows);
    disable('removeRow', rows <= LIMITS.minRows);
    disable('addCol', cols >= LIMITS.maxCols);
    disable('removeCol', cols <= (augmented ? 2 : LIMITS.minCols));
    const toggle = this.querySelector<HTMLInputElement>('[data-augmented]');
    if (toggle) {
      toggle.checked = augmented;
      toggle.disabled = !augmented && cols < 2;
    }
    for (const radio of this.querySelectorAll<HTMLInputElement>('[data-preset]')) {
      radio.checked = radio.value === presetId;
    }
    const blurb = this.#part('blurb');
    if (blurb) blurb.textContent = PRESETS.find((p) => p.id === presetId)?.blurb ?? 'Your own matrix.';
  }

  #renderErrors(): void {
    const shown = this.#errors.filter((e) => !this.#pending.has(`${e.row}-${e.col}`));
    for (const input of this.querySelectorAll<HTMLInputElement>('.ll-cell')) {
      const key = `${input.dataset.row}-${input.dataset.col}`;
      const bad = shown.some((e) => `${e.row}-${e.col}` === key);
      if (bad) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', `${this.dataset.uid}-errors`);
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
    const list = this.#part('errors');
    if (!list) return;
    list.replaceChildren(
      ...shown.slice(0, 3).map((error) => {
        const item = document.createElement('p');
        item.textContent = describeError(error);
        return item;
      }),
    );
  }

  #renderStep(announce: boolean): void {
    const c = this.#computation;
    if (!c) return;
    const max = this.#max();
    const step = Math.min(this.#state.step, max);
    const view = stepView(c, step);
    const set = (part: string, html: string): void => {
      const el = this.#part(part);
      if (el) el.innerHTML = html;
    };
    const text = (part: string, value: string): void => {
      const el = this.#part(part);
      if (el) el.textContent = value;
    };
    text('title', view.title);
    set('notation', view.notation);
    text('explanation', view.explanation);
    set('matrix', view.matrix);
    set('plot', plotHtml(c, step));
    text('position', `Step ${step} of ${max}`);

    const trace = this.#part('trace');
    if (trace) {
      const focused = trace.contains(document.activeElement);
      trace.innerHTML = stepListHtml(c, step);
      const current = trace.querySelector<HTMLElement>('[aria-current="step"]');
      if (current) {
        if (focused) current.focus({ preventScroll: true });
        /* Scroll the list only, never the page. */
        const box = trace.getBoundingClientRect();
        const item = current.getBoundingClientRect();
        if (item.top < box.top) trace.scrollTop -= box.top - item.top;
        else if (item.bottom > box.bottom) trace.scrollTop += item.bottom - box.bottom;
      }
    }

    const scrub = this.querySelector<HTMLInputElement>('[data-scrub]');
    if (scrub) {
      scrub.max = String(max);
      scrub.value = String(step);
      scrub.setAttribute('aria-valuetext', `Step ${step} of ${max}`);
    }
    /* With an invalid cell on the grid the trace is stale, so the transport waits. */
    const stale = this.#errors.length > 0;
    for (const [action, off] of [
      ['first', step === 0],
      ['back', step === 0],
      ['next', step === max],
      ['last', step === max],
      ['play', this.#reduced.matches || max === 0],
    ] as const) {
      this.querySelector(`[data-action="${action}"]`)?.setAttribute('aria-disabled', String(stale || off));
    }
    if (scrub) scrub.disabled = stale;
    if (announce) text('announce', view.announce);
  }

  #go(to: number): void {
    this.#dispatch({ type: 'step', to, max: this.#max() });
  }

  #syncMotion(): void {
    const reduced = this.#reduced.matches;
    if (reduced) this.#stop();
    const note = this.#part('motion');
    if (note) note.hidden = !reduced;
    this.#renderStep(false);
  }

  #setPlaying(playing: boolean): void {
    const button = this.querySelector('[data-action="play"]');
    if (!button) return;
    button.setAttribute('aria-pressed', String(playing));
    const icon = button.querySelector('[data-icon]');
    const label = button.querySelector('[data-label]');
    if (icon) icon.textContent = playing ? '❚❚' : '▶';
    if (label) label.textContent = playing ? 'Pause' : 'Play';
  }

  #play(): void {
    if (this.#reduced.matches || this.#max() === 0 || this.#errors.length > 0) return;
    if (this.#state.step >= this.#max()) this.#go(0);
    this.#setPlaying(true);
    this.#timer = window.setInterval(() => {
      this.#go(this.#state.step + 1);
      if (this.#state.step >= this.#max()) this.#stop();
    }, PLAY_MS);
  }

  #stop(): void {
    if (this.#timer !== undefined) window.clearInterval(this.#timer);
    this.#timer = undefined;
    this.#setPlaying(false);
  }

  #act(action: string): void {
    if (action === 'play') {
      if (this.#timer === undefined) this.#play();
      else this.#stop();
      return;
    }
    if (action === 'addRow' || action === 'removeRow' || action === 'addCol' || action === 'removeCol') {
      this.#dispatch({ type: action });
      return;
    }
    if (this.#errors.length > 0) return;
    this.#stop();
    if (action === 'first') this.#go(0);
    else if (action === 'back') this.#go(this.#state.step - 1);
    else if (action === 'next') this.#go(this.#state.step + 1);
    else if (action === 'last') this.#go(this.#max());
  }

  #onClick = (event: Event): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action], [data-goto]') : null;
    if (!target) return;
    /* aria-disabled keeps focus on a control that has just reached its limit. */
    if (target.getAttribute('aria-disabled') === 'true') return;
    const goto = target.dataset.goto;
    if (goto !== undefined) {
      if (this.#errors.length > 0) return;
      this.#stop();
      this.#go(Number(goto));
      return;
    }
    this.#act(target.dataset.action ?? '');
  };

  #onInput = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.matches('[data-scrub]')) {
      this.#stop();
      if (this.#errors.length === 0) this.#go(Number(input.value));
      return;
    }
    if (!input.matches('.ll-cell')) return;
    const row = Number(input.dataset.row);
    const col = Number(input.dataset.col);
    if (isIncomplete(input.value)) this.#pending.add(`${row}-${col}`);
    else this.#pending.delete(`${row}-${col}`);
    this.#dispatch({ type: 'cell', row, col, value: input.value });
  };

  #onFocusOut = (event: FocusEvent): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('.ll-cell')) return;
    if (this.#pending.delete(`${input.dataset.row}-${input.dataset.col}`)) this.#renderErrors();
  };

  #onChange = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.matches('[data-preset]')) this.#dispatch({ type: 'preset', id: input.value });
    else if (input.matches('[data-augmented]')) this.#dispatch({ type: 'augmented', value: input.checked });
  };

  #onKeydown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || event.altKey || event.ctrlKey || event.metaKey) return;

    /* In the grid: Up, Down and Enter move between rows; Left and Right stay with the caret. */
    if (target.matches('.ll-cell')) {
      const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' || event.key === 'Enter' ? 1 : 0;
      if (delta === 0) return;
      event.preventDefault();
      const row = Number(target.dataset.row) + delta;
      const next = this.querySelector<HTMLInputElement>(`.ll-cell[data-row="${row}"][data-col="${target.dataset.col}"]`);
      next?.focus();
      next?.select();
      return;
    }

    /* In the player: arrows step, Home and End jump. The scrubber handles its own keys. */
    if (!target.closest('[data-player]') || target.matches('input')) return;
    const action = ({ ArrowLeft: 'back', ArrowRight: 'next', Home: 'first', End: 'last' } as const)[
      event.key as 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End'
    ];
    if (!action) return;
    /* A matrix wider than its frame keeps the keys for scrolling. */
    if (target.matches('[data-part="matrix"]') && target.scrollWidth > target.clientWidth) return;
    event.preventDefault();
    this.#act(action);
  };

  #onReset = (): void => {
    this.#stop();
    const id = this.#state.presetId ?? PRESETS[0]?.id ?? '';
    this.#state = initialState(id);
    this.#pending.clear();
    this.#renderGrid();
    this.#recompute();
    const announce = this.#part('announce');
    if (announce) announce.textContent = 'Lab reset.';
  };
}

if (!customElements.get('ll-lab')) customElements.define('ll-lab', RrefLab);

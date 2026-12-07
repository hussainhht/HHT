import { bugCategories, bugCountsAt, bugs } from '@/lib/data/devil-patrick/bugs';
import { clampElapsed, duration, formatElapsed, milestoneAt, plotX } from '@/lib/data/devil-patrick/timeline';

const playbackSpeed = 480;
const keyboardStep = 60;

class DpExperiment extends HTMLElement {
  private cleanup?: () => void;

  connectedCallback() {
    if (this.cleanup) return;

    const range = this.querySelector<HTMLInputElement>('[data-elapsed]');
    const scrub = this.querySelector<HTMLElement>('[data-scrub]');
    const play = this.querySelector<HTMLButtonElement>('[data-play]');
    const clock = this.querySelector('[data-clock]');
    const milestoneLabel = this.querySelector('[data-milestone]');
    const live = this.querySelector('[data-live]');
    const cursor = this.querySelector('[data-cursor]');
    const progress = this.querySelector('[data-plot-elapsed]');
    const bugTotal = this.querySelector('[data-bug-total]');
    if (!range || !scrub || !play || !clock || !milestoneLabel || !live || !cursor || !progress || !bugTotal) return;

    const jumps = Array.from(this.querySelectorAll<HTMLButtonElement>('[data-jump]'));
    const taskBars = Array.from(this.querySelectorAll<SVGElement>('[data-task-start]')).map((element) => ({
      element,
      start: Number(element.dataset.taskStart),
      end: Number(element.dataset.taskEnd),
    }));
    const segments = bugCategories.map(({ id }) => ({
      id,
      bar: this.querySelector<HTMLElement>(`[data-segment="${id}"]`),
      count: this.querySelector(`[data-count-for="${id}"]`),
    }));
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const { signal } = controller;
    let elapsed = clampElapsed(range.valueAsNumber);
    let timer: number | undefined;
    let currentMilestone: number | undefined;

    const render = (seconds: number, announce = false) => {
      elapsed = clampElapsed(seconds);
      const time = formatElapsed(elapsed);
      const milestone = milestoneAt(elapsed);
      const label = milestone?.label ?? 'Experiment start';
      const status = `${time}, ${label}`;
      const x = String(plotX(elapsed));
      const counts = bugCountsAt(elapsed);

      range.value = String(elapsed);
      range.setAttribute('aria-valuetext', status);
      clock.textContent = time;
      milestoneLabel.textContent = label;
      cursor.setAttribute('x1', x);
      cursor.setAttribute('x2', x);
      progress.setAttribute('width', x);
      bugTotal.textContent = String(counts.total);

      for (const { id, bar, count } of segments) {
        if (bar) bar.style.width = `${(counts[id] / bugs.length) * 100}%`;
        if (count) count.textContent = String(counts[id]);
      }
      for (const { element, start, end } of taskBars) {
        element.dataset.state = elapsed >= end ? 'complete' : elapsed >= start ? 'active' : 'pending';
      }
      for (const jump of jumps) {
        if (Number(jump.dataset.jump) === milestone?.elapsed) jump.setAttribute('aria-current', 'step');
        else jump.removeAttribute('aria-current');
      }
      if (announce || milestone?.elapsed !== currentMilestone) live.textContent = status;
      currentMilestone = milestone?.elapsed;
    };

    const pause = () => {
      window.clearInterval(timer);
      timer = undefined;
      play.textContent = 'Play timeline';
    };

    const seek = (seconds: number) => {
      pause();
      render(seconds, true);
    };

    range.addEventListener('input', () => seek(range.valueAsNumber), { signal });
    range.addEventListener('keydown', (event) => {
      const offsets: Partial<Record<string, number>> = {
        ArrowLeft: elapsed - keyboardStep,
        ArrowDown: elapsed - keyboardStep,
        ArrowRight: elapsed + keyboardStep,
        ArrowUp: elapsed + keyboardStep,
        Home: 0,
        End: duration,
      };
      const next = offsets[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      seek(next);
    }, { signal });

    for (const jump of jumps) {
      jump.addEventListener('click', () => seek(Number(jump.dataset.jump)), { signal });
      jump.hidden = false;
    }
    for (const fallback of this.querySelectorAll<HTMLElement>('[data-static-milestone]')) fallback.hidden = true;

    play.addEventListener('click', () => {
      if (motion.matches) return;
      if (timer !== undefined) {
        seek(elapsed);
        return;
      }
      if (elapsed === duration) render(0, true);

      const startElapsed = elapsed;
      const startTime = performance.now();
      play.textContent = 'Pause timeline';
      timer = window.setInterval(() => {
        render(startElapsed + ((performance.now() - startTime) * playbackSpeed) / 1000);
        if (elapsed === duration) pause();
      }, 200);
    }, { signal });

    const syncMotion = () => {
      if (motion.matches) pause();
      play.hidden = motion.matches;
    };
    motion.addEventListener('change', syncMotion, { signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    }, { signal });
    window.addEventListener('pagehide', pause, { signal });

    render(elapsed);
    syncMotion();
    scrub.hidden = false;
    this.cleanup = () => {
      pause();
      controller.abort();
    };
  }

  disconnectedCallback() {
    this.cleanup?.();
    delete this.cleanup;
  }
}

if (!customElements.get('dp-experiment')) customElements.define('dp-experiment', DpExperiment);

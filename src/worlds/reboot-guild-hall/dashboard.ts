/**
 * Client behaviour for the Guild Hall dashboard. Reads the server-rendered markup, redraws the
 * XP chronicle on range change / resize, and moves the quest readout. All geometry comes from
 * `charts.ts`; this module only touches the DOM.
 */
import {
  formatXp,
  QUESTS,
  RANGES,
  SAMPLE_ANCHOR,
  SAMPLE_XP,
  type RangeMonths,
} from '@/lib/data/reboot-guild-hall/sample';
import { buildXpSeries, type MonthBucket } from './charts';
import { xpChartSvg } from './chart-svg';

export function initGuildHall(): void {
  const root = document.querySelector<HTMLElement>('[data-gh-demo]');
  if (!root) return;
  if (root.dataset.ready === '1') return;
  root.dataset.ready = '1';

  const chart = root.querySelector<SVGSVGElement>('[data-gh-chart]');
  const chartWrap = root.querySelector<HTMLElement>('[data-gh-chart-wrap]');
  const grid = root.querySelector<SVGGElement>('[data-gh-grid]');
  const area = root.querySelector<SVGPathElement>('[data-gh-area]');
  const line = root.querySelector<SVGPathElement>('[data-gh-line]');
  const points = root.querySelector<SVGGElement>('[data-gh-points]');
  const xaxis = root.querySelector<SVGGElement>('[data-gh-xaxis]');
  const ymax = root.querySelector<SVGGElement>('[data-gh-ymax]');
  const summary = root.querySelector<HTMLElement>('[data-gh-summary]');
  const table = root.querySelector<HTMLTableSectionElement>('[data-gh-table]');
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="gh-range"]'));
  const questButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-quest-index]'));
  const questReadout = root.querySelector<HTMLElement>('[data-gh-quest-readout]');
  if (!chart || !chartWrap || !grid || !area || !line || !points || !xaxis || !ymax || !summary || !table) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pending: number | undefined;
  let resizeFrame = 0;
  let lastWidth = 0;

  const checkedRange = (): RangeMonths => {
    const found = radios.find((r) => r.checked);
    return RANGES.find((r) => String(r) === found?.value) ?? 12;
  };

  const draw = (months: RangeMonths, animate: boolean): void => {
    const series = buildXpSeries(SAMPLE_XP, months, SAMPLE_ANCHOR);
    const width = chartWrap.clientWidth > 0 ? chartWrap.clientWidth : 320;
    lastWidth = Math.round(width);
    const svg = xpChartSvg(
      series.cumulative,
      series.buckets.map((b) => b.label),
      width,
    );

    const apply = (): void => {
      chart.setAttribute('viewBox', svg.viewBox);
      chart.setAttribute('width', String(svg.width));
      chart.setAttribute('height', String(svg.height));
      grid.innerHTML = svg.grid;
      area.setAttribute('d', svg.area);
      line.setAttribute('d', svg.line);
      points.innerHTML = svg.points;
      xaxis.innerHTML = svg.xaxis;
      ymax.innerHTML = svg.ymax;

      const rows = series.buckets
        .map((b, i) => {
          const [year = ''] = b.key.split('-');
          return `<tr><td>${b.label} ${year}</td><td>${formatXp(b.amount)}</td><td>${formatXp(series.cumulative[i] ?? 0)}</td></tr>`;
        })
        .join('');
      table.innerHTML = rows;

      const peak = series.buckets.reduce<MonthBucket | null>(
        (best, bucket) => (best === null || bucket.amount > best.amount ? bucket : best),
        null,
      );
      summary.textContent = `${months} months · ${formatXp(series.total)} XP · peak ${peak ? `${peak.label} (${formatXp(peak.amount)})` : 'none'}`;
      chartWrap.dataset.live = '1';
      chartWrap.classList.remove('is-swapping');
    };

    window.clearTimeout(pending);
    if (!animate || reduced.matches) {
      apply();
      return;
    }
    chartWrap.classList.add('is-swapping');
    pending = window.setTimeout(apply, 150);
  };

  const onRange = (): void => draw(checkedRange(), true);

  for (const radio of radios) radio.addEventListener('change', onRange);

  const reflow = (): void => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      if (Math.round(chartWrap.clientWidth) === lastWidth) return;
      draw(checkedRange(), false);
    });
  };
  const observer = new ResizeObserver(reflow);
  observer.observe(chartWrap);
  root.addEventListener('demo:reset', reflow);

  const selectQuest = (index: number): void => {
    const quest = QUESTS[index];
    if (!quest) return;
    for (const button of questButtons) {
      button.setAttribute('aria-pressed', button.dataset.questIndex === String(index) ? 'true' : 'false');
      button.classList.toggle('is-active', button.dataset.questIndex === String(index));
    }
    if (questReadout) {
      questReadout.innerHTML = `<span class="gh-quest-readout__title">${quest.title}</span> · ${quest.state} · ${quest.date} · ${formatXp(quest.xp)} XP — ${quest.note}`;
    }
  };

  for (const button of questButtons) {
    const index = Number(button.dataset.questIndex ?? '-1');
    button.addEventListener('click', () => selectQuest(index));
    button.addEventListener('focus', () => selectQuest(index));
  }

  draw(checkedRange(), false);
  selectQuest(Number(root.dataset.questSelected ?? '0'));
}

import { trySolve, type LeminSolution } from '@/lib/algorithms/lemin';
import { LM_DEFAULT_PRESET, LM_PRESETS, LM_SEARCH_BUDGET } from '@/lib/data/lem-in-3d/fixtures';
import {
  activeTunnelKeys,
  colonyPlot,
  initialPlayback,
  reducePlayback,
  replayAnts,
  type PlaybackAction,
} from '@/lib/data/lem-in-3d/simulator-helpers';

function svgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number | undefined>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined) element.setAttribute(name, String(value));
  }
  return element;
}

export function mountSimulator(root: HTMLElement): void {
  // The selectors are supplied together by World.astro.
  const controls = root.querySelector<HTMLFieldSetElement>('[data-lm-controls]')!;
  const picker = root.querySelector<HTMLSelectElement>('[data-lm-preset]')!;
  const speed = root.querySelector<HTMLSelectElement>('[data-lm-speed]')!;
  const back = root.querySelector<HTMLButtonElement>('[data-lm-action="prev"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-lm-action="next"]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-lm-action="toggle"]')!;
  const playLabel = root.querySelector('[data-lm-play-label]')!;
  const title = root.querySelector('[data-lm-graph-title]')!;
  const tunnels = root.querySelector<SVGGElement>('[data-lm-tunnels]')!;
  const rooms = root.querySelector<SVGGElement>('[data-lm-rooms]')!;
  const ants = root.querySelector<SVGGElement>('[data-lm-ants]')!;
  const routes = root.querySelector('[data-lm-routes]')!;
  const turn = root.querySelector('[data-lm-turn]')!;
  const arrived = root.querySelector('[data-lm-arrived]')!;
  const summary = root.querySelector('[data-lm-summary]')!;
  const error = root.querySelector<HTMLElement>('[data-lm-error]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const interval = () => 800 / Number(speed.value);

  let solution: LeminSolution;
  let state = initialPlayback();
  let timer: number | undefined;
  let roomPoints = new Map<string, { x: number; y: number }>();
  let activeLines = new Map<string, SVGLineElement>();
  let mapLabel = '';
  let loadedPreset = '';

  function renderTurn(animate: boolean) {
    const { graph } = solution;
    const replay = replayAnts(graph, solution, state.turn);
    const active = activeTunnelKeys(solution, state.turn);
    for (const [key, line] of activeLines) line.toggleAttribute('data-active', active.has(key));

    turn.textContent = `${state.turn} of ${state.total}`;
    arrived.textContent = `${replay.arrived} of ${graph.antCount}`;
    summary.textContent = `${mapLabel}. Turn ${state.turn} of ${state.total}. ${replay.arrived} of ${graph.antCount} ants at end. ${replay.waiting} waiting at start.`;
    const startCount = rooms.querySelector('[data-endpoint="start"] .lm-room-count');
    const endCount = rooms.querySelector('[data-endpoint="end"] .lm-room-count');
    if (startCount) startCount.textContent = String(replay.waiting);
    if (endCount) endCount.textContent = String(replay.arrived);

    ants.replaceChildren();
    const movedFrom = new Map(solution.turns[state.turn - 1]?.moves.map((move) => [move.ant, move.from]));
    const positions = new Map(replay.inTransit);
    if (animate) {
      for (const move of solution.turns[state.turn - 1]?.moves ?? []) {
        if (move.to === graph.end) positions.set(move.ant, move.to);
      }
    }
    for (const [id, name] of positions) {
      const point = roomPoints.get(name)!;
      const marker = svgElement('circle', { class: 'lm-ant', cx: point.x, cy: point.y });
      ants.append(marker);
      const from = movedFrom.get(id);
      if (!animate || from === undefined) continue;
      const source = roomPoints.get(from)!;
      const distance = `translate(${source.x - point.x}px, ${source.y - point.y}px)`;
      const animation = marker.animate([
        { transform: distance },
        { transform: 'translate(0, 0)' },
      ], { duration: Math.min(330, interval() * 0.7), easing: 'ease-out' });
      if (name === graph.end) animation.onfinish = () => marker.remove();
    }
  }

  function dispatch(action: PlaybackAction) {
    clearTimeout(timer);
    const oldTurn = state.turn;
    state = reducePlayback(state, action);
    if (state.turn !== oldTurn || action.type === 'load') {
      renderTurn(!motion.matches && state.turn === oldTurn + 1);
    }
    back.setAttribute('aria-disabled', String(state.turn === 0));
    next.setAttribute('aria-disabled', String(state.turn === state.total));
    playLabel.textContent = state.playing ? 'Pause' : 'Play';
    play.toggleAttribute('data-playing', state.playing);
    if (state.playing) timer = window.setTimeout(() => dispatch({ type: 'tick' }), interval());
  }

  function loadPreset(id: string) {
    const preset = LM_PRESETS.find((candidate) => candidate.id === id) ?? LM_DEFAULT_PRESET;
    const result = trySolve(preset.map, LM_SEARCH_BUDGET);
    if (!result.ok) {
      error.hidden = false;
      error.textContent = `Could not load ${preset.label}. ${result.message}`;
      if (loadedPreset) picker.value = loadedPreset;
      dispatch({ type: 'pause' });
      return;
    }

    error.hidden = true;
    error.textContent = '';
    solution = result.solution;
    mapLabel = preset.label;
    loadedPreset = preset.id;
    const plot = colonyPlot(solution.graph, solution);
    title.textContent = `${mapLabel} colony graph`;
    roomPoints = new Map(plot.rooms.map((room) => [room.name, room]));
    activeLines = new Map(plot.edges.map(({ key, coordinates, hue }) => [
      key,
      svgElement('line', { class: 'lm-tunnel', ...coordinates, stroke: hue, 'data-selected': hue ? '' : undefined }),
    ]));
    tunnels.replaceChildren(...activeLines.values());
    rooms.replaceChildren(...plot.rooms.map(({ name, x, y, endpoint, hue }) => {
      const group = svgElement('g', { transform: `translate(${x} ${y})`, color: hue, 'data-endpoint': endpoint });
      const label = svgElement('text', { class: 'lm-room-label', 'text-anchor': 'middle' });
      label.textContent = endpoint ? `##${endpoint}` : name;
      group.append(svgElement('circle', { class: 'lm-room' }), label);
      if (endpoint) {
        group.append(svgElement('text', { class: 'lm-room-count', 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
      }
      return group;
    }));
    routes.replaceChildren(...plot.routes.map(({ hue, rooms: names, tunnels: hops, ants: count }) => {
      const route = document.createElement('li');
      route.className = 'lm-route';
      route.style.setProperty('--lm-route', hue);
      const label = document.createElement('p');
      label.className = 'lm-route__rooms';
      label.textContent = names;
      const stats = document.createElement('p');
      stats.className = 'lm-route__stats';
      stats.textContent = `${hops} ${hops === 1 ? 'tunnel' : 'tunnels'} · ${count} ${count === 1 ? 'ant' : 'ants'}`;
      route.append(label, stats);
      return route;
    }));
    dispatch({ type: 'load', total: solution.turns.length });
    controls.disabled = false;
  }

  loadPreset(picker.value);
  picker.addEventListener('change', () => loadPreset(picker.value));
  speed.addEventListener('change', () => {
    if (state.playing) dispatch({ type: 'play' });
  });
  for (const button of controls.querySelectorAll<HTMLButtonElement>('[data-lm-action]')) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const type = button.dataset.lmAction as 'prev' | 'next' | 'toggle' | 'reset';
      dispatch({ type });
    });
  }
  motion.addEventListener('change', () => {
    if (motion.matches && solution) renderTurn(false);
  });
  const pause = () => dispatch({ type: 'pause' });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', pause);
}

/** Static page data for the LinearLab world. */
import type { DiagramGraph } from '@/lib/diagram/layout';

/**
 * How the original app is put together, from `RESEARCH/projects/linearlab.md` §3 (verified
 * against the repository).
 */
export const ARCHITECTURE: DiagramGraph = {
  nodes: [
    {
      id: 'ui',
      label: 'Next.js workspace and matrix editor',
      layer: 'interface',
      detail: 'Matrix cells are edited and passed on as strings.',
    },
    {
      id: 'rational',
      label: 'BigInt rational parser',
      layer: 'domain',
      detail: 'Turns each string into an immutable fraction in lowest terms.',
    },
    {
      id: 'reduce',
      label: 'Gauss–Jordan and system analysis',
      layer: 'domain',
      detail: 'Produces the numbered trace, pivot and free columns, and the classification.',
    },
    {
      id: 'play',
      label: 'Trace, solution and SVG plot',
      layer: 'presentation',
      detail: 'Plays the steps both ways and draws two-variable systems.',
    },
  ],
  edges: [
    { from: 'ui', to: 'rational', label: 'cell strings' },
    { from: 'rational', to: 'reduce', label: 'exact matrix' },
    { from: 'reduce', to: 'play', label: 'steps and solution' },
  ],
};

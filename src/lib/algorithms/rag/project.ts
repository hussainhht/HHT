/**
 * Deterministic 2D PCA via power iteration with Gram-Schmidt deflation.
 * Projects high-dimensional chunk embeddings and live query vectors into 2D
 * for scatter-plot visualisation.
 * Pure TypeScript — zero external linear-algebra dependencies.
 */

import type { PCA2DModel, PCAOptions, ProjectedPoint } from './types';

export const DEFAULT_PCA_SEED = 42;
export const DEFAULT_PCA_ITERATIONS = 80;

/**
 * Mulberry32 deterministic PRNG returning values in [0, 1).
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dot64(a: Float64Array, b: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] ?? 0) * (b[i] ?? 0);
  }
  return sum;
}

function norm64(v: Float64Array): number {
  return Math.sqrt(dot64(v, v));
}

function normalizeInPlace(v: Float64Array): number {
  const n = norm64(v);
  if (n > 1e-12) {
    for (let i = 0; i < v.length; i++) {
      v[i] = (v[i] ?? 0) / n;
    }
    return n;
  }
  v.fill(0);
  return 0;
}

function canonicalizeSign(v: Float64Array): void {
  let maxAbs = 0;
  let maxIdx = 0;
  for (let i = 0; i < v.length; i++) {
    const absVal = Math.abs(v[i] ?? 0);
    if (absVal > maxAbs) {
      maxAbs = absVal;
      maxIdx = i;
    }
  }
  if ((v[maxIdx] ?? 0) < 0) {
    for (let i = 0; i < v.length; i++) {
      v[i] = -(v[i] ?? 0);
    }
  }
}

/**
 * Compute covariance-vector product: out = (1 / N) * X^T * (X * v)
 * without materializing the D x D covariance matrix.
 */
function covarianceMultiply(
  centered: readonly Float64Array[],
  v: Float64Array,
  out: Float64Array,
): void {
  out.fill(0);
  const n = centered.length;
  if (n === 0) {
    return;
  }

  for (let rowIdx = 0; rowIdx < n; rowIdx++) {
    const row = centered[rowIdx];
    if (row === undefined) {
      continue;
    }
    const proj = dot64(row, v);
    if (proj === 0) {
      continue;
    }
    for (let d = 0; d < row.length; d++) {
      out[d] = (out[d] ?? 0) + (row[d] ?? 0) * proj;
    }
  }

  const invN = 1 / n;
  for (let d = 0; d < out.length; d++) {
    out[d] = (out[d] ?? 0) * invN;
  }
}

function orthogonalizeAgainst(
  target: Float64Array,
  basis: Float64Array,
): void {
  const proj = dot64(target, basis);
  for (let i = 0; i < target.length; i++) {
    target[i] = (target[i] ?? 0) - proj * (basis[i] ?? 0);
  }
}

function runPowerIteration(
  centered: readonly Float64Array[],
  dims: number,
  rng: () => number,
  iterations: number,
  deflateAgainst?: Float64Array,
): { readonly component: Float64Array; readonly eigenvalue: number } {
  const v = new Float64Array(dims);
  for (let d = 0; d < dims; d++) {
    v[d] = rng() * 2 - 1;
  }

  if (deflateAgainst !== undefined) {
    orthogonalizeAgainst(v, deflateAgainst);
  }
  if (normalizeInPlace(v) === 0) {
    return { component: new Float64Array(dims), eigenvalue: 0 };
  }

  const next = new Float64Array(dims);
  for (let iter = 0; iter < iterations; iter++) {
    covarianceMultiply(centered, v, next);
    if (deflateAgainst !== undefined) {
      orthogonalizeAgainst(next, deflateAgainst);
    }
    const magnitude = normalizeInPlace(next);
    if (magnitude <= 1e-12) {
      return { component: new Float64Array(dims), eigenvalue: 0 };
    }
    v.set(next);
  }

  canonicalizeSign(v);
  covarianceMultiply(centered, v, next);
  const eigenvalue = Math.max(0, dot64(v, next));

  return { component: v, eigenvalue };
}

/**
 * Fit a deterministic 2-component PCA model over equal-length vectors.
 */
export function fitPCA2D(
  vectors: readonly Float32Array[],
  opts?: PCAOptions,
): PCA2DModel {
  const seed = opts?.seed ?? DEFAULT_PCA_SEED;
  const iterations = Math.max(10, opts?.iterations ?? DEFAULT_PCA_ITERATIONS);
  const first = vectors[0];

  if (first === undefined || first.length === 0) {
    return {
      dims: 0,
      mean: new Float64Array(0),
      components: [new Float64Array(0), new Float64Array(0)],
      eigenvalues: [0, 0],
      explainedVarianceRatio: [0, 0],
      totalVariance: 0,
      seed,
    };
  }

  const dims = first.length;
  const n = vectors.length;
  const mean = new Float64Array(dims);

  for (const vec of vectors) {
    if (vec.length !== dims) {
      throw new Error(
        `PCA input vector length mismatch: expected ${String(dims)}, got ${String(vec.length)}`,
      );
    }
    for (let d = 0; d < dims; d++) {
      mean[d] = (mean[d] ?? 0) + (vec[d] ?? 0);
    }
  }
  for (let d = 0; d < dims; d++) {
    mean[d] = (mean[d] ?? 0) / n;
  }

  const centered: Float64Array[] = [];
  let sumSqTotal = 0;
  for (const vec of vectors) {
    const row = new Float64Array(dims);
    for (let d = 0; d < dims; d++) {
      const diff = (vec[d] ?? 0) - (mean[d] ?? 0);
      row[d] = diff;
      sumSqTotal += diff * diff;
    }
    centered.push(row);
  }

  const totalVariance = n > 0 ? sumSqTotal / n : 0;
  if (n <= 1 || totalVariance <= 1e-12) {
    return {
      dims,
      mean,
      components: [new Float64Array(dims), new Float64Array(dims)],
      eigenvalues: [0, 0],
      explainedVarianceRatio: [0, 0],
      totalVariance,
      seed,
    };
  }

  const rng = createSeededRng(seed);
  const firstPc = runPowerIteration(centered, dims, rng, iterations);
  const secondPc = runPowerIteration(
    centered,
    dims,
    rng,
    iterations,
    firstPc.component,
  );

  // Enforce descending eigenvalue ordering defensively
  let c1 = firstPc.component;
  let c2 = secondPc.component;
  let e1 = firstPc.eigenvalue;
  let e2 = secondPc.eigenvalue;

  if (e2 > e1) {
    [c1, c2] = [c2, c1];
    [e1, e2] = [e2, e1];
  }

  const ratio1 = totalVariance > 0 ? Math.min(1, e1 / totalVariance) : 0;
  const ratio2 = totalVariance > 0 ? Math.min(1, e2 / totalVariance) : 0;

  return {
    dims,
    mean,
    components: [c1, c2],
    eigenvalues: [e1, e2],
    explainedVarianceRatio: [ratio1, ratio2],
    totalVariance,
    seed,
  };
}

/**
 * Project a single vector into the fitted 2D PCA space.
 */
export function projectVector2D(
  vector: Float32Array,
  model: PCA2DModel,
): { readonly x: number; readonly y: number } {
  if (model.dims === 0) {
    return { x: 0, y: 0 };
  }
  if (vector.length !== model.dims) {
    throw new Error(
      `PCA projection dimension mismatch: expected ${String(model.dims)}, got ${String(vector.length)}`,
    );
  }

  const [pc1, pc2] = model.components;
  let x = 0;
  let y = 0;
  for (let d = 0; d < model.dims; d++) {
    const centeredVal = (vector[d] ?? 0) - (model.mean[d] ?? 0);
    x += centeredVal * (pc1[d] ?? 0);
    y += centeredVal * (pc2[d] ?? 0);
  }

  return { x, y };
}

/**
 * Project a list of embeddings with matching IDs into 2D coordinates.
 */
export function projectAll2D(
  vectors: readonly Float32Array[],
  ids: readonly string[],
  model: PCA2DModel,
): ProjectedPoint[] {
  const points: ProjectedPoint[] = [];
  for (let i = 0; i < vectors.length; i++) {
    const vec = vectors[i];
    const id = ids[i];
    if (vec === undefined || id === undefined) {
      continue;
    }
    const { x, y } = projectVector2D(vec, model);
    points.push({ id, x, y });
  }
  return points;
}

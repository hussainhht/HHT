import { describe, expect, it } from 'vitest';
import { NP_ARCH_NODES } from '@/lib/data/null-pointer-forum/architecture';
import { NP_CATEGORY_THEMES, getCategoryTheme } from '@/lib/data/null-pointer-forum/themes';
import {
  REQUEST_PRESETS,
  buildLifecycleTrace,
  getRequestPreset,
  rowsTouchedThrough,
  stepIndex,
  type LifecycleStage,
  type RequestId,
} from './lifecycle';

const EXPECTED_FULL_ORDER: readonly LifecycleStage[] = [
  'route',
  'session',
  'handler',
  'service',
  'query',
  'template',
  'response',
];

const VALID_NODE_IDS = new Set(NP_ARCH_NODES.map((n) => n.id));

describe('Null Pointer request lifecycle model', () => {
  it('defines all four real forum requests', () => {
    expect(REQUEST_PRESETS.map((r) => r.id)).toEqual(['home', 'login', 'create-post', 'react']);
    expect(getRequestPreset('home').path).toBe('/');
    expect(getRequestPreset('login').path).toBe('/login');
    expect(getRequestPreset('create-post').path).toBe('/create-post');
    expect(getRequestPreset('react').path).toBe('/post-reaction');
  });

  it.each(['home', 'login', 'create-post', 'react'] as const)(
    'produces the ordered 7-stage pipeline on the happy path for %s',
    (id: RequestId) => {
      const trace = buildLifecycleTrace(id, { hasSession: id !== 'login', validCredentials: true });
      expect(trace.guardTriggered).toBe(false);
      expect(trace.steps).toHaveLength(7);
      expect(trace.steps.map((s) => s.stage)).toEqual(EXPECTED_FULL_ORDER);

      trace.steps.forEach((step, idx) => {
        expect(step.index).toBe(idx);
        expect(step.total).toBe(7);
        expect(VALID_NODE_IDS.has(step.primaryNode)).toBe(true);
        step.activeNodes.forEach((nid) => expect(VALID_NODE_IDS.has(nid)).toBe(true));
        expect(step.narration.length).toBeGreaterThan(20);
        expect(step.responseReady).toBe(idx === 6);
      });

      const queryStep = trace.steps.find((s) => s.stage === 'query');
      expect(queryStep?.sql).not.toBeNull();
      expect(queryStep?.rowsTouched.length).toBeGreaterThan(0);
    },
  );

  it('includes parameterized SQLite placeholders and HttpOnly SameSite=Lax cookie flags', () => {
    const login = buildLifecycleTrace('login', { validCredentials: true });
    expect(login.statusCode).toBe(303);
    expect(login.responseHeaders.some((h) => h.includes('HttpOnly') && h.includes('SameSite=Lax'))).toBe(true);
    expect(login.featuredSql.statement).toContain('WHERE email = ? OR username = ?');
    expect(login.featuredSql.statement).toContain('INSERT INTO sessions');

    const create = buildLifecycleTrace('create-post', { hasSession: true });
    expect(create.featuredSql.statement).toContain('INSERT INTO posts (title, content, user_id, created_at)');
    expect(create.featuredSql.statement).toContain('VALUES (?, ?, ?');
    expect(create.featuredSql.statement).toContain('INSERT INTO post_categories');

    const home = buildLifecycleTrace('home', { hasSession: true });
    expect(home.featuredSql.statement).toContain('WITH engagement AS');
    expect(home.featuredSql.statement).toContain('featured_score');
  });

  describe('guard branches', () => {
    it('redirects unauthenticated POST /create-post to /login before touching SQLite', () => {
      const trace = buildLifecycleTrace('create-post', { hasSession: false });
      expect(trace.guardTriggered).toBe(true);
      expect(trace.statusCode).toBe(303);
      expect(trace.responseHeaders).toContain('Location: /login');
      expect(trace.steps.map((s) => s.stage)).toEqual(['route', 'session', 'response']);
      expect(trace.totalRowsTouched).toEqual([]);
      expect(rowsTouchedThrough(trace, 2)).toEqual([]);
    });

    it('redirects unauthenticated POST /post-reaction to /post/42?error=Please+log+in+to+react', () => {
      const trace = buildLifecycleTrace('react', { hasSession: false });
      expect(trace.guardTriggered).toBe(true);
      expect(trace.statusCode).toBe(303);
      expect(trace.responseHeaders).toContain('Location: /post/42?error=Please+log+in+to+react');
      expect(trace.steps.map((s) => s.stage)).toEqual(['route', 'session', 'response']);
      expect(trace.totalRowsTouched).toEqual([]);
    });

    it('keeps GET / public when no session_id cookie is sent (guest view, no redirect)', () => {
      const trace = buildLifecycleTrace('home', { hasSession: false });
      expect(trace.guardTriggered).toBe(false);
      expect(trace.statusCode).toBe(200);
      expect(trace.steps).toHaveLength(7);
      expect(trace.totalRowsTouched.some((r) => r.table === 'sessions')).toBe(false);
      expect(trace.totalRowsTouched.some((r) => r.table === 'posts')).toBe(true);
    });

    it('rejects bad password on POST /login with 401 Unauthorized and skips session insert', () => {
      const trace = buildLifecycleTrace('login', { validCredentials: false });
      expect(trace.guardTriggered).toBe(true);
      expect(trace.statusCode).toBe(401);
      expect(trace.responseHeaders.some((h) => h.startsWith('Set-Cookie:'))).toBe(false);
      expect(trace.totalRowsTouched.map((r) => r.table)).toEqual(['users']);
    });
  });

  it('clamps stepIndex and accumulates rowsTouchedThrough monotonically', () => {
    const trace = buildLifecycleTrace('create-post', { hasSession: true });
    expect(stepIndex(trace, 0, -1)).toBe(0);
    expect(stepIndex(trace, 0, 1)).toBe(1);
    expect(stepIndex(trace, 6, 1)).toBe(6);

    expect(rowsTouchedThrough(trace, 0)).toHaveLength(0);
    expect(rowsTouchedThrough(trace, 1)).toHaveLength(1);
    expect(rowsTouchedThrough(trace, 4)).toHaveLength(4);
    expect(rowsTouchedThrough(trace, 6)).toEqual(trace.totalRowsTouched);
  });

  it('exposes all 8 seeded language category palettes from categoryhand.go', () => {
    expect(NP_CATEGORY_THEMES).toHaveLength(8);
    expect(getCategoryTheme('golang').accent).toBe('#00d4ff');
    expect(getCategoryTheme('python').accent).toBe('#3776ab');
    expect(getCategoryTheme('javascript').accent).toBe('#f7df1e');
    expect(getCategoryTheme('rust').accent).toBe('#dea584');
    expect(getCategoryTheme('ruby').accent).toBe('#d70037');
    expect(getCategoryTheme('java').sourceAccent).toBe('#d34949ff');
    expect(getCategoryTheme('unknown-slug').slug).toBe('golang');
  });
});

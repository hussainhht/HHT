/**
 * TypeScript declarations for the vendored HHT.js framework modules (commit fa2bcf3).
 * Source: https://github.com/hussainhht/HHT.js/tree/fa2bcf3/framework
 */

export type HhtChild = HhtVNode | string | number | boolean | null | undefined | readonly HhtChild[];

export type HhtStyle = string | Record<string, string | number | null | undefined> | null | undefined;

export type HhtRefCallback<E extends Element = Element> = ((element: E | null) => void) | null | undefined;

export type HhtEventHandler = ((event: Event) => void) | null | undefined;

export interface HhtAttrs {
  key?: string | number | undefined;
  ref?: HhtRefCallback | undefined;
  style?: HhtStyle;
  [attr: string]: string | number | boolean | HhtRefCallback | HhtStyle | HhtEventHandler | undefined;
}

export interface HhtVNode {
  readonly tag: string;
  readonly attrs: HhtAttrs;
  readonly children: readonly (HhtVNode | string | number)[];
}

export type Unsubscribe = () => void;

export interface HhtStore<T> {
  get(): T;
  set(newValue: T | ((previous: T) => T)): void;
  subscribe(listener: (value: T) => void): Unsubscribe;
}

export interface HhtRouter {
  register(path: string): HhtRouter;
  navigate(path: string): void;
  start(): void;
  getCurrentRoute(): string;
  getCurrentView(renderRoute: (path: string) => HhtVNode): HhtVNode;
  subscribe(listener: (path: string) => void): Unsubscribe;
}

export function createElement(
  tag: string,
  attrs?: HhtAttrs,
  children?: HhtChild,
): HhtVNode;

export function mount(target: string | Element, node: HhtVNode): void;

export function render(target: string | Element, node: HhtVNode): void;

export function unmount(target: string | Element): void;

export function state<T>(initialValue: T): HhtStore<T>;

export function createRouter(): HhtRouter;

export function on(
  target: EventTarget,
  eventName: string,
  handler: (event: Event) => void,
  options?: boolean | AddEventListenerOptions,
): Unsubscribe;

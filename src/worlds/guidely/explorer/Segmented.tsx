import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface SegOption<T extends string> {
  readonly id: T;
  readonly label: ReactNode;
  /** Text announced by screen readers instead of the visible label. */
  readonly name?: string;
  readonly hint?: string;
}

interface SegmentedProps<T extends string> {
  readonly label: string;
  readonly options: readonly SegOption<T>[];
  readonly value: T | null;
  readonly onChange: (id: T) => void;
  readonly className?: string;
  readonly optionClassName?: string;
}

/**
 * Radio group with roving tabindex: Tab enters once, arrow keys move and select, Home/End jump.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  optionClassName,
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = options.length;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number): void => {
    let next = i;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % n;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + n) % n;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = n - 1;
    else return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    onChange(option.id);
    refs.current[next]?.focus();
  };

  const tabStop = options.findIndex((o) => o.id === value);

  return (
    <div role="radiogroup" aria-label={label} className={className}>
      {options.map((option, i) => {
        const checked = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.name}
            title={option.hint}
            tabIndex={checked || (tabStop === -1 && i === 0) ? 0 : -1}
            className={optionClassName}
            data-checked={checked}
            onClick={() => onChange(option.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

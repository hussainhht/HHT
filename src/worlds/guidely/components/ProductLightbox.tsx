import { useCallback, useEffect, useRef, useState } from 'react';

export interface ShowcaseShot {
  id: string;
  src: string;
  width: number;
  height: number;
  title: string;
  category: string;
  capability: string;
  caption: string;
  provenance: string;
  alt: string;
}

interface Props {
  shots: ShowcaseShot[];
}

export default function ProductLightbox({ shots }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastTriggerIndex = useRef<number | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const openShot = useCallback((idx: number) => {
    lastTriggerIndex.current = idx;
    setActiveIndex(idx);
  }, []);

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
  }, []);

  const stepShot = useCallback(
    (delta: number) => {
      setActiveIndex((prev) => {
        if (prev === null) return null;
        return (prev + delta + shots.length) % shots.length;
      });
    },
    [shots.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeIndex !== null) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      if (lastTriggerIndex.current !== null) {
        triggerRefs.current[lastTriggerIndex.current]?.focus();
      }
    }
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShot(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShot(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, stepShot]);

  const active = activeIndex !== null ? shots[activeIndex] : null;

  return (
    <div className="gd-showcase" data-testid="product-showcase" data-hydrated={hydrated ? 'true' : 'false'}>
      <div className="gd-shot-grid">
        {shots.map((shot, idx) => (
          <article className="gd-shot-card" key={shot.id}>
            <button
              ref={(el) => {
                triggerRefs.current[idx] = el;
              }}
              type="button"
              className="gd-shot-trigger"
              onClick={() => openShot(idx)}
              aria-label={`Expand screenshot: ${shot.title}`}
            >
              <div className="gd-shot-frame">
                <img
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  loading="lazy"
                  decoding="async"
                />
                <span className="gd-shot-zoom t-mono" aria-hidden="true">
                  Expand ↗
                </span>
              </div>
            </button>
            <div className="gd-shot-meta">
              <div className="gd-shot-head">
                <span className="gd-pill gd-pill--accent">{shot.category}</span>
                <span className="gd-shot-prov t-mono">{shot.provenance}</span>
              </div>
              <h3 className="gd-shot-title">{shot.title}</h3>
              <p className="gd-shot-cap">{shot.caption}</p>
              <p className="gd-shot-cap-sub t-mono">{shot.capability}</p>
            </div>
          </article>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        className="gd-lightbox"
        aria-label={active ? `Screenshot preview: ${active.title}` : 'Screenshot preview'}
        onCancel={(e) => {
          e.preventDefault();
          closeLightbox();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeLightbox();
        }}
      >
        {active && (
          <div className="gd-lightbox__inner">
            <header className="gd-lightbox__bar">
              <div className="gd-lightbox__titles">
                <span className="gd-pill gd-pill--accent">{active.category}</span>
                <h3 className="gd-lightbox__heading">{active.title}</h3>
                <span className="gd-lightbox__count t-mono">
                  {activeIndex! + 1} / {shots.length}
                </span>
              </div>
              <div className="gd-lightbox__controls">
                <button
                  type="button"
                  className="gd-btn-ghost"
                  onClick={() => stepShot(-1)}
                  aria-label="Previous screenshot"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  className="gd-btn-ghost"
                  onClick={() => stepShot(1)}
                  aria-label="Next screenshot"
                >
                  Next →
                </button>
                <button
                  type="button"
                  className="gd-btn-primary"
                  onClick={closeLightbox}
                  aria-label="Close screenshot viewer"
                >
                  Close ✕
                </button>
              </div>
            </header>

            <div className="gd-lightbox__stage">
              <img src={active.src} alt={active.alt} width={active.width} height={active.height} />
            </div>

            <footer className="gd-lightbox__foot">
              <p>{active.caption}</p>
              <span className="t-mono gd-muted-text">{active.provenance}</span>
            </footer>
          </div>
        )}
      </dialog>
    </div>
  );
}

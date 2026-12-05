import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1800;
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (elapsed < duration) {
        frameId = requestAnimationFrame(tick);
      } else {
        setTimeout(onComplete, 160);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [onComplete]);

  return (
    <div className="cethar-bg-mesh fixed inset-0 z-50 flex flex-col items-center justify-center px-6">
      <div className="cethar-grid-overlay pointer-events-none absolute inset-0 opacity-75" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        {/* Colourful 3D Rotating Cube Emblem */}
        <div className="scene-3d relative mb-10 flex h-36 w-36 items-center justify-center">
          <div
            className="orbit-ring-3d pointer-events-none absolute h-44 w-44 rounded-full border-2 border-cyan-400/50"
            style={{
              boxShadow:
                '0 0 32px rgba(6, 182, 212, 0.4), inset 0 0 20px rgba(139, 92, 246, 0.35)',
            }}
          />

          <div className="cube-3d-spin relative h-24 w-24">
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-xl border border-cyan-300/60 bg-gradient-to-br from-cyan-600/90 via-blue-700/90 to-violet-700/90 shadow-[0_0_30px_rgba(56,189,248,0.55)]"
              style={{ transform: 'translateZ(48px)' }}
            >
              <span className="font-display text-lg font-extrabold tracking-wider text-white">
                CETHAR
              </span>
              <span className="font-mono-tabular text-xs font-bold tracking-widest text-amber-300">
                P+A
              </span>
            </div>
            <div
              className="absolute inset-0 flex flex-col items-center justify-center rounded-xl border border-fuchsia-300/50 bg-gradient-to-br from-violet-700/90 to-fuchsia-700/90"
              style={{ transform: 'rotateY(180deg) translateZ(48px)' }}
            >
              <span className="font-display text-xl font-extrabold text-white">2027</span>
            </div>
            <div
              className="absolute inset-0 flex items-center justify-center rounded-xl border border-emerald-300/50 bg-gradient-to-br from-emerald-600/90 to-teal-700/90"
              style={{ transform: 'rotateY(90deg) translateZ(48px)' }}
            >
              <span className="font-display text-sm font-bold tracking-widest text-white">
                P+A
              </span>
            </div>
            <div
              className="absolute inset-0 flex items-center justify-center rounded-xl border border-amber-300/50 bg-gradient-to-br from-amber-500/90 to-rose-600/90"
              style={{ transform: 'rotateY(-90deg) translateZ(48px)' }}
            >
              <span className="font-mono-tabular text-xs font-bold text-white">
                1–100
              </span>
            </div>
            <div
              className="absolute inset-0 rounded-xl border border-sky-300/45 bg-gradient-to-br from-sky-400/50 to-indigo-600/60"
              style={{ transform: 'rotateX(90deg) translateZ(48px)' }}
            />
            <div
              className="absolute inset-0 rounded-xl border border-purple-400/35 bg-slate-950/95"
              style={{ transform: 'rotateX(-90deg) translateZ(48px)' }}
            />
          </div>
        </div>

        <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Welcome to{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent">
            CETHAR P+A
          </span>
        </h1>
        <p className="mt-2 text-sm font-medium text-slate-200">
          Personal 2027 Attendance &amp; Overtime Tracker
        </p>

        <div className="mt-8 w-full max-w-xs">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
            <span>Loading 2027 Workspace</span>
            <span className="font-mono-tabular font-semibold text-cyan-300">{progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border border-indigo-400/30 bg-slate-950/90 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-500 transition-all duration-100"
              style={{
                width: `${progress}%`,
                boxShadow: '0 0 14px rgba(56, 189, 248, 0.75)',
              }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="btn-3d-silver mt-6 rounded-xl px-4 py-2 text-xs font-semibold text-slate-100"
        >
          Open Now
        </button>
      </div>
    </div>
  );
}

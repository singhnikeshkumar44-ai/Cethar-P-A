import { useEffect, useState } from 'react';
import { Play, RotateCcw, Square } from 'lucide-react';
import { pianoEngine } from '../utils/pianoEngine';

const NUMBERS_1_TO_100 = Array.from({ length: 100 }, (_, i) => i + 1);

const BOX_GRADIENTS = [
  'bg-gradient-to-br from-cyan-600/80 to-blue-800/90',
  'bg-gradient-to-br from-blue-600/80 to-indigo-800/90',
  'bg-gradient-to-br from-violet-600/80 to-purple-800/90',
  'bg-gradient-to-br from-fuchsia-600/80 to-pink-800/90',
  'bg-gradient-to-br from-rose-600/80 to-orange-700/90',
  'bg-gradient-to-br from-amber-500/80 to-orange-700/90',
  'bg-gradient-to-br from-emerald-500/80 to-teal-800/90',
  'bg-gradient-to-br from-teal-500/80 to-cyan-800/90',
];

export function CountingBoxes3D() {
  const [selectedNumber, setSelectedNumber] = useState<number>(1);
  const [waveNumber, setWaveNumber] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (!isAnimating) return;

    let current = 1;
    setWaveNumber(1);
    const interval = window.setInterval(() => {
      current += 1;
      if (current > 100) {
        window.clearInterval(interval);
        setIsAnimating(false);
        setWaveNumber(100);
        setSelectedNumber(100);
        return;
      }
      setWaveNumber(current);
      setSelectedNumber(current);
    }, 50);

    return () => window.clearInterval(interval);
  }, [isAnimating]);

  const handleBoxClick = (num: number) => {
    setIsAnimating(false);
    setWaveNumber(null);
    setSelectedNumber(num);
    pianoEngine.playBoxChime(num);
  };

  const resetWave = () => {
    setIsAnimating(false);
    setWaveNumber(null);
    setSelectedNumber(1);
  };

  return (
    <section className="glass-3d-panel rounded-2xl p-6">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            3D Colourful Counting Matrix (1 to 100)
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Selected Box:{' '}
            <span className="font-mono-tabular font-bold text-cyan-300">#{selectedNumber}</span> ·
            All 100 interactive 3D boxes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsAnimating((prev) => !prev)}
            className="btn-3d-blue flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            {isAnimating ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isAnimating ? 'Pause Wave' : 'Animate 1–100'}</span>
          </button>
          <button
            type="button"
            onClick={resetWave}
            className="btn-3d-silver flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="scene-3d grid grid-cols-5 gap-2 sm:grid-cols-10 sm:gap-2.5">
        {NUMBERS_1_TO_100.map((num) => {
          const isActive = selectedNumber === num || waveNumber === num;
          const isTrail = waveNumber !== null && num < waveNumber && num >= waveNumber - 4;
          const colorClass = BOX_GRADIENTS[(num - 1) % BOX_GRADIENTS.length];
          return (
            <button
              key={num}
              type="button"
              onClick={() => handleBoxClick(num)}
              aria-label={`Box ${num}`}
              className={`count-box-3d flex h-11 items-center justify-center rounded-xl font-mono-tabular text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-cyan-300 sm:h-12 ${colorClass} ${
                isActive
                  ? 'count-box-3d-active'
                  : isTrail
                    ? 'ring-2 ring-cyan-300/75 brightness-125'
                    : 'opacity-90 hover:opacity-100'
              }`}
            >
              <span>{num}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Gauge } from 'lucide-react';

interface ReadinessGaugeProps {
  score: number | null;
  progression?: number[];
  compact?: boolean;
}

function getScoreTone(score: number): {
  stroke: string;
  text: string;
  badge: string;
  label: string;
} {
  if (score >= 85) {
    return {
      stroke: '#34d399', // emerald-400
      text: 'text-emerald-300',
      badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
      label: 'Launch Ready',
    };
  }
  if (score >= 65) {
    return {
      stroke: '#fbbf24', // amber-400
      text: 'text-amber-300',
      badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
      label: 'Needs Polish',
    };
  }
  return {
    stroke: '#fb7185', // rose-400
    text: 'text-rose-300',
    badge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
    label: 'High Risk',
  };
}

export function ReadinessGauge({ score, progression = [], compact = false }: ReadinessGaugeProps) {
  const prefersReducedMotion = useReducedMotion();
  const clampedTarget = score !== null ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const firstScore =
    progression.length > 0 ? Math.max(0, Math.min(100, Math.round(progression[0]))) : null;
  const hasJump =
    firstScore !== null && progression.length >= 2 && firstScore !== clampedTarget;
  const initialStart = score === null ? 0 : hasJump && firstScore !== null ? firstScore : 0;

  const [displayScore, setDisplayScore] = useState(() =>
    prefersReducedMotion ? clampedTarget : initialStart,
  );
  const animatedScoreRef = useRef(prefersReducedMotion ? clampedTarget : initialStart);

  useEffect(() => {
    if (score === null) {
      animatedScoreRef.current = 0;
      setDisplayScore(0);
      return;
    }
    if (prefersReducedMotion) {
      animatedScoreRef.current = clampedTarget;
      setDisplayScore(clampedTarget);
      return;
    }
    const controls = animate(animatedScoreRef.current, clampedTarget, {
      duration: 0.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        animatedScoreRef.current = latest;
        setDisplayScore(Math.round(latest));
      },
      onComplete: () => {
        animatedScoreRef.current = clampedTarget;
        setDisplayScore(clampedTarget);
      },
    });
    return () => controls.stop();
  }, [clampedTarget, prefersReducedMotion, score]);

  if (score === null) {
    return null;
  }

  const tone = getScoreTone(clampedTarget);

  const size = compact ? 46 : 64;
  const strokeWidth = compact ? 4.5 : 5.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const initialDashOffset = circumference * (1 - initialStart / 100);
  const dashOffset = circumference * (1 - clampedTarget / 100);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={
        prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 28 }
      }
      className="flex items-center gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950/75 px-3 py-2 shadow-inner"
    >
      {/* Circular SVG Arc Gauge */}
      <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(63, 63, 70, 0.5)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: prefersReducedMotion ? dashOffset : initialDashOffset }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
            }
            style={{
              filter: `drop-shadow(0 0 6px ${tone.stroke}66)`,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span
            className={`font-mono font-bold tabular-nums ${compact ? 'text-xs' : 'text-sm'} ${tone.text}`}
          >
            {displayScore}
          </span>
          {!compact && <span className="text-[9px] text-zinc-500">/100</span>}
        </div>
      </div>

      {/* Labels & Draft 1 -> Final Progression */}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <Gauge className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            Readiness
          </span>
          <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${tone.badge}`}>
            {tone.label}
          </span>
        </div>

        {hasJump && firstScore !== null ? (
          <div className="mt-1 flex items-center gap-1 font-mono text-xs">
            <span className="text-amber-300/90">{firstScore}/100</span>
            <ArrowRight className="h-3 w-3 text-zinc-500" />
            <span className={`font-semibold ${tone.text}`}>{clampedTarget}/100</span>
            <span className="ml-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              {clampedTarget - firstScore >= 0 ? `+${clampedTarget - firstScore}` : clampedTarget - firstScore}
            </span>
          </div>
        ) : (
          <p className="mt-0.5 font-mono text-xs text-zinc-400">
            Score: <span className={`font-semibold ${tone.text}`}>{displayScore}/100</span>
          </p>
        )}
      </div>
    </motion.div>
  );
}

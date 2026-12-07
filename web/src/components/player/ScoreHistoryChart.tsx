import { useMemo, useState } from 'react';
import type { PlayerRoundScoreHistory } from '@/types/api';
import { normalizeRoundStatus } from '@/lib/enumUtils';

type ChartMode = 'strokes' | 'toPar' | 'points' | 'differential';

interface ScoreHistoryChartProps {
  rounds: PlayerRoundScoreHistory[];
}

function formatAxisDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit', timeZone: 'UTC' });
}

export function ScoreHistoryChart({ rounds }: ScoreHistoryChartProps) {
  const [mode, setMode] = useState<ChartMode>('strokes');

  const chronological = useMemo(
    () =>
      [...rounds]
        .filter(
          (r) =>
            normalizeRoundStatus(r.status) === 'Finalized' &&
            !r.isWithdrawn &&
            !r.skippedWeek &&
            r.totalGrossStrokes != null,
        )
        .sort((a, b) => a.roundDate.localeCompare(b.roundDate) || a.roundId - b.roundId),
    [rounds],
  );

  const series = useMemo(() => {
    if (mode === 'strokes') {
      const primary = chronological
        .filter((r) => r.totalGrossStrokes != null)
        .map((r) => ({ r, v: r.totalGrossStrokes! }));
      const secondary = chronological
        .filter((r) => r.totalNetStrokes != null)
        .map((r) => ({ r, v: r.totalNetStrokes! }));
      return {
        primary,
        secondary,
        primaryLabel: 'Gross',
        secondaryLabel: 'Net',
        primaryColor: '#1B5E20',
        secondaryColor: '#2563EB',
        invertY: true,
        digits: 0,
      };
    }
    if (mode === 'toPar') {
      const primary = chronological
        .filter((r) => r.grossToPar != null)
        .map((r) => ({ r, v: r.grossToPar! }));
      const secondary = chronological
        .filter((r) => r.netToPar != null)
        .map((r) => ({ r, v: r.netToPar! }));
      return {
        primary,
        secondary,
        primaryLabel: 'Gross to Par',
        secondaryLabel: 'Net to Par',
        primaryColor: '#1B5E20',
        secondaryColor: '#2563EB',
        invertY: true,
        digits: 0,
      };
    }
    if (mode === 'points') {
      const primary = chronological
        .filter((r) => r.totalNetStablefordPoints != null)
        .map((r) => ({ r, v: r.totalNetStablefordPoints! }));
      const secondary = chronological
        .filter((r) => r.totalGrossStablefordPoints != null)
        .map((r) => ({ r, v: r.totalGrossStablefordPoints! }));
      return {
        primary,
        secondary,
        primaryLabel: 'Net Pts',
        secondaryLabel: 'Gross Pts',
        primaryColor: '#1B5E20',
        secondaryColor: '#D97706',
        invertY: false,
        digits: 0,
      };
    }
    const primary = chronological
      .filter((r) => r.scoreDifferential != null)
      .map((r) => ({ r, v: r.scoreDifferential! }));
    return {
      primary,
      secondary: [] as { r: PlayerRoundScoreHistory; v: number }[],
      primaryLabel: 'Differential',
      secondaryLabel: '',
      primaryColor: '#1B5E20',
      secondaryColor: '#2563EB',
      invertY: true,
      digits: 1,
    };
  }, [chronological, mode]);

  if (chronological.length < 2) {
    return null;
  }

  const allValues = [
    ...series.primary.map((p) => p.v),
    ...series.secondary.map((p) => p.v),
  ];

  if (allValues.length < 2) {
    return null;
  }

  const width = 760;
  const height = 220;
  const padding = { top: 16, right: 24, bottom: 32, left: 42 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const yPad = Math.max((maxVal - minVal) * 0.12, 1);
  const yMin = minVal - yPad;
  const yMax = maxVal + yPad;

  const roundIndexById = new Map(chronological.map((r, i) => [r.roundId, i]));
  const xForIndex = (i: number) =>
    padding.left + (chronological.length === 1 ? innerW / 2 : (i / (chronological.length - 1)) * innerW);
  const yFor = (v: number) =>
    series.invertY
      ? padding.top + ((v - yMin) / (yMax - yMin)) * innerH
      : padding.top + ((yMax - v) / (yMax - yMin)) * innerH;

  const toPath = (pts: { r: PlayerRoundScoreHistory; v: number }[]) =>
    pts
      .map((pt, i) => {
        const idx = roundIndexById.get(pt.r.roundId) ?? i;
        return `${i === 0 ? 'M' : 'L'} ${xForIndex(idx).toFixed(1)} ${yFor(pt.v).toFixed(1)}`;
      })
      .join(' ');

  const primaryAvg =
    series.primary.length > 0
      ? series.primary.reduce((s, p) => s + p.v, 0) / series.primary.length
      : null;

  const gridSteps = 4;
  const gridValues = Array.from({ length: gridSteps + 1 }, (_, i) =>
    yMin + ((yMax - yMin) * i) / gridSteps,
  );

  const dateLabelIndexes =
    chronological.length <= 4
      ? chronological.map((_, i) => i)
      : [0, Math.floor(chronological.length / 3), Math.floor((2 * chronological.length) / 3), chronological.length - 1];

  const tabs: { key: ChartMode; label: string }[] = [
    { key: 'strokes', label: 'Gross & Net' },
    { key: 'toPar', label: 'Score to Par' },
    { key: 'points', label: 'Stableford Pts' },
    { key: 'differential', label: 'Differential' },
  ];

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 text-xs text-gray-600">
            <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={series.primaryColor} strokeWidth="2.5" /></svg>
            {series.primaryLabel}
            {primaryAvg != null && (
              <span className="text-gray-400">(avg {primaryAvg.toFixed(1)})</span>
            )}
          </span>
          {series.secondary.length > 0 && (
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <svg width="18" height="4"><line x1="0" y1="2" x2="18" y2="2" stroke={series.secondaryColor} strokeWidth="2" strokeDasharray="4 2" /></svg>
              {series.secondaryLabel}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setMode(t.key)}
              className={[
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                mode === t.key
                  ? 'bg-primary-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="Player score trend over time"
      >
        {gridValues.map((v, i) => {
          const y = yFor(v);
          return (
            <g key={i}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#E5E7EB" strokeWidth={1} />
              <text
                x={padding.left - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-gray-500"
                style={{ fontSize: 10 }}
              >
                {mode === 'toPar' && v > 0 ? `+${v.toFixed(0)}` : v.toFixed(series.digits)}
              </text>
            </g>
          );
        })}

        {primaryAvg != null && (
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={yFor(primaryAvg)}
            y2={yFor(primaryAvg)}
            stroke="#9CA3AF"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {dateLabelIndexes.map((idx) => (
          <text
            key={`xl-${idx}`}
            x={xForIndex(idx)}
            y={height - padding.bottom + 14}
            textAnchor="middle"
            className="fill-gray-500"
            style={{ fontSize: 10 }}
          >
            {formatAxisDate(chronological[idx].roundDate)}
          </text>
        ))}

        {series.secondary.length > 1 && (
          <path
            d={toPath(series.secondary)}
            fill="none"
            stroke={series.secondaryColor}
            strokeWidth={2}
            strokeDasharray="5 3"
          />
        )}

        {series.primary.length > 1 && (
          <path d={toPath(series.primary)} fill="none" stroke={series.primaryColor} strokeWidth={2.5} />
        )}

        {series.secondary.map((pt) => {
          const idx = roundIndexById.get(pt.r.roundId) ?? 0;
          return (
            <circle key={`s-${pt.r.roundId}`} cx={xForIndex(idx)} cy={yFor(pt.v)} r={3} fill={series.secondaryColor}>
              <title>{`${formatAxisDate(pt.r.roundDate)} — ${pt.r.courseName} — ${series.secondaryLabel}: ${pt.v}`}</title>
            </circle>
          );
        })}

        {series.primary.map((pt) => {
          const idx = roundIndexById.get(pt.r.roundId) ?? 0;
          return (
            <circle key={`p-${pt.r.roundId}`} cx={xForIndex(idx)} cy={yFor(pt.v)} r={3.5} fill={series.primaryColor}>
              <title>{`${formatAxisDate(pt.r.roundDate)} — ${pt.r.courseName} — ${series.primaryLabel}: ${pt.v}`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

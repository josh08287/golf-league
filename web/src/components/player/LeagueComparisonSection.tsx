import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, ArrowUp, ArrowDown, GitCompare, Search, Trophy, Users } from 'lucide-react';
import { usePlayerLeagueComparison, type StatisticsPeriod } from '@/hooks/useStatistics';
import { useSeasons } from '@/hooks/useSeasons';
import { useLeaguePrefix } from '@/context/LeagueContext';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { PlayerCompareModal } from '@/components/PlayerCompareModal';
import type { MetricBenchmark, PlayerComparisonRow } from '@/types/api';

type ColumnPreset = 'summary' | 'scoring' | 'stableford' | 'holes' | 'h2h' | 'all';

interface LeagueComparisonSectionProps {
  playerId: string;
  playerName: string;
  isOwnProfile: boolean;
}

function formatMetricValue(val: number | null, unit: string, digits = 1): string {
  if (val == null) return '—';
  if (unit === 'toPar') {
    if (val > 0) return `+${val.toFixed(1)}`;
    if (val === 0) return 'E';
    return val.toFixed(1);
  }
  if (unit === '%') return `${val.toFixed(1)}%`;
  if (unit === 'sg') return `${val > 0 ? '+' : ''}${val.toFixed(3)}`;
  if (unit === 'count') return `${Math.round(val)}`;
  return val.toFixed(digits);
}

function formatDelta(
  targetVal: number | null,
  otherVal: number | null,
  lowerIsBetter: boolean,
  digits = 1,
  suffix = '',
): { text: string; tone: 'good' | 'bad' | 'neutral' } | null {
  if (targetVal == null || otherVal == null) return null;
  const diff = targetVal - otherVal;
  if (Math.abs(diff) < 1e-6) return { text: '0', tone: 'neutral' };
  const isGood = lowerIsBetter ? diff < 0 : diff > 0;
  return {
    text: `${diff > 0 ? '+' : ''}${diff.toFixed(digits)}${suffix}`,
    tone: isGood ? 'good' : 'bad',
  };
}

function DeltaTag({
  targetVal,
  otherVal,
  lowerIsBetter,
  digits = 1,
  suffix = '',
}: {
  targetVal: number | null;
  otherVal: number | null;
  lowerIsBetter: boolean;
  digits?: number;
  suffix?: string;
}) {
  const delta = formatDelta(targetVal, otherVal, lowerIsBetter, digits, suffix);
  if (!delta) return null;
  const cls =
    delta.tone === 'good'
      ? 'text-green-600'
      : delta.tone === 'bad'
        ? 'text-red-600'
        : 'text-gray-400';
  return <span className={`ml-1 text-[11px] tabular-nums ${cls}`}>({delta.text})</span>;
}

function BenchmarkCard({
  b,
  prefix,
  subjectLabel,
}: {
  b: MetricBenchmark;
  prefix: string;
  subjectLabel: string;
}) {
  const digits = b.key.includes('par3Average') || b.key.includes('par4Average') || b.key.includes('par5Average') || b.key === 'averagePuttsPerHole' || b.key === 'grossStdDev'
    ? 2
    : b.key === 'bestGrossStrokes' || b.key === 'bestNetStablefordPoints' || b.unit === 'count'
      ? 0
      : 1;

  const deltaVsLeague = formatDelta(b.playerValue, b.leagueAverage, b.lowerIsBetter, digits, b.unit === '%' ? '%' : '');
  const pct = b.leaguePercentile;

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{b.category}</p>
            <CardTitle className="text-sm font-semibold text-gray-800">{b.label}</CardTitle>
          </div>
          {b.leagueRank != null && (
            <Badge variant={pct != null && pct >= 75 ? 'green' : pct != null && pct >= 40 ? 'blue' : 'secondary'}>
              #{b.leagueRank} / {b.leagueRankedCount}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold text-primary-900 tabular-nums">
            {formatMetricValue(b.playerValue, b.unit, digits)}
          </span>
          {deltaVsLeague && (
            <span
              className={`text-xs font-medium tabular-nums ${
                deltaVsLeague.tone === 'good'
                  ? 'text-green-600'
                  : deltaVsLeague.tone === 'bad'
                    ? 'text-red-600'
                    : 'text-gray-500'
              }`}
              title={`${subjectLabel} vs league average`}
            >
              {deltaVsLeague.text} vs lg avg
            </span>
          )}
        </div>

        {/* Percentile bar */}
        {pct != null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-gray-500">
              <span>League Percentile</span>
              <span className="font-semibold text-gray-700 tabular-nums">{pct}th</span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  pct >= 75 ? 'bg-green-600' : pct >= 40 ? 'bg-primary-700' : 'bg-amber-500'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-gray-500 pt-1 border-t border-gray-100">
          <div>
            Lg Avg: <strong className="text-gray-700 tabular-nums">{formatMetricValue(b.leagueAverage, b.unit, digits)}</strong>
          </div>
          <div>
            Lg Med: <strong className="text-gray-700 tabular-nums">{formatMetricValue(b.leagueMedian, b.unit, digits)}</strong>
          </div>
          {b.flightAverage != null && (
            <div>
              Flight Avg: <strong className="text-gray-700 tabular-nums">{formatMetricValue(b.flightAverage, b.unit, digits)}</strong>
            </div>
          )}
          {b.flightRank != null && (
            <div>
              Flight Rank: <strong className="text-gray-700 tabular-nums">#{b.flightRank} / {b.flightRankedCount}</strong>
            </div>
          )}
          {b.leagueBest != null && b.leagueBestPlayerName && (
            <div className="col-span-2 truncate">
              Best:{' '}
              <strong className="text-gray-700 tabular-nums">{formatMetricValue(b.leagueBest, b.unit, digits)}</strong>
              {' '}
              {b.leagueBestPlayerId != null ? (
                <Link to={`${prefix}/players/${b.leagueBestPlayerId}`} className="text-primary-700 hover:underline">
                  ({b.leagueBestPlayerName})
                </Link>
              ) : (
                <span>({b.leagueBestPlayerName})</span>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface TableCol {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  presets: ColumnPreset[];
  sortValue: (r: PlayerComparisonRow) => number | string | null;
  render: (r: PlayerComparisonRow, target: PlayerComparisonRow, showDelta: boolean) => React.ReactNode;
  footer?: (rows: PlayerComparisonRow[]) => React.ReactNode;
}

function avgOf(rows: PlayerComparisonRow[], fn: (r: PlayerComparisonRow) => number | null): number | null {
  const vals = rows.map(fn).filter((v): v is number => v != null);
  return vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}

export function LeagueComparisonSection({
  playerId,
  playerName,
  isOwnProfile,
}: LeagueComparisonSectionProps) {
  const prefix = useLeaguePrefix();
  const seasons = useSeasons();

  const [periodValue, setPeriodValue] = useState<string>('all');
  const [sameFlightOnly, setSameFlightOnly] = useState(false);
  const [includeInactiveAndSubs, setIncludeInactiveAndSubs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [benchmarkCategory, setBenchmarkCategory] = useState<string>('All');
  const [preset, setPreset] = useState<ColumnPreset>('summary');
  const [sortKey, setSortKey] = useState<string>('averageNetStrokes');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [compareTarget, setCompareTarget] = useState<PlayerComparisonRow | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);

  const period: StatisticsPeriod = useMemo(() => {
    if (periodValue.startsWith('season:')) return { seasonId: Number(periodValue.slice(7)) };
    if (periodValue.startsWith('half:')) return { halfId: Number(periodValue.slice(5)) };
    return {};
  }, [periodValue]);

  const comparisonQuery = usePlayerLeagueComparison(playerId, period);
  const data = comparisonQuery.data;
  const subjectLabel = isOwnProfile ? 'You' : playerName;

  const benchmarkCategories = useMemo(() => {
    if (!data) return ['All'];
    const cats = Array.from(new Set(data.benchmarks.map((b) => b.category)));
    return ['All', ...cats];
  }, [data]);

  const visibleBenchmarks = useMemo(() => {
    if (!data) return [];
    return benchmarkCategory === 'All'
      ? data.benchmarks
      : data.benchmarks.filter((b) => b.category === benchmarkCategory);
  }, [data, benchmarkCategory]);

  const columns: TableCol[] = useMemo(
    () => [
      {
        key: 'flightName',
        label: 'Flight',
        align: 'left',
        presets: ['summary', 'all'],
        sortValue: (r) => r.flightName,
        render: (r) => <span className="text-xs text-gray-600 whitespace-nowrap">{r.flightName ?? '—'}</span>,
      },
      {
        key: 'currentHandicap',
        label: '18H HI',
        align: 'right',
        presets: ['summary', 'scoring', 'all'],
        sortValue: (r) => r.currentHandicap,
        render: (r, t, d) => (
          <span className="tabular-nums whitespace-nowrap">
            {r.currentHandicap?.toFixed(1) ?? '—'}
            {d && <DeltaTag targetVal={t.currentHandicap} otherVal={r.currentHandicap} lowerIsBetter digits={1} />}
          </span>
        ),
        footer: (rs) => avgOf(rs, (r) => r.currentHandicap)?.toFixed(1) ?? '—',
      },
      {
        key: 'handicapTrend',
        label: 'HI Trend',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.handicapTrend,
        render: (r) => (
          <span
            className={`tabular-nums ${
              r.handicapTrend == null
                ? 'text-gray-400'
                : r.handicapTrend < 0
                  ? 'text-green-600'
                  : r.handicapTrend > 0
                    ? 'text-red-600'
                    : 'text-gray-600'
            }`}
          >
            {r.handicapTrend != null ? `${r.handicapTrend > 0 ? '+' : ''}${r.handicapTrend.toFixed(1)}` : '—'}
          </span>
        ),
      },
      {
        key: 'roundsFinalized',
        label: 'Rds',
        align: 'right',
        presets: ['summary', 'scoring', 'stableford', 'holes', 'h2h', 'all'],
        sortValue: (r) => r.roundsFinalized,
        render: (r) => <span className="tabular-nums text-gray-600">{r.roundsFinalized}</span>,
        footer: (rs) => avgOf(rs, (r) => r.roundsFinalized)?.toFixed(1) ?? '—',
      },
      {
        key: 'averageGrossStrokes',
        label: 'Avg Gross',
        align: 'right',
        presets: ['summary', 'scoring', 'all'],
        sortValue: (r) => r.averageGrossStrokes,
        render: (r, t, d) => (
          <span className="tabular-nums whitespace-nowrap font-medium">
            {r.averageGrossStrokes?.toFixed(1) ?? '—'}
            {d && <DeltaTag targetVal={t.averageGrossStrokes} otherVal={r.averageGrossStrokes} lowerIsBetter digits={1} />}
          </span>
        ),
        footer: (rs) => avgOf(rs, (r) => r.averageGrossStrokes)?.toFixed(1) ?? '—',
      },
      {
        key: 'averageNetStrokes',
        label: 'Avg Net',
        align: 'right',
        presets: ['summary', 'scoring', 'all'],
        sortValue: (r) => r.averageNetStrokes,
        render: (r, t, d) => (
          <span className="tabular-nums whitespace-nowrap font-semibold">
            {r.averageNetStrokes?.toFixed(1) ?? '—'}
            {d && <DeltaTag targetVal={t.averageNetStrokes} otherVal={r.averageNetStrokes} lowerIsBetter digits={1} />}
          </span>
        ),
        footer: (rs) => avgOf(rs, (r) => r.averageNetStrokes)?.toFixed(1) ?? '—',
      },
      {
        key: 'averageScoreToPar',
        label: 'To Par',
        align: 'right',
        presets: ['summary', 'scoring', 'all'],
        sortValue: (r) => r.averageScoreToPar,
        render: (r) => (
          <span className="tabular-nums">
            {formatMetricValue(r.averageScoreToPar, 'toPar', 1)}
          </span>
        ),
        footer: (rs) => formatMetricValue(avgOf(rs, (r) => r.averageScoreToPar), 'toPar', 1),
      },
      {
        key: 'averageDifferential',
        label: 'Avg Diff',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.averageDifferential,
        render: (r, t, d) => (
          <span className="tabular-nums whitespace-nowrap">
            {r.averageDifferential?.toFixed(1) ?? '—'}
            {d && <DeltaTag targetVal={t.averageDifferential} otherVal={r.averageDifferential} lowerIsBetter digits={1} />}
          </span>
        ),
        footer: (rs) => avgOf(rs, (r) => r.averageDifferential)?.toFixed(1) ?? '—',
      },
      {
        key: 'bestGrossStrokes',
        label: 'Best Grs',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.bestGrossStrokes,
        render: (r) => <span className="tabular-nums text-green-700">{r.bestGrossStrokes ?? '—'}</span>,
      },
      {
        key: 'worstGrossStrokes',
        label: 'Worst Grs',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.worstGrossStrokes,
        render: (r) => <span className="tabular-nums text-red-600">{r.worstGrossStrokes ?? '—'}</span>,
      },
      {
        key: 'grossStdDev',
        label: 'Std Dev',
        align: 'right',
        presets: ['scoring', 'stableford', 'all'],
        sortValue: (r) => r.grossStdDev,
        render: (r) => <span className="tabular-nums">{r.grossStdDev?.toFixed(2) ?? '—'}</span>,
        footer: (rs) => avgOf(rs, (r) => r.grossStdDev)?.toFixed(2) ?? '—',
      },
      {
        key: 'recentAverageGross',
        label: 'Last 5 Grs',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.recentAverageGross,
        render: (r) => <span className="tabular-nums">{r.recentAverageGross?.toFixed(1) ?? '—'}</span>,
      },
      {
        key: 'recentAverageNet',
        label: 'Last 5 Net',
        align: 'right',
        presets: ['scoring', 'all'],
        sortValue: (r) => r.recentAverageNet,
        render: (r) => <span className="tabular-nums">{r.recentAverageNet?.toFixed(1) ?? '—'}</span>,
      },
      {
        key: 'averageNetStablefordPoints',
        label: 'Avg Net Pts',
        align: 'right',
        presets: ['summary', 'stableford', 'all'],
        sortValue: (r) => r.averageNetStablefordPoints,
        render: (r, t, d) => (
          <span className="tabular-nums whitespace-nowrap font-semibold text-[#1B5E20]">
            {r.averageNetStablefordPoints?.toFixed(1) ?? '—'}
            {d && <DeltaTag targetVal={t.averageNetStablefordPoints} otherVal={r.averageNetStablefordPoints} lowerIsBetter={false} digits={1} />}
          </span>
        ),
        footer: (rs) => avgOf(rs, (r) => r.averageNetStablefordPoints)?.toFixed(1) ?? '—',
      },
      {
        key: 'averageGrossStablefordPoints',
        label: 'Avg Grs Pts',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.averageGrossStablefordPoints,
        render: (r) => <span className="tabular-nums text-blue-700">{r.averageGrossStablefordPoints?.toFixed(1) ?? '—'}</span>,
        footer: (rs) => avgOf(rs, (r) => r.averageGrossStablefordPoints)?.toFixed(1) ?? '—',
      },
      {
        key: 'totalNetStablefordPoints',
        label: 'Tot Net Pts',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.totalNetStablefordPoints,
        render: (r) => <span className="tabular-nums">{r.totalNetStablefordPoints}</span>,
      },
      {
        key: 'bestNetStablefordPoints',
        label: 'Best Pts',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.bestNetStablefordPoints,
        render: (r) => <span className="tabular-nums text-green-700">{r.bestNetStablefordPoints ?? '—'}</span>,
      },
      {
        key: 'recentAverageNetPoints',
        label: 'Last 5 Pts',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.recentAverageNetPoints,
        render: (r) => <span className="tabular-nums">{r.recentAverageNetPoints?.toFixed(1) ?? '—'}</span>,
      },
      {
        key: 'par3Average',
        label: 'Par 3 Avg',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.par3Average,
        render: (r) => <span className="tabular-nums">{r.par3Average?.toFixed(2) ?? '—'}</span>,
        footer: (rs) => avgOf(rs, (r) => r.par3Average)?.toFixed(2) ?? '—',
      },
      {
        key: 'par4Average',
        label: 'Par 4 Avg',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.par4Average,
        render: (r) => <span className="tabular-nums">{r.par4Average?.toFixed(2) ?? '—'}</span>,
        footer: (rs) => avgOf(rs, (r) => r.par4Average)?.toFixed(2) ?? '—',
      },
      {
        key: 'par5Average',
        label: 'Par 5 Avg',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.par5Average,
        render: (r) => <span className="tabular-nums">{r.par5Average?.toFixed(2) ?? '—'}</span>,
        footer: (rs) => avgOf(rs, (r) => r.par5Average)?.toFixed(2) ?? '—',
      },
      {
        key: 'frontNineAverageGross',
        label: 'Front 9',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.frontNineAverageGross,
        render: (r) => <span className="tabular-nums">{r.frontNineAverageGross?.toFixed(1) ?? '—'}</span>,
      },
      {
        key: 'backNineAverageGross',
        label: 'Back 9',
        align: 'right',
        presets: ['stableford', 'all'],
        sortValue: (r) => r.backNineAverageGross,
        render: (r) => <span className="tabular-nums">{r.backNineAverageGross?.toFixed(1) ?? '—'}</span>,
      },
      {
        key: 'parOrBetterPct',
        label: 'Par+ %',
        align: 'right',
        presets: ['summary', 'holes', 'all'],
        sortValue: (r) => r.parOrBetterPct,
        render: (r) => <span className="tabular-nums">{r.parOrBetterPct != null ? `${r.parOrBetterPct}%` : '—'}</span>,
        footer: (rs) => {
          const v = avgOf(rs, (r) => r.parOrBetterPct);
          return v != null ? `${v.toFixed(1)}%` : '—';
        },
      },
      {
        key: 'birdieOrBetterPct',
        label: 'Birdie+ %',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.birdieOrBetterPct,
        render: (r) => <span className="tabular-nums text-green-700">{r.birdieOrBetterPct != null ? `${r.birdieOrBetterPct}%` : '—'}</span>,
      },
      {
        key: 'doubleOrWorsePct',
        label: 'Dbl+ %',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.doubleOrWorsePct,
        render: (r) => <span className="tabular-nums text-red-600">{r.doubleOrWorsePct != null ? `${r.doubleOrWorsePct}%` : '—'}</span>,
      },
      {
        key: 'birdieCount',
        label: 'E / B / P / Bg / D+',
        align: 'center',
        presets: ['holes', 'all'],
        sortValue: (r) => r.eagleOrBetterCount + r.birdieCount,
        render: (r) => (
          <span className="tabular-nums text-xs text-gray-600 whitespace-nowrap">
            {r.eagleOrBetterCount}/{r.birdieCount}/{r.parCount}/{r.bogeyCount}/{r.doubleBogeyOrWorseCount}
          </span>
        ),
      },
      {
        key: 'averagePuttsPerHole',
        label: 'Putts/H',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.averagePuttsPerHole,
        render: (r) => <span className="tabular-nums">{r.averagePuttsPerHole?.toFixed(2) ?? '—'}</span>,
      },
      {
        key: 'strokesGainedPuttingPerHole',
        label: 'SG Putt',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.strokesGainedPuttingPerHole,
        render: (r) => (
          <span className="tabular-nums">
            {r.strokesGainedPuttingPerHole != null
              ? `${r.strokesGainedPuttingPerHole > 0 ? '+' : ''}${r.strokesGainedPuttingPerHole.toFixed(3)}`
              : '—'}
          </span>
        ),
      },
      {
        key: 'fairwaysHitPct',
        label: 'FIR %',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.fairwaysHitPct,
        render: (r) => <span className="tabular-nums">{r.fairwaysHitPct != null ? `${r.fairwaysHitPct}%` : '—'}</span>,
      },
      {
        key: 'girPct',
        label: 'GIR %',
        align: 'right',
        presets: ['holes', 'all'],
        sortValue: (r) => r.girPct,
        render: (r) => <span className="tabular-nums">{r.girPct != null ? `${r.girPct}%` : '—'}</span>,
      },
      {
        key: 'sharedRounds',
        label: 'Shared Rds',
        align: 'right',
        presets: ['h2h', 'all'],
        sortValue: (r) => r.headToHead?.sharedRoundsCount ?? -1,
        render: (r) => (
          <span className="tabular-nums text-gray-600">
            {r.isTargetPlayer ? '—' : r.headToHead?.sharedRoundsCount ?? 0}
          </span>
        ),
      },
      {
        key: 'h2hGross',
        label: 'H2H Gross (W-L-T)',
        align: 'center',
        presets: ['h2h', 'all'],
        sortValue: (r) => (r.headToHead ? r.headToHead.grossWins - r.headToHead.grossLosses : null),
        render: (r) => {
          if (r.isTargetPlayer || !r.headToHead || r.headToHead.sharedRoundsCount === 0) return <span className="text-gray-400">—</span>;
          const h = r.headToHead;
          return (
            <span className="tabular-nums whitespace-nowrap text-xs">
              <strong>{h.grossWins}-{h.grossLosses}-{h.grossTies}</strong>
              {h.avgGrossDiff != null && (
                <span className={`ml-1 ${h.avgGrossDiff < 0 ? 'text-green-600' : h.avgGrossDiff > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                  ({h.avgGrossDiff > 0 ? '+' : ''}{h.avgGrossDiff.toFixed(1)})
                </span>
              )}
            </span>
          );
        },
      },
      {
        key: 'h2hNet',
        label: 'H2H Net (W-L-T)',
        align: 'center',
        presets: ['summary', 'h2h', 'all'],
        sortValue: (r) => (r.headToHead ? r.headToHead.netWins - r.headToHead.netLosses : null),
        render: (r) => {
          if (r.isTargetPlayer || !r.headToHead || r.headToHead.sharedRoundsCount === 0) return <span className="text-gray-400">—</span>;
          const h = r.headToHead;
          return (
            <span className="tabular-nums whitespace-nowrap text-xs">
              <strong>{h.netWins}-{h.netLosses}-{h.netTies}</strong>
              {h.avgNetDiff != null && (
                <span className={`ml-1 ${h.avgNetDiff < 0 ? 'text-green-600' : h.avgNetDiff > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                  ({h.avgNetDiff > 0 ? '+' : ''}{h.avgNetDiff.toFixed(1)})
                </span>
              )}
            </span>
          );
        },
      },
      {
        key: 'h2hPts',
        label: 'H2H Net Pts',
        align: 'center',
        presets: ['h2h', 'all'],
        sortValue: (r) => (r.headToHead ? r.headToHead.netPointsWins - r.headToHead.netPointsLosses : null),
        render: (r) => {
          if (r.isTargetPlayer || !r.headToHead || r.headToHead.sharedRoundsCount === 0) return <span className="text-gray-400">—</span>;
          const h = r.headToHead;
          return (
            <span className="tabular-nums whitespace-nowrap text-xs">
              <strong>{h.netPointsWins}-{h.netPointsLosses}-{h.netPointsTies}</strong>
              {h.avgNetPointsDiff != null && (
                <span className={`ml-1 ${h.avgNetPointsDiff > 0 ? 'text-green-600' : h.avgNetPointsDiff < 0 ? 'text-red-600' : 'text-gray-400'}`}>
                  ({h.avgNetPointsDiff > 0 ? '+' : ''}{h.avgNetPointsDiff.toFixed(1)})
                </span>
              )}
            </span>
          );
        },
      },
      {
        key: 'par3SkinValue',
        label: 'Par-3 Skins',
        align: 'right',
        presets: ['h2h', 'all'],
        sortValue: (r) => r.par3SkinValue,
        render: (r) => (
          <span className="tabular-nums text-xs">
            {r.par3SkinsWon > 0 ? `${r.par3SkinsWon} ($${r.par3SkinValue})` : '—'}
          </span>
        ),
      },
      {
        key: 'ctpWins',
        label: 'CTP',
        align: 'right',
        presets: ['h2h', 'all'],
        sortValue: (r) => r.ctpWins,
        render: (r) => <span className="tabular-nums">{r.ctpWins > 0 ? r.ctpWins : '—'}</span>,
      },
      {
        key: 'matchPlayWinPct',
        label: 'Match Play',
        align: 'right',
        presets: ['h2h', 'all'],
        sortValue: (r) => r.matchPlayWinPct,
        render: (r) => {
          const total = r.matchPlayWins + r.matchPlayLosses + r.matchPlayHalves;
          if (total === 0) return <span className="text-gray-400">—</span>;
          return (
            <span className="tabular-nums text-xs whitespace-nowrap">
              {r.matchPlayWins}-{r.matchPlayLosses}-{r.matchPlayHalves} ({r.matchPlayWinPct}%)
            </span>
          );
        },
      },
    ],
    [],
  );

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.presets.includes(preset)),
    [columns, preset],
  );

  const filteredPlayers = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = data.players.filter((p) => {
      if (p.isTargetPlayer) return true;
      if (!includeInactiveAndSubs && (!p.isActive || p.isSubstitute)) return false;
      if (sameFlightOnly && data.targetFlightId != null && p.flightId !== data.targetFlightId) return false;
      if (q && !p.playerName.toLowerCase().includes(q)) return false;
      return true;
    });

    const col = columns.find((c) => c.key === sortKey);
    const dir = sortDir === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
      if (sortKey === 'playerName') return a.playerName.localeCompare(b.playerName) * dir;
      if (!col) return 0;
      const va = col.sortValue(a);
      const vb = col.sortValue(b);
      if (va == null && vb == null) return a.playerName.localeCompare(b.playerName);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * dir;
      return ((va as number) - (vb as number)) * dir;
    });
  }, [data, searchQuery, includeInactiveAndSubs, sameFlightOnly, columns, sortKey, sortDir]);

  const holeCourseOptions = useMemo(() => {
    if (!data) return [];
    const seen = new Map<number, string>();
    for (const h of data.holeComparisons) {
      if (!seen.has(h.courseId)) seen.set(h.courseId, h.courseName);
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [data]);

  const activeHoleCourseId = useMemo(() => {
    if (holeCourseOptions.length === 0) return null;
    if (selectedCourseId != null && holeCourseOptions.some((c) => c.id === selectedCourseId)) {
      return selectedCourseId;
    }
    return holeCourseOptions[0].id;
  }, [holeCourseOptions, selectedCourseId]);

  const visibleHoleComparisons = useMemo(() => {
    if (!data || activeHoleCourseId == null) return [];
    return data.holeComparisons.filter((h) => h.courseId === activeHoleCourseId);
  }, [data, activeHoleCourseId]);

  function handleSort(key: string) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      const descByDefault = [
        'roundsFinalized',
        'averageNetStablefordPoints',
        'averageGrossStablefordPoints',
        'totalNetStablefordPoints',
        'bestNetStablefordPoints',
        'recentAverageNetPoints',
        'parOrBetterPct',
        'birdieOrBetterPct',
        'fairwaysHitPct',
        'girPct',
        'strokesGainedPuttingPerHole',
        'sharedRounds',
        'h2hGross',
        'h2hNet',
        'h2hPts',
        'par3SkinValue',
        'ctpWins',
        'matchPlayWinPct',
      ];
      setSortDir(descByDefault.includes(key) ? 'desc' : 'asc');
    }
  }

  function SortIndicator({ colKey }: { colKey: string }) {
    if (sortKey !== colKey) return <ArrowUpDown className="inline h-3 w-3 ml-1 text-gray-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 ml-1 text-primary-900" />
    ) : (
      <ArrowDown className="inline h-3 w-3 ml-1 text-primary-900" />
    );
  }

  if (comparisonQuery.isPending) return <FullPageSpinner />;
  if (comparisonQuery.isError) return <ErrorMessage message="Could not load league comparison." />;
  if (!data) return null;

  const presetTabs: { key: ColumnPreset; label: string }[] = [
    { key: 'summary', label: 'Summary' },
    { key: 'scoring', label: 'Scoring & Extremes' },
    { key: 'stableford', label: 'Stableford & Splits' },
    { key: 'holes', label: 'Holes & Short Game' },
    { key: 'h2h', label: 'Head-to-Head & Awards' },
    { key: 'all', label: 'All Columns' },
  ];

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter comparison period"
            value={periodValue}
            onChange={(e) => setPeriodValue(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-700"
          >
            <option value="all">All Time</option>
            {(seasons.data ?? []).map((s) => (
              <Fragment key={s.id}>
                <option value={`season:${s.id}`}>{s.name} (Full Season)</option>
                {s.halves.map((h) => (
                  <option key={h.id} value={`half:${h.id}`}>
                    &nbsp;&nbsp;{s.name} — {h.name}
                  </option>
                ))}
              </Fragment>
            ))}
          </select>

          {data.targetFlightId != null && (
            <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSameFlightOnly(false)}
                className={[
                  'px-2.5 py-1 rounded font-medium transition-colors',
                  !sameFlightOnly ? 'bg-primary-900 text-white' : 'text-gray-600 hover:text-gray-900',
                ].join(' ')}
              >
                All League ({data.totalPlayersInLeague})
              </button>
              <button
                type="button"
                onClick={() => setSameFlightOnly(true)}
                className={[
                  'px-2.5 py-1 rounded font-medium transition-colors',
                  sameFlightOnly ? 'bg-primary-900 text-white' : 'text-gray-600 hover:text-gray-900',
                ].join(' ')}
              >
                Same Flight
              </button>
            </div>
          )}

          <label className="flex items-center gap-1.5 text-sm text-gray-600 pl-1 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactiveAndSubs}
              onChange={(e) => setIncludeInactiveAndSubs(e.target.checked)}
              className="rounded border-gray-300 text-primary-900 focus:ring-primary-700"
            />
            Show inactive &amp; subs
          </label>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter players..."
            className="rounded-md border border-gray-300 pl-8 pr-3 py-1.5 text-sm text-gray-700 focus:border-primary-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Aggregate Head-to-Head Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <Users className="h-3.5 w-3.5 text-primary-700" />
              League Opponents Faced
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-xl font-bold text-primary-900 tabular-nums">
              {data.totalOpponentsFaced}
              <span className="text-xs font-normal text-gray-400 ml-1">
                of {Math.max(0, data.playersWithFinalizedRounds - (data.targetPlayer.roundsFinalized > 0 ? 1 : 0))} active
              </span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">Overall Gross H2H (W-L-T)</CardTitle>
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-xl font-bold text-primary-900 tabular-nums">
              {data.overallHeadToHeadGrossWins}-{data.overallHeadToHeadGrossLosses}-{data.overallHeadToHeadGrossTies}
            </p>
            <p className="text-[11px] text-gray-400">across all shared rounds</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="text-xs font-medium text-gray-500">Overall Net H2H (W-L-T)</CardTitle>
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-xl font-bold text-primary-900 tabular-nums">
              {data.overallHeadToHeadNetWins}-{data.overallHeadToHeadNetLosses}-{data.overallHeadToHeadNetTies}
            </p>
            <p className="text-[11px] text-gray-400">across all shared rounds</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-3 px-4">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              Overall Net Pts H2H (W-L-T)
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-xl font-bold text-primary-900 tabular-nums">
              {data.overallHeadToHeadNetPointsWins}-{data.overallHeadToHeadNetPointsLosses}-{data.overallHeadToHeadNetPointsTies}
            </p>
            <p className="text-[11px] text-gray-400">across all shared rounds</p>
          </CardContent>
        </Card>
      </div>

      {/* Section A: League Rankings & Percentiles */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-gray-900">
            Where {subjectLabel} Stand{isOwnProfile ? '' : 's'} in the League
          </h3>
          <div className="flex flex-wrap gap-1">
            {benchmarkCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setBenchmarkCategory(cat)}
                className={[
                  'px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
                  benchmarkCategory === cat
                    ? 'bg-primary-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
                ].join(' ')}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleBenchmarks.map((b) => (
            <BenchmarkCard key={b.key} b={b} prefix={prefix} subjectLabel={subjectLabel} />
          ))}
        </div>
      </section>

      {/* Section B: Full League Player-by-Player Comparison Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              Player-by-Player League Comparison ({filteredPlayers.length} players)
            </h3>
            <p className="text-xs text-gray-500">
              Deltas in parentheses show {subjectLabel} vs each player (green = {subjectLabel} ahead). Click 1v1 for a full head-to-head breakdown.
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {presetTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setPreset(t.key)}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                  preset === t.key
                    ? 'bg-primary-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
                ].join(' ')}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
                <th
                  className="sticky left-0 z-10 bg-gray-50 py-2.5 px-3 text-left font-semibold cursor-pointer select-none border-r border-gray-200 min-w-[160px]"
                  onClick={() => handleSort('playerName')}
                >
                  Player <SortIndicator colKey="playerName" />
                </th>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className={[
                      'py-2.5 px-2.5 font-semibold cursor-pointer select-none whitespace-nowrap',
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                    ].join(' ')}
                  >
                    {col.label}
                    <SortIndicator colKey={col.key} />
                  </th>
                ))}
                <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Compare</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlayers.map((row) => (
                <tr
                  key={row.playerId}
                  className={[
                    'border-b border-gray-100 transition-colors',
                    row.isTargetPlayer
                      ? 'bg-primary-50/70 font-medium'
                      : 'hover:bg-gray-50',
                  ].join(' ')}
                >
                  <td
                    className={[
                      'sticky left-0 z-10 py-2 px-3 border-r border-gray-200 whitespace-nowrap',
                      row.isTargetPlayer ? 'bg-primary-50' : 'bg-white',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`${prefix}/players/${row.playerId}`}
                        className="text-primary-900 hover:underline font-medium"
                      >
                        {row.playerName}
                      </Link>
                      {row.isTargetPlayer && (
                        <Badge variant="green">{isOwnProfile ? 'You' : 'Profile'}</Badge>
                      )}
                      {!row.isActive && <Badge variant="secondary">Inactive</Badge>}
                      {row.isSubstitute && <Badge variant="secondary">Sub</Badge>}
                    </div>
                  </td>
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={[
                        'py-2 px-2.5 text-xs',
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                      ].join(' ')}
                    >
                      {col.render(row, data.targetPlayer, !row.isTargetPlayer)}
                    </td>
                  ))}
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    {!row.isTargetPlayer ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCompareTarget(row)}
                        className="h-7 px-2 text-xs"
                      >
                        <GitCompare className="h-3.5 w-3.5 mr-1" />
                        1v1
                      </Button>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 border-t-2 border-gray-200 text-xs font-semibold text-gray-700">
                <td className="sticky left-0 z-10 bg-gray-50 py-2 px-3 border-r border-gray-200">
                  Shown Avg ({filteredPlayers.length})
                </td>
                {visibleColumns.map((col) => (
                  <td
                    key={col.key}
                    className={[
                      'py-2 px-2.5 tabular-nums',
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                    ].join(' ')}
                  >
                    {col.footer ? col.footer(filteredPlayers) : ''}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section C: Hole-by-Hole vs League & Flight */}
      {holeCourseOptions.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-gray-900">
              Hole-by-Hole vs League &amp; Flight
            </h3>
            {holeCourseOptions.length > 1 && (
              <select
                aria-label="Select course for hole comparison"
                value={activeHoleCourseId != null ? String(activeHoleCourseId) : ''}
                onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-sm text-gray-700"
              >
                {holeCourseOptions.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="text-center w-14">Hole</TableHead>
                  <TableHead className="text-center w-12">Par</TableHead>
                  <TableHead className="text-center w-12">SI</TableHead>
                  <TableHead className="text-right">Played</TableHead>
                  <TableHead className="text-right">{subjectLabel} Grs</TableHead>
                  <TableHead className="text-right">Lg Grs</TableHead>
                  <TableHead className="text-center">Δ vs League</TableHead>
                  {data.targetFlightId != null && <TableHead className="text-right">Flight Grs</TableHead>}
                  <TableHead className="text-right">{subjectLabel} Net</TableHead>
                  <TableHead className="text-right">Lg Net</TableHead>
                  <TableHead className="text-center">Best / Worst</TableHead>
                  <TableHead className="text-right">Lg Rank</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleHoleComparisons.map((h) => {
                  const diff =
                    h.playerAvgGross != null && h.leagueAvgGross != null
                      ? h.playerAvgGross - h.leagueAvgGross
                      : null;
                  const barPct = diff != null ? Math.min(100, (Math.abs(diff) / 1.5) * 100) : 0;

                  return (
                    <TableRow key={h.holeNumber}>
                      <TableCell className="text-center font-semibold">{h.holeNumber}</TableCell>
                      <TableCell className="text-center text-gray-600">{h.par}</TableCell>
                      <TableCell className="text-center text-gray-400 text-xs">{h.strokeIndex}</TableCell>
                      <TableCell className="text-right tabular-nums text-gray-500">{h.playerTimesPlayed}</TableCell>
                      <TableCell className="text-right tabular-nums font-semibold">
                        {h.playerAvgGross?.toFixed(2) ?? '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-gray-600">
                        {h.leagueAvgGross?.toFixed(2) ?? '—'}
                      </TableCell>
                      <TableCell className="min-w-[140px]">
                        {diff != null ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-12 text-right text-xs font-semibold tabular-nums ${
                                diff < 0 ? 'text-green-600' : diff > 0 ? 'text-red-600' : 'text-gray-500'
                              }`}
                            >
                              {diff > 0 ? '+' : ''}{diff.toFixed(2)}
                            </span>
                            <div className="flex-1 flex items-center h-2.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="w-1/2 flex justify-end">
                                {diff < 0 && (
                                  <div
                                    className="h-2.5 bg-green-500 rounded-l-full"
                                    style={{ width: `${barPct}%` }}
                                  />
                                )}
                              </div>
                              <div className="w-px h-3 bg-gray-300" />
                              <div className="w-1/2 flex justify-start">
                                {diff > 0 && (
                                  <div
                                    className="h-2.5 bg-red-400 rounded-r-full"
                                    style={{ width: `${barPct}%` }}
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-center block">—</span>
                        )}
                      </TableCell>
                      {data.targetFlightId != null && (
                        <TableCell className="text-right tabular-nums text-gray-600">
                          {h.flightAvgGross?.toFixed(2) ?? '—'}
                        </TableCell>
                      )}
                      <TableCell className="text-right tabular-nums">{h.playerAvgNet?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell className="text-right tabular-nums text-gray-600">
                        {h.leagueAvgNet?.toFixed(2) ?? '—'}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-xs">
                        {h.playerBestGross != null ? `${h.playerBestGross} / ${h.playerWorstGross}` : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs text-gray-600">
                        {h.playerGrossRank != null ? `#${h.playerGrossRank} / ${h.leaguePlayersOnHole}` : '—'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {/* 1-on-1 Deep-Dive Modal */}
      {compareTarget && (
        <PlayerCompareModal
          open={Boolean(compareTarget)}
          onClose={() => setCompareTarget(null)}
          currentPlayerId={String(data.targetPlayerId)}
          otherPlayerId={String(compareTarget.playerId)}
          targetRow={data.targetPlayer}
          otherRow={compareTarget}
          headToHead={compareTarget.headToHead}
        />
      )}
    </div>
  );
}

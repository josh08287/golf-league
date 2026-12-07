import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { usePlayerScoreHistory } from '@/hooks/usePlayers';
import { usePlayerLeagueComparison, type StatisticsPeriod } from '@/hooks/useStatistics';
import { useSeasons } from '@/hooks/useSeasons';
import { useLeaguePrefix } from '@/context/LeagueContext';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { formatShortDate } from '@/lib/utils';
import { normalizeRoundStatus, formatNineHoleSide } from '@/lib/enumUtils';
import type { PlayerHoleCareerSummary } from '@/types/api';

type MatrixMode = 'gross' | 'net' | 'netPts' | 'toPar';
type SideFilter = 'all' | 'front' | 'back';
type HoleSortCol = 'hole' | 'par' | 'si' | 'played' | 'avgGross' | 'avgNet' | 'avgToPar' | 'avgPts' | 'best' | 'worst';

function formatToPar(val: number) {
  if (val > 0) return `+${val}`;
  if (val === 0) return 'E';
  return `${val}`;
}

function formatAvgToPar(val: number) {
  if (val > 0) return `+${val.toFixed(2)}`;
  if (val === 0) return 'E';
  return val.toFixed(2);
}

function MiniDistBar({ hole }: { hole: PlayerHoleCareerSummary }) {
  const total = hole.timesPlayed;
  if (total === 0) return null;
  const segments = [
    { label: 'Eagle+', count: hole.eagleOrBetterCount, color: 'bg-blue-500' },
    { label: 'Birdie', count: hole.birdieCount, color: 'bg-green-500' },
    { label: 'Par', count: hole.parCount, color: 'bg-gray-400' },
    { label: 'Bogey', count: hole.bogeyCount, color: 'bg-amber-500' },
    { label: 'Dbl+', count: hole.doubleBogeyOrWorseCount, color: 'bg-red-500' },
  ];
  return (
    <div className="flex h-3 w-24 overflow-hidden rounded-full bg-gray-100">
      {segments.map((s) =>
        s.count > 0 ? (
          <div
            key={s.label}
            className={s.color}
            style={{ width: `${(s.count / total) * 100}%` }}
            title={`${s.label}: ${s.count} (${((s.count / total) * 100).toFixed(0)}%)`}
          />
        ) : null,
      )}
    </div>
  );
}

export function HoleByHoleHistorySection({ playerId }: { playerId: string }) {
  const prefix = useLeaguePrefix();
  const seasons = useSeasons();

  const [periodValue, setPeriodValue] = useState<string>('all');
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [sideFilter, setSideFilter] = useState<SideFilter>('all');
  const [matrixMode, setMatrixMode] = useState<MatrixMode>('gross');
  const [expandedHole, setExpandedHole] = useState<number | null>(null);
  const [sortCol, setSortCol] = useState<HoleSortCol>('hole');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const period: StatisticsPeriod = useMemo(() => {
    if (periodValue.startsWith('season:')) return { seasonId: Number(periodValue.slice(7)) };
    if (periodValue.startsWith('half:')) return { halfId: Number(periodValue.slice(5)) };
    return {};
  }, [periodValue]);

  const historyQuery = usePlayerScoreHistory(playerId, {
    seasonId: period.seasonId,
    halfId: period.halfId,
  });
  const leagueCompQuery = usePlayerLeagueComparison(playerId, period);

  const data = historyQuery.data;

  // Default to the course with the most finalized rounds played
  const activeCourseId = useMemo(() => {
    if (!data || data.holeSummaries.length === 0) return null;
    if (selectedCourseId != null && data.holeSummaries.some((h) => h.courseId === selectedCourseId)) {
      return selectedCourseId;
    }
    const counts = new Map<number, number>();
    for (const h of data.holeSummaries) {
      counts.set(h.courseId, (counts.get(h.courseId) ?? 0) + h.timesPlayed);
    }
    let bestId: number | null = null;
    let bestCount = -1;
    for (const [cid, count] of counts) {
      if (count > bestCount) {
        bestCount = count;
        bestId = cid;
      }
    }
    return bestId;
  }, [data, selectedCourseId]);

  const courseOptions = useMemo(() => {
    if (!data) return [];
    const seen = new Map<number, string>();
    for (const h of data.holeSummaries) {
      if (!seen.has(h.courseId)) seen.set(h.courseId, h.courseName);
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  const courseHoleSummaries = useMemo(() => {
    if (!data || activeCourseId == null) return [];
    return data.holeSummaries.filter((h) => h.courseId === activeCourseId);
  }, [data, activeCourseId]);

  const hasFront = courseHoleSummaries.some((h) => h.holeNumber <= 9);
  const hasBack = courseHoleSummaries.some((h) => h.holeNumber > 9);

  const visibleHoleSummaries = useMemo(() => {
    return courseHoleSummaries.filter((h) => {
      if (sideFilter === 'front') return h.holeNumber <= 9;
      if (sideFilter === 'back') return h.holeNumber > 9;
      return true;
    });
  }, [courseHoleSummaries, sideFilter]);

  const matrixHoleNumbers = useMemo(
    () => visibleHoleSummaries.map((h) => h.holeNumber).sort((a, b) => a - b),
    [visibleHoleSummaries],
  );

  const holeMetaByNumber = useMemo(
    () => new Map(visibleHoleSummaries.map((h) => [h.holeNumber, h])),
    [visibleHoleSummaries],
  );

  const leagueAvgByHole = useMemo(() => {
    const map = new Map<number, { gross: number | null; net: number | null; toPar: number | null }>();
    if (!leagueCompQuery.data || activeCourseId == null) return map;
    for (const hc of leagueCompQuery.data.holeComparisons) {
      if (hc.courseId === activeCourseId) {
        map.set(hc.holeNumber, {
          gross: hc.leagueAvgGross,
          net: hc.leagueAvgNet,
          toPar: hc.leagueAvgScoreToPar,
        });
      }
    }
    return map;
  }, [leagueCompQuery.data, activeCourseId]);

  const matrixRounds = useMemo(() => {
    if (!data || activeCourseId == null) return [];
    const holeSet = new Set(matrixHoleNumbers);
    return data.rounds.filter(
      (r) =>
        r.courseId === activeCourseId &&
        normalizeRoundStatus(r.status) === 'Finalized' &&
        !r.isWithdrawn &&
        !r.skippedWeek &&
        r.holes.some((h) => holeSet.has(h.holeNumber)),
    );
  }, [data, activeCourseId, matrixHoleNumbers]);

  const sortedHoleSummaries = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...visibleHoleSummaries].sort((a, b) => {
      switch (sortCol) {
        case 'hole': return (a.holeNumber - b.holeNumber) * dir;
        case 'par': return (a.par - b.par) * dir;
        case 'si': return (a.strokeIndex - b.strokeIndex) * dir;
        case 'played': return (a.timesPlayed - b.timesPlayed) * dir;
        case 'avgGross': return (a.averageGrossStrokes - b.averageGrossStrokes) * dir;
        case 'avgNet': return (a.averageNetStrokes - b.averageNetStrokes) * dir;
        case 'avgToPar': return (a.averageScoreToPar - b.averageScoreToPar) * dir;
        case 'avgPts': return (a.averageNetStablefordPoints - b.averageNetStablefordPoints) * dir;
        case 'best': return (a.bestGross - b.bestGross) * dir;
        case 'worst': return (a.worstGross - b.worstGross) * dir;
      }
    });
  }, [visibleHoleSummaries, sortCol, sortDir]);

  function toggleSort(col: HoleSortCol) {
    if (sortCol === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortCol(col);
      setSortDir(col === 'avgPts' || col === 'played' ? 'desc' : 'asc');
    }
  }

  function SortIcon({ col }: { col: HoleSortCol }) {
    if (sortCol !== col) return <ArrowUpDown className="inline h-3 w-3 ml-0.5 text-gray-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 ml-0.5 text-primary-900" />
    ) : (
      <ArrowDown className="inline h-3 w-3 ml-0.5 text-primary-900" />
    );
  }

  if (historyQuery.isPending) return <FullPageSpinner />;
  if (historyQuery.isError) return <ErrorMessage message="Could not load hole-by-hole history." />;
  if (!data || courseOptions.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-4">
        No finalized hole-by-hole scores recorded yet for the selected period.
      </p>
    );
  }

  const hasPuttsSummary = visibleHoleSummaries.some((h) => h.averagePutts != null);
  const hasFirSummary = visibleHoleSummaries.some((h) => h.fairwayHitPct != null);
  const hasGirSummary = visibleHoleSummaries.some((h) => h.girPct != null);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select course"
            value={activeCourseId != null ? String(activeCourseId) : ''}
            onChange={(e) => {
              setSelectedCourseId(Number(e.target.value));
              setSideFilter('all');
              setExpandedHole(null);
            }}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-medium text-gray-700"
          >
            {courseOptions.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by season or half"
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

          {hasFront && hasBack && (
            <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
              {(['all', 'front', 'back'] as SideFilter[]).map((sf) => (
                <button
                  key={sf}
                  type="button"
                  onClick={() => setSideFilter(sf)}
                  className={[
                    'px-2.5 py-1 rounded font-medium transition-colors',
                    sideFilter === sf ? 'bg-primary-900 text-white' : 'text-gray-600 hover:text-gray-900',
                  ].join(' ')}
                >
                  {sf === 'all' ? 'All 18' : sf === 'front' ? 'Front 9' : 'Back 9'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5 text-xs">
          {(
            [
              ['gross', 'Gross'],
              ['net', 'Net'],
              ['netPts', 'Net Pts'],
              ['toPar', 'To Par'],
            ] as [MatrixMode, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMatrixMode(key)}
              className={[
                'px-2.5 py-1 rounded font-medium transition-colors',
                matrixMode === key ? 'bg-primary-900 text-white' : 'text-gray-600 hover:text-gray-900',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Part A: Hole-by-Hole Scoring Matrix (Rounds x Holes) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            Hole-by-Hole Score Matrix ({matrixRounds.length} round{matrixRounds.length === 1 ? '' : 's'})
          </h3>
          <span className="text-xs text-gray-500">
            Circle = Birdie+ · Square = Bogey+ · Dots = Handicap Strokes
          </span>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="sticky left-0 z-10 bg-gray-50 py-2 px-3 text-left font-semibold text-gray-600 min-w-[130px] border-r border-gray-200">
                  Round
                </th>
                {matrixHoleNumbers.map((num) => (
                  <th key={num} className="py-2 px-1.5 text-center font-semibold text-gray-700 min-w-[34px]">
                    {num}
                  </th>
                ))}
                <th className="py-2 px-2.5 text-center font-semibold text-gray-800 bg-gray-100 border-l border-gray-200">
                  Total
                </th>
              </tr>
              <tr className="bg-gray-50/70 border-b border-gray-200 text-[11px] text-gray-500">
                <th className="sticky left-0 z-10 bg-gray-50 py-1 px-3 text-left font-normal border-r border-gray-200">
                  Par
                </th>
                {matrixHoleNumbers.map((num) => (
                  <th key={num} className="py-1 px-1.5 text-center font-normal">
                    {holeMetaByNumber.get(num)?.par ?? '—'}
                  </th>
                ))}
                <th className="py-1 px-2.5 text-center font-medium bg-gray-100 border-l border-gray-200">
                  {matrixHoleNumbers.reduce((s, n) => s + (holeMetaByNumber.get(n)?.par ?? 0), 0)}
                </th>
              </tr>
            </thead>
            <tbody>
              {matrixRounds.map((r) => {
                const holeMap = new Map(r.holes.map((h) => [h.holeNumber, h]));
                const playedVisible = matrixHoleNumbers
                  .map((n) => holeMap.get(n))
                  .filter((h): h is NonNullable<typeof h> => h != null);
                const rowTotal =
                  matrixMode === 'gross'
                    ? playedVisible.reduce((s, h) => s + h.grossStrokes, 0)
                    : matrixMode === 'net'
                      ? playedVisible.reduce((s, h) => s + h.netStrokes, 0)
                      : matrixMode === 'netPts'
                        ? playedVisible.reduce((s, h) => s + h.netStablefordPoints, 0)
                        : playedVisible.reduce((s, h) => s + h.grossToPar, 0);

                return (
                  <tr key={r.roundId} className="border-b border-gray-100 hover:bg-gray-50/70">
                    <td className="sticky left-0 z-10 bg-white py-1.5 px-3 border-r border-gray-200 whitespace-nowrap">
                      <Link
                        to={`${prefix}/rounds/${r.roundId}`}
                        className="font-medium text-primary-900 hover:underline"
                      >
                        {formatShortDate(r.roundDate)}
                      </Link>
                      <span className="ml-1.5 text-[10px] text-gray-400">
                        {formatNineHoleSide(r.nineHoleSide)}
                      </span>
                    </td>
                    {matrixHoleNumbers.map((num) => {
                      const h = holeMap.get(num);
                      if (!h) {
                        return (
                          <td key={num} className="py-1.5 px-1 text-center text-gray-300">
                            —
                          </td>
                        );
                      }
                      const tooltip = [
                        `Hole ${h.holeNumber} (Par ${h.par})`,
                        `Gross: ${h.grossStrokes} (${formatToPar(h.grossToPar)})`,
                        `Net: ${h.netStrokes}`,
                        `Net Pts: ${h.netStablefordPoints}`,
                        h.putts != null ? `Putts: ${h.putts}` : null,
                        h.fairwayHit != null ? `FIR: ${h.fairwayHit ? 'Yes' : 'No'}` : null,
                        h.gir != null ? `GIR: ${h.gir ? 'Yes' : 'No'}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');

                      const strokesForShape = matrixMode === 'net' ? h.netStrokes : h.grossStrokes;
                      const displayVal =
                        matrixMode === 'gross'
                          ? h.grossStrokes
                          : matrixMode === 'net'
                            ? h.netStrokes
                            : matrixMode === 'netPts'
                              ? h.netStablefordPoints
                              : formatToPar(h.grossToPar);

                      return (
                        <td key={num} className="py-1 px-1 text-center" title={tooltip}>
                          <ScoreBadge
                            strokes={strokesForShape}
                            par={h.par}
                            handicapStrokes={matrixMode === 'gross' ? h.handicapStrokes : 0}
                            size="sm"
                            display={displayVal}
                          />
                        </td>
                      );
                    })}
                    <td className="py-1.5 px-2.5 text-center font-bold tabular-nums bg-gray-50 border-l border-gray-200 text-gray-900">
                      {matrixMode === 'toPar' ? formatToPar(rowTotal) : rowTotal}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-primary-50/60 border-t-2 border-gray-200 font-semibold text-primary-900">
                <td className="sticky left-0 z-10 bg-primary-50 py-1.5 px-3 border-r border-gray-200">
                  Your Avg
                </td>
                {matrixHoleNumbers.map((num) => {
                  const s = holeMetaByNumber.get(num);
                  if (!s) return <td key={num} className="text-center">—</td>;
                  const val =
                    matrixMode === 'gross'
                      ? s.averageGrossStrokes.toFixed(1)
                      : matrixMode === 'net'
                        ? s.averageNetStrokes.toFixed(1)
                        : matrixMode === 'netPts'
                          ? s.averageNetStablefordPoints.toFixed(1)
                          : formatAvgToPar(s.averageScoreToPar);
                  return (
                    <td key={num} className="py-1.5 px-1 text-center tabular-nums">
                      {val}
                    </td>
                  );
                })}
                <td className="py-1.5 px-2.5 text-center tabular-nums bg-primary-100/60 border-l border-gray-200">
                  {matrixMode === 'gross'
                    ? visibleHoleSummaries.reduce((s, h) => s + h.averageGrossStrokes, 0).toFixed(1)
                    : matrixMode === 'net'
                      ? visibleHoleSummaries.reduce((s, h) => s + h.averageNetStrokes, 0).toFixed(1)
                      : matrixMode === 'netPts'
                        ? visibleHoleSummaries.reduce((s, h) => s + h.averageNetStablefordPoints, 0).toFixed(1)
                        : formatAvgToPar(visibleHoleSummaries.reduce((s, h) => s + h.averageScoreToPar, 0))}
                </td>
              </tr>
              <tr className="bg-gray-50 border-t border-gray-200 text-gray-600">
                <td className="sticky left-0 z-10 bg-gray-50 py-1 px-3 border-r border-gray-200 font-medium">
                  Best / Worst (Grs)
                </td>
                {matrixHoleNumbers.map((num) => {
                  const s = holeMetaByNumber.get(num);
                  return (
                    <td key={num} className="py-1 px-1 text-center tabular-nums text-[11px]">
                      {s ? `${s.bestGross}/${s.worstGross}` : '—'}
                    </td>
                  );
                })}
                <td className="py-1 px-2.5 text-center text-[11px] bg-gray-100 border-l border-gray-200">
                  {visibleHoleSummaries.reduce((s, h) => s + h.bestGross, 0)}/
                  {visibleHoleSummaries.reduce((s, h) => s + h.worstGross, 0)}
                </td>
              </tr>
              {leagueAvgByHole.size > 0 && matrixMode !== 'netPts' && (
                <tr className="bg-gray-50 border-t border-gray-200 text-gray-500">
                  <td className="sticky left-0 z-10 bg-gray-50 py-1 px-3 border-r border-gray-200 font-medium">
                    League Avg
                  </td>
                  {matrixHoleNumbers.map((num) => {
                    const lg = leagueAvgByHole.get(num);
                    const val =
                      matrixMode === 'gross'
                        ? lg?.gross?.toFixed(1)
                        : matrixMode === 'net'
                          ? lg?.net?.toFixed(1)
                          : lg?.toPar != null
                            ? formatAvgToPar(lg.toPar)
                            : undefined;
                    return (
                      <td key={num} className="py-1 px-1 text-center tabular-nums">
                        {val ?? '—'}
                      </td>
                    );
                  })}
                  <td className="py-1 px-2.5 text-center tabular-nums bg-gray-100 border-l border-gray-200">
                    —
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
      </section>

      {/* Part B: Per-Hole Career Breakdown + Click to expand full chronological hole log */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">
            Per-Hole Breakdown &amp; Round-by-Round Log
          </h3>
          <span className="text-xs text-gray-500">Click any hole to view every score recorded on it</span>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-8" />
                <TableHead className="text-center cursor-pointer select-none" onClick={() => toggleSort('hole')}>
                  Hole <SortIcon col="hole" />
                </TableHead>
                <TableHead className="text-center cursor-pointer select-none" onClick={() => toggleSort('par')}>
                  Par <SortIcon col="par" />
                </TableHead>
                <TableHead className="text-center cursor-pointer select-none" onClick={() => toggleSort('si')}>
                  SI <SortIcon col="si" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('played')}>
                  Played <SortIcon col="played" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('avgGross')}>
                  Avg Grs <SortIcon col="avgGross" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('avgNet')}>
                  Avg Net <SortIcon col="avgNet" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('avgToPar')}>
                  Avg to Par <SortIcon col="avgToPar" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('avgPts')}>
                  Avg Pts <SortIcon col="avgPts" />
                </TableHead>
                <TableHead className="text-center cursor-pointer select-none" onClick={() => toggleSort('best')}>
                  Best / Worst <SortIcon col="best" />
                </TableHead>
                <TableHead>Distribution</TableHead>
                {hasPuttsSummary && <TableHead className="text-right">Putts</TableHead>}
                {hasFirSummary && <TableHead className="text-right">FIR%</TableHead>}
                {hasGirSummary && <TableHead className="text-right">GIR%</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedHoleSummaries.map((h) => {
                const isExpanded = expandedHole === h.holeNumber;
                const colSpan =
                  11 + (hasPuttsSummary ? 1 : 0) + (hasFirSummary ? 1 : 0) + (hasGirSummary ? 1 : 0);

                return (
                  <Fragment key={h.holeNumber}>
                    <TableRow
                      className="cursor-pointer"
                      onClick={() => setExpandedHole(isExpanded ? null : h.holeNumber)}
                    >
                      <TableCell className="pr-0">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-gray-500" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-gray-400" />
                        )}
                      </TableCell>
                      <TableCell className="text-center font-semibold">{h.holeNumber}</TableCell>
                      <TableCell className="text-center text-gray-600">{h.par}</TableCell>
                      <TableCell className="text-center text-gray-400 text-xs">{h.strokeIndex}</TableCell>
                      <TableCell className="text-right tabular-nums text-gray-600">{h.timesPlayed}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{h.averageGrossStrokes.toFixed(2)}</TableCell>
                      <TableCell className="text-right tabular-nums">{h.averageNetStrokes.toFixed(2)}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        <span
                          className={
                            h.averageScoreToPar > 0
                              ? 'text-red-600'
                              : h.averageScoreToPar < 0
                                ? 'text-green-600'
                                : 'text-gray-600'
                          }
                        >
                          {formatAvgToPar(h.averageScoreToPar)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-[#1B5E20]">
                        {h.averageNetStablefordPoints.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-xs">
                        <span className="text-green-700 font-semibold">{h.bestGross}</span>
                        {' / '}
                        <span className="text-red-600">{h.worstGross}</span>
                      </TableCell>
                      <TableCell>
                        <MiniDistBar hole={h} />
                      </TableCell>
                      {hasPuttsSummary && (
                        <TableCell className="text-right tabular-nums text-xs text-gray-600">
                          {h.averagePutts?.toFixed(2) ?? '—'}
                        </TableCell>
                      )}
                      {hasFirSummary && (
                        <TableCell className="text-right tabular-nums text-xs text-gray-600">
                          {h.fairwayHitPct != null ? `${h.fairwayHitPct}%` : '—'}
                        </TableCell>
                      )}
                      {hasGirSummary && (
                        <TableCell className="text-right tabular-nums text-xs text-gray-600">
                          {h.girPct != null ? `${h.girPct}%` : '—'}
                        </TableCell>
                      )}
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="bg-gray-50/70 hover:bg-gray-50/70">
                        <TableCell colSpan={colSpan} className="px-6 py-3">
                          <p className="text-xs font-semibold text-gray-700 mb-2">
                            Hole {h.holeNumber} (Par {h.par}) — All {h.history.length} Recorded Score{h.history.length === 1 ? '' : 's'}
                          </p>
                          <div className="overflow-x-auto rounded border border-gray-200 bg-white">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500">
                                  <th className="py-1.5 px-3 text-left">Date</th>
                                  <th className="py-1.5 px-2 text-center">Wk</th>
                                  <th className="py-1.5 px-2 text-center">Gross</th>
                                  <th className="py-1.5 px-2 text-center">Net</th>
                                  <th className="py-1.5 px-2 text-right">To Par</th>
                                  <th className="py-1.5 px-2 text-right">Net Pts</th>
                                  <th className="py-1.5 px-2 text-right">Putts</th>
                                  <th className="py-1.5 px-2 text-center">FIR</th>
                                  <th className="py-1.5 px-2 text-center">GIR</th>
                                </tr>
                              </thead>
                              <tbody>
                                {h.history.map((entry) => (
                                  <tr key={`${entry.roundId}-${h.holeNumber}`} className="border-b border-gray-100 last:border-0">
                                    <td className="py-1.5 px-3">
                                      <Link
                                        to={`${prefix}/rounds/${entry.roundId}`}
                                        className="text-primary-900 hover:underline font-medium"
                                      >
                                        {formatShortDate(entry.roundDate)}
                                      </Link>
                                    </td>
                                    <td className="py-1.5 px-2 text-center text-gray-500 tabular-nums">{entry.weekNumber}</td>
                                    <td className="py-1.5 px-2 text-center">
                                      <ScoreBadge
                                        strokes={entry.grossStrokes}
                                        par={h.par}
                                        handicapStrokes={entry.handicapStrokes}
                                        size="sm"
                                      />
                                    </td>
                                    <td className="py-1.5 px-2 text-center tabular-nums">{entry.netStrokes}</td>
                                    <td className="py-1.5 px-2 text-right tabular-nums">
                                      <span
                                        className={
                                          entry.grossToPar < 0
                                            ? 'text-green-600 font-semibold'
                                            : entry.grossToPar > 0
                                              ? 'text-red-600'
                                              : 'text-gray-600'
                                        }
                                      >
                                        {formatToPar(entry.grossToPar)}
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-2 text-right tabular-nums font-medium text-[#1B5E20]">
                                      {entry.netStablefordPoints}
                                    </td>
                                    <td className="py-1.5 px-2 text-right tabular-nums text-gray-600">
                                      {entry.putts ?? '—'}
                                    </td>
                                    <td className="py-1.5 px-2 text-center">
                                      {entry.fairwayHit == null ? '—' : entry.fairwayHit ? (
                                        <span className="text-green-600 font-bold">✓</span>
                                      ) : (
                                        <span className="text-red-500">✗</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 px-2 text-center">
                                      {entry.gir == null ? '—' : entry.gir ? (
                                        <span className="text-green-600 font-bold">✓</span>
                                      ) : (
                                        <span className="text-red-500">✗</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}

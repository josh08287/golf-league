import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { usePlayerScoreHistory } from '@/hooks/usePlayers';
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
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import { ScoreHistoryChart } from '@/components/player/ScoreHistoryChart';
import { formatShortDate } from '@/lib/utils';
import { normalizeRoundStatus, normalizeRoundType, formatNineHoleSide } from '@/lib/enumUtils';
import type { PlayerRoundScoreHistory, PlayerHoleScoreHistoryItem } from '@/types/api';

type SortCol =
  | 'date'
  | 'course'
  | 'week'
  | 'gross'
  | 'net'
  | 'toPar'
  | 'diff'
  | 'grossPts'
  | 'netPts'
  | 'putts';

function formatToPar(val: number | null) {
  if (val == null) return '—';
  if (val > 0) return `+${val}`;
  if (val === 0) return 'E';
  return `${val}`;
}

function InlineScorecard({ round }: { round: PlayerRoundScoreHistory }) {
  const holes = round.holes;
  if (holes.length === 0) {
    return (
      <p className="text-xs text-gray-500 italic py-2">
        No hole-by-hole scores recorded for this round.
      </p>
    );
  }

  const hasPutts = holes.some((h) => h.putts != null);
  const hasFir = holes.some((h) => h.fairwayHit != null);
  const hasGir = holes.some((h) => h.gir != null);
  const frontNine = holes.filter((h) => h.holeNumber <= 9);
  const backNine = holes.filter((h) => h.holeNumber > 9);
  const isEighteen = frontNine.length > 0 && backNine.length > 0;

  const renderNineTable = (segment: PlayerHoleScoreHistoryItem[], label: string) => {
    const segPar = segment.reduce((s, h) => s + h.par, 0);
    const segGross = segment.reduce((s, h) => s + h.grossStrokes, 0);
    const segNet = segment.reduce((s, h) => s + h.netStrokes, 0);
    const segGrossPts = segment.reduce((s, h) => s + h.grossStablefordPoints, 0);
    const segNetPts = segment.reduce((s, h) => s + h.netStablefordPoints, 0);
    const segPutts = segment.reduce((s, h) => s + (h.putts ?? 0), 0);

    return (
      <div className="overflow-x-auto rounded-md border border-gray-200 bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="py-1.5 px-2.5 text-left font-semibold text-gray-600 w-24">Hole</th>
              {segment.map((h) => (
                <th key={h.holeNumber} className="py-1.5 px-1.5 text-center font-semibold text-gray-700">
                  {h.holeNumber}
                </th>
              ))}
              <th className="py-1.5 px-2.5 text-center font-semibold text-gray-800 bg-gray-100">
                {label}
              </th>
            </tr>
            <tr className="border-b border-gray-100 text-[11px] text-gray-500">
              <th className="py-1 px-2.5 text-left font-normal">Par</th>
              {segment.map((h) => (
                <th key={h.holeNumber} className="py-1 px-1.5 text-center font-normal">{h.par}</th>
              ))}
              <th className="py-1 px-2.5 text-center font-medium bg-gray-50">{segPar}</th>
            </tr>
            <tr className="border-b border-gray-200 text-[10px] text-gray-400">
              <th className="py-0.5 px-2.5 text-left font-normal">Hdcp / SI</th>
              {segment.map((h) => (
                <th key={h.holeNumber} className="py-0.5 px-1.5 text-center font-normal">{h.strokeIndex}</th>
              ))}
              <th className="py-0.5 px-2.5 text-center font-normal bg-gray-50">—</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-100">
              <td className="py-1.5 px-2.5 font-medium text-gray-700">Gross</td>
              {segment.map((h) => (
                <td key={h.holeNumber} className="py-1.5 px-1 text-center">
                  <ScoreBadge
                    strokes={h.grossStrokes}
                    par={h.par}
                    handicapStrokes={h.handicapStrokes}
                    size="sm"
                  />
                </td>
              ))}
              <td className="py-1.5 px-2.5 text-center font-bold text-gray-900 bg-gray-50 tabular-nums">
                {segGross}
              </td>
            </tr>
            <tr className="border-b border-gray-100">
              <td className="py-1.5 px-2.5 font-medium text-gray-600">Net</td>
              {segment.map((h) => (
                <td key={h.holeNumber} className="py-1.5 px-1 text-center">
                  <ScoreBadge strokes={h.netStrokes} par={h.par} handicapStrokes={0} size="sm" />
                </td>
              ))}
              <td className="py-1.5 px-2.5 text-center font-semibold text-gray-700 bg-gray-50 tabular-nums">
                {segNet}
              </td>
            </tr>
            <tr className="border-b border-gray-100 text-blue-700">
              <td className="py-1 px-2.5 font-medium">Gross Pts</td>
              {segment.map((h) => (
                <td key={h.holeNumber} className="py-1 px-1.5 text-center tabular-nums">
                  {h.grossStablefordPoints}
                </td>
              ))}
              <td className="py-1 px-2.5 text-center font-semibold bg-gray-50 tabular-nums">
                {segGrossPts}
              </td>
            </tr>
            <tr className="border-b border-gray-100 text-[#1B5E20]">
              <td className="py-1 px-2.5 font-medium">Net Pts</td>
              {segment.map((h) => (
                <td key={h.holeNumber} className="py-1 px-1.5 text-center tabular-nums font-medium">
                  {h.netStablefordPoints}
                </td>
              ))}
              <td className="py-1 px-2.5 text-center font-bold bg-gray-50 tabular-nums">
                {segNetPts}
              </td>
            </tr>
            {hasPutts && (
              <tr className="border-b border-gray-100 text-gray-600">
                <td className="py-1 px-2.5 font-medium">Putts</td>
                {segment.map((h) => (
                  <td
                    key={h.holeNumber}
                    className="py-1 px-1.5 text-center tabular-nums"
                    title={h.firstPuttDistanceFeet != null ? `1st putt: ${h.firstPuttDistanceFeet} ft` : undefined}
                  >
                    {h.putts ?? '—'}
                  </td>
                ))}
                <td className="py-1 px-2.5 text-center font-medium bg-gray-50 tabular-nums">
                  {segment.some((h) => h.putts != null) ? segPutts : '—'}
                </td>
              </tr>
            )}
            {hasFir && (
              <tr className="border-b border-gray-100 text-gray-600">
                <td className="py-1 px-2.5 font-medium">Fairway</td>
                {segment.map((h) => (
                  <td key={h.holeNumber} className="py-1 px-1.5 text-center">
                    {h.fairwayHit == null ? '—' : h.fairwayHit ? (
                      <span className="text-green-600 font-bold">✓</span>
                    ) : (
                      <span className="text-red-500">✗</span>
                    )}
                  </td>
                ))}
                <td className="py-1 px-2.5 text-center font-medium bg-gray-50 tabular-nums">
                  {segment.filter((h) => h.fairwayHit === true).length}/{segment.filter((h) => h.fairwayHit != null).length}
                </td>
              </tr>
            )}
            {hasGir && (
              <tr className="text-gray-600">
                <td className="py-1 px-2.5 font-medium">GIR</td>
                {segment.map((h) => (
                  <td key={h.holeNumber} className="py-1 px-1.5 text-center">
                    {h.gir == null ? '—' : h.gir ? (
                      <span className="text-green-600 font-bold">✓</span>
                    ) : (
                      <span className="text-red-500">✗</span>
                    )}
                  </td>
                ))}
                <td className="py-1 px-2.5 text-center font-medium bg-gray-50 tabular-nums">
                  {segment.filter((h) => h.gir === true).length}/{segment.filter((h) => h.gir != null).length}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-3 py-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-600">
        <span>HI at round: <strong>{round.handicapIndexAtTime.toFixed(1)}</strong></span>
        <span>Course Hdcp: <strong>{round.courseHandicap}</strong></span>
        <span>Rating / Slope: <strong>{round.courseRating.toFixed(1)} / {round.slopeRating}</strong></span>
        {round.flightName && <span>Flight: <strong>{round.flightName}</strong></span>}
        {round.eagleOrBetterCount > 0 && <span className="text-blue-600 font-medium">Eagles+: {round.eagleOrBetterCount}</span>}
        <span className="text-green-700">Birdies: {round.birdieCount}</span>
        <span>Pars: {round.parCount}</span>
        <span className="text-amber-700">Bogeys: {round.bogeyCount}</span>
        <span className="text-red-600">Dbl+: {round.doubleBogeyOrWorseCount}</span>
      </div>

      {isEighteen ? (
        <div className="space-y-2">
          {renderNineTable(frontNine, 'Out')}
          {renderNineTable(backNine, 'In')}
        </div>
      ) : (
        renderNineTable(holes, 'Total')
      )}
    </div>
  );
}

export function ScoreHistorySection({ playerId }: { playerId: string }) {
  const prefix = useLeaguePrefix();
  const seasons = useSeasons();

  const [periodValue, setPeriodValue] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [finalizedOnly, setFinalizedOnly] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [sortCol, setSortCol] = useState<SortCol>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const queryFilters = useMemo(() => {
    const f: { seasonId?: number; halfId?: number; courseId?: number } = {};
    if (periodValue.startsWith('season:')) f.seasonId = Number(periodValue.slice(7));
    else if (periodValue.startsWith('half:')) f.halfId = Number(periodValue.slice(5));
    if (courseFilter !== 'all') f.courseId = Number(courseFilter);
    return f;
  }, [periodValue, courseFilter]);

  const historyQuery = usePlayerScoreHistory(playerId, queryFilters);
  const data = historyQuery.data;

  const filteredRounds = useMemo(() => {
    if (!data) return [];
    let list = data.rounds;
    if (typeFilter !== 'all') {
      list = list.filter((r) => normalizeRoundType(r.roundType) === typeFilter);
    }
    if (finalizedOnly) {
      list = list.filter((r) => normalizeRoundStatus(r.status) === 'Finalized' && !r.isWithdrawn && !r.skippedWeek);
    }

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const cmp = (va: number | string | null, vb: number | string | null) => {
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * dir;
        return ((va as number) - (vb as number)) * dir;
      };
      switch (sortCol) {
        case 'date': return cmp(a.roundDate, b.roundDate) || (a.roundId - b.roundId) * dir;
        case 'course': return cmp(a.courseName, b.courseName);
        case 'week': return cmp(a.weekNumber, b.weekNumber);
        case 'gross': return cmp(a.totalGrossStrokes, b.totalGrossStrokes);
        case 'net': return cmp(a.totalNetStrokes, b.totalNetStrokes);
        case 'toPar': return cmp(a.grossToPar, b.grossToPar);
        case 'diff': return cmp(a.scoreDifferential, b.scoreDifferential);
        case 'grossPts': return cmp(a.totalGrossStablefordPoints, b.totalGrossStablefordPoints);
        case 'netPts': return cmp(a.totalNetStablefordPoints, b.totalNetStablefordPoints);
        case 'putts': return cmp(a.totalPutts, b.totalPutts);
      }
    });
  }, [data, typeFilter, finalizedOnly, sortCol, sortDir]);

  const summary = useMemo(() => {
    const scored = filteredRounds.filter(
      (r) =>
        normalizeRoundStatus(r.status) === 'Finalized' &&
        !r.isWithdrawn &&
        !r.skippedWeek &&
        r.totalGrossStrokes != null,
    );
    const avg = (vals: number[]) => (vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : null);
    const gross = scored.map((r) => r.totalGrossStrokes!);
    const net = scored.filter((r) => r.totalNetStrokes != null).map((r) => r.totalNetStrokes!);
    const toPar = scored.filter((r) => r.grossToPar != null).map((r) => r.grossToPar!);
    const netPts = scored.filter((r) => r.totalNetStablefordPoints != null).map((r) => r.totalNetStablefordPoints!);
    const diffs = scored.filter((r) => r.scoreDifferential != null).map((r) => r.scoreDifferential!);
    const birdiesPlus = scored.reduce((s, r) => s + r.eagleOrBetterCount + r.birdieCount, 0);

    return {
      count: scored.length,
      avgGross: avg(gross),
      avgNet: avg(net),
      avgToPar: avg(toPar),
      avgNetPts: avg(netPts),
      avgDiff: avg(diffs),
      bestGross: gross.length > 0 ? Math.min(...gross) : null,
      bestNetPts: netPts.length > 0 ? Math.max(...netPts) : null,
      birdiesPlus,
    };
  }, [filteredRounds]);

  const hasAnyPutts = filteredRounds.some((r) => r.totalPutts != null);

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortCol(col);
      setSortDir(col === 'date' || col === 'netPts' || col === 'grossPts' ? 'desc' : 'asc');
    }
  }

  function SortIcon({ col }: { col: SortCol }) {
    if (sortCol !== col) return <ArrowUpDown className="inline h-3 w-3 ml-1 text-gray-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 ml-1 text-primary-900" />
    ) : (
      <ArrowDown className="inline h-3 w-3 ml-1 text-primary-900" />
    );
  }

  function toggleExpand(roundId: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(roundId)) next.delete(roundId);
      else next.add(roundId);
      return next;
    });
  }

  const allExpandableIds = filteredRounds.filter((r) => r.holes.length > 0).map((r) => r.roundId);
  const allExpanded = allExpandableIds.length > 0 && allExpandableIds.every((id) => expandedIds.has(id));

  function toggleExpandAll() {
    if (allExpanded) setExpandedIds(new Set());
    else setExpandedIds(new Set(allExpandableIds));
  }

  if (historyQuery.isPending) return <FullPageSpinner />;
  if (historyQuery.isError) return <ErrorMessage message="Could not load full score history." />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by season or half"
            value={periodValue}
            onChange={(e) => setPeriodValue(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-700"
          >
            <option value="all">All Seasons</option>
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

          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-700"
          >
            <option value="all">All Courses</option>
            {data.availableCourses.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by round type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-700"
          >
            <option value="all">All Round Types</option>
            <option value="NineHole">9-Hole</option>
            <option value="EighteenHole">18-Hole</option>
            <option value="Tournament">Tournament</option>
          </select>

          <label className="flex items-center gap-1.5 text-sm text-gray-600 pl-1 cursor-pointer">
            <input
              type="checkbox"
              checked={finalizedOnly}
              onChange={(e) => setFinalizedOnly(e.target.checked)}
              className="rounded border-gray-300 text-primary-900 focus:ring-primary-700"
            />
            Finalized only
          </label>
        </div>

        {allExpandableIds.length > 0 && (
          <Button variant="outline" size="sm" onClick={toggleExpandAll}>
            {allExpanded ? 'Collapse All Scorecards' : 'Expand All Scorecards'}
          </Button>
        )}
      </div>

      {/* Summary KPI strip */}
      {summary.count > 0 && (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Scored Rounds</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">{summary.count}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Avg Gross / Net</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">
                {summary.avgGross?.toFixed(1) ?? '—'} <span className="text-sm font-normal text-gray-400">/ {summary.avgNet?.toFixed(1) ?? '—'}</span>
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Avg to Par</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">
                {summary.avgToPar != null ? (summary.avgToPar > 0 ? `+${summary.avgToPar.toFixed(1)}` : summary.avgToPar.toFixed(1)) : '—'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Avg Net Pts</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">
                {summary.avgNetPts?.toFixed(1) ?? '—'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Avg Diff</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">
                {summary.avgDiff?.toFixed(1) ?? '—'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-gray-500">Best Gross / Pts</CardTitle>
            </CardHeader>
            <CardContent className="pb-3 px-4">
              <p className="text-xl font-bold text-primary-900 tabular-nums">
                {summary.bestGross ?? '—'} <span className="text-sm font-normal text-gray-400">/ {summary.bestNetPts ?? '—'}</span>
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Score Trend Chart */}
      <ScoreHistoryChart rounds={filteredRounds} />

      {/* Full Score History Table */}
      {filteredRounds.length === 0 ? (
        <p className="text-sm text-gray-500 py-4">No rounds match the selected filters.</p>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-8" />
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('date')}>
                  Date <SortIcon col="date" />
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('course')}>
                  Course <SortIcon col="course" />
                </TableHead>
                <TableHead className="text-center cursor-pointer select-none" onClick={() => toggleSort('week')}>
                  Wk <SortIcon col="week" />
                </TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">HI / CH</TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('gross')}>
                  Gross <SortIcon col="gross" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('toPar')}>
                  To Par <SortIcon col="toPar" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('net')}>
                  Net <SortIcon col="net" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('diff')}>
                  Diff <SortIcon col="diff" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('grossPts')}>
                  Grs Pts <SortIcon col="grossPts" />
                </TableHead>
                <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('netPts')}>
                  Net Pts <SortIcon col="netPts" />
                </TableHead>
                {hasAnyPutts && (
                  <TableHead className="text-right cursor-pointer select-none" onClick={() => toggleSort('putts')}>
                    Putts <SortIcon col="putts" />
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRounds.map((r) => {
                const expanded = expandedIds.has(r.roundId);
                const statusNormalized = normalizeRoundStatus(r.status);
                const roundType = normalizeRoundType(r.roundType);
                const statusVariant =
                  statusNormalized === 'Finalized'
                    ? 'green'
                    : statusNormalized === 'InProgress'
                      ? 'amber'
                      : statusNormalized === 'Scheduled'
                        ? 'blue'
                        : 'secondary';
                const canExpand = r.holes.length > 0;
                const colSpan = hasAnyPutts ? 13 : 12;

                return (
                  <Fragment key={r.roundId}>
                    <TableRow
                      className={canExpand ? 'cursor-pointer' : undefined}
                      onClick={() => canExpand && toggleExpand(r.roundId)}
                    >
                      <TableCell className="pr-0">
                        {canExpand ? (
                          expanded ? (
                            <ChevronDown className="h-4 w-4 text-gray-500" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-gray-400" />
                          )
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`${prefix}/rounds/${r.roundId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-primary-900 hover:underline whitespace-nowrap"
                        >
                          {formatShortDate(r.roundDate)}
                        </Link>
                        {r.seasonName && (
                          <div className="text-[11px] text-gray-400">
                            {r.seasonName}{r.halfName ? ` · ${r.halfName}` : ''}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-gray-700">
                        <div className="font-medium">{r.courseName}</div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <span>{formatNineHoleSide(r.nineHoleSide)}</span>
                          {roundType === 'Tournament' && <Badge variant="amber">Tournament</Badge>}
                          {r.isSubstitute && <Badge variant="secondary">Sub</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center text-gray-500 tabular-nums">{r.weekNumber}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-1">
                          <Badge variant={statusVariant}>{statusNormalized}</Badge>
                          {r.skippedWeek && <Badge variant="secondary">Skipped</Badge>}
                          {r.isWithdrawn && <Badge variant="red">WD</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs text-gray-500 whitespace-nowrap">
                        {r.handicapIndexAtTime.toFixed(1)} / {r.courseHandicap}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {r.totalGrossStrokes ?? '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span
                          className={
                            r.grossToPar == null
                              ? 'text-gray-400'
                              : r.grossToPar < 0
                                ? 'text-green-600 font-semibold'
                                : r.grossToPar === 0
                                  ? 'text-gray-700 font-medium'
                                  : 'text-red-600'
                          }
                        >
                          {formatToPar(r.grossToPar)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.totalNetStrokes ?? '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-gray-600">
                        {r.scoreDifferential != null ? r.scoreDifferential.toFixed(1) : '—'}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-blue-700">
                        {r.totalGrossStablefordPoints ?? '—'}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-[#1B5E20]">
                        {r.totalNetStablefordPoints ?? '—'}
                      </TableCell>
                      {hasAnyPutts && (
                        <TableCell className="text-right tabular-nums text-gray-600">
                          {r.totalPutts ?? '—'}
                        </TableCell>
                      )}
                    </TableRow>
                    {expanded && (
                      <TableRow className="bg-gray-50/70 hover:bg-gray-50/70">
                        <TableCell colSpan={colSpan} className="px-4 py-2">
                          <InlineScorecard round={r} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

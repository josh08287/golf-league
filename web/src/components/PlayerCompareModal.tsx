import { Link } from 'react-router-dom';
import { Modal } from '@/components/admin/Modal';
import { usePlayerStatistics } from '@/hooks/useStatistics';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScoringDistributionBar } from '@/pages/PlayerProfilePage';
import { useLeaguePrefix } from '@/context/LeagueContext';
import { formatShortDate } from '@/lib/utils';
import type {
  PlayerStatistics,
  BestWorstRound,
  PlayerComparisonRow,
  HeadToHeadComparison,
} from '@/types/api';

interface PlayerCompareModalProps {
  open: boolean;
  onClose: () => void;
  currentPlayerId: string;
  otherPlayerId: string;
  targetRow?: PlayerComparisonRow;
  otherRow?: PlayerComparisonRow;
  headToHead?: HeadToHeadComparison | null;
}

function scoreToParLabel(val: number | null) {
  if (val == null) return '—';
  if (val > 0) return `+${val.toFixed(1)}`;
  if (val === 0) return 'E';
  return val.toFixed(1);
}

function signed(val: number | null, digits = 1, suffix = '') {
  if (val == null) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)}${suffix}`;
}

interface MetricRow {
  label: string;
  value: (s: PlayerStatistics) => string;
  lowerIsBetter?: boolean;
  raw: (s: PlayerStatistics) => number | null;
}

const FALLBACK_METRICS: MetricRow[] = [
  { label: 'Rounds Played', value: (s) => `${s.totalRoundsPlayed}`, raw: (s) => s.totalRoundsPlayed },
  { label: 'Rounds Finalized', value: (s) => `${s.totalRoundsFinalized}`, raw: (s) => s.totalRoundsFinalized },
  { label: 'Avg Score to Par', value: (s) => scoreToParLabel(s.averageScoreToPar), lowerIsBetter: true, raw: (s) => s.averageScoreToPar },
  { label: 'Avg Gross Strokes', value: (s) => s.averageGrossStrokes?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (s) => s.averageGrossStrokes },
  { label: 'Avg Net Strokes', value: (s) => s.averageNetStrokes?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (s) => s.averageNetStrokes },
  { label: 'Avg Gross Stableford Pts', value: (s) => s.averageGrossStablefordPoints?.toFixed(1) ?? '—', lowerIsBetter: false, raw: (s) => s.averageGrossStablefordPoints },
  { label: 'Avg Net Stableford Pts', value: (s) => s.averageNetStablefordPoints?.toFixed(1) ?? '—', lowerIsBetter: false, raw: (s) => s.averageNetStablefordPoints },
  { label: 'Best Gross Strokes', value: (s) => s.bestGrossStrokes?.toString() ?? '—', lowerIsBetter: true, raw: (s) => s.bestGrossStrokes },
  { label: 'Worst Gross Strokes', value: (s) => s.worstGrossStrokes?.toString() ?? '—', lowerIsBetter: true, raw: (s) => s.worstGrossStrokes },
  { label: 'Best Net Stableford Pts', value: (s) => s.bestNetStablefordPoints?.toString() ?? '—', lowerIsBetter: false, raw: (s) => s.bestNetStablefordPoints },
  { label: 'Worst Net Stableford Pts', value: (s) => s.worstNetStablefordPoints?.toString() ?? '—', lowerIsBetter: false, raw: (s) => s.worstNetStablefordPoints },
  { label: 'Handicap Trend', value: (s) => signed(s.handicapTrend, 1), lowerIsBetter: true, raw: (s) => s.handicapTrend },
  { label: 'Birdies or Better', value: (s) => `${s.totalBirdiesOrBetter}`, lowerIsBetter: false, raw: (s) => s.totalBirdiesOrBetter },
  { label: 'Pars', value: (s) => `${s.totalPars}`, lowerIsBetter: false, raw: (s) => s.totalPars },
  { label: 'Par or Better %', value: (s) => (s.parOrBetterPercentage != null ? `${s.parOrBetterPercentage}%` : '—'), lowerIsBetter: false, raw: (s) => s.parOrBetterPercentage },
  {
    label: 'Strokes Gained Putting (total)',
    value: (s) => signed(s.strokesGainedPutting?.totalStrokesGained ?? null, 2),
    lowerIsBetter: false,
    raw: (s) => s.strokesGainedPutting?.totalStrokesGained ?? null,
  },
  {
    label: 'Strokes Gained Putting (per hole)',
    value: (s) => signed(s.strokesGainedPutting?.perHoleAverage ?? null, 3),
    lowerIsBetter: false,
    raw: (s) => s.strokesGainedPutting?.perHoleAverage ?? null,
  },
  {
    label: 'Avg Putts per Hole',
    value: (s) => s.strokesGainedPutting?.averagePuttsPerHole?.toFixed(2) ?? '—',
    lowerIsBetter: true,
    raw: (s) => s.strokesGainedPutting?.averagePuttsPerHole ?? null,
  },
];

interface RichMetricRow {
  category: string;
  label: string;
  value: (r: PlayerComparisonRow) => string;
  lowerIsBetter?: boolean;
  raw: (r: PlayerComparisonRow) => number | null;
  hideIfBothNull?: boolean;
}

const RICH_METRICS: RichMetricRow[] = [
  { category: 'Handicap', label: '18-Hole Handicap', value: (r) => r.currentHandicap?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.currentHandicap },
  { category: 'Handicap', label: '9-Hole Handicap', value: (r) => r.nineHoleHandicap?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.nineHoleHandicap },
  { category: 'Handicap', label: 'Handicap Trend', value: (r) => signed(r.handicapTrend, 1), lowerIsBetter: true, raw: (r) => r.handicapTrend },
  { category: 'Handicap', label: 'Best Historical HI', value: (r) => r.bestHandicap?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.bestHandicap },

  { category: 'Scoring', label: 'Rounds Finalized', value: (r) => `${r.roundsFinalized} / ${r.roundsPlayed}`, raw: (r) => r.roundsFinalized },
  { category: 'Scoring', label: 'Avg Gross Strokes', value: (r) => r.averageGrossStrokes?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.averageGrossStrokes },
  { category: 'Scoring', label: 'Avg Net Strokes', value: (r) => r.averageNetStrokes?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.averageNetStrokes },
  { category: 'Scoring', label: 'Avg Score to Par', value: (r) => scoreToParLabel(r.averageScoreToPar), lowerIsBetter: true, raw: (r) => r.averageScoreToPar },
  { category: 'Scoring', label: 'Avg Differential', value: (r) => r.averageDifferential?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.averageDifferential },
  { category: 'Scoring', label: 'Best / Worst Gross', value: (r) => (r.bestGrossStrokes != null ? `${r.bestGrossStrokes} / ${r.worstGrossStrokes ?? '—'}` : '—'), lowerIsBetter: true, raw: (r) => r.bestGrossStrokes },
  { category: 'Scoring', label: 'Best / Worst Net', value: (r) => (r.bestNetStrokes != null ? `${r.bestNetStrokes} / ${r.worstNetStrokes ?? '—'}` : '—'), lowerIsBetter: true, raw: (r) => r.bestNetStrokes },

  { category: 'Stableford & Form', label: 'Avg Net Stableford Pts', value: (r) => r.averageNetStablefordPoints?.toFixed(1) ?? '—', lowerIsBetter: false, raw: (r) => r.averageNetStablefordPoints },
  { category: 'Stableford & Form', label: 'Avg Gross Stableford Pts', value: (r) => r.averageGrossStablefordPoints?.toFixed(1) ?? '—', lowerIsBetter: false, raw: (r) => r.averageGrossStablefordPoints },
  { category: 'Stableford & Form', label: 'Total Net Stableford Pts', value: (r) => `${r.totalNetStablefordPoints}`, lowerIsBetter: false, raw: (r) => r.totalNetStablefordPoints },
  { category: 'Stableford & Form', label: 'Best / Worst Net Pts', value: (r) => (r.bestNetStablefordPoints != null ? `${r.bestNetStablefordPoints} / ${r.worstNetStablefordPoints ?? '—'}` : '—'), lowerIsBetter: false, raw: (r) => r.bestNetStablefordPoints },
  { category: 'Stableford & Form', label: 'Gross Consistency (Std Dev)', value: (r) => r.grossStdDev?.toFixed(2) ?? '—', lowerIsBetter: true, raw: (r) => r.grossStdDev },
  { category: 'Stableford & Form', label: 'Recent 5 Avg Gross', value: (r) => r.recentAverageGross?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.recentAverageGross },
  { category: 'Stableford & Form', label: 'Recent 5 Avg Net', value: (r) => r.recentAverageNet?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.recentAverageNet },
  { category: 'Stableford & Form', label: 'Recent 5 Avg Net Pts', value: (r) => r.recentAverageNetPoints?.toFixed(1) ?? '—', lowerIsBetter: false, raw: (r) => r.recentAverageNetPoints },

  { category: 'Hole Breakdown', label: 'Birdies or Better', value: (r) => `${r.eagleOrBetterCount + r.birdieCount} (${r.birdieOrBetterPct != null ? `${r.birdieOrBetterPct}%` : '—'})`, lowerIsBetter: false, raw: (r) => r.birdieOrBetterPct },
  { category: 'Hole Breakdown', label: 'Par or Better %', value: (r) => (r.parOrBetterPct != null ? `${r.parOrBetterPct}%` : '—'), lowerIsBetter: false, raw: (r) => r.parOrBetterPct },
  { category: 'Hole Breakdown', label: 'Double Bogey+ %', value: (r) => (r.doubleOrWorsePct != null ? `${r.doubleOrWorsePct}%` : '—'), lowerIsBetter: true, raw: (r) => r.doubleOrWorsePct },
  { category: 'Hole Breakdown', label: 'Par 3 Average', value: (r) => r.par3Average?.toFixed(2) ?? '—', lowerIsBetter: true, raw: (r) => r.par3Average },
  { category: 'Hole Breakdown', label: 'Par 4 Average', value: (r) => r.par4Average?.toFixed(2) ?? '—', lowerIsBetter: true, raw: (r) => r.par4Average },
  { category: 'Hole Breakdown', label: 'Par 5 Average', value: (r) => r.par5Average?.toFixed(2) ?? '—', lowerIsBetter: true, raw: (r) => r.par5Average },
  { category: 'Hole Breakdown', label: 'Front 9 Avg Gross', value: (r) => r.frontNineAverageGross?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.frontNineAverageGross, hideIfBothNull: true },
  { category: 'Hole Breakdown', label: 'Back 9 Avg Gross', value: (r) => r.backNineAverageGross?.toFixed(1) ?? '—', lowerIsBetter: true, raw: (r) => r.backNineAverageGross, hideIfBothNull: true },

  { category: 'Short Game & Tee', label: 'Avg Putts / Hole', value: (r) => r.averagePuttsPerHole?.toFixed(2) ?? '—', lowerIsBetter: true, raw: (r) => r.averagePuttsPerHole, hideIfBothNull: true },
  { category: 'Short Game & Tee', label: '1-Putt %', value: (r) => (r.onePuttPct != null ? `${r.onePuttPct}%` : '—'), lowerIsBetter: false, raw: (r) => r.onePuttPct, hideIfBothNull: true },
  { category: 'Short Game & Tee', label: '3-Putt+ %', value: (r) => (r.threePuttOrMorePct != null ? `${r.threePuttOrMorePct}%` : '—'), lowerIsBetter: true, raw: (r) => r.threePuttOrMorePct, hideIfBothNull: true },
  { category: 'Short Game & Tee', label: 'SG Putting (per hole)', value: (r) => signed(r.strokesGainedPuttingPerHole, 3), lowerIsBetter: false, raw: (r) => r.strokesGainedPuttingPerHole, hideIfBothNull: true },
  { category: 'Short Game & Tee', label: 'Fairways Hit (FIR %)', value: (r) => (r.fairwaysHitPct != null ? `${r.fairwaysHitPct}%` : '—'), lowerIsBetter: false, raw: (r) => r.fairwaysHitPct, hideIfBothNull: true },
  { category: 'Short Game & Tee', label: 'Greens in Reg (GIR %)', value: (r) => (r.girPct != null ? `${r.girPct}%` : '—'), lowerIsBetter: false, raw: (r) => r.girPct, hideIfBothNull: true },

  { category: 'Competitions', label: 'Par-3 Skins (Won / Value)', value: (r) => `${r.par3SkinsWon} ($${r.par3SkinValue})`, lowerIsBetter: false, raw: (r) => r.par3SkinValue },
  { category: 'Competitions', label: 'Closest-to-Pin Wins', value: (r) => `${r.ctpWins}`, lowerIsBetter: false, raw: (r) => r.ctpWins },
  {
    category: 'Competitions',
    label: 'Match Play Record',
    value: (r) => (r.matchPlayWins + r.matchPlayHalves + r.matchPlayLosses > 0 ? `${r.matchPlayWins}-${r.matchPlayLosses}-${r.matchPlayHalves} (${r.matchPlayWinPct ?? 0}%)` : '—'),
    lowerIsBetter: false,
    raw: (r) => r.matchPlayWinPct,
    hideIfBothNull: true,
  },
];

function betterSide(
  lowerIsBetter: boolean | undefined,
  currentValue: number | null,
  otherValue: number | null,
): 'current' | 'other' | null {
  if (lowerIsBetter == null) return null;
  if (currentValue == null || otherValue == null || currentValue === otherValue) return null;
  const currentWins = lowerIsBetter ? currentValue < otherValue : currentValue > otherValue;
  return currentWins ? 'current' : 'other';
}

function RoundLink({ round, prefix }: { round: BestWorstRound | null; prefix: string }) {
  if (!round) return <span className="text-gray-400">—</span>;
  return (
    <Link to={`${prefix}/rounds/${round.roundId}`} className="text-primary-700 hover:underline">
      {round.courseName} — {formatShortDate(round.roundDate)}
    </Link>
  );
}

function ComparePlayerHeader({ name, accent }: { name: string; accent: boolean }) {
  return (
    <th className={`py-2 text-right font-semibold ${accent ? 'text-primary-900' : 'text-gray-900'}`}>
      {name}
    </th>
  );
}

function HeadToHeadBanner({
  targetName,
  otherName,
  h2h,
}: {
  targetName: string;
  otherName: string;
  h2h: HeadToHeadComparison;
}) {
  const hasMatchPlay = h2h.matchPlayWins + h2h.matchPlayLosses + h2h.matchPlayHalves > 0;
  if (h2h.sharedRoundsCount === 0 && !hasMatchPlay) return null;

  return (
    <div className="rounded-lg border border-primary-200 bg-primary-50/50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-primary-900">
          Direct Head-to-Head: {targetName} vs {otherName}
        </h3>
        <span className="text-xs text-gray-600">
          {h2h.sharedRoundsCount} shared finalized round{h2h.sharedRoundsCount === 1 ? '' : 's'}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <div className="rounded-md bg-white border border-gray-200 px-3 py-2 text-center">
          <p className="text-xs text-gray-500">Gross Record (W-L-T)</p>
          <p className="text-base font-bold text-gray-900 tabular-nums">
            {h2h.grossWins}-{h2h.grossLosses}-{h2h.grossTies}
          </p>
          <p className="text-[11px] text-gray-500 tabular-nums">
            Avg diff: {signed(h2h.avgGrossDiff, 2)} str
          </p>
        </div>
        <div className="rounded-md bg-white border border-gray-200 px-3 py-2 text-center">
          <p className="text-xs text-gray-500">Net Record (W-L-T)</p>
          <p className="text-base font-bold text-gray-900 tabular-nums">
            {h2h.netWins}-{h2h.netLosses}-{h2h.netTies}
          </p>
          <p className="text-[11px] text-gray-500 tabular-nums">
            Avg diff: {signed(h2h.avgNetDiff, 2)} str
          </p>
        </div>
        <div className="rounded-md bg-white border border-gray-200 px-3 py-2 text-center">
          <p className="text-xs text-gray-500">Net Pts Record (W-L-T)</p>
          <p className="text-base font-bold text-gray-900 tabular-nums">
            {h2h.netPointsWins}-{h2h.netPointsLosses}-{h2h.netPointsTies}
          </p>
          <p className="text-[11px] text-gray-500 tabular-nums">
            Avg diff: {signed(h2h.avgNetPointsDiff, 2)} pts
          </p>
        </div>
        {hasMatchPlay && (
          <div className="rounded-md bg-white border border-gray-200 px-3 py-2 text-center">
            <p className="text-xs text-gray-500">Match Play (W-L-H)</p>
            <p className="text-base font-bold text-gray-900 tabular-nums">
              {h2h.matchPlayWins}-{h2h.matchPlayLosses}-{h2h.matchPlayHalves}
            </p>
            <p className="text-[11px] text-gray-500 tabular-nums">
              Pts: {h2h.matchPlayPointsFor} – {h2h.matchPlayPointsAgainst}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function PlayerCompareModal({
  open,
  onClose,
  currentPlayerId,
  otherPlayerId,
  targetRow,
  otherRow,
  headToHead,
}: PlayerCompareModalProps) {
  const prefix = useLeaguePrefix();
  const currentStats = usePlayerStatistics(open ? currentPlayerId : '');
  const otherStats = usePlayerStatistics(open ? otherPlayerId : '');

  const isPending = currentStats.isPending || otherStats.isPending;
  const isError = currentStats.isError || otherStats.isError;

  const current = currentStats.data;
  const other = otherStats.data;
  const hasRichRows = Boolean(targetRow && otherRow);
  const canCompareStats = Boolean(
    current && other && current.totalRoundsFinalized > 0 && other.totalRoundsFinalized > 0,
  );

  const holeNumbers = canCompareStats
    ? Array.from(
        new Set([
          ...current!.holeAverages.map((h) => h.holeNumber),
          ...other!.holeAverages.map((h) => h.holeNumber),
        ]),
      ).sort((a, b) => a - b)
    : [];

  const resolvedH2h = headToHead ?? otherRow?.headToHead ?? null;

  return (
    <Modal open={open} onClose={onClose} title="Head-to-Head Comparison" maxWidth="3xl">
      {!hasRichRows && isPending && <FullPageSpinner />}
      {!hasRichRows && isError && (
        <ErrorMessage message="Could not load statistics for comparison. Please try again." />
      )}

      {(hasRichRows || (current && other)) && (
        <div className="space-y-6">
          {resolvedH2h && (targetRow || current) && (otherRow || other) && (
            <HeadToHeadBanner
              targetName={targetRow?.playerName ?? current!.playerName}
              otherName={otherRow?.playerName ?? other!.playerName}
              h2h={resolvedH2h}
            />
          )}

          {hasRichRows ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="py-2 text-left font-medium text-gray-500">Metric</th>
                    <ComparePlayerHeader name={targetRow!.playerName} accent />
                    <ComparePlayerHeader name={otherRow!.playerName} accent={false} />
                  </tr>
                </thead>
                <tbody>
                  {RICH_METRICS.filter(
                    (m) => !(m.hideIfBothNull && m.raw(targetRow!) == null && m.raw(otherRow!) == null),
                  ).map((metric) => {
                    const currentRaw = metric.raw(targetRow!);
                    const otherRaw = metric.raw(otherRow!);
                    const winner = betterSide(metric.lowerIsBetter, currentRaw, otherRaw);

                    return (
                      <tr key={metric.label} className="border-b border-gray-100 last:border-0">
                        <td className="py-2 text-gray-500">
                          <span className="text-[10px] uppercase tracking-wider text-gray-400 mr-2">
                            {metric.category}
                          </span>
                          {metric.label}
                        </td>
                        <td
                          className={`py-2 text-right tabular-nums ${
                            winner === 'current' ? 'font-semibold text-green-600' : 'text-gray-900'
                          }`}
                        >
                          {metric.value(targetRow!)}
                        </td>
                        <td
                          className={`py-2 text-right tabular-nums ${
                            winner === 'other' ? 'font-semibold text-green-600' : 'text-gray-900'
                          }`}
                        >
                          {metric.value(otherRow!)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : !canCompareStats ? (
            <p className="text-sm text-gray-500">
              At least one player has no finalized rounds yet, so a comparison isn&apos;t available.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="py-2 text-left font-medium text-gray-500">Metric</th>
                    <ComparePlayerHeader name={current!.playerName} accent />
                    <ComparePlayerHeader name={other!.playerName} accent={false} />
                  </tr>
                </thead>
                <tbody>
                  {FALLBACK_METRICS.map((metric) => {
                    const currentRaw = metric.raw(current!);
                    const otherRaw = metric.raw(other!);
                    const winner = betterSide(metric.lowerIsBetter, currentRaw, otherRaw);

                    return (
                      <tr key={metric.label} className="border-b border-gray-100 last:border-0">
                        <td className="py-2 text-gray-500">{metric.label}</td>
                        <td
                          className={`py-2 text-right tabular-nums ${
                            winner === 'current' ? 'font-semibold text-green-600' : 'text-gray-900'
                          }`}
                        >
                          {metric.value(current!)}
                        </td>
                        <td
                          className={`py-2 text-right tabular-nums ${
                            winner === 'other' ? 'font-semibold text-green-600' : 'text-gray-900'
                          }`}
                        >
                          {metric.value(other!)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {canCompareStats && current && other && (
            <>
              {/* Best rounds */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="py-2 text-left font-medium text-gray-500">Best Rounds (All-Time)</th>
                      <ComparePlayerHeader name={current.playerName} accent />
                      <ComparePlayerHeader name={other.playerName} accent={false} />
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100">
                      <td className="py-2 text-gray-500">Best Gross Round</td>
                      <td className="py-2 text-right"><RoundLink round={current.bestGrossRound} prefix={prefix} /></td>
                      <td className="py-2 text-right"><RoundLink round={other.bestGrossRound} prefix={prefix} /></td>
                    </tr>
                    <tr>
                      <td className="py-2 text-gray-500">Best Net Points Round</td>
                      <td className="py-2 text-right"><RoundLink round={current.bestNetPointsRound} prefix={prefix} /></td>
                      <td className="py-2 text-right"><RoundLink round={other.bestNetPointsRound} prefix={prefix} /></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Scoring distribution, side by side */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">{current.playerName} — Scoring Distribution</h3>
                  <ScoringDistributionBar stats={current} />
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">{other.playerName} — Scoring Distribution</h3>
                  <ScoringDistributionBar stats={other} />
                </div>
              </div>

              {/* Per-hole averages */}
              {holeNumbers.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50">
                        <th className="py-2 px-3 text-center font-medium text-gray-500">Hole</th>
                        <th className="py-2 px-3 text-center font-medium text-gray-500">Par</th>
                        <th className="py-2 px-3 text-right font-medium text-primary-900">
                          {current.playerName} Avg
                        </th>
                        <th className="py-2 px-3 text-right font-medium text-gray-900">
                          {other.playerName} Avg
                        </th>
                        <th className="py-2 px-3 text-right font-medium text-gray-500">Diff</th>
                      </tr>
                    </thead>
                    <tbody>
                      {holeNumbers.map((holeNumber) => {
                        const currentHole = current.holeAverages.find((h) => h.holeNumber === holeNumber);
                        const otherHole = other.holeAverages.find((h) => h.holeNumber === holeNumber);
                        const par = currentHole?.par ?? otherHole?.par;
                        const currentAvg = currentHole?.averageGrossStrokes ?? null;
                        const otherAvg = otherHole?.averageGrossStrokes ?? null;
                        const diff = currentAvg != null && otherAvg != null ? currentAvg - otherAvg : null;
                        const winner =
                          currentAvg != null && otherAvg != null && currentAvg !== otherAvg
                            ? currentAvg < otherAvg
                              ? 'current'
                              : 'other'
                            : null;

                        return (
                          <tr key={holeNumber} className="border-b border-gray-100 last:border-0">
                            <td className="py-1.5 px-3 text-center font-semibold">{holeNumber}</td>
                            <td className="py-1.5 px-3 text-center text-gray-500">{par ?? '—'}</td>
                            <td
                              className={`py-1.5 px-3 text-right tabular-nums ${
                                winner === 'current' ? 'font-semibold text-green-600' : 'text-gray-900'
                              }`}
                            >
                              {currentAvg?.toFixed(2) ?? '—'}
                            </td>
                            <td
                              className={`py-1.5 px-3 text-right tabular-nums ${
                                winner === 'other' ? 'font-semibold text-green-600' : 'text-gray-900'
                              }`}
                            >
                              {otherAvg?.toFixed(2) ?? '—'}
                            </td>
                            <td
                              className={`py-1.5 px-3 text-right tabular-nums text-xs ${
                                diff == null
                                  ? 'text-gray-400'
                                  : diff < 0
                                    ? 'text-green-600 font-medium'
                                    : diff > 0
                                      ? 'text-red-600'
                                      : 'text-gray-500'
                              }`}
                            >
                              {signed(diff, 2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

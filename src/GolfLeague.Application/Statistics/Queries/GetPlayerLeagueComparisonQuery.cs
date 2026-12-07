using GolfLeague.Application.Common;
using GolfLeague.Application.Handicaps;
using GolfLeague.Application.Interfaces;
using GolfLeague.Domain.Entities;
using GolfLeague.Domain.Enums;
using GolfLeague.Domain.Interfaces;
using GolfLeague.Domain.Services;
using MediatR;
using static GolfLeague.Application.Common.FlightDisplayName;

namespace GolfLeague.Application.Statistics.Queries;

// ── DTOs ─────────────────────────────────────────────────────────────────────

public sealed record HeadToHeadComparisonDto(
    int SharedRoundsCount,
    int GrossWins,
    int GrossLosses,
    int GrossTies,
    int NetWins,
    int NetLosses,
    int NetTies,
    int NetPointsWins,
    int NetPointsLosses,
    int NetPointsTies,
    double? AvgGrossDiff,
    double? AvgNetDiff,
    double? AvgNetPointsDiff,
    int MatchPlayWins,
    int MatchPlayLosses,
    int MatchPlayHalves,
    int MatchPlayPointsFor,
    int MatchPlayPointsAgainst);

public sealed record PlayerComparisonRowDto(
    int PlayerId,
    string PlayerName,
    int? FlightId,
    string? FlightName,
    bool IsActive,
    bool IsSubstitute,
    bool IsTargetPlayer,
    double? CurrentHandicap,
    double? NineHoleHandicap,
    double? HandicapTrend,
    double? BestHandicap,
    double? WorstHandicap,
    int RoundsPlayed,
    int RoundsFinalized,
    int RoundsSkipped,
    int TotalHolesPlayed,
    double? AverageGrossStrokes,
    double? AverageNetStrokes,
    double? AverageScoreToPar,
    double? AverageGrossStablefordPoints,
    double? AverageNetStablefordPoints,
    int TotalGrossStablefordPoints,
    int TotalNetStablefordPoints,
    double? AverageDifferential,
    int? BestGrossStrokes,
    int? WorstGrossStrokes,
    int? BestNetStrokes,
    int? WorstNetStrokes,
    int? BestNetStablefordPoints,
    int? WorstNetStablefordPoints,
    int? BestGrossStablefordPoints,
    double? BestDifferential,
    double? GrossStdDev,
    double? NetStdDev,
    double? NetPointsStdDev,
    double? RecentAverageGross,
    double? RecentAverageNet,
    double? RecentAverageNetPoints,
    int EagleOrBetterCount,
    int BirdieCount,
    int ParCount,
    int BogeyCount,
    int DoubleBogeyOrWorseCount,
    double? BirdieOrBetterPct,
    double? ParOrBetterPct,
    double? BogeyPct,
    double? DoubleOrWorsePct,
    int MaxScoreHoleCount,
    double? Par3Average,
    double? Par4Average,
    double? Par5Average,
    double? FrontNineAverageGross,
    double? BackNineAverageGross,
    int HolesWithPuttData,
    double? AveragePuttsPerHole,
    double? OnePuttPct,
    double? ThreePuttOrMorePct,
    double? StrokesGainedPuttingTotal,
    double? StrokesGainedPuttingPerHole,
    int HolesWithFairwayData,
    double? FairwaysHitPct,
    int HolesWithGirData,
    double? GirPct,
    int Par3SkinsWon,
    int Par3SkinValue,
    int CtpWins,
    int MatchPlayWins,
    int MatchPlayHalves,
    int MatchPlayLosses,
    int MatchPlayTotalPoints,
    double? MatchPlayWinPct,
    HeadToHeadComparisonDto? HeadToHead);

public sealed record MetricBenchmarkDto(
    string Key,
    string Label,
    string Category,
    string Unit,
    bool LowerIsBetter,
    double? PlayerValue,
    double? LeagueAverage,
    double? LeagueMedian,
    double? LeagueBest,
    string? LeagueBestPlayerName,
    int? LeagueBestPlayerId,
    double? FlightAverage,
    int? LeagueRank,
    int LeagueRankedCount,
    double? LeaguePercentile,
    int? FlightRank,
    int FlightRankedCount);

public sealed record HoleLeagueComparisonDto(
    int CourseId,
    string CourseName,
    int HoleNumber,
    int Par,
    int StrokeIndex,
    int PlayerTimesPlayed,
    double? PlayerAvgGross,
    double? PlayerAvgNet,
    double? PlayerAvgScoreToPar,
    double? PlayerAvgNetPoints,
    int? PlayerBestGross,
    int? PlayerWorstGross,
    double? LeagueAvgGross,
    double? LeagueAvgNet,
    double? LeagueAvgScoreToPar,
    int LeagueScoresRecorded,
    double? FlightAvgGross,
    double? FlightAvgNet,
    double? FlightAvgScoreToPar,
    int? PlayerGrossRank,
    int LeaguePlayersOnHole);

public sealed record PlayerLeagueComparisonDto(
    int TargetPlayerId,
    string TargetPlayerName,
    int? TargetFlightId,
    string? TargetFlightName,
    int? SeasonId,
    int? HalfId,
    int TotalPlayersInLeague,
    int PlayersWithFinalizedRounds,
    int TotalOpponentsFaced,
    int OverallHeadToHeadGrossWins,
    int OverallHeadToHeadGrossLosses,
    int OverallHeadToHeadGrossTies,
    int OverallHeadToHeadNetWins,
    int OverallHeadToHeadNetLosses,
    int OverallHeadToHeadNetTies,
    int OverallHeadToHeadNetPointsWins,
    int OverallHeadToHeadNetPointsLosses,
    int OverallHeadToHeadNetPointsTies,
    PlayerComparisonRowDto TargetPlayer,
    List<MetricBenchmarkDto> Benchmarks,
    List<PlayerComparisonRowDto> Players,
    List<HoleLeagueComparisonDto> HoleComparisons);

// ── Query + Handler ──────────────────────────────────────────────────────────

public sealed record GetPlayerLeagueComparisonQuery(
    int PlayerId,
    int? SeasonId = null,
    int? HalfId = null) : IRequest<Result<PlayerLeagueComparisonDto>>;

public sealed class GetPlayerLeagueComparisonQueryHandler
    : IRequestHandler<GetPlayerLeagueComparisonQuery, Result<PlayerLeagueComparisonDto>>
{
    private readonly IPlayerRepository _playerRepository;
    private readonly IRoundRepository _roundRepository;
    private readonly IFlightRepository _flightRepository;
    private readonly ICourseRepository _courseRepository;
    private readonly IHandicapRepository _handicapRepository;
    private readonly IFlightMatchRepository _flightMatchRepository;
    private readonly IPlayerHalfSettingRepository _halfSettingRepository;
    private readonly HandicapRecalculationService _handicapCalc;
    private readonly ILeagueContext _leagueContext;

    public GetPlayerLeagueComparisonQueryHandler(
        IPlayerRepository playerRepository,
        IRoundRepository roundRepository,
        IFlightRepository flightRepository,
        ICourseRepository courseRepository,
        IHandicapRepository handicapRepository,
        IFlightMatchRepository flightMatchRepository,
        IPlayerHalfSettingRepository halfSettingRepository,
        HandicapRecalculationService handicapCalc,
        ILeagueContext leagueContext)
    {
        _playerRepository = playerRepository;
        _roundRepository = roundRepository;
        _flightRepository = flightRepository;
        _courseRepository = courseRepository;
        _handicapRepository = handicapRepository;
        _flightMatchRepository = flightMatchRepository;
        _halfSettingRepository = halfSettingRepository;
        _handicapCalc = handicapCalc;
        _leagueContext = leagueContext;
    }

    public async Task<Result<PlayerLeagueComparisonDto>> Handle(
        GetPlayerLeagueComparisonQuery request,
        CancellationToken cancellationToken)
    {
        // GetAllAsync respects AppDbContext's league query filter (unlike GetByIdAsync
        // which calls IgnoreQueryFilters), guaranteeing strict league isolation.
        var leaguePlayers = await _playerRepository.GetAllAsync(cancellationToken);
        var targetPlayer = leaguePlayers.FirstOrDefault(p => p.Id == request.PlayerId);
        if (targetPlayer is null)
            return Result<PlayerLeagueComparisonDto>.Fail($"Player with ID {request.PlayerId} not found.");

        var periodRounds = await StatisticsPeriodRounds.GetAsync(
            _roundRepository, _flightRepository, request.SeasonId, request.HalfId, cancellationToken);

        var finalizedPeriodRounds = periodRounds
            .Where(r => r.Status == RoundStatus.Finalized)
            .OrderBy(r => r.RoundDate)
            .ThenBy(r => r.Id)
            .ToList();

        var periodRoundIdSet = finalizedPeriodRounds.Select(r => r.Id).ToHashSet();

        // Par-3 skins carryover persists across halves within a season; when filtering
        // to a single half, walk earlier finalized rounds in the same season to seed
        // the incoming carryover accurately.
        var skinsWalkRounds = finalizedPeriodRounds;
        if (request.HalfId is int && finalizedPeriodRounds.Count > 0)
        {
            var seasonIds = finalizedPeriodRounds.Select(r => r.SeasonId).Distinct().ToList();
            var seasonRoundList = new List<Round>();
            foreach (var sid in seasonIds)
            {
                var sr = await _roundRepository.GetBySeasonAsync(sid, cancellationToken);
                if (sr is not null)
                    seasonRoundList.AddRange(sr.Where(r => r.Status == RoundStatus.Finalized));
            }
            if (seasonRoundList.Count > 0)
            {
                skinsWalkRounds = seasonRoundList
                    .GroupBy(r => r.Id)
                    .Select(g => g.First())
                    .OrderBy(r => r.RoundDate)
                    .ThenBy(r => r.Id)
                    .ToList();
            }
        }

        var allRelevantRoundIds = skinsWalkRounds.Select(r => r.Id)
            .Concat(periodRoundIdSet)
            .Distinct()
            .ToList();
        var periodRoundIds = finalizedPeriodRounds.Select(r => r.Id).ToList();
        var leaguePlayerIds = leaguePlayers.Select(p => p.Id).ToList();

        var allParticipants = await _roundRepository.GetParticipantsForRoundsAsync(allRelevantRoundIds, cancellationToken) ?? [];
        var allCtpWinners = await _roundRepository.GetClosestToPinWinnersForRoundsAsync(periodRoundIds, cancellationToken) ?? [];
        var allMatches = await _flightMatchRepository.GetByRoundsAsync(periodRoundIds, cancellationToken) ?? [];
        var handicapsByPlayer = await _handicapRepository.GetHistoryForPlayersAsync(leaguePlayerIds, cancellationToken)
            ?? new Dictionary<int, List<Handicap>>();
        var courses = await _courseRepository.GetAllAsync(cancellationToken) ?? [];
        var coursesById = courses.ToDictionary(c => c.Id);
        var roundsById = finalizedPeriodRounds.ToDictionary(r => r.Id);
        var handicapSettings = await _handicapCalc.LoadSettingsAsync(
            _leagueContext.LeagueId ?? targetPlayer.LeagueId, cancellationToken);

        var participantsByRound = allParticipants
            .GroupBy(p => p.RoundId)
            .ToDictionary(g => g.Key, g => g.ToList());

        // ── Par-3 gross skins across chronological rounds (resets per season) ─
        var par3SkinsByPlayer = new Dictionary<int, (int Won, int Value)>();
        var optInsByHalf = new Dictionary<int, IReadOnlyDictionary<int, bool>>();
        int currentSeasonId = -1;
        int par3Carryover = 0;

        foreach (var round in skinsWalkRounds)
        {
            if (round.SeasonId != currentSeasonId)
            {
                currentSeasonId = round.SeasonId;
                par3Carryover = 0;
            }

            participantsByRound.TryGetValue(round.Id, out var rParticipants);
            var activeSkinsEligible = (rParticipants ?? [])
                .Where(p => !p.IsWithdrawn && !p.SkippedWeek && !p.IsSubstitute && (p.Player == null || p.Player.IsActive))
                .Select(p => (Participant: p, HoleScores: p.HoleScores.ToList()))
                .ToList();

            IReadOnlyDictionary<int, bool> roundOptIns;
            if (round.HalfId is int roundHalfId)
            {
                if (!optInsByHalf.TryGetValue(roundHalfId, out roundOptIns!))
                {
                    var halfSettings = await _halfSettingRepository.GetForHalfAsync(roundHalfId, cancellationToken) ?? [];
                    roundOptIns = halfSettings.ToDictionary(s => s.PlayerId, s => s.Par3GrossSkinsOptIn);
                    optInsByHalf[roundHalfId] = roundOptIns;
                }
            }
            else
            {
                roundOptIns = new Dictionary<int, bool>();
            }

            var (totals, endingCarryover) = CalculatePar3Skins(activeSkinsEligible, roundOptIns, par3Carryover);
            par3Carryover = endingCarryover;

            if (periodRoundIdSet.Contains(round.Id))
            {
                foreach (var (pid, won, val) in totals)
                {
                    if (!par3SkinsByPlayer.TryGetValue(pid, out var existing))
                        par3SkinsByPlayer[pid] = (won, val);
                    else
                        par3SkinsByPlayer[pid] = (existing.Won + won, existing.Value + val);
                }
            }
        }

        // ── CTP wins ──────────────────────────────────────────────────────────
        var ctpByPlayer = new Dictionary<int, int>();
        foreach (var w in allCtpWinners)
        {
            ctpByPlayer[w.PlayerId] = ctpByPlayer.TryGetValue(w.PlayerId, out var c) ? c + 1 : 1;
        }

        // ── Match play overall + direct H2H vs target ─────────────────────────
        var mpByPlayer = new Dictionary<int, (int Wins, int Halves, int Losses, int Points)>();
        var mpH2hByOpponent = new Dictionary<int, (int Wins, int Losses, int Halves, int PtsFor, int PtsAgainst)>();

        foreach (var match in allMatches)
        {
            if (match.Player1Points is null) continue;
            var p1Pts = match.Player1Points.Value;
            var p2Pts = match.Player2Points ?? 0;

            if (match.Player2Id is int p2Id)
            {
                RecordMatchPlay(mpByPlayer, match.Player1Id, p1Pts, p2Pts);
                RecordMatchPlay(mpByPlayer, p2Id, p2Pts, p1Pts);

                if (match.Player1Id == request.PlayerId)
                    RecordMatchPlayH2h(mpH2hByOpponent, p2Id, p1Pts, p2Pts);
                else if (p2Id == request.PlayerId)
                    RecordMatchPlayH2h(mpH2hByOpponent, match.Player1Id, p2Pts, p1Pts);
            }
            else
            {
                // Bye / against-the-card: record points without an opponent H2H
                RecordMatchPlay(mpByPlayer, match.Player1Id, p1Pts, p2Pts);
            }
        }

        // ── Group period participants by player ───────────────────────────────
        var periodParticipants = allParticipants
            .Where(p => periodRoundIdSet.Contains(p.RoundId))
            .ToList();

        var periodParticipantsByPlayer = periodParticipants
            .GroupBy(p => p.PlayerId)
            .ToDictionary(g => g.Key, g => g.ToList());

        // Scored, finalized, non-withdrawn, non-skipped participations by round for H2H
        var scoredByRoundAndPlayer = new Dictionary<int, Dictionary<int, RoundParticipant>>();
        foreach (var p in periodParticipants)
        {
            if (p.IsWithdrawn || p.SkippedWeek || !p.TotalGrossStrokes.HasValue) continue;
            if (!scoredByRoundAndPlayer.TryGetValue(p.RoundId, out var byPlayer))
            {
                byPlayer = new Dictionary<int, RoundParticipant>();
                scoredByRoundAndPlayer[p.RoundId] = byPlayer;
            }
            byPlayer[p.PlayerId] = p;
        }

        // Pre-index hole scores with putt data per round/flight for in-memory SG Putting
        var scoredPeriodParticipants = periodParticipants
            .Where(p => !p.IsWithdrawn && !p.SkippedWeek && p.TotalGrossStrokes.HasValue)
            .ToList();

        // Resolve flight per player
        var flightByPlayer = leaguePlayers.ToDictionary(
            p => p.Id,
            p => ResolveFlight(p, request.HalfId));

        // ── Build rows for every player in the league ─────────────────────────
        var rows = new List<PlayerComparisonRowDto>(leaguePlayers.Count);

        int overallH2hGrossWins = 0, overallH2hGrossLosses = 0, overallH2hGrossTies = 0;
        int overallH2hNetWins = 0, overallH2hNetLosses = 0, overallH2hNetTies = 0;
        int overallH2hPtsWins = 0, overallH2hPtsLosses = 0, overallH2hPtsTies = 0;
        int totalOpponentsFaced = 0;

        foreach (var player in leaguePlayers)
        {
            var isTarget = player.Id == request.PlayerId;
            var (flightId, flightName) = flightByPlayer[player.Id];

            handicapsByPlayer.TryGetValue(player.Id, out var hHistory);
            double? currentHi = hHistory is { Count: > 0 } ? hHistory[^1].HandicapIndex : null;
            double? nineHoleHi = currentHi.HasValue ? Math.Round(currentHi.Value / 2.0, 1) : null;
            double? hiTrend = hHistory is { Count: >= 2 }
                ? Math.Round(hHistory[^1].HandicapIndex - hHistory[0].HandicapIndex, 1)
                : null;
            double? bestHi = hHistory is { Count: > 0 } ? hHistory.Min(h => h.HandicapIndex) : null;
            double? worstHi = hHistory is { Count: > 0 } ? hHistory.Max(h => h.HandicapIndex) : null;

            periodParticipantsByPlayer.TryGetValue(player.Id, out var pParts);
            pParts ??= [];

            var roundsPlayed = pParts.Count;
            var roundsSkipped = pParts.Count(p => p.SkippedWeek);
            var scored = pParts
                .Where(p => !p.IsWithdrawn && !p.SkippedWeek && p.TotalGrossStrokes.HasValue)
                .ToList();
            var roundsFinalized = scored.Count;

            var allHoles = scored.SelectMany(p => p.HoleScores).ToList();
            var totalHoles = allHoles.Count;

            // Differentials
            var diffs = new List<double>();
            foreach (var sp in scored)
            {
                if (!roundsById.TryGetValue(sp.RoundId, out var rnd)) continue;
                var course = coursesById.TryGetValue(rnd.CourseId, out var c) ? c : rnd.Course;
                if (course is null) continue;
                var fullPar = course.Holes.Count > 0 ? course.Holes.Sum(h => h.Par) : sp.HoleScores.Sum(h => h.Par);
                if (fullPar <= 0) continue;

                var input = new HandicapRoundInput(
                    sp.TotalGrossStrokes!.Value,
                    course.CourseRating,
                    course.SlopeRating,
                    fullPar,
                    IsEighteenHoles: rnd.NineHoleSide == NineHoleSide.NotApplicable);
                diffs.Add(Math.Round(_handicapCalc.ComputeDifferential(input, handicapSettings), 1, MidpointRounding.ToEven));
            }

            // Averages & extremes
            var grossValues = scored.Select(p => (double)p.TotalGrossStrokes!.Value).ToList();
            var netValues = scored.Where(p => p.TotalNetStrokes.HasValue).Select(p => (double)p.TotalNetStrokes!.Value).ToList();
            var grossPtsValues = scored.Where(p => p.TotalGrossStablefordPoints.HasValue).Select(p => (double)p.TotalGrossStablefordPoints!.Value).ToList();
            var netPtsValues = scored.Where(p => p.TotalNetStablefordPoints.HasValue).Select(p => (double)p.TotalNetStablefordPoints!.Value).ToList();
            var scoreToParValues = scored
                .Where(p => p.HoleScores.Count > 0)
                .Select(p => (double)p.HoleScores.Sum(h => h.GrossStrokes - h.Par))
                .ToList();

            // Recent form: last 5 finalized scored rounds (newest first)
            var recent5 = scored
                .OrderByDescending(p => roundsById.TryGetValue(p.RoundId, out var r) ? r.RoundDate : DateOnly.MinValue)
                .ThenByDescending(p => p.RoundId)
                .Take(5)
                .ToList();

            double? recentAvgGross = recent5.Count > 0 ? Math.Round(recent5.Average(p => p.TotalGrossStrokes!.Value), 1) : null;
            var recent5Net = recent5.Where(p => p.TotalNetStrokes.HasValue).ToList();
            double? recentAvgNet = recent5Net.Count > 0 ? Math.Round(recent5Net.Average(p => p.TotalNetStrokes!.Value), 1) : null;
            var recent5Pts = recent5.Where(p => p.TotalNetStablefordPoints.HasValue).ToList();
            double? recentAvgNetPts = recent5Pts.Count > 0 ? Math.Round(recent5Pts.Average(p => p.TotalNetStablefordPoints!.Value), 1) : null;

            // Scoring distribution
            var eagles = allHoles.Count(h => h.GrossStrokes <= h.Par - 2);
            var birdies = allHoles.Count(h => h.GrossStrokes == h.Par - 1);
            var pars = allHoles.Count(h => h.GrossStrokes == h.Par);
            var bogeys = allHoles.Count(h => h.GrossStrokes == h.Par + 1);
            var dblPlus = allHoles.Count(h => h.GrossStrokes >= h.Par + 2);
            var maxScoreHoles = allHoles.Count(h => h.IsMaxScore);

            double? birdieOrBetterPct = totalHoles > 0 ? Math.Round(100.0 * (eagles + birdies) / totalHoles, 1) : null;
            double? parOrBetterPct = totalHoles > 0 ? Math.Round(100.0 * (eagles + birdies + pars) / totalHoles, 1) : null;
            double? bogeyPct = totalHoles > 0 ? Math.Round(100.0 * bogeys / totalHoles, 1) : null;
            double? doubleOrWorsePct = totalHoles > 0 ? Math.Round(100.0 * dblPlus / totalHoles, 1) : null;

            // Par-type averages
            var par3Holes = allHoles.Where(h => h.Par == 3).ToList();
            var par4Holes = allHoles.Where(h => h.Par == 4).ToList();
            var par5Holes = allHoles.Where(h => h.Par == 5).ToList();
            double? par3Avg = par3Holes.Count > 0 ? Math.Round(par3Holes.Average(h => h.GrossStrokes), 2) : null;
            double? par4Avg = par4Holes.Count > 0 ? Math.Round(par4Holes.Average(h => h.GrossStrokes), 2) : null;
            double? par5Avg = par5Holes.Count > 0 ? Math.Round(par5Holes.Average(h => h.GrossStrokes), 2) : null;

            // Front 9 vs Back 9 9-hole subtotals (only rounds with all 9 holes of that side)
            var frontNineTotals = scored
                .Select(p => p.HoleScores.Where(h => h.HoleNumber >= 1 && h.HoleNumber <= 9).ToList())
                .Where(hs => hs.Count == 9)
                .Select(hs => (double)hs.Sum(h => h.GrossStrokes))
                .ToList();
            var backNineTotals = scored
                .Select(p => p.HoleScores.Where(h => h.HoleNumber >= 10 && h.HoleNumber <= 18).ToList())
                .Where(hs => hs.Count == 9)
                .Select(hs => (double)hs.Sum(h => h.GrossStrokes))
                .ToList();
            double? frontNineAvg = frontNineTotals.Count > 0 ? Math.Round(frontNineTotals.Average(), 1) : null;
            double? backNineAvg = backNineTotals.Count > 0 ? Math.Round(backNineTotals.Average(), 1) : null;

            // Putting, SG Putting, FIR, GIR
            var puttHoles = allHoles.Where(h => h.Putts.HasValue).ToList();
            double? avgPutts = puttHoles.Count > 0 ? Math.Round(puttHoles.Average(h => h.Putts!.Value), 2) : null;
            double? onePuttPct = puttHoles.Count > 0 ? Math.Round(100.0 * puttHoles.Count(h => h.Putts!.Value <= 1) / puttHoles.Count, 1) : null;
            double? threePuttPct = puttHoles.Count > 0 ? Math.Round(100.0 * puttHoles.Count(h => h.Putts!.Value >= 3) / puttHoles.Count, 1) : null;

            double? sgPuttingTotal = null;
            double? sgPuttingPerHole = null;
            if (puttHoles.Count > 0)
            {
                var pRoundIds = scored.Select(s => s.RoundId).ToHashSet();
                var pFlightIds = scored.Select(s => s.FlightId).ToHashSet();
                var flightBaseline = scoredPeriodParticipants
                    .Where(op => op.PlayerId != player.Id && !op.IsSubstitute && pRoundIds.Contains(op.RoundId) && pFlightIds.Contains(op.FlightId))
                    .SelectMany(op => op.HoleScores)
                    .Where(h => h.Putts.HasValue)
                    .ToList();
                var sgResult = StrokesGainedPuttingService.Calculate(puttHoles, flightBaseline);
                sgPuttingTotal = Math.Round(sgResult.TotalStrokesGained, 2);
                sgPuttingPerHole = Math.Round(sgResult.PerHoleAverage, 3);
            }

            var fwHoles = allHoles.Where(h => h.FairwayHit.HasValue).ToList();
            double? firPct = fwHoles.Count > 0 ? Math.Round(100.0 * fwHoles.Count(h => h.FairwayHit == true) / fwHoles.Count, 1) : null;

            var girHoles = allHoles.Where(h => h.Gir.HasValue).ToList();
            double? girPct = girHoles.Count > 0 ? Math.Round(100.0 * girHoles.Count(h => h.Gir == true) / girHoles.Count, 1) : null;

            // Awards & Match Play
            par3SkinsByPlayer.TryGetValue(player.Id, out var skins);
            ctpByPlayer.TryGetValue(player.Id, out var ctp);
            mpByPlayer.TryGetValue(player.Id, out var mp);
            var mpTotal = mp.Wins + mp.Halves + mp.Losses;
            double? mpWinPct = mpTotal > 0 ? Math.Round(100.0 * (mp.Wins + 0.5 * mp.Halves) / mpTotal, 1) : null;

            // Direct Head-to-Head vs target player
            HeadToHeadComparisonDto? h2h = null;
            if (!isTarget)
            {
                h2h = ComputeHeadToHead(request.PlayerId, player.Id, scoredByRoundAndPlayer, mpH2hByOpponent);
                if (h2h.SharedRoundsCount > 0)
                {
                    totalOpponentsFaced++;
                    overallH2hGrossWins += h2h.GrossWins;
                    overallH2hGrossLosses += h2h.GrossLosses;
                    overallH2hGrossTies += h2h.GrossTies;
                    overallH2hNetWins += h2h.NetWins;
                    overallH2hNetLosses += h2h.NetLosses;
                    overallH2hNetTies += h2h.NetTies;
                    overallH2hPtsWins += h2h.NetPointsWins;
                    overallH2hPtsLosses += h2h.NetPointsLosses;
                    overallH2hPtsTies += h2h.NetPointsTies;
                }
            }

            rows.Add(new PlayerComparisonRowDto(
                player.Id,
                player.FullName,
                flightId,
                flightName,
                player.IsActive,
                player.IsSubstitute,
                isTarget,
                currentHi,
                nineHoleHi,
                hiTrend,
                bestHi,
                worstHi,
                roundsPlayed,
                roundsFinalized,
                roundsSkipped,
                totalHoles,
                grossValues.Count > 0 ? Math.Round(grossValues.Average(), 1) : null,
                netValues.Count > 0 ? Math.Round(netValues.Average(), 1) : null,
                scoreToParValues.Count > 0 ? Math.Round(scoreToParValues.Average(), 1) : null,
                grossPtsValues.Count > 0 ? Math.Round(grossPtsValues.Average(), 1) : null,
                netPtsValues.Count > 0 ? Math.Round(netPtsValues.Average(), 1) : null,
                (int)grossPtsValues.Sum(),
                (int)netPtsValues.Sum(),
                diffs.Count > 0 ? Math.Round(diffs.Average(), 1) : null,
                scored.Count > 0 ? scored.Min(p => p.TotalGrossStrokes) : null,
                scored.Count > 0 ? scored.Max(p => p.TotalGrossStrokes) : null,
                netValues.Count > 0 ? scored.Where(p => p.TotalNetStrokes.HasValue).Min(p => p.TotalNetStrokes) : null,
                netValues.Count > 0 ? scored.Where(p => p.TotalNetStrokes.HasValue).Max(p => p.TotalNetStrokes) : null,
                netPtsValues.Count > 0 ? scored.Where(p => p.TotalNetStablefordPoints.HasValue).Max(p => p.TotalNetStablefordPoints) : null,
                netPtsValues.Count > 0 ? scored.Where(p => p.TotalNetStablefordPoints.HasValue).Min(p => p.TotalNetStablefordPoints) : null,
                grossPtsValues.Count > 0 ? scored.Where(p => p.TotalGrossStablefordPoints.HasValue).Max(p => p.TotalGrossStablefordPoints) : null,
                diffs.Count > 0 ? diffs.Min() : null,
                ComputeStdDev(grossValues),
                ComputeStdDev(netValues),
                ComputeStdDev(netPtsValues),
                recentAvgGross,
                recentAvgNet,
                recentAvgNetPts,
                eagles,
                birdies,
                pars,
                bogeys,
                dblPlus,
                birdieOrBetterPct,
                parOrBetterPct,
                bogeyPct,
                doubleOrWorsePct,
                maxScoreHoles,
                par3Avg,
                par4Avg,
                par5Avg,
                frontNineAvg,
                backNineAvg,
                puttHoles.Count,
                avgPutts,
                onePuttPct,
                threePuttPct,
                sgPuttingTotal,
                sgPuttingPerHole,
                fwHoles.Count,
                firPct,
                girHoles.Count,
                girPct,
                skins.Won,
                skins.Value,
                ctp,
                mp.Wins,
                mp.Halves,
                mp.Losses,
                mp.Points,
                mpWinPct,
                h2h));
        }

        var targetRow = rows.First(r => r.IsTargetPlayer);

        // ── Benchmarks & Rankings ─────────────────────────────────────────────
        var benchmarks = BuildBenchmarks(targetRow, rows);

        // ── Hole-by-Hole Comparisons vs League & Flight ───────────────────────
        var holeComparisons = BuildHoleComparisons(
            request.PlayerId,
            targetRow.FlightId,
            scoredPeriodParticipants,
            roundsById,
            coursesById);

        var orderedRows = rows
            .OrderByDescending(r => r.IsTargetPlayer)
            .ThenByDescending(r => r.RoundsFinalized > 0)
            .ThenBy(r => r.AverageNetStrokes ?? double.MaxValue)
            .ThenBy(r => r.PlayerName, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var dto = new PlayerLeagueComparisonDto(
            targetRow.PlayerId,
            targetRow.PlayerName,
            targetRow.FlightId,
            targetRow.FlightName,
            request.SeasonId,
            request.HalfId,
            rows.Count,
            rows.Count(r => r.RoundsFinalized > 0),
            totalOpponentsFaced,
            overallH2hGrossWins,
            overallH2hGrossLosses,
            overallH2hGrossTies,
            overallH2hNetWins,
            overallH2hNetLosses,
            overallH2hNetTies,
            overallH2hPtsWins,
            overallH2hPtsLosses,
            overallH2hPtsTies,
            targetRow,
            benchmarks,
            orderedRows,
            holeComparisons);

        return Result<PlayerLeagueComparisonDto>.Ok(dto);
    }

    private static (int? FlightId, string? FlightName) ResolveFlight(Player player, int? halfId)
    {
        if (player.FlightMemberships is null || player.FlightMemberships.Count == 0)
            return (null, null);

        FlightMembership? membership = null;
        if (halfId is int hId)
        {
            membership = player.FlightMemberships
                .Where(fm => fm.HalfId == hId)
                .OrderByDescending(fm => fm.JoinedAt)
                .FirstOrDefault();
        }

        membership ??= player.FlightMemberships
            .Where(fm => fm.Season is not null && fm.Season.IsActive)
            .OrderByDescending(fm => fm.JoinedAt)
            .FirstOrDefault();

        membership ??= player.FlightMemberships
            .OrderByDescending(fm => fm.JoinedAt)
            .FirstOrDefault();

        if (membership is null)
            return (null, null);

        var label = membership.Season is not null && membership.Half is not null && membership.Flight is not null
            ? Format(membership.Season.Year, membership.Half.HalfNumber, membership.Flight.Name)
            : membership.Flight?.Name;

        return (membership.FlightId, label);
    }

    private static HeadToHeadComparisonDto ComputeHeadToHead(
        int targetPlayerId,
        int opponentPlayerId,
        Dictionary<int, Dictionary<int, RoundParticipant>> scoredByRoundAndPlayer,
        Dictionary<int, (int Wins, int Losses, int Halves, int PtsFor, int PtsAgainst)> mpH2hByOpponent)
    {
        int shared = 0;
        int grossWins = 0, grossLosses = 0, grossTies = 0;
        int netWins = 0, netLosses = 0, netTies = 0;
        int ptsWins = 0, ptsLosses = 0, ptsTies = 0;

        double grossDiffSum = 0;
        int grossDiffCount = 0;
        double netDiffSum = 0;
        int netDiffCount = 0;
        double ptsDiffSum = 0;
        int ptsDiffCount = 0;

        foreach (var byPlayer in scoredByRoundAndPlayer.Values)
        {
            if (!byPlayer.TryGetValue(targetPlayerId, out var tPart)) continue;
            if (!byPlayer.TryGetValue(opponentPlayerId, out var oPart)) continue;

            shared++;

            if (tPart.TotalGrossStrokes.HasValue && oPart.TotalGrossStrokes.HasValue)
            {
                var diff = tPart.TotalGrossStrokes.Value - oPart.TotalGrossStrokes.Value;
                grossDiffSum += diff;
                grossDiffCount++;
                if (diff < 0) grossWins++;
                else if (diff > 0) grossLosses++;
                else grossTies++;
            }

            if (tPart.TotalNetStrokes.HasValue && oPart.TotalNetStrokes.HasValue)
            {
                var diff = tPart.TotalNetStrokes.Value - oPart.TotalNetStrokes.Value;
                netDiffSum += diff;
                netDiffCount++;
                if (diff < 0) netWins++;
                else if (diff > 0) netLosses++;
                else netTies++;
            }

            if (tPart.TotalNetStablefordPoints.HasValue && oPart.TotalNetStablefordPoints.HasValue)
            {
                var diff = tPart.TotalNetStablefordPoints.Value - oPart.TotalNetStablefordPoints.Value;
                ptsDiffSum += diff;
                ptsDiffCount++;
                if (diff > 0) ptsWins++;
                else if (diff < 0) ptsLosses++;
                else ptsTies++;
            }
        }

        mpH2hByOpponent.TryGetValue(opponentPlayerId, out var mp);

        return new HeadToHeadComparisonDto(
            shared,
            grossWins, grossLosses, grossTies,
            netWins, netLosses, netTies,
            ptsWins, ptsLosses, ptsTies,
            grossDiffCount > 0 ? Math.Round(grossDiffSum / grossDiffCount, 2) : null,
            netDiffCount > 0 ? Math.Round(netDiffSum / netDiffCount, 2) : null,
            ptsDiffCount > 0 ? Math.Round(ptsDiffSum / ptsDiffCount, 2) : null,
            mp.Wins, mp.Losses, mp.Halves, mp.PtsFor, mp.PtsAgainst);
    }

    private static List<MetricBenchmarkDto> BuildBenchmarks(
        PlayerComparisonRowDto target,
        List<PlayerComparisonRowDto> allRows)
    {
        // Exclude substitutes from league benchmark pool unless the target themselves is a substitute.
        var pool = allRows
            .Where(r => !r.IsSubstitute || r.IsTargetPlayer)
            .ToList();

        var benchmarks = new List<MetricBenchmarkDto>();

        void Add(
            string key,
            string label,
            string category,
            string unit,
            bool lowerIsBetter,
            Func<PlayerComparisonRowDto, double?> selector,
            bool optional = false,
            int roundDigits = 1)
        {
            var ranked = pool
                .Select(r => (Row: r, Value: selector(r)))
                .Where(x => x.Value.HasValue)
                .Select(x => (x.Row, Value: x.Value!.Value))
                .ToList();

            if (optional && ranked.Count == 0)
                return;

            var playerVal = selector(target);
            double? leagueAvg = ranked.Count > 0 ? Math.Round(ranked.Average(x => x.Value), roundDigits) : null;
            double? leagueMedian = ranked.Count > 0 ? Math.Round(ComputeMedian(ranked.Select(x => x.Value)), roundDigits) : null;

            (PlayerComparisonRowDto Row, double Value)? bestEntry = ranked.Count > 0
                ? (lowerIsBetter
                    ? ranked.OrderBy(x => x.Value).ThenBy(x => x.Row.PlayerName).First()
                    : ranked.OrderByDescending(x => x.Value).ThenBy(x => x.Row.PlayerName).First())
                : null;

            int? leagueRank = null;
            double? leaguePercentile = null;
            if (playerVal.HasValue && ranked.Count > 0)
            {
                var pv = playerVal.Value;
                var strictlyBetter = lowerIsBetter
                    ? ranked.Count(x => x.Value < pv)
                    : ranked.Count(x => x.Value > pv);
                var strictlyWorse = lowerIsBetter
                    ? ranked.Count(x => x.Value > pv)
                    : ranked.Count(x => x.Value < pv);
                var tiedOthers = ranked.Count - strictlyBetter - strictlyWorse - 1;
                if (tiedOthers < 0) tiedOthers = 0;

                leagueRank = 1 + strictlyBetter;
                leaguePercentile = ranked.Count == 1
                    ? 100.0
                    : Math.Round(100.0 * (strictlyWorse + 0.5 * tiedOthers) / (ranked.Count - 1), 0);
            }

            double? flightAvg = null;
            int? flightRank = null;
            int flightCount = 0;
            if (target.FlightId is int tfid)
            {
                var flightRanked = ranked.Where(x => x.Row.FlightId == tfid).ToList();
                flightCount = flightRanked.Count;
                if (flightCount > 0)
                {
                    flightAvg = Math.Round(flightRanked.Average(x => x.Value), roundDigits);
                    if (playerVal.HasValue)
                    {
                        var pv = playerVal.Value;
                        var betterInFlight = lowerIsBetter
                            ? flightRanked.Count(x => x.Value < pv)
                            : flightRanked.Count(x => x.Value > pv);
                        flightRank = 1 + betterInFlight;
                    }
                }
            }

            benchmarks.Add(new MetricBenchmarkDto(
                key,
                label,
                category,
                unit,
                lowerIsBetter,
                playerVal.HasValue ? Math.Round(playerVal.Value, roundDigits) : null,
                leagueAvg,
                leagueMedian,
                bestEntry.HasValue ? Math.Round(bestEntry.Value.Value, roundDigits) : null,
                bestEntry?.Row.PlayerName,
                bestEntry?.Row.PlayerId,
                flightAvg,
                leagueRank,
                ranked.Count,
                leaguePercentile,
                flightRank,
                flightCount));
        }

        // Handicap
        Add("currentHandicap", "18-Hole Handicap", "Handicap", "", true, r => r.CurrentHandicap, roundDigits: 1);

        // Scoring
        Add("averageGrossStrokes", "Avg Gross Strokes", "Scoring", "strokes", true, r => r.AverageGrossStrokes, roundDigits: 1);
        Add("averageNetStrokes", "Avg Net Strokes", "Scoring", "strokes", true, r => r.AverageNetStrokes, roundDigits: 1);
        Add("averageScoreToPar", "Avg Score to Par", "Scoring", "toPar", true, r => r.AverageScoreToPar, roundDigits: 1);
        Add("averageDifferential", "Avg Differential", "Scoring", "", true, r => r.AverageDifferential, roundDigits: 1);
        Add("bestGrossStrokes", "Best Gross Round", "Scoring", "strokes", true, r => r.BestGrossStrokes, roundDigits: 0);

        // Stableford
        Add("averageNetStablefordPoints", "Avg Net Stableford Pts", "Stableford", "pts", false, r => r.AverageNetStablefordPoints, roundDigits: 1);
        Add("averageGrossStablefordPoints", "Avg Gross Stableford Pts", "Stableford", "pts", false, r => r.AverageGrossStablefordPoints, roundDigits: 1);
        Add("bestNetStablefordPoints", "Best Net Stableford Pts", "Stableford", "pts", false, r => r.BestNetStablefordPoints, roundDigits: 0);

        // Consistency & Form
        Add("grossStdDev", "Gross Consistency (Std Dev)", "Consistency", "strokes", true, r => r.GrossStdDev, roundDigits: 2);
        Add("recentAverageNet", "Recent 5 Avg Net", "Consistency", "strokes", true, r => r.RecentAverageNet, roundDigits: 1);

        // Hole Performance
        Add("parOrBetterPct", "Par or Better %", "Hole Performance", "%", false, r => r.ParOrBetterPct, roundDigits: 1);
        Add("birdieOrBetterPct", "Birdie or Better %", "Hole Performance", "%", false, r => r.BirdieOrBetterPct, roundDigits: 1);
        Add("par3Average", "Par 3 Average", "Hole Performance", "strokes", true, r => r.Par3Average, roundDigits: 2);
        Add("par4Average", "Par 4 Average", "Hole Performance", "strokes", true, r => r.Par4Average, roundDigits: 2);
        Add("par5Average", "Par 5 Average", "Hole Performance", "strokes", true, r => r.Par5Average, roundDigits: 2);

        // Short Game & Tee (optional — only shown when recorded in league)
        Add("averagePuttsPerHole", "Avg Putts / Hole", "Short Game & Tee", "", true, r => r.AveragePuttsPerHole, optional: true, roundDigits: 2);
        Add("strokesGainedPuttingPerHole", "SG Putting / Hole", "Short Game & Tee", "sg", false, r => r.StrokesGainedPuttingPerHole, optional: true, roundDigits: 3);
        Add("fairwaysHitPct", "Fairways Hit (FIR %)", "Short Game & Tee", "%", false, r => r.FairwaysHitPct, optional: true, roundDigits: 1);
        Add("girPct", "Greens in Reg (GIR %)", "Short Game & Tee", "%", false, r => r.GirPct, optional: true, roundDigits: 1);

        // Competitions (optional — only shown when any player has data)
        Add("par3SkinValue", "Par-3 Skin Value", "Competitions", "count", false, r => r.Par3SkinValue > 0 ? r.Par3SkinValue : (double?)null, optional: true, roundDigits: 0);
        Add("ctpWins", "Closest-to-Pin Wins", "Competitions", "count", false, r => r.CtpWins > 0 ? r.CtpWins : (double?)null, optional: true, roundDigits: 0);
        Add("matchPlayWinPct", "Match Play Win %", "Competitions", "%", false, r => r.MatchPlayWinPct, optional: true, roundDigits: 1);

        return benchmarks;
    }

    private static List<HoleLeagueComparisonDto> BuildHoleComparisons(
        int targetPlayerId,
        int? targetFlightId,
        List<RoundParticipant> scoredParticipants,
        Dictionary<int, Round> roundsById,
        Dictionary<int, Course> coursesById)
    {
        var entries = new List<(int CourseId, string CourseName, int PlayerId, int? FlightId, bool IsSub, HoleScore Hole)>();

        foreach (var p in scoredParticipants)
        {
            if (!roundsById.TryGetValue(p.RoundId, out var round)) continue;
            var courseName = coursesById.TryGetValue(round.CourseId, out var c)
                ? c.Name
                : round.Course?.Name ?? string.Empty;

            foreach (var h in p.HoleScores)
                entries.Add((round.CourseId, courseName, p.PlayerId, p.FlightId, p.IsSubstitute, h));
        }

        return entries
            .GroupBy(e => (e.CourseId, e.CourseName, e.Hole.HoleNumber))
            .Select(g =>
            {
                var firstHole = g.First().Hole;
                var leagueEntries = g.Where(e => !e.IsSub || e.PlayerId == targetPlayerId).ToList();
                var targetEntries = g.Where(e => e.PlayerId == targetPlayerId).ToList();
                var flightEntries = targetFlightId is int fid
                    ? leagueEntries.Where(e => e.FlightId == fid).ToList()
                    : [];

                var playerAvgsOnHole = leagueEntries
                    .GroupBy(e => e.PlayerId)
                    .Select(pg => (PlayerId: pg.Key, AvgGross: pg.Average(x => x.Hole.GrossStrokes)))
                    .ToList();

                int? playerGrossRank = null;
                if (targetEntries.Count > 0)
                {
                    var targetAvg = targetEntries.Average(x => x.Hole.GrossStrokes);
                    playerGrossRank = 1 + playerAvgsOnHole.Count(x => x.AvgGross < targetAvg - 1e-9);
                }

                return new HoleLeagueComparisonDto(
                    g.Key.CourseId,
                    g.Key.CourseName,
                    g.Key.HoleNumber,
                    firstHole.Par,
                    firstHole.StrokeIndex,
                    targetEntries.Count,
                    targetEntries.Count > 0 ? Math.Round(targetEntries.Average(x => x.Hole.GrossStrokes), 2) : null,
                    targetEntries.Count > 0 ? Math.Round(targetEntries.Average(x => x.Hole.NetStrokes), 2) : null,
                    targetEntries.Count > 0 ? Math.Round(targetEntries.Average(x => x.Hole.GrossStrokes - x.Hole.Par), 2) : null,
                    targetEntries.Count > 0 ? Math.Round(targetEntries.Average(x => x.Hole.NetStablefordPoints), 2) : null,
                    targetEntries.Count > 0 ? targetEntries.Min(x => x.Hole.GrossStrokes) : null,
                    targetEntries.Count > 0 ? targetEntries.Max(x => x.Hole.GrossStrokes) : null,
                    leagueEntries.Count > 0 ? Math.Round(leagueEntries.Average(x => x.Hole.GrossStrokes), 2) : null,
                    leagueEntries.Count > 0 ? Math.Round(leagueEntries.Average(x => x.Hole.NetStrokes), 2) : null,
                    leagueEntries.Count > 0 ? Math.Round(leagueEntries.Average(x => x.Hole.GrossStrokes - x.Hole.Par), 2) : null,
                    leagueEntries.Count,
                    flightEntries.Count > 0 ? Math.Round(flightEntries.Average(x => x.Hole.GrossStrokes), 2) : null,
                    flightEntries.Count > 0 ? Math.Round(flightEntries.Average(x => x.Hole.NetStrokes), 2) : null,
                    flightEntries.Count > 0 ? Math.Round(flightEntries.Average(x => x.Hole.GrossStrokes - x.Hole.Par), 2) : null,
                    playerGrossRank,
                    playerAvgsOnHole.Count);
            })
            .OrderBy(h => h.CourseName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(h => h.HoleNumber)
            .ToList();
    }

    private static double? ComputeStdDev(List<double> values)
    {
        if (values.Count < 2) return null;
        var avg = values.Average();
        var sumSq = values.Sum(v => (v - avg) * (v - avg));
        return Math.Round(Math.Sqrt(sumSq / values.Count), 2);
    }

    private static double ComputeMedian(IEnumerable<double> values)
    {
        var sorted = values.OrderBy(v => v).ToList();
        var mid = sorted.Count / 2;
        return sorted.Count % 2 == 1
            ? sorted[mid]
            : (sorted[mid - 1] + sorted[mid]) / 2.0;
    }

    private static void RecordMatchPlay(
        Dictionary<int, (int Wins, int Halves, int Losses, int Points)> map,
        int playerId,
        int myPts,
        int oppPts)
    {
        map.TryGetValue(playerId, out var curr);
        map[playerId] = (
            curr.Wins + (myPts > oppPts ? 1 : 0),
            curr.Halves + (myPts == oppPts ? 1 : 0),
            curr.Losses + (myPts < oppPts ? 1 : 0),
            curr.Points + myPts);
    }

    private static void RecordMatchPlayH2h(
        Dictionary<int, (int Wins, int Losses, int Halves, int PtsFor, int PtsAgainst)> map,
        int opponentId,
        int targetPts,
        int oppPts)
    {
        map.TryGetValue(opponentId, out var curr);
        map[opponentId] = (
            curr.Wins + (targetPts > oppPts ? 1 : 0),
            curr.Losses + (targetPts < oppPts ? 1 : 0),
            curr.Halves + (targetPts == oppPts ? 1 : 0),
            curr.PtsFor + targetPts,
            curr.PtsAgainst + oppPts);
    }

    private static (List<(int PlayerId, int SkinsWon, int SkinValue)> Totals, int EndingCarryover) CalculatePar3Skins(
        List<(RoundParticipant Participant, List<HoleScore> HoleScores)> participantScores,
        IReadOnlyDictionary<int, bool> par3OptIns,
        int incomingCarryover)
    {
        var par3Entries = participantScores
            .SelectMany(ps => ps.HoleScores
                .Where(h => h.Par == 3)
                .Select(h => new
                {
                    ps.Participant.PlayerId,
                    h.HoleNumber,
                    h.GrossStrokes,
                }))
            .ToList();

        if (par3Entries.Count == 0)
            return ([], incomingCarryover);

        var holesPlayed = par3Entries.Select(x => x.HoleNumber).Distinct().OrderBy(h => h).ToList();
        var playerTotals = new Dictionary<int, (int Count, int Value)>();
        int carryover = incomingCarryover;

        bool IsOptedIn(int playerId) => !par3OptIns.TryGetValue(playerId, out var optIn) || optIn;

        foreach (var holeNumber in holesPlayed)
        {
            var eligibleScores = par3Entries
                .Where(x => x.HoleNumber == holeNumber && IsOptedIn(x.PlayerId))
                .ToList();

            if (eligibleScores.Count == 0)
            {
                carryover += 1;
                continue;
            }

            var minScore = eligibleScores.Min(x => x.GrossStrokes);
            var winners = eligibleScores.Where(x => x.GrossStrokes == minScore).ToList();
            int skinValue = 1 + carryover;

            if (winners.Count == 1)
            {
                var w = winners[0];
                if (!playerTotals.TryGetValue(w.PlayerId, out var pt))
                    playerTotals[w.PlayerId] = (1, skinValue);
                else
                    playerTotals[w.PlayerId] = (pt.Count + 1, pt.Value + skinValue);
                carryover = 0;
            }
            else
            {
                carryover += 1;
            }
        }

        var resultList = playerTotals
            .Select(kv => (kv.Key, kv.Value.Count, kv.Value.Value))
            .ToList();

        return (resultList, carryover);
    }
}

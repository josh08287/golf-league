using GolfLeague.Application.Common;
using GolfLeague.Application.Handicaps;
using GolfLeague.Application.Interfaces;
using GolfLeague.Domain.Enums;
using GolfLeague.Domain.Interfaces;
using MediatR;
using static GolfLeague.Application.Common.FlightDisplayName;

namespace GolfLeague.Application.Players.Queries;

// ── DTOs ─────────────────────────────────────────────────────────────────────

public sealed record PlayerHoleScoreHistoryItemDto(
    int HoleNumber,
    int Par,
    int StrokeIndex,
    int GrossStrokes,
    int HandicapStrokes,
    int NetStrokes,
    int GrossToPar,
    int NetToPar,
    int GrossStablefordPoints,
    int NetStablefordPoints,
    bool IsMaxScore,
    int? Putts,
    double? FirstPuttDistanceFeet,
    bool? FairwayHit,
    bool? Gir);

public sealed record PlayerRoundScoreHistoryDto(
    int RoundId,
    DateOnly RoundDate,
    int WeekNumber,
    int SeasonId,
    string SeasonName,
    int? HalfId,
    string? HalfName,
    int CourseId,
    string CourseName,
    double CourseRating,
    int SlopeRating,
    NineHoleSide NineHoleSide,
    RoundType RoundType,
    RoundStatus Status,
    string? FlightName,
    double HandicapIndexAtTime,
    int CourseHandicap,
    int? TotalPar,
    int? TotalGrossStrokes,
    int? TotalNetStrokes,
    int? GrossToPar,
    int? NetToPar,
    int? TotalGrossStablefordPoints,
    int? TotalNetStablefordPoints,
    double? ScoreDifferential,
    int? TotalPutts,
    int HolesWithPutts,
    int? FairwaysHit,
    int FairwaysAttempted,
    int? GreensInRegulation,
    int GirAttempted,
    int EagleOrBetterCount,
    int BirdieCount,
    int ParCount,
    int BogeyCount,
    int DoubleBogeyOrWorseCount,
    bool IsWithdrawn,
    bool SkippedWeek,
    bool IsSubstitute,
    List<PlayerHoleScoreHistoryItemDto> Holes);

public sealed record PlayerHoleRoundEntryDto(
    int RoundId,
    DateOnly RoundDate,
    int WeekNumber,
    int GrossStrokes,
    int NetStrokes,
    int HandicapStrokes,
    int GrossToPar,
    int NetStablefordPoints,
    int? Putts,
    bool? FairwayHit,
    bool? Gir,
    bool IsMaxScore);

public sealed record PlayerHoleCareerSummaryDto(
    int CourseId,
    string CourseName,
    int HoleNumber,
    int Par,
    int StrokeIndex,
    int TimesPlayed,
    double AverageGrossStrokes,
    double AverageNetStrokes,
    double AverageScoreToPar,
    double AverageNetStablefordPoints,
    int BestGross,
    int WorstGross,
    int EagleOrBetterCount,
    int BirdieCount,
    int ParCount,
    int BogeyCount,
    int DoubleBogeyOrWorseCount,
    double? AveragePutts,
    double? FairwayHitPct,
    double? GirPct,
    List<PlayerHoleRoundEntryDto> History);

public sealed record ScoreHistoryFilterOptionDto(int Id, string Name);

public sealed record PlayerScoreHistoryDto(
    int PlayerId,
    string PlayerName,
    int TotalRounds,
    int FinalizedScoredRounds,
    List<ScoreHistoryFilterOptionDto> AvailableSeasons,
    List<ScoreHistoryFilterOptionDto> AvailableCourses,
    List<PlayerRoundScoreHistoryDto> Rounds,
    List<PlayerHoleCareerSummaryDto> HoleSummaries);

// ── Query + Handler ──────────────────────────────────────────────────────────

public sealed record GetPlayerScoreHistoryQuery(
    int PlayerId,
    int? SeasonId = null,
    int? HalfId = null,
    int? CourseId = null) : IRequest<Result<PlayerScoreHistoryDto>>;

public sealed class GetPlayerScoreHistoryQueryHandler
    : IRequestHandler<GetPlayerScoreHistoryQuery, Result<PlayerScoreHistoryDto>>
{
    private readonly IPlayerRepository _playerRepository;
    private readonly IRoundRepository _roundRepository;
    private readonly HandicapRecalculationService _handicapCalc;
    private readonly ILeagueContext _leagueContext;

    public GetPlayerScoreHistoryQueryHandler(
        IPlayerRepository playerRepository,
        IRoundRepository roundRepository,
        HandicapRecalculationService handicapCalc,
        ILeagueContext leagueContext)
    {
        _playerRepository = playerRepository;
        _roundRepository = roundRepository;
        _handicapCalc = handicapCalc;
        _leagueContext = leagueContext;
    }

    public async Task<Result<PlayerScoreHistoryDto>> Handle(
        GetPlayerScoreHistoryQuery request,
        CancellationToken cancellationToken)
    {
        var player = await _playerRepository.GetByIdAsync(request.PlayerId, cancellationToken);
        if (player is null
            || (_leagueContext.IsSet && _leagueContext.LeagueId is int lid && player.LeagueId != lid))
        {
            return Result<PlayerScoreHistoryDto>.Fail($"Player with ID {request.PlayerId} not found.");
        }

        var allParticipants = await _roundRepository.GetParticipantsAsyncByPlayer(
            request.PlayerId, cancellationToken) ?? [];

        var settings = await _handicapCalc.LoadSettingsAsync(
            _leagueContext.LeagueId ?? player.LeagueId, cancellationToken);

        // Populate filter dropdown options from the player's entire history before filtering.
        var availableSeasons = allParticipants
            .Where(rp => rp.Round is not null)
            .GroupBy(rp => rp.Round.SeasonId)
            .Select(g =>
            {
                var first = g.First().Round;
                var name = first.Season?.Name ?? $"Season {g.Key}";
                var year = first.Season?.Year ?? 0;
                return (Id: g.Key, Name: name, Year: year);
            })
            .OrderByDescending(s => s.Year)
            .ThenByDescending(s => s.Id)
            .Select(s => new ScoreHistoryFilterOptionDto(s.Id, s.Name))
            .ToList();

        var availableCourses = allParticipants
            .Where(rp => rp.Round?.Course is not null)
            .GroupBy(rp => rp.Round.CourseId)
            .Select(g => new ScoreHistoryFilterOptionDto(g.Key, g.First().Round.Course.Name))
            .OrderBy(c => c.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var filtered = allParticipants
            .Where(rp => rp.Round is not null)
            .Where(rp => !request.SeasonId.HasValue || rp.Round.SeasonId == request.SeasonId.Value)
            .Where(rp => !request.HalfId.HasValue || rp.Round.HalfId == request.HalfId.Value)
            .Where(rp => !request.CourseId.HasValue || rp.Round.CourseId == request.CourseId.Value)
            .OrderByDescending(rp => rp.Round.RoundDate)
            .ThenByDescending(rp => rp.Round.Id)
            .ToList();

        var roundDtos = new List<PlayerRoundScoreHistoryDto>(filtered.Count);

        foreach (var rp in filtered)
        {
            var round = rp.Round;
            var course = round.Course;
            var orderedHoles = (rp.HoleScores ?? [])
                .OrderBy(h => h.HoleNumber)
                .Select(h => new PlayerHoleScoreHistoryItemDto(
                    h.HoleNumber,
                    h.Par,
                    h.StrokeIndex,
                    h.GrossStrokes,
                    h.HandicapStrokes,
                    h.NetStrokes,
                    h.GrossStrokes - h.Par,
                    h.NetStrokes - h.Par,
                    h.GrossStablefordPoints,
                    h.NetStablefordPoints,
                    h.IsMaxScore,
                    h.Putts,
                    h.FirstPuttDistanceFeet,
                    h.FairwayHit,
                    h.Gir))
                .ToList();

            double? scoreDifferential = null;
            if (!rp.SkippedWeek && rp.TotalGrossStrokes.HasValue && course is not null)
            {
                var fullPar = course.Holes.Count > 0
                    ? course.Holes.Sum(h => h.Par)
                    : orderedHoles.Sum(h => h.Par);

                if (fullPar > 0)
                {
                    var roundInput = new HandicapRoundInput(
                        rp.TotalGrossStrokes.Value,
                        course.CourseRating,
                        course.SlopeRating,
                        fullPar,
                        IsEighteenHoles: round.NineHoleSide == NineHoleSide.NotApplicable);

                    scoreDifferential = Math.Round(
                        _handicapCalc.ComputeDifferential(roundInput, settings),
                        1, MidpointRounding.ToEven);
                }
            }

            int? totalPar = orderedHoles.Count > 0 ? orderedHoles.Sum(h => h.Par) : null;
            int? grossToPar = rp.TotalGrossStrokes.HasValue && totalPar.HasValue
                ? rp.TotalGrossStrokes.Value - totalPar.Value
                : null;
            int? netToPar = rp.TotalNetStrokes.HasValue && totalPar.HasValue
                ? rp.TotalNetStrokes.Value - totalPar.Value
                : null;

            var puttHoles = orderedHoles.Where(h => h.Putts.HasValue).ToList();
            var fwHoles = orderedHoles.Where(h => h.FairwayHit.HasValue).ToList();
            var girHoles = orderedHoles.Where(h => h.Gir.HasValue).ToList();

            string? flightName = null;
            if (rp.Flight is not null)
            {
                flightName = round.Season is not null && round.Half is not null
                    ? Format(round.Season.Year, round.Half.HalfNumber, rp.Flight.Name)
                    : rp.Flight.Name;
            }

            roundDtos.Add(new PlayerRoundScoreHistoryDto(
                round.Id,
                round.RoundDate,
                round.WeekNumber,
                round.SeasonId,
                round.Season?.Name ?? string.Empty,
                round.HalfId,
                round.Half?.Name,
                round.CourseId,
                course?.Name ?? string.Empty,
                course?.CourseRating ?? 0,
                course?.SlopeRating ?? 0,
                round.NineHoleSide,
                round.RoundType,
                round.Status,
                flightName,
                rp.HandicapIndex,
                rp.CourseHandicap,
                totalPar,
                rp.TotalGrossStrokes,
                rp.TotalNetStrokes,
                grossToPar,
                netToPar,
                rp.TotalGrossStablefordPoints,
                rp.TotalNetStablefordPoints,
                scoreDifferential,
                puttHoles.Count > 0 ? puttHoles.Sum(h => h.Putts!.Value) : null,
                puttHoles.Count,
                fwHoles.Count > 0 ? fwHoles.Count(h => h.FairwayHit == true) : null,
                fwHoles.Count,
                girHoles.Count > 0 ? girHoles.Count(h => h.Gir == true) : null,
                girHoles.Count,
                orderedHoles.Count(h => h.GrossStrokes <= h.Par - 2),
                orderedHoles.Count(h => h.GrossStrokes == h.Par - 1),
                orderedHoles.Count(h => h.GrossStrokes == h.Par),
                orderedHoles.Count(h => h.GrossStrokes == h.Par + 1),
                orderedHoles.Count(h => h.GrossStrokes >= h.Par + 2),
                rp.IsWithdrawn,
                rp.SkippedWeek,
                rp.IsSubstitute,
                orderedHoles));
        }

        // Per-hole career summaries across finalized, non-withdrawn, non-skipped rounds
        var finalizedScored = roundDtos
            .Where(r => r.Status == RoundStatus.Finalized && !r.IsWithdrawn && !r.SkippedWeek && r.Holes.Count > 0)
            .ToList();

        var holeSummaries = finalizedScored
            .SelectMany(r => r.Holes.Select(h => (Round: r, Hole: h)))
            .GroupBy(x => (x.Round.CourseId, x.Round.CourseName, x.Hole.HoleNumber))
            .Select(g =>
            {
                var items = g.OrderByDescending(x => x.Round.RoundDate).ThenByDescending(x => x.Round.RoundId).ToList();
                var first = items[0].Hole;
                var puttItems = items.Where(x => x.Hole.Putts.HasValue).ToList();
                var fwItems = items.Where(x => x.Hole.FairwayHit.HasValue).ToList();
                var girItems = items.Where(x => x.Hole.Gir.HasValue).ToList();

                var history = items
                    .Select(x => new PlayerHoleRoundEntryDto(
                        x.Round.RoundId,
                        x.Round.RoundDate,
                        x.Round.WeekNumber,
                        x.Hole.GrossStrokes,
                        x.Hole.NetStrokes,
                        x.Hole.HandicapStrokes,
                        x.Hole.GrossToPar,
                        x.Hole.NetStablefordPoints,
                        x.Hole.Putts,
                        x.Hole.FairwayHit,
                        x.Hole.Gir,
                        x.Hole.IsMaxScore))
                    .ToList();

                return new PlayerHoleCareerSummaryDto(
                    g.Key.CourseId,
                    g.Key.CourseName,
                    g.Key.HoleNumber,
                    first.Par,
                    first.StrokeIndex,
                    items.Count,
                    Math.Round(items.Average(x => x.Hole.GrossStrokes), 2),
                    Math.Round(items.Average(x => x.Hole.NetStrokes), 2),
                    Math.Round(items.Average(x => x.Hole.GrossToPar), 2),
                    Math.Round(items.Average(x => x.Hole.NetStablefordPoints), 2),
                    items.Min(x => x.Hole.GrossStrokes),
                    items.Max(x => x.Hole.GrossStrokes),
                    items.Count(x => x.Hole.GrossStrokes <= x.Hole.Par - 2),
                    items.Count(x => x.Hole.GrossStrokes == x.Hole.Par - 1),
                    items.Count(x => x.Hole.GrossStrokes == x.Hole.Par),
                    items.Count(x => x.Hole.GrossStrokes == x.Hole.Par + 1),
                    items.Count(x => x.Hole.GrossStrokes >= x.Hole.Par + 2),
                    puttItems.Count > 0 ? Math.Round(puttItems.Average(x => x.Hole.Putts!.Value), 2) : null,
                    fwItems.Count > 0 ? Math.Round(100.0 * fwItems.Count(x => x.Hole.FairwayHit == true) / fwItems.Count, 1) : null,
                    girItems.Count > 0 ? Math.Round(100.0 * girItems.Count(x => x.Hole.Gir == true) / girItems.Count, 1) : null,
                    history);
            })
            .OrderBy(h => h.CourseName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(h => h.HoleNumber)
            .ToList();

        var dto = new PlayerScoreHistoryDto(
            player.Id,
            player.FullName,
            roundDtos.Count,
            finalizedScored.Count,
            availableSeasons,
            availableCourses,
            roundDtos,
            holeSummaries);

        return Result<PlayerScoreHistoryDto>.Ok(dto);
    }
}

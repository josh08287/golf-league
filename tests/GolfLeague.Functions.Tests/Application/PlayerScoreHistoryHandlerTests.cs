using FluentAssertions;
using GolfLeague.Application.Handicaps;
using GolfLeague.Application.Interfaces;
using GolfLeague.Application.Players.Queries;
using GolfLeague.Domain.Entities;
using GolfLeague.Domain.Enums;
using GolfLeague.Domain.Interfaces;
using GolfLeague.Domain.Services;
using Moq;
using Xunit;

namespace GolfLeague.Tests.Application;

public class PlayerScoreHistoryHandlerTests
{
    private readonly Mock<IPlayerRepository> _playerRepo = new();
    private readonly Mock<IRoundRepository> _roundRepo = new();
    private readonly Mock<ILeagueSettingRepository> _leagueSettingRepo = new();
    private readonly Mock<IHandicapFormulaEvaluator> _formulaEvaluator = new();
    private readonly Mock<ILeagueContext> _leagueContext = new();
    private readonly GetPlayerScoreHistoryQueryHandler _handler;

    public PlayerScoreHistoryHandlerTests()
    {
        _leagueContext.Setup(c => c.LeagueId).Returns(1);
        _leagueContext.Setup(c => c.IsSet).Returns(true);
        _leagueSettingRepo.Setup(r => r.GetAllAsync(It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<LeagueSetting>());

        var handicapCalc = new HandicapRecalculationService(_leagueSettingRepo.Object, _formulaEvaluator.Object);
        _handler = new GetPlayerScoreHistoryQueryHandler(
            _playerRepo.Object,
            _roundRepo.Object,
            handicapCalc,
            _leagueContext.Object);
    }

    [Fact]
    public async Task Handle_WhenPlayerNotFoundOrWrongLeague_ReturnsFail()
    {
        _playerRepo.Setup(r => r.GetByIdAsync(10, default)).ReturnsAsync((Player?)null);
        var missing = await _handler.Handle(new GetPlayerScoreHistoryQuery(10), default);
        missing.IsSuccess.Should().BeFalse();

        // Cross-league player must also be rejected when league context is set
        _playerRepo.Setup(r => r.GetByIdAsync(11, default))
            .ReturnsAsync(new Player { Id = 11, FirstName = "Other", LastName = "League", LeagueId = 2 });
        var crossLeague = await _handler.Handle(new GetPlayerScoreHistoryQuery(11), default);
        crossLeague.IsSuccess.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_ReturnsOrderedRounds_HoleByHoleScorecards_AndCareerHoleSummaries()
    {
        var player = new Player { Id = 1, FirstName = "Alice", LastName = "Smith", LeagueId = 1 };
        var season2025 = new Season { Id = 1, Name = "2025 Season", Year = 2025 };
        var season2026 = new Season { Id = 2, Name = "2026 Season", Year = 2026 };
        var half1 = new SeasonHalf { Id = 10, SeasonId = 2, HalfNumber = 1, Name = "First Half" };
        var flightA = new Flight { Id = 5, Name = "A" };

        var course1 = new Course
        {
            Id = 1, Name = "Oak Ridge", CourseRating = 70.0, SlopeRating = 120,
            Holes = Enumerable.Range(1, 18).Select(n => new CourseHole { HoleNumber = n, Par = 4, StrokeIndex = n }).ToList(),
        };
        var course2 = new Course
        {
            Id = 2, Name = "Maple Links", CourseRating = 71.0, SlopeRating = 125,
            Holes = Enumerable.Range(1, 18).Select(n => new CourseHole { HoleNumber = n, Par = 4, StrokeIndex = n }).ToList(),
        };

        var r1 = new Round
        {
            Id = 100, SeasonId = 1, Season = season2025, CourseId = 2, Course = course2,
            WeekNumber = 1, RoundDate = new DateOnly(2025, 6, 1), Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front,
        };
        var r2 = new Round
        {
            Id = 101, SeasonId = 2, Season = season2026, HalfId = 10, Half = half1, CourseId = 1, Course = course1,
            WeekNumber = 1, RoundDate = new DateOnly(2026, 5, 1), Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front,
        };
        var r3 = new Round
        {
            Id = 102, SeasonId = 2, Season = season2026, HalfId = 10, Half = half1, CourseId = 1, Course = course1,
            WeekNumber = 2, RoundDate = new DateOnly(2026, 5, 8), Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front,
        };
        var r4Skipped = new Round
        {
            Id = 103, SeasonId = 2, Season = season2026, HalfId = 10, Half = half1, CourseId = 1, Course = course1,
            WeekNumber = 3, RoundDate = new DateOnly(2026, 5, 15), Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front,
        };

        var p1 = new RoundParticipant
        {
            Id = 1, RoundId = 100, Round = r1, PlayerId = 1, TotalGrossStrokes = 40, TotalNetStrokes = 36,
            TotalGrossStablefordPoints = 14, TotalNetStablefordPoints = 18,
            HoleScores = [new HoleScore { HoleNumber = 1, Par = 4, StrokeIndex = 1, GrossStrokes = 5, NetStrokes = 4, HandicapStrokes = 1, GrossStablefordPoints = 1, NetStablefordPoints = 2 }],
        };
        var p2 = new RoundParticipant
        {
            Id = 2, RoundId = 101, Round = r2, PlayerId = 1, Flight = flightA, HandicapIndex = 10.0, CourseHandicap = 5,
            TotalGrossStrokes = 8, TotalNetStrokes = 7, TotalGrossStablefordPoints = 4, TotalNetStablefordPoints = 5,
            HoleScores = [
                new HoleScore { HoleNumber = 2, Par = 4, StrokeIndex = 2, GrossStrokes = 5, NetStrokes = 5, HandicapStrokes = 0, GrossStablefordPoints = 1, NetStablefordPoints = 1, Putts = 2, FairwayHit = false, Gir = false },
                new HoleScore { HoleNumber = 1, Par = 4, StrokeIndex = 1, GrossStrokes = 3, NetStrokes = 2, HandicapStrokes = 1, GrossStablefordPoints = 3, NetStablefordPoints = 4, Putts = 1, FairwayHit = true, Gir = true },
            ],
        };
        var p3 = new RoundParticipant
        {
            Id = 3, RoundId = 102, Round = r3, PlayerId = 1, Flight = flightA, HandicapIndex = 9.5, CourseHandicap = 4,
            TotalGrossStrokes = 9, TotalNetStrokes = 8, TotalGrossStablefordPoints = 3, TotalNetStablefordPoints = 4,
            HoleScores = [
                new HoleScore { HoleNumber = 1, Par = 4, StrokeIndex = 1, GrossStrokes = 5, NetStrokes = 4, HandicapStrokes = 1, GrossStablefordPoints = 1, NetStablefordPoints = 2, Putts = 2, FairwayHit = true, Gir = false },
                new HoleScore { HoleNumber = 2, Par = 4, StrokeIndex = 2, GrossStrokes = 4, NetStrokes = 4, HandicapStrokes = 0, GrossStablefordPoints = 2, NetStablefordPoints = 2, Putts = 2, FairwayHit = true, Gir = true },
            ],
        };
        var p4Skipped = new RoundParticipant
        {
            Id = 4, RoundId = 103, Round = r4Skipped, PlayerId = 1, SkippedWeek = true,
        };

        _playerRepo.Setup(r => r.GetByIdAsync(1, default)).ReturnsAsync(player);
        _roundRepo.Setup(r => r.GetParticipantsAsyncByPlayer(1, default)).ReturnsAsync([p1, p2, p3, p4Skipped]);

        // Filter to Season 2026 only — AvailableSeasons & AvailableCourses should still list both seasons/courses
        var result = await _handler.Handle(new GetPlayerScoreHistoryQuery(1, SeasonId: 2), default);

        result.IsSuccess.Should().BeTrue();
        var dto = result.Value!;
        dto.AvailableSeasons.Should().HaveCount(2);
        dto.AvailableCourses.Should().HaveCount(2);

        dto.TotalRounds.Should().Be(3); // r2, r3, r4Skipped
        dto.FinalizedScoredRounds.Should().Be(2); // r2, r3
        dto.Rounds[0].RoundId.Should().Be(103); // newest first
        dto.Rounds[1].RoundId.Should().Be(102);
        dto.Rounds[2].RoundId.Should().Be(101);

        // Holes in r2 should be sorted ascending (Hole 1 then Hole 2)
        var r2Dto = dto.Rounds[2];
        r2Dto.Holes.Select(h => h.HoleNumber).Should().Equal(1, 2);
        r2Dto.TotalPar.Should().Be(8);
        r2Dto.GrossToPar.Should().Be(0);
        r2Dto.TotalPutts.Should().Be(3);
        r2Dto.FairwaysHit.Should().Be(1);
        r2Dto.FairwaysAttempted.Should().Be(2);
        r2Dto.GreensInRegulation.Should().Be(1);
        r2Dto.BirdieCount.Should().Be(1);
        r2Dto.BogeyCount.Should().Be(1);
        r2Dto.ScoreDifferential.Should().NotBeNull();

        // Career hole summaries for Oak Ridge Holes 1 & 2 (excluding skipped round)
        dto.HoleSummaries.Should().HaveCount(2);
        var hole1 = dto.HoleSummaries[0];
        hole1.HoleNumber.Should().Be(1);
        hole1.TimesPlayed.Should().Be(2);
        hole1.AverageGrossStrokes.Should().Be(4.0);
        hole1.BestGross.Should().Be(3);
        hole1.WorstGross.Should().Be(5);
        hole1.FairwayHitPct.Should().Be(100.0);
        hole1.GirPct.Should().Be(50.0);
        hole1.History.Select(h => h.RoundId).Should().Equal(102, 101); // newest first
    }
}

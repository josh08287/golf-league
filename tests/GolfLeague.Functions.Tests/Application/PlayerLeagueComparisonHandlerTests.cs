using FluentAssertions;
using GolfLeague.Application.Handicaps;
using GolfLeague.Application.Interfaces;
using GolfLeague.Application.Statistics.Queries;
using GolfLeague.Domain.Entities;
using GolfLeague.Domain.Enums;
using GolfLeague.Domain.Interfaces;
using GolfLeague.Domain.Services;
using Moq;
using Xunit;

namespace GolfLeague.Tests.Application;

public class PlayerLeagueComparisonHandlerTests
{
    private readonly Mock<IPlayerRepository> _playerRepo = new();
    private readonly Mock<IRoundRepository> _roundRepo = new();
    private readonly Mock<IFlightRepository> _flightRepo = new();
    private readonly Mock<ICourseRepository> _courseRepo = new();
    private readonly Mock<IHandicapRepository> _handicapRepo = new();
    private readonly Mock<IFlightMatchRepository> _matchRepo = new();
    private readonly Mock<IPlayerHalfSettingRepository> _halfSettingRepo = new();
    private readonly Mock<ILeagueSettingRepository> _leagueSettingRepo = new();
    private readonly Mock<IHandicapFormulaEvaluator> _formulaEvaluator = new();
    private readonly Mock<ILeagueContext> _leagueContext = new();
    private readonly GetPlayerLeagueComparisonQueryHandler _handler;

    public PlayerLeagueComparisonHandlerTests()
    {
        _leagueContext.Setup(c => c.LeagueId).Returns(1);
        _leagueContext.Setup(c => c.IsSet).Returns(true);
        _leagueSettingRepo.Setup(r => r.GetAllAsync(It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<LeagueSetting>());
        _roundRepo.Setup(r => r.GetClosestToPinWinnersForRoundsAsync(It.IsAny<IEnumerable<int>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RoundClosestToPin>());
        _matchRepo.Setup(r => r.GetByRoundsAsync(It.IsAny<IEnumerable<int>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<FlightMatch>());
        _halfSettingRepo.Setup(r => r.GetForHalfAsync(It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<PlayerHalfSetting>());
        _courseRepo.Setup(r => r.GetAllAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<Course>());
        _handicapRepo.Setup(r => r.GetHistoryForPlayersAsync(It.IsAny<IEnumerable<int>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<int, List<Handicap>>());

        var handicapCalc = new HandicapRecalculationService(_leagueSettingRepo.Object, _formulaEvaluator.Object);
        _handler = new GetPlayerLeagueComparisonQueryHandler(
            _playerRepo.Object,
            _roundRepo.Object,
            _flightRepo.Object,
            _courseRepo.Object,
            _handicapRepo.Object,
            _matchRepo.Object,
            _halfSettingRepo.Object,
            handicapCalc,
            _leagueContext.Object);
    }

    private static Course MakeCourse() => new()
    {
        Id = 1,
        Name = "Pine Valley",
        CourseRating = 70.0,
        SlopeRating = 120,
        Holes = Enumerable.Range(1, 18).Select(n => new CourseHole
        {
            Id = n,
            CourseId = 1,
            HoleNumber = n,
            Par = n % 3 == 0 ? 3 : n % 3 == 1 ? 4 : 5,
            StrokeIndex = n,
        }).ToList(),
    };

    private static List<HoleScore> MakeFrontNineScores(int participantId, int baseOffset, int? putts = null, bool? fir = null, bool? gir = null)
    {
        return Enumerable.Range(1, 9).Select(n =>
        {
            var par = n % 3 == 0 ? 3 : n % 3 == 1 ? 4 : 5;
            var gross = par + baseOffset;
            var hcpStrokes = n <= 4 ? 1 : 0;
            var net = gross - hcpStrokes;
            return new HoleScore
            {
                Id = participantId * 100 + n,
                ParticipantId = participantId,
                HoleNumber = n,
                Par = par,
                StrokeIndex = n,
                GrossStrokes = gross,
                HandicapStrokes = hcpStrokes,
                NetStrokes = net,
                GrossStablefordPoints = Math.Max(0, 2 - (gross - par)),
                NetStablefordPoints = Math.Max(0, 2 - (net - par)),
                Putts = putts,
                FairwayHit = par >= 4 ? fir : null,
                Gir = gir,
            };
        }).ToList();
    }

    [Fact]
    public async Task Handle_WhenPlayerNotInLeague_ReturnsFail()
    {
        _playerRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync(new List<Player>());

        var result = await _handler.Handle(new GetPlayerLeagueComparisonQuery(999), default);

        result.IsSuccess.Should().BeFalse();
        result.Error.Should().Contain("not found");
    }

    [Fact]
    public async Task Handle_ComputesLeagueComparison_HeadToHead_Benchmarks_AndHoleComparisons()
    {
        var season = new Season { Id = 1, Year = 2026, Name = "2026", IsActive = true };
        var half = new SeasonHalf { Id = 1, SeasonId = 1, HalfNumber = 1, Name = "H1", Season = season };
        var flightA = new Flight { Id = 1, Name = "A", SeasonId = 1, HalfId = 1 };
        var flightB = new Flight { Id = 2, Name = "B", SeasonId = 1, HalfId = 1 };

        var alice = new Player
        {
            Id = 1, FirstName = "Alice", LastName = "Alpha", IsActive = true, LeagueId = 1,
            FlightMemberships = [new FlightMembership { FlightId = 1, Flight = flightA, SeasonId = 1, Season = season, HalfId = 1, Half = half }],
        };
        var bob = new Player
        {
            Id = 2, FirstName = "Bob", LastName = "Beta", IsActive = true, LeagueId = 1,
            FlightMemberships = [new FlightMembership { FlightId = 1, Flight = flightA, SeasonId = 1, Season = season, HalfId = 1, Half = half }],
        };
        var carol = new Player
        {
            Id = 3, FirstName = "Carol", LastName = "Gamma", IsActive = true, LeagueId = 1,
            FlightMemberships = [new FlightMembership { FlightId = 2, Flight = flightB, SeasonId = 1, Season = season, HalfId = 1, Half = half }],
        };

        var course = MakeCourse();
        var round1 = new Round
        {
            Id = 10, SeasonId = 1, HalfId = 1, CourseId = 1, Course = course,
            WeekNumber = 1, RoundDate = new DateOnly(2026, 5, 1),
            Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front, RoundType = RoundType.NineHole,
        };
        var round2 = new Round
        {
            Id = 11, SeasonId = 1, HalfId = 1, CourseId = 1, Course = course,
            WeekNumber = 2, RoundDate = new DateOnly(2026, 5, 8),
            Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front, RoundType = RoundType.NineHole,
        };

        // Alice plays par (+0/hole => 36 gross, 32 net) in R1 and bogey (+1/hole => 45 gross, 41 net) in R2
        var a1 = new RoundParticipant
        {
            Id = 1, RoundId = 10, PlayerId = 1, FlightId = 1, Player = alice,
            TotalGrossStrokes = 36, TotalNetStrokes = 32, TotalGrossStablefordPoints = 18, TotalNetStablefordPoints = 22,
            HoleScores = MakeFrontNineScores(1, 0, putts: 1, fir: true, gir: true),
        };
        var a2 = new RoundParticipant
        {
            Id = 2, RoundId = 11, PlayerId = 1, FlightId = 1, Player = alice,
            TotalGrossStrokes = 45, TotalNetStrokes = 41, TotalGrossStablefordPoints = 9, TotalNetStablefordPoints = 13,
            HoleScores = MakeFrontNineScores(2, 1, putts: 2, fir: false, gir: false),
        };
        // Bob plays +1/hole in R1 (45 gross, 41 net) and skips R2
        var b1 = new RoundParticipant
        {
            Id = 3, RoundId = 10, PlayerId = 2, FlightId = 1, Player = bob,
            TotalGrossStrokes = 45, TotalNetStrokes = 41, TotalGrossStablefordPoints = 9, TotalNetStablefordPoints = 13,
            HoleScores = MakeFrontNineScores(3, 1, putts: 2, fir: true, gir: false),
        };
        var b2Skipped = new RoundParticipant
        {
            Id = 4, RoundId = 11, PlayerId = 2, FlightId = 1, Player = bob,
            SkippedWeek = true,
        };
        // Carol plays +0/hole in R1 (36 gross, 32 net) and +0/hole in R2 (36 gross, 32 net)
        var c1 = new RoundParticipant
        {
            Id = 5, RoundId = 10, PlayerId = 3, FlightId = 2, Player = carol,
            TotalGrossStrokes = 36, TotalNetStrokes = 32, TotalGrossStablefordPoints = 18, TotalNetStablefordPoints = 22,
            HoleScores = MakeFrontNineScores(5, 0, putts: 2, fir: true, gir: true),
        };
        var c2 = new RoundParticipant
        {
            Id = 6, RoundId = 11, PlayerId = 3, FlightId = 2, Player = carol,
            TotalGrossStrokes = 36, TotalNetStrokes = 32, TotalGrossStablefordPoints = 18, TotalNetStablefordPoints = 22,
            HoleScores = MakeFrontNineScores(6, 0, putts: 2, fir: true, gir: true),
        };

        _playerRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([alice, bob, carol]);
        _roundRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([round1, round2]);
        _roundRepo.Setup(r => r.GetParticipantsForRoundsAsync(It.IsAny<IEnumerable<int>>(), default))
            .ReturnsAsync([a1, a2, b1, b2Skipped, c1, c2]);
        _courseRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([course]);
        _handicapRepo.Setup(r => r.GetHistoryForPlayersAsync(It.IsAny<IEnumerable<int>>(), default))
            .ReturnsAsync(new Dictionary<int, List<Handicap>>
            {
                [1] = [
                    new Handicap { PlayerId = 1, HandicapIndex = 12.0, EffectiveDate = new DateOnly(2026, 4, 1) },
                    new Handicap { PlayerId = 1, HandicapIndex = 10.0, EffectiveDate = new DateOnly(2026, 5, 1) },
                ],
                [2] = [new Handicap { PlayerId = 2, HandicapIndex = 16.0, EffectiveDate = new DateOnly(2026, 5, 1) }],
                [3] = [new Handicap { PlayerId = 3, HandicapIndex = 8.0, EffectiveDate = new DateOnly(2026, 5, 1) }],
            });
        _roundRepo.Setup(r => r.GetClosestToPinWinnersForRoundsAsync(It.IsAny<IEnumerable<int>>(), default))
            .ReturnsAsync([new RoundClosestToPin { RoundId = 10, HoleNumber = 3, PlayerId = 1, Player = alice }]);
        _matchRepo.Setup(r => r.GetByRoundsAsync(It.IsAny<IEnumerable<int>>(), default))
            .ReturnsAsync([
                new FlightMatch
                {
                    Id = 1, RoundId = 10, FlightId = 1, HalfId = 1, WeekNumber = 1,
                    Player1Id = 1, Player2Id = 2, Player1Points = 16, Player2Points = 6,
                },
            ]);

        var result = await _handler.Handle(new GetPlayerLeagueComparisonQuery(1), default);

        result.IsSuccess.Should().BeTrue();
        var dto = result.Value!;

        dto.TargetPlayerId.Should().Be(1);
        dto.TotalPlayersInLeague.Should().Be(3);
        dto.PlayersWithFinalizedRounds.Should().Be(3);
        dto.TotalOpponentsFaced.Should().Be(2);

        // Alice stats
        dto.TargetPlayer.CurrentHandicap.Should().Be(10.0);
        dto.TargetPlayer.HandicapTrend.Should().Be(-2.0);
        dto.TargetPlayer.RoundsFinalized.Should().Be(2);
        dto.TargetPlayer.AverageGrossStrokes.Should().Be(40.5);
        dto.TargetPlayer.AverageNetStrokes.Should().Be(36.5);
        dto.TargetPlayer.GrossStdDev.Should().Be(4.5);
        dto.TargetPlayer.FrontNineAverageGross.Should().Be(40.5);
        dto.TargetPlayer.BackNineAverageGross.Should().BeNull();
        dto.TargetPlayer.AveragePuttsPerHole.Should().Be(1.5);
        dto.TargetPlayer.FairwaysHitPct.Should().Be(50.0);
        dto.TargetPlayer.GirPct.Should().Be(50.0);
        dto.TargetPlayer.CtpWins.Should().Be(1);
        dto.TargetPlayer.MatchPlayWins.Should().Be(1);
        dto.TargetPlayer.HeadToHead.Should().BeNull();

        // Head-to-Head vs Bob (only Round 10 shared; Bob skipped R11)
        var bobRow = dto.Players.Single(p => p.PlayerId == 2);
        bobRow.RoundsSkipped.Should().Be(1);
        bobRow.HeadToHead.Should().NotBeNull();
        bobRow.HeadToHead!.SharedRoundsCount.Should().Be(1);
        bobRow.HeadToHead.GrossWins.Should().Be(1);
        bobRow.HeadToHead.AvgGrossDiff.Should().Be(-9.0);
        bobRow.HeadToHead.MatchPlayWins.Should().Be(1);
        bobRow.HeadToHead.MatchPlayPointsFor.Should().Be(16);
        bobRow.HeadToHead.MatchPlayPointsAgainst.Should().Be(6);

        // Head-to-Head vs Carol (R10 tie, R11 Carol wins)
        var carolRow = dto.Players.Single(p => p.PlayerId == 3);
        carolRow.HeadToHead!.SharedRoundsCount.Should().Be(2);
        carolRow.HeadToHead.GrossTies.Should().Be(1);
        carolRow.HeadToHead.GrossLosses.Should().Be(1);

        // Benchmarks: Carol (36.0) < Alice (40.5) < Bob (45.0) => Alice is rank #2 of 3, 50th percentile
        var grossBenchmark = dto.Benchmarks.Single(b => b.Key == "averageGrossStrokes");
        grossBenchmark.LeagueRank.Should().Be(2);
        grossBenchmark.LeagueRankedCount.Should().Be(3);
        grossBenchmark.LeaguePercentile.Should().Be(50.0);
        grossBenchmark.LeagueBestPlayerId.Should().Be(3);
        // In Flight A (Alice 40.5, Bob 45.0) => Alice is rank #1 of 2
        grossBenchmark.FlightRank.Should().Be(1);
        grossBenchmark.FlightRankedCount.Should().Be(2);

        // Hole comparisons cover front 9 holes
        dto.HoleComparisons.Should().HaveCount(9);
        dto.HoleComparisons[0].HoleNumber.Should().Be(1);
        dto.HoleComparisons[0].PlayerTimesPlayed.Should().Be(2);
        dto.HoleComparisons[0].LeaguePlayersOnHole.Should().Be(3);
    }

    [Fact]
    public async Task Handle_SinglePlayerLeague_DoesNotDivideByZeroOnPercentile()
    {
        var solo = new Player { Id = 1, FirstName = "Solo", LastName = "Golfer", IsActive = true, LeagueId = 1 };
        var course = MakeCourse();
        var round = new Round
        {
            Id = 1, SeasonId = 1, CourseId = 1, Course = course,
            RoundDate = new DateOnly(2026, 5, 1), Status = RoundStatus.Finalized, NineHoleSide = NineHoleSide.Front,
        };
        var p1 = new RoundParticipant
        {
            Id = 1, RoundId = 1, PlayerId = 1, Player = solo,
            TotalGrossStrokes = 40, TotalNetStrokes = 36, TotalNetStablefordPoints = 18,
            HoleScores = MakeFrontNineScores(1, 0),
        };

        _playerRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([solo]);
        _roundRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([round]);
        _roundRepo.Setup(r => r.GetParticipantsForRoundsAsync(It.IsAny<IEnumerable<int>>(), default)).ReturnsAsync([p1]);
        _courseRepo.Setup(r => r.GetAllAsync(default)).ReturnsAsync([course]);

        var result = await _handler.Handle(new GetPlayerLeagueComparisonQuery(1), default);

        result.IsSuccess.Should().BeTrue();
        var grossBenchmark = result.Value!.Benchmarks.Single(b => b.Key == "averageGrossStrokes");
        grossBenchmark.LeagueRank.Should().Be(1);
        grossBenchmark.LeaguePercentile.Should().Be(100.0);
        result.Value.TargetPlayer.GrossStdDev.Should().BeNull();
    }
}

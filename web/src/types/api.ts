// ── Generic API shapes ─────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  errors: string[];
}

export interface PageMeta {
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface PagedResponse<T> {
  data: T[];
  meta: PageMeta;
  errors: string[];
}

// ── Domain DTOs ───────────────────────────────────────────────────────────────

export type TeeTimeSlotPreference = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const TEE_TIME_SLOTS = ['Early', 'Middle', 'Late'] as const;
export type TeeTimeSlotName = (typeof TEE_TIME_SLOTS)[number];
export const TEE_TIME_SLOT_FLAG: Record<TeeTimeSlotName, number> = {
  Early: 1,
  Middle: 2,
  Late: 4,
};

export interface HalfFlightMembership {
  halfId: number;
  flightId: number;
  flightName: string;
  par3GrossSkinsOptIn: boolean;
}

/** Linked AppUser details, populated only on the single-player fetch. */
export interface PlayerAccountInfo {
  createdAt: string;
  lastLoginAt: string | null;
  hasPassword: boolean;
  hasTotp: boolean;
  hasPasskey: boolean;
  isLockedOut: boolean;
  loginProviders: string[];
}

export interface Player {
  id: number;
  fullName: string;
  email: string | null;
  isActive: boolean;
  currentHandicap: number | null;
  flightId: number | null;
  flightName: string | null;
  roles: ('admin' | 'scorer' | 'player')[];
  // Null when no AppUser is linked yet. Drives the "Link to user account"
  // affordance on the admin player-detail page.
  appUserId: string | null;
  preferredTeeTimeSlots: TeeTimeSlotPreference;
  flightMemberships: HalfFlightMembership[];
  teeTimeEmailOptOut: boolean;
  isSubstitute: boolean;
  // True when the player is in a flight for the half in progress today —
  // blocks adding them to the substitute pool. Completed and not-yet-started
  // halves don't count.
  hasCurrentHalfFlightMembership: boolean;
  // Only present when appUserId is set and fetched via the detail endpoint.
  account: PlayerAccountInfo | null;
}

/** Lightweight row used by the unlinked-players pickers. */
export interface UnlinkedPlayer {
  id: number;
  fullName: string;
  email: string | null;
}

export interface UnlinkedSubstitute extends UnlinkedPlayer {
  isActive: boolean;
}

export interface HandicapHistoryEntry {
  id: number;
  playerId: number;
  handicapIndex: number;
  nineHoleHandicapIndex: number;
  effectiveDate: string;
  source: 'Manual' | 'Calculated' | 'Initial';
  notes: string | null;
}

export interface Flight {
  id: number;
  name: string;
  seasonId: number;
  halfId: number;
  displayOrder: number;
  playerCount: number;
  isLocked: boolean;
}

export interface RoundScore {
  roundId: number;
  roundDate: string;
  weekNumber: number;
  points: number | null;
  grossStrokes: number | null;
  netStrokes: number | null;
  isSkipped: boolean;
  isDropped: boolean;
}

export interface Standing {
  position: number;
  playerId: number;
  playerFullName: string;
  playerInitials: string;
  roundsPlayed: number;
  totalPoints: number;
  averagePoints: number;
  currentHandicapIndex: number;
  averageScore: number | null;
  roundScores: RoundScore[];
}

export interface MatchPlayMatchResult {
  roundId: number;
  weekNumber: number;
  roundDate: string;
  opponentPlayerId: number | null;
  opponentFullName: string | null;
  playerPoints: number;
  opponentPoints: number;
  playerHolesWon: number;
  opponentHolesWon: number;
  wasBye: boolean;
  wasAgainstCard: boolean;
}

export interface MatchPlayStanding {
  position: number;
  playerId: number;
  playerFullName: string;
  playerInitials: string;
  matchesPlayed: number;
  totalPoints: number;
  averagePointsPerMatch: number;
  wins: number;
  halves: number;
  losses: number;
  currentHandicapIndex: number;
  matchResults: MatchPlayMatchResult[];
}

export interface FlightMatch {
  id: number;
  flightId: number;
  roundId: number;
  weekNumber: number;
  roundDate: string;
  player1Id: number;
  player1FullName: string;
  player2Id: number | null;
  player2FullName: string | null;
  player1Points: number | null;
  player2Points: number | null;
  player1Absent: boolean;
  player2Absent: boolean;
}

export type RoundStatus = 'Scheduled' | 'InProgress' | 'PendingFinalization' | 'Finalized' | 'Cancelled';
export type NineHoleSide = 'Front' | 'Back' | 'NotApplicable';
export type RoundType = 'NineHole' | 'EighteenHole' | 'Tournament';

export interface PlayerRoundSummary {
  roundId: number;
  roundDate: string;
  weekNumber: number;
  courseName: string;
  nineHoleSide: NineHoleSide;
  status: RoundStatus;
  totalGrossStrokes: number | null;
  totalNetStrokes: number | null;
  totalGrossStablefordPoints: number | null;
  totalNetStablefordPoints: number | null;
  isWithdrawn: boolean;
  skippedWeek: boolean;
  scoreDifferential: number | null;
}

export interface Round {
  id: number;
  seasonId: number;
  halfId: number;
  courseId: number;
  courseName: string;
  weekNumber: number;
  scheduledDate: string;
  status: RoundStatus;
  nineHoleSide: NineHoleSide;
  roundType: RoundType;
  participantCount: number;
  longestDriveHoleNumber: number | null;
  grossSkinsPool: number | null;
  netSkinsPool: number | null;
  /** Tournament rounds only: whether the round's 18-hole scores feed handicaps once finalized. */
  countsTowardHandicap: boolean;
  /** Tournament rounds only: whether substitutes can win skins. */
  substitutesCanWinSkins: boolean;
  /** Tournament rounds only: first tee time ("HH:mm:ss", US/Eastern); null = default start. */
  firstTeeTime: string | null;
  /** Tournament rounds only: whether the round is a shotgun start where all groups tee off simultaneously. */
  isShotgun: boolean;
}

export interface Participant {
  id: number;
  roundId: number;
  playerId: number;
  playerName: string;
  flightId: number;
  handicapAtTime: number;
  courseHandicap: number;
  isWithdrawn: boolean;
  skippedWeek: boolean;
}

export interface HoleScore {
  id?: number;
  holeNumber: number;
  par: number;
  strokeIndex: number;
  grossStrokes: number;
  handicapStrokes: number;
  netStrokes: number;
  grossStablefordPoints: number;
  netStablefordPoints: number;
  isMaxScore: boolean;
}

export interface ScorecardParticipant {
  id: number;
  roundId: number;
  playerId: number;
  playerFullName: string;
  playerInitials: string;
  flightId: number;
  handicapIndex: number;
  courseHandicap: number;
  totalGrossStrokes: number | null;
  totalNetStrokes: number | null;
  totalGrossStablefordPoints: number | null;
  totalNetStablefordPoints: number | null;
  isWithdrawn: boolean;
  skippedWeek: boolean;
}

export interface Scorecard {
  roundId: number;
  roundDate: string;
  courseName: string;
  courseRating: number;
  slopeRating: number;
  participant: ScorecardParticipant;
  holeScores: HoleScore[];
  totalPar: number;
  totalGross: number;
  totalNet: number;
  totalGrossPoints: number;
  totalNetPoints: number;
}

export interface RoundScorecardHole {
  holeNumber: number;
  par: number;
  strokes: number;
  netStrokes: number;
  strokeIndex: number;
  grossPoints: number;
  netPoints: number;
  handicapStrokes: number;
}

export interface RoundScorecard {
  roundId: number;
  playerId: number;
  playerName: string;
  flightId: number;
  flightName: string;
  courseName: string;
  scheduledDate: string;
  handicapAtTime: number;
  courseHandicap: number;
  grossScore: number | null;
  netScore: number | null;
  grossPoints: number | null;
  netPoints: number | null;
  holes: RoundScorecardHole[];
}

// ── Active Round Leaderboard ─────────────────────────────────────────────────

export interface ActiveRoundLeaderboardHole {
  holeNumber: number;
  par: number;
  strokeIndex: number;
  grossStrokes: number;
  handicapStrokes: number;
}

export interface ActiveRoundLeaderboardEntry {
  playerId: number;
  playerName: string;
  flightId: number | null;
  flightName: string;
  thruHoles: number;
  grossScore: number | null;
  netScore: number | null;
  grossPoints: number | null;
  netPoints: number | null;
  rank: number;
  holes: ActiveRoundLeaderboardHole[];
}

export interface ActiveRoundLeaderboardFlight {
  flightId: number | null;
  flightName: string;
  entries: ActiveRoundLeaderboardEntry[];
}

export interface ActiveRoundLeaderboard {
  roundId: number;
  courseName: string;
  scheduledDate: string;
  nineHoleSide: string;
  isTournament: boolean;
  status: RoundStatus;
  flights: ActiveRoundLeaderboardFlight[];
}

// ── Skins ──────────────────────────────────────────────────────────────────────

export interface HoleSkin {
  holeNumber: number;
  skinValue: number;
  winnerPlayerId: number;
  winnerPlayerName: string;
  winningNetScore: number;
  wasCarryover: boolean;
}

export interface PlayerSkinSummary {
  playerId: number;
  playerName: string;
  totalSkinsWon: number;
  totalSkinValue: number;
  holesWon: HoleSkin[];
}

export interface FlightSkins {
  flightId: number;
  flightName: string;
  totalHolesWithSkins: number;
  totalSkinValueAwarded: number;
  playerSummaries: PlayerSkinSummary[];
  allHoleResults: HoleSkin[];
}

export interface GrossPar3Skin {
  holeNumber: number;
  par: number;
  skinValue: number;
  winnerPlayerId: number;
  winnerPlayerName: string;
  winnerFlightId: number;
  winnerFlightName: string;
  winningGrossScore: number;
  wasCarryover: boolean;
  /** Set when a player with a strictly better score wasn't opted in to par-3 gross skins. */
  notOptedInPlayerId: number | null;
  notOptedInPlayerName: string | null;
  notOptedInGrossScore: number | null;
}

export interface GrossPar3SkinsSummary {
  totalHolesWithSkins: number;
  totalSkinValueAwarded: number;
  par3HoleCount: number;
  incomingCarryover: number;
  holeResults: GrossPar3Skin[];
  playerSummaries: PlayerSkinSummary[];
}

export interface RoundSkins {
  roundId: number;
  roundDate: string;
  courseName: string;
  flightSkins: FlightSkins[];
  grossPar3Skins: GrossPar3SkinsSummary | null;
}

export interface CourseHole {
  id: number;
  holeNumber: number;
  par: number;
  strokeIndex: number;
}

export interface Course {
  id: number;
  name: string;
  rating: number;
  slope: number;
  holeCount: number;
}

export interface HoleTeeBox {
  courseHoleId: number;
  yardage: number;
  par: number;
}

export interface TeeBox {
  id: number;
  name: string;
  courseRating: number;
  slopeRating: number;
  totalYardage: number;
  par: number;
  holes: HoleTeeBox[];
}

export interface CourseDetail extends Course {
  holeDetails: CourseHole[];
  teeBoxes: TeeBox[];
}

export type InviteStatus = 'Pending' | 'Accepted' | 'Revoked';

export interface Invite {
  id: number;
  email: string;
  token: string;
  status: InviteStatus;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  playerId: number | null;
  inviteLink: string;
  role: 'admin' | 'scorer' | 'player';
  leagueSlug: string;
  preLinkedPlayerId: number | null;
  preLinkedPlayerName: string | null;
}

export interface CreateInvitesResult {
  created: Invite[];
  skipped: string[];
  autoLinked: string[];
}

export type MyStatus = 'approved' | 'none';

export interface MyStatusResponse {
  status: MyStatus;
  playerId: number | null;
  roles: ('admin' | 'scorer' | 'player')[];
}

export interface SeasonHalf {
  id: number;
  seasonId: number;
  halfNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  /** True once the half's rounds have started; its roster is then frozen. */
  isLocked: boolean;
  scoringFormat: 'stableford' | 'matchPlay';
  /** Match play only. Null/empty = standard scoring (2/1/0 per hole + 4-point match bonus). */
  matchPlayCustomFormula: string | null;
}

export interface Season {
  id: number;
  name: string;
  year: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  halves: SeasonHalf[];
}

// ── Tee times ─────────────────────────────────────────────────────────────────

export interface TeeTimeParticipant {
  participantId: number;
  playerId: number;
  playerName: string;
  flightId: number;
  flightName: string;
  isSubstitute: boolean;
}

export interface TeeTimeSlot {
  id: number;
  teeTimeNumber: number;
  scheduledTime: string; // "15:28"
  autoFilled: boolean;
  players: TeeTimeParticipant[];
}

export interface RoundTeeTimeSchedule {
  roundId: number;
  cutoffUtc: string; // ISO-8601
  isLocked: boolean;
  participantCount: number;
  currentUserParticipantId: number | null;
  currentUserTeeTimeId: number | null;
  currentUserSkippedWeek: boolean;
  slots: TeeTimeSlot[];
  currentUserPreferredSlots: TeeTimeSlotPreference;
  weekNumber: number;
  roundDate: string; // "yyyy-MM-dd"
  courseName: string;
  isRoundDay: boolean;
  skippedCount: number;
  substituteCount: number;
  substitutesEnabled: boolean;
  /** Caller is in the sub pool but not in this round — can self-join a slot. */
  currentUserIsSubstitutePoolMember: boolean;
  /** Caller's row in this round is a substitute row — "leave" exits the round. */
  currentUserIsSubstitute: boolean;
}

// ── Tee Time Score Entry ───────────────────────────────────────────────────────

export interface MyTodaysTeeTime {
  roundId: number;
  roundDate: string; // ISO-8601 date
  courseName: string;
  courseId: number;
  nineHoleSide: NineHoleSide;
  roundStatus: RoundStatus;
  teeTimeId: number;
  scheduledTime: string; // "HH:mm"
  scheduledTimeFormatted: string; // "15:28"
  teeTimeNumber: number;
  canEnterScores: boolean;
}

export interface TeeTimeHoleInfo {
  holeNumber: number;
  par: number;
  strokeIndex: number;
}

export interface TeeTimePlayerHoleScore {
  holeNumber: number;
  par: number;
  strokeIndex: number;
  grossStrokes: number | null;
  netStrokes: number | null;
  grossStablefordPoints: number | null;
  netStablefordPoints: number | null;
  putts: number | null;
  firstPuttDistanceFeet: number | null;
  fairwayHit: boolean | null;
  gir: boolean | null;
  lastModifiedByPlayerId: number | null;
  lastModifiedByPlayerName: string | null;
}

export interface TeeTimePlayerScore {
  participantId: number;
  playerId: number;
  playerName: string;
  playerInitials: string;
  flightId: number;
  flightName: string;
  handicapIndex: number;
  courseHandicap: number;
  isWithdrawn: boolean;
  skippedWeek: boolean;
  holeScores: TeeTimePlayerHoleScore[];
  totalGrossStrokes: number | null;
  totalNetStrokes: number | null;
  totalGrossStablefordPoints: number | null;
  totalNetStablefordPoints: number | null;
  tournamentFlightId: number | null;
  tournamentFlightName: string | null;
}

export interface TeeTimeCtpHole {
  holeNumber: number;
  winnerPlayerId: number | null;
}

export interface TeeTimeLongestDriveFlight {
  tournamentFlightId: number;
  flightName: string;
  winnerPlayerId: number | null;
}

export interface TeeTimeGroupScorecard {
  roundId: number;
  roundDate: string; // ISO-8601 date
  courseName: string;
  courseId: number;
  nineHoleSide: NineHoleSide;
  roundType: RoundType;
  roundStatus: RoundStatus;
  teeTimeId: number;
  scheduledTimeFormatted: string; // "HH:mm"
  teeTimeNumber: number;
  longestDriveHoleNumber: number | null;
  /** Shotgun-start tournaments only: the hole (1-18) this foursome tees off on. Reference/display only. */
  startingHoleNumber: number | null;
  holes: TeeTimeHoleInfo[];
  players: TeeTimePlayerScore[];
  tournamentCtp: TeeTimeCtpHole[];
  tournamentLongestDrive: TeeTimeLongestDriveFlight[];
  /** Tournament rounds only: whether this round is a shotgun start. */
  isShotgun?: boolean;
}

export interface TeeTimeGroupScoresResult {
  teeTimeId: number;
  roundId: number;
  playersSubmitted: number;
  totalHolesSubmitted: number;
  message: string;
}

export interface PlayerHoleScoreInput {
  holeNumber: number;
  grossStrokes: number;
  putts?: number | null;
  firstPuttDistanceFeet?: number | null;
  fairwayHit?: boolean | null;
}

export interface PlayerScoreInput {
  playerId: number;
  holeScores: PlayerHoleScoreInput[];
}

export interface HoleScoreConflict {
  playerId: number;
  playerName: string;
  holeNumber: number;
  existingGrossStrokes: number;
  existingEnteredByName: string | null;
  newGrossStrokes: number;
}

export interface ConfirmedOverwrite {
  playerId: number;
  holeNumber: number;
}

// ── Scorecard OCR ────────────────────────────────────────────────────────────

export interface ScorecardOcrHole {
  holeNumber: number;
  grossStrokes: number | null;
  confidence: number; // 0–1; low values should be flagged for the user to double-check
}

export interface ScorecardOcrPlayer {
  rawOcrName: string;
  playerId: number | null; // null when no roster match was found with confidence
  playerName: string | null;
  holes: ScorecardOcrHole[];
}

export interface ScorecardOcrResult {
  players: ScorecardOcrPlayer[];
}

// ── Statistics ───────────────────────────────────────────────────────────────

export interface HoleStatistics {
  holeNumber: number;
  par: number;
  strokeIndex: number;
  averageGrossStrokes: number;
  averageNetStrokes: number;
  averageGrossStablefordPoints: number;
  averageNetStablefordPoints: number;
  averageScoreToPar: number;
  totalScoresRecorded: number;
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  difficultyRank: number;
  bestGrossAveragePlayerName: string | null;
  bestGrossAverage: number | null;
  bestNetAveragePlayerName: string | null;
  bestNetAverage: number | null;
}

export interface CourseStatistics {
  courseId: number;
  courseName: string;
  courseRating: number;
  slopeRating: number;
  totalRoundsPlayed: number;
  totalScorecardsRecorded: number;
  averageTotalGrossStrokes: number | null;
  averageTotalNetStrokes: number | null;
  averageTotalGrossStablefordPoints: number | null;
  averageTotalNetStablefordPoints: number | null;
  averageScoreToPar: number | null;
  holeStatistics: HoleStatistics[];
}

export interface ScoringDistribution {
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  totalHolesPlayed: number;
}

export interface BestWorstRound {
  roundId: number;
  roundDate: string;
  courseName: string;
  grossStrokes: number | null;
  netStrokes: number | null;
  grossStablefordPoints: number | null;
  netStablefordPoints: number | null;
}

export interface PlayerHoleAverage {
  holeNumber: number;
  par: number;
  averageGrossStrokes: number;
  averageNetStrokes: number;
  averageScoreToPar: number;
  timesPlayed: number;
}

export interface StrokesGainedPutting {
  totalStrokesGained: number;
  perHoleAverage: number;
  holesWithPuttData: number;
  averagePuttsPerHole: number | null;
  flightAveragePuttsPerHole: number | null;
}

export interface PlayerStatistics {
  playerId: number;
  playerName: string;
  totalRoundsPlayed: number;
  totalRoundsFinalized: number;
  averageGrossStrokes: number | null;
  averageNetStrokes: number | null;
  averageGrossStablefordPoints: number | null;
  averageNetStablefordPoints: number | null;
  averageScoreToPar: number | null;
  bestGrossStrokes: number | null;
  worstGrossStrokes: number | null;
  bestNetStablefordPoints: number | null;
  worstNetStablefordPoints: number | null;
  bestGrossRound: BestWorstRound | null;
  bestNetPointsRound: BestWorstRound | null;
  scoringDistribution: ScoringDistribution;
  holeAverages: PlayerHoleAverage[];
  handicapTrend: number | null;
  totalBirdiesOrBetter: number;
  totalPars: number;
  parOrBetterPercentage: number | null;
  strokesGainedPutting: StrokesGainedPutting | null;
}

// ── Joes vs Others ───────────────────────────────────────────────────────────

export interface GroupStatistics {
  groupName: string;
  playerCount: number;
  totalRoundsPlayed: number;
  averageGrossStrokes: number | null;
  averageNetStrokes: number | null;
  averageGrossStablefordPoints: number | null;
  averageNetStablefordPoints: number | null;
  averageScoreToPar: number | null;
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  parOrBetterPercentage: number | null;
}

export interface HoleComparison {
  holeNumber: number;
  joesAverageScoreToPar: number | null;
  othersAverageScoreToPar: number | null;
  joesScoresRecorded: number;
  othersScoresRecorded: number;
}

export interface BestRound {
  playerId: number;
  playerName: string;
  roundDate: string;
  courseName: string;
  totalGrossStrokes: number;
  totalNetStrokes: number | null;
}

export interface HeadToHead {
  sharedRoundsCount: number;
  joesWins: number;
  othersWins: number;
  halves: number;
}

export interface JoesVsOthersStatistics {
  joes: GroupStatistics;
  others: GroupStatistics;
  holeComparisons: HoleComparison[];
  joesBestRound: BestRound | null;
  othersBestRound: BestRound | null;
  headToHead: HeadToHead;
}

// ── Most Improved ───────────────────────────────────────────────────────────

export interface MostImprovedPlayer {
  playerId: number;
  playerName: string;
  seasonHalfName: string;
  startingHandicapIndex: number;
  currentHandicapIndex: number;
  improvementFactor: number;
  handicapReduction: number;
  roundsPlayedInHalf: number;
}

export interface MostImprovedResult {
  winner: MostImprovedPlayer | null;
  leaderboard: MostImprovedPlayer[];
  seasonHalfName: string;
  minRoundsRequired: number;
}

// ── League Leaderboards ──────────────────────────────────────────────────────

export interface PlayerGrossLeaderboardEntry {
  playerId: number;
  playerName: string;
  averageGrossScore: number;
  roundsPlayed: number;
}

export interface PlayerNetLeaderboardEntry {
  playerId: number;
  playerName: string;
  averageNetScore: number;
  roundsPlayed: number;
}

export interface PlayerBirdiesEagles {
  playerId: number;
  playerName: string;
  totalBirdies: number;
  totalEaglesOrBetter: number;
  total: number;
}

export interface PlayerPar3Skins {
  playerId: number;
  playerName: string;
  totalSkinsWon: number;
  totalSkinValue: number;
}

export interface PlayerCtpWins {
  playerId: number;
  playerName: string;
  totalCtpWins: number;
}

export interface LeagueLeaderboards {
  lowGross: PlayerGrossLeaderboardEntry[];
  lowNet: PlayerNetLeaderboardEntry[];
  birdiesEagles: PlayerBirdiesEagles[];
  par3Skins: PlayerPar3Skins[];
  ctpWins: PlayerCtpWins[];
}

// ── Closest to the Pin ────────────────────────────────────────────────────────

export interface ClosestToPinHole {
  holeNumber: number;
  par: number;
  playerId: number | null;
  playerName: string | null;
}

export interface ClosestToPinParticipant {
  playerId: number;
  playerName: string;
}

export interface RoundClosestToPin {
  roundId: number;
  par3Holes: ClosestToPinHole[];
  participants: ClosestToPinParticipant[];
}

// ── Season Wrap-Up ────────────────────────────────────────────────────────────

export interface PlayerScore {
  playerId: number;
  playerName: string;
  value: number;
  roundsPlayed: number;
}

export interface FlightHalfWinners {
  flightId: number;
  flightName: string;
  netWinner: PlayerScore | null;
  grossWinner: PlayerScore | null;
}

export interface HalfWrapUp {
  halfId: number;
  halfName: string;
  flightWinners: FlightHalfWinners[];
}

export interface SingleRoundPoints {
  playerId: number;
  playerName: string;
  points: number;
  roundId: number;
  roundDate: string;
  weekNumber: number;
}

export interface SeasonWrapUp {
  seasonId: number;
  seasonName: string;
  halves: HalfWrapUp[];
  seasonLowGross: PlayerScore[];
  seasonLowNet: PlayerScore[];
  seasonHighGrossPoints: SingleRoundPoints | null;
  seasonHighNetPoints: SingleRoundPoints | null;
  mostImproved: MostImprovedPlayer | null;
}

// ── Tournament Rounds ─────────────────────────────────────────────────────────

export interface TournamentMatchupDto {
  matchupNumber: number;
  player1Id: number;
  player1Name: string;
  player1HandicapIndex: number;
  player1CourseHandicap: number;
  player2Id: number;
  player2Name: string;
  player2HandicapIndex: number;
  player2CourseHandicap: number;
  winnerPlayerId: number | null;
}

export interface TournamentRoundDto {
  round: Round;
  matchups: TournamentMatchupDto[];
}

export interface TournamentSkinHole {
  holeNumber: number;
  par: number;
  skinValue: number;
  winnerPlayerId: number | null;
  winnerPlayerName: string | null;
  winningScore: number | null;
  wasCarryover: boolean;
  isTie: boolean;
}

export interface TournamentPlayerSkin {
  playerId: number;
  playerName: string;
  totalSkinsWon: number;
  totalSkinValue: number;
  holesWon: TournamentSkinHole[];
  payoutAmount: number | null;
}

export interface TournamentSkinsResult {
  skinType: string;
  holeResults: TournamentSkinHole[];
  playerSummaries: TournamentPlayerSkin[];
  poolAmount: number | null;
  perSkinPayout: number | null;
}

export interface TournamentHoleExtra {
  holeNumber: number;
  closestToPinPlayerId: number | null;
  closestToPinPlayerName: string | null;
  longestDrivePlayerId: number | null;
  longestDrivePlayerName: string | null;
}

export interface MatchPlayHole {
  holeNumber: number;
  player1NetStrokes: number | null;
  player2NetStrokes: number | null;
  /** Player1's perspective: positive = player1 up N, negative = player2 up N, 0 = all square. Null if not yet decided for this hole. */
  statusAfterHole: number | null;
  /** True once the match was already closed out before this hole was played. */
  isConceded: boolean;
}

// player2* fields are null for a "bye" matchup (an odd player out with no
// opponent) — that matchup always resolves as a win for player1.
export interface TournamentMatchupResult {
  matchupNumber: number;
  player1Id: number;
  player1Name: string;
  player1HandicapIndex: number;
  player1CourseHandicap: number;
  player1NetStrokes: number | null;
  player1NetPoints: number | null;
  player2Id: number | null;
  player2Name: string | null;
  player2HandicapIndex: number | null;
  player2CourseHandicap: number | null;
  player2NetStrokes: number | null;
  player2NetPoints: number | null;
  winnerPlayerId: number | null;
  winnerPlayerName: string | null;
  isHalved: boolean;
  holeByHole: MatchPlayHole[];
  winnerPlayerIdByPoints: number | null;
  winnerPlayerNameByPoints: string | null;
  isHalvedByPoints: boolean;
  holeByHolePoints: MatchPlayHole[];
}

export interface TournamentRankingEntry {
  rank: number;
  playerId: number;
  playerName: string;
  handicapIndex: number;
  courseHandicap: number;
  /** Current total over the holes entered so far. */
  score: number | null;
  isTied: boolean;
  holesCompleted: number;
  isFinished: boolean;
  /** Score relative to par for the holes played; stroke rankings only (null for Stableford). */
  toPar: number | null;
}

export interface LongestDriveWinner {
  tournamentFlightId: number;
  flightName: string;
  playerId: number | null;
  playerName: string | null;
}

export interface TournamentFlightHoleScore {
  holeNumber: number;
  grossStrokes: number | null;
  netStrokes: number | null;
  /** Standard "dots" notation — strokes this player receives on this hole for net purposes. */
  handicapStrokes: number;
  grossStablefordPoints: number | null;
  netStablefordPoints: number | null;
}

export interface TournamentFlightPlayer {
  playerId: number;
  playerName: string;
  courseHandicap: number;
  holeScores: TournamentFlightHoleScore[];
  totalGrossStrokes: number | null;
  totalNetStrokes: number | null;
  totalGrossStablefordPoints: number | null;
  totalNetStablefordPoints: number | null;
  holesCompleted: number;
  isFinished: boolean;
}

export interface TournamentFlight {
  id: number;
  flightNumber: number;
  name: string;
  playerIds: number[];
  players: TournamentFlightPlayer[];
}

export interface TournamentCourseHole {
  holeNumber: number;
  par: number;
  strokeIndex: number;
}

export interface TournamentResults {
  roundId: number;
  roundDate: string;
  courseName: string;
  courseId: number;
  holes: TournamentCourseHole[];
  grossSkins: TournamentSkinsResult;
  netSkins: TournamentSkinsResult;
  holeExtras: TournamentHoleExtra[];
  longestDriveHoleNumber: number | null;
  longestDriveWinners: LongestDriveWinner[];
  flights: TournamentFlight[];
  matchupResults: TournamentMatchupResult[];
  grossStrokeRanking: TournamentRankingEntry[];
  netStrokeRanking: TournamentRankingEntry[];
  grossStablefordRanking: TournamentRankingEntry[];
  netStablefordRanking: TournamentRankingEntry[];
}

export interface LeagueChampionshipEntry {
  rank: number;
  playerId: number;
  playerName: string;
  seed: number;
  seasonPoints: number;
  startingStrokeAdvantage: number;
  roundScore: number | null;
  adjustedScore: number | null;
  isTied: boolean;
}

export interface LeagueChampionship {
  roundId: number;
  useGrossPoints: boolean;
  maxStrokeAdvantage: number;
  standings: LeagueChampionshipEntry[];
}

export interface CommentReactionSummary {
  emoji: string;
  count: number;
  playerIds: number[];
}

export interface TournamentComment {
  id: number;
  playerId: number;
  playerName: string;
  body: string;
  createdAt: string;
  parentCommentId: number | null;
  replies: TournamentComment[];
  reactions: CommentReactionSummary[];
}

// ── League Settings ───────────────────────────────────────────────────────────

export interface LeagueSetting {
  key: string;
  value: string;
}

export const SETTING_KEYS = {
  teeTimeEmailEnabled: 'tee_time_email_enabled',
  standingsDropCount: 'standings_drop_count',
  teeTimeCutoffTime: 'tee_time_cutoff_time',
  signUpReminderEmailEnabled: 'sign_up_reminder_email_enabled',
  substitutesEnabled: 'substitutes_enabled',
  roundCost: 'round_cost',
  whatsAppGroupLink: 'whatsapp_group_link',
  handicapCalcMode: 'handicap_calc_mode',
  handicapWindowX: 'handicap_window_x',
  handicapWindowY: 'handicap_window_y',
  handicapCustomFormula: 'handicap_custom_formula',
} as const;

export const HANDICAP_CALC_MODES = {
  usga: 'usga',
  straightStrokes: 'straight_strokes',
  custom: 'custom',
} as const;

export const SCORING_FORMATS = {
  stableford: 'stableford',
  matchPlay: 'matchPlay',
} as const;

/** Variables available in a match-play custom NCalc formula, evaluated once per player per hole. */
export const MATCH_PLAY_FORMULA_VARIABLES = [
  'netStrokes', 'opponentNetStrokes', 'grossStrokes', 'opponentGrossStrokes',
  'par', 'strokeIndex', 'holeNumber', 'courseRating', 'slopeRating',
  'handicapIndex', 'opponentHandicapIndex', 'isAgainstCard',
] as const;

/** Settings safe to expose to anonymous site visitors. See GET /v1/settings/public. */
export interface PublicLeagueSettings {
  whatsAppGroupLink: string;
}

// ── Feature Flags ──────────────────────────────────────────────────────────────
// Global, application-wide toggles (not per-league) used to roll out or
// kill-switch new features. Distinct from LeagueSettings above.

export interface FeatureFlag {
  key: string;
  enabled: boolean;
}

export const FEATURE_FLAG_KEYS = {
  selfSkipRoundsEnabled: 'self_skip_rounds_enabled',
  closestToPinEnabled: 'closest_to_pin_enabled',
  resendTeeTimeEmailEnabled: 'resend_tee_time_email_enabled',
  activeRoundLeaderboardEnabled: 'active_round_leaderboard_enabled',
  roundDayTeeTimeSwitchEnabled: 'round_day_tee_time_switch_enabled',
  scorecardOcrEnabled: 'scorecard_ocr_enabled',
  joesVsOthersEnabled: 'joes_vs_others_enabled',
  tournamentCommentsEnabled: 'tournament_comments_enabled',
  sideGamesEnabled: 'side_games_enabled',
  leagueChampionshipEnabled: 'league_championship_enabled',
  tournamentHandicapToggleEnabled: 'tournament_handicap_toggle_enabled',
  tournamentSubstituteSkinsToggleEnabled: 'tournament_substitute_skins_toggle_enabled',
  tournamentStartTimeEnabled: 'tournament_start_time_enabled',
  holeMapEnabled: 'hole_map_enabled',
  messageHalfAndTournamentRecipientsEnabled: 'message_half_and_tournament_recipients_enabled',
} as const;

// ── Course hole map ─────────────────────────────────────────────────────────
// Tee/green coordinates per hole, imported from OpenStreetMap (or placed by
// an admin) and shown on the score entry hole map.

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type CourseHoleGeoSource = 'osm' | 'manual';

export interface CourseHoleGeoHole {
  holeNumber: number;
  tee: GeoPoint;
  green: GeoPoint;
  greenFront: GeoPoint | null;
  greenBack: GeoPoint | null;
  source: CourseHoleGeoSource;
  osmWayId?: number | null;
}

export interface CourseHoleGeo {
  courseId: number;
  latitude: number | null;
  longitude: number | null;
  holes: CourseHoleGeoHole[];
}

export interface OsmHoleGeoPreview {
  holes: CourseHoleGeoHole[];
  warnings: string[];
}

// ── Side Games ──────────────────────────────────────────────────────────────
// Optional per-foursome games (Nassau, 2v2 best ball, Bingo Bango Bongo,
// Wolf), opted into from the score entry screen. Every player still enters
// their own gross/net score exactly as normal — opting in never changes
// that, though Bingo Bango Bongo and Wolf additionally capture a few
// per-hole picks (who won an honor, who the Wolf partnered with) alongside
// score entry.

export type SideGameType = 'Nassau' | 'TwoVTwoBestBall' | 'BingoBangoBongo' | 'Wolf';
export type ScoringBasis = 'Gross' | 'Net';
export type NassauFormat = 'TeamVsTeam' | 'Individual';
export type BbbHonor = 'FirstOnGreen' | 'ClosestOnceOn' | 'FirstInHole';

export interface SideGameTeam {
  teamNumber: number;
  participantIds: number[];
  playerNames: string[];
}

export interface NassauMatch {
  sideAName: string;
  sideBName: string;
  frontStatus: string;
  backStatus: string;
  overallStatus: string;
}

export interface NassauStatus {
  matches: NassauMatch[];
}

export interface BestBallStatus {
  teamAName: string;
  teamBName: string;
  teamAHolesWon: number;
  teamBHolesWon: number;
  holesHalved: number;
  status: string;
}

export interface BbbPlayerTally {
  participantId: number;
  playerName: string;
  points: number;
}

export interface BbbHolePick {
  holeNumber: number;
  honor: BbbHonor;
  winnerParticipantId: number | null;
  winnerPlayerName: string | null;
}

export interface BbbStatus {
  standings: BbbPlayerTally[];
  picks: BbbHolePick[];
}

export interface WolfPlayerTally {
  participantId: number;
  playerName: string;
  points: number;
}

export interface WolfHolePickStatus {
  holeNumber: number;
  wolfParticipantId: number;
  wolfPlayerName: string;
  isLoneWolf: boolean;
  isBlindWolf: boolean;
  partnerParticipantId: number | null;
  partnerPlayerName: string | null;
  outcome: string | null;
}

export interface WolfStatus {
  rotationParticipantIds: number[];
  rotationPlayerNames: string[];
  /** Holes in the order the group plays them; the Wolf at index i is rotationParticipantIds[i % length]. */
  playOrderHoleNumbers: number[];
  nextWolfParticipantId: number;
  nextWolfPlayerName: string;
  /** 0 once every hole has a Wolf call. */
  nextHoleNumber: number;
  standings: WolfPlayerTally[];
  picks: WolfHolePickStatus[];
}

export interface TeeTimeSideGame {
  id: number;
  gameType: SideGameType;
  scoringBasis: ScoringBasis;
  nassauFormat: NassauFormat | null;
  teams: SideGameTeam[];
  holesEntered: number;
  totalHoles: number;
  nassau: NassauStatus | null;
  bestBall: BestBallStatus | null;
  bbb: BbbStatus | null;
  wolf: WolfStatus | null;
}

export interface TeeTimeSideGames {
  teeTimeId: number;
  eligibleGameTypes: SideGameType[];
  configuredGames: TeeTimeSideGame[];
}

// ── Player vs League Comparison ───────────────────────────────────────────────

export interface HeadToHeadComparison {
  sharedRoundsCount: number;
  grossWins: number;
  grossLosses: number;
  grossTies: number;
  netWins: number;
  netLosses: number;
  netTies: number;
  netPointsWins: number;
  netPointsLosses: number;
  netPointsTies: number;
  avgGrossDiff: number | null;
  avgNetDiff: number | null;
  avgNetPointsDiff: number | null;
  matchPlayWins: number;
  matchPlayLosses: number;
  matchPlayHalves: number;
  matchPlayPointsFor: number;
  matchPlayPointsAgainst: number;
}

export interface PlayerComparisonRow {
  playerId: number;
  playerName: string;
  flightId: number | null;
  flightName: string | null;
  isActive: boolean;
  isSubstitute: boolean;
  isTargetPlayer: boolean;
  currentHandicap: number | null;
  nineHoleHandicap: number | null;
  handicapTrend: number | null;
  bestHandicap: number | null;
  worstHandicap: number | null;
  roundsPlayed: number;
  roundsFinalized: number;
  roundsSkipped: number;
  totalHolesPlayed: number;
  averageGrossStrokes: number | null;
  averageNetStrokes: number | null;
  averageScoreToPar: number | null;
  averageGrossStablefordPoints: number | null;
  averageNetStablefordPoints: number | null;
  totalGrossStablefordPoints: number;
  totalNetStablefordPoints: number;
  averageDifferential: number | null;
  bestGrossStrokes: number | null;
  worstGrossStrokes: number | null;
  bestNetStrokes: number | null;
  worstNetStrokes: number | null;
  bestNetStablefordPoints: number | null;
  worstNetStablefordPoints: number | null;
  bestGrossStablefordPoints: number | null;
  bestDifferential: number | null;
  grossStdDev: number | null;
  netStdDev: number | null;
  netPointsStdDev: number | null;
  recentAverageGross: number | null;
  recentAverageNet: number | null;
  recentAverageNetPoints: number | null;
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  birdieOrBetterPct: number | null;
  parOrBetterPct: number | null;
  bogeyPct: number | null;
  doubleOrWorsePct: number | null;
  maxScoreHoleCount: number;
  par3Average: number | null;
  par4Average: number | null;
  par5Average: number | null;
  frontNineAverageGross: number | null;
  backNineAverageGross: number | null;
  holesWithPuttData: number;
  averagePuttsPerHole: number | null;
  onePuttPct: number | null;
  threePuttOrMorePct: number | null;
  strokesGainedPuttingTotal: number | null;
  strokesGainedPuttingPerHole: number | null;
  holesWithFairwayData: number;
  fairwaysHitPct: number | null;
  holesWithGirData: number;
  girPct: number | null;
  par3SkinsWon: number;
  par3SkinValue: number;
  ctpWins: number;
  matchPlayWins: number;
  matchPlayHalves: number;
  matchPlayLosses: number;
  matchPlayTotalPoints: number;
  matchPlayWinPct: number | null;
  headToHead: HeadToHeadComparison | null;
}

export interface MetricBenchmark {
  key: string;
  label: string;
  category: string;
  unit: string;
  lowerIsBetter: boolean;
  playerValue: number | null;
  leagueAverage: number | null;
  leagueMedian: number | null;
  leagueBest: number | null;
  leagueBestPlayerName: string | null;
  leagueBestPlayerId: number | null;
  flightAverage: number | null;
  leagueRank: number | null;
  leagueRankedCount: number;
  leaguePercentile: number | null;
  flightRank: number | null;
  flightRankedCount: number;
}

export interface HoleLeagueComparison {
  courseId: number;
  courseName: string;
  holeNumber: number;
  par: number;
  strokeIndex: number;
  playerTimesPlayed: number;
  playerAvgGross: number | null;
  playerAvgNet: number | null;
  playerAvgScoreToPar: number | null;
  playerAvgNetPoints: number | null;
  playerBestGross: number | null;
  playerWorstGross: number | null;
  leagueAvgGross: number | null;
  leagueAvgNet: number | null;
  leagueAvgScoreToPar: number | null;
  leagueScoresRecorded: number;
  flightAvgGross: number | null;
  flightAvgNet: number | null;
  flightAvgScoreToPar: number | null;
  playerGrossRank: number | null;
  leaguePlayersOnHole: number;
}

export interface PlayerLeagueComparison {
  targetPlayerId: number;
  targetPlayerName: string;
  targetFlightId: number | null;
  targetFlightName: string | null;
  seasonId: number | null;
  halfId: number | null;
  totalPlayersInLeague: number;
  playersWithFinalizedRounds: number;
  totalOpponentsFaced: number;
  overallHeadToHeadGrossWins: number;
  overallHeadToHeadGrossLosses: number;
  overallHeadToHeadGrossTies: number;
  overallHeadToHeadNetWins: number;
  overallHeadToHeadNetLosses: number;
  overallHeadToHeadNetTies: number;
  overallHeadToHeadNetPointsWins: number;
  overallHeadToHeadNetPointsLosses: number;
  overallHeadToHeadNetPointsTies: number;
  targetPlayer: PlayerComparisonRow;
  benchmarks: MetricBenchmark[];
  players: PlayerComparisonRow[];
  holeComparisons: HoleLeagueComparison[];
}

// ── Player Full Score History & Hole-by-Hole History ──────────────────────────

export interface PlayerHoleScoreHistoryItem {
  holeNumber: number;
  par: number;
  strokeIndex: number;
  grossStrokes: number;
  handicapStrokes: number;
  netStrokes: number;
  grossToPar: number;
  netToPar: number;
  grossStablefordPoints: number;
  netStablefordPoints: number;
  isMaxScore: boolean;
  putts: number | null;
  firstPuttDistanceFeet: number | null;
  fairwayHit: boolean | null;
  gir: boolean | null;
}

export interface PlayerRoundScoreHistory {
  roundId: number;
  roundDate: string;
  weekNumber: number;
  seasonId: number;
  seasonName: string;
  halfId: number | null;
  halfName: string | null;
  courseId: number;
  courseName: string;
  courseRating: number;
  slopeRating: number;
  nineHoleSide: NineHoleSide;
  roundType: RoundType;
  status: RoundStatus;
  flightName: string | null;
  handicapIndexAtTime: number;
  courseHandicap: number;
  totalPar: number | null;
  totalGrossStrokes: number | null;
  totalNetStrokes: number | null;
  grossToPar: number | null;
  netToPar: number | null;
  totalGrossStablefordPoints: number | null;
  totalNetStablefordPoints: number | null;
  scoreDifferential: number | null;
  totalPutts: number | null;
  holesWithPutts: number;
  fairwaysHit: number | null;
  fairwaysAttempted: number;
  greensInRegulation: number | null;
  girAttempted: number;
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  isWithdrawn: boolean;
  skippedWeek: boolean;
  isSubstitute: boolean;
  holes: PlayerHoleScoreHistoryItem[];
}

export interface PlayerHoleRoundEntry {
  roundId: number;
  roundDate: string;
  weekNumber: number;
  grossStrokes: number;
  netStrokes: number;
  handicapStrokes: number;
  grossToPar: number;
  netStablefordPoints: number;
  putts: number | null;
  fairwayHit: boolean | null;
  gir: boolean | null;
  isMaxScore: boolean;
}

export interface PlayerHoleCareerSummary {
  courseId: number;
  courseName: string;
  holeNumber: number;
  par: number;
  strokeIndex: number;
  timesPlayed: number;
  averageGrossStrokes: number;
  averageNetStrokes: number;
  averageScoreToPar: number;
  averageNetStablefordPoints: number;
  bestGross: number;
  worstGross: number;
  eagleOrBetterCount: number;
  birdieCount: number;
  parCount: number;
  bogeyCount: number;
  doubleBogeyOrWorseCount: number;
  averagePutts: number | null;
  fairwayHitPct: number | null;
  girPct: number | null;
  history: PlayerHoleRoundEntry[];
}

export interface ScoreHistoryFilterOption {
  id: number;
  name: string;
}

export interface PlayerScoreHistory {
  playerId: number;
  playerName: string;
  totalRounds: number;
  finalizedScoredRounds: number;
  availableSeasons: ScoreHistoryFilterOption[];
  availableCourses: ScoreHistoryFilterOption[];
  rounds: PlayerRoundScoreHistory[];
  holeSummaries: PlayerHoleCareerSummary[];
}

import { supabase, handleSupabaseError } from './client';
import { getAdminClient } from './admin';
import type { 
  Team, 
  Game, 
  TeamSeason, 
  LeagueSeason, 
  Division, 
  Quad, 
  Trophy, 
  TrophyCase, 
  TeamRecord, 
  Standings,
  WeeklyMatchup,
  TeamBio,
  FranchiseHistory,
  Draft,
  PlayoffSeedResult,
  PlayoffSeedRow,
  PlayoffPods
} from '@/types/database';

// Teams
/**
 * Every franchise ever, active or not. `teams` holds only team_id and
 * team_name — there is no `active` column, so active/inactive is a Contentful
 * question (`jaddlTeam.active`), not a Supabase one.
 */
export async function getTeams(): Promise<Team[]> {
  try {
    const query = supabase
      .from('teams')
      .select('*')
      .order('team_id'); // team_id is the primary key, not `id`

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getTeams');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getTeams');
    return [];
  }
}

export async function getTeamById(id: number): Promise<Team | null> {
  try {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('team_id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      handleSupabaseError(error, 'getTeamById');
    }

    return data;
  } catch (error) {
    handleSupabaseError(error, 'getTeamById');
    return null;
  }
}

export async function getTeamRecords(seasonYear: number): Promise<TeamRecord[]> {
  try {
    // Get all games for the season
    const games = await getGames(seasonYear);
    
    // Get all teams that played in this season
    const { data: teamSeasons, error: teamSeasonsError } = await supabase
      .from('team_seasons')
      .select(`
        *,
        team:teams(*)
      `)
      .eq('year', seasonYear) as { data: any[] | null, error: any };

    if (teamSeasonsError) {
      handleSupabaseError(teamSeasonsError, 'getTeamRecords');
      return [];
    }

    // Calculate records for each team
    const teamRecords: TeamRecord[] = [];
    
    for (const teamSeason of (teamSeasons || [])) {
      const teamId = teamSeason.team_id;
      const teamGames = games.filter(g => 
        g.home_team_id === teamId || g.away_team_id === teamId
      );

      let wins = 0;
      let losses = 0;
      let ties = 0;
      let pointsFor = 0;
      let pointsAgainst = 0;

      for (const game of teamGames) {
        if (!game.home_score || !game.away_score) continue; // Skip incomplete games
        
        const isHome = game.home_team_id === teamId;
        const teamScore = isHome ? game.home_score : game.away_score;
        const oppScore = isHome ? game.away_score : game.home_score;
        
        pointsFor += teamScore;
        pointsAgainst += oppScore;
        
        if (teamScore > oppScore) {
          wins++;
        } else if (teamScore < oppScore) {
          losses++;
        } else {
          ties++;
        }
      }

      const totalGames = wins + losses + ties;
      const winPercentage = totalGames > 0 ? wins / totalGames : 0;

      teamRecords.push({
        team_id: teamId,
        team: teamSeason.team as Team,
        wins,
        losses,
        ties,
        points_for: pointsFor,
        points_against: pointsAgainst,
        point_differential: pointsFor - pointsAgainst,
        win_percentage: winPercentage,
      });
    }

    return teamRecords.sort((a, b) => b.win_percentage - a.win_percentage);
  } catch (error) {
    handleSupabaseError(error, 'getTeamRecords');
    return [];
  }
}

export async function getAllTimeTeamRecords(): Promise<TeamRecord[]> {
  try {
    // Get all games across all years
    const games = await getGames();
    
    // Get all team seasons across all years
    const { data: teamSeasons, error: teamSeasonsError } = await supabase
      .from('team_seasons')
      .select(`
        *,
        team:teams(*)
      `) as { data: any[] | null, error: any };

    if (teamSeasonsError) {
      handleSupabaseError(teamSeasonsError, 'getAllTimeTeamRecords');
      return [];
    }

    // Group games by year and team
    const teamRecordsByYear: { [key: string]: TeamRecord } = {};
    
    for (const teamSeason of (teamSeasons || [])) {
      const teamId = teamSeason.team_id;
      const year = teamSeason.year;
      const key = `${teamId}-${year}`;
      
      const teamGames = games.filter(g => 
        g.year === year && (g.home_team_id === teamId || g.away_team_id === teamId)
      );

      let wins = 0;
      let losses = 0;
      let ties = 0;
      let pointsFor = 0;
      let pointsAgainst = 0;

      for (const game of teamGames) {
        if (!game.home_score || !game.away_score) continue; // Skip incomplete games
        
        const isHome = game.home_team_id === teamId;
        const teamScore = isHome ? game.home_score : game.away_score;
        const oppScore = isHome ? game.away_score : game.home_score;
        
        pointsFor += teamScore;
        pointsAgainst += oppScore;
        
        if (teamScore > oppScore) {
          wins++;
        } else if (teamScore < oppScore) {
          losses++;
        } else {
          ties++;
        }
      }

      const totalGames = wins + losses + ties;
      const winPercentage = totalGames > 0 ? wins / totalGames : 0;

      teamRecordsByYear[key] = {
        team_id: teamId,
        team: teamSeason.team as Team,
        year: year,
        wins,
        losses,
        ties,
        points_for: pointsFor,
        points_against: pointsAgainst,
        point_differential: pointsFor - pointsAgainst,
        win_percentage: winPercentage,
      };
    }

    return Object.values(teamRecordsByYear);
  } catch (error) {
    handleSupabaseError(error, 'getAllTimeTeamRecords');
    return [];
  }
}

export async function getTeamsByIds(ids: number[]): Promise<Team[]> {
  try {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .in('team_id', ids)
      .order('team_name');

    if (error) {
      handleSupabaseError(error, 'getTeamsByIds');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getTeamsByIds');
    return [];
  }
}

// Games
export async function getGames(
  seasonYear?: number,
  week?: number,
  teamId?: number,
  includeTeams = true
): Promise<Game[]> {
  try {
    let query = supabase.from('games');
    
    if (includeTeams) {
      query = (query as any).select(`
        *,
        home_team:home_team_id(*),
        away_team:away_team_id(*)
      `);
    } else {
      query = (query as any).select('*');
    }

    if (seasonYear) {
      query = (query as any).eq('year', seasonYear);
    }

    if (week) {
      query = (query as any).eq('week', week);
    }

    if (teamId) {
      query = (query as any).or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);
    }

    query = (query as any).order('week', { ascending: true });

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getGames');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getGames');
    return [];
  }
}

export async function getWeeklyMatchups(
  seasonYear: number,
  week: number
): Promise<WeeklyMatchup[]> {
  try {
    const games = await getGames(seasonYear, week, undefined, true);
    
    return games.map(game => ({
      game,
      home_team: game.home_team!,
      away_team: game.away_team!,
      is_completed: game.home_score !== null && game.away_score !== null,
      winner: game.home_score !== null && game.away_score !== null
        ? (game.home_score > game.away_score ? game.home_team! : game.away_team!)
        : undefined,
      margin_of_victory: game.home_score !== null && game.away_score !== null
        ? Math.abs(game.home_score - game.away_score)
        : undefined,
    }));
  } catch (error) {
    handleSupabaseError(error, 'getWeeklyMatchups');
    return [];
  }
}

/**
 * Per-season format configuration. Keeping this in one place is what lets the
 * rest of the code stay year-agnostic.
 *
 * 2025 was the pod experiment: an 8-team field where the four quad winners took
 * seeds 1-4, wildcards were ranked purely on points, and Week 14 was a play-in
 * (points counted, W-L did not), pushing playoffs to NFL week 15.
 * 2007-2024 are configured as a 6-team field: group winners on top with byes,
 * and wildcards ranked by record.
 * 2026 onward: the top three in each division (East, West) make a 6-team field,
 * and each division plays its own bracket — 2 vs 3 in round 1, the winner meets
 * the division winner in round 2, and the two division champions play the final.
 * There are no wildcards. Ryan confirmed this on 2026-12-02; the Week 11 and 12
 * recaps had shipped playoff math built on the wildcard format.
 *
 * `regularSeasonWeeks` is the last NFL week imported as a regular-season game.
 * Playoff games are NOT stored by NFL week — every season since 2007 records them
 * as rounds (week 1 = quarterfinal, 2 = semifinal, 3 = championship) with
 * playoffs=true. The Sleeper import converts weeks past this into rounds and
 * takes championship bracket games only.
 */
export interface SeasonConfig {
  playoffTeams: number;
  usesPods: boolean;
  /**
   * When set, the field is the top N of every division/quad and the bracket is
   * played inside each group until the group champions meet in the final.
   * There are no wildcards, so `wildcardRule` is null. When null, group winners
   * take the top seeds and wildcards fill the remaining spots.
   */
  qualifiersPerGroup: number | null;
  /** How wildcards are ranked; null when the season has none. */
  wildcardRule: 'points' | 'record' | null;
  /**
   * Tiebreakers applied, in order, after overall record when ordering teams
   * for seeding (within a group, between group winners, and among wildcards).
   * Ryan set 2026 onward on 2026-12-02 as division record, then head-to-head
   * (two-team ties only; three or more go straight to points), then points.
   * Earlier seasons keep head-to-head, mini round robin included, ahead of
   * group record.
   */
  seedingTiebreakers: readonly SeedingTiebreaker[];
  /**
   * Tiebreakers, after overall record, that rank a group's FINAL table — who
   * won the division and who finished 2nd or 3rd — in briefs and dossiers.
   * Before 2026 this is group record then points, the order the league used
   * (validated against the stored group trophies by `pnpm dossier --verify`).
   * From 2026 the table decides the playoff field, so it matches seeding.
   */
  standingsTiebreakers: readonly SeedingTiebreaker[];
  regularSeasonWeeks: number;
  /**
   * Regular-season weeks whose games do NOT count toward W-L-T. Points still
   * count. 2025's Week 14 was a play-in scored on points alone, so it belongs
   * here rather than as an inline `year === 2025` check at the call site —
   * anything deriving a record (W-L, streak, tiebreaks) must honour the same
   * rule or the columns silently disagree with each other.
   */
  recordExcludesWeeks: number[];
}

/**
 * - `groupRecord`: division/quad win pct.
 * - `headToHead`: head-to-head among the teams still tied. For two teams that is
 *   their series; for three or more it is a mini round robin win pct among just
 *   those teams, since pairwise h2h can be circular. Used before 2026.
 * - `headToHeadPair`: head-to-head ONLY when exactly two teams are still tied.
 *   Three or more skip it and fall through to the next key. Ryan's rule for
 *   2026 onward (2026-12-02): "In the event 3+ teams are tied in overall record
 *   and division record, the tiebreaker skips H2H entirely and goes straight
 *   to points for."
 * - `pointsFor`: total points.
 */
export type SeedingTiebreaker = 'groupRecord' | 'headToHead' | 'headToHeadPair' | 'pointsFor';

const H2H_FIRST: readonly SeedingTiebreaker[] = ['headToHead', 'groupRecord', 'pointsFor'];
const GROUP_FIRST: readonly SeedingTiebreaker[] = ['groupRecord', 'headToHeadPair', 'pointsFor'];
const GROUP_THEN_POINTS: readonly SeedingTiebreaker[] = ['groupRecord', 'pointsFor'];

export function getSeasonConfig(seasonYear: number): SeasonConfig {
  // Verified against the games table: 2007-2020 ran 13-week regular seasons,
  // 2021 onward run 14.
  const regularSeasonWeeks = seasonYear >= 2021 ? 14 : 13;

  if (seasonYear === 2025) {
    return {
      playoffTeams: 8,
      usesPods: true,
      qualifiersPerGroup: null,
      wildcardRule: 'points',
      seedingTiebreakers: H2H_FIRST,
      standingsTiebreakers: GROUP_THEN_POINTS,
      regularSeasonWeeks,
      recordExcludesWeeks: [14],
    };
  }
  if (seasonYear >= 2026) {
    return {
      playoffTeams: 6,
      usesPods: false,
      qualifiersPerGroup: 3,
      wildcardRule: null,
      seedingTiebreakers: GROUP_FIRST,
      standingsTiebreakers: GROUP_FIRST,
      regularSeasonWeeks,
      recordExcludesWeeks: [],
    };
  }
  return {
    playoffTeams: 6,
    usesPods: false,
    qualifiersPerGroup: null,
    wildcardRule: 'record',
    seedingTiebreakers: H2H_FIRST,
    standingsTiebreakers: GROUP_THEN_POINTS,
    regularSeasonWeeks,
    recordExcludesWeeks: [],
  };
}

/**
 * The single predicate for "does this game count toward a team's record?"
 * Playoff games never do — they are stored with `week` holding the ROUND
 * (1-3), so they also sort as if they were early-season games. Both the W-L
 * tally and the streak walk must filter through this.
 */
export function countsTowardRecord(game: Game, config: SeasonConfig): boolean {
  if (game.playoffs) return false;
  if (config.recordExcludesWeeks.includes(game.week)) return false;
  return true;
}

/**
 * Label for a playoff game. `week` on a playoff game holds the ROUND, not the
 * NFL week — 1 = quarterfinal, 2 = semifinal, 3 = championship, every season
 * since 2007.
 *
 * This is deliberately year-independent. `scores/page.tsx` used to carry four
 * copies of a variant that special-cased 2025 as weeks 15/16/17; since no
 * playoff game is ever stored with a week above 3, those branches never
 * matched and silently produced "Playoff Week 2" in the page heading while the
 * week selector — which used the round mapping — said "Semifinals" for the
 * same game.
 */
export function getPlayoffRoundLabel(round: number): string {
  switch (round) {
    case 1: return 'Quarterfinals';
    case 2: return 'Semifinals';
    case 3: return 'Championship';
    default: return `Playoff Week ${round}`;
  }
}

/** Label for any game, playoff or regular. */
export function getGameWeekLabel(game: Pick<Game, 'week' | 'playoffs'>): string {
  return game.playoffs ? getPlayoffRoundLabel(game.week) : `Week ${game.week}`;
}

export interface SeasonState {
  /** Newest row in league_seasons — may be configured but not yet played. */
  configuredSeason: LeagueSeason | null;
  /** Newest season that actually has games. What the site should display. */
  activeSeason: LeagueSeason | null;
  /** Whether configuredSeason has any recorded games. */
  hasStarted: boolean;
}

/**
 * Distinguishes "the season we have set up" from "the season being played".
 *
 * Creating next year's league_seasons row used to flip the whole site to that
 * year immediately, so between the championship and Week 1 — roughly eight
 * months — standings rendered empty. Callers that just want something to show
 * should use `activeSeason`; `hasStarted` is the hook for offseason UI.
 */
export async function getSeasonState(): Promise<SeasonState> {
  try {
    const { data: seasons, error } = await supabase
      .from('league_seasons')
      .select('*')
      .order('year', { ascending: false });

    if (error) handleSupabaseError(error, 'getSeasonState');
    const ordered = (seasons || []) as LeagueSeason[];
    if (ordered.length === 0) {
      return { configuredSeason: null, activeSeason: null, hasStarted: false };
    }

    const { data: playedYears, error: gamesError } = await supabase
      .from('games')
      .select('year')
      .order('year', { ascending: false })
      .limit(1000);

    if (gamesError) handleSupabaseError(gamesError, 'getSeasonState');
    const played = new Set((playedYears || []).map((g: any) => g.year));

    const configuredSeason = ordered[0];
    const activeSeason = ordered.find(s => played.has(s.year)) ?? configuredSeason;

    return {
      configuredSeason,
      activeSeason,
      hasStarted: played.has(configuredSeason.year),
    };
  } catch (error) {
    handleSupabaseError(error, 'getSeasonState');
    return { configuredSeason: null, activeSeason: null, hasStarted: false };
  }
}

/** Win pct within a team's division/quad, whichever the season uses. */
function getGroupWinPct(record: TeamRecord): number {
  const groupWins = (record as any).quad_wins ?? record.division_wins ?? 0;
  const groupLosses = (record as any).quad_losses ?? record.division_losses ?? 0;
  const groupTies = (record as any).quad_ties ?? record.division_ties ?? 0;
  const total = groupWins + groupLosses + groupTies;
  return total > 0 ? (groupWins + groupTies * 0.5) / total : 0;
}

/** Head-to-head wins keyed `${winnerId}:${loserId}`, regular season only. */
export type HeadToHead = Map<string, number>;

type HeadToHeadGame = Pick<Game, 'playoffs' | 'home_team_id' | 'away_team_id' | 'home_score' | 'away_score'>;

/** Pass one season's games; regular-season, decisive games only. */
export function buildHeadToHead(games: HeadToHeadGame[]): HeadToHead {
  const h2h: HeadToHead = new Map();

  games.forEach(game => {
    if (game.playoffs) return;
    if (game.home_score === null || game.away_score === null) return;
    if (game.home_score === game.away_score) return; // ties create no edge

    const winner = game.home_score! > game.away_score! ? game.home_team_id : game.away_team_id;
    const loser = game.home_score! > game.away_score! ? game.away_team_id : game.home_team_id;
    const key = `${winner}:${loser}`;
    h2h.set(key, (h2h.get(key) || 0) + 1);
  });

  return h2h;
}

/** How `orderByTiebreakers` reads each tiebreaker off whatever shape it ranks. */
export interface TiebreakView<T> {
  id: (t: T) => number;
  /** Overall win pct. */
  record: (t: T) => number;
  /** Division/quad win pct. */
  groupRecord: (t: T) => number;
  pointsFor: (t: T) => number;
}

/**
 * Mini round robin win pct among `tied`, using only games between them. For a
 * pair this is simply their head-to-head series. A team with no games against
 * the others scores 0.
 */
function headToHeadPct<T>(tied: T[], id: (t: T) => number, h2h: HeadToHead): Map<number, number> {
  const pct = new Map<number, number>();
  tied.forEach(a => {
    let wins = 0;
    let losses = 0;
    tied.forEach(b => {
      if (id(a) === id(b)) return;
      wins += h2h.get(`${id(a)}:${id(b)}`) || 0;
      losses += h2h.get(`${id(b)}:${id(a)}`) || 0;
    });
    pct.set(id(a), wins + losses > 0 ? wins / (wins + losses) : 0);
  });
  return pct;
}

export type TieKey = 'record' | SeedingTiebreaker;

/**
 * Order `items` by the first key, then break each remaining tie with the next
 * key, applied only to the teams still tied. Head-to-head is computed among
 * exactly those teams, which is why this partitions rather than chaining one
 * comparator: a comparator would compare head-to-head pairwise, which can be
 * circular and makes the order depend on input order. Ties that survive every
 * key keep their input order.
 *
 * This is the one implementation of the league's tiebreakers; seeding, briefs
 * and team dossiers all rank through it so they cannot name different winners.
 */
export function orderByTiebreakers<T>(
  items: T[],
  keys: readonly TieKey[],
  view: TiebreakView<T>,
  h2h: HeadToHead
): T[] {
  if (items.length < 2 || keys.length === 0) return items;
  const [key, ...rest] = keys;

  // Pairs only: a tie of three or more passes through untouched to the next key.
  if (key === 'headToHeadPair' && items.length > 2) {
    return orderByTiebreakers(items, rest, view, h2h);
  }

  let score: (t: T) => number;
  if (key === 'headToHead' || key === 'headToHeadPair') {
    const pct = headToHeadPct(items, view.id, h2h);
    score = t => pct.get(view.id(t)) ?? 0;
  } else {
    score = view[key];
  }

  const sorted = [...items].sort((a, b) => score(b) - score(a));
  const ordered: T[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && score(sorted[j + 1]) === score(sorted[i])) j++;
    ordered.push(...orderByTiebreakers(sorted.slice(i, j + 1), rest, view, h2h));
    i = j + 1;
  }
  return ordered;
}

const TEAM_RECORD_VIEW: TiebreakView<TeamRecord> = {
  id: t => t.team_id,
  record: t => t.win_percentage,
  groupRecord: getGroupWinPct,
  pointsFor: t => t.points_for,
};

/**
 * Order teams for playoff seeding: overall record, then the season's
 * `seedingTiebreakers` in order (see `getSeasonConfig`).
 */
export function sortForSeeding(
  records: TeamRecord[],
  h2h: HeadToHead,
  tiebreakers: readonly SeedingTiebreaker[]
): TeamRecord[] {
  return orderByTiebreakers(records, ['record', ...tiebreakers], TEAM_RECORD_VIEW, h2h);
}

// Standings calculation
export async function calculateStandings(seasonYear: number): Promise<Standings> {
  try {
    const [games, teams, teamSeasons, leagueSeasons] = await Promise.all([
      getGames(seasonYear, undefined, undefined, false),
      getTeams(),
      getTeamSeasons(seasonYear),
      getLeagueSeasons(),
    ]);
    
    // Get league structure info for this year
    const currentLeagueSeason = leagueSeasons.find(ls => ls.year === seasonYear);
    const structureType = currentLeagueSeason?.structure_type || 'single_league';
    
    // Fetch divisions and quads based on structure type
    let divisions: Division[] = [];
    let quads: Quad[] = [];
    
    if (structureType === 'divisions') {
      divisions = await getDivisions();
    } else if (structureType === 'quads') {
      quads = await getQuads();
    }

    // Per-season record rules live in getSeasonConfig, not inline here.
    const seasonConfig = getSeasonConfig(seasonYear);
    const is2025 = seasonYear === 2025;
    // Division/quad standings stop at the last week that counts toward record.
    const divisionCutoffWeek = is2025 ? 13 : 14;

    const teamRecords: Map<number, TeamRecord> = new Map();

    // Build quick lookup for each team's division and quad for this season
    const teamIdToDivisionId: Map<number, number | null | undefined> = new Map();
    const teamIdToQuadId: Map<number, number | null | undefined> = new Map();
    teamSeasons.forEach(ts => {
      teamIdToDivisionId.set(ts.team_id, ts.division_id);
      teamIdToQuadId.set(ts.team_id, ts.quad_id);
    });

    // Initialize team records
    teams.forEach(team => {
      teamRecords.set(team.team_id, {
        team_id: team.team_id,
        team,
        wins: 0,
        losses: 0,
        ties: 0,
        points_for: 0,
        points_against: 0,
        point_differential: 0,
        win_percentage: 0,
        division_wins: 0,
        division_losses: 0,
        division_ties: 0,
      });
    });

    // Calculate records from completed games
    games.forEach(game => {
      if (game.home_score !== null && game.away_score !== null) {
        const homeRecord = teamRecords.get(game.home_team_id);
        const awayRecord = teamRecords.get(game.away_team_id);

        if (homeRecord && awayRecord) {
          // Always include points in totals (for wildcard calculations and points title)
          homeRecord.points_for += game.home_score!;
          homeRecord.points_against += game.away_score!;
          awayRecord.points_for += game.away_score!;
          awayRecord.points_against += game.home_score!;

          // Single source of truth — the streak walk below uses this same
          // predicate, so W-L and streak cannot disagree.
          const isRegularSeason = !game.playoffs;

          if (countsTowardRecord(game, seasonConfig)) {
            if (game.home_score! > game.away_score!) {
              homeRecord.wins++;
              awayRecord.losses++;
            } else if (game.away_score! > game.home_score!) {
              awayRecord.wins++;
              homeRecord.losses++;
            } else {
              homeRecord.ties++;
              awayRecord.ties++;
            }
          }

          // Division record updates (only if both teams share a valid division, regular season only, and within cutoff week)
          const homeDivisionId = teamIdToDivisionId.get(game.home_team_id);
          const awayDivisionId = teamIdToDivisionId.get(game.away_team_id);
          const isDivisionGame = homeDivisionId !== null && homeDivisionId !== undefined && homeDivisionId === awayDivisionId;
          const isDivisionEligible = isRegularSeason && game.week <= divisionCutoffWeek;

          if (isDivisionGame && isDivisionEligible) {
            if (game.home_score! > game.away_score!) {
              homeRecord.division_wins = (homeRecord.division_wins || 0) + 1;
              awayRecord.division_losses = (awayRecord.division_losses || 0) + 1;
            } else if (game.away_score! > game.home_score!) {
              awayRecord.division_wins = (awayRecord.division_wins || 0) + 1;
              homeRecord.division_losses = (homeRecord.division_losses || 0) + 1;
            } else {
              homeRecord.division_ties = (homeRecord.division_ties || 0) + 1;
              awayRecord.division_ties = (awayRecord.division_ties || 0) + 1;
            }
          }

          // Quad record updates (only if both teams share a valid quad, regular season only, and within cutoff week)
          const homeQuadId = teamIdToQuadId.get(game.home_team_id);
          const awayQuadId = teamIdToQuadId.get(game.away_team_id);
          const isQuadGame = homeQuadId !== null && homeQuadId !== undefined && homeQuadId === awayQuadId;

          if (isQuadGame && isDivisionEligible) {
            if (game.home_score! > game.away_score!) {
              homeRecord.quad_wins = (homeRecord.quad_wins || 0) + 1;
              awayRecord.quad_losses = (awayRecord.quad_losses || 0) + 1;
            } else if (game.away_score! > game.home_score!) {
              awayRecord.quad_wins = (awayRecord.quad_wins || 0) + 1;
              homeRecord.quad_losses = (homeRecord.quad_losses || 0) + 1;
            } else {
              homeRecord.quad_ties = (homeRecord.quad_ties || 0) + 1;
              awayRecord.quad_ties = (awayRecord.quad_ties || 0) + 1;
            }
          }
        }
      }
    });

    // Calculate win percentages, point differentials, and streaks
    teamRecords.forEach(record => {
      const totalGames = record.wins + record.losses + record.ties;
      record.win_percentage = totalGames > 0 ? (record.wins + record.ties * 0.5) / totalGames : 0;
      record.point_differential = record.points_for - record.points_against;
      
      // Calculate current streak.
      //
      // Must use the SAME predicate as the W-L tally above. Two ways this
      // previously went wrong:
      //   1. Playoff games were included. They store `week` as the ROUND (1-3),
      //      so they sorted in among early regular-season weeks rather than at
      //      the end. Latent in practice — the backward walk breaks before
      //      reaching them — but it would surface for an undefeated season.
      //   2. Weeks excluded from the record (2025's points-only Week 14 play-in)
      //      still counted toward the streak, so every 2025 streak was off by
      //      one and two of them pointed the wrong direction entirely.
      const teamGames = games
        .filter(g =>
          (g.home_team_id === record.team_id || g.away_team_id === record.team_id) &&
          g.home_score !== null &&
          g.away_score !== null &&
          countsTowardRecord(g, seasonConfig)
        )
        .sort((a, b) => a.week - b.week); // safe now: regular-season weeks only
      
      let streak = 0;
      let streakType: 'W' | 'L' | 'T' | null = null;
      
      // Loop backwards through games to find current streak
      for (let i = teamGames.length - 1; i >= 0; i--) {
        const game = teamGames[i];
        const isHome = game.home_team_id === record.team_id;
        const teamScore = isHome ? game.home_score! : game.away_score!;
        const oppScore = isHome ? game.away_score! : game.home_score!;
        
        let result: 'W' | 'L' | 'T';
        if (teamScore > oppScore) {
          result = 'W';
        } else if (teamScore < oppScore) {
          result = 'L';
        } else {
          result = 'T';
        }
        
        if (streakType === null) {
          streakType = result;
          streak = 1;
        } else if (streakType === result) {
          streak++;
        } else {
          break; // Streak is broken
        }
      }
      
      record.streak = streakType ? `${streakType}${streak}` : '-';
    });

    // Filter out teams with 0 games (not part of league that year)
    const activeRecords = Array.from(teamRecords.values()).filter(record => 
      (record.wins + record.losses + record.ties) > 0
    );
    
    const sortedRecords = activeRecords.sort((a, b) => {
      // 1) Overall record (win %)
      if (a.win_percentage !== b.win_percentage) {
        return b.win_percentage - a.win_percentage;
      }
      // 2) Division/Quad record
      const aGroup = getGroupWinPct(a);
      const bGroup = getGroupWinPct(b);
      if (aGroup !== bGroup) {
        return bGroup - aGroup;
      }
      // 3) Points scored
      return b.points_for - a.points_for;
    });

    const standings: Standings = {
      season_year: seasonYear,
      overall: sortedRecords,
    };

    // Group by divisions based on team_seasons data
    const divisionsMap = new Map<number, TeamRecord[]>();
    const quadsMap = new Map<number, TeamRecord[]>();
    
    teamSeasons.forEach(ts => {
      const teamRecord = sortedRecords.find(record => record.team_id === ts.team_id);
      if (teamRecord) {
        // Group by division_id if it exists
        if (ts.division_id !== null && ts.division_id !== undefined) {
          if (!divisionsMap.has(ts.division_id)) {
            divisionsMap.set(ts.division_id, []);
          }
          divisionsMap.get(ts.division_id)!.push(teamRecord);
        }
        
        // Group by quad_id if it exists
        if (ts.quad_id !== null && ts.quad_id !== undefined) {
          if (!quadsMap.has(ts.quad_id)) {
            quadsMap.set(ts.quad_id, []);
          }
          quadsMap.get(ts.quad_id)!.push(teamRecord);
        }
      }
    });

    // Create division standings if divisions exist
    if (divisionsMap.size > 0 && divisions.length > 0) {
      standings.divisions = {};
      divisionsMap.forEach((teams, divisionId) => {
        const division = divisions.find(d => d.division_id === divisionId);
        const divisionName = division?.division_name || `Division ${divisionId}`;
        
        // Sort teams within the division
        const sortedDivisionTeams = teams.sort((a, b) => {
          if (a.win_percentage !== b.win_percentage) {
            return b.win_percentage - a.win_percentage;
          }
          const aGroup = getGroupWinPct(a);
          const bGroup = getGroupWinPct(b);
          if (aGroup !== bGroup) {
            return bGroup - aGroup;
          }
          return b.points_for - a.points_for;
        });
        standings.divisions![divisionName] = sortedDivisionTeams;
      });
    }

    // Create quad standings if quads exist
    if (quadsMap.size > 0 && quads.length > 0) {
      standings.quads = {};
      quadsMap.forEach((teams, quadId) => {
        const quad = quads.find(q => q.quad_id === quadId);
        const quadName = quad?.quad_name || `Quad ${quadId}`;
        
        // Sort teams within the quad
        const sortedQuadTeams = teams.sort((a, b) => {
          if (a.win_percentage !== b.win_percentage) {
            return b.win_percentage - a.win_percentage;
          }
          const aGroup = getGroupWinPct(a);
          const bGroup = getGroupWinPct(b);
          if (aGroup !== bGroup) {
            return bGroup - aGroup;
          }
          return b.points_for - a.points_for;
        });
        standings.quads![quadName] = sortedQuadTeams;
      });
    }

    return standings;
  } catch (error) {
    handleSupabaseError(error, 'calculateStandings');
    return {
      season_year: seasonYear,
      overall: [],
    };
  }
}

/**
 * True when a season already has playoff games recorded.
 *
 * Playoff results are stored as rounds (playoffs=true, week 1-3), so their
 * presence means the bracket actually played out. For those seasons the games
 * table is the historical record; anything `calculatePlayoffSeeds` derives is a
 * recomputation from today's data and may not match what really happened —
 * verified: the computed field diverges from the actual field for 2014 and 2018.
 */
export async function hasRecordedPlayoffs(seasonYear: number): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('games')
      .select('week')
      .eq('year', seasonYear)
      .eq('playoffs', true)
      .limit(1);

    if (error) {
      handleSupabaseError(error, 'hasRecordedPlayoffs');
      return false;
    }

    return (data || []).length > 0;
  } catch (error) {
    handleSupabaseError(error, 'hasRecordedPlayoffs');
    return false;
  }
}

/**
 * Calculate playoff seeds for a given season.
 *
 * The shape comes from `getSeasonConfig` and adapts to however many groups the
 * season has:
 *   - 2025: 4 quad winners (seeds 1-4) + 4 wildcards by points (seeds 5-8)
 *   - 2007-2024: group winners on top, wildcards by record fill the rest
 *   - 2026 onward (`qualifiersPerGroup: 3`): the top three in each division, no
 *     wildcards. Each result carries `group` and `groupSeed`, and THOSE define
 *     the bracket (2 vs 3 inside the division, then the division winner). The
 *     league-wide `seed` is a label only: division winners 1-2, second places
 *     3-4, third places 5-6, each pair ordered by the seeding tiebreakers.
 *
 * Order within a group (and between groups for the seed label) is overall
 * record, then `config.seedingTiebreakers`: for 2026 onward division record →
 * head-to-head → points; before that head-to-head → group record → points.
 *
 * Returns calculated seed results; does not save to the database.
 *
 * Refuses seasons whose playoffs already happened, so projected seeds can't be
 * mistaken for the historical bracket. Pass `allowCompletedSeason` when a
 * projection over a finished season is genuinely what you want.
 */
export async function calculatePlayoffSeeds(
  seasonYear: number,
  options: { allowCompletedSeason?: boolean } = {}
): Promise<PlayoffSeedResult[]> {
  if (!options.allowCompletedSeason && (await hasRecordedPlayoffs(seasonYear))) {
    throw new Error(
      `${seasonYear} already has playoff games recorded, so these seeds would be a projection ` +
        `rather than what actually happened — the real bracket is in the games table ` +
        `(playoffs=true, week = round). Pass { allowCompletedSeason: true } to compute anyway.`
    );
  }

  try {
    const [standings, teams, leagueSeasons, games] = await Promise.all([
      calculateStandings(seasonYear),
      getTeams(),
      getLeagueSeasons(),
      getGames(seasonYear, undefined, undefined, false),
    ]);

    const config = getSeasonConfig(seasonYear);
    const currentLeagueSeason = leagueSeasons.find(ls => ls.year === seasonYear);
    const structureType = currentLeagueSeason?.structure_type || 'single_league';

    const teamMap = new Map(teams.map(t => [t.team_id, t]));
    const h2h = buildHeadToHead(games);

    // Group standings for whichever structure this season used, each ordered
    // under the full tiebreaker chain.
    const groupStandings: Record<string, TeamRecord[]> =
      structureType === 'quads' && standings.quads
        ? standings.quads
        : structureType === 'divisions' && standings.divisions
        ? standings.divisions
        : {};
    const orderedGroups = Object.entries(groupStandings).map(
      ([name, records]) => [name, sortForSeeding(records, h2h, config.seedingTiebreakers)] as const
    );

    const groupOf = new Map<number, { group: string; groupSeed: number }>();
    orderedGroups.forEach(([group, ordered]) =>
      ordered.forEach((r, i) => groupOf.set(r.team_id, { group, groupSeed: i + 1 }))
    );

    const toSeed = (
      record: TeamRecord,
      seed: number,
      isGroupWinner: boolean,
      isWildcard: boolean
    ): PlayoffSeedResult | null => {
      const team = teamMap.get(record.team_id);
      if (!team) return null;
      const place = groupOf.get(record.team_id);
      return {
        seed,
        team_id: record.team_id,
        team,
        teamRecord: record,
        isDivisionWinner: isGroupWinner,
        isWildcard,
        group: place?.group ?? null,
        groupSeed: place?.groupSeed ?? null,
      };
    };

    // Top N per group, no wildcards. Seed numbers go by group place first, then
    // the tiebreakers across groups; the bracket itself pairs within a group.
    if (config.qualifiersPerGroup !== null) {
      const perGroup = config.qualifiersPerGroup;
      const seeds: PlayoffSeedResult[] = [];
      for (let place = 0; place < perGroup; place++) {
        const atPlace = orderedGroups
          .map(([, ordered]) => ordered[place])
          .filter((r): r is TeamRecord => r !== undefined);
        sortForSeeding(atPlace, h2h, config.seedingTiebreakers).forEach(r => {
          const s = toSeed(r, seeds.length + 1, place === 0, false);
          if (s) seeds.push(s);
        });
      }
      return seeds;
    }

    // Group winners on top, ordered against each other; wildcards fill the rest.
    const groupWinners = new Set<number>(
      orderedGroups.filter(([, ordered]) => ordered.length > 0).map(([, ordered]) => ordered[0].team_id)
    );

    const winnerRecords = sortForSeeding(
      standings.overall.filter(record => groupWinners.has(record.team_id)),
      h2h,
      config.seedingTiebreakers
    );

    const remainingSpots = Math.max(0, config.playoffTeams - winnerRecords.length);
    const nonWinners = standings.overall.filter(record => !groupWinners.has(record.team_id));

    const wildcardRecords = (
      config.wildcardRule === 'points'
        ? [...nonWinners].sort((a, b) => b.points_for - a.points_for)
        : sortForSeeding(nonWinners, h2h, config.seedingTiebreakers)
    ).slice(0, remainingSpots);

    const seeds = [
      ...winnerRecords.map((r, i) => toSeed(r, i + 1, true, false)),
      ...wildcardRecords.map((r, i) => toSeed(r, winnerRecords.length + i + 1, false, true)),
    ].filter((s): s is PlayoffSeedResult => s !== null);

    return seeds.sort((a, b) => a.seed - b.seed);
  } catch (error) {
    handleSupabaseError(error, 'calculatePlayoffSeeds');
    return [];
  }
}

/**
 * Save playoff seeds to database with pod assignments.
 *
 * Pods are a 2025-only concept: seeds 1-2 get pod=NULL (byes), Pod A = seeds
 * 3,5,8 and Pod B = seeds 4,6,7. Every other season stores pod=NULL throughout.
 *
 * This deletes and re-inserts every seed row for the season, so it refuses
 * seasons whose playoffs already happened — re-seeding those would silently
 * replace the stored bracket with a recomputation from current data.
 */
export async function savePlayoffSeeds(
  seasonYear: number,
  options: { force?: boolean } = {}
): Promise<PlayoffSeedRow[]> {
  if (!options.force && (await hasRecordedPlayoffs(seasonYear))) {
    throw new Error(
      `Refusing to re-seed ${seasonYear}: that season's playoffs are already recorded. ` +
        `Saving now would replace the stored seeding with a recomputation from current data ` +
        `(the stored 2025 rows, for example, predate later score corrections). ` +
        `Pass { force: true } to override.`
    );
  }

  try {
    const config = getSeasonConfig(seasonYear);
    // Guarded above: reaching here means the season is unfinished or force was set.
    const calculatedSeeds = await calculatePlayoffSeeds(seasonYear, { allowCompletedSeason: true });

    if (calculatedSeeds.length !== config.playoffTeams) {
      throw new Error(
        `Expected ${config.playoffTeams} playoff seeds for ${seasonYear}, got ${calculatedSeeds.length}. ` +
          `Check that league_seasons and team_seasons are populated for this year.`
      );
    }

    // Delete existing seeds for this season
    // Service-role client: RLS permits the anon key to read, never to write.
    const { error: deleteError } = await getAdminClient()
      .from('playoff_seeds')
      .delete()
      .eq('season_year', seasonYear);

    if (deleteError) {
      throw deleteError;
    }

    // Determine pod assignments (pod-format seasons only)
    const getPod = (seed: number): 'A' | 'B' | null => {
      if (!config.usesPods) return null;
      if (seed <= 2) return null; // Seeds 1-2 get byes
      if ([3, 5, 8].includes(seed)) return 'A';
      if ([4, 6, 7].includes(seed)) return 'B';
      return null;
    };

    // Insert seeds with pod assignments
    const seedsToInsert = calculatedSeeds.map(seed => ({
      season_year: seasonYear,
      team_id: seed.team_id,
      seed: seed.seed,
      is_division_winner: seed.isDivisionWinner,
      is_wildcard: seed.isWildcard,
      pod: getPod(seed.seed),
    }));

    const { data, error } = await getAdminClient()
      .from('playoff_seeds')
      .insert(seedsToInsert as any)
      .select();

    if (error) {
      throw error;
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'savePlayoffSeeds');
    throw error;
  }
}

/**
 * Get playoff seeds from database for a season
 */
export async function getPlayoffSeeds(seasonYear: number): Promise<PlayoffSeedRow[]> {
  try {
    const { data, error } = await supabase
      .from('playoff_seeds')
      .select('*')
      .eq('season_year', seasonYear)
      .order('seed', { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getPlayoffSeeds');
    return [];
  }
}

/**
 * Get playoff pod structure for Week 15 from database
 * For 2025: Pod A (seeds 3, 5, 8), Pod B (seeds 4, 6, 7), Seeds 1-2 get byes
 */
export async function getPlayoffPods(seasonYear: number, week: number): Promise<PlayoffPods | null> {
  // Only apply pod structure for 2025, Week 15
  if (seasonYear !== 2025 || week !== 15) {
    return null;
  }

  try {
    // Get seeds from database (should be saved after Week 14)
    const seedRows = await getPlayoffSeeds(seasonYear);
    
    if (seedRows.length < 8) {
      return null; // Seeds not saved yet
    }

    // Get teams for the seed rows
    const teams = await getTeams();
    const teamMap = new Map(teams.map(t => [t.team_id, t]));

    const byes = seedRows
      .filter(s => s.pod === null && s.seed <= 2)
      .map(seed => ({
        seed: seed.seed,
        team_id: seed.team_id,
        team: teamMap.get(seed.team_id)!,
      }));

    const podA = seedRows
      .filter(s => s.pod === 'A')
      .map(seed => ({
        seed: seed.seed,
        team_id: seed.team_id,
        team: teamMap.get(seed.team_id)!,
      }));

    const podB = seedRows
      .filter(s => s.pod === 'B')
      .map(seed => ({
        seed: seed.seed,
        team_id: seed.team_id,
        team: teamMap.get(seed.team_id)!,
      }));

    return {
      byes,
      podA,
      podB,
    };
  } catch (error) {
    handleSupabaseError(error, 'getPlayoffPods');
    return null;
  }
}

/**
 * Determine which teams advance from Week 15 pods based on highest scores
 * Returns the advancing teams from each pod
 */
export async function getPodWinners(seasonYear: number, week: number): Promise<{
  podAWinner: { team_id: number; seed: number; score: number } | null;
  podBWinner: { team_id: number; seed: number; score: number } | null;
} | null> {
  if (seasonYear !== 2025 || week !== 15) {
    return null;
  }

  try {
    const pods = await getPlayoffPods(seasonYear, week);
    if (!pods) return null;

    const week15Games = await getGames(seasonYear, week, undefined, false);
    
    // Get scores for each team in the pods
    const getTeamWeek15Score = (teamId: number): number => {
      const game = week15Games.find(g => 
        (g.home_team_id === teamId || g.away_team_id === teamId) &&
        g.home_score !== null && 
        g.away_score !== null
      );
      if (!game) return 0;
      return game.home_team_id === teamId ? game.home_score! : game.away_score!;
    };

    // Find highest scorer in Pod A
    let podAWinner: { team_id: number; seed: number; score: number } | null = null;
    pods.podA.forEach(team => {
      const score = getTeamWeek15Score(team.team_id);
      if (!podAWinner || score > podAWinner.score) {
        podAWinner = { team_id: team.team_id, seed: team.seed, score };
      }
    });

    // Find highest scorer in Pod B
    let podBWinner: { team_id: number; seed: number; score: number } | null = null;
    pods.podB.forEach(team => {
      const score = getTeamWeek15Score(team.team_id);
      if (!podBWinner || score > podBWinner.score) {
        podBWinner = { team_id: team.team_id, seed: team.seed, score };
      }
    });

    return { podAWinner, podBWinner };
  } catch (error) {
    handleSupabaseError(error, 'getPodWinners');
    return null;
  }
}

// Team Seasons
export async function getTeamSeasons(seasonYear?: number): Promise<TeamSeason[]> {
  try {
    let query = supabase
      .from('team_seasons')
      .select(`
        *
      `);
      // Note: Skip foreign key joins since divisions/quads tables don't exist
      // team:team_id(*),
      // division:division_id(*),
      // quad:quad_id(*)
      // Note: active column may not exist, so skip the filter for now
      // .eq('active', true);

    if (seasonYear) {
      query = (query as any).eq('year', seasonYear);
    }

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getTeamSeasons');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getTeamSeasons');
    return [];
  }
}

// League Seasons
/**
 * The season the site should show by default: the newest season that has
 * games, NOT simply the newest row in league_seasons.
 *
 * This used to be `max(year)`, so adding next year's row flipped every page to
 * a season with no games in it — standings rendered an empty table for the
 * ~8 months between the championship and Week 1.
 *
 * Use `getSeasonState()` when you need to tell "configured" from "started",
 * e.g. to switch the home page into offseason mode.
 */
export async function getCurrentSeason(): Promise<LeagueSeason | null> {
  const { activeSeason } = await getSeasonState();
  return activeSeason;
}

export async function getLeagueSeasons(): Promise<LeagueSeason[]> {
  try {
    const { data, error } = await supabase
      .from('league_seasons')
      .select('*')
      .order('year', { ascending: false });

    if (error) {
      handleSupabaseError(error, 'getLeagueSeasons');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getLeagueSeasons');
    return [];
  }
}

export async function getAvailableYears(): Promise<number[]> {
  try {
    const { data, error } = await supabase
      .from('games')
      .select('year')
      .order('year', { ascending: false });

    if (error) {
      handleSupabaseError(error, 'getAvailableYears');
    }

    // Get unique years
    const years = Array.from(new Set((data || []).map((game: any) => game.year)));
    return years.sort((a, b) => b - a);
  } catch (error) {
    handleSupabaseError(error, 'getAvailableYears');
    return [];
  }
}

// Divisions and Quads
export async function getDivisions(): Promise<Division[]> {
  try {
    const { data, error } = await supabase
      .from('divisions')
      .select('*')
      .order('division_id');

    if (error) {
      handleSupabaseError(error, 'getDivisions');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getDivisions');
    return [];
  }
}

export async function getQuads(): Promise<Quad[]> {
  try {
    const { data, error } = await supabase
      .from('quads')
      .select('*')
      .order('quad_id');

    if (error) {
      handleSupabaseError(error, 'getQuads');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getQuads');
    return [];
  }
}

// Trophies
export async function getTrophies(): Promise<Trophy[]> {
  try {
    const { data, error } = await supabase
      .from('trophies')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      handleSupabaseError(error, 'getTrophies');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getTrophies');
    return [];
  }
}

export async function getTrophyCase(
  seasonYear?: number,
  teamId?: number
): Promise<TrophyCase[]> {
  try {
    let query = supabase
      .from('trophy_case')
      .select(`
        *,
        trophy:trophy_id(*),
        team:team_id(*)
      `)
      .order('year', { ascending: false });

    if (seasonYear) {
      query = (query as any).eq('year', seasonYear);
    }

    if (teamId) {
      query = (query as any).eq('team_id', teamId);
    }

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getTrophyCase');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getTrophyCase');
    return [];
  }
}

// Team Bios
/**
 * The franchise's owner, location and first year. One row per team — this used
 * to take a `seasonYear` and filter on a `season_year` column that does not
 * exist, so it errored and returned null for every team.
 */
export async function getTeamBio(teamId: number): Promise<TeamBio | null> {
  try {
    const { data, error } = await supabase
      .from('team_bios')
      .select('*')
      .eq('team_id', teamId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      handleSupabaseError(error, 'getTeamBio');
    }

    return data;
  } catch (error) {
    handleSupabaseError(error, 'getTeamBio');
    return null;
  }
}

// Franchise History
/**
 * A franchise's former names, oldest first. This is a name lineage, not a
 * change log — it previously ordered by a `change_date` column that does not
 * exist, so every call errored.
 *
 * Rows may repeat the team's current name; callers presenting these as
 * *former* names should dedupe against `teams.team_name`.
 */
export async function getFranchiseHistory(teamId?: number): Promise<FranchiseHistory[]> {
  try {
    let query = supabase
      .from('franchise_history')
      .select('*')
      .order('team_id')
      .order('franchise_order');

    if (teamId) {
      query = (query as any).eq('team_id', teamId);
    }

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getFranchiseHistory');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getFranchiseHistory');
    return [];
  }
}

// Draft History
/**
 * Draft ORDER — which slot a team held in a given year. No players, rounds or
 * positions are recorded, and the table stops after 2020.
 *
 * Previously filtered and ordered on `season_year`, which does not exist here.
 */
export async function getDraftHistory(
  year?: number,
  teamId?: number
): Promise<Draft[]> {
  try {
    let query = supabase
      .from('drafts')
      .select('*')
      .order('year', { ascending: false })
      .order('pick', { ascending: true });

    if (year) {
      query = (query as any).eq('year', year);
    }

    if (teamId) {
      query = (query as any).eq('team_id', teamId);
    }

    const { data, error } = await (query as any);

    if (error) {
      handleSupabaseError(error, 'getDraftHistory');
    }

    return data || [];
  } catch (error) {
    handleSupabaseError(error, 'getDraftHistory');
    return [];
  }
}

// Survivor
export interface SurvivorEntry {
  year: number;
  week: number;
  team_id: number;
  score: number | null;
  eliminated: boolean;
  team?: Team;
}

export interface SurvivorData {
  year: number;
  teams: SurvivorEntry[];
  eliminationWeek: number | null; // Week when team was eliminated (null if still alive)
}

export async function getSurvivorData(year: number): Promise<SurvivorData[]> {
  try {
    // Get all games for the season
    const games = await getGames(year);
    
    // Get all teams that played in this season
    const { data: teamSeasons, error: teamSeasonsError } = await supabase
      .from('team_seasons')
      .select(`
        *,
        team:teams(*)
      `)
      .eq('year', year) as { data: any[] | null, error: any };

    if (teamSeasonsError) {
      handleSupabaseError(teamSeasonsError, 'getSurvivorData');
      return [];
    }

    const teams = (teamSeasons || []).map(ts => ts.team as Team);
    
    // Get all weeks in the season
    const weeks = Array.from(new Set(games.map(g => g.week))).sort((a, b) => a - b);
    
    // Calculate survivor data
    const survivorData: SurvivorData[] = [];
    let activeTeams = new Set(teams.map(t => t.team_id));
    
    for (const week of weeks) {
      const weekGames = games.filter(g => g.week === week && !g.playoffs);
      
      if (weekGames.length === 0) continue;
      
      // Calculate weekly scores for active teams
      const weeklyScores: { team_id: number; score: number; team: Team }[] = [];
      
      for (const teamId of Array.from(activeTeams)) {
        const teamGames = weekGames.filter(g => 
          g.home_team_id === teamId || g.away_team_id === teamId
        );
        
        if (teamGames.length === 0) continue;
        
        const game = teamGames[0]; // Should only be one game per team per week
        const isHome = game.home_team_id === teamId;
        const score = isHome ? game.home_score : game.away_score;
        
        if (score !== null && score !== undefined) {
          const team = teams.find(t => t.team_id === teamId);
          if (team) {
            weeklyScores.push({ team_id: teamId, score, team });
          }
        }
      }
      
      // Sort by score (ascending - lowest score gets eliminated)
      weeklyScores.sort((a, b) => a.score - b.score);
      
      // Add survivor entries for this week
      const weekData: SurvivorData = {
        year,
        teams: weeklyScores.map((entry, index) => ({
          year,
          week,
          team_id: entry.team_id,
          score: entry.score,
          eliminated: false, // Will be set below for the lowest scorer
          team: entry.team
        })),
        eliminationWeek: null
      };
      
      // Mark the lowest scorer as eliminated
      if (weeklyScores.length > 0) {
        const eliminatedTeamId = weeklyScores[0].team_id;
        const eliminatedTeam = weekData.teams.find(t => t.team_id === eliminatedTeamId);
        if (eliminatedTeam) {
          eliminatedTeam.eliminated = true;
          weekData.eliminationWeek = week;
        }
        activeTeams.delete(eliminatedTeamId);
      }
      
      survivorData.push(weekData);
      
      // Stop if only one team left
      if (activeTeams.size <= 1) break;
    }
    
    return survivorData;
  } catch (error) {
    handleSupabaseError(error, 'getSurvivorData');
    return [];
  }
}

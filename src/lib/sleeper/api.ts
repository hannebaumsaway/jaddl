/**
 * Sleeper API integration for fetching league data
 * Based on: https://docs.sleeper.com/#introduction
 */

const SLEEPER_BASE_URL = 'https://api.sleeper.app/v1';

/**
 * The current season's Sleeper league id.
 *
 * Sleeper issues a new league every year and chains them through
 * `previous_league_id`, so this changes annually. It used to be a hardcoded
 * constant here while SLEEPER_LEAGUE_ID also existed in the environment — two
 * sources of truth, one of them ignored. They happened to agree, so nothing
 * broke; the failure would have arrived next season, when updating the env var
 * left this module still querying 2026.
 *
 * Read at call time rather than module load so an unset variable fails on the
 * request that needs it, not at import — this module is reached from route
 * handlers that would otherwise take the whole surface down.
 */
function getLeagueId(): string {
  const id = process.env.SLEEPER_LEAGUE_ID;
  if (!id) {
    throw new Error(
      'SLEEPER_LEAGUE_ID is not set. It holds the current season\'s Sleeper ' +
      'league id, which changes every year. See env.example.'
    );
  }
  return id;
}

export interface SleeperMatchup {
  starters: string[];
  roster_id: number;
  players: string[];
  /** Null for a team with no game that week: a playoff bye, or eliminated. */
  matchup_id: number | null;
  points: number;
  custom_points?: number;
}

export interface SleeperLeague {
  total_rosters: number;
  status: string;
  sport: string;
  season: string;
  season_type: string;
  league_id: string;
  name: string;
  settings?: {
    /** NFL week the playoffs begin. */
    playoff_week_start?: number;
    /** 0 = every round is a single week. */
    playoff_round_type?: number;
  };
}

/** Where a bracket slot is filled from: the winner or loser of match `m`. */
export interface SleeperBracketSource {
  w?: number;
  l?: number;
}

export interface SleeperBracketMatch {
  /** Round, from 1. */
  r: number;
  /** Match id, unique within the bracket. */
  m: number;
  /** Roster ids; null until the earlier round decides them. */
  t1: number | null;
  t2: number | null;
  t1_from?: SleeperBracketSource;
  t2_from?: SleeperBracketSource;
  /** Finishing place at stake: 1 = the title game. Absent on earlier rounds. */
  p?: number;
}

export interface SleeperUser {
  user_id: string;
  username: string;
  display_name: string;
  avatar: string;
  metadata?: {
    team_name?: string;
  };
  is_owner: boolean;
}

/**
 * Fetch league information
 */
export async function getLeagueInfo(): Promise<SleeperLeague | null> {
  try {
    const response = await fetch(`${SLEEPER_BASE_URL}/league/${getLeagueId()}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching league info:', error);
    return null;
  }
}

/**
 * Fetch all users in the league
 */
export async function getLeagueUsers(): Promise<SleeperUser[]> {
  try {
    const response = await fetch(`${SLEEPER_BASE_URL}/league/${getLeagueId()}/users`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching league users:', error);
    return [];
  }
}

/**
 * Fetch matchups for a specific week
 */
export async function getMatchups(week: number): Promise<SleeperMatchup[]> {
  try {
    const response = await fetch(`${SLEEPER_BASE_URL}/league/${getLeagueId()}/matchups/${week}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error(`Error fetching matchups for week ${week}:`, error);
    return [];
  }
}

/**
 * Fetch the championship-side bracket.
 *
 * Sleeper calls this "winners_bracket", but it is NOT only championship games:
 * it also holds placement games between teams that already lost. Pass it through
 * `getChampionshipMatches` before using it.
 */
export async function getWinnersBracket(): Promise<SleeperBracketMatch[]> {
  try {
    const response = await fetch(`${SLEEPER_BASE_URL}/league/${getLeagueId()}/winners_bracket`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return (await response.json()) || [];
  } catch (error) {
    console.error('Error fetching winners bracket:', error);
    return [];
  }
}

/**
 * The matches that lead to the title, and nothing else.
 *
 * Walks back from the title game (`p === 1`) through "winner of" links. Testing
 * `p` alone is not enough: in 2025's eight-team bracket the two round-2 games
 * between first-round losers carry no `p` at all.
 */
export function getChampionshipMatches(bracket: SleeperBracketMatch[]): SleeperBracketMatch[] {
  const byId = new Map(bracket.map(match => [match.m, match]));
  const found = new Map<number, SleeperBracketMatch>();

  const visit = (match: SleeperBracketMatch | undefined) => {
    if (!match || found.has(match.m)) return;
    found.set(match.m, match);
    for (const source of [match.t1_from, match.t2_from]) {
      if (source?.w != null) visit(byId.get(source.w));
    }
  };
  visit(bracket.find(match => match.p === 1));

  return [...found.values()].sort((a, b) => a.r - b.r || a.m - b.m);
}

/**
 * Get NFL state to determine current season and week
 */
export async function getNFLState(): Promise<any> {
  try {
    const response = await fetch(`${SLEEPER_BASE_URL}/state/nfl`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching NFL state:', error);
    return null;
  }
}

/**
 * Process matchups into game pairs
 * Sleeper returns individual roster scores, we need to pair them into games
 */
export function processMatchupsIntoGames(matchups: SleeperMatchup[]): Array<{
  matchup_id: number;
  away_roster_id: number;
  home_roster_id: number;
  away_score: number;
  home_score: number;
}> {
  const games: Array<{
    matchup_id: number;
    away_roster_id: number;
    home_roster_id: number;
    away_score: number;
    home_score: number;
  }> = [];

  // Group matchups by matchup_id
  const matchupGroups = matchups.reduce((groups, matchup) => {
    // No matchup_id means no game. Grouping these would pair two bye teams
    // into a game that was never played.
    if (matchup.matchup_id == null) return groups;
    if (!groups[matchup.matchup_id]) {
      groups[matchup.matchup_id] = [];
    }
    groups[matchup.matchup_id].push(matchup);
    return groups;
  }, {} as Record<number, SleeperMatchup[]>);

  // Process each matchup group into a game
  Object.entries(matchupGroups).forEach(([matchupId, matchupPair]) => {
    if (matchupPair.length === 2) {
      const [away, home] = matchupPair;
      games.push({
        matchup_id: parseInt(matchupId),
        away_roster_id: away.roster_id,
        home_roster_id: home.roster_id,
        away_score: away.points,
        home_score: home.points,
      });
    }
  });

  return games;
}

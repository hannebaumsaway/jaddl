/**
 * Main service for importing Sleeper scores and awarding trophies
 */

import {
  getChampionshipMatches,
  getLeagueInfo,
  getMatchups,
  getNFLState,
  getWinnersBracket,
  processMatchupsIntoGames,
} from './api';
import { getTeamIdFromRosterId } from './mapping';
import { insertGames, checkGamesExist, getHighestScoringTeam, awardTrophy, getTeamName, type Game } from '../supabase/games';
import { getPlayoffRoundLabel, getSeasonConfig } from '../supabase/api';

export interface ImportResult {
  success: boolean;
  message: string;
  gamesImported?: number;
  trophyAwarded?: {
    team_id: number;
    team_name: string;
    score: number;
    isNew: boolean;
  };
  error?: string;
}

/**
 * Work out the championship games played in one NFL playoff week. Reads Sleeper
 * only and writes nothing.
 *
 * The league ignores Sleeper's consolation games, and the weekly matchups feed
 * does not say which bracket a game belongs to, so the bracket decides which
 * games count and the feed only supplies scores. Anything that does not line up
 * is refused outright: a partial round could not be completed by re-importing.
 */
export async function buildPlayoffGames(
  year: number,
  week: number
): Promise<{ round: number; games: Game[] } | { error: string }> {
  const [league, nflState, bracket, matchups] = await Promise.all([
    getLeagueInfo(),
    getNFLState(),
    getWinnersBracket(),
    getMatchups(week),
  ]);

  if (!league || !nflState) {
    return { error: 'Could not reach Sleeper' };
  }
  if (Number(league.season) !== year) {
    return { error: `The connected Sleeper league is for ${league.season}, not ${year}` };
  }

  const startWeek = league.settings?.playoff_week_start;
  if (!startWeek) {
    return { error: 'Sleeper has no playoff start week for this league' };
  }
  if (league.settings?.playoff_round_type) {
    return { error: 'Sleeper is set to multi-week playoff rounds, which this import does not support' };
  }

  // Imported rounds cannot be re-imported, so a week still being played would
  // be stuck with partial scores.
  const weekIsOver =
    Number(nflState.season) > year ||
    nflState.season_type === 'post' ||
    (nflState.season_type === 'regular' && Number(nflState.week) > week);
  if (!weekIsOver) {
    return { error: `Week ${week} is not over yet` };
  }

  const round = week - startWeek + 1;
  const matches = getChampionshipMatches(bracket).filter(match => match.r === round);
  if (matches.length === 0) {
    return { error: `Sleeper's championship bracket has no games in week ${week}` };
  }

  const weekGames = processMatchupsIntoGames(matchups);
  const games: Game[] = [];
  for (const match of matches) {
    if (match.t1 == null || match.t2 == null) {
      return { error: `Sleeper has not filled in the ${getPlayoffRoundLabel(round)} bracket yet` };
    }

    const teams = [match.t1, match.t2];
    const game = weekGames.find(
      g => teams.includes(g.away_roster_id) && teams.includes(g.home_roster_id)
    );
    if (!game) {
      return {
        error: `Rosters ${match.t1} and ${match.t2} meet in the bracket but not in Sleeper's week ${week} matchups`,
      };
    }

    const awayTeamId = getTeamIdFromRosterId(game.away_roster_id);
    const homeTeamId = getTeamIdFromRosterId(game.home_roster_id);
    if (!awayTeamId || !homeTeamId) {
      return { error: `Unknown roster IDs: ${game.away_roster_id}, ${game.home_roster_id}` };
    }

    games.push({
      year,
      week: round,
      playoffs: true,
      away_team_id: awayTeamId,
      home_team_id: homeTeamId,
      away_score: game.away_score,
      home_score: game.home_score,
    });
  }

  return { round, games };
}

/**
 * Import one playoff week. No Briefly Badass: that is a regular-season award.
 */
async function importPlayoffWeek(year: number, week: number): Promise<ImportResult> {
  const built = await buildPlayoffGames(year, week);
  if ('error' in built) {
    return { success: false, message: built.error, error: built.error };
  }

  const label = getPlayoffRoundLabel(built.round);
  if (await checkGamesExist(year, built.round, true)) {
    return {
      success: false,
      message: `${year} ${label} games already exist in the database`,
      error: 'Games already exist',
    };
  }

  const inserted = await insertGames(built.games);
  if (!inserted.success) {
    return {
      success: false,
      message: `Failed to insert games: ${inserted.error}`,
      error: inserted.error,
    };
  }

  return {
    success: true,
    message: `Successfully imported ${inserted.insertedCount} championship bracket games for the ${year} ${label} (NFL week ${week})`,
    gamesImported: inserted.insertedCount,
  };
}

/**
 * Import scores for a specific week and year. Weeks past the regular season
 * import as playoff rounds.
 */
export async function importWeekScores(
  year: number,
  week: number
): Promise<ImportResult> {
  try {
    // Weeks past the regular season are playoff weeks, which are stored by
    // round and take only championship bracket games.
    const { regularSeasonWeeks } = getSeasonConfig(year);
    if (week > regularSeasonWeeks) {
      return await importPlayoffWeek(year, week);
    }

    // Check if games already exist for this week
    const gamesExist = await checkGamesExist(year, week);
    if (gamesExist) {
      return {
        success: false,
        message: `Games for ${year} Week ${week} already exist in the database`,
        error: 'Games already exist'
      };
    }

    // Fetch matchups from Sleeper
    const matchups = await getMatchups(week);
    if (matchups.length === 0) {
      return {
        success: false,
        message: `No matchups found for Week ${week}`,
        error: 'No matchups found'
      };
    }

    // Process matchups into games
    const sleeperGames = processMatchupsIntoGames(matchups);
    if (sleeperGames.length === 0) {
      return {
        success: false,
        message: `No valid games found for Week ${week}`,
        error: 'No valid games found'
      };
    }

    // Convert Sleeper games to Supabase format
    const games = sleeperGames.map(sleeperGame => {
      const awayTeamId = getTeamIdFromRosterId(sleeperGame.away_roster_id);
      const homeTeamId = getTeamIdFromRosterId(sleeperGame.home_roster_id);

      if (!awayTeamId || !homeTeamId) {
        throw new Error(`Unknown roster IDs: ${sleeperGame.away_roster_id}, ${sleeperGame.home_roster_id}`);
      }

      return {
        year,
        week,
        playoffs: false,
        away_team_id: awayTeamId,
        home_team_id: homeTeamId,
        away_score: sleeperGame.away_score,
        home_score: sleeperGame.home_score,
      };
    });

    // Insert games into Supabase
    const insertResult = await insertGames(games);
    if (!insertResult.success) {
      return {
        success: false,
        message: `Failed to insert games: ${insertResult.error}`,
        error: insertResult.error
      };
    }

    // Award trophy to highest scoring team
    const highestScorer = await getHighestScoringTeam(year, week);
    let trophyResult = null;

    if (highestScorer) {
      const trophyAwardResult = await awardTrophy(
        highestScorer.team_id,
        6, // Trophy ID 6 for Briefly Badass
        year,
        week
      );

      if (trophyAwardResult.success) {
        const teamName = await getTeamName(highestScorer.team_id);
        trophyResult = {
          team_id: highestScorer.team_id,
          team_name: teamName || `Team ${highestScorer.team_id}`,
          score: highestScorer.score,
          isNew: trophyAwardResult.isNew || false
        };
      }
    }

    return {
      success: true,
      message: `Successfully imported ${insertResult.insertedCount} games for ${year} Week ${week}`,
      gamesImported: insertResult.insertedCount,
      trophyAwarded: trophyResult || undefined
    };

  } catch (error) {
    console.error('Error importing week scores:', error);
    return {
      success: false,
      message: `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Validate roster mapping before import
 */
export async function validateImportSetup(): Promise<{
  valid: boolean;
  issues: string[];
}> {
  const issues: string[] = [];

  // Check if roster mapping is configured
  const { valid: mappingValid, missing } = await import('./mapping').then(m => m.validateRosterMapping());
  if (!mappingValid) {
    issues.push(`Missing roster mappings for roster IDs: ${missing.join(', ')}`);
  }

  // Check if we can connect to Sleeper API
  try {
    const { getLeagueInfo } = await import('./api');
    const leagueInfo = await getLeagueInfo();
    if (!leagueInfo) {
      issues.push('Cannot connect to Sleeper API or league not found');
    }
  } catch (error) {
    issues.push('Error connecting to Sleeper API');
  }

  return {
    valid: issues.length === 0,
    issues
  };
}

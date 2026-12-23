/**
 * Which week an article is about.
 *
 * Playoff ARTICLES are filed under the NFL week (2010's quarterfinals are week
 * 14, 2026's are week 15), while playoff GAMES are stored by round (1-3). Every
 * surface that labels an article or looks up its games converts through here.
 */

import { getPlayoffRoundLabel, getSeasonConfig } from '@/lib/supabase/api';

/** Playoff round for an article's week. A week already given as a round passes through. */
export function articlePlayoffRound(year: number, week: number): number {
  const { regularSeasonWeeks } = getSeasonConfig(year);
  return week > regularSeasonWeeks ? week - regularSeasonWeeks : week;
}

/** "Week 8", "Quarterfinals", "Preseason". */
export function articleWeekLabel(year: number, week: number, isPlayoff: boolean): string {
  if (week === 0) return 'Preseason';
  return isPlayoff ? getPlayoffRoundLabel(articlePlayoffRound(year, week)) : `Week ${week}`;
}

/** The article header's short form: "WK 08", "QUARTERFINALS", "PRESEASON". */
export function articleWeekTag(year: number, week: number, isPlayoff: boolean): string {
  return week === 0 || isPlayoff
    ? articleWeekLabel(year, week, isPlayoff).toUpperCase()
    : `WK ${String(week).padStart(2, '0')}`;
}

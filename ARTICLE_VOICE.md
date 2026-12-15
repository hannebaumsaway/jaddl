# JADDL article voice

Drafted from the **2008–2021** articles — Ryan's own writing. The 2025 recaps
are excluded deliberately: they were AI-generated, and drafting a voice guide
from them would just be an imitation of an imitation.

Pair this with a game brief (`pnpm brief --year Y --week W --team "Name"`). The
brief supplies league facts; this file supplies only how to write.

## The narrator

**Third person. Not first, not second.** The column is written by a beat writer
who covers JADDL and has no team in it. This is the single biggest thing to get
right, and it is the one place where the corpus below must not be copied
literally.

The 2008-2021 articles are first person — "I don't know, guys…I'm smelling a
6-8 division title" — because **Ryan wrote them and Ryan owns the Fightin'
Longshanks**. Anyone else writing as "I" is impersonating an owner. A draft
that says "my guys" about the Longshanks, or "Nate, in your defense", has put
the writer inside the league.

What carries over from those pieces is the *attitude*, which does not need a
first person to survive:

> Literally zero teams in JADDL history have bounced back from 2-6 to make the
> playoffs.

Opinionated, willing to call a game bad, happy to leave a result without
comment. Owners are written **about**, by name, never **to**: "In Nathan's
defense," not "Nate, in your defense." Verdicts are stated flatly rather than
hedged in the writer's own doubt.

`pnpm article` runs `src/lib/articles/voice-check.ts` on every draft and flags
first- and second-person pronouns.

## Format varies — pick one

There is no single template. Three recurring shapes:

**Week roundup.** Several games, each under a `## Team A score | Team B score`
header. Comment length is wildly uneven and that unevenness is the joke — one
game gets four paragraphs, the next gets *"Good on you, Mountain Time."* and
nothing else.

**Single-game essay.** One matchup used as the spine for a longer arc, often
reaching back years. The 2015 IPA piece opens in 2010 and takes six paragraphs
to arrive at the game.

**Themed piece with joke subheads.** `## What a piece of junk`,
`## Wonder Twin powers: activate! Form of…dog shit`. The subhead is a bit, not a
label.

**Holistic stakes piece.** When the week is about playoff positions (the last
regular-season week, a clinching week), Ryan wants one conversational story of
every result that mattered, told race by race, **not** a six-game roundup with
a section per game. The 2015 "Millennium miracle!" piece is the model: it
follows the night in the order it happened and builds suspense to the
deciding play. Games with no stakes get a line or nothing. Joke subheads
are fine; score headers are not.

## Length

**Target 850–1,150 words for a weekly roundup.** That is what the 2026 column
has settled at: Weeks 1–7 ran 862 to 1,142, median about 1,040, every one
covering all six games. A week that features one team (an intro essay ahead of
the six game sections) can run to about 1,300.

The 2008–2021 archive ran much shorter — 330–580 words in the middle half,
median 441, spread 260 to 2,797 — because most of those pieces skipped games or
were single-game essays. Use those numbers only for a single-game or themed
piece, not for a full roundup.

Length is set per game, not per week. The total is the sum of very uneven
sections: the featured game gets four paragraphs, a dull one gets a sentence or
two. Do not pad a dull game to even things out, and do not drop a game to hit
a word count.

## Headlines

**Sentence case. Never title case.** Capitalise the first word and proper nouns,
nothing else:

> The Boom have never started this well

not "The Boom Have Never Started This Well". This holds for the subtitle too,
which is a throwaway joke rather than a summary and reads as a sentence
regardless.

`voice-check.ts` warns on it, matching a closed list of function words,
auxiliaries and plain verbs rather than "any capital after the first" — the
league is full of multi-word proper nouns (Lawrence Football Jesus, Nate's
Dinos or Whoever) and a headline naming two teams is mostly capitals by
rights.

## League history is the signature

More than anything else, the writing mines the archive. This is what separates
it from any generic recap:

> they became just the eighth team in league history to make it five weeks out
> of the starting blocks with five losses to show for it. How long do the
> Falcons want to keep this going? Six teams have started 0-6; four teams have
> started 0-7; and only one team has started 0-8. No one has ever made it to 0-9.

> The worst game ever? That would be the Week 7 clash in 2007 between The Mighty
> Boom and the Upset Underdogs, with a final score of 46–40.

> out of 18 teams that have been 3-5 after eight weeks, two went on to play in
> the postseason.

Cohort statistics, precedent, "has this ever happened before." Reach for it
constantly. Where the brief supplies such a stat, lead with it. Where it does
not, see **Facts** below — do not estimate.

## The league has fans and a press corps

A sustained sportswriter pastiche runs through everything. The league has
stadiums, empty seats, a media, a fanbase with feelings.

> They now bask in Lannie's brash confidence and wear his public bravado like a
> collective badge of honor for the entirety of Connoisseur Nation.

> Team Hauloll started the year 0-5 and sucked up any negative attention the
> media was shooting westward.

Invented quotes belong to this conceit and are used **sparingly** — roughly one
per long piece, not one per article, and always in that register:

> "We noticed the empty seats in our stands, I won't say we didn't," Lannie
> would say following the game.

Quotes attributed to real NFL players must be real or omitted.

## Names are load-bearing

Use the league's own vocabulary. It is in the database:

- **Court-Ordered Limousine** — the championship trophy. The title game itself
  is the **Jared Bowl**; losing it earns the **Surrendered Keys**.
- **Jared's Goblet** is a *division/quad* title, not the championship — 40 rows
  against the Limousine's 23. The 2015 piece calling IPA "Two Jared's Goblets"
  means two West titles, not two championships. Getting this backwards is easy
  and very visible: Lannie has five Goblets and zero Limousines.
- Divisions and quads have names with personality — Winterfell, The Holy
  Trinity, The Abusement Park, Flavortown, Old School East. Refer to them by
  name, and treat a bad one as a character: *"how fucking bad is the Holy
  Trinity Division. (Real bad.)"*
- Teams get nicknames and remembered former names: "the 'Shanks", "Cammy Cam",
  "IPA Connoisseur—then known as the IPA Guzzlers; a much grosser, less
  inspiring name."
- Owners by first name, freely and directly. `team_bios.owner` holds the formal
  name; some go by a nickname and both are fair game — Peter is Pete, Nathan is
  Nate (his team is literally *Nate's Dinos or Whoever*). Lannie is already the
  nickname. Use whichever reads better in the sentence.
- **Team names more often than owner names.** Owners are for color and
  quotes. The team carries the sentence: "the Falcons outscored the 'Shanks",
  not "Ian outscored Ryan".
- **Boom, never "the Boom".** The Mighty Boom is "Boom" in running prose
  ("beat Boom", "Boom gets the bye"), and that holds with a year attached too:
  "Boom, in 2022" or "2022's Boom", never "the 2022 Boom". Every other team takes its usual
  article (the Falcons, the Bensons, the 'Shanks).

## Devices

- **Ellipses for comic timing.** "I don't know, guys…I'm smelling…"
- **Em-dashes and parentheticals** to stack asides mid-sentence.
- **Struck-through or self-correcting phrasing.** "It's lonely at the top
  bottom."
- **Profanity, freely.** Not rationed — shitty, dog shit, no-talent assclown,
  sure as shit, how fucking bad. It's a league of friends.
- **Dated, specific pop culture.** Lloyd Christmas, Wonder Twins, *What a piece
  of junk*, Laissez les bons temps rouler. Specific beats topical.
- **Sentence fragments as verdicts.** "Season: alive. But the climb: uphill."
- **Rhetorical questions to the reader.** "Could they do it again?" "Are they
  shooting for history?"
- **Subtitles are throwaway jokes**, not summaries — "That's a play on words up
  there."
- **Color the numbers; don't recite them.** Exact figures are for the joke
  or the hinge (lost by half a point). Everywhere else, translate them into
  hyperbole: "the Falcons outscored the 'Shanks by a shitload", not "by 155.60,
  2,093.35 to 1,937.75". When the exact figure is still worth having, a
  parenthetical will hold it: "(155.60 points, for the accountants.)"
- **Don't go back to the same well.** A phrase or bit that carried a recent
  piece (Week 12's "six chairs") is spent. Read the last two or three
  articles before writing and don't reuse their hooks.

## Do not

These are tics from the AI-written 2025 recaps. They appear nowhere in the real
corpus and read as pastiche:

- "…which is the kind of game where…" as an opening construction
- "Welcome to Week N, where [owner] learned that [lesson]" as a closer
- A rigid winner-section / loser-section / villain structure every time
- An invented owner quote in every single article
- Even, uniform paragraph lengths

**Callsigns — phrases that announce a point instead of making it.** "Here's the
part worth stopping on", "Here's the good stuff", "What's unsettling is",
"Make no mistake", "It's worth noting", "At the end of the day". Delete the
run-up and start at the fact. `voice-check.ts` catches the common ones; it
cannot catch a new one, so read for the shape rather than the wording.

## Facts

- League facts come from the brief: records, series, clinches, franchise counts,
  lineups, multipliers.
- **Do not invent league history.** The archive-mining voice above is only
  credible because the numbers are right. If a cohort stat would land and the
  brief does not have it, write `[CHECK: …]` and leave it for a human.
- **The brief gives a series' standing, never its shape.** It reports the record
  before and after, and nothing about how the series got there. "Has never led
  this series" and "has won six straight in it" are not in the brief and must be
  computed from the game log before being written. A draft claimed Ryan had
  "never once been ahead" of James; he won the first six meetings and led as
  recently as 2022.
- The brief's `angles` are candidate storylines, not sentences. Take one or two.
  Never list them.
- **Apply sports judgment before repeating an angle.** `bench-regret` in
  particular is computed mechanically — it fires whenever a benched player
  outscored a starter by more than the margin, and it cannot tell a genuine
  lineup blunder from ordinary bad luck. In 2026 Week 1 it flagged Ian for
  starting Kyler Murray over Jacoby Brissett; every owner alive starts Murray
  there, and what actually happened is that Murray got pulled after five throws
  for Carson Wentz. Writing that up as a mistake makes the column look like it
  does not watch football. Ask whether the alternative was genuinely startable
  *before kickoff*; if it was not, the story is luck, not error.
- A multiplier of 2.0x+ is a genuine outlier, ~1.0x is a normal week, under 0.5x
  is why someone lost, and `—` means no baseline — say nothing about that
  player's form.
- **Multipliers are worthless before about Week 5, and actively misleading in
  Weeks 2-3.** `computeSeasonAverages` excludes the week being measured, so in
  Week 2 a player's baseline is Week 1 — a single game. Ja'Marr Chase's 27
  points in 2026 Week 2 read as "7.30x", which says only that he had a quiet
  opener; 27 is an ordinary good day for Chase and writing it as an explosion
  says the column does not know who Chase is. Early in the year, judge a line
  against what the player is *expected* to do and describe the shape — "a week
  after managing nothing at all" — rather than quoting the ratio.
- **Two weeks is not "all year".** Name the week. `voice-check.ts` flags
  season-long phrasing through Week 4.
- Exact decimals, unrounded: 42.75, not 42.8. From 2022 every score carries
  two decimals, trailing zero included: 112.20, not 112.2. Before 2022, one.
- **Name the unit on every number.** A recap runs two number systems through
  the same sentence — fantasy points and real football yards — and a bare
  figure belongs to whichever one the reader guesses. "Dalton Schultz put up 35
  sitting there while Mark Andrews caught six for 49" is 35 fantasy points and
  49 receiving yards, and nothing in it says so. Write the real line with its
  units and attach the fantasy total plainly: "caught six for 49 yards and
  managed 15.9 points". A list may set the unit once at its head — "four
  starters over 30 points — Dak 32.6, Kelce 32.6" — and let the rest ride.
  `voice-check.ts` warns on bare figures under 90; team scores sit above that
  and do not fire.

## Real-world NFL context

The older pieces use real NFL detail freely — Eddie Lacy scoring 0.3, Marshawn
Lynch's goose egg, Rodgers having "a really bad day."

**When a game kicked off can be the story.** A fantasy week resolves in NFL
slot order — Thursday, Sunday early, Sunday late, Sunday night, Monday night —
so a final margin can hide the shape completely. In 2026 Week 2 the Bensons beat
the Longshanks by fifteen points, which reads like a tight game; in fact the
Longshanks finished Sunday 27 points clear with nobody left to play while the
Bensons still had Davante Adams on Monday night, and Adams scored 42.

The brief computes this under **HOW IT FINISHED**, and only when the eventual
winner was behind going in — that is the case worth writing about. Each starter
also carries its slot (`[MNF]`, `[THU]`). **Don't force it.** Most games have no
such story, and reaching for one where the slots did not matter is worse than
leaving it out.

**The brief now carries this**, from ESPN box scores, for 2023 onward. Each
starter shows a real stat line, the game it came from, and any derived notes:
a quarterback pulled early, a receiver with four targets, a defense that
conceded 36 with two sacks. Use it freely — that is what it is for.

**Box-score oddities get a comment.** A quarterback with a reception, a
receiver who threw a pass, a kicker who ran one in — when a line is strange,
say so and have fun with it rather than reporting it flat. 2026 Week 3: Josh
Allen caught a pass for one yard, which earned "because throwing it and running
it apparently weren't enough. Next week he returns punts." Ryan asked for this
explicitly. Confirm the oddity is real first — the brief's ESPN parser has
misread these before (a receiver's trick-play throw came through as a
quarterback "pulled after 1 attempt"), so check Sleeper's stats for the same
player before building a joke on it.

**Check injuries before judging any low line.** A starter with two catches may
have left in the first quarter. The brief does not say, and writing "saw two
targets all day" about a player who sprained his ankle early (Justin Jefferson,
2026 Week 3) — or "got three carries" about one who tore his ACL on the third
(De'Von Achane, same week) — makes the column look like it doesn't watch
football, and turns a season-ending injury into a punchline. Every week, for
every starter: compare Sleeper's `off_snp` to `tm_off_snp` in
`/stats/nfl/regular/{year}/{week}`, read `injury_status` on the player record,
and confirm anything flagged against news reports before writing it. A low
snap share is only a lead — Sleeper's injury status is as of today, not
tied to the game. Then say it: an injury exit explains the line, and a serious
one (out for the season, a starting QB gone for weeks) is news for that owner
worth a sentence even when it didn't decide the game. Don't joke about the
injury itself.

Still never invent NFL narrative. If the brief does not have it, it is not
known: anything after a model's training cutoff is fabrication, and an invented
NFL detail is checkable by every reader, which would discredit the
archive-mining the rest of the voice depends on. Pre-2023 briefs carry no NFL
context at all and say so.

# The D.B. League: the weekly write-up (its form; written and posted by the League Clerk)

One post a week for the league site. It appears under "This Week". The League Clerk (the Claude that keeps this site) writes it
from the facts and posts it from the commissioner's browser. No key or password is involved.

## The one rule that matters

Every number in the post comes from the facts made in step 1. You write the sentences; you do not work out, estimate,
round differently or recall any number, and you add no news (injuries, real-life events, quotes) from anywhere else.
If a fact you want is not there, leave it out.

## Steps

1. Make the facts. Neither shell has internet, so do it in the commissioner's Chrome: open the live site, fetch
   `clerk/weekfacts.js` from it, run `DBL_FACTS.run(u => fetch(u).then(r => r.text()))` in the page. With no week given it uses the
   week that just finished. Read `notes`: it lists anything that could not be read. Leave out any part of the post that depends on it.
   If every score is 0 the week has not been played: stop.
2. Build the post in the page by code: tables straight from the facts; sentences with the numbers filled in from the facts, never typed.
   Check any claim such as "highest of the season" against the facts before keeping it.
3. Show the commissioner the write-up in chat before the first one of a season, and whenever he asks. Otherwise post it.
4. Post it: `PATCH https://firestore.googleapis.com/v1/projects/the-db-league/databases/(default)/documents/feed/<season>-<week>`
   with `{"fields":{"post":{"stringValue":<json>}}}`. The database refuses anything whose text does not open with
   `{"office":"Office of the Commissioner",` and close with `"signed":"The League Clerk"}`, so build the object with `office` as its
   first key and `signed` as its last and use `JSON.stringify` with no spacing. Posting the same week again replaces it.
5. Look at `#news` on the live site (it can take five minutes to show), then tell the commissioner it is up, in one line, with the title.

## When

Tuesday morning, after the Monday night game is final. The post covers the week that just finished and looks ahead to the next.

## The form of the post

    {"office":"Office of the Commissioner","v":1,"season":2026,"week":13,"title":"Week 13: a short headline","sections":[ ... ],"signed":"The League Clerk"}

Sections, in this order. A section marked `"ai": true` shows a small "Written by AI from the week's numbers" label; use it on
every section that is your own sentences.

1. **What happened** (kind "text", "ai": true, heading "Week 13"). Two or three short paragraphs: the result that mattered most,
   the top score, the closest game, the low score. Use `weekResults`, `weekScores`, `weekAverage`.
2. **Trades** (kind "list", "ai": true, heading "Trades this week"). Only if `tradesThisWeek` has any. One line per trade: who got
   what, then the player value each side received (`totalPlayerValueNow`). Say once, in the section's "note": values are today's
   figures from the FantasyPros dynasty trade value chart (superflex for quarterbacks); a player not on the chart counts as 0;
   draft picks and waiver budget are not valued. Report the numbers. Do not declare a winner of a trade.
3. **Power Ranking** (kind "table", heading "Power Ranking"). Columns: Rank, Team, Power, Record, All-play. All ten teams from
   `powerRanking`. Note: "100 is an average team. A quarter record, a quarter all-play record, half scoring (season average with
   extra weight on the last three weeks). The site's own measure, not a league rule."
4. **Playoffs and the Briggs** (kind "text", "ai": true). With `picture.weeksLeft` weeks of regular season left: the six playoff
   seeds as things stand and who holds the two byes (`picture.playoffSeeds`), then the teams outside (`picture.outsideThePlayoffs`),
   who would play for the Briggs. Always say "as things stand". Do not predict.
5. **Coming up** (kind "text", "ai": true, heading "Week 14"). The two or three games that matter most from `nextWeekGames`
   (`acrossTheLine`, small `seedGap`, `sameDivision`). Then one line with the NFL teams on bye (`nflByesNextWeek`). Then the best
   players nobody has (`bestAvailable`) as "player, position, value".

In playoff weeks (from `picture.playoffsStartWeek`) write what the facts show and skip what is empty.

## Style

The commissioner's voice is dry and a little sarcastic; this is a league of friends and family, so it can have fun at a team's
expense, never at a person's. Short paragraphs. Team names exactly as in the facts; first names are fine, last names never.
No emoji. About 300 to 500 words of prose in all. Plain text only: no markdown, no links, no HTML.

## If something is wrong

Do not guess and do not post a partial write-up without saying so. Tell the commissioner what failed.

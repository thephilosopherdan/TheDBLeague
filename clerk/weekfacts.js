// The D.B. League: the week's numbers, worked out by code for the weekly write-up.
// Runs in a browser page (DBL_FACTS.run with a reader) or in Node 18 or later:
//     node weekfacts.js            (the week that just finished)
//     node weekfacts.js 13         (a named week)
// It prints one JSON object. Nothing here is an opinion and nothing is estimated: every figure is read from
// Sleeper, the NFL schedule Sleeper serves, or the FantasyPros dynasty trade value chart, or is added up from those.
// The writer adds sentences around these facts and must not introduce a number that is not in this output.
'use strict';
const DBL_FACTS = (() => {
    const S = 'https://api.sleeper.app/v1';
    const LEAGUE = '1314695909581262848';          // this season's Sleeper league; the same id as js/config.js
    const LAST_WEEK = 18;
    // First names, as used in the Dynasty Rankings. The same list as js/config.js: change both together.
    const FIRST = { '368921092460462080': 'Dan', '399425495596290048': 'Mark', '856696567774683136': 'Tommy', '815024153592745984': 'Ryan T',
        '818613649684946944': 'Benson', '814297857317240832': 'Melissa', '818631532867641344': 'Jon', '858901414712287232': 'Matt',
        '1125627970648895488': 'Joe', '1294496852862865408': 'Theo' };
    // FantasyPros Dynasty Trade Value Chart. Update the four addresses when the new chart comes out on the 1st of each month
    // (each position's chart has a "Get the data" address ending in dataset.csv).
    // Quarterbacks use the superflex column. This league has no tight end premium, so tight ends use the plain column.
    // Draft picks are listed in a trade but not given a value.
    const CHART = {
        label: 'FantasyPros Dynasty Trade Value Chart, December 2026',
        QB: ['https://datawrapper.dwcdn.net/lg4N3/1/dataset.csv', 'SF Value'],
        RB: ['https://datawrapper.dwcdn.net/noNIP/1/dataset.csv', 'Trade Value'],
        WR: ['https://datawrapper.dwcdn.net/8aLhc/1/dataset.csv', 'Trade Value'],
        TE: ['https://datawrapper.dwcdn.net/dEwpT/1/dataset.csv', 'Trade Value']
    };
    const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '')
        .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '').replace(/[^a-z]/g, '');
    const r2 = n => Math.round(n * 100) / 100;
    const rec = t => t.wins + '-' + t.losses + (t.ties ? '-' + t.ties : '');
    const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

    async function run(get, weekArg) {
        const json = async u => JSON.parse(await get(u));
        const state = await json(S + '/state/nfl');
        const [lg, users, rosters] = await Promise.all([json(S + '/league/' + LEAGUE), json(S + '/league/' + LEAGUE + '/users'), json(S + '/league/' + LEAGUE + '/rosters')]);
        const season = +lg.season;
        // The week that has finished: Sleeper's clock moves to the next week once Monday's game is over.
        let week = weekArg ? +weekArg : (String(state.season) === String(lg.season) && state.season_type === 'regular' ? Math.max(1, state.week - 1) : LAST_WEEK);
        const out = { league: 'The D.B. League', season, week, nextWeek: week + 1, made: new Date().toISOString(), sources: ['Sleeper', CHART.label], notes: [] };

        // ---- trade values ----
        const players = await json(S + '/players/nfl');
        const byName = {};
        Object.keys(players).forEach(id => {
            const p = players[id];
            if (!p || ['QB', 'RB', 'WR', 'TE'].indexOf(p.position) < 0) return;
            const k = norm((p.first_name || '') + (p.last_name || '')) + '|' + p.position;
            (byName[k] = byName[k] || []).push({ id, team: p.team || '', rank: p.search_rank || 99999 });
        });
        const value = {}, chartRows = [];
        let chartOk = true;
        for (const pos of ['QB', 'RB', 'WR', 'TE']) {
            try {
                const lines = (await get(CHART[pos][0])).trim().split(/\r?\n/).map(l => l.split('\t'));
                const head = lines[0], ci = head.indexOf(CHART[pos][1]), ni = head.indexOf('Name'), ti = head.indexOf('Team');
                if (ci < 0 || ni < 0) throw new Error('the chart has no column called "' + CHART[pos][1] + '" (it has: ' + head.join(', ') + ')');
                lines.slice(1).forEach(c => {
                    const v = parseFloat(c[ci]);
                    if (!c[ni] || isNaN(v) || /^All Other/i.test(c[ni])) return;
                    const cand = byName[norm(c[ni]) + '|' + pos] || [];
                    const team = (c[ti] || '').replace('JAC', 'JAX');
                    const hit = cand.length === 1 ? cand[0] : (cand.filter(x => x.team === team)[0] || cand.sort((a, b) => a.rank - b.rank)[0]);
                    if (hit) { value[hit.id] = v; chartRows.push({ id: hit.id, name: c[ni], pos, nfl: c[ti] || '', value: v }); }
                    else out.notes.push('Trade chart player not matched to Sleeper: ' + c[ni] + ' (' + pos + ')');
                });
            } catch (e) { chartOk = false; out.notes.push('Trade values for ' + pos + ' could not be read: ' + e.message); }
        }
        out.tradeValuesRead = chartOk;
        const P = id => { const p = players[id] || {}; return { name: ((p.first_name || '') + ' ' + (p.last_name || '')).trim() || ('Player ' + id), pos: p.position || '', nfl: p.team || '' }; };
        const ordinal = n => ({ 1: '1st', 2: '2nd', 3: '3rd' }[n] || n + 'th');

        // ---- NFL byes next week ----
        try {
            const sched = await json('https://api.sleeper.app/schedule/nfl/regular/' + season);
            const all = new Set(), playing = new Set();
            sched.forEach(g => { all.add(g.home); all.add(g.away); if (+g.week === week + 1) { playing.add(g.home); playing.add(g.away); } });
            out.nflByesNextWeek = playing.size ? Array.from(all).filter(t => !playing.has(t)).sort() : [];
        } catch (e) { out.notes.push('NFL schedule could not be read, so byes are not listed.'); }

        // ---- the league ----
        const meta = lg.metadata || {};
        const playoffStart = (lg.settings && lg.settings.playoff_week_start) || null, playoffTeams = (lg.settings && lg.settings.playoff_teams) || null;
        if (!playoffStart || !playoffTeams) out.notes.push('Sleeper did not give the playoff start week or the number of playoff teams, so the playoff picture is left out.');
        const lastReg = playoffStart ? playoffStart - 1 : LAST_WEEK;
        const teams = rosters.map(r => {
            const u = users.find(x => x.user_id === r.owner_id) || {}, md = u.metadata || {}, s = r.settings || {};
            return { rid: r.roster_id, team: (md.team_name || u.display_name || 'Team ' + r.roster_id).trim(), owner: FIRST[r.owner_id] || u.display_name || '',
                wins: s.wins || 0, losses: s.losses || 0, ties: s.ties || 0, pf: (s.fpts || 0) + (s.fpts_decimal || 0) / 100,
                pa: (s.fpts_against || 0) + (s.fpts_against_decimal || 0) / 100, division: s.division || 0,
                divisionName: meta['division_' + (s.division || 0)] || '', players: (r.players || []).map(String) };
        });
        const T = {}; teams.forEach(t => { T[t.rid] = t; });
        const byRecord = (a, b) => b.wins - a.wins || b.pf - a.pf;
        // Seeding as Article IX has it: the two division winners first (they get the byes), then record regardless of division.
        // Ties here go to points scored; Sleeper's own tiebreakers are the ones that count.
        const divs = Array.from(new Set(teams.map(t => t.division))).filter(Boolean);
        const winners = divs.map(d => teams.filter(t => t.division === d).sort(byRecord)[0]).sort(byRecord);
        const seeded = winners.concat(teams.filter(t => winners.indexOf(t) < 0).sort(byRecord));
        seeded.forEach((t, i) => { t.seed = i + 1; });
        const row = t => ({ seed: t.seed, team: t.team, owner: t.owner, record: rec(t), pointsFor: r2(t.pf), division: t.divisionName });

        const weeks = [];
        for (let w = 1; w <= Math.min(week, LAST_WEEK); w++) weeks.push(await json(S + '/league/' + LEAGUE + '/matchups/' + w));
        const games = rows => {
            const by = {};
            rows.forEach(m => { if (m.matchup_id != null) (by[m.matchup_id] = by[m.matchup_id] || []).push(m); });
            return Object.keys(by).map(k => by[k]).filter(g => g.length === 2);
        };
        const thisWeek = weeks[week - 1] || [];
        out.weekResults = games(thisWeek).map(g => {
            const a = g[0].points >= g[1].points ? g[0] : g[1], b = a === g[0] ? g[1] : g[0];
            return { winner: T[a.roster_id].team, winnerOwner: T[a.roster_id].owner, winnerScore: r2(a.points), loser: T[b.roster_id].team, loserOwner: T[b.roster_id].owner,
                loserScore: r2(b.points), margin: r2(a.points - b.points) };
        }).sort((x, y) => x.margin - y.margin);
        out.weekScores = thisWeek.filter(m => m.matchup_id != null).map(m => ({ team: T[m.roster_id].team, owner: T[m.roster_id].owner, score: r2(m.points) })).sort((a, b) => b.score - a.score);
        out.weekAverage = r2(mean(out.weekScores.map(s => s.score)));
        if (out.weekScores.length && out.weekScores.every(s => s.score === 0)) out.notes.push('Every score for week ' + week + ' is 0: the week has not been played yet.');

        // Power Ranking (results only): 25% record, 25% all-play, 50% scoring (70% season average, 30% last three weeks).
        // 100 is an average team. Regular-season weeks only. This is the site's own measure, not a league rule.
        const regWeeks = weeks.slice(0, Math.min(week, lastReg));
        const pts = {}, ap = {};
        teams.forEach(t => { pts[t.rid] = []; ap[t.rid] = { w: 0, g: 0 }; });
        regWeeks.forEach(rows => {
            const played = rows.filter(m => m.matchup_id != null);
            played.forEach(m => {
                pts[m.roster_id].push(m.points || 0);
                played.forEach(o => { if (o !== m) { ap[m.roster_id].g++; ap[m.roster_id].w += m.points > o.points ? 1 : m.points === o.points ? 0.5 : 0; } });
            });
        });
        const blend = {}; teams.forEach(t => { blend[t.rid] = 0.7 * mean(pts[t.rid]) + 0.3 * mean(pts[t.rid].slice(-3)); });
        const leagueBlend = mean(teams.map(t => blend[t.rid])) || 1;
        out.powerRanking = teams.map(t => {
            const g = t.wins + t.losses + t.ties, recIdx = g ? ((t.wins + 0.5 * t.ties) / g) / 0.5 * 100 : 100;
            const apIdx = ap[t.rid].g ? (ap[t.rid].w / ap[t.rid].g) / 0.5 * 100 : 100, scIdx = blend[t.rid] / leagueBlend * 100;
            return { team: t.team, owner: t.owner, power: r2(0.25 * recIdx + 0.25 * apIdx + 0.5 * scIdx), record: rec(t), allPlay: ap[t.rid].w + '-' + (ap[t.rid].g - ap[t.rid].w),
                seasonAverage: r2(mean(pts[t.rid])), lastThreeAverage: r2(mean(pts[t.rid].slice(-3))) };
        }).sort((a, b) => b.power - a.power);
        out.powerRanking.forEach((p, i) => { p.rank = i + 1; });

        out.standings = seeded.map(row);
        out.divisions = divs.sort().map(d => ({ name: meta['division_' + d] || ('Division ' + d), teams: teams.filter(t => t.division === d).sort(byRecord).map(t => ({ team: t.team, owner: t.owner, record: rec(t), pointsFor: r2(t.pf) })) }));
        const topScorer = teams.slice().sort((a, b) => b.pf - a.pf)[0], lowScorer = teams.slice().sort((a, b) => a.pf - b.pf)[0];
        if (playoffStart && playoffTeams) {
            // "If the regular season ended today." Article IX: six teams, division winners get the first-round byes.
            // Article XII: the teams that miss the playoffs play Sleeper's toilet bowl, and last place "wins" the Briggs.
            out.picture = { regularSeasonEndsAfterWeek: lastReg, weeksLeft: Math.max(0, lastReg - week), playoffsStartWeek: playoffStart,
                playoffSeeds: seeded.slice(0, playoffTeams).map(t => Object.assign(row(t), { firstRoundBye: winners.indexOf(t) >= 0 })),
                outsideThePlayoffs: seeded.slice(playoffTeams).map(row),
                mostPointsFor: { team: topScorer.team, owner: topScorer.owner, pointsFor: r2(topScorer.pf) },
                fewestPointsFor: { team: lowScorer.team, owner: lowScorer.owner, pointsFor: r2(lowScorer.pf) },
                rule: 'Seeds are division winners first, then record, with points scored breaking a tie here. Sleeper\'s own tiebreakers are the ones that count.' };
        }

        try {
            out.nextWeekGames = games(await json(S + '/league/' + LEAGUE + '/matchups/' + (week + 1))).map(g => {
                const a = T[g[0].roster_id], b = T[g[1].roster_id];
                return { a: a.team, aOwner: a.owner, aRecord: rec(a), aSeed: a.seed, b: b.team, bOwner: b.owner, bRecord: rec(b), bSeed: b.seed, seedGap: Math.abs(a.seed - b.seed),
                    sameDivision: a.division === b.division,
                    bothInPlayoffSpots: !!playoffTeams && a.seed <= playoffTeams && b.seed <= playoffTeams, acrossTheLine: !!playoffTeams && (a.seed <= playoffTeams) !== (b.seed <= playoffTeams) };
            });
        } catch (e) { out.nextWeekGames = []; }

        out.tradesThisWeek = [];
        try {
            (await json(S + '/league/' + LEAGUE + '/transactions/' + week)).filter(x => x.type === 'trade' && x.status === 'complete').forEach(x => {
                const sides = (x.roster_ids || []).map(rid => {
                    const got = [];
                    Object.keys(x.adds || {}).forEach(pid => { if (x.adds[pid] === rid) { const p = P(pid); got.push({ what: p.name + (p.pos ? ' (' + p.pos + ')' : ''), value: value[pid] || 0 }); } });
                    (x.draft_picks || []).forEach(dp => { if (dp.owner_id === rid) got.push({ what: dp.season + ' ' + ordinal(dp.round) + '-round pick' + (T[dp.roster_id] && dp.roster_id !== rid ? ' (' + T[dp.roster_id].team + '’s)' : ''), value: 0, notValued: true }); });
                    (x.waiver_budget || []).forEach(wb => { if (wb.receiver === rid) got.push({ what: '$' + wb.amount + ' of waiver budget', value: 0, notValued: true }); });
                    return { team: T[rid] ? T[rid].team : 'Team ' + rid, owner: T[rid] ? T[rid].owner : '', received: got, totalPlayerValueNow: r2(got.reduce((s, g) => s + g.value, 0)) };
                });
                out.tradesThisWeek.push({ date: new Date(x.status_updated || x.created).toISOString().slice(0, 10), sides });
            });
        } catch (e) { out.notes.push('Trades could not be read.'); }

        const taken = new Set([].concat.apply([], teams.map(t => t.players)));
        out.bestAvailable = chartRows.filter(c => !taken.has(c.id)).sort((a, b) => b.value - a.value).slice(0, 6).map(c => ({ player: c.name, pos: c.pos, nfl: c.nfl, value: c.value }));
        return out;
    }
    return { run, LEAGUE, CHART };
})();

if (typeof module !== 'undefined' && typeof window === 'undefined') {
    const wk = process.argv.slice(2).filter(a => /^\d+$/.test(a))[0];
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' answered ' + r.status); return r.text(); };
    DBL_FACTS.run(get, wk).then(o => console.log(JSON.stringify(o, null, 1))).catch(e => { console.error('FAILED: ' + e.message); process.exit(1); });
}

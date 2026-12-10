// The D.B. League: reads Sleeper. Read-only, no keys, nothing is ever written.
const Sleeper = (() => {
    'use strict';
    const BASE = 'https://api.sleeper.app/v1';
    const mem = {};

    // One request per address per page visit; short-lived copy in the tab so moving between pages is quick.
    function get(path, seconds) {
        if (mem[path]) return mem[path];
        const key = 'dbl:' + path;
        if (seconds) {
            try {
                const hit = JSON.parse(sessionStorage.getItem(key) || 'null');
                if (hit && Date.now() - hit.t < seconds * 1000) return (mem[path] = Promise.resolve(hit.v));
            } catch (e) {}
        }
        mem[path] = (async () => {
            const res = await fetch(BASE + path);
            if (!res.ok) throw new Error('Sleeper answered ' + res.status + ' for ' + path);
            const v = await res.json();
            if (seconds) { try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch (e) {} }
            return v;
        })();
        mem[path].catch(() => { delete mem[path]; });
        return mem[path];
    }

    const num = (whole, dec) => (whole || 0) + (dec || 0) / 100;

    // The league as the site uses it: teams with names, logos and records, plus what week it is.
    async function league() {
        const id = DBL.leagueId;
        const [lg, users, rosters, state] = await Promise.all([
            get('/league/' + id, 300), get('/league/' + id + '/users', 300), get('/league/' + id + '/rosters', 60), get('/state/nfl', 300)]);
        const byUser = {};
        (users || []).forEach(u => { byUser[u.user_id] = u; });
        const teams = (rosters || []).map(r => {
            const u = byUser[r.owner_id] || {};
            const o = DBL.owners[r.owner_id] || {};
            const s = r.settings || {};
            return {
                rid: r.roster_id, uid: r.owner_id,
                name: (u.metadata && u.metadata.team_name) || o.team || u.display_name || ('Team ' + r.roster_id),
                owner: o.first || u.display_name || '',
                logo: o.logo || DBL.fallbackLogo,
                w: s.wins || 0, l: s.losses || 0, t: s.ties || 0,
                pf: num(s.fpts, s.fpts_decimal), pa: num(s.fpts_against, s.fpts_against_decimal),
                div: s.division || 0,
                players: r.players || [], starters: r.starters || [], reserve: r.reserve || []
            };
        });
        const meta = lg.metadata || {};
        const divs = {};
        teams.forEach(t => { if (t.div) divs[t.div] = meta['division_' + t.div] || ('Division ' + t.div); });
        // What week to show. Sleeper's own "week" during the season; the last week once it is over; week 1 before it starts.
        let week = 1;
        const sameSeason = String(state.season) === String(lg.season);
        if (lg.status === 'complete' || (sameSeason && (state.season_type === 'post' || state.season_type === 'off'))) week = DBL.lastWeek;
        else if (sameSeason && state.season_type === 'regular') week = Math.min(Math.max(state.week || 1, 1), DBL.lastWeek);
        else if (!sameSeason && Number(state.season) > Number(lg.season)) week = DBL.lastWeek;
        const playoffStart = (lg.settings && lg.settings.playoff_week_start) || null;
        const playoffTeams = (lg.settings && lg.settings.playoff_teams) || null;
        const byRid = {};
        teams.forEach(t => { byRid[t.rid] = t; });
        return { season: lg.season, status: lg.status, teams, byRid, divs, week, playoffStart, playoffTeams, leagueName: lg.name, scoring: lg.scoring_settings || {} };
    }

    // One week's games: pairs of sides, each with its team, score and lineup.
    async function week(n) {
        const [lg, rows] = await Promise.all([league(), get('/league/' + DBL.leagueId + '/matchups/' + n, 60)]);
        const groups = {};
        const byes = [];
        (rows || []).forEach(m => {
            const side = { team: lg.byRid[m.roster_id], rid: m.roster_id, pts: m.points || 0, starters: m.starters || [],
                startersPts: m.starters_points || [], players: m.players || [], playersPts: m.players_points || {} };
            if (!side.team) return;
            if (m.matchup_id == null) byes.push(side);
            else (groups[m.matchup_id] = groups[m.matchup_id] || []).push(side);
        });
        const games = Object.keys(groups).map(Number).sort((a, b) => a - b).map(id => ({ id, sides: groups[id] }));
        return { week: n, games, byes, played: games.some(g => g.sides.some(s => s.pts > 0)) };
    }

    // Every NFL player's name and position. Large (about 5 MB), so only fetched on pages that list players.
    function players() { return get('/players/nfl', 0); }
    function playerName(all, id) {
        const p = all && all[id];
        if (!p) return /^[A-Z]{2,3}$/.test(id) ? { name: id + ' D/ST', pos: 'DEF', nfl: id } : { name: 'Player ' + id, pos: '', nfl: '' };
        return { name: p.full_name || ((p.first_name || '') + ' ' + (p.last_name || '')).trim() || (p.team + ' D/ST'), pos: (p.fantasy_positions && p.fantasy_positions[0]) || p.position || '', nfl: p.team || '' };
    }

    // ----- projections (shown beside scores for the week being played) -----
    // Feeds that change: one copy in memory, asked for again only after so many seconds. Nothing is stored.
    const timed = {};
    function fresh(url, seconds) {
        const hit = timed[url];
        if (hit && Date.now() - hit.t < seconds * 1000) return hit.p;
        const p = fetch(url).then(res => { if (!res.ok) throw new Error('Sleeper answered ' + res.status + ' for ' + url); return res.json(); });
        timed[url] = { t: Date.now(), p };
        p.catch(() => { delete timed[url]; });
        return p;
    }
    // Which NFL team each player is on. Taken from the big player list once, then a small copy is kept for a week.
    async function nflTeams() {
        const key = 'dbl:nflteams';
        try { const hit = JSON.parse(localStorage.getItem(key) || 'null'); if (hit && Date.now() - hit.t < 7 * 864e5) return hit.v; } catch (e) {}
        const all = await players(), v = {};
        Object.keys(all).forEach(id => { const p = all[id]; if (p && p.team) v[id] = p.team; });
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch (e) {}
        return v;
    }
    // Gives a function that works out one side's projected total, or null when week n is not the week being played.
    // Each starter's projected stats (Sleeper's) are scored with this league's own scoring settings, read from Sleeper.
    // Per starter: NFL game finished or no game, his real points; not started, his projection; in progress, the higher of the two.
    async function projector(n) {
        const lg = await league();
        if (n !== lg.week || lg.status === 'complete') return null;
        const [proj, sched, teams] = await Promise.all([
            fresh(BASE + '/projections/nfl/regular/' + lg.season + '/' + n, 600),
            fresh('https://api.sleeper.app/schedule/nfl/regular/' + lg.season, 120), nflTeams()]);
        const sc = lg.scoring, status = {};
        (sched || []).forEach(g => { if (Number(g.week) === n) { status[g.home] = g.status || ''; status[g.away] = g.status || ''; } });
        const one = id => {
            const st = proj && proj[id]; let t = 0;
            if (st) Object.keys(st).forEach(k => { if (typeof sc[k] === 'number' && typeof st[k] === 'number') t += sc[k] * st[k]; });
            return t;
        };
        return side => {
            const out = { total: 0, left: 0, by: {} };
            side.starters.forEach((id, i) => {
                if (!id || id === '0') return;
                const state = status[teams[id] || (/^[A-Z]{2,3}$/.test(id) ? id : '')];
                const act = typeof side.startersPts[i] === 'number' ? side.startersPts[i] : (side.playersPts[id] || 0);
                let v, open = false;
                if (state === undefined || /complete|final|closed/i.test(state)) v = act;
                else if (state === 'pre_game') { v = one(id); open = true; }
                else { v = Math.max(act, one(id)); open = true; }
                out.total += v;
                if (open) { out.left++; out.by[id] = v; }
            });
            return out;
        };
    }

    return { league, week, players, playerName, projector };
})();

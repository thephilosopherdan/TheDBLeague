// The D.B. League: the pages. One page file; the part after # picks what is shown.
// Live numbers come from js/sleeper.js, documents from js/docs.js. This file lays them out and adds nothing of its own.
(() => {
    'use strict';
    const esc = Docs.esc;
    const app = document.getElementById('app');
    const pts = n => (Math.round((n || 0) * 100) / 100).toFixed(2);
    const rec = t => t.w + '-' + t.l + (t.t ? '-' + t.t : '');
    const order = ts => ts.slice().sort((a, b) => b.w - a.w || b.pf - a.pf);          // wins, then points scored
    const logo = (t, cls) => '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(t.logo) + '" alt="" loading="lazy">';
    const teamCell = t => '<div class="team">' + logo(t) + '<span><a href="#team/' + t.rid + '">' + esc(t.name) + '</a><span class="who">' + esc(t.owner) + '</span></span></div>';
    const head = (kicker, title, lede) => '<div class="page-head"><p class="kicker">' + esc(kicker) + '</p><h1>' + esc(title) + '</h1>' + (lede ? '<p class="lede">' + lede + '</p>' : '') + '</div>';

    function standingsTable(teams, full) {
        return '<div class="scroll"><table><thead><tr><th>#</th><th>Team</th><th class="num">W-L</th><th class="num">Points for</th>' + (full ? '<th class="num">Points against</th>' : '') + '</tr></thead><tbody>' +
            order(teams).map((t, i) => '<tr><td class="rank">' + (i + 1) + '</td><td>' + teamCell(t) + '</td><td class="num big">' + rec(t) + '</td><td class="num">' + pts(t.pf) + '</td>' +
                (full ? '<td class="num">' + pts(t.pa) + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>';
    }
    function divisions(lg, full) {
        const keys = Object.keys(lg.divs).sort();
        if (!keys.length) return '<div class="card">' + standingsTable(lg.teams, full) + '</div>';
        return '<div class="grid g2">' + keys.map(k => '<div class="card"><h2>' + esc(lg.divs[k]) + '</h2>' + standingsTable(lg.teams.filter(t => String(t.div) === k), full) + '</div>').join('') + '</div>';
    }
    function gameCard(wk, g) {
        const top = Math.max.apply(null, g.sides.map(s => s.pts));
        const begun = g.sides.some(s => s.pts > 0);                 // nothing scored yet: show a dash, not 0.00
        const ahead = s => begun && g.sides.length > 1 && s.pts === top && g.sides.filter(x => x.pts === top).length === 1;
        const inner = g.sides.map(s => '<div class="side' + (ahead(s) ? ' lead' : '') + '">' + logo(s.team, 'logo') +
            '<span class="nm">' + esc(s.team.name) + '<span class="rec">' + esc(s.team.owner) + ' · ' + rec(s.team) + '</span></span><span class="pts" data-proj="' + s.rid + '">' + (begun ? pts(s.pts) : '–') + '</span></div>').join('');
        return '<a class="game" href="#game/' + wk.week + '/' + g.id + '">' + inner + '</a>';
    }
    // Projections are filled in after the page is drawn, so a slow feed never holds a page up. Only for the week being played.
    const projHtml = (real, p) => real > 0 ? pts(real) + '<small class="pj">proj ' + pts(p) + '</small>' : '<span class="pjn">' + pts(p) + '</span><small class="pj">proj</small>';
    async function fillProj(root, wk, detail) {
        let fn = null;
        try { fn = await Sleeper.projector(wk.week); } catch (e) { return; }
        if (!fn || !root.isConnected) return;
        let any = false;
        wk.games.forEach(g => g.sides.forEach(s => {
            const p = fn(s);
            if (!p.left) return;
            any = true;
            root.querySelectorAll('[data-proj="' + s.rid + '"]').forEach(el => { el.innerHTML = projHtml(s.pts, p.total); });
            if (detail) s.starters.forEach((id, i) => {
                if (p.by[id] === undefined) return;
                const el = root.querySelector('[data-pp="' + s.rid + ':' + id + '"]');
                if (el) el.innerHTML = projHtml(typeof s.startersPts[i] === 'number' ? s.startersPts[i] : 0, p.by[id]);
            });
        }));
        const note = root.querySelector('#projnote');
        if (note && any) note.hidden = false;
    }
    function weekTag(lg, n) {
        return lg.playoffStart && n >= lg.playoffStart ? ' <span class="tag">Playoff weeks</span>' : '';
    }

    // ----- pages -----
    async function home() {
        const lg = await Sleeper.league();
        const [wk, rk] = await Promise.all([Sleeper.week(lg.week), Docs.load('rankings').catch(() => null)]);
        const top = rk ? Docs.ranked(rk).slice(0, 5) : [];
        const html = '<div class="hero"><p class="kicker">' + esc(lg.season) + ' season · Week ' + lg.week + ' · ' + lg.teams.length + ' teams</p>' +
            '<h1>The League of Avoiding Losses to Lifelong Drinking Buddies</h1>' +
            '<div class="actions"><a class="btn" href="#office/constitution">Read the Constitution</a><a class="link" href="#week">This week\'s games</a></div></div>' +
            '<p class="notice" id="notice" hidden></p>' +
            '<section><div class="card-head"><h2 class="rule">Week ' + wk.week + weekTag(lg, wk.week) + '</h2><a class="link" href="#week">All weeks</a></div>' +
            (wk.games.length ? '<div class="games">' + wk.games.map(g => gameCard(wk, g)).join('') + '</div>' : '<p class="muted">Sleeper lists no games for this week.</p>') + '</section>' +
            '<section><div class="card-head"><h2 class="rule">Standings</h2><a class="link" href="#standings">Full standings</a></div>' + divisions(lg, false) + '</section>' +
            (top.length ? '<section><div class="card"><div class="card-head"><h2>Dynasty Rankings</h2><a class="link" href="#rankings">All ten</a></div>' +
                '<p class="small muted">' + esc(rk.sheets.Rankings[0][0] || '') + '</p><div class="scroll"><table><tbody>' +
                top.map((x, i) => '<tr><td class="rank">' + (i + 1) + '</td><td>' + Docs.teamCell(lg, x.owner) + '</td><td class="num big">' + esc(x.row[1]) + '</td></tr>').join('') +
                '</tbody></table></div></div></section>' : '');
        const after = root => {
            fillProj(root, wk);
            Promise.all([unread(), Feed.posts().catch(() => [])]).then(([u, ps]) => {
                const el = root.querySelector('#notice');
                if (!el || !el.isConnected) return;
                const bits = [];
                if (u) bits.push('<b>From the Office of the Commissioner:</b> <a href="#office/messages">' + esc(u.title) + '</a>');
                if (ps.length) bits.push('Latest write-up: <a href="#news">' + esc(ps[0].title) + '</a>');
                if (bits.length) { el.innerHTML = bits.join(' &nbsp;·&nbsp; '); el.hidden = false; }
            });
        };
        return { html, after, title: '' };
    }

    async function standings() {
        const lg = await Sleeper.league();
        const html = head(lg.season + ' season', 'Standings', 'Live from Sleeper. In order of wins, then points scored; Sleeper\'s own tiebreakers decide a real tie.') +
            divisions(lg, true) + '<section><div class="card"><h2>All teams</h2>' + standingsTable(lg.teams, true) + '</div></section>';
        return { html, title: 'Standings' };
    }

    async function weekPage(n) {
        const lg = await Sleeper.league();
        n = Math.min(Math.max(parseInt(n, 10) || lg.week, 1), DBL.lastWeek);
        const wk = await Sleeper.week(n);
        const html = head(lg.season + ' season', 'Week ' + n, 'Live from Sleeper. Pick a game to see both lineups.') +
            '<div class="weekbar">' + (n > 1 ? '<a class="pill" href="#week/' + (n - 1) + '">← Week ' + (n - 1) + '</a>' : '') +
            (n !== lg.week ? '<a class="pill on" href="#week/' + lg.week + '">This week</a>' : '') +
            (n < DBL.lastWeek ? '<a class="pill" href="#week/' + (n + 1) + '">Week ' + (n + 1) + ' →</a>' : '') + weekTag(lg, n) + '</div>' +
            (wk.games.length ? '<div class="games">' + wk.games.map(g => gameCard(wk, g)).join('') + '</div>' : '<p class="muted">Sleeper lists no games for week ' + n + '.</p>') +
            (wk.byes.length ? '<p class="muted block">No game this week: ' + wk.byes.map(s => esc(s.team.name)).join(', ') + '.</p>' : '');
        return { html, after: root => { fillProj(root, wk); }, title: 'Week ' + n };
    }

    function lineup(all, s) {
        const row = (id, p, st) => { const x = Sleeper.playerName(all, id); return '<tr><td>' + esc(x.pos) + '</td><td><b>' + esc(x.name) + '</b> <span class="muted small">' + esc(x.nfl) + '</span></td><td class="num"' + (st ? ' data-pp="' + s.rid + ':' + esc(id) + '"' : '') + '>' + pts(p) + '</td></tr>'; };
        const starters = s.starters.map((id, i) => id && id !== '0' ? row(id, s.startersPts[i], true) : '<tr><td></td><td class="muted">Empty spot</td><td class="num">0.00</td></tr>').join('');
        const bench = s.players.filter(id => s.starters.indexOf(id) < 0).map(id => row(id, s.playersPts[id])).join('');
        return '<div class="card"><div class="banner"><img src="' + esc(s.team.logo) + '" alt="" style="width:64px;height:64px"><div><h2><a href="#team/' + s.team.rid + '" style="color:inherit;text-decoration:none">' + esc(s.team.name) +
            '</a></h2><p class="muted small" style="margin:2px 0 0">' + esc(s.team.owner) + ' · ' + rec(s.team) + '</p></div><div style="margin-left:auto" class="stat"><b data-proj="' + s.rid + '">' + pts(s.pts) + '</b><span>Points</span></div></div>' +
            '<h3 class="block">Starters</h3><div class="scroll"><table><tbody>' + starters + '</tbody></table></div>' +
            (bench ? '<h3 class="block">Bench</h3><div class="scroll"><table><tbody>' + bench + '</tbody></table></div>' : '') + '</div>';
    }
    async function game(n, id) {
        n = parseInt(n, 10); id = parseInt(id, 10);
        const [lg, wk, all] = await Promise.all([Sleeper.league(), Sleeper.week(n), Sleeper.players().catch(() => null)]);
        const g = wk.games.find(x => x.id === id);
        if (!g) return notFound();
        const html = head(lg.season + ' season · Week ' + n, g.sides.map(s => s.team.name).join(' v '), '') +
            '<div class="weekbar"><a class="pill" href="#week/' + n + '">← All week ' + n + ' games</a></div>' +
            (all ? '' : '<p class="notice">Sleeper\'s player list did not load, so players show by number.</p>') +
            '<div class="grid g2">' + g.sides.map(s => lineup(all, s)).join('') + '</div>' +
            '<p class="small muted block" id="projnote" hidden>Projections are Sleeper\'s, scored with this league\'s own settings. They are rough while a game is being played.</p>';
        return { html, after: root => { fillProj(root, { week: n, games: [g] }, true); }, title: 'Week ' + n };
    }

    async function teams() {
        const lg = await Sleeper.league();
        const html = head(lg.season + ' season', 'Teams', '') + '<div class="tiles">' +
            order(lg.teams).map(t => '<a class="tile" href="#team/' + t.rid + '">' + logo(t) + '<span><b>' + esc(t.name) + '</b><span>' + esc(t.owner) + ' · ' + rec(t) + '</span></span></a>').join('') + '</div>';
        return { html, title: 'Teams' };
    }

    async function team(rid) {
        rid = parseInt(rid, 10);
        const lg = await Sleeper.league();
        const t = lg.byRid[rid];
        if (!t) return notFound();
        const weeks = [];
        for (let n = 1; n <= lg.week; n++) weeks.push(n);
        const [all, rk] = await Promise.all([Promise.all(weeks.map(n => Sleeper.week(n).catch(() => null))), Docs.load('rankings').catch(() => null)]);
        const rows = all.filter(Boolean).map(wk => {
            const g = wk.games.find(x => x.sides.some(s => s.rid === rid));
            if (!g) return '<tr><td>Week ' + wk.week + '</td><td class="muted" colspan="3">No game</td></tr>';
            const me = g.sides.find(s => s.rid === rid), opp = g.sides.find(s => s.rid !== rid);
            const done = wk.played && (wk.week < lg.week || lg.status === 'complete');
            const res = !opp || !done ? '' : me.pts > opp.pts ? '<span class="w">W</span>' : me.pts < opp.pts ? '<span class="l">L</span>' : 'T';
            return '<tr><td><a href="#game/' + wk.week + '/' + g.id + '">Week ' + wk.week + '</a></td><td>' + (opp ? esc(opp.team.name) : '') + '</td><td class="num">' +
                (wk.played ? pts(me.pts) + (opp ? ' – ' + pts(opp.pts) : '') : '–') + '</td><td class="num">' + (res || (wk.played ? '<span class="tag">In play</span>' : '')) + '</td></tr>';
        }).join('');
        let dyn = '';
        if (rk) { const list = Docs.ranked(rk), i = list.findIndex(x => x.owner === t.owner); if (i >= 0) dyn = '<div class="stat"><b>' + (i + 1) + ' of ' + list.length + '</b><span>Dynasty Rankings</span></div>'; }
        const html = '<div class="banner">' + logo(t) + '<div><p class="kicker">' + esc(lg.divs[t.div] || (lg.season + ' season')) + '</p><h1>' + esc(t.name) + '</h1><p class="lede">' + esc(t.owner) + '</p></div></div>' +
            '<div class="stats"><div class="stat"><b>' + rec(t) + '</b><span>Record</span></div><div class="stat"><b>' + pts(t.pf) + '</b><span>Points for</span></div><div class="stat"><b>' + pts(t.pa) +
            '</b><span>Points against</span></div>' + dyn + '</div>' +
            '<div class="grid g2 block"><div class="card"><h2>Results</h2><div class="scroll"><table><tbody>' + rows + '</tbody></table></div></div>' +
            '<div class="card"><h2>Roster</h2><div id="roster"><p class="muted">Loading players…</p></div></div></div>';
        const after = async root => {
            const box = root.querySelector('#roster');
            const names = await Sleeper.players().catch(() => null);
            if (!box.isConnected) return;
            if (!names) { box.innerHTML = '<p class="muted">Sleeper\'s player list did not load. ' + t.players.length + ' players on the roster.</p>'; return; }
            const groups = {};
            t.players.forEach(id => { const x = Sleeper.playerName(names, id); (groups[x.pos || 'Other'] = groups[x.pos || 'Other'] || []).push(x); });
            const want = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
            const keys = want.filter(k => groups[k]).concat(Object.keys(groups).filter(k => want.indexOf(k) < 0).sort());
            box.innerHTML = keys.map(k => '<h3 class="block" style="margin-top:14px">' + esc(k) + '</h3><p style="margin:4px 0 0">' +
                groups[k].sort((a, b) => a.name.localeCompare(b.name)).map(x => esc(x.name) + (x.nfl && k !== 'DEF' ? ' <span class="muted small">' + esc(x.nfl) + '</span>' : '')).join(', ') + '</p>').join('');
        };
        return { html, after, title: t.name };
    }

    async function office() {
        const c = await Docs.load('constitution').catch(() => null);
        const html = head('League Office', 'League Office', 'The league\'s official documents, as kept by the commissioner.') + '<div class="tiles">' +
            '<a class="tile" href="#office/constitution"><span><b>Constitution</b><span>' + (c ? 'Revision ' + esc(c.revision) + ', ' + esc(c.dated) : 'The rules') + '</span></span></a>' +
            '<a class="tile" href="#rankings"><span><b>Dynasty Rankings</b><span>Scores, how they are made, and records</span></span></a>' +
            '<a class="tile" href="#dynasties"><span><b>The Dynasties</b><span>The first dynasty, its Victor, champions and records</span></span></a>' +
            '<a class="tile" href="#droppoints"><span><b>Drop Points</b><span>What each team must drop, and the list</span></span></a>' +
            '<a class="tile" href="#office/messages"><span><b>Messages</b><span>From the Office of the Commissioner</span></span></a>' +
            '<a class="tile" href="#office/changelog"><span><b>Change log</b><span>Every change to a league document</span></span></a></div>';
        return { html, title: 'League Office' };
    }

    // ----- the dynasties: every line is read from the Constitution or the Dynasty Rankings workbook -----
    async function dynasties() {
        const [c, rk] = await Promise.all([Docs.load('constitution'), Docs.load('rankings').catch(() => null)]);
        const text = b => (b.x != null ? b.x : (b.r || []).map(r => r[0]).join('')).replace(/\s+/g, ' ').trim();
        const sec = re => {                                   // the lines under the sub-heading that matches
            const i = c.blocks.findIndex(b => b.k === 's' && re.test(text(b)));
            if (i < 0) return null;
            const out = [];
            for (let j = i + 1; j < c.blocks.length && c.blocks[j].k === 'p'; j++) out.push({ t: text(c.blocks[j]), label: (c.blocks[j].r || []).every(r => /b/.test(r[1] || '')) });
            return { title: text(c.blocks[i]).replace(/:\s*$/, ''), lines: out.filter(l => l.t) };
        };
        const list = s => !s ? '' : '<h3 class="block" style="margin-top:18px">' + esc(s.title) + '</h3><ul class="plain">' +
            s.lines.map(l => l.label ? '</ul><p class="small muted" style="margin:12px 0 4px">' + esc(l.t) + '</p><ul class="plain">' : '<li>' + esc(l.t) + '</li>').join('') + '</ul>';
        const victor = sec(/^Dynasty Victor\b.*1st Dynasty/i), final = sec(/Final Standings.*1st Dynasty/i);
        const table = (cols, rows) => '<div class="scroll"><table><thead><tr>' + cols.map((x, i) => '<th' + (i === cols.length - 1 && cols.length > 2 ? ' class="num"' : '') + '>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' +
            rows.map(r => '<tr>' + r.map((x, i) => '<td' + (i === r.length - 1 && r.length > 2 ? ' class="num"' : '') + '>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
        let finalHtml = '';
        if (final) {
            const rows = final.lines.map((l, i) => { const k = l.t.lastIndexOf(' - '); return k < 0 ? null : [String(i + 1), l.t.slice(0, k).trim(), l.t.slice(k + 3).trim()]; }).filter(Boolean);
            finalHtml = '<h3 class="block" style="margin-top:18px">' + esc(final.title) + '</h3>' + table(['#', 'Owner', 'Final score'], rows);
        }
        const first = '<div class="card"><p class="kicker">The first dynasty</p>' +
            (victor ? '<h2>' + esc(victor.lines.map(l => l.t).join(' ')) + '</h2><p class="small muted">' + esc(victor.title) + '</p>' : '<h2>The 1st Dynasty</h2>') +
            finalHtml + list(sec(/^Championships of the Frank|^Championships of the .*1st/i)) + list(sec(/^Record Holders of the 1st Dynasty/i)) + '</div>';
        const R = rk && rk.sheets ? rk.sheets : {};
        const rsheet = R.Rankings || [], top = (rsheet[0] || []).filter(Boolean);
        const second = '<div class="card"><p class="kicker">The second dynasty, in progress</p><h2>' + esc(top[1] || 'The 2nd Dynasty') + '</h2>' +
            '<p class="small muted">' + esc([top[0], top[2]].filter(Boolean).join(' · ')) + ' · <a href="#rankings">See the rankings</a></p>' +
            list(sec(/^Championships of the 2nd Dynasty.*Permanent Names Established/i)) + list(sec(/^Championships of the 2nd Dynasty.*Pre Permanent/i)) + list(sec(/^Record Holders of the 2nd Dynasty/i)) + '</div>';
        let records = '';
        const rec = (R.Records || []).slice(1).filter(r => r[0]);
        if (rec.length) {
            records = '<div class="card block"><h2>Records in the Dynasty Rankings</h2><p class="small muted">The records sheet of the Dynasty Rankings workbook, as it stands.</p>' +
                table(['Record', 'Holder', 'Mark'], rec.map(r => [r[0], r[1] || '', r.slice(2).filter(Boolean).join(' · ')]));
            const hi = rsheet.findIndex(r => r[0] === 'Owner'), h = rsheet[hi] || [], bi = h.indexOf('Record Holder Bonus'), ri = h.indexOf('Record');
            const got = hi < 0 || bi < 0 ? [] : rsheet.slice(hi + 1).filter(r => r[0] && r[bi]);
            if (got.length) records += '<h3 class="block" style="margin-top:18px">Record bonus in the current rankings</h3>' + table(['Owner', 'For', 'Points'], got.map(r => [r[0], ri >= 0 ? r[ri] : '', r[bi]]));
            records += '</div>';
        }
        const html = head('Dynasty Rankings', 'The Dynasties', 'Copied from the Constitution (revision ' + esc(c.revision) + ') and the Dynasty Rankings workbook. Nothing on this page is typed in.') +
            '<div class="grid g2">' + first + second + '</div>' + records;
        return { html, title: 'The Dynasties' };
    }

    // ----- write-ups and messages from the league database -----
    const when = ms => ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    function sectionHtml(s) {
        const h = s.heading ? '<h3>' + esc(s.heading) + (s.ai ? '<span class="ai">Written by AI from the week\'s numbers</span>' : '') + '</h3>' : '';
        let body = '';
        if (s.kind === 'text') body = s.body.split(/\n\s*\n/).map(x => '<p>' + esc(x) + '</p>').join('');
        else if (s.kind === 'list') body = '<ul>' + s.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>';
        else if (s.kind === 'table') body = '<div class="scroll"><table><thead><tr>' + s.columns.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
            s.rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
        return h + body + (s.note ? '<p class="small muted">' + esc(s.note) + '</p>' : '');
    }
    const signed = '<p class="signed">The League Clerk<br><span class="small muted">Office of the Commissioner</span></p>';
    const postHtml = (p, kicker) => '<article class="card post"><p class="kicker">' + esc(kicker) + '</p><h2>' + esc(p.title) + '</h2>' +
        (p.posted ? '<p class="small muted">Posted ' + esc(when(p.posted)) + '</p>' : '') + p.sections.map(sectionHtml).join('') + signed + '</article>';
    const seenUpdate = () => { try { return +localStorage.getItem('dbl-seen-update') || 0; } catch (e) { return 0; } };
    async function unread() {
        try { const ups = await Feed.updates(); return ups.length && ups[0].posted > seenUpdate() ? ups[0] : null; } catch (e) { return null; }
    }
    function dot(on) { const d = document.getElementById('navdot'); if (d) d.hidden = !on; }

    async function news(id) {
        let posts = [], down = false;
        try { posts = await Feed.posts(); } catch (e) { down = true; }
        const top = head('From the Office of the Commissioner', 'This Week', 'The week\'s write-up, made from Sleeper\'s numbers. For live scores see <a href="#week">Games</a>.');
        if (!posts.length) return { html: top + '<p class="notice">' + (down ? 'The write-ups are not available right now.' : 'No write-up has been posted yet.') + '</p>', title: 'This Week' };
        const p = posts.find(x => x.id === id) || posts[0];
        const others = posts.filter(x => x !== p).slice(0, 12);
        const html = top + postHtml(p, p.label) + (others.length ? '<section><h2 class="rule" style="display:inline-block">Earlier write-ups</h2><div class="weekbar block">' +
            others.map(x => '<a class="pill" href="#news/' + esc(x.id) + '">' + esc(x.week ? 'Week ' + x.week + (x.season !== p.season ? ', ' + x.season : '') : x.season + ' offseason') + '</a>').join('') + '</div></section>' : '');
        return { html, title: p.title };
    }

    async function messages() {
        let ups = [], down = false;
        try { ups = await Feed.updates(); } catch (e) { down = true; }
        if (ups.length) { try { localStorage.setItem('dbl-seen-update', String(ups[0].posted)); } catch (e) {} dot(false); }
        const html = head('League Office', 'Messages', 'From the Office of the Commissioner, newest first.') +
            (ups.length ? '<div class="stack">' + ups.map(u => postHtml(u, 'From the Office of the Commissioner')).join('') + '</div>'
                : '<p class="notice">' + (down ? 'Messages are not available right now.' : 'No messages yet.') + '</p>');
        return { html, title: 'Messages' };
    }

    // The strip under the top bar: a new message, the latest write-up, and this week's scores.
    async function ticker() {
        const bar = document.getElementById('ticker'), box = document.getElementById('tickerin');
        if (!bar || !box) return;
        const items = [];
        const [u, ps] = await Promise.all([unread(), Feed.posts().catch(() => [])]);
        dot(!!u);
        if (u) items.push(['Message', u.title, '#office/messages']);
        if (ps.length) items.push(['Write-up', ps[0].title, '#news']);
        let wk = null;
        try { const lg = await Sleeper.league(); wk = await Sleeper.week(lg.week); } catch (e) { /* Sleeper not answering: the ticker just has less in it */ }
        const draw = fn => {
            const all = items.slice();
            if (wk) wk.games.forEach(g => {
                if (g.sides.length !== 2) return;
                const p = g.sides.map(s => fn ? fn(s) : null), begun = g.sides.some(s => s.pts > 0), open = p.some(x => x && x.left);
                const one = (s, x) => s.team.name + (s.pts > 0 ? ' ' + pts(s.pts) + (x && x.left ? ' (proj ' + pts(x.total) + ')' : '') : (x && x.left ? ' proj ' + pts(x.total) : (begun ? ' ' + pts(s.pts) : '')));
                all.push(['Week ' + wk.week, begun || open ? one(g.sides[0], p[0]) + ', ' + one(g.sides[1], p[1]) : g.sides[0].team.name + ' v ' + g.sides[1].team.name, '#game/' + wk.week + '/' + g.id]);
            });
            if (!all.length) return;
            const row = all.map(i => '<a href="' + esc(i[2]) + '"><b>' + esc(i[0]) + '</b>' + esc(i[1]) + '</a>').join('');
            bar.classList.remove('move');
            box.innerHTML = row;
            bar.hidden = false;
            if (box.scrollWidth > bar.clientWidth) {          // only move when it does not fit; the second copy makes the loop seamless
                box.innerHTML = row + row.replace(/<a /g, '<a tabindex="-1" aria-hidden="true" ');
                bar.style.setProperty('--tick', Math.max(30, Math.round(box.scrollWidth / 2 / 45)) + 's');
                bar.classList.add('move');
            }
        };
        draw(null);
        if (wk) Sleeper.projector(wk.week).then(fn => { if (fn) draw(fn); }).catch(() => {});
    }

    function notFound() {
        return { html: head('Wrong turn', 'Nothing here', 'That page does not exist. Try the <a href="#home">home page</a>.'), title: 'Not found' };
    }

    // ----- which page -----
    const lgOrNull = () => Sleeper.league().catch(() => null);
    function pick(parts) {
        switch (parts[0] || 'home') {
            case 'home': return [home, 'home'];
            case 'news': return [() => news(parts[1]), 'news'];
            case 'standings': return [standings, 'standings'];
            case 'week': return [() => weekPage(parts[1]), 'week'];
            case 'game': return [() => game(parts[1], parts[2]), 'week'];
            case 'teams': return [teams, 'teams'];
            case 'team': return [() => team(parts[1]), 'teams'];
            case 'rankings': return [async () => Docs.rankings(await lgOrNull()), 'rankings'];
            case 'dynasties': return [dynasties, 'rankings'];
            case 'droppoints': return [async () => Docs.droppoints(await lgOrNull()), 'droppoints'];
            case 'office':
                if (parts[1] === 'constitution') return [() => Docs.constitution(parts[2]), 'office'];
                if (parts[1] === 'changelog') return [Docs.changelog, 'office'];
                if (parts[1] === 'messages') return [messages, 'office'];
                return [parts[1] ? async () => notFound() : office, 'office'];
            default: return [async () => notFound(), ''];
        }
    }
    let turn = 0;
    async function show() {
        const mine = ++turn;
        const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
        const [fn, nav] = pick(parts);
        document.querySelectorAll('[data-nav]').forEach(a => { if (a.getAttribute('data-nav') === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        app.innerHTML = '<p class="muted">Loading…</p>';
        try {
            const page = await fn();
            if (mine !== turn) return;
            app.innerHTML = page.html;
            document.title = (page.title ? page.title + ' · ' : '') + DBL.name;
            if (!(parts[0] === 'office' && parts[2])) window.scrollTo(0, 0);
            if (page.after) page.after(app);
        } catch (e) {
            if (mine !== turn) return;
            app.innerHTML = head('Not available', 'That did not load', 'This page needs Sleeper or a league file, and one of them did not answer. The documents under <a href="#office">League Office</a> do not need Sleeper.') +
                '<p class="small muted">' + esc(e && e.message ? e.message : e) + '</p><p><button class="btn" type="button" id="again">Try again</button></p>';
            const b = document.getElementById('again'); if (b) b.addEventListener('click', show);
        }
    }
    window.addEventListener('hashchange', show);

    // ----- light and dark -----
    const btn = document.getElementById('theme');
    const label = () => { btn.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark'; };
    btn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('dbl-theme', next); } catch (e) {}
        label();
    });
    label();
    show();
    ticker();
})();

// The D.B. League: shows the league's official documents.
// The text comes from the files in data/, which tools/build_data.py copies from League Documents.
// Nothing here is typed in by hand, and nothing here works anything out except the order of the rankings
// and which line of Amendment IX a team's place in them falls under.
const Docs = (() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
        c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const loading = {};

    function load(name) {
        if (window.DBL_DATA && window.DBL_DATA[name]) return Promise.resolve(window.DBL_DATA[name]);
        if (!loading[name]) loading[name] = new Promise((resolve, reject) => {
            const fail = () => { delete loading[name]; reject(new Error('The ' + name + ' file did not load')); };
            const s = document.createElement('script');
            s.src = 'data/' + name + '.js';
            s.onload = () => (window.DBL_DATA && window.DBL_DATA[name] ? resolve(window.DBL_DATA[name]) : fail());
            s.onerror = fail;
            document.head.appendChild(s);
        });
        return loading[name];
    }
    const source = d => '<p class="small muted">Shown from the official file ' + esc(d.file) + ', copied to the site on ' + esc(d.copied) + '.</p>';
    const table = (rows, head) => '<div class="scroll"><table>' +
        (head ? '<thead><tr>' + head.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>' : '') + '<tbody>' +
        rows.map(r => '<tr>' + r.map(c => '<td class="pre">' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';

    // ----- Constitution -----
    function runs(r) {
        return (r || []).map(x => {
            let t = esc(x[0]);
            const f = x[1] || '';
            if (f.indexOf('b') >= 0) t = '<b>' + t + '</b>';
            if (f.indexOf('i') >= 0) t = '<i>' + t + '</i>';
            if (f.indexOf('u') >= 0) t = '<u>' + t + '</u>';
            if (f.indexOf('s') >= 0) t = '<s>' + t + '</s>';
            return t;
        }).join('');
    }
    const plain = r => (r || []).map(x => x[0]).join('');
    function headRuns(b) {      // a heading keeps only its strike-through (a retired amendment), not bold or underline
        return (b.r || [[b.x, '']]).map(x => (x[1] || '').indexOf('s') >= 0 ? '<s>' + esc(x[0]) + '</s>' : esc(x[0])).join('');
    }
    function block(b) {
        if (b.k === 'h') return '<h3 class="art" id="' + esc(b.id) + '" data-t="' + esc(b.x.toLowerCase()) + '">' + headRuns(b) + '</h3>';
        if (b.k === 's') return '<h4 data-t="' + esc(b.x.toLowerCase()) + '">' + esc(b.x) + '</h4>';
        if (b.k === 't') return '<div data-t="' + esc(b.rows.map(r => r.join(' ')).join(' ').toLowerCase()) + '">' + table(b.rows) + '</div>';
        return '<div class="cl l' + Math.min(b.l || 0, 6) + '" data-t="' + esc(plain(b.r).toLowerCase()) + '">' +
            (b.n ? '<span class="cn">' + esc(b.n) + '</span>' : '') + '<span class="ct">' + runs(b.r) + '</span></div>';
    }
    async function constitution(goto) {
        const d = await load('constitution');
        const heads = d.blocks.filter(b => b.k === 'h');
        const html = '<div class="page-head"><p class="kicker">League Office</p><h1>Constitution</h1>' +
            '<p class="lede">' + esc(d.title) + '. Revision ' + esc(d.revision) + ', ' + esc(d.dated) + '.</p></div>' +
            '<div class="doc"><div class="card"><h2>Contents</h2><ul class="toc">' +
            heads.map(h => '<li><a href="#office/constitution/' + esc(h.id) + '">' + headRuns(h) + '</a></li>').join('') + '</ul></div>' +
            '<div class="find"><label for="q"><b>Find in the Constitution</b></label><input id="q" type="search" autocomplete="off" placeholder="keeper, waiver, Briggs…"><span id="qn" class="muted small" aria-live="polite"></span></div>' +
            '<div id="con">' + d.blocks.map(block).join('') + '</div>' + source(d) +
            (d.names === 'short' ? '<p class="small muted">On this site, full names are shortened to a first name and last initial. The official document has them in full.</p>' : '') + '</div>';
        const after = root => {
            const q = root.querySelector('#q'), out = root.querySelector('#qn'), rows = Array.from(root.querySelectorAll('#con > [data-t]'));
            q.addEventListener('input', () => {
                const s = q.value.trim().toLowerCase();
                let n = 0;
                rows.forEach(el => {
                    const hit = !s || el.getAttribute('data-t').indexOf(s) >= 0;
                    if (hit && s) n++;
                    el.hidden = !hit && !(el.tagName === 'H3');          // article headings stay, so a hit shows where it sits
                });
                out.textContent = s ? (n + (n === 1 ? ' place' : ' places')) : '';
            });
            if (goto) { const el = root.querySelector('#' + CSS.escape(goto)); if (el) el.scrollIntoView(); }
        };
        return { html, after, title: 'Constitution' };
    }

    // ----- Dynasty Rankings -----
    const SHORT = { 'Dynasty Ranking Score': 'Score', 'Total Dynasty Points': 'Dynasty points', 'Championships': 'Champ', 'Second Place Finishes': '2nd',
        'Third Place Finishes': '3rd', 'First in Total Points': '1st in points', 'Second In Total Points': '2nd in points', 'Make Playoffs': 'Playoffs',
        'Win Division': 'Division wins', 'Playoff Win': 'Playoff wins', 'Back to Back Championship': 'Back-to-back champ', 'Last Place': 'Last place',
        'Back to Back Last Place': 'Back-to-back last', 'Previous Dynasty Ranking Bonus': 'Previous dynasty bonus',
        'Permanent Record Holder Bonus': 'Permanent record bonus', 'Record Holder Bonus': 'Record bonus', 'Seasons missed before entering': 'Seasons missed',
        'Season Left League': 'Left in season' };
    const HELPER = ['0 in league 1 not in league', 'Current Season'];
    function ranked(d) {        // owners in order of score, highest first
        const rows = d.sheets.Rankings.slice(2).filter(r => r[0]);
        return rows.map(r => ({ owner: r[0], score: parseFloat(r[1]), row: r })).sort((a, b) => b.score - a.score);
    }
    function teamOf(lg, first) {
        if (!lg) return null;
        return lg.teams.find(t => t.owner === first) || null;
    }
    function teamCell(lg, first) {
        const t = teamOf(lg, first);
        if (!t) return '<div class="team"><span><b>' + esc(first) + '</b></span></div>';
        return '<div class="team"><img src="' + esc(t.logo) + '" alt="" loading="lazy"><span><a href="#team/' + t.rid + '">' + esc(t.name) + '</a><span class="who">' + esc(first) + '</span></span></div>';
    }
    async function rankings(lg) {
        const d = await load('rankings');
        const R = d.sheets.Rankings, head = R[1], list = ranked(d);
        const cols = head.map((h, i) => i).filter(i => i > 0 && head[i] && HELPER.indexOf(head[i]) < 0 && list.some(x => x.row[i]));
        const cell = (h, v) => h === 'Win %' && v ? v + '%' : v;
        const tbl = '<div class="scroll"><table><thead><tr><th>#</th><th>Team</th>' +
            cols.map(i => '<th class="num" title="' + esc(head[i]) + '">' + esc(SHORT[head[i]] || head[i]) + '</th>').join('') + '</tr></thead><tbody>' +
            list.map((x, n) => '<tr><td class="rank">' + (n + 1) + '</td><td>' + teamCell(lg, x.owner) + '</td>' +
                cols.map(i => '<td class="num' + (i === 1 ? ' big' : '') + '">' + esc(cell(head[i], x.row[i])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
        const top = R[0].filter(Boolean);
        const retired = d.sheets.Retired.slice(2).filter(r => r[0]);
        const html = '<div class="page-head"><p class="kicker">' + esc(top.slice(1).join(' · ')) + '</p><h1>Dynasty Rankings</h1>' +
            '<p class="lede">' + esc(top[0] || '') + '. Kept by the commissioner; the site only puts the owners in order of score.</p></div>' +
            '<div class="card">' + tbl + '</div>' +
            '<div class="grid g2 block"><div class="card"><h2>How the score is made</h2><p class="small muted">From the workbook\'s Scoring sheet. The full rule is Amendment I of the <a href="#office/constitution">Constitution</a>.</p>' +
            table(d.sheets.Scoring) + '</div>' +
            '<div class="stack"><div class="card"><h2>Records</h2>' + table(d.sheets.Records.slice(1), d.sheets.Records[0].map((h, i) => h || (i === 2 ? 'Mark' : ''))) +
            '<p class="small muted">More record holders are listed in Article XIII of the Constitution.</p></div>' +
            (retired.length ? '<div class="card"><h2>Retired</h2>' + table(retired.map(r => [r[0], r[1], r[2] ? r[2] + '%' : '', r[4] + '-' + r[5]]), ['Owner', 'Score', 'Win %', 'W-L']) + '</div>' : '') +
            '</div></div>' + source(d);
        return { html, title: 'Dynasty Rankings' };
    }

    // ----- Drop Points -----
    function owedFor(dp, list) {        // which line of Amendment IX each owner falls under, by place in the Dynasty Rankings
        if (list.length !== 10) return null;            // the four lines of the rule describe ten teams
        const pick = n => n <= 3 ? dp.owed[0] : n <= 6 ? dp.owed[1] : n <= 9 ? dp.owed[2] : dp.owed[3];
        return list.map((x, i) => ({ owner: x.owner, place: i + 1, rule: pick(i + 1) }));
    }
    async function droppoints(lg) {
        const [dp, rk] = await Promise.all([load('droppoints'), load('rankings')]);
        const owed = owedFor(dp, ranked(rk));
        const stamp = (rk.sheets.Rankings[0][0] || '').replace(/^Updated:\s*/, '');
        const owedTbl = owed ? '<div class="scroll"><table><thead><tr><th>#</th><th>Team</th><th>Line of the rule</th><th class="num">Points to drop</th></tr></thead><tbody>' +
            owed.map(o => '<tr><td class="rank">' + o.place + '</td><td>' + teamCell(lg, o.owner) + '</td><td>' + esc(o.rule.who) + ' in Dynasty Rankings</td><td class="num big">' +
                (o.rule.points ? o.rule.points : 'No drops') + '</td></tr>').join('') + '</tbody></table></div>'
            : '<p>The rule\'s four lines describe ten teams; the rankings list a different number, so the site does not work this out.</p>';
        const pos = ['All', 'QB', 'RB', 'WR', 'TE'];
        const html = '<div class="page-head"><p class="kicker">Offseason</p><h1>Drop Points</h1>' +
            '<p class="lede">Each team keeps ' + dp.keepers + ' players and must drop players worth a set number of points. The rule is Amendment IX of the ' +
            '<a href="#office/constitution">Constitution</a>; compensatory picks are Amendment X.</p></div>' +
            '<div class="grid split"><div class="card"><h2>Points each team must drop</h2><p class="small muted">By the Dynasty Rankings as they stand in the workbook (' + esc(stamp) +
            '). The rankings at the end of the season are the ones that count.</p>' + owedTbl + '</div>' +
            '<div class="stack"><div class="card"><h2>What a player is worth</h2><p class="small muted">Points by tier, from Amendment IX. They can shift slightly when the tiers are posted.</p>' +
            '<div class="scroll"><table><thead><tr><th>Tier</th><th class="num">Points</th></tr></thead><tbody>' +
            dp.tierPoints.map(t => '<tr><td>Tier ' + t.tier + '</td><td class="num big">' + t.points + '</td></tr>').join('') + '</tbody></table></div></div>' +
            '<div class="card"><h2>Compensatory picks</h2><p class="small muted">For dropping good players beyond the forced drops. From Amendment X.</p><ul>' +
            dp.compPicks.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div></div></div>' +
            '<section><div class="card"><div class="card-head"><h2>The ' + esc(dp.offseason) + ' offseason list</h2><span class="tag">Last offseason</span></div>' +
            '<p class="small muted">' + dp.players.length + ' players in ' + dp.tierPoints.length + ' tiers, as posted for the ' + esc(dp.offseason) + ' offseason. The next list is posted after this season.</p>' +
            '<div class="find"><label for="pq"><b>Find a player</b></label><input id="pq" type="search" autocomplete="off" placeholder="name or NFL team">' +
            pos.map((p, i) => '<button type="button" class="pill" data-pos="' + p + '" aria-pressed="' + (i === 0) + '">' + p + '</button>').join('') +
            '<span id="pn" class="muted small" aria-live="polite"></span></div>' +
            '<div class="scroll"><table id="plist"><thead><tr><th class="n">Rank</th><th>Player</th><th>Position</th><th class="num">Age</th><th class="num">Tier</th><th class="num">Points</th></tr></thead><tbody>' +
            dp.players.map(p => '<tr data-t="' + esc(p.name.toLowerCase()) + '" data-pos="' + esc(p.pos.replace(/\d+$/, '')) + '"><td class="n">' + p.rank + '</td><td><b>' + esc(p.name) +
                '</b></td><td>' + esc(p.pos) + '</td><td class="num">' + esc(p.age) + '</td><td class="num">' + p.tier + '</td><td class="num big">' + p.points + '</td></tr>').join('') +
            '</tbody></table></div></div></section>' +
            '<section class="grid g2"><div class="card"><h2>The fine print</h2><p class="small muted">The notes from the drop points sheet, word for word.</p>' +
            dp.notes.map(n => '<p class="pre">' + esc(n) + '</p>').join('') + '</div>' +
            '<div class="card"><h2>' + esc(dp.offseason) + ' drops</h2><p class="small muted">From the sheet\'s Drops tab.</p>' +
            table(dp.drops.map(x => [x.owner, x.suggested, x.confirmed]), ['Owner', 'Suggested', 'Confirmed']) + '</div></section>' + source(dp);
        const after = root => {
            const q = root.querySelector('#pq'), out = root.querySelector('#pn'), rows = Array.from(root.querySelectorAll('#plist tbody tr'));
            const pills = Array.from(root.querySelectorAll('[data-pos].pill'));
            let want = 'All';
            const run = () => {
                const s = q.value.trim().toLowerCase();
                let n = 0;
                rows.forEach(tr => {
                    const hit = (want === 'All' || tr.getAttribute('data-pos') === want) && (!s || tr.getAttribute('data-t').indexOf(s) >= 0);
                    tr.hidden = !hit; if (hit) n++;
                });
                out.textContent = (s || want !== 'All') ? (n + (n === 1 ? ' player' : ' players')) : '';
            };
            q.addEventListener('input', run);
            pills.forEach(b => b.addEventListener('click', () => {
                want = b.getAttribute('data-pos');
                pills.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
                run();
            }));
        };
        return { html, after, title: 'Drop Points' };
    }

    // ----- Change log -----
    function inline(s) {
        return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    }
    async function changelog() {
        const d = await load('changelog');
        const out = [];
        let list = false, intro = [];
        const close = () => { if (list) { out.push('</ul>'); list = false; } };
        d.text.split(/\r?\n/).forEach(line => {
            if (/^# /.test(line)) return;                                    // the file's own title
            if (/^## /.test(line)) { close(); out.push('<h3>' + inline(line.slice(3)) + '</h3>'); return; }
            const m = /^(\s*)- (.*)$/.exec(line);
            if (m) { if (!list) { out.push('<ul>'); list = true; } out.push('<li' + (m[1].length ? ' style="margin-left:22px"' : '') + '>' + inline(m[2]) + '</li>'); return; }
            if (!line.trim()) { close(); return; }
            close(); out.push('<p>' + inline(line) + '</p>');
        });
        close();
        const html = '<div class="page-head"><p class="kicker">League Office</p><h1>Change log</h1>' +
            '<p class="lede">Every change to an official league document: what changed, why, and the commissioner\'s word for it.</p></div>' +
            '<div class="doc log">' + out.join('') + source(d) + '</div>';
        return { html, title: 'Change log' };
    }

    return { load, esc, ranked, teamOf, teamCell, owedFor, constitution, rankings, droppoints, changelog };
})();

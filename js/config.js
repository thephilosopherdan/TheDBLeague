// The D.B. League: site settings. Change things here, not in the other files.
// Nothing in this file is a league rule or record. Those live in League Documents.
const DBL = {
    name: 'The D.B. League',
    // Sleeper league for this season. Update at the start of each season.
    leagueId: '1314695909581262848',
    // Who is who. Keyed by Sleeper user id. "first" is the name used in the Dynasty Rankings workbook,
    // "team" is used only when the owner has no team name set in Sleeper, "logo" is the owner's own art.
    // From the commissioner's earlier list of teams and owners (the July 2026 site's js/constants.js).
    owners: {
        '368921092460462080':  { first: 'Dan',     team: 'South Shore Dirty Dawgs',  logo: 'logos/dirtydawgs.png' },
        '399425495596290048':  { first: 'Mark',    team: 'North End Cannolis',       logo: 'logos/cannolis.png' },
        '856696567774683136':  { first: 'Tommy',   team: 'Vermont Maple Baddies',    logo: 'logos/maplebaddies.png' },
        '815024153592745984':  { first: 'Ryan T',  team: 'Reno Deputies',            logo: 'logos/renodeputies.png' },
        '818613649684946944':  { first: 'Benson',  team: 'Warren-G Regulators',      logo: 'logos/regulators.png' },
        '814297857317240832':  { first: 'Melissa', team: 'Belgian Tripel Mama',      logo: 'logos/tripelmama.png' },
        '818631532867641344':  { first: 'Jon',     team: 'Windy City Wankers',       logo: 'logos/wankers.png' },
        '858901414712287232':  { first: 'Matt',    team: 'Brotherly Love Broskis',   logo: 'logos/broskis.png' },
        '1125627970648895488': { first: 'Joe',     team: 'Papa Bear Down Chi-Town',  logo: 'logos/papabear.png' },
        '1294496852862865408': { first: 'Theo',    team: 'The Peeps of America',     logo: 'logos/peeps.png' }
    },
    fallbackLogo: 'logos/league-mark.png',
    // The league database (Firestore): weekly write-ups and messages from the Office of the Commissioner.
    // "project" is the Firebase project id (made 2026-12-08 under the commissioner's own Google account; this league only).
    // If it is ever empty the site simply shows no posts.
    feed: { project: 'the-db-league', collection: 'feed', updates: 'updates' },
    lastWeek: 18            // the last week Sleeper can hold a fantasy game; the league's own weeks come from Sleeper
};

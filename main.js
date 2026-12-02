const { Plugin, ItemView, Modal, Notice, requestUrl, setIcon } = require('obsidian');

const VIEW_TYPE = 'video-game-gallery-view';

// Notes carry Type "Digital Video Game" or "Physical Video Game".
// The tabs filter by that Type, exactly like the Movies gallery
// filters by Movie / Series.
const TYPE_MAP = {
  'digital video game': 'Digital Video Game',
  'digital': 'Digital Video Game',
  'physical video game': 'Physical Video Game',
  'physical': 'Physical Video Game',
  'video game': 'Digital Video Game',
  game: 'Digital Video Game',
  games: 'Digital Video Game'
};

const TYPE_DIGITAL = 'Digital Video Game';
const TYPE_PHYSICAL = 'Physical Video Game';

// The properties shown under each card, in order. These are read from
// the note's own frontmatter exactly as written; the gallery never
// edits an existing note. The New button is the one agreed exception:
// it creates a brand-new note, it never changes one that already
// exists. Order matches the Movies / Books notes: Type, Status,
// Platform, Released, Creator(s), with Duration skipped because
// games have none.
const PROPS_BY_TYPE = {
  'Digital Video Game': ['Status', 'Platform', 'Released', 'Creator(s)'],
  'Physical Video Game': ['Status', 'Platform', 'Released', 'Creator(s)']
};

// Folder for notes created by the New button.
const NEW_NOTE_FOLDER = 'Media Log/Games';

// ---------- Status list for the New-note modal (v1.1.9) ----------
// v1.1.9: the New button Status list is LIVE, not hardcoded. It is
// built at modal-open time from the Status values actually found on
// the game notes in the vault (collectLiveStatuses, below), unioned
// with these defaults so Owned and Endless are offered even before
// the notes use them. 'Not Started' is NOT
// a default any more: it only appears if a note still has it
// (legacy, for backward compat). Default new status is 'Owned'.
const DEFAULT_STATUSES = ['Owned', 'Endless', 'In Progress', 'Completed', 'Wishlist'];
const DEFAULT_NEW_STATUS = 'Owned';

// Platforms offered in the New-note modal. The first five are the ones
// with games today; the rest are consoles planned
// for in the gallery even though he has no games for them yet.
const PLATFORM_OPTIONS = [
  '3DS', 'Atari 2600', 'Atari 7800', 'Atari Jaguar', 'Atari Lynx',
  'ColecoVision', 'Dreamcast', 'DS', 'Epic', 'Game Boy',
  'Game Boy Advance', 'Game Boy Color', 'GameCube', 'Manic', 'Mobile',
  'Neo Geo',
  'Neo Geo Pocket', 'NES', 'Nintendo 64', 'PC', 'PlayStation 1',
  'PlayStation 2', 'PlayStation 3', 'PlayStation 4', 'PlayStation 5', 'PSP',
  'Sega CD', 'Sega Game Gear', 'Sega Genesis', 'Sega Master System',
  'Sega Saturn', 'Sega SG-1000', 'SNES', 'Steam', 'Switch', 'Switch 2',
  'TurboGrafx-16', 'Virtual Boy', 'Wii', 'Wii U', 'Xbox', 'Xbox 360',
  'Xbox One'
];

// ---------- Platform cover bars (v1.1.0) ----------
// Simple design: every platform gets a solid
// top bar in its main colour, with the console name as plain text
// in it. No frame strips cropped from real covers, no logo PNGs,
// no spines, no corner logos, no full-box detection. The real
// frame strips kept getting cut off at the edges, so this pulls
// back to the original v1.0.0 / v1.0.1 design.
// v1.1.2: corrected v1.1.1 — it got it backwards. The BAR is
// the same size on every card, the CARDS vary. So the top bar is a
// fixed 36px on every platform (see styles.css, .gg-bar), and the
// card ratio is back to each console's real front-panel ratio:
//   Portrait 0.71 — the standard tall box (Xbox, PlayStation, etc.),
//   and since v1.1.8 also DS / 3DS and the whole Game Boy family:
//   their real covers are portrait box art (~0.67-0.75, measured
//   from the shipped DS / Pokémon covers), so the old wide / square
//   ratios cropped the title off the top and bottom (New Super
//   Mario Bros. lost its title in the preview). Portrait 0.71
//   shows the full cover, like Xbox / Epic.
//   Landscape — SNES 1.40 (its real box is wide).
//   Square 1.00 — PlayStation 1, Dreamcast, Manic.
//   Wide — Nintendo 64 1.37 (its real box is wide, not square).
//   Tall — PSP 0.58 (its UMD case is tall, not 0.71 portrait).
// v1.1.8: DS / 3DS / Game Boy / Game Boy Color / Game Boy Advance
// labels are the short forms (DS, 3DS, GB, GBC, GBA), so the
// Digital / Physical pill inside the 36px bar on the left can
// never cut off or overlap the console name on the right.
// v1.2.0: same for Switch / Switch 2 — bar labels are just
// SWITCH and SWITCH 2 (note Platform values stay 'Switch' /
// 'Switch 2', and 'Xbox Series X/S' was dropped from the
// New-note platform picker only, so new games use Xbox One).
// Each entry: label (plain text in the bar), accent/bg (solid bar
// colour), fg (text colour on the bar), bar (kept for compatibility,
// ignored — the bar is a fixed 36px), ratio (front-panel width /
// height, per console, not one ratio per class).
const PLATFORM_STYLES = {
  'Xbox': { label: 'XBOX', accent: '#107c10', bg: '#107c10', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Xbox 360': { label: 'XBOX 360', accent: '#ffffff', bg: '#ffffff', fg: '#107c10', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Xbox One': { label: 'XBOX ONE', accent: '#107c10', bg: '#107c10', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Xbox Series X/S': { label: 'XBOX SERIES X|S', accent: '#107c10', bg: '#107c10', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Steam': { label: 'STEAM', accent: '#1b2838', bg: '#1b2838', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Epic': { label: 'EPIC GAMES', accent: '#2f2d2e', bg: '#2f2d2e', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PC': { label: 'PC', accent: '#3a3f44', bg: '#3a3f44', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Manic': { label: 'MANIC', accent: '#7b5cff', bg: '#7b5cff', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 1.0, verified: true },
  // v1.2.5: Mobile (iOS + Android as one platform). Silver bar with
  // white text. Silver is darkened to #8e8e93 (Apple
  // system gray) so white text reads; bright silver #c0c0c0 would
  // wash white text out. Ratio 0.71 portrait, like most cards.
  'Mobile': { label: 'MOBILE', accent: '#8e8e93', bg: '#8e8e93', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  '3DS': { label: '3DS', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'DS': { label: 'DS', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Game Boy': { label: 'GB', accent: '#c8c8c8', bg: '#c8c8c8', fg: '#111111', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Game Boy Color': { label: 'GBC', accent: '#009e9e', bg: '#009e9e', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Game Boy Advance': { label: 'GBA', accent: '#5a4fcf', bg: '#5a4fcf', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'NES': { label: 'NINTENDO', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'SNES': { label: 'SUPER NINTENDO', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 1.40, verified: true },
  'Nintendo 64': { label: 'NINTENDO 64', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 1.37, verified: true },
  'GameCube': { label: 'NINTENDO GAMECUBE', accent: '#6b5b95', bg: '#6b5b95', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Wii': { label: 'Wii', accent: '#0096c8', bg: '#0096c8', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Wii U': { label: 'Wii U', accent: '#0096c8', bg: '#0096c8', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Switch': { label: 'SWITCH', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Switch 2': { label: 'SWITCH 2', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Virtual Boy': { label: 'VIRTUAL BOY', accent: '#e60012', bg: '#e60012', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Atari 2600': { label: 'ATARI 2600', accent: '#cc0000', bg: '#cc0000', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Atari 7800': { label: 'ATARI 7800', accent: '#cc0000', bg: '#cc0000', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Atari Lynx': { label: 'ATARI LYNX', accent: '#cc0000', bg: '#cc0000', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Atari Jaguar': { label: 'ATARI JAGUAR', accent: '#000000', bg: '#000000', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'ColecoVision': { label: 'COLECOVISION', accent: '#0066cc', bg: '#0066cc', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Neo Geo': { label: 'NEO-GEO', accent: '#000000', bg: '#000000', fg: '#c9a227', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Neo Geo Pocket': { label: 'NEO GEO POCKET', accent: '#000000', bg: '#000000', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PlayStation 1': { label: 'PlayStation', accent: '#003791', bg: '#003791', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 1.0, verified: true },
  'PlayStation 2': { label: 'PlayStation 2', accent: '#003791', bg: '#003791', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PlayStation 3': { label: 'PLAYSTATION 3', accent: '#003791', bg: '#003791', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PlayStation 4': { label: 'PS4', accent: '#0070d1', bg: '#0070d1', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PlayStation 5': { label: 'PS5', accent: '#ffffff', bg: '#ffffff', fg: '#111111', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'PSP': { label: 'PSP', accent: '#003791', bg: '#003791', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.58, verified: true },
  'Sega Game Gear': { label: 'SEGA GAME GEAR', accent: '#17569b', bg: '#17569b', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Sega Genesis': { label: 'GENESIS', accent: '#17569b', bg: '#17569b', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Sega Master System': { label: 'MASTER SYSTEM', accent: '#17569b', bg: '#17569b', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Sega SG-1000': { label: 'SG-1000', accent: '#000000', bg: '#000000', fg: '#c9a227', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Sega Saturn': { label: 'SEGA SATURN', accent: '#17569b', bg: '#17569b', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'Dreamcast': { label: 'Dreamcast', accent: '#ff6600', bg: '#ff6600', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 1.0, verified: true },
  'Sega CD': { label: 'SEGA CD', accent: '#17569b', bg: '#17569b', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
  'TurboGrafx-16': { label: 'TURBOGRAFX 16', accent: '#7b2fbe', bg: '#7b2fbe', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: true },
};

// v1.0.9: the notes say "Nintendo DS" but the style key is "DS".
// Without this alias the lookup fell through to the unknown-platform
// fallback (a TEXT top bar saying NINTENDO DS) instead of the real
// left white spine — exactly what the screenshots showed. Same for
// "Nintendo 3DS" -> "3DS". The alias means notes already in the vault
// work without a re-import; new notes use the short key.
const PLATFORM_ALIASES = {
  'Nintendo DS': 'DS',
  'Nintendo 3DS': '3DS',
  'Nintendo GameCube': 'GameCube',
  'Nintendo Switch': 'Switch',
};
function platformStyle(name) {
  const key = PLATFORM_ALIASES[String(name || '').trim()] || String(name || '').trim();
  if (PLATFORM_STYLES[key]) return PLATFORM_STYLES[key];
  // Unknown platform: a neutral frame with the platform name as-is.
  return { label: key.toUpperCase(), accent: '#3a3f44', bg: '#3a3f44', fg: '#ffffff', frame: 'top', bar: 0.11, align: 'left', ratio: 0.71, verified: false };
}

function normalizeType(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase();
  return TYPE_MAP[key] || null;
}

function displayValue(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(String).join(', ');
  return String(value);
}

function platformList(fm) {
  const raw = fm && fm.Platform;
  if (Array.isArray(raw)) return raw.map(String).map((s) => s.trim()).filter(Boolean);
  const single = displayValue(raw).trim();
  if (!single) return [];
  // A note written with a comma-joined string still works.
  return single.split(',').map((s) => s.trim()).filter(Boolean);
}

function hueFromString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 360;
  }
  return hash;
}

// ---------- Cover lookup (free sources, no API keys, no Google) ----------

function normalizeTitle(text) {
  return String(text || '')
    .toLowerCase()
    // v1.0.8: transliterate accents first — "Pokémon" must become
    // "pokemon", not "pok mon", or every Pokémon title match, the
    // paired-half map, and the Yellow alias key all fail silently.
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\((\d{4})\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function yearIn(text) {
  const match = String(text || '').match(/\b(18|19|20)\d{2}\b/);
  return match ? parseInt(match[0], 10) : null;
}

function cleanSearchTitle(title) {
  return String(title || '').replace(/\s*\(\d{4}\)\s*/g, ' ').trim();
}

// v1.0.3: the v1.0.2 exact-match lookups missed most games, so the
// matchers below are deliberately loose in safe ways only:
//   * Roman numerals and Arabic numerals are equivalent
//     ("Red Dead Redemption II" = "Red Dead Redemption 2").
//   * A trailing edition word on either side is ignored
//     ("Grand Theft Auto V Enhanced" = "Grand Theft Auto V",
//     "The Witcher 3: Wild Hunt — Remastered" = "The Witcher 3:
//     Wild Hunt"). The equality check still has to hold AFTER
//     stripping, so "Minecraft" never matches "Minecraft
//     Dungeons" — a bare prefix match was tested and rejected
//     for exactly that false positive.
//   * A trailing " Version" is ignored ("Pokémon – Black
//     Version" -> "Pokémon Black"), and a combined article
//     ("Pokémon Black and White") is accepted for it.
const ROMAN_NUMERALS = {
  ii: '2', iii: '3', iv: '4', v: '5', vi: '6',
  vii: '7', viii: '8', ix: '9', x: '10'
};

function normalizeTitleLoose(text) {
  return normalizeTitle(text).split(' ')
    .map((w) => ROMAN_NUMERALS[w] || w).join(' ');
}

const EDITION_SUFFIX = /\s+(remastered|definitive edition|enhanced|game of the year edition|complete edition|deluxe edition|deluxe|ultimate edition|collection|celebration edition|special edition|anniversary edition|directors cut|gold edition|rehydrated|remaster|remake)$/i;

function stripEditionTitle(title) {
  return String(title || '')
    .replace(/–|—/g, ' ')
    .replace(EDITION_SUFFIX, '')
    .replace(/\s+version\s+(\d+)/i, ' $1')
    .replace(/\s+version\s*$/i, '')
    .replace(/\s+season\s+\d+.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url) {
  // Bulk lookups can trip rate limits (HTTP 429) on the cover sources.
  // Retry those, and server errors, with a growing wait instead of
  // giving up on the title.
  const waits = [900, 2200, 4000];
  let lastError = new Error('Request failed');
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    let retryable = false;
    try {
      const response = await requestUrl({ url: url, method: 'GET', throw: false });
      if (response.status === 200) return response.json;
      lastError = new Error('HTTP ' + response.status);
      retryable = response.status === 429 || response.status >= 500;
      // v1.0.8: Wikipedia sends Retry-After on 429; honour it
      // (capped at 10s) instead of hammering with fixed waits.
      if (response.status === 429 && response.headers) {
        const ra = parseInt(response.headers['retry-after'] || response.headers['Retry-After'] || '0', 10);
        if (ra > 0) {
          await new Promise((resolve) => setTimeout(resolve, Math.min(ra, 10) * 1000));
        }
      }
    } catch (e) {
      lastError = e;
      retryable = true;
    }
    if (!retryable) break;
    if (attempt < waits.length) {
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]));
    }
  }
  throw lastError;
}

function stripDisambiguation(text) {
  return String(text || '').replace(/\s*\([^)]*\)\s*$/, '');
}

// Wikipedia fallback: the summary endpoint has no image for some
// pages (Minecraft, Fortnite) even though the infobox has one.
// Read the infobox |image= field from the wikitext and resolve it
// through the imageinfo API. The result is sometimes a logo rather
// than box art (Minecraft, Fortnite) — still the game's own official
// art, and better than no cover. fetchWikitext is defined below;
// function declarations hoist, so this is safe to call.
async function findWikipediaInfoboxImage(page, expectedRatio) {
  let text = '';
  try {
    text = await fetchWikitext(page);
  } catch (e) {
    return '';
  }
  const m = String(text || '').match(/\|\s*image\s*=\s*([^\n|]+)/i);
  if (!m) return '';
  const file = m[1].trim()
    .replace(/^\[\[File:/i, '')
    .replace(/\|.*$/, '')
    .replace(/\]\]$/, '');
  if (!file) return '';
  // v1.0.4: a file named *Logo* is a logo, not box art. ARK and
  // Armored Warfare got logo-only covers from this fallback before.
  if (/logo/i.test(file)) return '';
  let data;
  try {
    data = await fetchJson(
      'https://en.wikipedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|size&iiurlwidth=500&titles=' +
      encodeURIComponent('File:' + file) + '&format=json'
    );
  } catch (e) {
    return '';
  }
  const pages = (data && data.query && data.query.pages) || {};
  const first = Object.values(pages)[0] || {};
  const info = (first.imageinfo && first.imageinfo[0]) || {};
  // v1.0.4: reject landscape banners and tiny icons. Real box art
  // is portrait (or near-square for jewel cases): width/height
  // roughly 0.45-1.3. When the game's platform ratio is known, the
  // image must also be close to that box shape (within 0.25):
  // ARK's 316x316 square logo (ratio 1.0) is NOT the Epic box
  // (ratio 0.71), so it is rejected instead of becoming a solid-
  // colour logo cover. Require height >= 200px as well.
  if (info.width && info.height) {
    const r = info.width / info.height;
    // v1.0.8: a wide paired composite (ratio ~2.0) is accepted here
    // too — it is half-cropped on download. The caller passes the
    // page title, not the note title, so paired detection uses the
    // infobox file name: paired files are the two-version composites.
    if (r > 1.6) {
      const f = String(file || '').toLowerCase();
      if (/black|white|firered|leafgreen|heartgold|soulsilver/.test(f)) {
        return (info.thumburl || info.url || '').split('?')[0];
      }
      return '';
    }
    if (r < 0.45 || r > 1.3 || info.height < 200) return '';
    if (expectedRatio && Math.abs(r - expectedRatio) > 0.25) return '';
  }
  return (info.thumburl || info.url || '').split('?')[0];
}

// v1.0.8: paired Pokémon games share one Wikipedia article and one
// WIDE composite image (two box covers side by side, ratio ~2.0-2.2).
// The composite is real box art, but it is TWO covers: left half is
// the first-named game, right half is the second. Verified by viewing
// the files: Black left / White right, FireRed left / LeafGreen
// right, HeartGold left / SoulSilver right, Black 2 left / White 2
// right. downloadPosterFile half-crops it on save, so the stored
// cover is the single exact box for the note's version.
const PAIRED_COVER_HALF = {
  'pokemon black': 'left', 'pokemon white': 'right',
  'pokemon black 2': 'left', 'pokemon white 2': 'right',
  'pokemon firered': 'left', 'pokemon fire red': 'left',
  'pokemon leafgreen': 'right', 'pokemon leaf green': 'right',
  'pokemon heartgold': 'left', 'pokemon soulsilver': 'right'
};

function pairedHalfForTitle(title) {
  const n = normalizeTitleLoose(stripEditionTitle(title));
  for (const [key, half] of Object.entries(PAIRED_COVER_HALF)) {
    if (n === key || n.endsWith(' ' + key) || n.indexOf(key + ' ') >= 0) return half;
  }
  return '';
}

// v1.0.8: direct cover-URL aliases for games with NO standalone box
// art on Wikipedia. Pokémon Yellow redirects to the Red/Blue/Yellow
// article, whose image is the Red/Blue cover (wrong game, ratio 3.0),
// and no Yellow-only file exists on Wikipedia or Commons (checked
// 2026-11-28). This is the real North American Yellow box scan from
// pokemondungeon.com, used only as a last resort after Wikipedia and
// Steam. The Yellow poster is also shipped in the Manic Pokémon
// cover pack, so the plugin does not depend on this link.
const COVER_URL_ALIASES = {
  'pokemon yellow': 'https://pokemondungeon.com/wp-content/uploads/2026/09/Pokemon20-20Yellow20Version20-20Special20Pikachu20Edition20-20Box20Front-scaled.jpg'
};

// Wikipedia: the game article's summary image is usually the box
// art. v1.0.2 accepted only an exact title match, which rejected
// real articles: "Red Dead Redemption 2" (note says II),
// "The Witcher 3: Wild Hunt" (note adds "– Remastered"),
// "Pokémon Black and White" (note says "Black Version").
// v1.0.3 tries the note title, the edition-stripped title, and
// Roman/Arabic variants, and accepts an exact match after loose
// normalisation or a combined "X and Y" article for a stripped
// base title. Anything else is still rejected so a wrong game's
// art is never kept.
async function findWikipediaGameCover(title, year, platforms) {
  // v1.0.8: expected box ratio from the game's first real platform
  // (Manic skipped), used to reject logo/banner images whose shape
  // does not match the box at all.
  let expectedRatio = 0;
  for (const p of (platforms || [])) {
    if (String(p).toLowerCase() === 'manic') continue;
    const st = PLATFORM_STYLES[String(p)];
    if (st && st.ratio) { expectedRatio = st.ratio; break; }
  }
  const bases = [];
  for (const b of [title, stripEditionTitle(title)]) {
    if (b && bases.indexOf(b) < 0) bases.push(b);
  }
  const variants = [];
  for (const b of bases) {
    const cands = [
      b,
      b.replace(/ II\b/g, ' 2').replace(/ III\b/g, ' 3').replace(/ IV\b/g, ' 4').replace(/ V\b/g, ' 5'),
      b.replace(/ 2\b/g, ' II').replace(/ 3\b/g, ' III').replace(/ 4\b/g, ' IV').replace(/ 5\b/g, ' V')
    ];
    for (const c of cands) {
      if (c && variants.indexOf(c) < 0) variants.push(c);
    }
  }
  const wanted = new Set(variants.map((v) => normalizeTitleLoose(v)));
  const stripped = normalizeTitleLoose(stripEditionTitle(title));
  const pairedHalf = pairedHalfForTitle(title);

  // Does this Wikipedia page title match the note title? Exact loose
  // match, a combined "X and Y" article for the stripped base
  // (either half: "Pokémon Black and White" for Black, and
  // "Pokémon FireRed and LeafGreen" for LeafGreen, the second half),
  // or a paired-game article whose title contains the stripped base.
  const pageMatches = (pageTitle) => {
    const loose = normalizeTitleLoose(stripDisambiguation(pageTitle));
    if (wanted.has(loose)) return true;
    if (!stripped) return false;
    if (loose.indexOf(stripped + ' and ') === 0) return true;
    if (loose.endsWith(' and ' + stripped)) return true;
    if (loose.indexOf(' and ' + stripped + ' ') >= 0) return true;
    if (pairedHalf && loose.indexOf(stripped) >= 0) return true;
    // v1.0.8: space-insensitive match — "leaf green" is "leafgreen"
    // on Wikipedia, "fire red" is "firered".
    const looseFlat = loose.replace(/ /g, '');
    const strippedFlat = stripped.replace(/ /g, '');
    if (strippedFlat && looseFlat.indexOf(strippedFlat) >= 0) return true;
    // v1.0.8: second-half of a combined article — "leaf green" is the
    // tail of "FireRed and LeafGreen", so the full stripped title is
    // never a contiguous substring. Match the tail after dropping the
    // series word ("pokemon leaf green" -> "leafgreen").
    const noSeries = stripped.replace(/^[a-z0-9]+ /, '');
    if (noSeries && noSeries !== stripped) {
      const nsFlat = noSeries.replace(/ /g, '');
      if (nsFlat && looseFlat.indexOf(nsFlat) >= 0) return true;
    }
    return false;
  };

  // Is this summary image usable as a cover? Portrait box art passes.
  // A wide composite (ratio > 1.6) passes ONLY for a paired Pokémon
  // title — downloadPosterFile half-crops it to the note's version.
  // Anything else wide is a banner / two-game composite for the wrong
  // game (e.g. Red/Blue cover for Yellow) and is rejected.
  const imageForPage = async (pageTitle) => {
    let summary;
    try {
      summary = await fetchJson(
        'https://en.wikipedia.org/api/rest_v1/page/summary/' +
        encodeURIComponent(pageTitle.replace(/ /g, '_'))
      );
    } catch (e) {
      return '';
    }
    if (!summary || summary.type === 'disambiguation' || !summary.title) return '';
    const orig = (summary && summary.originalimage) || null;
    if (orig && orig.source && orig.width && orig.height) {
      const r = orig.width / orig.height;
      if (r > 1.6) {
        // v1.0.8: paired composite for this version -> accept, it is
        // half-cropped on download. Otherwise fall through to the
        // infobox, which may hold a different single-cover file.
        if (pairedHalf) return orig.source.split('?')[0];
      } else {
        const shapeOk = r >= 0.45 && r <= 1.3 && orig.height >= 200 &&
          (!expectedRatio || Math.abs(r - expectedRatio) <= 0.25);
        if (shapeOk) return orig.source.split('?')[0];
      }
    } else if (orig && orig.source) {
      return orig.source.split('?')[0];
    }
    return await findWikipediaInfoboxImage(pageTitle, expectedRatio);
  };

  // v1.0.8: try the exact page titles FIRST, before any search.
  // Search misses common-word titles entirely (Wikipedia search for
  // "Paladins video game" never returns "Paladins (video game)" in
  // its top 5), and every search query is another request that can
  // trip Wikipedia's rate limit. Direct titles are 1 request each.
  const directTitles = [];
  for (const b of [title, stripEditionTitle(title)]) {
    for (const c of [b, b + ' (video game)']) {
      if (c && directTitles.indexOf(c) < 0) directTitles.push(c);
    }
  }
  for (const pageTitle of directTitles) {
    // A redirect (e.g. "Pokémon Yellow" -> "Pokémon Red, Blue, and
    // Yellow") resolves in the summary response; pageMatches runs
    // against the RESOLVED title, so the wrong game's art is never
    // kept for Yellow — its ratio (3.0) is rejected above anyway.
    let summary;
    try {
      summary = await fetchJson(
        'https://en.wikipedia.org/api/rest_v1/page/summary/' +
        encodeURIComponent(pageTitle.replace(/ /g, '_'))
      );
    } catch (e) {
      continue;
    }
    if (!summary || !summary.title || summary.type === 'disambiguation') continue;
    if (!pageMatches(summary.title)) continue;
    const url = await imageForPage(summary.title);
    if (url) return url;
  }

  // Search as a fallback, with far fewer queries than v1.0.3-1.0.7
  // (which fired up to 9 queries per title and got throttled to
  // 429s on a full 177-game run — Platinum passed alone and failed
  // in the batch for exactly this reason). 300ms between queries.
  const queries = [];
  // v1.2.8: search the edition-stripped base too, not just the
  // full title. variants.slice(0, 2) was the full title and its
  // Roman-numeral swap, so "Mario Kart 8 Deluxe" never searched
  // "Mario Kart 8" and never found its article. The direct-title
  // pass above already tries the full title first, so stripping
  // here can only help, never steal another game's article.
  for (const v of bases) {
    queries.push(v + ' video game');
    queries.push(v);
  }
  for (const query of queries) {
    let data;
    try {
      data = await fetchJson(
        'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=5&prop=info&format=json&gsrsearch=' +
        encodeURIComponent(query)
      );
    } catch (e) {
      continue;
    }
    const pages = (data && data.query && data.query.pages) || {};
    const ordered = Object.values(pages)
      .filter((p) => p && p.title)
      .sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const page of ordered) {
      if (!pageMatches(page.title)) continue;
      const url = await imageForPage(page.title);
      if (url) return url;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return '';
}

// Steam: the store search returns the game's header image (460x215,
// cropped square inside the frame). v1.0.2 read item.header_image,
// a field the storesearch endpoint does not return at all — so
// Steam NEVER matched, even for exact titles like "Cyberpunk 2077"
// and "Halo: The Master Chief Collection" that were sitting in the
// results. v1.0.3 builds the header URL from the app id instead:
// https://cdn.akamai.steamstatic.com/steam/apps/<id>/header.jpg
// Matching is the same loose equality as Wikipedia (edition words
// and Roman/Arabic numerals ignored), and the search term itself is
// edition-stripped first: searching the full note title
// "The Witcher 3: Wild Hunt – Remastered" returns zero results,
// while "The Witcher 3: Wild Hunt" returns the Remastered edition.
async function findSteamCover(title) {
  const term = stripEditionTitle(title);
  let data;
  try {
    data = await fetchJson(
      'https://store.steampowered.com/api/storesearch/?term=' +
      encodeURIComponent(term) + '&cc=US&l=en'
    );
  } catch (e) {
    return '';
  }
  const items = (data && data.items) || [];
  const wanted = normalizeTitleLoose(term);
  for (const item of items) {
    if (normalizeTitleLoose(stripEditionTitle(item.name || '')) === wanted && item.id) {
      return 'https://cdn.akamai.steamstatic.com/steam/apps/' + item.id + '/header.jpg';
    }
  }
  return '';
}

async function findPosterForItem(item) {
  const title = cleanSearchTitle(item.title);
  const year = yearIn(item.title) || yearIn(displayValue(item.fm.Released));
  // v1.0.4 order: Wikipedia FIRST, Steam second. Wikipedia box art
  // is portrait, the real box shape, so it fits the tall console
  // frames. A Steam header is 460x215 landscape. v1.1.6: the CSS
  // now centre-crops it flush with object-fit: cover instead of
  // letterboxing it, so Steam stays a last resort only — a header
  // in a portrait frame loses its left/right ends — but it never
  // floats in black bars again.
  const attempts = [];
  attempts.push(() => findWikipediaGameCover(title, year, platformList(item.fm)));
  // v1.0.8: hardcoded alias for games with no standalone Wikipedia
  // box art (Pokémon Yellow — see COVER_URL_ALIASES).
  attempts.push(async () => {
    const key = normalizeTitleLoose(stripEditionTitle(title));
    return COVER_URL_ALIASES[key] || '';
  });
  attempts.push(() => findSteamCover(title));
  for (const attempt of attempts) {
    try {
      const url = await attempt();
      if (url) return url;
    } catch (e) {
      // Source unavailable; fall through to the next one.
    }
  }
  return '';
}

// Wikipedia-only cover, for the "Re-fill bad covers" pass: only a
// portrait box art counts, so a logo-only / solid-colour cover can
// be replaced with real art when one exists.
async function findWikipediaPosterOnly(item) {
  const title = cleanSearchTitle(item.title);
  const year = yearIn(item.title) || yearIn(displayValue(item.fm.Released));
  try { return await findWikipediaGameCover(title, year, platformList(item.fm)); } catch (e) { return ''; }
}

// ---------- Detail lookup (Released / Creator(s)) ----------
// Fills only properties that are empty on a note, and only after the
// user approves the proposed values in a review list. Nothing already
// set is ever overwritten. Released is YYYY-MM-DD. Creator(s) is the
// developer studio, at most two names.
// Sources, in order: Wikipedia first, then Steam store data.
// Release-date rule for the notes: if the game is on
// one platform only, use that platform's release date; if it is on
// several owned platforms, use the earliest date among those owned
// platforms. Never use a date from a platform he does not own.
// Wikipedia's infobox often lists several dates with a platform or
// region next to each one, so the released field is parsed date by
// date and matched against the note's Platform list. Steam dates are
// PC dates, so they are only used when the note's platforms include
// Steam or Epic. Never guess: if no date or developer can be
// verified, the field stays blank.

function capNames(value) {
  const names = String(value || '')
    .replace(/\([^)]*\)/g, '')
    .split(/,| and | & /)
    .map((s) => s.trim())
    .filter(Boolean);
  return names.slice(0, 2).join(', ');
}

function parseReleaseDate(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const sd = s.match(/\{\{\s*start date(?: and age)?\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (sd) {
    return sd[1] + '-' + String(sd[2]).padStart(2, '0') + '-' + String(sd[3]).padStart(2, '0');
  }
  const vg = s.match(/\{\{\s*vgrelease[^}]*?(\d{4})-(\d{1,2})-(\d{1,2})/i);
  if (vg) {
    return vg[1] + '-' + String(vg[2]).padStart(2, '0') + '-' + String(vg[3]).padStart(2, '0');
  }
  const months = {
    january: '01', february: '02', march: '03', april: '04', may: '05',
    june: '06', july: '07', august: '08', september: '09', october: '10',
    november: '11', december: '12'
  };
  let m = s.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && months[m[1].toLowerCase()]) {
    return m[3] + '-' + months[m[1].toLowerCase()] + '-' + String(m[2]).padStart(2, '0');
  }
  m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m && months[m[2].toLowerCase()]) {
    return m[3] + '-' + months[m[2].toLowerCase()] + '-' + String(m[1]).padStart(2, '0');
  }
  m = s.match(/([A-Za-z]+)\s+(\d{4})/);
  if (m && months[m[1].toLowerCase()]) {
    return m[2] + '-' + months[m[1].toLowerCase()] + '-01';
  }
  const y = yearIn(s);
  return y ? String(y) : '';
}

// Find every date in a released field, with the text just before it
// so a platform label next to the date can be matched.
function extractDatedEntries(raw) {
  const text = String(raw || '');
  const entries = [];
  const dateRe = /(\d{4}-\d{2}-\d{2})|([A-Za-z]+ \d{1,2}, \d{4})|(\d{1,2} [A-Za-z]+ \d{4})|([A-Za-z]+ \d{4})/g;
  let m;
  while ((m = dateRe.exec(text)) !== null) {
    const parsed = parseReleaseDate(m[0]);
    if (!parsed || parsed.length < 4) continue;
    const context = text.slice(Math.max(0, m.index - 60), m.index).toLowerCase();
    entries.push({ date: parsed, context: context });
  }
  return entries;
}

function platformMatchesContext(platform, context) {
  const p = String(platform || '').toLowerCase();
  if (!p) return false;
  if (p === 'steam' || p === 'epic' || p === 'pc') {
    return context.includes('windows') || context.includes('pc') ||
      context.includes('steam') || context.includes('microsoft windows') ||
      context.includes('ww') || context.includes('worldwide');
  }
  if (p === 'xbox') {
    return context.includes('xbox') || context.includes('ww') || context.includes('worldwide');
  }
  if (p === 'manic') {
    // Manic is the emulator; the owned games are DS / GBA / GB / GBC.
    return context.includes('nintendo ds') || context.includes('game boy') ||
      context.includes('gba') || context.includes('ww') || context.includes('worldwide');
  }
  return context.includes(p);
}

// Pick the release date for this note from a Wikipedia released field.
function pickReleaseDate(raw, platforms) {
  const entries = extractDatedEntries(raw);
  if (entries.length === 0) return parseReleaseDate(raw);
  const owned = (platforms || []).filter(Boolean);
  if (owned.length === 0) {
    return entries.map((e) => e.date).sort()[0];
  }
  const matching = entries.filter((e) =>
    owned.some((p) => platformMatchesContext(p, e.context))
  );
  const pool = matching.length > 0 ? matching : entries;
  // Earliest full date wins; a year-only value sorts after a full date
  // in the same year, which is what the notes already do.
  return pool.map((e) => e.date).sort()[0];
}

async function fetchWikitext(page) {
  const data = await fetchJson(
    'https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=' +
    encodeURIComponent(page) + '&format=json&formatversion=2'
  );
  const p = (data && data.query && data.query.pages && data.query.pages[0]) || {};
  return (p.revisions && p.revisions[0] && p.revisions[0].slots && p.revisions[0].slots.main && p.revisions[0].slots.main.content) || '';
}

function extractInfobox(text) {
  const start = text.search(/\{\{\s*Infobox/i);
  if (start < 0) return '';
  let depth = 0;
  let i = start;
  while (i < text.length - 1) {
    if (text[i] === '{' && text[i + 1] === '{') { depth++; i += 2; }
    else if (text[i] === '}' && text[i + 1] === '}') {
      depth--;
      i += 2;
      if (depth === 0) return text.slice(start, i);
    } else {
      i++;
    }
  }
  return text.slice(start);
}

function cleanWikiValue(raw) {
  const sd = String(raw || '').match(/\{\{\s*start date(?: and age)?\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (sd) {
    return sd[1] + '-' + String(sd[2]).padStart(2, '0') + '-' + String(sd[3]).padStart(2, '0');
  }
  let text = String(raw || '');
  text = text.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '').replace(/<ref[^>]*\/>/gi, '');
  text = text.replace(/\{\{Plainlist\|/gi, '').replace(/\{\{Ubl\|/gi, '');
  text = text.replace(/\{\{[^}]*\}\}/g, '').replace(/\}\}/g, '');
  text = text.replace(/<br\s*\/?>/gi, ', ');
  text = text.replace(/\n/g, ', ');
  text = text.replace(/\*/g, '');
  text = text.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2');
  text = text.replace(/\[\[([^\]]+)\]\]/g, '$1');
  text = text.replace(/'''/g, '').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '');
  text = text.replace(/\s+/g, ' ').replace(/^[,\s]+/, '').replace(/[,\s]+$/, '').trim();
  return text;
}

function fieldFromBoxRaw(box, field) {
  const m = box.match(
    new RegExp('\\|\\s*' + field + '\\s*=\\s*([\\s\\S]*?)(?=\\n\\s*(\\||\\}\\}))', 'i')
  );
  return m ? m[1] : '';
}

function fieldFromBox(box, field) {
  const raw = fieldFromBoxRaw(box, field);
  return raw ? cleanWikiValue(raw) : '';
}

async function wikipediaGameFromPage(page, platforms) {
  let text = '';
  try {
    text = await fetchWikitext(page);
  } catch (e) {
    text = '';
  }
  const box = extractInfobox(text);
  if (!box) return null;
  const out = {};
  const developer = fieldFromBox(box, 'developer');
  if (developer) out['Creator(s)'] = capNames(developer);
  const releasedRaw = fieldFromBoxRaw(box, 'released');
  if (releasedRaw) {
    const picked = pickReleaseDate(releasedRaw, platforms);
    if (picked) out.Released = picked;
  }
  return Object.keys(out).length > 0 ? out : null;
}

async function findWikipediaGameDetails(title, platforms) {
  const candidates = [title + ' (video game)', title];
  for (const page of candidates) {
    const out = await wikipediaGameFromPage(page, platforms);
    if (out) return out;
  }
  try {
    const data = await fetchJson(
      'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=5&prop=info&format=json&gsrsearch=' +
      encodeURIComponent(title + ' video game')
    );
    const pages = (data && data.query && data.query.pages) || {};
    const ordered = Object.values(pages)
      .filter((p) => p && p.title)
      .sort((a, b) => (a.index || 99) - (b.index || 99));
    const wanted = normalizeTitle(title);
    for (const p of ordered) {
      if (candidates.includes(p.title)) continue;
      if (normalizeTitle(stripDisambiguation(p.title)) !== wanted) continue;
      const out = await wikipediaGameFromPage(p.title, platforms);
      if (out) return out;
    }
  } catch (e) {
    // Search unavailable; Steam still stands.
  }
  return null;
}

// Steam second: store search for the app id, then app details for
// the release date and developers. Steam dates are PC dates, so
// this is only used when the note owns the game on Steam or Epic.
async function findSteamGameDetails(title, platforms) {
  const owned = (platforms || []).map((p) => String(p).toLowerCase());
  if (!owned.includes('steam') && !owned.includes('epic') && !owned.includes('pc')) {
    return null;
  }
  let search;
  try {
    search = await fetchJson(
      'https://store.steampowered.com/api/storesearch/?term=' +
      encodeURIComponent(cleanSearchTitle(title)) + '&cc=US&l=en'
    );
  } catch (e) {
    return null;
  }
  const items = (search && search.items) || [];
  const wanted = normalizeTitle(title);
  const match = items.find((i) => normalizeTitle(i.name || '') === wanted);
  if (!match || !match.id) return null;
  let details;
  try {
    details = await fetchJson(
      'https://store.steampowered.com/api/appdetails?appids=' + match.id + '&cc=US&l=en'
    );
  } catch (e) {
    return null;
  }
  const app = details && details[match.id] && details[match.id].data;
  if (!app) return null;
  const out = {};
  if (app.developers && app.developers.length) {
    out['Creator(s)'] = capNames(app.developers.join(', '));
  }
  if (app.release_date && app.release_date.date) {
    const parsed = parseReleaseDate(app.release_date.date);
    if (parsed) out.Released = parsed;
  }
  return Object.keys(out).length > 0 ? out : null;
}

async function findGameDetails(item) {
  const fields = ['Released', 'Creator(s)'];
  const platforms = platformList(item.fm);
  let found = null;
  try {
    found = await findWikipediaGameDetails(item.title, platforms);
  } catch (e) {
    found = null;
  }
  const steam = await findSteamGameDetails(item.title, platforms);
  if (steam) {
    if (!found) found = {};
    for (const f of fields) {
      if (!found[f] && steam[f]) found[f] = steam[f];
    }
  }
  return found;
}

// v1.2.6: read a note's frontmatter straight from disk, bypassing
// Obsidian's metadata cache. The cache can lag when a note is edited
// outside Obsidian (VS Code bulk edits, manual fills), so Fill
// missing details kept re-looking-up games already
// filled in by hand. Only the simple shapes his notes use are
// parsed: `Key: value`, quoted values, and `- item` lists.
function parseFrontMatterText(text) {
  const match = String(text || '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const out = {};
  let currentKey = null;
  const unquote = (v) => {
    v = String(v || '').trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    return v;
  };
  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine;
    if (!line.trim()) continue;
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey) {
      if (!Array.isArray(out[currentKey])) out[currentKey] = [];
      out[currentKey].push(unquote(listMatch[1]));
      continue;
    }
    const kvMatch = line.match(/^([^:\n]+):\s*(.*)$/);
    if (!kvMatch) { currentKey = null; continue; }
    const key = kvMatch[1].trim();
    const value = kvMatch[2].trim();
    currentKey = key;
    if (!value) { out[key] = []; continue; }
    if (value.startsWith('[') && value.endsWith(']')) {
      out[key] = value.slice(1, -1).split(',').map((s) => unquote(s)).filter(Boolean);
    } else {
      out[key] = unquote(value);
    }
  }
  return out;
}

async function readFrontMatterFromDisk(app, file) {
  try {
    const text = await app.vault.read(file);
    return parseFrontMatterText(text);
  } catch (e) {
    return null;
  }
}

// ---------- Local cover files ----------
// Covers are downloaded into a folder inside this plugin's own folder,
// one file per title, so the gallery works offline. The plugin's data
// file then stores the local path instead of the web address. Because
// the files live under .obsidian, they never show in the file explorer;
// the gallery is the only place they are visible.

// The folder name must match this plugin's folder name.
function getPosterFolder(app) {
  return app.vault.configDir + '/plugins/video-game-gallery/posters';
}

// v1.0.8: is this buffer a real image? A failed fetch used to save
// whatever the server returned (an HTML error page with a 200, an
// empty body) as a .jpg, and the card then showed a broken-image
// icon forever (Paladins / Paradigm in the screenshot). Check the
// content type and the file magic bytes before saving anything.
function imageBytesAreValid(buf, ct) {
  if (!buf || buf.byteLength < 500) return false;
  if (ct && !String(ct).toLowerCase().includes('image')) return false;
  const b = new Uint8Array(buf.slice(0, 12));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true; // JPEG
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true; // PNG
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return true; // GIF
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return true; // WEBP
  return false;
}

// v1.0.8: half-crop a paired Pokémon composite (two covers side by
// side, ratio ~2.0) to the single cover for this note's version.
// Runs in Obsidian (Chromium): load the bytes into an Image, draw
// the correct half onto a canvas, export JPEG. If anything fails,
// the original bytes are returned so the card still gets a cover.
async function halfCropPairedCover(buf, half) {
  try {
    const blob = new Blob([buf], { type: 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('image load failed'));
        im.src = url;
      });
      if (!img.naturalWidth || img.naturalWidth / img.naturalHeight < 1.6) return buf;
      const w = img.naturalWidth, h = img.naturalHeight;
      const halfW = Math.floor(w / 2);
      const sx = half === 'right' ? w - halfW : 0;
      const canvas = document.createElement('canvas');
      canvas.width = halfW;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, 0, halfW, h, 0, 0, halfW, h);
      const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!out) return buf;
      return await out.arrayBuffer();
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (e) {
    return buf;
  }
}

async function downloadPosterFile(plugin, item, url) {
  const waits = [1000];
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    try {
      const response = await requestUrl({ url: url, method: 'GET', throw: false });
      if (response.status === 200 && response.arrayBuffer) {
        const headers = response.headers || {};
        const ct = headers['content-type'] || headers['Content-Type'] || '';
        // v1.0.8: never save a non-image / empty / HTML error body.
        // A bad save used to leave a broken-image icon on the card.
        if (!imageBytesAreValid(response.arrayBuffer, ct)) return '';
        let bytes = response.arrayBuffer;
        // v1.0.8: paired Pokémon composite -> crop to this version.
        const half = pairedHalfForTitle(item.title);
        if (half) bytes = await halfCropPairedCover(bytes, half);
        let ext = '.jpg';
        if (ct.includes('png')) ext = '.png';
        else if (ct.includes('webp')) ext = '.webp';
        else if (ct.includes('gif')) ext = '.gif';
        else {
          const m = url.split('?')[0].match(/\.(png|webp|gif|jpe?g)$/i);
          if (m) ext = '.' + m[1].toLowerCase().replace('jpeg', 'jpg');
        }
        // A half-cropped cover is re-encoded as JPEG above.
        if (half) ext = '.jpg';
        const posterFolder = getPosterFolder(plugin.app);
        if (!(await plugin.app.vault.adapter.exists(posterFolder))) {
          await plugin.app.vault.createFolder(posterFolder);
        }
        const base = item.title.replace(/[\\/:*?"<>|]/g, '').trim() || 'cover';
        let path = posterFolder + '/' + base + ext;
        const takenByOther = Object.keys(plugin.posters).some(
          (p) => plugin.posters[p] === path && p !== item.file.path
        );
        // v1.2.8: belt and braces for the no-overwrite rule. If a
        // file with this name is already sitting in the posters
        // folder and it is not this game's assigned cover (e.g. it
        // was dropped in by hand and the map does not know about
        // it yet), never write over it — save the download under
        // a hashed name instead.
        let fileOnDisk = false;
        try { fileOnDisk = await plugin.app.vault.adapter.exists(path); } catch (e) {}
        if (takenByOther || (fileOnDisk && plugin.posters[item.file.path] !== path)) {
          let hash = 0;
          const s = item.file.path;
          for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 9973;
          path = posterFolder + '/' + base + ' ' + hash + ext;
        }
        await plugin.app.vault.adapter.writeBinary(path, bytes);
        return path;
      }
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable) return '';
    } catch (e) {
      // Fall through to the retry below.
    }
    if (attempt < waits.length) {
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]));
    }
  }
  return '';
}

// ---------- Pretty Properties colors ----------
// Pretty Properties stores the colors a user picks for property values in
// its own settings file. The gallery reads that file (read-only) and paints
// Status values with the same colors. It never writes to that file.

const PP_THEME_COLORS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'];

function ppKeyForms(value) {
  const raw = String(value || '');
  const lower = raw.toLowerCase();
  const dashed = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return [raw, lower, dashed];
}

function ppColorToCss(color, isBackground) {
  if (!color || color === 'default') return '';
  if (color === 'none') return isBackground ? 'transparent' : '';
  if (typeof color === 'string' && PP_THEME_COLORS.includes(color)) {
    return isBackground
      ? 'rgba(var(--color-' + color + '-rgb), 0.2)'
      : 'rgb(var(--color-' + color + '-rgb))';
  }
  if (typeof color === 'object' && typeof color.h === 'number') {
    if (isBackground) {
      return 'hsla(' + color.h + ', ' + color.s + '%, ' + color.l + '%, 0.28)';
    }
    return 'hsl(' + color.h + ', ' + color.s + '%, ' + color.l + '%)';
  }
  return '';
}

function ppPillStyle(setting) {
  if (!setting) return null;
  const style = {};
  const bg = ppColorToCss(setting.pillColor, true);
  if (bg) style.background = bg;
  let text = ppColorToCss(setting.textColor, false);
  if (!text && setting.pillColor && setting.pillColor !== 'none' && setting.pillColor !== 'default') {
    if (typeof setting.pillColor === 'string' && PP_THEME_COLORS.includes(setting.pillColor)) {
      text = 'rgb(var(--color-' + setting.pillColor + '-rgb))';
    } else if (typeof setting.pillColor === 'object' && typeof setting.pillColor.h === 'number') {
      const c = setting.pillColor;
      const l = c.l >= 55 ? Math.max(18, c.l - 28) : Math.min(82, c.l + 28);
      text = 'hsl(' + c.h + ', ' + c.s + '%, ' + l + '%)';
    }
  }
  if (text) style.color = text;
  if (!style.background && !style.color) return null;
  return style;
}

class PosterModal extends Modal {
  // v1.2.3: simple recrop. The cover image file is never edited;
  // the modal only shifts how the image sits in the frame, as an
  // object-position offset (X 0 = left of the image in frame,
  // 50 = centred, 100 = right; Y 0 = top, 50 = centred,
  // 100 = bottom), saved per game in data.json. Dragging the
  // preview up shows more of the bottom of the image (Y offset
  // goes up); dragging down shows more of the top (Y offset
  // goes down); dragging left shows more of the right side
  // (X offset goes up), dragging right shows more of the left
  // (X offset goes down). opts: { position, ratio, barStyle,
  // typeLabel }. position is {x, y}; a plain number is the old
  // Y-only format and reads as {x: 50, y: number}.
  // v1.2.4: the preview is a miniature of the card: the same
  // 36px top bar (platform colour, Digital pill left, short
  // console label right) sits fixed at the top, and the image
  // lives in the art area below it, exactly as on the card.
  // Dragging shifts only the image inside the art area; the
  // bar never moves.
  constructor(app, title, currentUrl, onSubmit, opts) {
    super(app);
    this.noteTitle = title;
    this.currentUrl = currentUrl || '';
    this.onSubmit = onSubmit;
    // v1.2.8: two-axis crop. opts.position is {x, y}; a plain
    // number is the old Y-only format ({x: 50, y: number}).
    const crop = normalizeCoverPosition(opts && opts.position != null ? opts.position : 50);
    this.posX = crop.x;
    this.posY = crop.y;
    this.ratio = (opts && opts.ratio) || 0.71;
    this.barStyle = (opts && opts.barStyle) || null;
    this.typeLabel = (opts && opts.typeLabel) || 'Digital';
    // v1.2.6: per-game Fill missing details, called from the
    // pencil modal. The view supplies it; null when unused.
    this.onFindDetails = (opts && opts.onFindDetails) || null;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Cover for ' + this.noteTitle });
    contentEl.createEl('p', {
      text: 'Paste an image link. The image is saved with the plugin so it also works offline and stays out of your file list. Your note is not changed.',
      cls: 'mg-modal-note'
    });
    const input = contentEl.createEl('input', {
      type: 'text',
      placeholder: 'https://...',
      cls: 'mg-modal-input'
    });
    input.value = this.currentUrl;
    // Recrop: only when there is a cover to preview.
    if (this.currentUrl) {
      contentEl.createEl('h4', { text: 'Recrop', cls: 'gg-recrop-heading' });
      contentEl.createEl('p', {
        text: 'Drag the preview up or down to shift it vertically, left or right to shift it horizontally. The bar at the top is exactly as it will look on the card. The image file is not changed, only how it sits in the frame.',
        cls: 'mg-modal-note'
      });
      const previewWrap = contentEl.createDiv({ cls: 'gg-recrop-preview' });
      previewWrap.style.aspectRatio = String(this.ratio);
      // v1.2.4: miniature of the card frame, same classes as
      // buildCard's renderFrame: .gg-frame holds the fixed 36px
      // .gg-bar (platform colour, short label right) and the
      // Digital / Physical pill (.mg-badge.gg-type-badge, left),
      // with the image in .gg-art below the bar. The bar and pill
      // never move; only the img's object-position changes when
      // he drags, so the preview shows exactly what the card
      // will show after Save cover.
      const frame = previewWrap.createDiv({ cls: 'gg-recrop-frame gg-frame' });
      if (this.barStyle) {
        frame.style.setProperty('--gg-accent', this.barStyle.accent);
        frame.style.setProperty('--gg-bar-bg', this.barStyle.bg || this.barStyle.accent);
        frame.style.setProperty('--gg-bar-fg', this.barStyle.fg || '#ffffff');
      }
      const bar = frame.createDiv({ cls: 'gg-bar' });
      bar.createEl('span', {
        text: this.barStyle ? this.barStyle.label : 'NO PLATFORM',
        cls: 'gg-bar-label'
      });
      const typeBadge = frame.createDiv({ cls: 'mg-badge gg-type-badge' });
      typeBadge.textContent = this.typeLabel;
      const artWrap = frame.createDiv({ cls: 'gg-art' });
      const previewImg = artWrap.createEl('img', { alt: this.noteTitle });
      previewImg.src = this.currentUrl.startsWith('http')
        ? this.currentUrl
        : this.app.vault.adapter.getResourcePath(this.currentUrl);
      previewImg.draggable = false;
      let sliderY = null;
      let sliderX = null;
      const applyPos = () => {
        previewImg.style.objectPosition = this.posX + '% ' + this.posY + '%';
        if (sliderY) sliderY.value = String(this.posY);
        if (sliderX) sliderX.value = String(this.posX);
      };
      applyPos();
      // Pointer drag (mouse + touch): one full preview height of
      // dragging spans the whole 0-100 vertical range, one full
      // preview width spans the whole 0-100 horizontal range.
      // Dragging up (clientY falls) raises the Y offset, showing
      // more bottom; dragging left (clientX falls) raises the X
      // offset, showing more of the right side.
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let startPosX = 50;
      let startPosY = 50;
      previewWrap.addEventListener('pointerdown', (event) => {
        dragging = true;
        startX = event.clientX;
        startY = event.clientY;
        startPosX = this.posX;
        startPosY = this.posY;
        try { previewWrap.setPointerCapture(event.pointerId); } catch (e) {}
        event.preventDefault();
      });
      previewWrap.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        const rect = previewWrap.getBoundingClientRect();
        const width = rect.width || 1;
        const height = rect.height || 1;
        this.posX = clampCoverPosition(startPosX - ((event.clientX - startX) / width) * 100);
        this.posY = clampCoverPosition(startPosY - ((event.clientY - startY) / height) * 100);
        applyPos();
      });
      const endDrag = () => { dragging = false; };
      previewWrap.addEventListener('pointerup', endDrag);
      previewWrap.addEventListener('pointercancel', endDrag);
      const rowY = contentEl.createDiv({ cls: 'gg-recrop-row' });
      rowY.createEl('span', { text: 'Top' });
      sliderY = rowY.createEl('input', { type: 'range', cls: 'gg-recrop-slider' });
      sliderY.min = '0';
      sliderY.max = '100';
      sliderY.value = String(this.posY);
      sliderY.setAttribute('aria-label', 'Cover position, top to bottom');
      sliderY.addEventListener('input', () => {
        this.posY = clampCoverPosition(Number(sliderY.value));
        applyPos();
      });
      rowY.createEl('span', { text: 'Bottom' });
      const rowX = contentEl.createDiv({ cls: 'gg-recrop-row' });
      rowX.createEl('span', { text: 'Left' });
      sliderX = rowX.createEl('input', { type: 'range', cls: 'gg-recrop-slider' });
      sliderX.min = '0';
      sliderX.max = '100';
      sliderX.value = String(this.posX);
      sliderX.setAttribute('aria-label', 'Cover position, left to right');
      sliderX.addEventListener('input', () => {
        this.posX = clampCoverPosition(Number(sliderX.value));
        applyPos();
      });
      rowX.createEl('span', { text: 'Right' });
      const resetBtn = rowX.createEl('button', { text: 'Reset' });
      resetBtn.addEventListener('click', () => {
        this.posX = 50;
        this.posY = 50;
        applyPos();
      });
    }
    const row = contentEl.createDiv({ cls: 'mg-modal-row' });
    const saveBtn = row.createEl('button', { text: 'Save cover', cls: 'mod-cta' });
    saveBtn.addEventListener('click', () => {
      this.onSubmit({ url: input.value.trim(), position: { x: this.posX, y: this.posY } });
      this.close();
    });
    // v1.2.6: per-game Fill missing details. Closes this modal,
    // then looks up Released / Creator(s) for this game only.
    if (this.onFindDetails) {
      const findBtn = row.createEl('button', { text: 'Find missing details' });
      findBtn.addEventListener('click', () => {
        const cb = this.onFindDetails;
        this.close();
        if (cb) cb();
      });
    }
    if (this.currentUrl) {
      const removeBtn = row.createEl('button', { text: 'Remove cover' });
      removeBtn.addEventListener('click', () => {
        this.onSubmit({ url: '', position: null });
        this.close();
      });
    }
    input.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

// v1.2.3: cover recrop offset, 0-100 (50 = centred). Anything
// outside that range, or not a number, falls back to centre.
function clampCoverPosition(value) {
  const n = Number(value);
  if (!isFinite(n)) return 50;
  return Math.max(0, Math.min(100, n));
}

// v1.2.8: two-axis crop position. A stored value is {x, y}; a
// plain number is the old v1.2.3-v1.2.7 Y-only format and reads
// as {x: 50, y: number}. Anything unusable falls back to centre.
function normalizeCoverPosition(value) {
  if (value == null) return { x: 50, y: 50 };
  if (value && typeof value === 'object') {
    return {
      x: clampCoverPosition(value.x != null ? value.x : 50),
      y: clampCoverPosition(value.y != null ? value.y : 50)
    };
  }
  return { x: 50, y: clampCoverPosition(value) };
}

// v1.1.9: live Status list. Scan the vault the same way
// collectItems() does (all markdown files, frontmatter Type must be
// a game type), collect every distinct Status value in first-seen
// order. The New-note modal unions this with DEFAULT_STATUSES.
function collectLiveStatuses(app) {
  const live = [];
  const files = app.vault.getMarkdownFiles();
  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache && cache.frontmatter ? cache.frontmatter : null;
    if (!fm || !normalizeType(fm.Type)) continue;
    const value = displayValue(fm.Status).trim();
    if (value && live.indexOf(value) < 0) live.push(value);
  }
  return live;
}

// Order: defaults first (Owned, Endless, In Progress, Completed,
// Wishlist), then 'Not Started' only if a note still has it, then
// any other custom status found in the notes, in first-seen order.
function orderedStatusOptions(live) {
  const seen = new Set();
  const out = [];
  const add = (s) => {
    const v = String(s || '').trim();
    if (v && !seen.has(v)) { seen.add(v); out.push(v); }
  };
  for (const s of DEFAULT_STATUSES) add(s);
  if (live && live.indexOf('Not Started') >= 0) add('Not Started');
  for (const s of live || []) add(s);
  return out;
}

class GameGalleryView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.tab = 'All';
    this.query = '';
    this.status = 'All';
    this.sort = 'title';
    this.refreshTimer = null;
    // Per-card platform carousel position, keyed by note path.
    // The order follows the note's Platform list order.
    this.carouselIndex = {};
    // v1.2.6: frontmatter read straight from disk by Fill missing
    // details, keyed by note path. It overrides the metadata cache
    // in collectItems() until Obsidian re-indexes that file (the
    // 'changed' handler below drops the entry then).
    this.diskFmByPath = {};
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Video Game Gallery'; }
  getIcon() { return 'gamepad-2'; }

  async onOpen() {
    const container = this.containerEl.children[1];
    container.empty();
    container.addClass('mg-container');
    container.addClass('gg-root');

    this.toolbarEl = container.createDiv({ cls: 'mg-toolbar' });
    this.tabsEl = this.toolbarEl.createDiv({ cls: 'mg-tabs' });
    const controls = this.toolbarEl.createDiv({ cls: 'mg-controls' });

    this.searchEl = controls.createEl('input', {
      type: 'search',
      placeholder: 'Search titles...',
      cls: 'mg-search'
    });
    this.searchEl.addEventListener('input', () => {
      this.query = this.searchEl.value.trim().toLowerCase();
      this.renderGrid();
    });

    this.statusEl = controls.createEl('select', { cls: 'mg-select' });
    this.statusEl.addEventListener('change', () => {
      this.status = this.statusEl.value;
      this.renderGrid();
    });

    this.sortEl = controls.createEl('select', { cls: 'mg-select' });
    this.sortEl.createEl('option', { text: 'Sort: Title A-Z', value: 'title' });
    this.sortEl.createEl('option', { text: 'Sort: Newest release', value: 'released' });
    this.sortEl.createEl('option', { text: 'Sort: Oldest release', value: 'released-oldest' });
    this.sortEl.createEl('option', { text: 'Sort: Creator A-Z', value: 'creator' });
    this.sortEl.createEl('option', { text: 'Sort: Status', value: 'status' });
    this.sortEl.addEventListener('change', () => {
      this.sort = this.sortEl.value;
      this.renderGrid();
    });

    this.newBtn = controls.createEl('button', {
      text: '+ New',
      cls: 'mg-tab mg-new-btn'
    });
    this.newBtn.addEventListener('click', () => this.createNewItem());

    this.autofillBtn = controls.createEl('button', {
      text: 'Auto-fill covers',
      cls: 'mg-tab'
    });
    this.autofillBtn.addEventListener('click', () => this.autofillPosters());

    this.refillBtn = controls.createEl('button', {
      text: 'Re-fill bad covers',
      cls: 'mg-tab'
    });
    this.refillBtn.addEventListener('click', () => this.refillBadPosters());

    this.fillBtn = controls.createEl('button', {
      text: 'Fill missing details',
      cls: 'mg-tab'
    });
    this.fillBtn.addEventListener('click', () => this.fillMissingDetails());

    this.countEl = container.createDiv({ cls: 'mg-count' });
    this.gridEl = container.createDiv({ cls: 'mg-grid' });

    this.registerEvent(this.app.metadataCache.on('changed', (file) => {
      // v1.2.6: Obsidian has re-indexed this file, so its metadata
      // cache is fresh again; drop any disk-read override for it.
      if (file && file.path && this.diskFmByPath) delete this.diskFmByPath[file.path];
      this.scheduleRefresh();
    }));
    this.registerEvent(this.app.vault.on('create', () => this.scheduleRefresh()));
    this.registerEvent(this.app.vault.on('delete', () => this.scheduleRefresh()));
    this.registerEvent(this.app.vault.on('rename', () => this.scheduleRefresh()));

    this.render();
  }

  async onClose() {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }

  scheduleRefresh() {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.render(), 300);
  }

  collectItems() {
    const items = [];
    const files = this.app.vault.getMarkdownFiles();
    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      let fm = cache && cache.frontmatter ? cache.frontmatter : null;
      // v1.2.6: a disk-read override (from Fill missing details) wins over
      // the metadata cache, which can lag after outside edits.
      if (this.diskFmByPath && this.diskFmByPath[file.path]) {
        fm = Object.assign({}, fm || {}, this.diskFmByPath[file.path]);
      }
      if (!fm) continue;
      const type = normalizeType(fm.Type);
      if (!type) continue;
      items.push({ file: file, title: file.basename, type: type, fm: fm });
    }
    return items;
  }

  // v1.2.6: re-read one game's frontmatter from disk and use it
  // for this item (and for later renders, until Obsidian re-indexes
  // the file). Returns true when the note's frontmatter was read.
  async refreshItemFromDisk(item) {
    const diskFm = await readFrontMatterFromDisk(this.app, item.file);
    if (!diskFm) return false;
    this.diskFmByPath[item.file.path] = diskFm;
    item.fm = Object.assign({}, item.fm || {}, diskFm);
    return true;
  }

  render() {
    this.allItems = this.collectItems();
    this.renderTabs();
    this.renderStatusOptions();
    this.renderGrid();
    this.plugin.loadPrettyColors().then((changed) => {
      if (changed) this.renderGrid();
    });
  }

  renderTabs() {
    this.tabsEl.empty();
    const counts = { All: this.allItems.length, 'Digital Video Game': 0, 'Physical Video Game': 0 };
    for (const item of this.allItems) counts[item.type]++;
    const tabs = [
      ['All', 'All'],
      ['Digital Video Game', 'Digital'],
      ['Physical Video Game', 'Physical']
    ];
    for (const [key, label] of tabs) {
      const btn = this.tabsEl.createEl('button', {
        text: label + ' (' + counts[key] + ')',
        cls: 'mg-tab' + (this.tab === key ? ' mg-tab-active' : '')
      });
      btn.addEventListener('click', () => {
        this.tab = key;
        this.status = 'All';
        this.renderTabs();
        this.renderStatusOptions();
        this.renderGrid();
      });
    }
  }

  itemsForTab() {
    if (this.tab === 'All') return this.allItems;
    return this.allItems.filter((item) => item.type === this.tab);
  }

  renderStatusOptions() {
    const statuses = new Set();
    for (const item of this.itemsForTab()) {
      const value = displayValue(item.fm.Status);
      if (value) statuses.add(value);
    }
    const sorted = Array.from(statuses).sort();
    this.statusEl.empty();
    this.statusEl.createEl('option', { text: 'All statuses', value: 'All' });
    for (const s of sorted) {
      this.statusEl.createEl('option', { text: s, value: s });
    }
    if (this.status !== 'All' && !statuses.has(this.status)) this.status = 'All';
    this.statusEl.value = this.status;
  }

  filteredItems() {
    let items = this.itemsForTab();
    if (this.status !== 'All') {
      items = items.filter((item) => displayValue(item.fm.Status) === this.status);
    }
    if (this.query) {
      items = items.filter((item) => item.title.toLowerCase().includes(this.query));
    }
    if (this.sort === 'released') {
      items = items.slice().sort((a, b) => {
        const da = Date.parse(displayValue(a.fm.Released)) || 0;
        const db = Date.parse(displayValue(b.fm.Released)) || 0;
        return db - da;
      });
    } else if (this.sort === 'released-oldest') {
      items = items.slice().sort((a, b) => {
        const da = Date.parse(displayValue(a.fm.Released)) || 0;
        const db = Date.parse(displayValue(b.fm.Released)) || 0;
        return da - db;
      });
    } else if (this.sort === 'creator') {
      items = items.slice().sort((a, b) => {
        const ca = displayValue(a.fm['Creator(s)'] || a.fm.Creator).toLowerCase();
        const cb = displayValue(b.fm['Creator(s)'] || b.fm.Creator).toLowerCase();
        const diff = ca.localeCompare(cb);
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      });
    } else if (this.sort === 'status') {
      const rank = (item) => {
        const s = displayValue(item.fm.Status).trim().toLowerCase();
        if (s === 'not started') return 0;
        if (s === 'in progress') return 1;
        if (s === 'wishlist') return 2;
        if (s === 'completed') return 3;
        return 2;
      };
      items = items.slice().sort((a, b) => {
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
        return a.title.localeCompare(b.title);
      });
    } else {
      items = items.slice().sort((a, b) => a.title.localeCompare(b.title));
    }
    return items;
  }

  renderGrid() {
    if (!this.gridEl) return;
    const items = this.filteredItems();
    this.countEl.setText(items.length + (items.length === 1 ? ' game' : ' games'));
    this.gridEl.empty();
    if (items.length === 0) {
      this.gridEl.createDiv({
        text: 'Nothing here yet. Notes with a Type of Digital Video Game or Physical Video Game will show up automatically.',
        cls: 'mg-empty'
      });
      return;
    }
    for (const item of items) {
      this.gridEl.appendChild(this.buildCard(item));
    }
  }

  async createNewItem() {
    const defaultType = this.tab === TYPE_DIGITAL || this.tab === TYPE_PHYSICAL ? this.tab : TYPE_DIGITAL;
    // v1.1.9: live Status list, built at modal-open time from the
    // notes in the vault, unioned with the defaults (Owned, Endless,
    // In Progress, Completed, Wishlist). Owned / Endless are offered
    // even before the bulk change to Owned / Endless is done.
    const statusOptions = orderedStatusOptions(collectLiveStatuses(this.app));
    new NewItemModal(this.app, defaultType, statusOptions, async (title, type, status, platforms) => {
      const clean = String(title || '').trim().replace(/[\\/:*?"<>|]/g, '').replace(/[. ]+$/, '').trim();
      if (!clean) {
        new Notice('Give the new title a name first.');
        return;
      }
      // v1.1.9: accept any status in the live list; fall back to
      // 'Owned' (not 'Not Started') if somehow outside it.
      const safeStatus = statusOptions.indexOf(status) >= 0 ? status : DEFAULT_NEW_STATUS;
      const safePlatforms = (platforms || []).map((p) => String(p).trim().replace(/"/g, "'")).filter(Boolean);
      try {
        if (!this.app.vault.getAbstractFileByPath(NEW_NOTE_FOLDER)) {
          await this.app.vault.createFolder(NEW_NOTE_FOLDER);
        }
        let path = NEW_NOTE_FOLDER + '/' + clean + '.md';
        let n = 2;
        while (this.app.vault.getAbstractFileByPath(path)) {
          path = NEW_NOTE_FOLDER + '/' + clean + ' ' + n + '.md';
          n++;
        }
        const platformYaml = safePlatforms.length === 0
          ? 'Platform: []\n'
          : 'Platform:\n' + safePlatforms.map((p) => '  - "' + p + '"\n').join('');
        const frontmatter = '---\nType: "' + type + '"\nStatus: "' + safeStatus + '"\n' +
          platformYaml + 'Released: ""\nCreator(s): ""\n---\n';
        const file = await this.app.vault.create(path, frontmatter);
        new Notice('Created ' + file.basename + '.');
        this.app.workspace.getLeaf('tab').openFile(file);
        this.render();
      } catch (e) {
        new Notice('Could not create that note: ' + (e && e.message ? e.message : e));
      }
    }).open();
  }

  async autofillPosters() {
    // v1.2.8: re-scan the posters folder first. A cover dropped
    // in by hand while Obsidian is running is registered here,
    // so it counts as having a cover and is never overwritten.
    await this.plugin.refreshPosterCacheFromDisk();
    const missing = this.itemsForTab().filter(
      (item) => !this.plugin.getPoster(item.file.path)
    );
    if (missing.length === 0) {
      new Notice('Every card in this view already has a cover.');
      return;
    }
    this.autofillBtn.disabled = true;
    const originalLabel = this.autofillBtn.textContent;
    this.autofillBtn.textContent = 'Filling covers...';
    const updates = {};
    let found = 0;
    for (let i = 0; i < missing.length; i++) {
      const item = missing[i];
      this.countEl.setText(
        'Auto-filling covers... ' + (i + 1) + ' of ' + missing.length +
        ' (' + found + ' found)'
      );
      const url = await findPosterForItem(item);
      if (url) {
        updates[item.file.path] = await this.plugin.localizePoster(item, url);
        found++;
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    if (Object.keys(updates).length > 0) {
      await this.plugin.setPosters(updates);
    }
    this.autofillBtn.disabled = false;
    this.autofillBtn.textContent = originalLabel;
    new Notice(
      'Covers filled: ' + found + '. Not found: ' + (missing.length - found) +
      '. Those keep their title cards.'
    );
    this.render();
  }

  // v1.0.4: Auto-fill only ever ran on notes with NO cover, so a
  // bad cover (logo on a solid colour, e.g. ARK / Armored Warfare
  // from the old run) was stuck forever. This pass re-checks every
  // card that already has a cover, Wikipedia portrait box art only,
  // and replaces it only when real box art is found. If none is
  // found the old cover stays, and the per-card pencil > Remove
  // cover is the manual way to clear it.
  async refillBadPosters() {
    // v1.2.8: same disk scan as Auto-fill, so a hand-dropped
    // cover added while Obsidian is running is registered before
    // the re-check decides what to replace.
    await this.plugin.refreshPosterCacheFromDisk();
    const targets = this.itemsForTab().filter(
      (item) => this.plugin.getPoster(item.file.path)
    );
    if (targets.length === 0) {
      new Notice('No covers to re-check in this view.');
      return;
    }
    this.refillBtn.disabled = true;
    const originalLabel = this.refillBtn.textContent;
    this.refillBtn.textContent = 'Re-checking covers...';
    let replaced = 0;
    let kept = 0;
    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      this.countEl.setText(
        'Re-checking covers... ' + (i + 1) + ' of ' + targets.length +
        ' (' + replaced + ' replaced)'
      );
      const url = await findWikipediaPosterOnly(item);
      if (url) {
        const old = this.plugin.getPoster(item.file.path);
        const stored = await this.plugin.localizePoster(item, url);
        // Only replace when the new file is actually different.
        if (stored && stored !== old) {
          await this.plugin.setPoster(item.file.path, stored);
          replaced++;
        } else {
          kept++;
        }
      } else {
        kept++;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    this.refillBtn.disabled = false;
    this.refillBtn.textContent = originalLabel;
    new Notice(
      'Bad-cover re-check done: ' + replaced + ' replaced with real box art, ' +
      kept + ' kept (no better art found — use the pencil > Remove cover on those).'
    );
    this.render();
  }

  // v1.2.9: Download covers is gone. It only ever saved covers
  // that were still web links into the vault, and Auto-fill /
  // Get cover already save every new cover as a file, so there
  // is nothing left for it to do.
  // v1.2.6: Fill missing details for ONE game, from its pencil
  // (cover) modal. Re-reads that note from disk first, so a game
  // already filled in by hand is never looked up again,
  // then runs the same lookup + review flow as the toolbar button,
  // but for this game only.
  async fillMissingDetailsForItem(item) {
    const fields = ['Released', 'Creator(s)'];
    await this.refreshItemFromDisk(item);
    const missing = fields.filter((f) => !displayValue(item.fm[f]).trim());
    if (missing.length === 0) {
      new Notice(item.title + ' already has its details filled in.');
      return;
    }
    this.countEl.setText('Looking up details for ' + item.title + '...');
    let found = null;
    try {
      found = await findGameDetails(item);
    } catch (e) {
      found = null;
    }
    const wanted = {};
    if (found) {
      for (const f of missing) {
        if (found[f]) wanted[f] = found[f];
      }
    }
    this.render();
    if (Object.keys(wanted).length === 0) {
      new Notice('Nothing found online for ' + item.title + '.');
      return;
    }
    new FillDetailsModal(this.app, [{ file: item.file, title: item.title, fields: wanted }], async (selected) => {
      const apply = {};
      for (const [field, value] of Object.entries(wanted)) {
        if (selected.has(item.file.path + '|' + field)) apply[field] = value;
      }
      if (Object.keys(apply).length === 0) return;
      await this.app.fileManager.processFrontMatter(item.file, (fm) => {
        for (const [field, value] of Object.entries(apply)) fm[field] = value;
      });
      new Notice('Details written to ' + item.title + '.');
      this.render();
    }).open();
  }

  async fillMissingDetails() {
    const fields = ['Released', 'Creator(s)'];
    // v1.2.10: re-read EVERY candidate from disk BEFORE picking
    // the targets. The old code picked targets from the metadata
    // cache, then re-read each one inside the loop — so the
    // "Looking up details... X of N" count still ran through
    // every game the cache thought was missing, even when only
    // one was really missing. Now the list itself is built from
    // the disk values, so only games that are actually missing
    // get searched, counted, or shown.
    const candidates = this.itemsForTab();
    for (const item of candidates) {
      await this.refreshItemFromDisk(item);
    }
    const targets = candidates.filter((item) => {
      return fields.some((f) => !displayValue(item.fm[f]).trim());
    });
    if (targets.length === 0) {
      new Notice('No missing details in this view.');
      return;
    }
    this.fillBtn.disabled = true;
    const originalLabel = this.fillBtn.textContent;
    this.fillBtn.textContent = 'Looking up details...';
    const proposals = [];
    let notFound = 0;
    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      this.countEl.setText(
        'Looking up details... ' + (i + 1) + ' of ' + targets.length
      );
      // v1.2.6: re-read this note from disk first. If it was
      // already filled it in by hand, skip it instead of looking
      // it up again (the metadata cache can still say empty).
      await this.refreshItemFromDisk(item);
      if (!fields.some((f) => !displayValue(item.fm[f]).trim())) continue;
      let found = null;
      try {
        found = await findGameDetails(item);
      } catch (e) {
        found = null;
      }
      const wanted = {};
      if (found) {
        for (const f of fields) {
          if (!displayValue(item.fm[f]).trim() && found[f]) wanted[f] = found[f];
        }
      }
      if (Object.keys(wanted).length > 0) {
        proposals.push({ file: item.file, title: item.title, fields: wanted });
      } else {
        notFound++;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    this.fillBtn.disabled = false;
    this.fillBtn.textContent = originalLabel;
    if (proposals.length === 0) {
      new Notice(
        'Nothing found to fill. ' + notFound + ' game(s) had no missing details found online.'
      );
      this.render();
      return;
    }
    new FillDetailsModal(this.app, proposals, async (selected) => {
      let written = 0;
      for (const p of proposals) {
        const apply = {};
        for (const [field, value] of Object.entries(p.fields)) {
          if (selected.has(p.file.path + '|' + field)) apply[field] = value;
        }
        if (Object.keys(apply).length === 0) continue;
        await this.app.fileManager.processFrontMatter(p.file, (fm) => {
          for (const [field, value] of Object.entries(apply)) fm[field] = value;
        });
        written++;
      }
      new Notice('Details written to ' + written + ' note(s).');
      this.render();
    }).open();
    this.render();
  }

  // ---------- Platform carousel card ----------
  // One card per game, one stored cover image per game. The platform
  // frame is drawn in CSS around that same art, so flipping platforms
  // changes the frame, not the art: the next platform's frame pokes
  // out from behind the current one, and the left / right arrows flip
  // through the platforms in the note's Platform list order. Epic's
  // frame is the custom Epic frame (dark slate, EPIC GAMES label);
  // the art underneath is the same Steam cover art, which is exactly
  // how Epic is handled.
  buildCard(item) {
    const card = document.createElement('div');
    card.className = 'mg-card';

    const platforms = platformList(item.fm);
    // Manic is the emulator, not a cover: show only real consoles in the
    // carousel. Platform in the note still lists Manic second, e.g.
    // Nintendo DS, Manic, so the card details keep it.
    const shownPlatforms = platforms.filter((p) => String(p).toLowerCase() !== 'manic');
    const coverPlatforms = shownPlatforms.length > 0 ? shownPlatforms : platforms;
    // v1.2.2: covers follow the note's Platform list order exactly.
    // No platform gets priority: the first platform in the note is
    // the first cover shown, the second is second, and so on.
    // The old Xbox-first override (v1.0.4) was removed here: it
    // forced Xbox / Xbox 360 / Xbox One ahead of the note's order,
    // so a note starting Xbox One still showed the Xbox 360 frame
    // first. Reordering the note now reorders the covers, with no
    // code change.
    const displayPlatforms = coverPlatforms.length > 0 ? coverPlatforms : [''];
    let idx = this.carouselIndex[item.file.path] || 0;
    if (idx >= displayPlatforms.length) idx = 0;
    this.carouselIndex[item.file.path] = idx;

    const posterWrap = document.createElement('div');
    posterWrap.className = 'mg-poster';

    const renderFrame = () => {
      posterWrap.empty();
      const current = displayPlatforms[idx];
      const style = platformStyle(current);
      // The poster box itself takes the real front-panel ratio for
      // this console — v1.1.8: DS / 3DS / Game Boy / Game Boy Color /
      // Game Boy Advance are portrait 0.71, like Xbox / Epic, so
      // their portrait box art shows full with no title cropped
      // off top / bottom. The art is never forced square the way
      // v1.0.x did.
      posterWrap.style.aspectRatio = String(style.ratio || 0.71);
      const frame = document.createElement('div');
      frame.className = 'gg-frame';
      frame.style.setProperty('--gg-accent', style.accent);
      frame.style.setProperty('--gg-bar-bg', style.bg || style.accent);
      frame.style.setProperty('--gg-bar-fg', style.fg || '#ffffff');
      if (style.verified === false) frame.setAttribute('data-unverified', 'true');

      // v1.0.4: the old "next platform peeking out" strip was removed.
      // It sat 20px inside the frame on the right edge and covered
      // the art there (Apex Legends' right side, and the vertical
      // STEAM label at the edge in the screenshot). The carousel
      // arrows + the platform indicator below the cover now show
      // that there are more platforms, with nothing over the art.

      // v1.1.0: plain solid top bar in the console's main colour,
      // with the console name as plain text. No frame strip image,
      // no spine, no corner logo. Every platform gets the same bar.
      {
        const bar = document.createElement('div');
        bar.className = 'gg-bar';
        const barLabel = document.createElement('span');
        barLabel.className = 'gg-bar-label';
        barLabel.textContent = current ? style.label : 'NO PLATFORM';
        bar.appendChild(barLabel);
        frame.appendChild(bar);
      }
      const artWrap = document.createElement('div');
      artWrap.className = 'gg-art';
      const posterUrl = this.plugin.getPoster(item.file.path);
      let posterSrc = '';
      if (posterUrl) {
        posterSrc = posterUrl.startsWith('http')
          ? posterUrl
          : this.app.vault.adapter.getResourcePath(posterUrl);
      }
      if (posterSrc) {
        const img = document.createElement('img');
        img.src = posterSrc;
        img.alt = item.title;
        img.loading = 'lazy';
        // v1.2.3: recrop offset, one per game (not per platform):
        // the same shift applies to every platform cover for this
        // game. 50 = centred, the default when nothing is saved.
        const crop = this.plugin.getCoverPosition(item.file.path);
        img.style.objectPosition = crop.x + '% ' + crop.y + '%';
        let retried = false;
        img.addEventListener('error', async () => {
          if (retried || posterUrl.startsWith('http')) return;
          retried = true;
          try {
            const buf = await this.app.vault.adapter.readBinary(posterUrl);
            const ext = posterUrl.split('.').pop().toLowerCase();
            const type = ext === 'png' ? 'image/png'
              : ext === 'webp' ? 'image/webp'
              : ext === 'gif' ? 'image/gif' : 'image/jpeg';
            img.src = URL.createObjectURL(new Blob([buf], { type }));
          } catch (e) {
            // v1.0.8: the stored file is unreadable / gone — clear
            // the assignment so the card shows its title fallback
            // and Auto-fill can fetch a fresh cover, instead of a
            // broken-image icon forever (Paladins / Paradigm).
            img.remove();
            const fallback = document.createElement('div');
            fallback.className = 'mg-poster-fallback';
            const ft = document.createElement('div');
            ft.className = 'mg-poster-fallback-title';
            ft.textContent = item.title;
            fallback.appendChild(ft);
            artWrap.appendChild(fallback);
            try { await this.plugin.setPoster(item.file.path, ''); } catch (err) {}
          }
        });
        artWrap.appendChild(img);
      } else {
        const hue = hueFromString(item.title);
        const fallback = document.createElement('div');
        fallback.className = 'mg-poster-fallback';
        fallback.style.background =
          'linear-gradient(160deg, hsl(' + hue + ', 42%, 34%), hsl(' + ((hue + 40) % 360) + ', 45%, 20%))';
        const ft = document.createElement('div');
        ft.className = 'mg-poster-fallback-title';
        ft.textContent = item.title;
        fallback.appendChild(ft);
        const creatorText = displayValue(item.fm['Creator(s)'] || item.fm.Creator);
        if (creatorText) {
          const fa = document.createElement('div');
          fa.className = 'mg-poster-fallback-author';
          fa.textContent = creatorText;
          fallback.appendChild(fa);
        }
        artWrap.appendChild(fallback);
      }
      frame.appendChild(artWrap);

      // v1.1.5: Digital / Physical pill INSIDE the 36px bar, left
      // side — same place as the other plugins, exactly the
      // .mg-badge position (top: 8px, left: 8px). The bar's console
      // name stays right-aligned, so the bar holds pill on the
      // left, console name on the right. Badge is a child of
      // .gg-frame with z-index 3, above the bar (z-index 2).
      const typeBadge = document.createElement('div');
      typeBadge.className = 'mg-badge gg-type-badge';
      typeBadge.textContent = item.type === TYPE_PHYSICAL ? 'Physical' : 'Digital';
      frame.appendChild(typeBadge);

      if (displayPlatforms.length > 1) {
        const prevBtn = document.createElement('button');
        prevBtn.className = 'gg-arrow gg-arrow-left';
        prevBtn.textContent = '‹';
        prevBtn.setAttribute('aria-label', 'Previous platform');
        prevBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          idx = (idx - 1 + displayPlatforms.length) % displayPlatforms.length;
          this.carouselIndex[item.file.path] = idx;
          renderFrame();
          if (card._updateIndicator) card._updateIndicator();
        });
        frame.appendChild(prevBtn);
        const nextBtn = document.createElement('button');
        nextBtn.className = 'gg-arrow gg-arrow-right';
        nextBtn.textContent = '›';
        nextBtn.setAttribute('aria-label', 'Next platform');
        nextBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          idx = (idx + 1) % displayPlatforms.length;
          this.carouselIndex[item.file.path] = idx;
          renderFrame();
          if (card._updateIndicator) card._updateIndicator();
        });
        frame.appendChild(nextBtn);
        // v1.0.4: no "1 / 2" pill on the art any more. It covered
        // the bottom of the cover. The indicator lives below the
        // cover instead (see platformIndicator, updated in
        // renderFrame via this._updateIndicator).
      }

      // v1.1.3: the Digital / Physical badge is back on the cover
      // (top-right of the art, see renderFrame), not in the body.

      const posterBtn = document.createElement('button');
      posterBtn.className = 'mg-poster-btn';
      if (posterUrl) {
        posterBtn.addClass('mg-icon-btn');
        setIcon(posterBtn, 'pencil');
        posterBtn.setAttribute('aria-label', 'Change cover');
        posterBtn.setAttribute('title', 'Change cover');
        posterBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          new PosterModal(this.app, item.title, posterUrl, async (result) => {
            const res = (result && typeof result === 'object') ? result : { url: result, position: 50 };
            if (res.url) {
              const stored = res.url ? await this.plugin.localizePoster(item, res.url) : '';
              await this.plugin.setPoster(item.file.path, stored);
              await this.plugin.setCoverPosition(item.file.path, res.position);
            } else {
              await this.plugin.setPoster(item.file.path, '');
              await this.plugin.setCoverPosition(item.file.path, null);
            }
            this.renderGrid();
          }, {
            position: this.plugin.getCoverPosition(item.file.path),
            ratio: style.ratio,
            // v1.2.4: the Recrop preview shows the same 36px bar
            // as this card: this platform's colour and short
            // label, and this game's Digital / Physical pill.
            barStyle: style,
            typeLabel: item.type === TYPE_PHYSICAL ? 'Physical' : 'Digital',
            // v1.2.6: per-game Fill missing details from this modal.
            onFindDetails: () => this.fillMissingDetailsForItem(item)
          }).open();
        });
      } else {
        posterBtn.textContent = 'Get cover';
        posterBtn.addEventListener('click', async (event) => {
          event.stopPropagation();
          posterBtn.disabled = true;
          posterBtn.textContent = 'Finding...';
          // v1.2.8: re-scan the posters folder first. If a cover
          // was dropped in by hand while Obsidian is running, it
          // is registered here and the search never runs, so it
          // can never overwrite it.
          await this.plugin.refreshPosterCacheFromDisk();
          if (this.plugin.getPoster(item.file.path)) {
            new Notice('Cover already in the posters folder for ' + item.title + '.');
            this.renderGrid();
            return;
          }
          const url = await findPosterForItem(item);
          if (url) {
            const stored = await this.plugin.localizePoster(item, url);
            await this.plugin.setPoster(item.file.path, stored);
            new Notice('Cover added for ' + item.title + '.');
            this.renderGrid();
          } else {
            new Notice('No cover found for ' + item.title + '. Paste a link instead.');
            new PosterModal(this.app, item.title, '', async (result) => {
              const res = (result && typeof result === 'object') ? result : { url: result, position: 50 };
              const manualUrl = res.url
                ? await this.plugin.localizePoster(item, res.url)
                : '';
              await this.plugin.setPoster(item.file.path, manualUrl);
              if (manualUrl) await this.plugin.setCoverPosition(item.file.path, res.position);
              this.renderGrid();
            }, {
              // v1.2.6: per-game Fill missing details, also when
              // there is no cover yet.
              onFindDetails: () => this.fillMissingDetailsForItem(item)
            }).open();
            posterBtn.disabled = false;
            posterBtn.textContent = 'Get cover';
          }
        });
      }
      frame.appendChild(posterBtn);
      posterWrap.appendChild(frame);
    };

    // v1.0.5: platform indicator BELOW the cover, never on it.
    // Count only, never the platform name: multi-platform games
    // show "1 / 2", "2 / 2", etc.; single-platform games show
    // nothing here at all (no "Epic" / console tag).
    const platformIndicator = document.createElement('div');
    platformIndicator.className = 'gg-platform-indicator';
    const updateIndicator = () => {
      platformIndicator.textContent = displayPlatforms.length > 1
        ? ((this.carouselIndex[item.file.path] || 0) + 1) + ' / ' + displayPlatforms.length
        : '';
      platformIndicator.style.display = displayPlatforms.length > 1 ? '' : 'none';
    };
    // renderFrame re-runs on every carousel flip; the arrow
    // handlers call this hook afterwards to keep the indicator
    // in step.
    card._updateIndicator = updateIndicator;
    updateIndicator();

    renderFrame();
    card.appendChild(posterWrap);
    card.appendChild(platformIndicator);

    const body = document.createElement('div');
    body.className = 'mg-card-body';
    const title = document.createElement('div');
    title.className = 'mg-card-title';
    title.textContent = item.title;
    body.appendChild(title);

    // v1.1.3: no Digital / Physical badge in the body any more;
    // it is an overlay on the cover (top-right of the art).
    const propNames = PROPS_BY_TYPE[item.type] || [];
    for (const name of propNames) {
      let value = displayValue(item.fm[name]);
      if (!value && name === 'Creator(s)') {
        value = displayValue(item.fm['Creator']);
      }
      if (!value) continue;
      const row = document.createElement('div');
      row.className = 'mg-prop';
      const label = document.createElement('span');
      label.className = 'mg-prop-label';
      label.textContent = name;
      const val = document.createElement('span');
      val.className = 'mg-prop-value';
      val.textContent = value;
      const style = ppPillStyle(this.plugin.getPrettyColorSetting(name, value));
      if (style) {
        val.classList.add('mg-status-pill');
        if (style.background) val.style.background = style.background;
        if (style.color) val.style.color = style.color;
      }
      row.appendChild(label);
      row.appendChild(val);
      body.appendChild(row);
    }
    card.appendChild(body);

    card.addEventListener('click', () => {
      this.app.workspace.getLeaf('tab').openFile(item.file);
    });

    return card;
  }
}

// Ask for a title, a type, a status, and platforms, then hand them
// back to createNewItem. The type defaults to the tab the gallery is
// on, so on the Digital tab it is Digital Video Game and on the
// Physical tab it is Physical Video Game. Released and Creator(s)
// stay out on purpose: Fill missing details finds those.
class NewItemModal extends Modal {
  constructor(app, defaultType, statusOptions, onCreate) {
    super(app);
    this.defaultType = defaultType;
    // v1.1.9: live list passed in by createNewItem; fall back to the
    // defaults if a caller does not supply one.
    this.statusOptions = (statusOptions && statusOptions.length)
      ? statusOptions
      : DEFAULT_STATUSES.slice();
    this.onCreate = onCreate;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl('h2', { text: 'New game' });
    const titleInput = contentEl.createEl('input', {
      type: 'text',
      placeholder: 'Title',
      cls: 'mg-modal-input'
    });
    const typeSelect = contentEl.createEl('select', { cls: 'mg-modal-input' });
    for (const t of [TYPE_DIGITAL, TYPE_PHYSICAL]) {
      const opt = typeSelect.createEl('option', { text: t, value: t });
      if (t === this.defaultType) opt.selected = true;
    }
    const statusSelect = contentEl.createEl('select', { cls: 'mg-modal-input' });
    // v1.1.9: live Status list (see orderedStatusOptions), default
    // selected is 'Owned', not 'Not Started'.
    for (const s of this.statusOptions) {
      const opt = statusSelect.createEl('option', { text: s, value: s });
      if (s === DEFAULT_NEW_STATUS) opt.selected = true;
    }
    contentEl.createEl('p', {
      text: 'Platforms (pick all that apply):',
      cls: 'mg-modal-note'
    });
    const platformBox = contentEl.createDiv({ cls: 'gg-platform-picks' });
    const checked = new Set();
    // Alphabetical (case-insensitive, numbers first); sorting a copy here
    // keeps the picker sorted even if a platform is added to the array later.
    for (const p of [...PLATFORM_OPTIONS].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))) {
      const label = platformBox.createEl('label', { cls: 'gg-platform-pick' });
      const box = label.createEl('input', { type: 'checkbox' });
      box.addEventListener('change', () => {
        if (box.checked) checked.add(p);
        else checked.delete(p);
      });
      label.createSpan({ text: p });
    }
    const customInput = contentEl.createEl('input', {
      type: 'text',
      placeholder: 'Other platform (optional, press Enter to add)',
      cls: 'mg-modal-input'
    });
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const value = customInput.value.trim();
        if (value) {
          checked.add(value);
          const label = platformBox.createEl('label', { cls: 'gg-platform-pick' });
          const box = label.createEl('input', { type: 'checkbox' });
          box.checked = true;
          label.createSpan({ text: value });
          customInput.value = '';
        }
      }
    });
    const submit = () => {
      const title = titleInput.value;
      const type = typeSelect.value;
      const status = statusSelect.value;
      this.close();
      this.onCreate(title, type, status, Array.from(checked));
    };
    titleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    const btnRow = contentEl.createDiv({ cls: 'mg-review-actions' });
    const createBtn = btnRow.createEl('button', {
      text: 'Create note',
      cls: 'mod-cta'
    });
    createBtn.addEventListener('click', submit);
    const cancelBtn = btnRow.createEl('button', { text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    titleInput.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

// Review list shown before any detail is written. Every proposed value
// starts checked; uncheck anything to skip it. Only the checked values
// are written, and only into properties that are empty on the note.
class FillDetailsModal extends Modal {
  constructor(app, proposals, onApply) {
    super(app);
    this.proposals = proposals;
    this.onApply = onApply;
    this.selected = new Set();
    for (const p of proposals) {
      for (const field of Object.keys(p.fields)) {
        this.selected.add(p.file.path + '|' + field);
      }
    }
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl('h2', { text: 'Fill missing details' });
    contentEl.createEl('p', {
      text: 'These values were found online. Only the checked items are written, and only into properties that are empty. Nothing you already have is changed.',
      cls: 'mg-modal-note'
    });
    for (const p of this.proposals) {
      contentEl.createEl('h3', { text: p.title });
      for (const [field, value] of Object.entries(p.fields)) {
        const key = p.file.path + '|' + field;
        const label = contentEl.createEl('label', { cls: 'mg-review-row' });
        const box = label.createEl('input', { type: 'checkbox' });
        box.checked = true;
        box.addEventListener('change', () => {
          if (box.checked) this.selected.add(key);
          else this.selected.delete(key);
        });
        label.createSpan({ text: field + ': ' + value });
      }
    }
    const btnRow = contentEl.createDiv({ cls: 'mg-review-actions' });
    const applyBtn = btnRow.createEl('button', {
      text: 'Apply selected',
      cls: 'mod-cta'
    });
    applyBtn.addEventListener('click', () => {
      this.close();
      this.onApply(this.selected);
    });
    const cancelBtn = btnRow.createEl('button', { text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
  }

  onClose() {
    this.contentEl.empty();
  }
}

module.exports = class GameGalleryPlugin extends Plugin {
  async onload() {
    const data = (await this.loadData()) || {};
    this.posters = data.posters || {};
    // v1.2.3: recrop offsets, ONE per game, keyed by note path —
    // the same key format as the cover map above, so a game has
    // one shift that applies to all of its platform covers.
    // v1.2.8: stored as {x, y}; a plain number is the old
    // Y-only format and normalises to {x: 50, y: number}.
    // 50/50 = centred; only non-centred values are stored.
    this.coverPositions = {};
    for (const key of Object.keys(data.coverPositions || {})) {
      const v = normalizeCoverPosition(data.coverPositions[key]);
      if (v.x !== 50 || v.y !== 50) this.coverPositions[key] = v;
    }
    await this.healPosterPaths();

    // Keep cover assignments attached when a note is moved or renamed,
    // including when its whole folder is renamed (Obsidian fires a
    // rename event for every file inside the folder).
    this.registerEvent(
      this.app.vault.on('rename', async (file, oldPath) => {
        if (this.posters[oldPath]) {
          this.posters[file.path] = this.posters[oldPath];
          delete this.posters[oldPath];
          await this.savePosterData();
        }
        if (this.coverPositions[oldPath] != null) {
          this.coverPositions[file.path] = this.coverPositions[oldPath];
          delete this.coverPositions[oldPath];
          await this.savePosterData();
        }
      })
    );
    this.ppData = {};
    this.ppSerialized = '';
    this.ppLoadedAt = 0;
    await this.loadPrettyColors();

    this.registerView(VIEW_TYPE, (leaf) => new GameGalleryView(leaf, this));

    this.addRibbonIcon('gamepad-2', 'Video Game Gallery', () => this.activateView());

    this.addCommand({
      id: 'open-video-game-gallery',
      name: 'Open game gallery',
      callback: () => this.activateView()
    });
  }

  onunload() {}

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf(true);
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  // Cover assignments are keyed by note path. If notes were moved or a
  // folder was renamed while the plugin was off or on an older version,
  // re-key any cover whose saved path no longer exists to the note with
  // the same file name, when exactly one such note exists.
  // Vinyl v1.0.3 behaviour, adapted for games: a cover dropped into
  // the posters folder by hand used to be invisible, because the
  // gallery only read its own list, never the folder, so the card
  // still counted as missing and Auto-fill overwrote the file with
  // whatever it found online. On load, register any file in the
  // posters folder whose name matches a game note that has no cover
  // yet, so copy-paste just works. Existing entries are never
  // touched, and only the first matching extension wins. Auto-fill
  // only ever targets notes with no cover, so a hand-dropped cover
  // is never overwritten.
  async healPosterPaths() {
    const byBasename = new Map();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!byBasename.has(file.basename)) byBasename.set(file.basename, []);
      byBasename.get(file.basename).push(file);
    }
    let changed = false;
    for (const key of Object.keys(this.posters)) {
      if (this.app.vault.getAbstractFileByPath(key)) continue;
      const base = key.split('/').pop().replace(/\.md$/, '');
      const matches = byBasename.get(base) || [];
      if (matches.length === 1) {
        this.posters[matches[0].path] = this.posters[key];
        delete this.posters[key];
        if (this.coverPositions[key] != null) {
          this.coverPositions[matches[0].path] = this.coverPositions[key];
          delete this.coverPositions[key];
        }
        changed = true;
      }
    }
    const posterFolder = getPosterFolder(this.app);
    for (const key of Object.keys(this.posters)) {
      const value = this.posters[key];
      if (!value || value.startsWith('http')) continue;
      if (value.startsWith(posterFolder + '/')) continue;
      if (!this.app.vault.getAbstractFileByPath(value)) continue;
      const name = value.split('/').pop();
      const target = posterFolder + '/' + name;
      if (await this.app.vault.adapter.exists(target)) continue;
      if (!(await this.app.vault.adapter.exists(posterFolder))) {
        await this.app.vault.createFolder(posterFolder);
      }
      try {
        await this.app.vault.adapter.rename(value, target);
        this.posters[key] = target;
        changed = true;
      } catch (e) {
        // Leave the old path in place; the cover still loads from it.
      }
    }
    // v1.0.8: drop cover assignments whose file is gone or empty.
    // A deleted posters folder left the mappings in place
    // and every card showed a broken-image icon (Paladins /
    // Paradigm). A missing file is a missing cover, not a cover.
    for (const key of Object.keys(this.posters)) {
      const value = this.posters[key];
      if (!value || value.startsWith('http')) continue;
      try {
        const st = await this.app.vault.adapter.stat(value);
        if (!st || st.size === 0) {
          delete this.posters[key];
          delete this.coverPositions[key];
          changed = true;
        }
      } catch (e) {
        delete this.posters[key];
        delete this.coverPositions[key];
        changed = true;
      }
    }
    if (await this.app.vault.adapter.exists(posterFolder)) {
      for (const file of this.app.vault.getMarkdownFiles()) {
        if (this.posters[file.path]) continue;
        const cache = this.app.metadataCache.getFileCache(file);
        const fm = cache && cache.frontmatter ? cache.frontmatter : null;
        if (!fm || !normalizeType(fm.Type)) continue;
        for (const ext of ['.jpg', '.jpeg', '.png', '.webp', '.gif']) {
          const candidate = posterFolder + '/' + file.basename + ext;
          if (await this.app.vault.adapter.exists(candidate)) {
            this.posters[file.path] = candidate;
            changed = true;
            break;
          }
        }
      }
    }
    if (changed) await this.savePosterData();
  }

  // v1.2.3: persist covers AND recrop offsets together. Obsidian's
  // saveData replaces the whole data.json, so saving only
  // { posters } would wipe every saved offset on the next poster
  // change. Every poster write goes through here.
  async savePosterData() {
    await this.saveData({ posters: this.posters, coverPositions: this.coverPositions });
  }

  getPoster(path) {
    return this.posters[path] || '';
  }

  // v1.2.3: one recrop offset per game, keyed by note path (the
  // same key as the cover map). 50 = centred, the default.
  getCoverPosition(path) {
    const v = this.coverPositions ? this.coverPositions[path] : undefined;
    return v != null ? normalizeCoverPosition(v) : { x: 50, y: 50 };
  }

  async setCoverPosition(path, position) {
    if (position == null) {
      delete this.coverPositions[path];
    } else {
      const v = normalizeCoverPosition(position);
      if (v.x === 50 && v.y === 50) delete this.coverPositions[path];
      else this.coverPositions[path] = v;
    }
    await this.savePosterData();
  }

  // v1.2.8: the cover "cache" — re-scan the posters folder on
  // disk and register any file whose name matches a game note
  // that has no cover in the map yet. This is the same scan
  // healPosterPaths runs on load, but on demand: a cover dropped
  // into the folder while Obsidian is running, or added on
  // another device, is picked up before any cover search runs,
  // so Auto-fill / Get cover never overwrites it with whatever
  // it finds online. Returns how many covers were registered.
  async refreshPosterCacheFromDisk() {
    const posterFolder = getPosterFolder(this.app);
    if (!(await this.app.vault.adapter.exists(posterFolder))) return 0;
    let registered = 0;
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.posters[file.path]) continue;
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache && cache.frontmatter ? cache.frontmatter : null;
      if (!fm || !normalizeType(fm.Type)) continue;
      for (const ext of ['.jpg', '.jpeg', '.png', '.webp', '.gif']) {
        const candidate = posterFolder + '/' + file.basename + ext;
        if (await this.app.vault.adapter.exists(candidate)) {
          this.posters[file.path] = candidate;
          registered++;
          break;
        }
      }
    }
    if (registered > 0) await this.savePosterData();
    return registered;
  }


  async loadPrettyColors() {
    const now = Date.now();
    if (now - (this.ppLoadedAt || 0) < 5000) return false;
    this.ppLoadedAt = now;
    const path = this.app.vault.configDir + '/plugins/pretty-properties/data.json';
    let parsed = null;
    try {
      if (await this.app.vault.adapter.exists(path)) {
        parsed = JSON.parse(await this.app.vault.adapter.read(path));
      }
    } catch (e) {
      parsed = null;
    }
    const serialized = JSON.stringify(parsed || {});
    const changed = serialized !== this.ppSerialized;
    this.ppSerialized = serialized;
    this.ppData = parsed || {};
    return changed;
  }

  getPrettyColorSetting(propertyName, value) {
    if (!this.ppData) return null;
    const byProperty = this.ppData.propertyColors;
    if (byProperty && typeof byProperty === 'object') {
      const forProperty = byProperty[propertyName];
      if (forProperty && typeof forProperty === 'object') {
        for (const key of ppKeyForms(value)) {
          if (forProperty[key]) return forProperty[key];
        }
      }
    }
    const lists = ['propertyPillColors', 'propertyLongtextColors'];
    for (const listName of lists) {
      const list = this.ppData[listName];
      if (!list || typeof list !== 'object') continue;
      for (const key of ppKeyForms(value)) {
        if (list[key]) return list[key];
      }
    }
    return null;
  }

  async localizePoster(item, url) {
    if (!url || !url.startsWith('http')) return url;
    // v1.0.8: a failed / invalid download returns '' — no poster is
    // set, so the card stays on "Get cover" and Auto-fill can retry.
    // Returning the http URL used to leave a broken-image card.
    const local = await downloadPosterFile(this, item, url);
    return local || '';
  }

  async setPoster(path, url) {
    const old = this.posters[path];
    if (url) {
      this.posters[path] = url;
    } else {
      delete this.posters[path];
    }
    await this.savePosterData();
    if (old && !old.startsWith('http') && old !== url) {
      try {
        await this.app.vault.adapter.remove(old);
      } catch (e) {
        // File already gone; nothing to clean up.
      }
    }
  }

  async setPosters(map) {
    for (const path of Object.keys(map)) {
      this.posters[path] = map[path];
    }
    await this.savePosterData();
  }
};

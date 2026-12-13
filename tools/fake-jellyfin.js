/* ==========================================================================
   tools/fake-jellyfin.js — Servidor Jellyfin FALSO para desenvolvimento
   NÃO faz parte do app (não é carregado pelo index.html nem vai para a TV).
   Node puro, sem dependências:   node tools/fake-jellyfin.js [porta=8096]

   Serve um catálogo pequeno no formato da API real do Jellyfin para testar o
   App.JellyfinProvider sem um servidor de verdade. Reproduz detalhes que
   importam para o provider:
     - rotas novas (10.9+: /Items, /Items/{id}, /UserFavoriteItems...) e
       antigas (/Users/{id}/Items...); /UserItems/Resume NÃO existe aqui de
       propósito (força o recuo para /Users/{id}/Items/Resume);
     - autenticação por header "MediaBrowser ... Token=" (401 sem token);
     - CORS (o app abre via file:// → origem "null");
     - PremiereDate com meia-noite UTC; OfficialRating "BR-14", "PG-13"...
   Usuários: Flavio (sem senha), Valeria (senha 1234).
   Bibliotecas (/UserViews e /Users/{id}/Views): Filmes (movies), Séries (tvshows),
   Animes (sem CollectionType = mista) e Músicas (music — o app deve ESCONDER).
   Itens têm ParentId da biblioteca (filtro ParentId em /Items e no Resume).
   "Curtas Soltos" (s2): episódios SEM IndexNumber numa "Temporada Desconhecida"
   + um episódio sem SeasonId — reproduz os bugs "undefined. Ep1" e o rótulo.
   Imagens → redirecionam para picsum.photos; vídeo → amostra pública do W3C.
   ========================================================================== */
'use strict';

const http = require('http');

/** Caminho + query como objeto (API URL padrão; url.parse() está obsoleto). */
function parseRequest(rawUrl) {
  const u = new URL(rawUrl, 'http://localhost');
  const query = {};
  u.searchParams.forEach(function (value, key) { query[key] = value; });
  return { pathname: u.pathname, query: query };
}

const PORT = parseInt(process.argv[2] || '8096', 10);
const TICKS_PER_MIN = 600000000;

const USERS = [
  { Id: 'u-flavio', Name: 'Flavio', HasPassword: false, Pw: '' },
  { Id: 'u-valeria', Name: 'Valeria', HasPassword: true, Pw: '1234' }
];
const tokens = {}; // token → userId
const log = [];

/** Como o Jellyfin real: a data de estreia é o DIA (local) gravado à meia-noite UTC. */
function isoDay(offsetDays) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays)).toISOString();
}

function people() {
  return [
    { Name: 'Ana Ribeiro', Id: 'p-ana', Role: 'Marta', Type: 'Actor', PrimaryImageTag: 'pa' },
    { Name: 'João Prado', Id: 'p-joao', Role: 'Caio', Type: 'Actor' },
    { Name: 'Clara Nunes', Id: 'p-clara', Type: 'Director' }
  ];
}

function streams(dub) {
  const s = [
    { Type: 'Video', Codec: 'h264', Width: 3840, Height: 2160, VideoRange: 'HDR' },
    { Type: 'Audio', Language: 'eng', Channels: 6 },
    { Type: 'Subtitle', Language: 'por' }
  ];
  if (dub) {
    s.push({ Type: 'Audio', Language: 'por', Channels: 2 });
  }
  return s;
}

const VIEWS = [
  { Id: 'lib-filmes', Name: 'Filmes', CollectionType: 'movies', Type: 'CollectionFolder', ImageTags: { Primary: 'lf' } },
  { Id: 'lib-series', Name: 'Séries', CollectionType: 'tvshows', Type: 'CollectionFolder', ImageTags: {} },
  { Id: 'lib-animes', Name: 'Animes', Type: 'CollectionFolder', ImageTags: { Primary: 'la' } },
  { Id: 'lib-musicas', Name: 'Músicas', CollectionType: 'music', Type: 'CollectionFolder', ImageTags: {} }
];

const ITEMS = {};
function add(item) {
  item.ImageTags = item.ImageTags || { Primary: 'tag-' + item.Id };
  item.BackdropImageTags = item.BackdropImageTags || (item.Type === 'Episode' ? [] : ['bd-' + item.Id]);
  item.ServerId = 'fake-server';
  ITEMS[item.Id] = item;
}

add({ Id: 'm1', _lib: 'lib-filmes', Name: 'Maré Vermelha', Type: 'Movie', Overview: 'Um pescador encontra um mapa dentro de uma garrafa.', ProductionYear: 2024,
  PremiereDate: isoDay(-200), DateCreated: new Date().toISOString(), RunTimeTicks: 98 * TICKS_PER_MIN, OfficialRating: 'BR-14',
  CommunityRating: 7.9, Genres: ['Drama', 'Aventura'], Studios: [{ Name: 'Estúdio Falso' }], People: people(), MediaStreams: streams(true) });
add({ Id: 'm2', _lib: 'lib-filmes', Name: 'Código Zero', Type: 'Movie', ProviderIds: { Tmdb: '9002' }, Overview: 'Hackers tentam desligar uma cidade inteira.', ProductionYear: 2023,
  PremiereDate: isoDay(-400), DateCreated: isoDay(-60), RunTimeTicks: 121 * TICKS_PER_MIN, OfficialRating: 'PG-13',
  CommunityRating: 8.4, Genres: ['Ação', 'Ficção científica'], Studios: [{ Name: 'Estúdio Falso' }], People: people(), MediaStreams: streams(false) });
add({ Id: 'm3', _lib: 'lib-filmes', Name: 'Estreia de Hoje', Type: 'Movie', Overview: 'Filme lançado hoje no servidor.', ProductionYear: 2025,
  PremiereDate: isoDay(0), DateCreated: new Date().toISOString(), RunTimeTicks: 90 * TICKS_PER_MIN, OfficialRating: 'R',
  CommunityRating: 6.8, Genres: ['Suspense'], People: people(), MediaStreams: streams(true) });
add({ Id: 's1', Name: 'Lâmina Falsa', Type: 'Series', _lib: 'lib-animes', Overview: 'Série de anime de teste.', ProductionYear: 2024,
  PremiereDate: isoDay(-90), DateCreated: isoDay(-5), OfficialRating: 'TV-14', CommunityRating: 8.8, ChildCount: 2,
  Genres: ['Anime', 'Ação'], Studios: [{ Name: 'Studio Teste' }], People: people() });
add({ Id: 's1-1', Name: 'Temporada 1', Type: 'Season', IndexNumber: 1, SeriesId: 's1', SeriesName: 'Lâmina Falsa', ParentId: 's1' });
add({ Id: 's1-2', Name: 'Temporada 2', Type: 'Season', IndexNumber: 2, SeriesId: 's1', SeriesName: 'Lâmina Falsa', ParentId: 's1' });
[[1, 1, -30], [1, 2, -23], [1, 3, -16], [2, 1, -1], [2, 2, 0], [2, 3, 3]].forEach(function (e) {
  add({ Id: 'e' + e[0] + e[1], Name: 'Episódio ' + e[1] + ' da T' + e[0], Type: 'Episode', SeriesId: 's1', SeriesName: 'Lâmina Falsa',
    SeasonId: 's1-' + e[0], ParentIndexNumber: e[0], IndexNumber: e[1], Overview: 'Sinopse do episódio ' + e[1] + '.',
    PremiereDate: isoDay(e[2]), DateCreated: isoDay(Math.min(e[2], 0)), RunTimeTicks: 24 * TICKS_PER_MIN, OfficialRating: 'TV-14',
    Genres: ['Anime'], MediaStreams: streams(true), ParentBackdropItemId: 's1', ParentBackdropImageTags: ['bd-s1'] });
});

// Série com episódios sem número e temporada desconhecida (testes de rótulo)
add({ Id: 's2', Name: 'Curtas Soltos', Type: 'Series', _lib: 'lib-series', Overview: 'Coleção de curtas sem numeração.', ProductionYear: 2022,
  PremiereDate: isoDay(-700), DateCreated: isoDay(-3), OfficialRating: 'L', CommunityRating: 7.1, ChildCount: 1,
  Genres: ['Comédia'], People: people() });
add({ Id: 's2-u', Name: 'Temporada Desconhecida', Type: 'Season', SeriesId: 's2', SeriesName: 'Curtas Soltos', ParentId: 's2' });
['Ep1', 'Ep2', 'Ep3'].forEach(function (name, i) {
  add({ Id: 'e2u' + i, Name: name, Type: 'Episode', SeriesId: 's2', SeriesName: 'Curtas Soltos', SeasonId: 's2-u',
    Overview: 'Curta ' + (i + 1) + '.', PremiereDate: isoDay(-600 + i), DateCreated: isoDay(-3), RunTimeTicks: 7 * TICKS_PER_MIN,
    Genres: ['Comédia'], MediaStreams: streams(false), ParentBackdropItemId: 's2', ParentBackdropImageTags: ['bd-s2'] });
});
add({ Id: 'e2x', Name: 'Extra perdido', Type: 'Episode', SeriesId: 's2', SeriesName: 'Curtas Soltos',
  Overview: 'Episódio sem temporada.', PremiereDate: isoDay(-500), DateCreated: isoDay(-3), RunTimeTicks: 5 * TICKS_PER_MIN,
  Genres: ['Comédia'], MediaStreams: streams(false), ParentBackdropItemId: 's2', ParentBackdropImageTags: ['bd-s2'] });

// Pessoa com biografia longa terminando em "..." (testa o corte sem "....")
add({ Id: 'p-ana', Name: 'Ana Ribeiro', Type: 'Person', PremiereDate: '1984-03-09T00:00:00.0000000Z', ProductionLocations: ['Recife, Brasil'],
  Overview: new Array(30).join('Ana Ribeiro é uma atriz brasileira de cinema e televisão, conhecida por dramas e aventuras. ') +
    'Começou no teatro em Recife e hoje divide o tempo entre filmagens e projetos de formação de atores...' });

/** Biblioteca do item (episódio → a da série). */
function libOf(item) {
  if (item._lib) {
    return item._lib;
  }
  return item.SeriesId && ITEMS[item.SeriesId] ? ITEMS[item.SeriesId]._lib : null;
}

// Dados por usuário (favorito, visto, posição)
const userData = {};
function ud(userId, itemId) {
  const key = userId + ':' + itemId;
  if (!userData[key]) {
    userData[key] = { PlaybackPositionTicks: 0, PlayedPercentage: 0, Played: false, IsFavorite: false, Key: itemId };
  }
  return userData[key];
}
ud('u-flavio', 'e21').PlaybackPositionTicks = 12 * TICKS_PER_MIN;
ud('u-flavio', 'e21').PlayedPercentage = 50;
ud('u-flavio', 'e21').LastPlayedDate = new Date().toISOString();
ud('u-flavio', 'm2').IsFavorite = true;

function withUser(item, userId) {
  const copy = JSON.parse(JSON.stringify(item));
  delete copy._lib;
  copy.UserData = ud(userId, item.Id);
  return copy;
}

/* ------------------------------ Respostas ------------------------------ */

function send(res, status, body, headers) {
  const h = Object.assign({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, X-Emby-Authorization, Content-Type, Accept',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS'
  }, headers || {});
  if (body !== undefined && body !== null) {
    h['Content-Type'] = 'application/json; charset=utf-8';
  }
  res.writeHead(status, h);
  res.end(body !== undefined && body !== null ? JSON.stringify(body) : undefined);
}

function tokenUser(req) {
  const header = req.headers.authorization || req.headers['x-emby-authorization'] || '';
  const m = /Token="([^"]+)"/.exec(header);
  const q = parseRequest(req.url).query;
  const token = m ? m[1] : q.api_key;
  return token ? tokens[token] : null;
}

function readBody(req) {
  return new Promise(function (resolve) {
    let data = '';
    req.on('data', function (c) { data += c; });
    req.on('end', function () {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); }
    });
  });
}

function listItems(userId, q) {
  let list = Object.keys(ITEMS).map(function (id) { return ITEMS[id]; });
  if (q.IncludeItemTypes) {
    const types = q.IncludeItemTypes.split(',');
    list = list.filter(function (i) { return types.indexOf(i.Type) >= 0; });
  } else {
    list = list.filter(function (i) { return i.Type === 'Movie' || i.Type === 'Series'; });
  }
  if (q.ParentId) {
    list = list.filter(function (i) { return libOf(i) === q.ParentId; });
  }
  if (q.IsFavorite === 'true') {
    list = list.filter(function (i) { return ud(userId, i.Id).IsFavorite; });
  }
  if (q.SearchTerm) {
    list = list.filter(function (i) { return i.Name.toLowerCase().indexOf(q.SearchTerm.toLowerCase()) >= 0; });
  }
  if (q.MinPremiereDate) {
    list = list.filter(function (i) { return i.PremiereDate >= q.MinPremiereDate; });
  }
  if (q.MaxPremiereDate) {
    list = list.filter(function (i) { return i.PremiereDate <= q.MaxPremiereDate; });
  }
  const limit = parseInt(q.Limit || '100', 10);
  return list.slice(0, limit).map(function (i) { return withUser(i, userId); });
}

function resume(userId, parentId) {
  return Object.keys(ITEMS).map(function (id) { return ITEMS[id]; })
    .filter(function (i) { const d = ud(userId, i.Id); return d.PlaybackPositionTicks > 0 && !d.Played; })
    .filter(function (i) { return !parentId || libOf(i) === parentId; })
    .map(function (i) { return withUser(i, userId); });
}

/* -------------------------------- Radar --------------------------------
   TMDB falso em /tmdb/3/... (chave aceita: "chave-falsa"; imagens em /tmdb-img/)
   e AniList falso em POST /anilist. Para usar no app (console do navegador):
     App.Radar.configure({ tmdb: 'http://localhost:8096/tmdb/3',
       tmdbImage: 'http://localhost:8096/tmdb-img/', anilist: 'http://localhost:8096/anilist' });
     App.Secrets = { tmdbKey: 'chave-falsa' };
   - TMDB 9002 = "Código Zero" (m2 no servidor) → deve SUMIR do Radar;
   - AniList "Lâmina Falsa" (s1 por título) → entrada "No Servidor" nos Lançamentos.
   ------------------------------------------------------------------------ */

const TMDB_GENRES = [{ id: 28, name: 'Ação' }, { id: 18, name: 'Drama' }, { id: 16, name: 'Animação' }, { id: 878, name: 'Ficção científica' }];

function tmdbMovie(id, title, offset) {
  return { id: id, media_type: 'movie', title: title, original_title: title, overview: 'Sinopse de ' + title + ' (TMDB falso).',
    release_date: isoDay(offset).slice(0, 10), genre_ids: [28, 18], vote_average: 7.4, original_language: 'en',
    poster_path: '/p' + id + '.jpg', backdrop_path: '/b' + id + '.jpg' };
}

const TMDB_TRENDING = [
  tmdbMovie(9001, 'Horizonte Perdido', -10),
  tmdbMovie(9002, 'Código Zero', -400), // está no servidor (m2)
  { id: 9101, media_type: 'tv', name: 'A Casa do Lago', original_name: 'The Lake House', overview: 'Série em alta (TMDB falso).',
    first_air_date: isoDay(-30).slice(0, 10), genre_ids: [18], vote_average: 8.1, original_language: 'en',
    poster_path: '/p9101.jpg', backdrop_path: '/b9101.jpg' }
];
const TMDB_UPCOMING = [tmdbMovie(9003, 'Estrela Cadente', 0), tmdbMovie(9004, 'O Último Voo', 5)];

function anilistMedia(id, title, popularity, status) {
  return { id: id, format: 'TV', status: status || 'RELEASING', isAdult: false, countryOfOrigin: 'JP', popularity: popularity,
    title: { romaji: title, english: title, native: null }, description: 'Anime de teste <br>(Source: falso)',
    genres: ['Action', 'Fantasy'], averageScore: 82, episodes: 12, duration: 24, seasonYear: 2026,
    startDate: { year: 2026, month: 10, day: 1 }, coverImage: { extraLarge: 'https://picsum.photos/seed/al' + id + '/460/690', large: null, color: '#E4A15D' },
    bannerImage: 'https://picsum.photos/seed/alb' + id + '/1280/720', nextAiringEpisode: { episode: 9, airingAt: Math.floor(Date.now() / 1000) + 86400 } };
}

const ANILIST_TRENDING = [anilistMedia(7001, 'Espada de Vidro', 90000), anilistMedia(7002, 'Céu de Papel', 40000, 'NOT_YET_RELEASED')];

function anilistSchedule() {
  const now = new Date();
  const at = function (dayOffset, hour) {
    return Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, 30).getTime() / 1000);
  };
  return [
    { id: 1, episode: 8, airingAt: at(-1, 13), media: anilistMedia(7001, 'Espada de Vidro', 90000) },
    { id: 2, episode: 5, airingAt: at(0, 11), media: anilistMedia(7003, 'Lâmina Falsa', 50000) },      // no servidor (s1)
    { id: 3, episode: 2, airingAt: at(0, 15), media: anilistMedia(7004, 'Nicho Obscuro', 300) },       // impopular → some
    { id: 4, episode: 9, airingAt: at(2, 14), media: anilistMedia(7001, 'Espada de Vidro', 90000) }
  ];
}

function fakeRadar(req, res, path, q) {
  if (path.indexOf('/tmdb-img/') === 0) {
    res.writeHead(302, { Location: 'https://picsum.photos/seed/' + path.replace(/\W/g, '') + '/780/1170', 'Access-Control-Allow-Origin': '*' });
    return res.end();
  }
  if (path === '/anilist') {
    return readBody(req).then(function (body) {
      const query = String(body.query || '');
      if (query.indexOf('airingSchedules') >= 0) {
        const page = (body.variables && body.variables.page) || 1;
        return send(res, 200, { data: { Page: { airingSchedules: page === 1 ? anilistSchedule() : [] } } });
      }
      if (query.indexOf('Media(id') >= 0) {
        const m = anilistMedia(body.variables.id, body.variables.id === 7001 ? 'Espada de Vidro' : 'Anime ' + body.variables.id, 90000);
        m.studios = { nodes: [{ name: 'Estúdio Falso' }] };
        m.characters = { nodes: [{ id: 1, name: { full: 'Herói Falso' }, image: { large: 'https://picsum.photos/seed/ch1/200/200' } }] };
        m.recommendations = { nodes: [{ mediaRecommendation: anilistMedia(7002, 'Céu de Papel', 40000) }] };
        return send(res, 200, { data: { Media: m } });
      }
      return send(res, 200, { data: { Page: { media: ANILIST_TRENDING } } });
    });
  }
  if (q.api_key !== 'chave-falsa') {
    return send(res, 401, { status_message: 'Invalid API key' });
  }
  const p = path.replace('/tmdb/3', '');
  if (/^\/genre\/(movie|tv)\/list$/.test(p)) {
    return send(res, 200, { genres: TMDB_GENRES });
  }
  if (p === '/trending/all/week') {
    return send(res, 200, { results: TMDB_TRENDING });
  }
  if (p === '/movie/upcoming') {
    return send(res, 200, { results: TMDB_UPCOMING });
  }
  let m = /^\/(movie|tv)\/(\d+)\/recommendations$/.exec(p);
  if (m) {
    return send(res, 200, { results: [TMDB_TRENDING[0], TMDB_TRENDING[1]] });
  }
  m = /^\/(movie|tv)\/(\d+)$/.exec(p);
  if (m) {
    const base = TMDB_TRENDING.concat(TMDB_UPCOMING).find(function (x) { return String(x.id) === m[2]; });
    if (!base) {
      return send(res, 404, { status_message: 'not found' });
    }
    const d = JSON.parse(JSON.stringify(base));
    d.genres = TMDB_GENRES.slice(0, 2);
    d.tagline = 'Um slogan falso.';
    d.runtime = 117;
    d.production_companies = [{ name: 'Produtora Falsa' }];
    d.credits = { cast: [{ id: 1, name: 'Atriz Falsa', character: 'Capitã', profile_path: '/c1.jpg' }],
      crew: [{ id: 2, name: 'Diretor Falso', job: 'Director', profile_path: null }] };
    d.release_dates = { results: [{ iso_3166_1: 'BR', release_dates: [{ certification: '14' }] }] };
    d.content_ratings = { results: [{ iso_3166_1: 'BR', rating: '16' }] };
    return send(res, 200, d);
  }
  return send(res, 404, { status_message: 'Rota TMDB não simulada: ' + p });
}

/* -------------------------------- Rotas -------------------------------- */

const server = http.createServer(function (req, res) {
  const parsed = parseRequest(req.url);
  const path = parsed.pathname;
  const q = parsed.query;
  log.push(req.method + ' ' + path);
  if (req.method === 'OPTIONS') {
    return send(res, 204);
  }

  // Radar falso (TMDB/AniList) — ver bloco "Radar" abaixo
  if (path.indexOf('/tmdb/') === 0 || path.indexOf('/tmdb-img/') === 0 || path === '/anilist') {
    return fakeRadar(req, res, path, q);
  }

  // Públicas
  if (path === '/System/Info/Public') {
    return send(res, 200, { ServerName: 'Jellyfin Falso', Version: '10.9.11', Id: 'fake-server' });
  }
  if (path === '/Users/Public') {
    return send(res, 200, USERS.map(function (u) { return { Id: u.Id, Name: u.Name, HasPassword: u.HasPassword }; }));
  }
  if (path === '/Users/AuthenticateByName' && req.method === 'POST') {
    return readBody(req).then(function (body) {
      const user = USERS.find(function (u) { return u.Name.toLowerCase() === String(body.Username || '').toLowerCase(); });
      if (!user || user.Pw !== (body.Pw || '')) {
        return send(res, 401, { error: 'Invalid username or password' });
      }
      const token = 'tok-' + user.Id + '-' + Date.now();
      tokens[token] = user.Id;
      return send(res, 200, { AccessToken: token, User: { Id: user.Id, Name: user.Name }, ServerId: 'fake-server' });
    });
  }
  let m = /^\/Items\/([^/]+)\/Images\/([A-Za-z]+)/.exec(path);
  if (m) {
    const variant = m[2] === 'Primary' ? '440/660' : '1280/720';
    res.writeHead(302, { Location: 'https://picsum.photos/seed/fake-' + m[1] + '-' + m[2] + '/' + variant, 'Access-Control-Allow-Origin': '*' });
    return res.end();
  }
  if (/^\/Users\/[^/]+\/Images/.test(path)) {
    return send(res, 404, { error: 'sem imagem' });
  }
  if (/^\/Videos\/[^/]+\/stream/.test(path)) {
    res.writeHead(302, { Location: 'https://media.w3.org/2010/05/bunny/trailer.mp4', 'Access-Control-Allow-Origin': '*' });
    return res.end();
  }

  // Diagnóstico para os testes (só existe neste servidor falso)
  if (path === '/__log') {
    return send(res, 200, { log: log, userData: userData });
  }

  // Protegidas
  const uid = tokenUser(req);
  if (!uid) {
    return send(res, 401, { error: 'Unauthorized' });
  }

  // Bibliotecas: rota nova (10.9+) e antiga
  if (path === '/UserViews' || /^\/Users\/[^/]+\/Views$/.test(path)) {
    return send(res, 200, { Items: VIEWS, TotalRecordCount: VIEWS.length });
  }

  // Rotas novas (10.9+)
  if (path === '/Items') {
    const list = listItems(q.userId || uid, q);
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }
  m = /^\/Items\/([^/]+)$/.exec(path);
  if (m && ITEMS[m[1]]) {
    return send(res, 200, withUser(ITEMS[m[1]], q.userId || uid));
  }
  m = /^\/Items\/([^/]+)\/Similar$/.exec(path);
  if (m) {
    const list = listItems(uid, {}).filter(function (i) { return i.Id !== m[1]; });
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }
  m = /^\/(UserFavoriteItems|UserPlayedItems)\/([^/]+)$/.exec(path);
  if (m) {
    const d = ud(q.userId || uid, m[2]);
    if (m[1] === 'UserFavoriteItems') { d.IsFavorite = req.method === 'POST'; } else { d.Played = req.method === 'POST'; d.PlaybackPositionTicks = 0; }
    return send(res, 200, d);
  }

  // Rotas antigas (/Users/{id}/...)
  m = /^\/Users\/([^/]+)\/Items\/Resume$/.exec(path);
  if (m) {
    const list = resume(m[1], q.ParentId);
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }
  m = /^\/Users\/([^/]+)\/Items$/.exec(path);
  if (m) {
    const list = listItems(m[1], q);
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }

  // Séries
  m = /^\/Shows\/([^/]+)\/Seasons$/.exec(path);
  if (m) {
    const list = Object.keys(ITEMS).map(function (id) { return ITEMS[id]; })
      .filter(function (i) { return i.Type === 'Season' && i.SeriesId === m[1]; }).map(function (i) { return withUser(i, uid); });
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }
  m = /^\/Shows\/([^/]+)\/Episodes$/.exec(path);
  if (m) {
    const list = Object.keys(ITEMS).map(function (id) { return ITEMS[id]; })
      .filter(function (i) { return i.Type === 'Episode' && i.SeriesId === m[1] && (!q.seasonId || i.SeasonId === q.seasonId); })
      .map(function (i) { return withUser(i, uid); });
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }
  if (path === '/Shows/Upcoming') {
    const tomorrow = isoDay(1);
    const list = Object.keys(ITEMS).map(function (id) { return ITEMS[id]; })
      .filter(function (i) { return i.Type === 'Episode' && i.PremiereDate >= tomorrow; }).map(function (i) { return withUser(i, uid); });
    return send(res, 200, { Items: list, TotalRecordCount: list.length });
  }

  // Sessões de reprodução
  if (/^\/Sessions\/Playing(\/Progress|\/Stopped)?$/.test(path) && req.method === 'POST') {
    return readBody(req).then(function (body) {
      const d = ud(uid, body.ItemId);
      d.PlaybackPositionTicks = body.PositionTicks || 0;
      d.LastPlayedDate = new Date().toISOString();
      const item = ITEMS[body.ItemId];
      if (item && item.RunTimeTicks) {
        d.PlayedPercentage = Math.round((d.PlaybackPositionTicks / item.RunTimeTicks) * 100);
      }
      return send(res, 204);
    });
  }

  return send(res, 404, { error: 'Rota não simulada: ' + path });
});

server.listen(PORT, function () {
  console.log('Jellyfin falso em http://localhost:' + PORT + '  (Flavio sem senha; Valeria / 1234)');
});

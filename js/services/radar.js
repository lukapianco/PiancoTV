/* ==========================================================================
   radar.js — Títulos fora do servidor (App.Radar): TMDB + AniList
   Ver .ai/03-ARCHITECTURE.md §10.6 e 04-SCREENS-SPEC.md §3.5/§5.

   - TMDB: precisa de chave (App.Secrets.tmdbKey, em js/secrets.js — arquivo
     local do dono, vai no .wgt). Sem chave, o Radar usa só o AniList.
   - AniList: GraphQL público, sem chave.
   - Itens saem no MESMO formato dos itens do servidor (Id 'tmdb-movie-123',
     'tmdb-tv-456', 'anilist-789'; _source 'tmdb' | 'anilist'; _radar.status;
     _ext com as imagens externas). A fachada App.Api encaminha para cá tudo
     cujo Id tenha esses prefixos (getItem, getSimilar, imagens, Minha Lista).
   - "No Servidor" × "Radar": o chamador (JellyfinProvider) passa o índice da
     biblioteca (ProviderIds Tmdb/AniList + títulos normalizados).
   - "Minha Lista" de itens do Radar fica neste aparelho (localStorage
     'app.radarList', por perfil): o Jellyfin não guarda o que não tem.
   ========================================================================== */
window.App = window.App || {};

window.App.Radar = (function () {
  'use strict';

  const endpoints = {
    tmdb: 'https://api.themoviedb.org/3',
    tmdbImage: 'https://image.tmdb.org/t/p/',
    anilist: 'https://graphql.anilist.co'
  };

  const TIMEOUT_MS = 10000;
  const LIST_TTL = 10 * 60 * 1000;     // listas (tendências, calendário)
  const DETAIL_TTL = 30 * 60 * 1000;   // detalhes de um título
  const LIST_KEY = 'radarList';        // → localStorage 'app.radarList'
  const MAX_TITLES = 16;
  const MIN_POPULARITY = 30000;        // AniList: corta séries de nicho do calendário
  const PALETTE = ['#2C3E50', '#5B2333', '#1E4D5C', '#7A5A1E', '#3D2B6B', '#24485A', '#6B2E1F', '#2F7A5A'];
  const POSTER_SIZES = [92, 154, 185, 342, 500, 780];
  const BACKDROP_SIZES = [300, 780, 1280];
  const DAY_MS = 86400000;

  const ANILIST_GENRES = {
    'Action': 'Ação', 'Adventure': 'Aventura', 'Comedy': 'Comédia', 'Drama': 'Drama',
    'Ecchi': 'Ecchi', 'Fantasy': 'Fantasia', 'Horror': 'Terror', 'Mahou Shoujo': 'Garota mágica',
    'Mecha': 'Mecha', 'Music': 'Música', 'Mystery': 'Mistério', 'Psychological': 'Psicológico',
    'Romance': 'Romance', 'Sci-Fi': 'Ficção científica', 'Slice of Life': 'Cotidiano',
    'Sports': 'Esportes', 'Supernatural': 'Sobrenatural', 'Thriller': 'Suspense'
  };

  const MEDIA_FIELDS =
    'id format status isAdult countryOfOrigin popularity ' +
    'title { romaji english native } description(asHtml: false) genres averageScore ' +
    'episodes duration seasonYear startDate { year month day } ' +
    'coverImage { extraLarge large color } bannerImage nextAiringEpisode { episode airingAt }';

  const cache = {};      // chave → { at, ttl, promise }
  const known = {};      // Id → último item mapeado (para a Minha Lista local)
  const status = { tmdb: 'idle', anilist: 'idle' };
  let lastIndex = null;  // último índice da biblioteca recebido

  function U() { return window.App.Utils; }

  /* ----------------------------- Utilidades ---------------------------- */

  function apiKey() {
    const s = window.App.Secrets;
    return s && typeof s.tmdbKey === 'string' ? s.tmdbKey.trim() : '';
  }

  function hasTmdb() {
    return apiKey().length > 0;
  }

  function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  /** Título → chave de comparação (sem acentos, caixa ou pontuação). */
  function normName(text) {
    return String(text || '').toLowerCase().normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9぀-ヿ一-鿿]+/g, '');
  }

  function toQuery(params) {
    const parts = [];
    Object.keys(params || {}).forEach(function (key) {
      const value = params[key];
      if (value === undefined || value === null || value === '') {
        return;
      }
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  /** Promise com prazo (sem AbortController no Chromium 56). */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      const timer = setTimeout(function () {
        reject(new Error('Tempo esgotado'));
      }, ms);
      promise.then(function (v) {
        clearTimeout(timer);
        resolve(v);
      }, function (e) {
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  /** Memoriza a Promise por `ttl`; falhas não ficam no cache. */
  function memo(key, ttl, fn) {
    const hit = cache[key];
    if (hit && Date.now() - hit.at < hit.ttl) {
      return hit.promise;
    }
    const promise = fn();
    cache[key] = { at: Date.now(), ttl: ttl, promise: promise };
    promise.then(null, function () {
      if (cache[key] && cache[key].promise === promise) {
        delete cache[key];
      }
    });
    return promise;
  }

  /** Falha de uma fonte não derruba a tela, mas fica registrada no console (dev). */
  function warn(where, err) {
    if (window.console && console.warn) {
      console.warn('[Radar] ' + where + ': ' + (err && err.message));
    }
  }

  function soft(promise) {
    return promise.then(function (v) { return v; }, function () { return []; });
  }

  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** "AAAA-MM-DD" → Date local à meia-noite (datas "puras" do TMDB). */
  function dayOf(ymd) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  function offsetDays(day, today) {
    return Math.round((day.getTime() - today.getTime()) / DAY_MS);
  }

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function ymd(y, m, d) {
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function stripHtml(text) {
    return String(text || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s*\((Source|Fonte):[^)]*\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ------------------------------ HTTP ------------------------------- */

  function tmdb(path, params) {
    const key = apiKey();
    if (!key) {
      return Promise.reject(new Error('Sem chave do TMDB'));
    }
    const p = U().extend({ language: 'pt-BR' }, params);
    const headers = { Accept: 'application/json' };
    // Chave v3 (32 hex) vai na URL (GET simples, sem preflight); token v4 (JWT) no header
    if (/^eyJ/.test(key)) {
      headers.Authorization = 'Bearer ' + key;
    } else {
      p.api_key = key;
    }
    return withTimeout(fetch(endpoints.tmdb + path + toQuery(p), { headers: headers }), TIMEOUT_MS)
      .then(function (res) {
        if (res.status === 401) {
          throw new Error('Chave do TMDB recusada');
        }
        if (!res.ok) {
          throw new Error('TMDB respondeu ' + res.status);
        }
        status.tmdb = 'ok';
        return res.json();
      })
      .then(null, function (err) {
        status.tmdb = err.message;
        throw err;
      });
  }

  function anilist(query, variables) {
    return withTimeout(fetch(endpoints.anilist, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: query, variables: variables || {} })
    }), TIMEOUT_MS)
      .then(function (res) {
        if (!res.ok) {
          throw new Error('AniList respondeu ' + res.status);
        }
        return res.json();
      })
      .then(function (json) {
        if (json.errors && json.errors.length) {
          throw new Error('AniList: ' + json.errors[0].message);
        }
        status.anilist = 'ok';
        return json.data;
      })
      .then(null, function (err) {
        status.anilist = err.message;
        throw err;
      });
  }

  /* ------------------------ Minha Lista (local) ------------------------ */

  function userKey() {
    const s = window.App.Session;
    return (s && s.userId && s.userId()) || 'anon';
  }

  function readList() {
    const all = U().storage.get(LIST_KEY, {}) || {};
    return all[userKey()] || [];
  }

  function writeList(list) {
    const all = U().storage.get(LIST_KEY, {}) || {};
    all[userKey()] = list;
    U().storage.set(LIST_KEY, all);
  }

  function isFavorite(id) {
    return readList().some(function (s) { return s.Id === id; });
  }

  function userData(id) {
    return { IsFavorite: isFavorite(id), Played: false, PlaybackPositionTicks: 0, PlayedPercentage: 0 };
  }

  /** Cópia enxuta para guardar na lista (sem elenco). */
  function snapshot(item) {
    const copy = U().deepClone(item);
    copy.People = [];
    return copy;
  }

  function refresh(item) {
    item.UserData = userData(item.Id);
    return item;
  }

  /* ----------------------------- Mapeamento ---------------------------- */

  function baseItem(id, type, source) {
    const item = {
      Id: id,
      Type: type,
      Name: '',
      OriginalTitle: '',
      Overview: '',
      Taglines: [],
      Genres: [],
      Studios: [],
      People: [],
      ProviderIds: {},
      ImageTags: {},
      BackdropImageTags: [],
      MediaStreams: [],
      OfficialRating: null,
      CommunityRating: null,
      RunTimeTicks: null,
      ProductionYear: null,
      PremiereDate: null,
      UserData: userData(id),
      _source: source,
      _isAnime: false,
      _badge: null,
      _highlight: null,
      _names: [],
      _radar: { provider: source === 'anilist' ? 'AniList' : 'TMDB', status: '' },
      _ext: { kind: source, poster: null, backdrop: null },
      _mock: { color: PALETTE[hashStr(id) % PALETTE.length], seed: id, images: {} }
    };
    return item;
  }

  function remember(item) {
    item._names = item._names.filter(Boolean);
    known[item.Id] = item;
    return item;
  }

  function tmdbStatus(isMovie, date, today) {
    const day = dayOf(date);
    if (!day) {
      return 'Em breve';
    }
    const diff = offsetDays(day, today);
    if (diff > 0) {
      return 'Estreia ' + U().formatDateShort(day);
    }
    if (isMovie && diff > -45) {
      return 'Em cartaz';
    }
    return 'Em alta';
  }

  /** Item da TMDB (lista ou detalhes) → formato do app. */
  function fromTmdb(r, type, genreMap) {
    const isMovie = type === 'movie';
    const it = baseItem('tmdb-' + type + '-' + r.id, isMovie ? 'Movie' : 'Series', 'tmdb');
    const date = isMovie ? r.release_date : r.first_air_date;
    const genreIds = r.genre_ids || (r.genres || []).map(function (g) { return g.id; });
    it.Name = (isMovie ? r.title : r.name) || '';
    it.OriginalTitle = (isMovie ? r.original_title : r.original_name) || it.Name;
    it.Overview = r.overview || '';
    it.Genres = r.genres
      ? r.genres.map(function (g) { return g.name; })
      : genreIds.map(function (id) { return genreMap[id]; }).filter(Boolean);
    it.CommunityRating = r.vote_average ? Math.round(r.vote_average * 10) / 10 : null;
    it.ProductionYear = date ? +date.slice(0, 4) : null;
    it.PremiereDate = date ? date + 'T00:00:00.000Z' : null;
    it.ProviderIds = { Tmdb: String(r.id) };
    // Animação japonesa no TMDB conta como anime (filtro "Animes" da Home)
    it._isAnime = r.original_language === 'ja' && genreIds.indexOf(16) >= 0;
    it._radar.status = tmdbStatus(isMovie, date, startOfToday());
    it._ext.poster = r.poster_path || null;
    it._ext.backdrop = r.backdrop_path || null;
    it._names = [normName(it.Name), normName(it.OriginalTitle)];
    return remember(it);
  }

  function anilistStatus(m) {
    if (m.status === 'NOT_YET_RELEASED') {
      const s = m.startDate || {};
      if (s.year && s.month && s.day) {
        return 'Estreia ' + U().formatDateShort(new Date(s.year, s.month - 1, s.day));
      }
      return s.year ? 'Estreia em ' + s.year : 'Em breve';
    }
    if (m.nextAiringEpisode) {
      return 'Ep. ' + m.nextAiringEpisode.episode + ' em ' +
        U().formatDateShort(new Date(m.nextAiringEpisode.airingAt * 1000));
    }
    return m.status === 'FINISHED' ? 'Concluído' : 'Em exibição no Japão';
  }

  /** Media do AniList → formato do app. */
  function fromAnilist(m) {
    const isMovie = m.format === 'MOVIE';
    const it = baseItem('anilist-' + m.id, isMovie ? 'Movie' : 'Series', 'anilist');
    const t = m.title || {};
    const s = m.startDate || {};
    it.Name = t.english || t.romaji || t.native || '';
    it.OriginalTitle = t.romaji || t.native || it.Name;
    it.Overview = stripHtml(m.description);
    it.Genres = (m.genres || []).map(function (g) { return ANILIST_GENRES[g] || g; });
    it.CommunityRating = m.averageScore ? m.averageScore / 10 : null;
    it.RunTimeTicks = m.duration ? m.duration * 600000000 : null;
    it.ProductionYear = m.seasonYear || s.year || null;
    it.PremiereDate = s.year && s.month && s.day ? ymd(s.year, s.month, s.day) + 'T00:00:00.000Z' : null;
    it.ProviderIds = { AniList: String(m.id) };
    it._isAnime = true;
    it._radar.status = anilistStatus(m);
    const cover = m.coverImage || {};
    it._ext.poster = cover.extraLarge || cover.large || null;
    it._ext.backdrop = m.bannerImage || it._ext.poster;
    if (cover.color) {
      it._mock.color = cover.color;
    }
    it._names = [normName(t.english), normName(t.romaji), normName(t.native)];
    return remember(it);
  }

  /* ------------------------------- Biblioteca ------------------------------- */

  /**
   * Índice da biblioteca a partir dos itens do servidor (filmes e séries):
   * { match(radarItem) → item do servidor | null }
   */
  function buildIndex(serverItems) {
    const byTmdb = {};
    const byAnilist = {};
    const byName = {};
    (serverItems || []).forEach(function (it) {
      const ids = it.ProviderIds || {};
      const kind = it.Type === 'Movie' ? 'movie' : 'tv';
      if (ids.Tmdb) {
        byTmdb[kind + '-' + ids.Tmdb] = it;
      }
      const al = ids.AniList || ids.Anilist;
      if (al) {
        byAnilist[al] = it;
      }
      [it.Name, it.OriginalTitle].forEach(function (n) {
        const key = normName(n);
        if (key.length >= 3 && !byName[key]) {
          byName[key] = it;
        }
      });
    });
    const index = {
      match: function (item) {
        const ids = item.ProviderIds || {};
        if (ids.Tmdb) {
          const kind = item.Type === 'Movie' ? 'movie' : 'tv';
          if (byTmdb[kind + '-' + ids.Tmdb]) {
            return byTmdb[kind + '-' + ids.Tmdb];
          }
        }
        if (ids.AniList && byAnilist[ids.AniList]) {
          return byAnilist[ids.AniList];
        }
        const names = item._names || [];
        for (let i = 0; i < names.length; i++) {
          if (names[i] && byName[names[i]]) {
            return byName[names[i]];
          }
        }
        return null;
      }
    };
    lastIndex = index;
    return index;
  }

  function notInLibrary(index) {
    return function (item) {
      return !(index && index.match(item));
    };
  }

  /* ------------------------------ Consultas ------------------------------ */

  function tmdbGenres() {
    return memo('tmdb-genres', DETAIL_TTL, function () {
      return Promise.all([tmdb('/genre/movie/list'), tmdb('/genre/tv/list')]).then(function (r) {
        const map = {};
        r[0].genres.concat(r[1].genres).forEach(function (g) {
          map[g.id] = g.name;
        });
        return map;
      });
    });
  }

  /** Tendências da semana + próximos filmes no Brasil (TMDB). */
  function tmdbTitles() {
    if (!hasTmdb()) {
      status.tmdb = 'sem chave';
      return Promise.resolve({ trending: [], upcoming: [] });
    }
    return memo('tmdb-titles', LIST_TTL, function () {
      return Promise.all([
        tmdbGenres(),
        tmdb('/trending/all/week'),
        tmdb('/movie/upcoming', { region: 'BR' })
      ]).then(function (r) {
        const genres = r[0];
        const trending = (r[1].results || []).filter(function (x) {
          return x.media_type === 'movie' || x.media_type === 'tv';
        }).map(function (x) {
          return fromTmdb(x, x.media_type, genres);
        });
        const upcoming = (r[2].results || []).map(function (x) {
          return fromTmdb(x, 'movie', genres);
        });
        return { trending: trending, upcoming: upcoming };
      });
    });
  }

  /** Animes em alta (exibindo ou para estrear) no AniList. */
  function anilistTitles() {
    return memo('anilist-titles', LIST_TTL, function () {
      const q = 'query { Page(page: 1, perPage: 24) { media(type: ANIME, sort: TRENDING_DESC, isAdult: false, ' +
        'status_in: [RELEASING, NOT_YET_RELEASED]) { ' + MEDIA_FIELDS + ' } } }';
      return anilist(q).then(function (data) {
        return (data.Page.media || []).map(fromAnilist);
      });
    });
  }

  function interleave(a, b) {
    const out = [];
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i < a.length) {
        out.push(a[i]);
      }
      if (i < b.length) {
        out.push(b[i]);
      }
    }
    return out;
  }

  function matchFilter(item, filter) {
    switch (filter) {
      case 'movies': return item.Type === 'Movie' && !item._isAnime;
      case 'series': return item.Type === 'Series' && !item._isAnime;
      case 'anime': return item._isAnime;
      case 'mylist': return !!item.UserData.IsFavorite;
      default: return true;
    }
  }

  /**
   * Fila "Fora do Servidor · No Radar": TMDB e AniList intercalados, sem o
   * que já está na biblioteca. filter = 'all' | 'movies' | 'series' | 'anime' | 'mylist'.
   */
  function getTitles(index, filter) {
    const f = filter || 'all';
    if (f === 'mylist') {
      return Promise.resolve(getListItems());
    }
    return Promise.all([soft(tmdbTitles()), soft(anilistTitles())]).then(function (r) {
      const tm = r[0] && r[0].trending ? r[0].trending.concat(r[0].upcoming) : [];
      const seen = {};
      return interleave(tm, r[1] || [])
        .filter(notInLibrary(index))
        .filter(function (it) {
          // Mesmo título nas duas fontes (anime no TMDB e no AniList): fica o primeiro
          const keys = it._names.filter(function (k) { return k.length >= 3; }).concat(it.Id);
          const dup = keys.some(function (k) { return seen[k]; });
          keys.forEach(function (k) { seen[k] = true; });
          return !dup;
        })
        .map(refresh)
        .filter(function (it) { return matchFilter(it, f); })
        .slice(0, MAX_TITLES);
    });
  }

  /**
   * Grade do AniList em duas consultas (cabe no limite de requisições):
   * - ontem e hoje: a grade inteira dos 2 dias (até 200 episódios → 4 páginas);
   * - em breve: o próximo episódio dos 50 animes mais populares em exibição.
   * Devolve [{ id, episode, airingAt, media }].
   */
  function anilistSchedule(fromSec, toSec) {
    return memo('anilist-schedule-' + fromSec, LIST_TTL, function () {
      const qDays = 'query ($from: Int, $to: Int, $page: Int) { Page(page: $page, perPage: 50) { ' +
        'airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) { ' +
        'id episode airingAt media { ' + MEDIA_FIELDS + ' } } } }';
      const qNext = 'query { Page(page: 1, perPage: 50) { media(type: ANIME, status: RELEASING, ' +
        'sort: POPULARITY_DESC, isAdult: false) { ' + MEDIA_FIELDS + ' } } }';
      const days = [1, 2, 3, 4].map(function (page) {
        return soft(anilist(qDays, { from: fromSec, to: fromSec + 2 * 86400, page: page }).then(function (d) {
          return d.Page.airingSchedules || [];
        }));
      });
      const next = soft(anilist(qNext).then(function (d) {
        return (d.Page.media || []).filter(function (m) {
          const n = m.nextAiringEpisode;
          return n && n.airingAt >= fromSec + 2 * 86400 && n.airingAt < toSec;
        }).map(function (m) {
          return { id: 'n' + m.id, episode: m.nextAiringEpisode.episode, airingAt: m.nextAiringEpisode.airingAt, media: m };
        });
      }));
      return Promise.all(days.concat(next)).then(function (r) {
        return Array.prototype.concat.apply([], r);
      });
    });
  }

  /**
   * Entradas para a tela Lançamentos (mesmo formato do provider):
   * episódios de anime (AniList, com horário real) e estreias de cinema (TMDB).
   * Título que já está na biblioteca vira entrada "No Servidor".
   */
  function getCalendar(index) {
    const today = startOfToday();
    const from = Math.floor((today.getTime() - DAY_MS) / 1000);
    const to = Math.floor((today.getTime() + 8 * DAY_MS) / 1000);
    return Promise.all([soft(anilistSchedule(from, to)), soft(tmdbTitles())]).then(function (r) {
      const entries = [];
      (r[0] || []).forEach(function (s) {
        const m = s.media;
        if (!m || m.isAdult || m.countryOfOrigin !== 'JP') {
          return;
        }
        const it = refresh(fromAnilist(m));
        const lib = index ? index.match(it) : null;
        if (!lib && (m.popularity || 0) < MIN_POPULARITY) {
          return;
        }
        const at = new Date(s.airingAt * 1000);
        const day = new Date(at.getFullYear(), at.getMonth(), at.getDate());
        const item = lib || it;
        entries.push({
          id: 'al-' + s.id,
          itemId: item.Id,
          item: item,
          episode: null,
          episodeId: null,
          kind: 'episode',
          episodeLabel: 'Episódio ' + s.episode,
          episodeTitle: null,
          time: U().formatClock(at),
          date: day.toISOString(),
          dayOffset: offsetDays(day, today),
          at: at.getTime(),
          tags: ['Japão']
        });
      });
      const upcoming = r[1] && r[1].upcoming ? r[1].upcoming : [];
      upcoming.forEach(function (it) {
        const day = dayOf(it.PremiereDate);
        if (!day) {
          return;
        }
        const offset = offsetDays(day, today);
        if (offset < -1 || offset > 14) {
          return;
        }
        const lib = index ? index.match(it) : null;
        const item = lib || refresh(it);
        entries.push({
          id: 'tm-' + it.Id,
          itemId: item.Id,
          item: item,
          episode: null,
          episodeId: null,
          kind: 'movie',
          episodeLabel: null,
          episodeTitle: null,
          time: '—',
          date: day.toISOString(),
          dayOffset: offset,
          at: day.getTime(),
          tags: ['Cinema']
        });
      });
      return entries;
    });
  }

  /* ------------------------------ Detalhes ------------------------------ */

  function owns(idOrItem) {
    const id = idOrItem && typeof idOrItem === 'object' ? idOrItem.Id : idOrItem;
    return typeof id === 'string' && /^(tmdb-(movie|tv)|anilist)-\d+$/.test(id);
  }

  function parseId(id) {
    const m = /^(tmdb-(movie|tv)|anilist)-(\d+)$/.exec(id || '');
    return m ? { source: m[1] === 'anilist' ? 'anilist' : 'tmdb', type: m[2] || null, num: m[3] } : null;
  }

  function brRating(list, pick) {
    const br = (list || []).filter(function (x) { return x.iso_3166_1 === 'BR'; })[0];
    const value = br ? pick(br) : '';
    return /^(L|10|12|14|16|18)$/.test(value) ? value : null;
  }

  function tmdbPeople(credits, isMovie, r) {
    const cast = ((credits && credits.cast) || []).slice(0, 12).map(function (p) {
      return {
        Id: 'tmdbp-' + p.id, Name: p.name, Role: p.character || '', Type: 'Actor',
        _img: p.profile_path ? endpoints.tmdbImage + 'w185' + p.profile_path : null
      };
    });
    const directors = isMovie
      ? ((credits && credits.crew) || []).filter(function (p) { return p.job === 'Director'; })
      : (r.created_by || []);
    return cast.concat(directors.slice(0, 2).map(function (p) {
      return {
        Id: 'tmdbp-' + p.id, Name: p.name, Role: '', Type: 'Director',
        _img: p.profile_path ? endpoints.tmdbImage + 'w185' + p.profile_path : null
      };
    }));
  }

  function tmdbDetails(ref) {
    const isMovie = ref.type === 'movie';
    return tmdbGenres().then(function (genres) {
      return Promise.all([
        tmdb('/' + ref.type + '/' + ref.num, {
          append_to_response: (isMovie ? 'credits,release_dates' : 'credits,content_ratings') + ',videos',
          include_video_language: 'pt,en'
        }),
        soft(tmdb('/' + ref.type + '/' + ref.num + '/recommendations').then(function (x) { return x.results || []; }))
      ]).then(function (r) {
        const d = r[0];
        const it = fromTmdb(d, ref.type, genres);
        it.Taglines = d.tagline ? [d.tagline] : [];
        it.Studios = (d.production_companies || []).slice(0, 2).map(function (c) { return { Name: c.name }; });
        it.People = tmdbPeople(d.credits, isMovie, d);
        it.RemoteTrailers = youtubeTrailers(d.videos);
        if (isMovie) {
          it.RunTimeTicks = d.runtime ? d.runtime * 600000000 : null;
          it.OfficialRating = brRating(d.release_dates && d.release_dates.results, function (br) {
            const withCert = (br.release_dates || []).filter(function (x) { return x.certification; })[0];
            return withCert ? withCert.certification : '';
          });
        } else {
          const run = d.episode_run_time && d.episode_run_time[0];
          it.RunTimeTicks = run ? run * 600000000 : null;
          it.OfficialRating = brRating(d.content_ratings && d.content_ratings.results, function (br) { return br.rating; });
          if (d.next_episode_to_air) {
            it._radar.status = 'Novo episódio ' + U().formatDateShort(dayOf(d.next_episode_to_air.air_date));
          } else if (d.in_production) {
            it._radar.status = 'Em produção';
          }
        }
        const similar = r[1].map(function (x) {
          return fromTmdb(x, x.media_type === 'tv' ? 'tv' : (x.media_type === 'movie' ? 'movie' : ref.type), genres);
        });
        return { item: refresh(it), similar: similar };
      });
    });
  }

  function anilistDetails(ref) {
    const q = 'query ($id: Int) { Media(id: $id, type: ANIME) { ' + MEDIA_FIELDS + ' ' +
      'studios(isMain: true) { nodes { name } } ' +
      'characters(perPage: 12, sort: [ROLE, RELEVANCE]) { nodes { id name { full } image { large } } } ' +
      'recommendations(perPage: 12, sort: RATING_DESC) { nodes { mediaRecommendation { ' + MEDIA_FIELDS + ' } } } } }';
    return anilist(q, { id: +ref.num }).then(function (data) {
      const m = data.Media;
      const it = fromAnilist(m);
      it.Studios = ((m.studios && m.studios.nodes) || []).map(function (s) { return { Name: s.name }; });
      it.People = ((m.characters && m.characters.nodes) || []).map(function (c) {
        return {
          Id: 'alc-' + c.id, Name: c.name.full, Role: 'Personagem', Type: 'Actor',
          _img: c.image ? c.image.large : null
        };
      });
      const similar = ((m.recommendations && m.recommendations.nodes) || [])
        .map(function (n) { return n.mediaRecommendation; })
        .filter(function (x) { return x && !x.isAdult; })
        .map(fromAnilist);
      return { item: refresh(it), similar: similar };
    });
  }

  /** Vídeos do TMDB (YouTube) → RemoteTrailers no formato do Jellyfin: [{ Url, Name }]. */
  function youtubeTrailers(videos) {
    return ((videos && videos.results) || []).filter(function (v) {
      return v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser');
    }).slice(0, 6).map(function (v) {
      return { Url: 'https://www.youtube.com/watch?v=' + v.key, Name: v.name };
    });
  }

  /**
   * Recomendações do TMDB para um título do SERVIDOR (com ProviderIds.Tmdb).
   * O que já está na biblioteca volta como o item do servidor.
   */
  function getRelatedFor(serverItem, index) {
    const tmdbId = serverItem && serverItem.ProviderIds && serverItem.ProviderIds.Tmdb;
    if (!tmdbId || !hasTmdb()) {
      return Promise.resolve([]);
    }
    const type = serverItem.Type === 'Movie' ? 'movie' : 'tv';
    return memo('related-' + type + '-' + tmdbId, DETAIL_TTL, function () {
      return Promise.all([tmdbGenres(), tmdb('/' + type + '/' + tmdbId + '/recommendations')]).then(function (r) {
        return (r[1].results || []).slice(0, 16).map(function (x) {
          return fromTmdb(x, x.media_type === 'tv' || x.media_type === 'movie' ? x.media_type : type, r[0]);
        });
      });
    }).then(function (list) {
      return list.map(function (it) {
        return (index && index.match(it)) || refresh(it);
      });
    });
  }

  /** Pessoa só do TMDB (elenco de um título do Radar): biografia + foto. */
  function getPerson(personId) {
    const num = String(personId).replace('tmdbp-', '');
    return memo('person-' + num, DETAIL_TTL, function () {
      return tmdb('/person/' + num).then(function (p) {
        return {
          Id: personId, Name: p.name, Type: 'Person',
          Overview: p.biography || '',
          PremiereDate: p.birthday ? p.birthday + 'T00:00:00.000Z' : null,
          EndDate: p.deathday ? p.deathday + 'T00:00:00.000Z' : null,
          ProductionLocations: p.place_of_birth ? [p.place_of_birth] : [],
          ProviderIds: { Tmdb: String(p.id) },
          _img: p.profile_path ? endpoints.tmdbImage + 'w342' + p.profile_path : null
        };
      });
    });
  }

  /** Outros trabalhos da pessoa no TMDB (mais populares primeiro), sem o que está no servidor. */
  function getPersonCredits(tmdbPersonId) {
    if (!hasTmdb()) {
      return Promise.resolve([]);
    }
    return soft(memo('credits-' + tmdbPersonId, DETAIL_TTL, function () {
      return Promise.all([tmdbGenres(), tmdb('/person/' + tmdbPersonId + '/combined_credits')]).then(function (r) {
        const seen = {};
        return ((r[1].cast || []).concat(r[1].crew || []))
          .filter(function (x) { return (x.media_type === 'movie' || x.media_type === 'tv') && x.poster_path; })
          .sort(function (a, b) { return (b.popularity || 0) - (a.popularity || 0); })
          .filter(function (x) {
            const k = x.media_type + x.id;
            if (seen[k]) {
              return false;
            }
            seen[k] = true;
            return true;
          })
          .slice(0, 24)
          .map(function (x) { return fromTmdb(x, x.media_type, r[0]); });
      });
    }).then(function (list) {
      return list.filter(notInLibrary(lastIndex)).map(refresh);
    }));
  }

  /**
   * Busca por texto (tela Buscar): TMDB /search/multi + AniList (search),
   * intercalados, sem o que já está no servidor.
   */
  function search(text, index) {
    const q = String(text || '').trim();
    if (q.length < 2) {
      return Promise.resolve([]);
    }
    return memo('search-' + q.toLowerCase(), LIST_TTL, function () {
      const tmdbPart = hasTmdb()
        ? Promise.all([tmdbGenres(), tmdb('/search/multi', { query: q, include_adult: false })]).then(function (r) {
          return (r[1].results || []).filter(function (x) {
            return x.media_type === 'movie' || x.media_type === 'tv';
          }).slice(0, 12).map(function (x) { return fromTmdb(x, x.media_type, r[0]); });
        }).then(null, function (e) { warn('busca TMDB', e); return []; })
        : Promise.resolve([]);
      const anilistPart = anilist('query ($s: String) { Page(page: 1, perPage: 10) { media(search: $s, type: ANIME, ' +
        'isAdult: false, sort: SEARCH_MATCH) { ' + MEDIA_FIELDS + ' } } }', { s: q }).then(function (d) {
        return (d.Page.media || []).map(function (m) { return fromAnilist(m); });
      }).then(null, function (e) { warn('busca AniList', e); return []; });
      return Promise.all([tmdbPart, anilistPart]).then(function (r) {
        return interleave(r[0], r[1]);
      });
    }).then(function (list) {
      const seen = {};
      return list.filter(notInLibrary(index)).filter(function (it) {
        const keys = it._names.filter(function (k) { return k.length >= 3; }).concat(it.Id);
        const dup = keys.some(function (k) { return seen[k]; });
        keys.forEach(function (k) { seen[k] = true; });
        return !dup;
      }).map(refresh).slice(0, 20);
    });
  }

  function details(id) {
    const ref = parseId(id);
    if (!ref) {
      return Promise.reject(new Error('Título do Radar desconhecido'));
    }
    return memo('detail-' + id, DETAIL_TTL, function () {
      return ref.source === 'anilist' ? anilistDetails(ref) : tmdbDetails(ref);
    });
  }

  /** Detalhes completos; sem rede, devolve o que já foi visto numa lista. */
  function getItem(id) {
    return details(id).then(function (d) {
      return U().deepClone(refresh(d.item));
    }, function (err) {
      if (known[id]) {
        return U().deepClone(refresh(known[id]));
      }
      throw err;
    });
  }

  function getSimilar(id, limit) {
    return soft(details(id).then(function (d) {
      return d.similar
        .filter(function (it) { return it.Id !== id; })
        .filter(notInLibrary(lastIndex))
        .map(refresh)
        .slice(0, limit || 12);
    }));
  }

  /* --------------------------- Minha Lista --------------------------- */

  function getListItems() {
    return readList().map(function (s) {
      s.UserData = userData(s.Id);
      return s;
    });
  }

  function toggleFavorite(userId, itemId) {
    const list = readList();
    const at = list.map(function (s) { return s.Id; }).indexOf(itemId);
    if (at >= 0) {
      list.splice(at, 1);
      writeList(list);
      return Promise.resolve(userData(itemId));
    }
    const base = known[itemId];
    if (!base) {
      return Promise.reject(new Error('Título não carregado'));
    }
    list.unshift(snapshot(base));
    writeList(list);
    return Promise.resolve(userData(itemId));
  }

  /* ------------------------------ Imagens ------------------------------ */

  /**
   * Menor tamanho do TMDB que cobre a largura pedida; se nenhum cobre, o maior
   * da lista — nunca 'original' (até 3840x2160: decodificar levava segundos na
   * TV e travava o Peek ao trocar de card — D-142).
   */
  function pickSize(sizes, width) {
    for (let i = 0; i < sizes.length; i++) {
      if (sizes[i] >= width) {
        return sizes[i];
      }
    }
    return sizes[sizes.length - 1];
  }

  function tmdbImage(path, sizes, width) {
    if (!path) {
      return null;
    }
    const size = pickSize(sizes, width);
    return endpoints.tmdbImage + 'w' + size + path;
  }

  function getImageUrl(item, type, opts) {
    const e = item && item._ext;
    if (!e) {
      return null;
    }
    const t = type || 'Primary';
    if (t === 'Logo') {
      return null;
    }
    const width = window.App.Api.getImageSize(item, t, opts).w;
    if (e.kind === 'anilist') {
      return t === 'Primary' ? e.poster : (e.backdrop || e.poster);
    }
    if (t === 'Primary') {
      return tmdbImage(e.poster, POSTER_SIZES, width) || tmdbImage(e.backdrop, BACKDROP_SIZES, width);
    }
    return tmdbImage(e.backdrop, BACKDROP_SIZES, width) || tmdbImage(e.poster, POSTER_SIZES, width);
  }

  function getPersonImageUrl(person) {
    return person && person._img ? person._img : null;
  }

  /* ------------------------------ Estado ------------------------------ */

  /** Para Ajustes › Sobre: { tmdb: 'ok' | 'sem chave' | mensagem, anilist: ... } */
  function describe() {
    return { tmdb: hasTmdb() ? status.tmdb : 'sem chave', anilist: status.anilist };
  }

  /** Só desenvolvimento: aponta para o servidor falso (tools/fake-jellyfin.js). */
  function configure(opts) {
    Object.keys(opts || {}).forEach(function (k) {
      endpoints[k] = opts[k];
    });
    Object.keys(cache).forEach(function (k) { delete cache[k]; });
  }

  return {
    hasTmdb: hasTmdb,
    owns: owns,
    buildIndex: buildIndex,
    getTitles: getTitles,
    getCalendar: getCalendar,
    getItem: getItem,
    getSimilar: getSimilar,
    getRelatedFor: getRelatedFor,
    search: search,
    getPerson: getPerson,
    getPersonCredits: getPersonCredits,
    toggleFavorite: toggleFavorite,
    getImageUrl: getImageUrl,
    getPersonImageUrl: getPersonImageUrl,
    describe: describe,
    configure: configure
  };
})();

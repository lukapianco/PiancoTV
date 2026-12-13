/* ==========================================================================
   api.js — Camada de dados
   App.MockProvider : implementação sobre App.MockData (Fases 1–6)
   App.Api          : fachada assíncrona usada pelas telas. Trocar de provider
                      (Fase 7: JellyfinProvider) não exige mudar telas.
   Todas as consultas retornam Promise; helpers de imagem/selos são síncronos.
   ========================================================================== */
window.App = window.App || {};

/* --------------------------------------------------------------------------
   MockProvider
   -------------------------------------------------------------------------- */
window.App.MockProvider = (function () {
  'use strict';

  function db() {
    return window.App.MockData.getDb();
  }

  /** Simula latência de rede e devolve cópia (telas nunca mutam o banco). */
  function respond(value) {
    const cfg = window.App.MockData.config;
    const ms = cfg.latencyMin + Math.random() * (cfg.latencyMax - cfg.latencyMin);
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve(window.App.Utils.deepClone(value));
      }, ms);
    });
  }

  function fail(message) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        reject(new Error(message));
      }, 60);
    });
  }

  function byIds(ids) {
    const store = db();
    return ids.map(function (id) {
      return store.byId[id];
    }).filter(Boolean);
  }

  /** Item de referência para filtros (episódio → sua série). */
  function refOf(item) {
    return item.Type === 'Episode' ? db().byId[item.SeriesId] : item;
  }

  function matchFilter(item, filter) {
    const ref = refOf(item);
    if (!ref) {
      return false;
    }
    switch (filter) {
      case 'movies':
        return ref.Type === 'Movie' && !ref._isAnime;
      case 'series':
        return ref.Type === 'Series' && !ref._isAnime;
      case 'anime':
        return ref._isAnime;
      case 'mylist':
        return ref.UserData.IsFavorite;
      case 'none':
        return false; // biblioteca de demonstração vazia
      default:
        return true;
    }
  }

  // Bibliotecas de demonstração (o Jellyfin real devolve as do servidor): cada uma
  // equivale a um filtro do catálogo do mock.
  const LIBRARIES = [
    { Id: 'lib-movies', Name: 'Filmes', CollectionType: 'movies', filter: 'movies', color: '#24485A' },
    { Id: 'lib-series', Name: 'Séries', CollectionType: 'tvshows', filter: 'series', color: '#5B2333' },
    { Id: 'lib-anime', Name: 'Animes', CollectionType: 'tvshows', filter: 'anime', color: '#3D2B6B' },
    { Id: 'lib-home', Name: 'Vídeos de Casa', CollectionType: 'homevideos', filter: 'none', color: '#2F7A5A' }
  ];

  /** filter 'library' → filtro equivalente da biblioteca do mock. */
  function resolveFilter(filter, library) {
    if (filter !== 'library') {
      return filter || 'all';
    }
    const lib = LIBRARIES.find(function (l) { return library && l.Id === library.Id; });
    return lib ? lib.filter : 'none';
  }

  function getLibraries() {
    return respond(LIBRARIES.map(function (l) {
      return {
        Id: l.Id,
        Name: l.Name,
        CollectionType: l.CollectionType,
        Type: 'CollectionFolder',
        ImageTags: {},
        _mock: { color: l.color, seed: l.Id, images: {} }
      };
    }));
  }

  function byPremiereDesc(a, b) {
    return a.PremiereDate < b.PremiereDate ? 1 : (a.PremiereDate > b.PremiereDate ? -1 : 0);
  }

  function byScoreDesc(a, b) {
    return (b.CommunityRating || 0) - (a.CommunityRating || 0);
  }

  function resumeItems() {
    return byIds(db().resumeIds).sort(function (a, b) {
      return a.UserData.LastPlayedDate < b.UserData.LastPlayedDate ? 1 : -1;
    });
  }

  function similarTo(itemId, limit) {
    const source = db().byId[itemId];
    if (!source) {
      return [];
    }
    return db().items
      .filter(function (item) {
        return item.Id !== source.Id;
      })
      .map(function (item) {
        const shared = item.Genres.filter(function (g) {
          return source.Genres.includes(g);
        }).length;
        const bonus = item._isAnime === source._isAnime ? 0.5 : 0;
        return { item: item, score: shared + bonus };
      })
      .filter(function (entry) {
        return entry.score >= 1;
      })
      .sort(function (a, b) {
        return b.score - a.score;
      })
      .slice(0, limit || 12)
      .map(function (entry) {
        return entry.item;
      });
  }

  function normalizeText(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  /* ----------------------------- Consultas ----------------------------- */

  function getProfiles() {
    return respond(db().profiles);
  }

  /**
   * Consulta genérica (análoga a /Users/{id}/Items do Jellyfin).
   * query: { types:['Movie','Series'], source:'server'|'external'|'all', isAnime, isFavorite,
   *          genre, sortBy:'PremiereDate'|'CommunityRating'|'Name', startIndex, limit }
   */
  function getItems(userId, query) {
    const q = query || {};
    let list = db().items.filter(function (item) {
      if (q.types && !q.types.includes(item.Type)) {
        return false;
      }
      if (q.source === 'server' && item._source !== 'server') {
        return false;
      }
      if (q.source === 'external' && item._source === 'server') {
        return false;
      }
      if (typeof q.isAnime === 'boolean' && item._isAnime !== q.isAnime) {
        return false;
      }
      if (typeof q.isFavorite === 'boolean' && item.UserData.IsFavorite !== q.isFavorite) {
        return false;
      }
      if (q.genre && !item.Genres.includes(q.genre)) {
        return false;
      }
      return true;
    });

    if (q.sortBy === 'CommunityRating') {
      list.sort(byScoreDesc);
    } else if (q.sortBy === 'Name') {
      list.sort(function (a, b) {
        return a.Name.localeCompare(b.Name);
      });
    } else {
      list.sort(byPremiereDesc);
    }

    const total = list.length;
    const start = q.startIndex || 0;
    list = q.limit ? list.slice(start, start + q.limit) : list.slice(start);
    return respond({ Items: list, TotalRecordCount: total });
  }

  function getHomeSections(userId, filter, library) {
    const f = resolveFilter(filter, library);
    const isLibrary = filter === 'library';
    const all = db().items;
    const server = all.filter(function (i) {
      return i._source === 'server';
    });
    const external = all.filter(function (i) {
      return i._source !== 'server';
    });
    const because = db().byId['sr-001'];

    let sections;
    if (f === 'mylist') {
      sections = [
        { id: 'mylist', title: 'Minha Lista', layout: 'poster', items: all.filter(function (i) { return i.UserData.IsFavorite; }) },
        { id: 'resume', title: 'Continuar Assistindo', layout: 'resume', items: resumeItems() }
      ];
    } else {
      sections = [
        { id: 'resume', title: 'Continuar Assistindo', layout: 'resume', items: resumeItems() },
        { id: 'anime-season', title: 'Animes da Temporada', layout: 'poster', items: server.filter(function (i) { return i._isAnime; }) },
        { id: 'cinema-night', title: 'Tenha uma Noite de Cinema', layout: 'editorial', items: byIds(db().collections.cinemaNight) },
        { id: 'trending-series', title: 'Séries em Alta', layout: 'poster', items: server.filter(function (i) { return i.Type === 'Series' && !i._isAnime; }).sort(byScoreDesc) },
        { id: 'recent', title: 'Adicionados Recentemente', layout: 'poster', items: server.slice().sort(byPremiereDesc).slice(0, 14) },
        { id: 'radar', title: 'Fora do Servidor · No Radar', layout: 'editorial', items: external },
        { id: 'because', title: 'Porque você assistiu ' + because.Name, layout: 'poster', items: similarTo(because.Id, 12) },
        { id: 'family', title: 'Para Assistir em Família', layout: 'poster', items: server.filter(function (i) { return i.OfficialRating === 'L' || i.OfficialRating === '10'; }) },
        { id: 'movies', title: 'Filmes', layout: 'poster', items: server.filter(function (i) { return i.Type === 'Movie' && !i._isAnime; }) }
      ];
      sections.forEach(function (section) {
        section.items = section.items.filter(function (item) {
          // Biblioteca: só o que está no servidor (o Radar não pertence a bibliotecas)
          return matchFilter(item, f) && (!isLibrary || refOf(item)._source === 'server');
        });
      });
    }

    return respond(sections.filter(function (section) {
      return section.items.length > 0;
    }));
  }

  function getFeatured(userId, filter, library) {
    const f = resolveFilter(filter, library);
    const MIN_FEATURED = 4;
    const list = byIds(db().featuredIds).filter(function (item) {
      return matchFilter(item, f) && (filter !== 'library' || item._source === 'server');
    });
    // Modo catálogo: completa com os mais bem avaliados do filtro
    if (list.length < MIN_FEATURED) {
      db().items.filter(function (item) {
        return item._source === 'server' && matchFilter(item, f) && list.indexOf(item) < 0;
      }).sort(byScoreDesc).slice(0, MIN_FEATURED - list.length).forEach(function (item) {
        list.push(item);
      });
    }
    return respond(list);
  }

  function getResume(userId, filter, library) {
    const f = resolveFilter(filter, library);
    return respond(resumeItems().filter(function (item) {
      return matchFilter(item, f);
    }));
  }

  /** 8C: capítulos sintéticos (6 cenas) para testar marcadores e a gaveta "Cenas". */
  function withChapters(item) {
    if (item && !item.Chapters && item.RunTimeTicks && (item.Type === 'Movie' || item.Type === 'Episode')) {
      const names = ['Abertura', 'O chamado', 'Encontro', 'Reviravolta', 'Confronto', 'Desfecho'];
      item.Chapters = names.map(function (name, i) {
        return { Name: name, StartPositionTicks: Math.round(item.RunTimeTicks * i / names.length) };
      });
    }
    return item;
  }

  function getItem(userId, itemId) {
    const item = db().byId[itemId];
    return item ? respond(withChapters(item)) : fail('Item não encontrado: ' + itemId);
  }

  function getSeasons(seriesId) {
    return respond(db().seasonsBySeries[seriesId] || []);
  }

  function getEpisodes(seriesId, seasonId) {
    if (seasonId) {
      return respond(db().episodesBySeason[seasonId] || []);
    }
    return respond(db().episodesBySeries[seriesId] || []);
  }

  function getSimilar(itemId, limit) {
    return respond(similarTo(itemId, limit));
  }

  function getReleases() {
    const store = db();
    const groups = window.App.MockData.buildReleases(new Date()).map(function (group) {
      return {
        id: group.id,
        title: group.title,
        date: group.date,
        items: group.items.map(function (entry) {
          return Object.assign({}, entry, {
            item: store.byId[entry.itemId],
            episode: entry.episodeId ? store.byId[entry.episodeId] : null
          });
        })
      };
    });
    return respond(groups);
  }

  function toggleFavorite(userId, itemId) {
    const item = db().byId[itemId];
    if (!item) {
      return fail('Item não encontrado: ' + itemId);
    }
    item.UserData.IsFavorite = !item.UserData.IsFavorite;
    return respond(item.UserData);
  }

  /* --------------------- Organização (8B, em memória) -------------------- */

  const mockPlaylists = []; // { Id, Name, entries: [{ id, itemId }] }
  let mockEntry = 0;

  function findPlaylist(id) {
    return mockPlaylists.find(function (p) { return p.Id === id; }) || null;
  }

  function playlistCard(p) {
    return {
      Id: p.Id, Name: p.Name, Type: 'Playlist', ChildCount: p.entries.length, UserData: {}, ImageTags: {},
      _source: 'server', _mock: { color: '#24485A', seed: p.Id, images: {} }
    };
  }

  function setLike(userId, itemId, likes) {
    const item = db().byId[itemId];
    if (!item) {
      return fail('Item não encontrado: ' + itemId);
    }
    item.UserData.Likes = likes === null || likes === undefined ? null : !!likes;
    return respond(item.UserData);
  }

  function addEntries(p, ids) {
    ids.forEach(function (id) {
      mockEntry += 1;
      p.entries.push({ id: 'entry-' + mockEntry, itemId: id });
    });
  }

  function playlistItems(id) {
    const p = findPlaylist(id);
    return p ? p.entries.map(function (e) {
      return Object.assign({}, db().byId[e.itemId], { PlaylistItemId: e.id });
    }).filter(function (it) { return !!it.Id; }) : [];
  }

  const MockLists = {
    setLike: setLike,
    getNextUp: function () { return respond([]); },
    getPlaylists: function () { return respond(mockPlaylists.map(playlistCard)); },
    getPlaylistItems: function (id) { return respond(playlistItems(id)); },
    createPlaylist: function (name, ids) {
      const p = { Id: 'mock-pl-' + (mockPlaylists.length + 1), Name: name, entries: [] };
      addEntries(p, ids || []);
      mockPlaylists.push(p);
      return respond({ Id: p.Id, Name: p.Name });
    },
    addToPlaylist: function (id, ids) {
      const p = findPlaylist(id);
      if (p) {
        addEntries(p, ids);
      }
      return respond(null);
    },
    removeFromPlaylist: function (id, entryIds) {
      const p = findPlaylist(id);
      if (p) {
        p.entries = p.entries.filter(function (e) { return entryIds.indexOf(e.id) < 0; });
      }
      return respond(null);
    },
    getPlaylistsFor: function (itemId) {
      return respond(mockPlaylists.map(function (p) {
        const hit = p.entries.find(function (e) { return e.itemId === itemId; });
        return { playlist: playlistCard(p), entryId: hit ? hit.id : null };
      }));
    },
    getListSections: function () {
      const liked = db().items.filter(function (i) { return i._source === 'server' && i.UserData.Likes === true; });
      return respond([{ id: 'likes', title: 'Curtidos', layout: 'poster', items: liked }].concat(mockPlaylists.map(function (p) {
        return { id: 'pl-' + p.Id, title: p.Name, layout: 'poster', items: playlistItems(p.Id), playlistId: p.Id };
      })).filter(function (sec) { return sec.items.length > 0; }));
    },
    getCollectionItems: function () { return respond([]); },
    getCollectionsFor: function () { return respond([]); },
    // 8C: uma versão com as faixas do item; episódios ganham abertura (0:30–1:35) e créditos (últimos 90s)
    getPlaybackInfo: function (itemId) {
      const item = db().byId[itemId];
      const streams = (item && item.MediaStreams) || [];
      const audio = streams.filter(function (st) { return st.Type === 'Audio'; })[0];
      return respond({
        playSessionId: 'mock-session',
        sources: [{ id: itemId, name: 'Original', container: 'mp4', bitrate: 8000000, size: 0, streams: streams,
          defaultAudio: audio ? audio.Index : null, defaultSubtitle: -1, directPlay: true }]
      });
    },
    getSegments: function (itemId) {
      const item = db().byId[itemId];
      if (!item || item.Type !== 'Episode' || !item.RunTimeTicks) {
        return respond([]);
      }
      const total = item.RunTimeTicks / 10000000;
      return respond([
        { type: 'Intro', start: 30, end: 95 },
        { type: 'Outro', start: total - 90, end: total }
      ]);
    }
  };

  /* 8D: Explorar, gêneros e "Me surpreenda" sobre o banco do mock (sem bibliotecas: parentId ignorado) */
  function browseList(q) {
    const types = String(q.types || 'Movie,Series').split(',');
    return db().items.filter(function (item) {
      return item._source === 'server' && types.includes(item.Type) &&
        (!q.genre || item.Genres.includes(q.genre)) &&
        (q.show !== 'unplayed' || !item.UserData.Played) &&
        (q.show !== 'favorites' || item.UserData.IsFavorite);
    });
  }

  const MockBrowse = {
    browse: function (q) {
      const list = browseList(q);
      if (q.sort === 'rating') {
        list.sort(byScoreDesc);
      } else if (q.sort === 'premiere' || q.sort === 'added') {
        list.sort(byPremiereDesc);
      } else if (q.sort === 'random') {
        list.sort(function () { return Math.random() - 0.5; });
      } else {
        list.sort(function (a, b) { return a.Name.localeCompare(b.Name); });
      }
      const start = q.startIndex || 0;
      return respond({ items: list.slice(start, start + (q.limit || 60)), total: list.length });
    },
    getGenres: function (q) {
      const seen = {};
      browseList(q || {}).forEach(function (item) {
        item.Genres.forEach(function (g) { seen[g] = true; });
      });
      return respond(Object.keys(seen).sort().map(function (name) {
        return { Id: 'genre-' + name, Name: name, Type: 'Genre', ImageTags: {}, _source: 'server',
          _mock: { color: '#24485A', seed: name, images: {} } };
      }));
    },
    surprise: function (q) {
      const list = browseList(q || {});
      const fresh = list.filter(function (item) { return !item.UserData.Played; });
      const pool = fresh.length ? fresh : list;
      return respond(pool.length ? pool[Math.floor(Math.random() * pool.length)] : null);
    }
  };

  /* ----------------------------- Reprodução ---------------------------- */

  // Vídeos de teste: amostras de mídia do W3C com filmes abertos da Blender
  // Foundation (Creative Commons BY). Sem rede, o Player cai na simulação.
  // (O antigo bucket "gtv-videos-bucket" do Google passou a responder 403.)
  const SAMPLE_STREAMS = [
    'https://media.w3.org/2010/05/bunny/movie.mp4',
    'https://media.w3.org/2010/05/sintel/trailer_hd.mp4',
    'https://media.w3.org/2010/05/bunny/trailer.mp4',
    'https://media.w3.org/2010/05/video/movie_300.mp4'
  ];

  function hashId(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) {
      h = (h * 31 + id.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  /** URL do vídeo (síncrono). No Jellyfin: /Videos/{id}/stream?static=true&api_key=… */
  function getStreamUrl(item) {
    return SAMPLE_STREAMS[hashId(item.Id) % SAMPLE_STREAMS.length];
  }

  /** Episódios vizinhos na ordem da série (atravessa temporadas). */
  function getAdjacentEpisodes(episodeId) {
    const ep = db().byId[episodeId];
    const list = ep ? (db().episodesBySeries[ep.SeriesId] || []) : [];
    const index = list.indexOf(ep);
    return respond({
      previous: index > 0 ? list[index - 1] : null,
      next: index >= 0 && index < list.length - 1 ? list[index + 1] : null
    });
  }

  /**
   * Registra a posição (análogo a /Sessions/Playing/Progress e /Stopped).
   * ≥ 92% ou opts.played → marca como visto e tira de "Continuar Assistindo".
   */
  function reportProgress(userId, itemId, positionTicks, opts) {
    const store = db();
    const item = store.byId[itemId];
    if (!item) {
      return fail('Item não encontrado: ' + itemId);
    }
    const ud = item.UserData;
    const runtime = item.RunTimeTicks || 1;
    const fraction = Math.max(0, Math.min(1, positionTicks / runtime));
    const now = new Date().toISOString();
    const played = !!(opts && opts.played) || fraction >= 0.92;

    // Remove este item e (episódios) outros episódios da mesma série
    store.resumeIds = store.resumeIds.filter(function (id) {
      const other = store.byId[id];
      return id !== itemId && !(item.SeriesId && other && other.SeriesId === item.SeriesId);
    });

    if (played) {
      ud.Played = true;
      ud.PlayedPercentage = 100;
      ud.PlaybackPositionTicks = 0;
    } else if (fraction > 0.01) {
      ud.Played = false;
      ud.PlaybackPositionTicks = Math.round(positionTicks);
      ud.PlayedPercentage = Math.round(fraction * 1000) / 10;
      store.resumeIds.unshift(itemId);
    }
    ud.LastPlayedDate = now;
    if (item.SeriesId && store.byId[item.SeriesId]) {
      store.byId[item.SeriesId].UserData.LastPlayedDate = now;
    }
    return respond(ud);
  }

  function setPlayed(userId, itemId, played) {
    const item = db().byId[itemId];
    if (!item) {
      return fail('Item não encontrado: ' + itemId);
    }
    item.UserData.Played = !!played;
    item.UserData.PlayedPercentage = played ? 100 : 0;
    item.UserData.PlaybackPositionTicks = 0;
    return respond(item.UserData);
  }

  function search(userId, text) {
    const term = normalizeText(text).trim();
    if (!term) {
      return respond([]);
    }
    return respond(db().items.filter(function (item) {
      return normalizeText(item.Name).indexOf(term) >= 0 ||
        item.Genres.some(function (g) {
          return normalizeText(g).indexOf(term) >= 0;
        });
    }));
  }

  /* ------------------------ Extras e pessoas ------------------------- */

  /** Trailers e conteúdo bônus de demonstração (só filmes/séries do servidor). */
  function getExtras(itemId) {
    const item = db().byId[itemId];
    if (!item || item._source !== 'server' || item.Type === 'Episode') {
      return respond({ trailers: [], extras: [] });
    }
    function extra(suffix, name, minutes, kind) {
      return {
        Id: itemId + '-' + suffix, Name: name, Type: kind === 'trailer' ? 'Trailer' : 'Video',
        ExtraType: kind === 'trailer' ? 'Trailer' : 'BehindTheScenes',
        RunTimeTicks: minutes * 600000000, ParentId: itemId, UserData: {}, MediaStreams: [],
        _source: 'server', _noProgress: true, _mock: { color: item._mock.color, seed: itemId + '-' + suffix, images: {} }
      };
    }
    return respond({
      trailers: [extra('t1', 'Trailer oficial', 2, 'trailer'), extra('t2', 'Teaser', 1, 'trailer')],
      extras: [extra('b1', 'Por trás das câmeras', 6, 'bonus'), extra('b2', 'Cenas excluídas', 4, 'bonus')]
    });
  }

  function allPeople() {
    const map = {};
    db().items.forEach(function (item) {
      (item.People || []).forEach(function (p) {
        if (p.Id && !map[p.Id]) {
          map[p.Id] = p;
        }
      });
    });
    return map;
  }

  /** Pessoa de demonstração: nome do elenco + biografia genérica. */
  function getPerson(personId) {
    const p = allPeople()[personId];
    if (!p) {
      return fail('Pessoa não encontrada');
    }
    return respond({
      Id: p.Id, Name: p.Name, Type: 'Person',
      Overview: p.Name + ' é ' + (p.Type === 'Director' ? 'diretor(a)' : 'ator/atriz') +
        ' com trabalhos em filmes, séries e animes deste catálogo de demonstração. Biografia fictícia para testar a página de pessoa.',
      PremiereDate: '1980-0' + (1 + hashId(p.Id) % 9) + '-15T00:00:00.000Z',
      ProductionLocations: ['São Paulo, Brasil'],
      ProviderIds: {}
    });
  }

  function getPersonItems(personId) {
    return respond(db().items.filter(function (item) {
      return item._source === 'server' && (item.People || []).some(function (p) { return p.Id === personId; });
    }));
  }

  /* ------------------------------ Imagens ------------------------------ */

  /** URL remota (picsum, determinística por seed) ou null para usar placeholder. */
  function getImageUrl(item, type, opts) {
    if (!item) {
      return null;
    }
    const mock = item._mock || {};
    const key = String(type || 'Primary').toLowerCase();
    if (mock.images && mock.images[key]) {
      return mock.images[key];
    }
    if (type === 'Logo' || !window.App.MockData.config.remoteImages) {
      return null;
    }
    const size = window.App.Api.getImageSize(item, type, opts);
    const variant = (type === 'Primary' || !type) && item.Type !== 'Episode' && item.Type !== 'CollectionFolder' ? 'poster' : 'wide';
    return 'https://picsum.photos/seed/' + encodeURIComponent((mock.seed || item.Id) + '-' + variant) +
      '/' + size.w + '/' + size.h;
  }

  function getPersonImageUrl(person, size) {
    if (!person || !window.App.MockData.config.remoteImages) {
      return null;
    }
    const s = size || 160;
    return 'https://picsum.photos/seed/' + encodeURIComponent('person-' + (person.Id || person.Name)) + '/' + s + '/' + s;
  }

  return {
    name: 'mock',
    describe: function () { return { name: 'mock', serverName: 'Dados de demonstração' }; },
    signIn: function () { return respond(true); },
    getProfiles: getProfiles,
    // Acesso (8A) — só para a tela Design System / rotas por #hash em dev
    authOptions: function () { return respond({ quickConnect: true, password: true }); },
    login: function (name) {
      const p = db().profiles.find(function (x) { return x.Name.toLowerCase() === String(name || '').toLowerCase(); });
      return p ? respond(p) : Promise.reject(new Error('Usuário ou senha incorretos'));
    },
    qcStart: function () { return respond({ secret: 'mock', code: '482913' }); },
    qcCheck: function () { return respond({ authenticated: false }); },
    qcFinish: function () { return respond(db().profiles[0]); },
    getItems: getItems,
    getHomeSections: getHomeSections,
    getFeatured: getFeatured,
    getResume: getResume,
    getLibraries: getLibraries,
    getItem: getItem,
    getSeasons: getSeasons,
    getEpisodes: getEpisodes,
    getSimilar: getSimilar,
    getReleases: getReleases,
    toggleFavorite: toggleFavorite,
    setPlayed: setPlayed,
    getStreamUrl: getStreamUrl,
    getAdjacentEpisodes: getAdjacentEpisodes,
    reportProgress: reportProgress,
    search: search,
    getExtras: getExtras,
    getPerson: getPerson,
    getPersonItems: getPersonItems,
    getImageUrl: getImageUrl,
    getPersonImageUrl: getPersonImageUrl,
    setLike: MockLists.setLike,
    getNextUp: MockLists.getNextUp,
    getPlaylists: MockLists.getPlaylists,
    getPlaylistItems: MockLists.getPlaylistItems,
    createPlaylist: MockLists.createPlaylist,
    addToPlaylist: MockLists.addToPlaylist,
    removeFromPlaylist: MockLists.removeFromPlaylist,
    getPlaylistsFor: MockLists.getPlaylistsFor,
    getListSections: MockLists.getListSections,
    getCollectionItems: MockLists.getCollectionItems,
    getCollectionsFor: MockLists.getCollectionsFor,
    getPlaybackInfo: MockLists.getPlaybackInfo,
    getSegments: MockLists.getSegments,
    browse: MockBrowse.browse,
    getGenres: MockBrowse.getGenres,
    surprise: MockBrowse.surprise
  };
})();

/* --------------------------------------------------------------------------
   App.Api — fachada usada pelas telas
   -------------------------------------------------------------------------- */
window.App.Api = (function () {
  'use strict';

  const RATIO_POSTER = 2 / 3;
  const RATIO_WIDE = 16 / 9;
  const DEFAULT_WIDTH = { Primary: 330, Backdrop: 1280, Thumb: 480, Logo: 640 };
  const XML_ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

  let provider = null;

  function getProvider() {
    return provider || window.App.MockProvider;
  }

  function setProvider(next) {
    provider = next;
    if (window.App.Events) {
      window.App.Events.emit('api:provider', { name: next && next.name });
    }
  }

  /** Chama o método do provider sempre devolvendo Promise. */
  function call(method, args) {
    const p = getProvider();
    if (!p || typeof p[method] !== 'function') {
      return Promise.reject(new Error('Provider não suporta: ' + method));
    }
    try {
      return Promise.resolve(p[method].apply(p, args));
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ------------------------------ Consultas ----------------------------- */

  function getProfiles() { return call('getProfiles', []); }
  function signIn(profile) { return call('signIn', [profile]); }

  /* ------------------------- Acesso (Fase 8A) ------------------------- */

  /** { quickConnect: true|false|null, password: true } — provider sem suporte → só senha. */
  function authOptions() {
    const p = getProvider();
    if (!p || typeof p.authOptions !== 'function') {
      return Promise.resolve({ quickConnect: false, password: true });
    }
    return call('authOptions', []);
  }
  /** Usuário + senha → perfil (sessão salva no provider). */
  function loginWithPassword(username, password) { return call('login', [username, password]); }
  /** Quick Connect: start → { secret, code }; check(secret) → { authenticated }; finish(secret) → perfil. */
  function quickConnectStart() { return call('qcStart', []); }
  function quickConnectCheck(secret) { return call('qcCheck', [secret]); }
  function quickConnectFinish(secret) { return call('qcFinish', [secret]); }

  /** { name: 'mock' | 'jellyfin', serverName, version, url, userName } */
  function describeSource() {
    const p = getProvider();
    return p && typeof p.describe === 'function' ? p.describe() : { name: p ? p.name : 'mock' };
  }
  function getItems(userId, query) { return call('getItems', [userId, query]); }
  /** filter 'library' → library = { Id, Name, CollectionType } (modo catálogo por biblioteca). */
  function getHomeSections(userId, filter, library) {
    if (filter === 'lists') {
      return getListSections();
    }
    return call('getHomeSections', [userId, filter, library]);
  }
  function getFeatured(userId, filter, library) { return call('getFeatured', [userId, filter, library]); }
  function getResume(userId, filter, library) { return call('getResume', [userId, filter, library]); }

  /**
   * Bibliotecas de vídeo do usuário: [{ Id, Name, CollectionType, Type:'CollectionFolder', ImageTags }].
   * Provider sem suporte → [] (o menu cai nos filtros fixos Filmes/Séries/Animes).
   */
  function getLibraries() {
    const p = getProvider();
    if (!p || typeof p.getLibraries !== 'function') {
      return Promise.resolve([]);
    }
    return call('getLibraries', []);
  }

  /** Capa 16:9 da biblioteca + placeholder sem texto (o nome vai sobre a arte). */
  function getLibraryImage(library, opts) {
    return {
      url: getImageUrl(library, 'Primary', opts),
      fallback: getPlaceholderUrl(library, 'Backdrop', opts)
    };
  }
  /** Ids 'tmdb-…'/'anilist-…' são do Radar (App.Radar), não do provider (D-73). */
  function isRadar(idOrItem) {
    return !!(window.App.Radar && window.App.Radar.owns(idOrItem));
  }

  function getItem(userId, itemId) {
    return isRadar(itemId) ? window.App.Radar.getItem(itemId) : call('getItem', [userId, itemId]);
  }
  function getSeasons(seriesId) {
    return isRadar(seriesId) ? Promise.resolve([]) : call('getSeasons', [seriesId]);
  }
  function getEpisodes(seriesId, seasonId) {
    return isRadar(seriesId) ? Promise.resolve([]) : call('getEpisodes', [seriesId, seasonId]);
  }
  function getSimilar(itemId, limit) {
    return isRadar(itemId) ? window.App.Radar.getSimilar(itemId, limit) : call('getSimilar', [itemId, limit]);
  }
  function getReleases() { return call('getReleases', []); }

  /** { trailers: [], extras: [] } — trailers locais e conteúdo bônus do servidor. */
  function getExtras(itemId) {
    if (isRadar(itemId)) {
      return Promise.resolve({ trailers: [], extras: [] });
    }
    return call('getExtras', [itemId]).then(null, function () {
      return { trailers: [], extras: [] };
    });
  }

  /** Página de pessoa: dados do servidor ou do TMDB (Ids 'tmdbp-N'). */
  function getPerson(personId) {
    if (/^tmdbp-d+$/.test(personId || '') && window.App.Radar) {
      return window.App.Radar.getPerson(personId);
    }
    return call('getPerson', [personId]);
  }

  /**
   * Títulos da pessoa: { server: [...], radar: [...] }. Do servidor (PersonIds) e,
   * se a pessoa tem Id do TMDB, os outros trabalhos dela que não estão no servidor.
   */
  function getPersonItems(person) {
    const radar = window.App.Radar;
    const tmdbId = person && person.ProviderIds && person.ProviderIds.Tmdb;
    const fromServer = /^tmdbp-/.test(person.Id) ? Promise.resolve([]) :
      call('getPersonItems', [person.Id]).then(null, function () { return []; });
    const fromRadar = radar && tmdbId ? radar.getPersonCredits(tmdbId) : Promise.resolve([]);
    return Promise.all([fromServer, fromRadar]).then(function (r) {
      return { server: r[0], radar: r[1] };
    });
  }
  function toggleFavorite(userId, itemId) {
    return isRadar(itemId) ? window.App.Radar.toggleFavorite(userId, itemId) : call('toggleFavorite', [userId, itemId]);
  }
  function setPlayed(userId, itemId, played) { return call('setPlayed', [userId, itemId, played]); }

  /* ---------------------- Organização (Fase 8B) ---------------------- */

  function supports(method) {
    const p = getProvider();
    return !!p && typeof p[method] === 'function';
  }
  /** Recurso opcional: provider sem suporte → valor neutro (a UI some com o recurso). */
  function optional(method, args, fallback) {
    return supports(method) ? call(method, args) : Promise.resolve(fallback);
  }
  /** 'likes' | 'playlists' | 'collections' | 'browse' — o provider atual oferece? */
  function hasFeature(name) {
    const method = { likes: 'setLike', playlists: 'getPlaylists', collections: 'getCollectionsFor', browse: 'browse' }[name];
    return !!method && supports(method);
  }

  /** Curtir: likes true (curtiu) | null (tira). Devolve UserData parcial ({ Likes }). */
  function setLike(userId, itemId, likes) { return call('setLike', [userId, itemId, likes]); }
  /** Próximos episódios: { limit, parentId, seriesId } → [Episode]. */
  function getNextUp(opts) { return optional('getNextUp', [opts], []).then(null, function () { return []; }); }
  function getPlaylists() { return optional('getPlaylists', [], []); }
  function getPlaylistItems(playlistId) { return optional('getPlaylistItems', [playlistId], []); }
  /** → { Id, Name } */
  function createPlaylist(name, ids) { return call('createPlaylist', [name, ids || []]); }
  function addToPlaylist(playlistId, ids) { return call('addToPlaylist', [playlistId, ids]); }
  /** entryIds = PlaylistItemId de cada entrada (não o Id do título). */
  function removeFromPlaylist(playlistId, entryIds) { return call('removeFromPlaylist', [playlistId, entryIds]); }
  /** [{ playlist, entryId }] — entryId null = o título não está na playlist. */
  function getPlaylistsFor(itemId) {
    return isRadar(itemId) ? Promise.resolve([]) : optional('getPlaylistsFor', [itemId], []);
  }
  /** Tela Listas (Home com filter 'lists'): Curtidos + uma fila por playlist. */
  function getListSections() { return optional('getListSections', [], []); }
  function getCollectionItems(collectionId) { return optional('getCollectionItems', [collectionId], []); }
  /** Coleções (BoxSets) que contêm o título; falha → [] (a seção some). */
  function getCollectionsFor(itemId) {
    if (isRadar(itemId)) {
      return Promise.resolve([]);
    }
    return optional('getCollectionsFor', [itemId], []).then(null, function () { return []; });
  }

  function getAdjacentEpisodes(episodeId) { return call('getAdjacentEpisodes', [episodeId]); }

  /* -------------------------- Descoberta (8D) -------------------------- */

  /** Explorar: { parentId, types, genre, sort, show, startIndex, limit } → { items, total }. */
  function browse(q) {
    return optional('browse', [q || {}], { items: [], total: 0 });
  }
  /** Gêneros → [{ Id, Name, Type: 'Genre' }]; falha → []. */
  function getGenres(q) {
    return optional('getGenres', [q || {}], []).then(null, function () { return []; });
  }
  /** Um título aleatório (não visto, se houver) → item | null. */
  function surprise(q) {
    return optional('surprise', [q || {}], null);
  }
  /** URL da logo oficial (ImageTags.Logo; episódio → logo da série) ou null. */
  function getLogoUrl(item, width) {
    return item ? getImageUrl(item, 'Logo', { width: width || 640 }) : null;
  }

  /* ------------------------ Player avançado (8C) ------------------------ */

  /** { playSessionId, sources:[{ id, name, bitrate, streams, defaultAudio, defaultSubtitle }] } | null (sem suporte/falha). */
  function getPlaybackInfo(itemId, opts) {
    if (isRadar(itemId)) {
      return Promise.resolve(null);
    }
    return optional('getPlaybackInfo', [itemId, opts], null).then(null, function () { return null; });
  }
  /** [{ type: 'Intro'|'Recap'|'Outro'|'Preview'|'Commercial', start, end }] em segundos; falha → []. */
  function getSegments(itemId) {
    return optional('getSegments', [itemId], []).then(null, function () { return []; });
  }
  /** Grade de miniaturas { width, height, cols, rows, count, interval(ms), tileUrl(i) } ou null. */
  function getTrickplay(item, mediaSourceId) {
    const p = getProvider();
    return p && typeof p.getTrickplay === 'function' ? p.getTrickplay(item, mediaSourceId) : null;
  }
  function getChapterImageUrl(item, index, width) {
    const p = getProvider();
    return p && typeof p.getChapterImageUrl === 'function' ? p.getChapterImageUrl(item, index, width) : null;
  }
  function getSubtitleUrl(item, mediaSourceId, index) {
    const p = getProvider();
    return p && typeof p.getSubtitleUrl === 'function' ? p.getSubtitleUrl(item, mediaSourceId, index) : null;
  }
  /** Rótulo de uma faixa: "Português · AC3 5.1 · Padrão" / "Inglês · SRT · Forçada". */
  function describeStream(st) {
    if (!st) {
      return '';
    }
    const lang = LANGUAGES[st.Language] || (st.Language ? String(st.Language).toUpperCase() : '') || st.Title || 'Desconhecido';
    const parts = [lang];
    if (st.Codec) {
      parts.push(String(st.Codec).toUpperCase() + (st.Type === 'Audio' && st.Channels ? ' ' + (CHANNELS[st.Channels] || st.Channels + 'ch') : ''));
    }
    if (st.IsForced) {
      parts.push('Forçada');
    }
    if (st.IsExternal) {
      parts.push('Externa');
    }
    if (st.IsDefault) {
      parts.push('Padrão');
    }
    return parts.join(' · ');
  }
  /** Legenda de texto (vira <track> no PC); as de imagem (PGS/VobSub) só queimadas na TV. */
  function isTextSubtitle(st) {
    return !!st && (st.IsTextSubtitleStream === true ||
      /^(srt|subrip|ass|ssa|vtt|webvtt|mov_text|text|sub)$/i.test(String(st.Codec || '')));
  }
  function reportProgress(userId, itemId, positionTicks, opts) { return call('reportProgress', [userId, itemId, positionTicks, opts]); }

  /** URL do vídeo (síncrono, como as imagens). */
  /** URL do vídeo; opts (8C): { mediaSourceId, audioIndex, subtitleIndex, maxBitrate, playSessionId }. */
  function getStreamUrl(item, opts) {
    const p = getProvider();
    return (p && typeof p.getStreamUrl === 'function') ? p.getStreamUrl(item, opts) : null;
  }
  function search(userId, text) { return call('search', [userId, text]); }

  /* ------------------------------- Imagens ------------------------------ */

  /** Dimensões pedidas ao servidor (no tamanho de exibição, nunca o original). */
  function getImageSize(item, type, opts) {
    const t = type || 'Primary';
    const width = (opts && opts.width) || DEFAULT_WIDTH[t] || 480;
    // Episódio e biblioteca têm "Primary" 16:9
    const isPoster = t === 'Primary' && !(item && (item.Type === 'Episode' || item.Type === 'CollectionFolder' || item.Type === 'Genre'));
    const ratio = isPoster ? RATIO_POSTER : RATIO_WIDE;
    return { w: Math.round(width), h: Math.round(width / ratio) };
  }

  function getImageUrl(item, type, opts) {
    if (item && item._ext && window.App.Radar) {
      return window.App.Radar.getImageUrl(item, type, opts);
    }
    const p = getProvider();
    return (p && typeof p.getImageUrl === 'function') ? (p.getImageUrl(item, type, opts) || null) : null;
  }

  function getPersonImageUrl(person, size) {
    if (person && person._img) {
      return person._img;
    }
    // Pessoa vinda de getPerson (item completo): a tag fica em ImageTags
    if (person && !person.PrimaryImageTag && person.ImageTags && person.ImageTags.Primary) {
      person = { Id: person.Id, Name: person.Name, PrimaryImageTag: person.ImageTags.Primary };
    }
    const p = getProvider();
    return (p && typeof p.getPersonImageUrl === 'function') ? (p.getPersonImageUrl(person, size) || null) : null;
  }

  function escapeXml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return XML_ESCAPE[ch];
    });
  }

  /** Mistura a cor com preto (amount < 0) ou branco (amount > 0). */
  function shade(hex, amount) {
    let h = String(hex || '#1D202A').replace('#', '');
    if (h.length === 3) {
      h = h.split('').map(function (c) { return c + c; }).join('');
    }
    const num = parseInt(h, 16);
    const target = amount < 0 ? 0 : 255;
    const p = Math.abs(amount);
    const r = Math.round(((num >> 16) & 255) + (target - ((num >> 16) & 255)) * p);
    const g = Math.round(((num >> 8) & 255) + (target - ((num >> 8) & 255)) * p);
    const b = Math.round((num & 255) + (target - (num & 255)) * p);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function splitTitle(text, maxChars, maxLines) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    words.forEach(function (word) {
      const candidate = line ? line + ' ' + word : word;
      if (candidate.length > maxChars && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    });
    if (line) {
      lines.push(line);
    }
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = kept[maxLines - 1].replace(/\s*\S*$/, '') + '…';
      return kept;
    }
    return lines;
  }

  /**
   * Placeholder SVG (data URI) com gradiente na cor do item + título.
   * Usado offline, enquanto carrega e como fallback de erro.
   */
  function getPlaceholderUrl(item, type, opts) {
    const t = type || 'Primary';
    const size = getImageSize(item, t, opts);
    const color = (item && item._mock && item._mock.color) || '#1D202A';
    const light = shade(color, 0.12);
    const dark = shade(color, -0.6);
    const isPoster = size.h > size.w;
    const showText = t !== 'Backdrop';

    let text = '';
    if (showText && item) {
      const title = item.Type === 'Episode' && item.SeriesName ? item.SeriesName : item.Name;
      const fontSize = Math.round(size.w * (isPoster ? 0.105 : 0.06));
      const lines = splitTitle(title || '', isPoster ? 12 : 26, 3);
      const lineHeight = Math.round(fontSize * 1.15);
      const startY = Math.round(size.h / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.35);
      text = lines.map(function (line, i) {
        return '<text x="50%" y="' + (startY + i * lineHeight) + '" text-anchor="middle" ' +
          'font-family="Segoe UI, Roboto, Arial, sans-serif" font-weight="800" font-size="' + fontSize + '" ' +
          'fill="#FFFFFF" fill-opacity="0.92">' + escapeXml(line) + '</text>';
      }).join('');
    }

    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size.w + '" height="' + size.h +
      '" viewBox="0 0 ' + size.w + ' ' + size.h + '">' +
      '<defs>' +
      '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + light + '"/><stop offset="1" stop-color="' + dark + '"/>' +
      '</linearGradient>' +
      '<radialGradient id="r" cx="0.25" cy="0.2" r="0.9">' +
      '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      '<rect width="100%" height="100%" fill="url(#g)"/>' +
      '<rect width="100%" height="100%" fill="url(#r)"/>' +
      text +
      '</svg>';

    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /** Atalho: { url, fallback } prontos para App.Utils.setImage. */
  function getImage(item, type, opts) {
    return {
      url: getImageUrl(item, type, opts),
      fallback: getPlaceholderUrl(item, type, opts)
    };
  }

  /** Referência mínima da série de um episódio (para pedir o pôster da série). */
  function seriesRef(item) {
    return {
      Id: item.SeriesId,
      Name: item.SeriesName,
      Type: 'Series',
      _mock: { color: item._mock && item._mock.color, seed: item.SeriesId, images: {} }
    };
  }

  /** Pôster 2:3 do card (episódio → pôster da série). */
  function getPosterImage(item, opts) {
    const target = item && item.Type === 'Episode' && item.SeriesId ? seriesRef(item) : item;
    return getImage(target, 'Primary', opts);
  }

  /** Imagem 16:9 do card (episódio → still do episódio; demais → Thumb). */
  function getWideImage(item, opts) {
    return getImage(item, item && item.Type === 'Episode' ? 'Primary' : 'Thumb', opts);
  }

  /** Fundo grande (episódio → fundo da série, para Peek/Detalhes coerentes). */
  function getBackdropImage(item, opts) {
    const target = item && item.Type === 'Episode' && item.SeriesId ? seriesRef(item) : item;
    return getImage(target, 'Backdrop', opts);
  }

  const LANGUAGES = {
    por: 'Português', pob: 'Português', jpn: 'Japonês', eng: 'Inglês', spa: 'Espanhol', fre: 'Francês', fra: 'Francês',
    ger: 'Alemão', deu: 'Alemão', ita: 'Italiano', kor: 'Coreano', chi: 'Chinês', zho: 'Chinês', rus: 'Russo'
  };
  const CHANNELS = { 1: 'Mono', 2: 'Estéreo', 6: '5.1', 8: '7.1' };

  /** Idiomas de áudio e legenda a partir de MediaStreams. */
  function getLanguages(item) {
    const streams = (item && item.MediaStreams) || [];
    function names(type) {
      const list = [];
      streams.forEach(function (s) {
        const name = LANGUAGES[s.Language] || s.Language;
        if (s.Type === type && name && list.indexOf(name) < 0) {
          list.push(name);
        }
      });
      return list;
    }
    return { audio: names('Audio'), subtitles: names('Subtitle') };
  }

  /** Elenco (até `limit` atores) e direção. */
  function getCredits(item, limit) {
    const people = (item && item.People) || [];
    return {
      actors: people.filter(function (p) { return p.Type === 'Actor'; }).slice(0, limit || 3),
      directors: people.filter(function (p) { return p.Type === 'Director'; })
    };
  }

  /* -------------------------- Metadados derivados -------------------------- */

  /* ------------------------ Informações de mídia ------------------------ */

  function yesNo(v) {
    return v ? 'Sim' : 'Não';
  }

  function kbps(bits) {
    return bits ? Math.round(bits / 1000) + ' kbps' : '';
  }

  function sizeLabel(bytes) {
    if (!bytes) {
      return '';
    }
    return bytes >= 1073741824 ? (bytes / 1073741824).toFixed(1) + ' GB' : (bytes / 1048576).toFixed(1) + ' MB';
  }

  const LANG_NAMES = { por: 'Português', jpn: 'Japonês', eng: 'Inglês', spa: 'Espanhol', fre: 'Francês', ger: 'Alemão', ita: 'Italiano', kor: 'Coreano', chi: 'Chinês' };

  /** Lista [rótulo, valor] sem os valores vazios. */
  function pairs(list) {
    return list.filter(function (p) {
      return p[1] !== undefined && p[1] !== null && p[1] !== '';
    }).map(function (p) { return [p[0], String(p[1])]; });
  }

  /**
   * Informações técnicas do arquivo (como o "Informações de mídia" do Jellyfin):
   * { file: [[rótulo, valor]], video: [[...]], audio: [[[...]]], subtitles: [[[...]]] } ou null.
   */
  function getMediaInfo(item) {
    if (!item) {
      return null;
    }
    const source = (item.MediaSources && item.MediaSources[0]) || null;
    const streams = (source && source.MediaStreams) || item.MediaStreams || [];
    if (!source && !streams.length) {
      return null;
    }
    const video = streams.filter(function (s) { return s.Type === 'Video'; })[0];
    const fps = video && (video.AverageFrameRate || video.RealFrameRate);
    return {
      title: (source && source.Name) || item.Name,
      file: pairs([
        ['Formato', (source && source.Container) || item.Container],
        ['Arquivo', source && source.Path ? source.Path.split('/').pop() : ''],
        ['Tamanho', sizeLabel(source && source.Size)],
        ['Bitrate total', kbps(source && source.Bitrate)]
      ]),
      video: video ? pairs([
        ['Título', video.DisplayTitle],
        ['Codec', video.Codec ? video.Codec.toUpperCase() : ''],
        ['Perfil', video.Profile],
        ['Nível', video.Level],
        ['Resolução', video.Width && video.Height ? video.Width + '×' + video.Height : ''],
        ['Proporção', video.AspectRatio],
        ['Entrelaçado', video.IsInterlaced === undefined ? '' : yesNo(video.IsInterlaced)],
        ['Taxa de quadros', fps ? Math.round(fps * 100) / 100 + ' fps' : ''],
        ['Bitrate', kbps(video.BitRate)],
        ['Profundidade de bits', video.BitDepth ? video.BitDepth + ' bits' : ''],
        ['Intervalo', video.VideoRangeType || video.VideoRange],
        ['Espaço de cor', video.ColorSpace],
        ['Transferência', video.ColorTransfer],
        ['Cores primárias', video.ColorPrimaries],
        ['Formato de pixel', video.PixelFormat]
      ]) : [],
      audio: streams.filter(function (s) { return s.Type === 'Audio'; }).map(function (a) {
        return pairs([
          ['Título', a.DisplayTitle],
          ['Idioma', LANG_NAMES[a.Language] || a.Language],
          ['Codec', a.Codec ? a.Codec.toUpperCase() : ''],
          ['Perfil', a.Profile],
          ['Layout', a.ChannelLayout],
          ['Canais', a.Channels ? a.Channels + ' ch' : ''],
          ['Bitrate', kbps(a.BitRate)],
          ['Taxa de amostra', a.SampleRate ? a.SampleRate + ' Hz' : ''],
          ['Padrão', a.IsDefault === undefined ? '' : yesNo(a.IsDefault)]
        ]);
      }),
      subtitles: streams.filter(function (s) { return s.Type === 'Subtitle'; }).map(function (t) {
        return pairs([
          ['Título', t.DisplayTitle],
          ['Idioma', LANG_NAMES[t.Language] || t.Language],
          ['Codec', t.Codec ? t.Codec.toUpperCase() : ''],
          ['Forçada', t.IsForced === undefined ? '' : yesNo(t.IsForced)],
          ['Externa', t.IsExternal === undefined ? '' : yesNo(t.IsExternal)]
        ]);
      })
    };
  }

  /** Selos técnicos a partir de MediaStreams: ['4K', 'HDR', '5.1', 'CC'] */
  function getTechBadges(item) {
    const streams = (item && item.MediaStreams) || [];
    const badges = [];
    const video = streams.find(function (s) { return s.Type === 'Video'; });
    const audio = streams.filter(function (s) { return s.Type === 'Audio'; });
    const hasSubtitle = streams.some(function (s) { return s.Type === 'Subtitle'; });

    if (video && video.Width >= 3800) {
      badges.push('4K');
    }
    if (video && video.VideoRange === 'HDR') {
      badges.push('HDR');
    }
    if (audio.some(function (s) { return s.Channels >= 6; })) {
      badges.push('5.1');
    }
    if (hasSubtitle) {
      badges.push('CC');
    }
    return badges;
  }

  /** Origem do título: servidor Jellyfin ou Radar externo. */
  function getSourceInfo(item) {
    const source = (item && item._source) || 'server';
    if (source === 'server') {
      return { key: 'server', label: 'No Servidor', isExternal: false };
    }
    const provider = source === 'anilist' ? 'AniList' : 'TMDB';
    return { key: source, label: 'No Radar • ' + provider, isExternal: true };
  }

  function getTypeLabel(item) {
    if (!item) {
      return '';
    }
    if (item._isAnime) {
      return item.Type === 'Movie' ? 'Filme de anime' : 'Anime';
    }
    switch (item.Type) {
      case 'Movie': return 'Filme';
      case 'Series': return 'Série';
      case 'Season': return 'Temporada';
      case 'Episode': return 'Episódio';
      case 'BoxSet': return 'Coleção';
      case 'Playlist': return 'Playlist';
      default: return item.Type || '';
    }
  }

  /** "Filme · Drama · Ação" (tipo + até 2 gêneros). */
  function getMetaLine(item) {
    if (!item) {
      return '';
    }
    return [getTypeLabel(item)].concat((item.Genres || []).slice(0, 2)).join(' · ');
  }

  /** Progresso de reprodução 0..1 */
  function getProgress(item) {
    const runtime = item && item.RunTimeTicks;
    const position = item && item.UserData && item.UserData.PlaybackPositionTicks;
    if (!runtime || !position) {
      return 0;
    }
    return Math.max(0, Math.min(1, position / runtime));
  }

  return {
    setProvider: setProvider,
    getProvider: getProvider,
    describeSource: describeSource,
    signIn: signIn,
    getProfiles: getProfiles,
    authOptions: authOptions,
    loginWithPassword: loginWithPassword,
    quickConnectStart: quickConnectStart,
    quickConnectCheck: quickConnectCheck,
    quickConnectFinish: quickConnectFinish,
    getItems: getItems,
    getHomeSections: getHomeSections,
    getFeatured: getFeatured,
    getResume: getResume,
    getLibraries: getLibraries,
    getLibraryImage: getLibraryImage,
    getItem: getItem,
    getSeasons: getSeasons,
    getEpisodes: getEpisodes,
    getSimilar: getSimilar,
    getReleases: getReleases,
    getExtras: getExtras,
    getPerson: getPerson,
    getPersonItems: getPersonItems,
    getMediaInfo: getMediaInfo,
    toggleFavorite: toggleFavorite,
    search: search,
    getImageSize: getImageSize,
    getImageUrl: getImageUrl,
    getPersonImageUrl: getPersonImageUrl,
    getPlaceholderUrl: getPlaceholderUrl,
    getImage: getImage,
    getPosterImage: getPosterImage,
    getWideImage: getWideImage,
    getBackdropImage: getBackdropImage,
    getLanguages: getLanguages,
    getCredits: getCredits,
    setPlayed: setPlayed,
    getStreamUrl: getStreamUrl,
    getAdjacentEpisodes: getAdjacentEpisodes,
    reportProgress: reportProgress,
    getTechBadges: getTechBadges,
    getSourceInfo: getSourceInfo,
    getTypeLabel: getTypeLabel,
    getMetaLine: getMetaLine,
    getProgress: getProgress,
    hasFeature: hasFeature,
    setLike: setLike,
    getNextUp: getNextUp,
    getPlaylists: getPlaylists,
    getPlaylistItems: getPlaylistItems,
    createPlaylist: createPlaylist,
    addToPlaylist: addToPlaylist,
    removeFromPlaylist: removeFromPlaylist,
    getPlaylistsFor: getPlaylistsFor,
    getListSections: getListSections,
    getCollectionItems: getCollectionItems,
    getCollectionsFor: getCollectionsFor,
    getPlaybackInfo: getPlaybackInfo,
    getSegments: getSegments,
    browse: browse,
    getGenres: getGenres,
    surprise: surprise,
    getLogoUrl: getLogoUrl,
    getTrickplay: getTrickplay,
    getChapterImageUrl: getChapterImageUrl,
    getSubtitleUrl: getSubtitleUrl,
    describeStream: describeStream,
    isTextSubtitle: isTextSubtitle
  };
})();

/* ==========================================================================
   jellyfin.js — Provider do servidor Jellyfin real (App.JellyfinProvider)
   Mesma interface do App.MockProvider (ver 03-ARCHITECTURE.md §10.2): trocar
   de provider não muda nenhuma tela.

   Configuração (localStorage 'app.servers' = { active, list: [cfg] } — D-107):
     cfg = { url, serverName, version, serverId, userId,
             sessions: { <userId>: { token, name, imageTag, hasPassword } } }
     ← um token por perfil; senha nunca é guardada

   API (estática):
     App.JellyfinProvider.connect(url, usuario?, senha) → Promise<{ config, user|null }>
     App.JellyfinProvider.loadConfig() / saveConfig(cfg) / clearConfig()
     App.JellyfinProvider.listServers() / activate(id) / forget(id)
     App.JellyfinProvider.create(config) → provider

   Acesso (8A): provider.login(usuario, senha), Quick Connect
   (qcStart → qcCheck → qcFinish), signIn valida o token salvo (/Users/Me) e,
   sem sessão válida num perfil com senha, rejeita com err.code 'needs-login'.

   Compatibilidade de rotas: tenta a rota nova (10.9+: /Items?userId=,
   /UserItems/Resume...) e, se vier 404, a antiga (/Users/{id}/Items...).
   ========================================================================== */
window.App = window.App || {};

window.App.JellyfinProvider = (function () {
  'use strict';

  const STORAGE_KEY = 'server';   // → localStorage 'app.server' (7a; migrado para 'app.servers')
  const SERVERS_KEY = 'servers';  // → localStorage 'app.servers' (8A: vários servidores)
  const DEVICE_KEY = 'deviceId';  // → localStorage 'app.deviceId'
  const CLIENT = 'TV Pianco'; // ASCII: vai no cabeçalho HTTP de autorização
  const TIMEOUT_MS = 10000;
  const NEW_DAYS = 14;            // filme adicionado há menos de 14 dias → selo "Novo"

  const LIST_FIELDS = 'Overview,Genres,Tags,ProviderIds,DateCreated,ChildCount,Studios,PrimaryImageAspectRatio';
  const EPISODE_FIELDS = 'Overview,MediaStreams,MediaSources,Path,Genres';

  // Bibliotecas de vídeo exibidas no menu/Home (sem CollectionType = biblioteca mista).
  // Fora: music, books, photos, playlists, livetv, folders, trailers…
  // boxsets (Coleções) entra desde a 8B (D-119): catálogo de coleções.
  const VIDEO_COLLECTIONS = { movies: true, tvshows: true, homevideos: true, musicvideos: true, mixed: true, boxsets: true };

  // Tipos de item por biblioteca (modo catálogo)
  const LIBRARY_TYPES = {
    movies: 'Movie',
    tvshows: 'Series',
    boxsets: 'BoxSet',
    homevideos: 'Video,Movie',
    musicvideos: 'MusicVideo'
  };

  const PALETTE = ['#2C3E50', '#5B2333', '#1E4D5C', '#7A5A1E', '#3D2B6B', '#24485A', '#6B2E1F', '#2F7A5A'];

  // Classificações estrangeiras → ClassInd aproximada
  const RATING_MAP = {
    'G': 'L', 'TV-Y': 'L', 'TV-Y7': 'L', 'TV-G': 'L', 'LIVRE': 'L', 'AL': 'L',
    'PG': '10', 'TV-PG': '10',
    'PG-13': '12',
    'TV-14': '14',
    'R': '16',
    'NC-17': '18', 'TV-MA': '18'
  };

  function U() { return window.App.Utils; }

  /* ----------------------------- Utilidades ---------------------------- */

  function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function deviceId() {
    let id = U().storage.get(DEVICE_KEY, null);
    if (!id) {
      id = 'tv-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      U().storage.set(DEVICE_KEY, id);
    }
    return id;
  }

  /**
   * DeviceId próprio de um perfil (D-114): o Jellyfin mantém UMA sessão por
   * DeviceId — entrar com outro usuário no mesmo DeviceId derruba o token do
   * anterior. Cada login ganha "<aparelho>-<sufixo>", guardado na sessão.
   */
  function newDeviceId() {
    return deviceId() + '-' + Math.random().toString(36).slice(2, 8);
  }

  /** auth: null | token (string) | { token, deviceId } */
  function authHeader(auth) {
    const token = auth && typeof auth === 'object' ? auth.token : auth;
    const dev = auth && typeof auth === 'object' && auth.deviceId ? auth.deviceId : deviceId();
    let value = 'MediaBrowser Client="' + CLIENT + '", Device="' + (U().isTizen() ? 'Samsung TV' : 'Navegador') +
      '", DeviceId="' + dev + '", Version="' + window.App.VERSION + '"';
    if (token) {
      value += ', Token="' + token + '"';
    }
    return value;
  }

  function normalizeUrl(raw) {
    let url = String(raw || '').trim();
    if (!url) {
      return '';
    }
    if (!/^https?:\/\//i.test(url)) {
      url = 'http://' + url;
    }
    return url.replace(/\/+$/, '');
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

  /** Promise com prazo (sem AbortController: a resposta tardia é ignorada). */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      const timer = setTimeout(function () {
        reject(new Error('Tempo esgotado ao falar com o servidor'));
      }, ms);
      promise.then(function (value) {
        clearTimeout(timer);
        resolve(value);
      }, function (err) {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
  }

  /** token: null | string | { token, deviceId } (sessão de um perfil). */
  function request(base, token, method, path, params, body) {
    const auth = authHeader(token);
    const options = {
      method: method,
      headers: {
        'Accept': 'application/json',
        'Authorization': auth,           // Jellyfin 10.8+
        'X-Emby-Authorization': auth     // servidores mais antigos
      }
    };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const call = fetch(base + path + toQuery(params), options).catch(function () {
      throw httpError(0, 'Servidor inacessível — confira o endereço e a rede');
    });
    return withTimeout(call, TIMEOUT_MS).then(function (res) {
      if (res.status === 401) {
        throw httpError(401, 'Usuário ou senha incorretos (ou sessão expirada)');
      }
      if (!res.ok) {
        throw httpError(res.status, 'O servidor respondeu ' + res.status);
      }
      const type = res.headers.get('content-type') || '';
      return type.indexOf('json') >= 0 ? res.json() : null;
    });
  }

  /** "10.9.11" ≥ "10.9"? (partes numéricas; texto extra é ignorado) */
  function versionAtLeast(version, min) {
    const a = String(version || '').split('.');
    const b = String(min).split('.');
    for (let i = 0; i < b.length; i++) {
      const x = parseInt(a[i], 10) || 0;
      const y = parseInt(b[i], 10) || 0;
      if (x !== y) {
        return x > y;
      }
    }
    return true;
  }

  /** Erro "este perfil precisa entrar" (a tela abre o App.LoginModal). */
  function needsLogin(profile, message) {
    const err = new Error(message || 'Entre com a senha ou o Quick Connect');
    err.code = 'needs-login';
    err.profile = profile;
    return err;
  }

  /** Guarda o token devolvido por AuthenticateByName / AuthenticateWithQuickConnect. */
  function addSession(cfg, auth, devId) {
    const u = auth.User || {};
    cfg.sessions[u.Id] = {
      token: auth.AccessToken,
      deviceId: devId || null,
      name: u.Name,
      imageTag: u.PrimaryImageTag || null,
      hasPassword: !!u.HasPassword
    };
    cfg.userId = u.Id;
    return u;
  }

  /* -------------------------- Configuração salva -------------------------
     localStorage 'app.servers' = { active: <id>, list: [cfg, …] } — D-107.
     id do servidor = ServerId de /System/Info/Public (o mesmo servidor por
     dois endereços vira uma entrada só). 'app.server' antigo é migrado. */

  function idOf(cfg) {
    return cfg.serverId || cfg.url;
  }

  function readStore() {
    let store = U().storage.get(SERVERS_KEY, null);
    if (store && Array.isArray(store.list)) {
      return store;
    }
    store = { active: null, list: [] };
    const legacy = U().storage.get(STORAGE_KEY, null);
    if (legacy && legacy.url) {
      legacy.sessions = legacy.sessions || {};
      store.list.push(legacy);
      store.active = idOf(legacy);
      U().storage.set(SERVERS_KEY, store);
      U().storage.remove(STORAGE_KEY);
    }
    return store;
  }

  function findServer(store, id) {
    return store.list.filter(function (s) { return idOf(s) === id; })[0] || null;
  }

  /** Configuração do servidor ativo (mesmo formato da 7a) ou null. */
  function loadConfig() {
    const store = readStore();
    const cfg = findServer(store, store.active);
    if (!cfg || !cfg.url) {
      return null;
    }
    cfg.sessions = cfg.sessions || {};
    return cfg;
  }

  /** Grava (insere ou substitui) e torna ativo. */
  function saveConfig(cfg) {
    const store = readStore();
    const id = idOf(cfg);
    store.list = store.list.filter(function (s) { return idOf(s) !== id && s.url !== cfg.url; });
    store.list.push(cfg);
    store.active = id;
    U().storage.set(SERVERS_KEY, store);
  }

  /** Servidores salvos (para Ajustes › Servidor Jellyfin), ativo primeiro. */
  function listServers() {
    const store = readStore();
    return store.list.map(function (s) {
      return {
        id: idOf(s),
        url: s.url,
        serverName: s.serverName || 'Jellyfin',
        version: s.version || '',
        profiles: Object.keys(s.sessions || {}).map(function (k) { return s.sessions[k].name; }),
        active: idOf(s) === store.active
      };
    }).sort(function (a, b) { return (b.active ? 1 : 0) - (a.active ? 1 : 0); });
  }

  /** Torna ativo um servidor salvo; devolve a configuração dele. */
  function activate(id) {
    const store = readStore();
    const cfg = findServer(store, id);
    if (!cfg) {
      return null;
    }
    store.active = id;
    U().storage.set(SERVERS_KEY, store);
    return cfg;
  }

  /**
   * Esquece um servidor: encerra as sessões dele no servidor (POST /Sessions/Logout,
   * sem travar se falhar) e o remove da lista. Devolve a nova config ativa ou null.
   */
  function forget(id) {
    const store = readStore();
    const cfg = findServer(store, id);
    if (!cfg) {
      return Promise.resolve(loadConfig());
    }
    const logouts = Object.keys(cfg.sessions || {}).map(function (uid) {
      return request(cfg.url, cfg.sessions[uid], 'POST', '/Sessions/Logout').then(null, function () { return null; });
    });
    store.list = store.list.filter(function (s) { return idOf(s) !== id; });
    if (store.active === id) {
      store.active = store.list.length ? idOf(store.list[0]) : null;
    }
    U().storage.set(SERVERS_KEY, store);
    return Promise.all(logouts).then(function () { return loadConfig(); });
  }

  /** Compatibilidade: esquece o servidor ativo. */
  function clearConfig() {
    const cfg = loadConfig();
    return cfg ? forget(idOf(cfg)) : Promise.resolve(null);
  }

  /**
   * Testa o servidor (/System/Info/Public) e o salva como ativo. Com usuário,
   * entra também (AuthenticateByName); sem usuário, só registra o servidor —
   * os perfis entram depois por "Adicionar perfil" (contas ocultas, Quick Connect).
   * O mesmo servidor por outro endereço reaproveita as sessões (mesmo ServerId).
   */
  function connect(rawUrl, username, password) {
    const base = normalizeUrl(rawUrl);
    if (!base) {
      return Promise.reject(new Error('Informe o endereço do servidor'));
    }
    let cfg = null;
    const devId = newDeviceId();
    return request(base, null, 'GET', '/System/Info/Public').then(function (data) {
      const info = data || {};
      const store = readStore();
      const previous = findServer(store, info.Id || base) ||
        store.list.filter(function (s) { return s.url === base; })[0];
      cfg = previous || { sessions: {} };
      cfg.url = base;
      cfg.serverName = info.ServerName || 'Jellyfin';
      cfg.version = info.Version || '';
      cfg.serverId = info.Id || '';
      cfg.sessions = cfg.sessions || {};
      if (!username) {
        return null;
      }
      return request(base, { token: null, deviceId: devId }, 'POST', '/Users/AuthenticateByName', null, {
        Username: username,
        Pw: password || ''
      });
    }).then(function (auth) {
      const user = auth ? addSession(cfg, auth, devId) : null;
      saveConfig(cfg);
      return { config: cfg, user: user };
    });
  }

  /* ------------------------------ Provider ------------------------------- */

  function create(config) {
    const cfg = config;
    const base = cfg.url;
    const started = {}; // itens com sessão de reprodução aberta (/Sessions/Playing)

    function currentUserId() {
      return cfg.userId;
    }

    function token() {
      const s = cfg.sessions[cfg.userId];
      return s ? s.token : null;
    }

    /** DeviceId da sessão do perfil atual (sessões da 7a não têm: usa o do aparelho). */
    function sessionDeviceId() {
      const s = cfg.sessions[cfg.userId];
      return s && s.deviceId ? s.deviceId : deviceId();
    }

    function api(method, path, params, body) {
      return request(base, { token: token(), deviceId: sessionDeviceId() }, method, path, params, body);
    }

    /** Rota nova (10.9+) com recuo para a antiga em 404. */
    function apiCompat(method, newPath, newParams, oldPath, oldParams, body) {
      return api(method, newPath, newParams, body).catch(function (err) {
        if (err.status === 404) {
          return api(method, oldPath, oldParams, body);
        }
        throw err;
      });
    }

    /* --------------------------- Mapeamento --------------------------- */

    function normRating(rating) {
      if (!rating) {
        return null;
      }
      const v = String(rating).toUpperCase().replace(/^BR-/, '').trim();
      if (RATING_MAP[v]) {
        return RATING_MAP[v];
      }
      return /^(L|10|12|14|16|18)$/.test(v) ? v : null;
    }

    /** Anime não existe no Jellyfin: heurística por gênero/tag contendo "anime" (D-60). */
    function isAnime(it) {
      return (it.Genres || []).concat(it.Tags || []).some(function (w) { return /anime/i.test(w); });
    }

    function isRecent(it) {
      if (!it.DateCreated) {
        return false;
      }
      return Date.now() - new Date(it.DateCreated).getTime() < NEW_DAYS * 86400000;
    }

    function mapItem(it) {
      if (!it) {
        return it;
      }
      it.OfficialRating = normRating(it.OfficialRating);
      it.Genres = it.Genres || [];
      it.People = it.People || [];
      it.MediaStreams = it.MediaStreams || [];
      it.ImageTags = it.ImageTags || {};
      it.BackdropImageTags = it.BackdropImageTags || [];
      it.UserData = it.UserData || {};
      it.UserData.PlaybackPositionTicks = it.UserData.PlaybackPositionTicks || 0;
      it.UserData.PlayedPercentage = it.UserData.PlayedPercentage || 0;
      it._source = 'server';
      it._isAnime = isAnime(it);
      it._badge = it.Type === 'Movie' && isRecent(it) ? 'Novo' : null;
      it._highlight = null;
      // Cor do placeholder (mesmo campo usado pelo mock)
      it._mock = { color: PALETTE[hashStr(it.SeriesId || it.Id) % PALETTE.length], seed: it.Id, images: {} };
      return it;
    }

    function mapList(res) {
      const list = res && res.Items ? res.Items : (Array.isArray(res) ? res : []);
      return list.map(mapItem);
    }

    function matchFilter(it, filter) {
      switch (filter) {
        case 'movies': return it.Type === 'Movie' && !it._isAnime;
        case 'series': return it.Type === 'Series' && !it._isAnime;
        case 'anime': return it._isAnime;
        case 'mylist': return !!it.UserData.IsFavorite;
        default: return true;
      }
    }

    function typesFor(filter) {
      if (filter === 'movies') {
        return 'Movie';
      }
      if (filter === 'series') {
        return 'Series';
      }
      return 'Movie,Series';
    }

    /* ----------------------------- Consultas ---------------------------- */

    function items(params) {
      const uid = currentUserId();
      const p = U().extend({ Recursive: true, Fields: LIST_FIELDS }, params);
      return apiCompat('GET', '/Items', U().extend({ userId: uid }, p), '/Users/' + uid + '/Items', p).then(mapList);
    }

    function itemById(id) {
      const uid = currentUserId();
      return apiCompat('GET', '/Items/' + id, { userId: uid }, '/Users/' + uid + '/Items/' + id, null).then(mapItem);
    }

    function resumeRaw(parentId) {
      const uid = currentUserId();
      const p = { Limit: 16, Fields: LIST_FIELDS + ',MediaStreams', MediaTypes: 'Video', ParentId: parentId || undefined };
      return apiCompat('GET', '/UserItems/Resume', U().extend({ userId: uid }, p), '/Users/' + uid + '/Items/Resume', p).then(mapList);
    }

    function soft(promise) {
      return promise.then(function (v) { return v; }, function () { return []; });
    }

    /* ------------------------------ Radar ------------------------------ */

    let libIndex = null; // { at, promise } — biblioteca inteira só com ProviderIds (5 min)

    /** Índice da biblioteca para separar "No Servidor" × "Radar" (App.Radar.buildIndex). */
    function libraryIndex() {
      if (libIndex && Date.now() - libIndex.at < 5 * 60 * 1000) {
        return libIndex.promise;
      }
      const promise = items({
        IncludeItemTypes: 'Movie,Series', Fields: 'ProviderIds,OriginalTitle', EnableImages: false, Limit: 5000
      }).then(function (list) {
        return window.App.Radar.buildIndex(list);
      });
      libIndex = { at: Date.now(), promise: promise };
      promise.then(null, function () { libIndex = null; });
      return promise;
    }

    function radarTitles(filter) {
      if (!window.App.Radar) {
        return Promise.resolve([]);
      }
      return soft(libraryIndex().then(function (index) {
        return window.App.Radar.getTitles(index, filter);
      }));
    }

    function radarCalendar() {
      if (!window.App.Radar) {
        return Promise.resolve([]);
      }
      return soft(libraryIndex().then(function (index) {
        return window.App.Radar.getCalendar(index);
      }));
    }

    /* ------------------------- Perfis e acesso ------------------------ */

    /** Foto do usuário: /UserImage (10.9+) ou /Users/{id}/Images/Primary (antigas). */
    function userImageUrl(userId, tag) {
      if (!tag) {
        return null;
      }
      return versionAtLeast(cfg.version, '10.9')
        ? base + '/UserImage' + toQuery({ userId: userId, tag: tag, maxWidth: 300 })
        : base + '/Users/' + userId + '/Images/Primary' + toQuery({ tag: tag, maxWidth: 300 });
    }

    /**
     * UserDto → perfil do app. _hasSession: há token salvo neste aparelho;
     * _needsLogin: tem senha e não há sessão (a tela mostra o cadeado).
     */
    function mapProfile(u) {
      const hasSession = !!(cfg.sessions[u.Id] && cfg.sessions[u.Id].token);
      return {
        Id: u.Id,
        Name: u.Name,
        PrimaryImageTag: u.PrimaryImageTag || null,
        HasPassword: !!u.HasPassword,
        _hasSession: hasSession,
        _needsLogin: !!u.HasPassword && !hasSession,
        _avatar: {
          initials: window.App.UI.initialsOf(u.Name),
          color: PALETTE[hashStr(u.Id) % PALETTE.length],
          imageUrl: userImageUrl(u.Id, u.PrimaryImageTag)
        }
      };
    }

    /** /Users/Public + perfis com sessão salva (contas ocultas entram por "Adicionar perfil"). */
    function getProfiles() {
      return request(base, null, 'GET', '/Users/Public').then(function (users) {
        const list = (users || []).slice();
        Object.keys(cfg.sessions).forEach(function (id) {
          if (!list.some(function (u) { return u.Id === id; })) {
            const s = cfg.sessions[id];
            list.push({ Id: id, Name: s.name, PrimaryImageTag: s.imageTag || null, HasPassword: !!s.hasPassword });
          }
        });
        return list.map(mapProfile);
      });
    }

    /** Token salvo ainda vale? /Users/Me (10.9+) com recuo para /Users/{id}. */
    function checkToken(userId, sess) {
      return request(base, sess, 'GET', '/Users/Me').then(null, function (err) {
        if (err.status === 404 || err.status === 400) {
          return request(base, sess, 'GET', '/Users/' + userId);
        }
        throw err;
      });
    }

    /**
     * Entra no perfil: sessão salva (validada) → pronto; sem sessão e sem senha →
     * tenta senha vazia; senão rejeita com 'needs-login' (a tela abre o LoginModal).
     */
    function signIn(profile) {
      const s = cfg.sessions[profile.Id];
      if (s && s.token) {
        return checkToken(profile.Id, s).then(function (user) {
          if (user && user.Id) {
            s.name = user.Name;
            s.imageTag = user.PrimaryImageTag || null;
            s.hasPassword = !!user.HasPassword;
          }
          cfg.userId = profile.Id;
          saveConfig(cfg);
          return true;
        }, function (err) {
          if (err.status === 401) {
            // Token revogado: o perfil continua na lista (com cadeado); só o token sai
            s.token = null;
            saveConfig(cfg);
            throw needsLogin(profile, 'A sessão de ' + profile.Name + ' expirou: entre de novo');
          }
          throw err;
        });
      }
      if (profile.HasPassword) {
        return Promise.reject(needsLogin(profile));
      }
      return login(profile.Name, '').then(function () {
        return true;
      }, function (err) {
        throw err.status === 401 ? needsLogin(profile) : err;
      });
    }

    /** Usuário + senha → sessão salva; devolve o perfil (mesmo formato de getProfiles). */
    function login(username, password) {
      if (!username) {
        return Promise.reject(new Error('Informe o usuário'));
      }
      const devId = newDeviceId();
      return request(base, { token: null, deviceId: devId }, 'POST', '/Users/AuthenticateByName', null, { Username: username, Pw: password || '' })
        .then(function (auth) {
          const user = addSession(cfg, auth, devId);
          saveConfig(cfg);
          return mapProfile(user);
        });
    }

    /** O servidor aceita Quick Connect? true/false (null = não deu para saber). */
    function authOptions() {
      return request(base, null, 'GET', '/QuickConnect/Enabled').then(function (on) {
        return { quickConnect: on === true, password: true };
      }, function () {
        return { quickConnect: null, password: true };
      });
    }

    /** Pede um código: POST /QuickConnect/Initiate (10.8+; 10.7 usava GET). */
    function qcStart() {
      // O token sai para o DeviceId do Initiate: um novo por código (D-114)
      const dev = { token: null, deviceId: newDeviceId() };
      return request(base, dev, 'POST', '/QuickConnect/Initiate').then(null, function (err) {
        if (err.status === 404 || err.status === 405) {
          return request(base, dev, 'GET', '/QuickConnect/Initiate');
        }
        throw err;
      }).then(function (r) {
        qcDevices[r.Secret] = dev.deviceId;
        return { secret: r.Secret, code: r.Code };
      }, function (err) {
        if (err.status === 401 || err.status === 403) {
          throw new Error('O Quick Connect está desligado neste servidor');
        }
        throw err;
      });
    }

    const qcDevices = {}; // secret → DeviceId usado no Initiate

    /** Já foi aprovado? 404 = código expirado/desconhecido (err.code 'expired'). */
    function qcCheck(secret) {
      return request(base, { token: null, deviceId: qcDevices[secret] }, 'GET', '/QuickConnect/Connect', { secret: secret }).then(function (r) {
        return { authenticated: !!(r && r.Authenticated) };
      }, function (err) {
        if (err.status === 404) {
          const e = new Error('O código expirou');
          e.code = 'expired';
          throw e;
        }
        throw err;
      });
    }

    /** Código aprovado → token. Entra como QUEM aprovou (pode ser outro usuário). */
    function qcFinish(secret) {
      const devId = qcDevices[secret] || newDeviceId();
      return request(base, { token: null, deviceId: devId }, 'POST', '/Users/AuthenticateWithQuickConnect', null, { Secret: secret })
        .then(function (auth) {
          delete qcDevices[secret];
          const user = addSession(cfg, auth, devId);
          saveConfig(cfg);
          return mapProfile(user);
        });
    }

    function getItems(userId, query) {
      const q = query || {};
      const params = {
        IncludeItemTypes: (q.types || ['Movie', 'Series']).join(','),
        SortBy: q.sortBy === 'CommunityRating' ? 'CommunityRating' : (q.sortBy === 'Name' ? 'SortName' : 'PremiereDate'),
        SortOrder: q.sortBy === 'Name' ? 'Ascending' : 'Descending',
        StartIndex: q.startIndex || 0,
        Limit: q.limit || 100,
        IsFavorite: typeof q.isFavorite === 'boolean' ? q.isFavorite : undefined,
        Genres: q.genre || undefined
      };
      return items(params).then(function (list) {
        const filtered = typeof q.isAnime === 'boolean'
          ? list.filter(function (it) { return it._isAnime === q.isAnime; })
          : list;
        return { Items: filtered, TotalRecordCount: filtered.length };
      });
    }

    /* --------------------------- Descoberta (8D) --------------------------- */

    const BROWSE_SORT = {
      name: { SortBy: 'SortName', SortOrder: 'Ascending' },
      added: { SortBy: 'DateCreated,SortName', SortOrder: 'Descending' },
      premiere: { SortBy: 'PremiereDate,ProductionYear,SortName', SortOrder: 'Descending' },
      rating: { SortBy: 'CommunityRating,SortName', SortOrder: 'Descending' },
      random: { SortBy: 'Random', SortOrder: 'Ascending' }
    };

    // Escopo do Explorar: { library } (biblioteca do menu) ou { parentId, types }
    function scopeParent(q) {
      return q.parentId || (q.library && q.library.Id) || undefined;
    }
    function scopeTypes(q) {
      return q.types || (q.library ? libraryTypes(q.library) : 'Movie,Series');
    }

    /**
     * Explorar: q = { library | parentId, types, genre, sort ('name'|'added'|'premiere'|'rating'|'random'),
     *                 show ('all'|'unplayed'|'favorites'), startIndex, limit } → { items, total }
     */
    function browse(q) {
      const uid = currentUserId();
      const p = U().extend({
        Recursive: true,
        Fields: LIST_FIELDS,
        EnableTotalRecordCount: true,
        ParentId: scopeParent(q),
        IncludeItemTypes: scopeTypes(q),
        Genres: q.genre || undefined,
        IsPlayed: q.show === 'unplayed' ? false : undefined,
        IsFavorite: q.show === 'favorites' ? true : undefined,
        StartIndex: q.startIndex || 0,
        Limit: q.limit || 60
      }, BROWSE_SORT[q.sort] || BROWSE_SORT.name);
      return apiCompat('GET', '/Items', U().extend({ userId: uid }, p), '/Users/' + uid + '/Items', p).then(function (res) {
        const list = mapList(res);
        return { items: list, total: res && typeof res.TotalRecordCount === 'number' ? res.TotalRecordCount : list.length };
      });
    }

    /** Gêneros de uma biblioteca/tipo → [{ Id, Name, Type:'Genre', ImageTags }] (ordem alfabética). */
    function getGenres(q) {
      const o = q || {};
      return api('GET', '/Genres', {
        userId: currentUserId(),
        ParentId: scopeParent(o),
        IncludeItemTypes: scopeTypes(o),
        SortBy: 'SortName',
        SortOrder: 'Ascending',
        Recursive: true,
        EnableTotalRecordCount: false
      }).then(function (res) {
        return ((res && res.Items) || []).map(function (g) {
          return {
            Id: g.Id,
            Name: g.Name,
            Type: 'Genre',
            ImageTags: g.ImageTags || {},
            _source: 'server',
            _mock: { color: PALETTE[hashStr(g.Name || g.Id) % PALETTE.length], seed: g.Id, images: {} }
          };
        });
      });
    }

    /** "Me surpreenda": um título aleatório ainda não visto (senão, qualquer um) → item | null. */
    function surprise(q) {
      const base = U().extend(q || {}, { sort: 'random', startIndex: 0, limit: 1 });
      return browse(U().extend(base, { show: 'unplayed' })).then(function (r) {
        return r.items.length ? r.items[0] : browse(U().extend(base, { show: 'all' })).then(function (all) {
          return all.items[0] || null;
        });
      });
    }

    /* --------------------------- Bibliotecas --------------------------- */

    let libCache = null; // { user, at, promise } — 5 min

    function isVideoLibrary(view) {
      const type = String(view.CollectionType || 'mixed').toLowerCase();
      return !!VIDEO_COLLECTIONS[type];
    }

    function mapLibrary(view) {
      return {
        Id: view.Id,
        Name: view.Name,
        CollectionType: view.CollectionType ? String(view.CollectionType).toLowerCase() : 'mixed',
        Type: 'CollectionFolder',
        ImageTags: view.ImageTags || {},
        PrimaryImageAspectRatio: view.PrimaryImageAspectRatio || null,
        _source: 'server',
        _mock: { color: PALETTE[hashStr(view.Id) % PALETTE.length], seed: view.Id, images: {} }
      };
    }

    /** Bibliotecas (visões) do usuário: /UserViews (10.9+) com recuo para /Users/{id}/Views. */
    function getLibraries() {
      const uid = currentUserId();
      if (libCache && libCache.user === uid && Date.now() - libCache.at < 5 * 60 * 1000) {
        return libCache.promise;
      }
      const promise = apiCompat('GET', '/UserViews', { userId: uid }, '/Users/' + uid + '/Views', null).then(function (res) {
        const list = res && res.Items ? res.Items : (Array.isArray(res) ? res : []);
        return list.filter(isVideoLibrary).map(mapLibrary);
      });
      libCache = { user: uid, at: Date.now(), promise: promise };
      promise.then(null, function () { libCache = null; });
      return promise;
    }

    function libraryTypes(library) {
      return LIBRARY_TYPES[String((library && library.CollectionType) || '').toLowerCase()] || 'Movie,Series,Video';
    }

    /** Modo catálogo de UMA biblioteca: tudo filtrado pelo ParentId real. */
    function librarySections(library) {
      const parent = library.Id;
      const types = libraryTypes(library);
      const isShows = types === 'Series';
      if (types === 'BoxSet') {
        return collectionSections(parent);
      }
      return Promise.all([
        soft(resumeRaw(parent)),
        soft(items({ ParentId: parent, IncludeItemTypes: types, SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 24 })),
        isShows
          ? soft(items({ ParentId: parent, IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending', Limit: 24 }))
          : Promise.resolve([]),
        soft(items({ ParentId: parent, IncludeItemTypes: types, SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 24 })),
        soft(items({ ParentId: parent, IncludeItemTypes: types, IsFavorite: true, Limit: 40 })),
        soft(items({ ParentId: parent, IncludeItemTypes: types, SortBy: 'SortName', SortOrder: 'Ascending', Limit: 120 })),
        isShows ? soft(getNextUp({ parentId: parent })) : Promise.resolve([])
      ]).then(function (r) {
        return [
          { id: 'resume', title: 'Continuar Assistindo', layout: 'resume', items: r[0] },
          { id: 'next-up', title: 'Próximos Episódios', layout: 'resume', items: withoutResumed(r[6], r[0]) },
          { id: 'lib-recent', title: 'Adicionados Recentemente', layout: 'poster', items: r[1] },
          { id: 'lib-new-episodes', title: 'Com Episódios Novos', layout: 'poster', items: r[2] },
          { id: 'lib-top', title: 'Mais Bem Avaliados', layout: 'poster', items: r[3].filter(function (it) { return it.CommunityRating; }) },
          { id: 'lib-favorites', title: 'Na Minha Lista', layout: 'poster', items: r[4] },
          { id: 'lib-all', title: 'De A a Z', layout: 'poster', items: r[5] }
        ].filter(function (s) { return s.items.length > 0; });
      });
    }

    /** Próximos episódios de séries que já não estão em Continuar Assistindo. */
    function withoutResumed(nextUp, resume) {
      const busy = {};
      resume.forEach(function (it) {
        busy[it.SeriesId || it.Id] = true;
      });
      return nextUp.filter(function (it) { return !busy[it.SeriesId]; });
    }

    /** Biblioteca de Coleções (BoxSets): recentes + todas de A a Z. */
    function collectionSections(parent) {
      return Promise.all([
        soft(items({ ParentId: parent, IncludeItemTypes: 'BoxSet', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 16 })),
        soft(items({ ParentId: parent, IncludeItemTypes: 'BoxSet', SortBy: 'SortName', SortOrder: 'Ascending', Limit: 200 }))
      ]).then(function (r) {
        return [
          { id: 'col-recent', title: 'Coleções Recentes', layout: 'poster', items: r[1].length > 8 ? r[0] : [] },
          { id: 'col-all', title: 'Todas as Coleções', layout: 'poster', items: r[1] }
        ].filter(function (s) { return s.items.length > 0; });
      });
    }

    function getHomeSections(userId, filter, library) {
      if (filter === 'library' && library) {
        return librarySections(library);
      }
      const f = filter || 'all';
      const types = typesFor(f);
      return Promise.all([
        soft(resumeRaw()),
        soft(items({ IncludeItemTypes: types, SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 24 })),
        soft(items({ IncludeItemTypes: 'Movie', SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 10, ImageTypes: 'Backdrop' })),
        soft(items({ IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending', Limit: 24 })),
        soft(items({ IncludeItemTypes: 'Movie', SortBy: 'Random', Limit: 24 })),
        soft(items({ IncludeItemTypes: 'Movie,Series', IsFavorite: true, Limit: 40 })),
        radarTitles(f),
        f === 'all' || f === 'series' ? soft(getNextUp({ limit: 24 })) : Promise.resolve([])
      ]).then(function (r) {
        const resume = r[0];
        const recent = r[1];
        const topMovies = r[2];
        const series = r[3];
        const movies = r[4];
        const favorites = r[5];
        const radar = r[6];
        const seen = {};
        const anime = recent.concat(series).filter(function (it) {
          if (!it._isAnime || seen[it.Id]) {
            return false;
          }
          seen[it.Id] = true;
          return true;
        });

        let sections;
        if (f === 'mylist') {
          sections = [
            { id: 'mylist', title: 'Minha Lista', layout: 'poster', items: favorites },
            { id: 'resume', title: 'Continuar Assistindo', layout: 'resume', items: resume },
            { id: 'radar', title: 'Na Minha Lista · No Radar', layout: 'editorial', items: radar }
          ];
        } else {
          sections = [
            { id: 'resume', title: 'Continuar Assistindo', layout: 'resume', items: resume },
            { id: 'next-up', title: 'Próximos Episódios', layout: 'resume', items: withoutResumed(r[7], resume) },
            { id: 'anime-season', title: 'Animes', layout: 'poster', items: anime },
            { id: 'cinema-night', title: 'Tenha uma Noite de Cinema', layout: 'editorial', items: topMovies.slice(0, 8) },
            { id: 'recent', title: 'Adicionados Recentemente', layout: 'poster', items: recent },
            { id: 'trending-series', title: 'Séries com Episódios Novos', layout: 'poster', items: series.filter(function (it) { return !it._isAnime; }) },
            { id: 'radar', title: 'Fora do Servidor · No Radar', layout: 'editorial', items: radar },
            { id: 'movies', title: 'Filmes', layout: 'poster', items: movies.filter(function (it) { return !it._isAnime; }) },
            { id: 'favorites', title: 'Minha Lista', layout: 'poster', items: favorites }
          ];
          sections.forEach(function (s) {
            if (s.id === 'radar') {
              return; // já filtrada pelo App.Radar
            }
            s.items = s.items.filter(function (it) {
              return it.Type === 'Episode' ? true : matchFilter(it, f);
            });
          });
        }
        return sections.filter(function (s) { return s.items.length > 0; });
      });
    }

    function getFeatured(userId, filter, library) {
      if (filter === 'library' && library) {
        if (libraryTypes(library) === 'BoxSet') {
          return Promise.resolve([]); // coleção não "toca": catálogo sem destaque
        }
        return items({ ParentId: library.Id, IncludeItemTypes: libraryTypes(library), SortBy: 'Random', Limit: 6, ImageTypes: 'Backdrop' });
      }
      const f = filter || 'all';
      return items({ IncludeItemTypes: typesFor(f), SortBy: 'Random', Limit: 12, ImageTypes: 'Backdrop' }).then(function (list) {
        return list.filter(function (it) { return matchFilter(it, f); }).slice(0, 6);
      });
    }

    function getResume(userId, filter, library) {
      return resumeRaw(filter === 'library' && library ? library.Id : null);
    }

    function getItem(userId, itemId) {
      return itemById(itemId);
    }

    function getSeasons(seriesId) {
      return api('GET', '/Shows/' + seriesId + '/Seasons', { userId: currentUserId() }).then(mapList);
    }

    function getEpisodes(seriesId, seasonId) {
      return api('GET', '/Shows/' + seriesId + '/Episodes', {
        userId: currentUserId(), seasonId: seasonId || undefined, Fields: EPISODE_FIELDS
      }).then(mapList);
    }

    /**
     * Relacionados: semelhantes do servidor + recomendações do TMDB (Radar) para
     * títulos com Id do TMDB — o que estiver na biblioteca vira o item do servidor.
     */
    function getSimilar(itemId, limit) {
      const max = limit || 12;
      const server = soft(api('GET', '/Items/' + itemId + '/Similar', { userId: currentUserId(), Limit: max, Fields: LIST_FIELDS }).then(mapList));
      const radar = window.App.Radar && window.App.Radar.hasTmdb()
        ? soft(Promise.all([itemById(itemId), libraryIndex()]).then(function (r) {
          return window.App.Radar.getRelatedFor(r[0], r[1]);
        }))
        : Promise.resolve([]);
      return Promise.all([server, radar]).then(function (r) {
        const seen = {};
        seen[itemId] = true;
        return r[0].concat(r[1]).filter(function (it) {
          if (seen[it.Id]) {
            return false;
          }
          seen[it.Id] = true;
          return true;
        }).slice(0, Math.max(max, 16));
      });
    }

    /** Trailers locais e conteúdo bônus (rotas 10.9+ com recuo para /Users/{id}/Items/...). */
    function getExtras(itemId) {
      const uid = currentUserId();
      function list(kind) {
        return soft(apiCompat('GET', '/Items/' + itemId + '/' + kind, { userId: uid },
          '/Users/' + uid + '/Items/' + itemId + '/' + kind, null).then(mapList));
      }
      return Promise.all([list('LocalTrailers'), list('SpecialFeatures')]).then(function (r) {
        return { trailers: r[0], extras: r[1] };
      });
    }

    /** Pessoa (ator/diretor) como item completo: biografia, nascimento, local, ProviderIds. */
    function getPerson(personId) {
      return itemById(personId);
    }

    function getPersonItems(personId) {
      return items({ PersonIds: personId, IncludeItemTypes: 'Movie,Series', SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 60 });
    }

    /* ---------------------------- Lançamentos --------------------------- */

    /** Data de estreia "pura" (o Jellyfin grava meia-noite UTC): usa só AAAA-MM-DD. */
    function dayOf(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
      return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    }

    function timeOf(iso) {
      if (!iso || /T00:00:00(\.0+)?Z?$/.test(iso)) {
        return '—';
      }
      return U().formatClock(new Date(iso));
    }

    function tagsFor(it) {
      if (it.Type === 'Movie') {
        return ['Streaming'];
      }
      const langs = window.App.Api.getLanguages(it);
      const tags = [];
      if (langs.audio.indexOf('Português') >= 0) {
        tags.push('Dub');
      }
      if (langs.subtitles.indexOf('Português') >= 0) {
        tags.push('Leg');
      }
      return tags;
    }

    function releaseEntry(it, today) {
      const day = dayOf(it.PremiereDate);
      const offset = day ? Math.round((day.getTime() - today.getTime()) / 86400000) : 0;
      const isEpisode = it.Type === 'Episode';
      const parent = isEpisode
        ? { Id: it.SeriesId, Name: it.SeriesName, Type: 'Series', Genres: it.Genres || [], _source: 'server', _isAnime: it._isAnime, _mock: it._mock, UserData: {} }
        : it;
      return {
        id: it.Id + '@' + (it.PremiereDate || ''),
        itemId: parent.Id,
        item: parent,
        episode: isEpisode ? it : null,
        episodeId: isEpisode ? it.Id : null,
        kind: isEpisode ? 'episode' : 'movie',
        episodeLabel: isEpisode ? U().formatEpisode(it) : null,
        episodeTitle: isEpisode ? it.Name : null,
        time: timeOf(it.PremiereDate),
        date: (day || today).toISOString(),
        dayOffset: offset,
        tags: tagsFor(it)
      };
    }

    function getReleases() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const yesterday = new Date(today.getTime() - 86400000);
      // Estreias são datas "puras" gravadas à meia-noite UTC: filtra pelos DIAS
      // locais de ontem e hoje expressos em UTC (não pela meia-noite local → UTC)
      const y = today.getFullYear();
      const mo = today.getMonth();
      const d = today.getDate();
      const minDay = new Date(Date.UTC(y, mo, d - 1, 0, 0, 0)).toISOString();
      const maxDay = new Date(Date.UTC(y, mo, d, 23, 59, 59)).toISOString();
      return Promise.all([
        soft(items({
          IncludeItemTypes: 'Episode,Movie', SortBy: 'PremiereDate', SortOrder: 'Ascending', Limit: 80,
          MinPremiereDate: minDay, MaxPremiereDate: maxDay, Fields: EPISODE_FIELDS
        })),
        soft(api('GET', '/Shows/Upcoming', { userId: currentUserId(), Limit: 30, Fields: EPISODE_FIELDS }).then(mapList)),
        radarCalendar()
      ]).then(function (r) {
        const groups = {
          today: { id: 'today', title: 'Hoje', date: today.toISOString(), items: [] },
          yesterday: { id: 'yesterday', title: 'Ontem', date: yesterday.toISOString(), items: [] },
          upcoming: { id: 'upcoming', title: 'Em Breve', date: null, items: [] }
        };
        const seen = {};
        const serverDay = {}; // título+dia já vindo do servidor: o Radar não repete
        function place(entry) {
          if (entry.item && entry.item._source === 'server') {
            serverDay[entry.itemId + '@' + entry.dayOffset] = true;
          }
          if (entry.dayOffset === 0) {
            groups.today.items.push(entry);
          } else if (entry.dayOffset === -1) {
            groups.yesterday.items.push(entry);
          } else if (entry.dayOffset > 0) {
            groups.upcoming.items.push(entry);
          }
        }
        r[0].concat(r[1]).forEach(function (it) {
          if (seen[it.Id]) {
            return;
          }
          seen[it.Id] = true;
          place(releaseEntry(it, today));
        });
        r[2].forEach(function (entry) {
          if (!serverDay[entry.itemId + '@' + entry.dayOffset]) {
            place(entry);
          }
        });
        // Ordem do dia: data, depois horário (sem horário "—" vai para o fim do dia)
        Object.keys(groups).forEach(function (k) {
          groups[k].items.sort(function (a, b) {
            return (a.date < b.date ? -1 : (a.date > b.date ? 1 : 0)) || (a.time < b.time ? -1 : (a.time > b.time ? 1 : 0));
          });
          groups[k].items = groups[k].items.slice(0, k === 'upcoming' ? 30 : 40);
        });
        return [groups.today, groups.yesterday, groups.upcoming];
      });
    }

    /* ------------------------------ Ações ------------------------------- */

    function userDataOf(res, fallback) {
      return res && typeof res.IsFavorite === 'boolean' ? res : fallback;
    }

    function toggleFavorite(userId, itemId) {
      const uid = currentUserId();
      return itemById(itemId).then(function (it) {
        const method = it.UserData.IsFavorite ? 'DELETE' : 'POST';
        const expected = U().extend(it.UserData, { IsFavorite: !it.UserData.IsFavorite });
        return apiCompat(method, '/UserFavoriteItems/' + itemId, { userId: uid }, '/Users/' + uid + '/FavoriteItems/' + itemId, null)
          .then(function (res) { return userDataOf(res, expected); });
      });
    }

    function setPlayed(userId, itemId, played) {
      const uid = currentUserId();
      const expected = { Played: !!played, PlayedPercentage: played ? 100 : 0, PlaybackPositionTicks: 0, IsFavorite: false };
      return apiCompat(played ? 'POST' : 'DELETE', '/UserPlayedItems/' + itemId, { userId: uid },
        '/Users/' + uid + '/PlayedItems/' + itemId, null)
        .then(function (res) { return userDataOf(res, expected); });
    }

    /* ------------------------- Organização (8B) ------------------------- */

    /**
     * Curtir (D-116): likes true = curtiu · null = sem avaliação. É separado da
     * Minha Lista (IsFavorite). Devolve UserData parcial — quem chama mescla.
     */
    function setLike(userId, itemId, likes) {
      const uid = currentUserId();
      const remove = likes === null || likes === undefined;
      const params = remove ? { userId: uid } : { userId: uid, likes: !!likes };
      const expected = { Likes: remove ? null : !!likes };
      return apiCompat(remove ? 'DELETE' : 'POST', '/UserItems/' + itemId + '/Rating', params,
        '/Users/' + uid + '/Items/' + itemId + '/Rating', remove ? null : { likes: !!likes })
        .then(function (res) { return userDataOf(res, expected); });
    }

    /** Próximo episódio de cada série em andamento (sem os já em "Continuar"). */
    function getNextUp(opts) {
      const o = opts || {};
      return api('GET', '/Shows/NextUp', {
        userId: currentUserId(),
        Limit: o.limit || 24,
        Fields: LIST_FIELDS + ',MediaStreams',
        ParentId: o.parentId || undefined,
        SeriesId: o.seriesId || undefined,
        EnableResumable: false,
        EnableRewatching: false
      }).then(mapList);
    }

    // Playlists de vídeo do usuário (as de música ficam de fora)
    function getPlaylists() {
      return items({
        IncludeItemTypes: 'Playlist', SortBy: 'SortName', SortOrder: 'Ascending', Limit: 100,
        Fields: 'ChildCount,DateCreated,PrimaryImageAspectRatio'
      }).then(function (list) {
        return list.filter(function (p) { return String(p.MediaType || '') !== 'Audio'; });
      });
    }

    /** Itens na ordem da playlist; cada um traz PlaylistItemId (para remover). */
    function getPlaylistItems(playlistId, light) {
      const p = light
        ? { userId: currentUserId(), EnableImages: false, EnableUserData: false, Limit: 500 }
        : { userId: currentUserId(), Fields: LIST_FIELDS + ',MediaStreams', Limit: 200 };
      return api('GET', '/Playlists/' + playlistId + '/Items', p).then(light ? function (res) {
        return res && res.Items ? res.Items : [];
      } : mapList);
    }

    /** Cria (já com os itens). Corpo JSON (10.8+); servidor que recusa → parâmetros de URL. */
    function createPlaylist(name, ids) {
      const uid = currentUserId();
      const list = ids || [];
      return api('POST', '/Playlists', null, { Name: name, Ids: list, UserId: uid, MediaType: 'Video' }).catch(function (err) {
        if (err.status === 400 || err.status === 415) {
          return api('POST', '/Playlists', { Name: name, Ids: list.join(','), UserId: uid, MediaType: 'Video' });
        }
        throw err;
      }).then(function (res) {
        return { Id: res && res.Id, Name: name };
      });
    }

    function addToPlaylist(playlistId, ids) {
      return api('POST', '/Playlists/' + playlistId + '/Items', { ids: ids.join(','), userId: currentUserId() });
    }

    function removeFromPlaylist(playlistId, entryIds) {
      return api('DELETE', '/Playlists/' + playlistId + '/Items', { entryIds: entryIds.join(',') });
    }

    /** Playlists × item: [{ playlist, entryId }] — entryId null = o item não está nela. */
    function getPlaylistsFor(itemId) {
      return getPlaylists().then(function (lists) {
        return Promise.all(lists.map(function (pl) {
          return getPlaylistItems(pl.Id, true).then(function (entries) {
            const hit = entries.find(function (e) { return e.Id === itemId; });
            return { playlist: pl, entryId: hit ? (hit.PlaylistItemId || hit.Id) : null };
          }, function () {
            return { playlist: pl, entryId: null };
          });
        }));
      });
    }

    /** Seções da tela Listas: Curtidos + uma fila por playlist (até 20). */
    function getListSections() {
      return Promise.all([
        soft(items({ Filters: 'Likes', IncludeItemTypes: 'Movie,Series,Episode', SortBy: 'SortName', SortOrder: 'Ascending', Limit: 60 })),
        soft(getPlaylists())
      ]).then(function (r) {
        return Promise.all(r[1].slice(0, 20).map(function (pl) {
          return soft(getPlaylistItems(pl.Id)).then(function (list) {
            return { id: 'pl-' + pl.Id, title: pl.Name, layout: 'poster', items: list, playlistId: pl.Id };
          });
        })).then(function (rows) {
          return [{ id: 'likes', title: 'Curtidos', layout: 'poster', items: r[0] }].concat(rows)
            .filter(function (s) { return s.items.length > 0; });
        });
      });
    }

    /* ---------------------------- Coleções ----------------------------- */

    /** Títulos de uma coleção (BoxSet), por data de estreia. */
    function getCollectionItems(collectionId) {
      return items({ ParentId: collectionId, Recursive: false, SortBy: 'PremiereDate,SortName', SortOrder: 'Ascending', Limit: 200 });
    }

    let boxIndex = null; // { user, at, promise } — itemId → [coleções] (10 min)

    /** Índice "item → coleções": lista as coleções e os Ids de cada uma, 4 por vez. */
    function collectionIndex() {
      const uid = currentUserId();
      if (boxIndex && boxIndex.user === uid && Date.now() - boxIndex.at < 10 * 60 * 1000) {
        return boxIndex.promise;
      }
      const map = {};
      const promise = items({ IncludeItemTypes: 'BoxSet', Fields: 'ChildCount', SortBy: 'SortName', Limit: 300 }).then(function (sets) {
        let chain = Promise.resolve();
        for (let i = 0; i < sets.length; i += 4) {
          (function (batch) {
            chain = chain.then(function () {
              return Promise.all(batch.map(function (set) {
                return soft(apiCompat('GET', '/Items', { userId: uid, ParentId: set.Id, EnableImages: false, EnableUserData: false, Limit: 500 },
                  '/Users/' + uid + '/Items', { ParentId: set.Id, EnableImages: false, EnableUserData: false, Limit: 500 })
                  .then(function (res) { return res && res.Items ? res.Items : []; }))
                  .then(function (children) {
                    children.forEach(function (c) {
                      (map[c.Id] = map[c.Id] || []).push(set);
                    });
                  });
              }));
            });
          })(sets.slice(i, i + 4));
        }
        return chain.then(function () { return map; });
      });
      boxIndex = { user: uid, at: Date.now(), promise: promise };
      promise.then(null, function () { boxIndex = null; });
      return promise;
    }

    /** Coleções que contêm o item (a de menos títulos primeiro: a mais específica). */
    function getCollectionsFor(itemId) {
      return collectionIndex().then(function (map) {
        return (map[itemId] || []).slice().sort(function (a, b) { return (a.ChildCount || 0) - (b.ChildCount || 0); });
      });
    }

    /** Busca: biblioteca (SearchTerm) + Radar (TMDB/AniList) — a tela separa por _source. */
    function search(userId, text) {
      const radar = window.App.Radar
        ? soft(libraryIndex().then(function (index) { return window.App.Radar.search(text, index); }))
        : Promise.resolve([]);
      return Promise.all([items({ SearchTerm: text, IncludeItemTypes: 'Movie,Series', Limit: 40 }), radar]).then(function (r) {
        return r[0].concat(r[1]);
      });
    }

    /* ----------------------------- Reprodução --------------------------- */

    /**
     * TV (AVPlay): HLS com transcodificação quando preciso (master.m3u8).
     * PC (<video>): arquivo original (static=true) — MKV/HEVC podem não tocar
     * no navegador; nesse caso o Player cai na simulação (D-62).
     */
    /**
     * URL do vídeo. opts (8C): { mediaSourceId, audioIndex, subtitleIndex, maxBitrate, playSessionId }.
     * TV (AVPlay): HLS — faixa de áudio escolhida, legenda queimada (Encode) e teto de bitrate.
     * PC (<video>): arquivo original (static); legenda de texto vai por <track> (getSubtitleUrl).
     */
    function getStreamUrl(item, opts) {
      const o = opts || {};
      // Jellyfin 12 só aceita "ApiKey" no HLS; versões antigas usam "api_key": manda os dois (D-77)
      const common = {
        api_key: token(), ApiKey: token(), MediaSourceId: o.mediaSourceId || item.Id, DeviceId: sessionDeviceId(),
        PlaySessionId: o.playSessionId || undefined
      };
      if (window.App.PlayerEngine && window.App.PlayerEngine.hasAvplay()) {
        const hasSub = typeof o.subtitleIndex === 'number' && o.subtitleIndex >= 0;
        return base + '/Videos/' + item.Id + '/master.m3u8' + toQuery(U().extend(common, {
          VideoCodec: 'h264,hevc', AudioCodec: 'aac,ac3,eac3', TranscodingMaxAudioChannels: 6, SegmentContainer: 'ts',
          AudioStreamIndex: typeof o.audioIndex === 'number' ? o.audioIndex : undefined,
          SubtitleStreamIndex: hasSub ? o.subtitleIndex : undefined,
          SubtitleMethod: hasSub ? 'Encode' : undefined,
          MaxStreamingBitrate: o.maxBitrate || undefined,
          VideoBitrate: o.maxBitrate ? Math.max(500000, o.maxBitrate - 384000) : undefined,
          AudioBitrate: o.maxBitrate ? 384000 : undefined
        }));
      }
      return base + '/Videos/' + item.Id + '/stream' + toQuery(U().extend(common, { static: true }));
    }

    /** Legenda de texto em WebVTT (para o <track> do PC). */
    function getSubtitleUrl(item, mediaSourceId, index) {
      return base + '/Videos/' + item.Id + '/' + (mediaSourceId || item.Id) + '/Subtitles/' + index + '/0/Stream.vtt' +
        toQuery({ api_key: token(), ApiKey: token() });
    }

    /* --------------------------- Player avançado (8C) --------------------------- */

    function mapSource(ms) {
      return {
        id: ms.Id,
        name: ms.Name || '',
        container: ms.Container || '',
        bitrate: ms.Bitrate || 0,
        size: ms.Size || 0,
        streams: ms.MediaStreams || [],
        defaultAudio: typeof ms.DefaultAudioStreamIndex === 'number' ? ms.DefaultAudioStreamIndex : null,
        defaultSubtitle: typeof ms.DefaultSubtitleStreamIndex === 'number' ? ms.DefaultSubtitleStreamIndex : -1,
        directPlay: !!ms.SupportsDirectPlay
      };
    }

    /**
     * PlaybackInfo: versões do arquivo (MediaSources) e as faixas padrão que o
     * servidor escolhe pelas preferências do usuário (idioma de áudio/legenda,
     * modo de legenda). → { playSessionId, sources: [...] }
     */
    function getPlaybackInfo(itemId, opts) {
      const o = opts || {};
      const uid = currentUserId();
      return api('POST', '/Items/' + itemId + '/PlaybackInfo', { userId: uid }, {
        UserId: uid,
        MaxStreamingBitrate: o.maxBitrate || undefined,
        MediaSourceId: o.mediaSourceId || undefined,
        EnableDirectPlay: true,
        EnableDirectStream: true,
        EnableTranscoding: true,
        AutoOpenLiveStream: false
      }).then(function (res) {
        return {
          playSessionId: (res && res.PlaySessionId) || null,
          sources: ((res && res.MediaSources) || []).map(mapSource)
        };
      });
    }

    /** Segmentos (10.10+): abertura, resumo, créditos, prévia, comercial — em segundos. */
    function getSegments(itemId) {
      return api('GET', '/MediaSegments/' + itemId).then(function (res) {
        return ((res && res.Items) || []).map(function (seg) {
          return { type: String(seg.Type || ''), start: (seg.StartTicks || 0) / 10000000, end: (seg.EndTicks || 0) / 10000000 };
        }).filter(function (seg) { return seg.end > seg.start; });
      });
    }

    /** Trickplay (10.9+): grade de miniaturas da resolução mais próxima de 320px. */
    function getTrickplay(item, mediaSourceId) {
      const all = item && item.Trickplay;
      if (!all) {
        return null;
      }
      const bySource = all[mediaSourceId] || all[Object.keys(all)[0]];
      if (!bySource) {
        return null;
      }
      const widths = Object.keys(bySource).map(Number).sort(function (a, b) { return a - b; });
      const width = widths.filter(function (w) { return w >= 320; })[0] || widths[widths.length - 1];
      const info = bySource[width];
      if (!info || !info.ThumbnailCount) {
        return null;
      }
      const msid = mediaSourceId || item.Id;
      return {
        width: info.Width,
        height: info.Height,
        cols: info.TileWidth,
        rows: info.TileHeight,
        count: info.ThumbnailCount,
        interval: info.Interval,
        tileUrl: function (index) {
          return base + '/Videos/' + item.Id + '/Trickplay/' + width + '/' + index + '.jpg' +
            toQuery({ MediaSourceId: msid, api_key: token(), ApiKey: token() });
        }
      };
    }

    /** Miniatura do capítulo (null sem ImageTag). */
    function getChapterImageUrl(item, index, width) {
      const ch = item && item.Chapters && item.Chapters[index];
      return ch && ch.ImageTag ? imageUrl(item.Id, 'Chapter/' + index, width || 320, ch.ImageTag) : null;
    }

    function getAdjacentEpisodes(episodeId) {
      return itemById(episodeId).then(function (ep) {
        return getEpisodes(ep.SeriesId).then(function (list) {
          const index = list.findIndex(function (e) { return e.Id === ep.Id; });
          return {
            previous: index > 0 ? list[index - 1] : null,
            next: index >= 0 && index < list.length - 1 ? list[index + 1] : null
          };
        });
      });
    }

    /** /Sessions/Playing (1ª vez) → /Progress → /Stopped; "played" marca como visto. */
    function reportProgress(userId, itemId, positionTicks, opts) {
      const o = opts || {};
      const body = {
        ItemId: itemId,
        MediaSourceId: o.mediaSourceId || itemId,
        PlaySessionId: o.playSessionId || undefined,
        AudioStreamIndex: typeof o.audioIndex === 'number' ? o.audioIndex : undefined,
        SubtitleStreamIndex: typeof o.subtitleIndex === 'number' && o.subtitleIndex >= 0 ? o.subtitleIndex : undefined,
        PositionTicks: Math.max(0, Math.round(positionTicks)),
        IsPaused: !!o.paused,
        CanSeek: true,
        PlayMethod: o.playMethod || 'DirectStream'
      };
      const start = started[itemId] ? Promise.resolve() : api('POST', '/Sessions/Playing', null, body);
      started[itemId] = true;
      return start.then(function () {
        return api('POST', o.stopped || o.played ? '/Sessions/Playing/Stopped' : '/Sessions/Playing/Progress', null, body);
      }).then(function () {
        if (o.stopped || o.played) {
          delete started[itemId];
        }
        return o.played ? setPlayed(userId, itemId, true) : { PlaybackPositionTicks: body.PositionTicks };
      });
    }

    /* ------------------------------ Imagens ----------------------------- */

    function imageUrl(id, type, width, tag) {
      return base + '/Items/' + id + '/Images/' + type + toQuery({ maxWidth: width, tag: tag || undefined, quality: 85 });
    }

    function getImageUrl(item, type, opts) {
      if (!item || !item.Id) {
        return null;
      }
      const t = type || 'Primary';
      const width = window.App.Api.getImageSize(item, t, opts).w;
      const tags = item.ImageTags || {};

      if (t === 'Logo') {
        if (tags.Logo) {
          return imageUrl(item.Id, 'Logo', width, tags.Logo);
        }
        // Episódio/temporada: logo da série (8D)
        return item.ParentLogoItemId && item.ParentLogoImageTag
          ? imageUrl(item.ParentLogoItemId, 'Logo', width, item.ParentLogoImageTag)
          : null;
      }
      if (t === 'Primary') {
        // Sem tag só arriscamos séries (pôster da série a partir de um episódio)
        if (!tags.Primary && item.Type !== 'Series') {
          return null;
        }
        return imageUrl(item.Id, 'Primary', width, tags.Primary);
      }
      if (t === 'Thumb') {
        if (tags.Thumb) {
          return imageUrl(item.Id, 'Thumb', width, tags.Thumb);
        }
        if (item.ParentThumbItemId && item.ParentThumbImageTag) {
          return imageUrl(item.ParentThumbItemId, 'Thumb', width, item.ParentThumbImageTag);
        }
        return getImageUrl(item, 'Backdrop', opts);
      }
      // Backdrop: do item → do "pai" (episódio) → da série sem tag
      if (item.BackdropImageTags && item.BackdropImageTags.length) {
        return imageUrl(item.Id, 'Backdrop/0', width, item.BackdropImageTags[0]);
      }
      if (item.ParentBackdropItemId && item.ParentBackdropImageTags && item.ParentBackdropImageTags.length) {
        return imageUrl(item.ParentBackdropItemId, 'Backdrop/0', width, item.ParentBackdropImageTags[0]);
      }
      if (item.Type === 'Series' || item.SeriesId) {
        return imageUrl(item.SeriesId || item.Id, 'Backdrop/0', width, null);
      }
      return null;
    }

    function getPersonImageUrl(person, size) {
      if (!person || !person.Id || !person.PrimaryImageTag) {
        return null;
      }
      return imageUrl(person.Id, 'Primary', size || 160, person.PrimaryImageTag);
    }

    function describe() {
      const s = cfg.sessions[cfg.userId];
      return {
        name: 'jellyfin',
        url: base,
        serverName: cfg.serverName,
        version: cfg.version,
        serverId: idOf(cfg),
        userName: s ? s.name : ''
      };
    }

    return {
      name: 'jellyfin',
      describe: describe,
      signIn: signIn,
      getProfiles: getProfiles,
      login: login,
      authOptions: authOptions,
      qcStart: qcStart,
      qcCheck: qcCheck,
      qcFinish: qcFinish,
      getItems: getItems,
      getHomeSections: getHomeSections,
      getFeatured: getFeatured,
      getResume: getResume,
      getLibraries: getLibraries,
      getItem: getItem,
      getSeasons: getSeasons,
      getEpisodes: getEpisodes,
      getSimilar: getSimilar,
      getExtras: getExtras,
      getPerson: getPerson,
      getPersonItems: getPersonItems,
      getReleases: getReleases,
      toggleFavorite: toggleFavorite,
      setPlayed: setPlayed,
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
      search: search,
      getStreamUrl: getStreamUrl,
      getSubtitleUrl: getSubtitleUrl,
      browse: browse,
      getGenres: getGenres,
      surprise: surprise,
      getPlaybackInfo: getPlaybackInfo,
      getSegments: getSegments,
      getTrickplay: getTrickplay,
      getChapterImageUrl: getChapterImageUrl,
      getAdjacentEpisodes: getAdjacentEpisodes,
      reportProgress: reportProgress,
      getImageUrl: getImageUrl,
      getPersonImageUrl: getPersonImageUrl
    };
  }

  return {
    connect: connect,
    create: create,
    loadConfig: loadConfig,
    saveConfig: saveConfig,
    clearConfig: clearConfig,
    listServers: listServers,
    activate: activate,
    forget: forget,
    normalizeUrl: normalizeUrl
  };
})();

/* ==========================================================================
   detailsView.js — Página de detalhes reutilizável (App.DetailsView)

   O MESMO DOM é usado:
     - dentro do Peek (App.PeekModal): o cartão é só uma "janela" (overflow:hidden)
       sobre esta view; expandir abre a janela até a tela inteira, sem
       recriar/mover título, botões e informações (transição contínua);
     - na rota 'details' (App.DetailsScreen), já em tela cheia.

   Coordenadas = coordenadas do palco (1920 de largura). Conteúdo alinhado em
   --details-x (198px = borda do cartão do Peek + 64). Fundo sempre escuro
   (superfície de mídia, D-01/D-39).

   const view = App.DetailsView.create({ item, onZonesChanged, onOpenRelated, onOpenRoute, onPlay });
     onOpenRoute(name, params) → abre outra rota (pessoa); no Peek, suspende o overlay.

   Seções: Temporadas e episódios · Nesta coleção / Parte da coleção (8B) ·
   Relacionados · Trailers · Conteúdo bônus · Elenco e equipe · Informações ·
   Informações de mídia (do filme, ou do episódio focado/selecionado numa
   série — D-82).
   Ações (8B): Reproduzir · Minha Lista · Curtir · Playlist · Visto. Sinopse
   cortada fica focável (↑ dos botões) e abre o texto inteiro (App.TextModal).
   Coleção (BoxSet): Reproduzir toca o 1º título não visto; sem "Visto".
   Tela cheia (expandido): o conteúdo se afasta para a safe area (D-81).
   view.el, view.loadBackdrop(), view.load() → Promise, view.getZones(),
   view.scrollToTop(), view.getItem(), view.destroy()
   ========================================================================== */
window.App = window.App || {};

window.App.DetailsView = (function () {
  'use strict';

  const SEASON_DEBOUNCE_MS = 250;
  const ROW_VIEWPORT = 1650; // 1920 - 198 - 72

  function create(options) {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const Api = window.App.Api;
    const I = window.App.Icons;
    const opts = options || {};
    const guard = U.createRequestGuard();
    const seasonGuard = U.createRequestGuard();

    const seed = opts.item;                                    // item recebido
    const episodeCtx = seed.Type === 'Episode' ? seed : null;  // aberto a partir de um episódio
    let item = episodeCtx ? null : seed;                       // filme/série completo (após load)
    let seasons = [];
    let seasonIndex = 0;
    let seriesEpisodes = []; // todos os episódios (para a temporada sintética "Episódios")
    let resumeEpisode = episodeCtx;
    let rows = { episodes: null, cast: null, collection: null, related: null, trailers: null, extras: null };
    // Peek (D-142): só a 1ª fila (a que espia na base) carrega imagens; as
    // outras esperam a tela cheia — dezenas de imagens travavam a TV na troca.
    let rowsActive = !opts.deferRows;
    let collectionItems = []; // títulos da coleção (quando o item É uma coleção)
    let mediaTarget = null; // item cujas informações de mídia estão na tela
    let seasonTimer = null;
    let loading = null;
    let backdropLoaded = false;

    const el = U.html(
      '<div class="dview on-media">' +
        '<div class="dview__content js-content">' +
          '<section class="dview__top">' +
            '<div class="dview__media">' +
              '<img class="media__img js-backdrop" alt="">' +
              '<div class="media__shade media__shade--left"></div>' +
              '<div class="media__shade media__shade--bottom"></div>' +
            '</div>' +
            '<div class="dview__info">' +
              '<div class="badge-row js-badge"></div>' +
              '<h1 class="dview__title clamp-2 js-title"></h1>' +
              '<div class="dview__subtitle js-subtitle"></div>' +
              '<div class="dview__meta js-meta"></div>' +
              '<p class="dview__overview clamp-3 focusable js-overview" data-label="Sinopse"></p>' +
              '<div class="dview__source js-source"></div>' +
              '<div class="badge-row js-tech"></div>' +
              '<div class="btn-row dview__actions">' +
                UI.button({ label: 'Reproduzir', icon: 'play', variant: 'media', attrs: { 'data-action': 'play' } }) +
                UI.button({ icon: 'plus', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'list', 'data-label': 'Minha Lista' } }) +
                UI.button({ icon: 'thumbUp', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'like', 'data-label': 'Curtir' } }) +
                UI.button({ icon: 'playlist', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'playlist', 'data-label': 'Adicionar à playlist' } }) +
                UI.button({ icon: 'eye', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'watched', 'data-label': 'Marcar como visto' } }) +
              '</div>' +
              '<div class="dview__resume js-resume"></div>' +
            '</div>' +
            '<div class="dview__credits js-credits"></div>' +
          '</section>' +
          '<div class="dview__sections">' +
            '<section class="dview__section is-hidden js-sec-episodes">' +
              '<h2 class="dview__section-title">Temporadas e episódios</h2>' +
              '<div class="btn-row dview__seasons js-seasons"></div>' +
              '<div class="js-episodes"></div>' +
              '<p class="dview__ep-overview clamp-2 js-ep-overview"></p>' +
            '</section>' +
            '<div class="js-collection"></div>' +
            '<div class="js-related"></div>' +
            '<div class="js-trailers"></div>' +
            '<div class="js-extras"></div>' +
            '<div class="js-cast"></div>' +
            '<section class="dview__section is-hidden js-sec-info">' +
              '<h2 class="dview__section-title">Informações</h2>' +
              '<div class="dview__infobox focusable js-info" data-label="Informações"></div>' +
            '</section>' +
            '<section class="dview__section is-hidden js-sec-media">' +
              '<h2 class="dview__section-title">Informações de mídia</h2>' +
              '<div class="mediainfo focusable js-media" data-label="Informações de mídia"></div>' +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>');

    if (!rowsActive) {
      el.classList.add('is-deferred');
    }

    const r = {};
    ['content', 'backdrop', 'badge', 'title', 'subtitle', 'meta', 'overview', 'source', 'tech', 'resume', 'credits',
      'seasons', 'episodes', 'ep-overview', 'cast', 'collection', 'related', 'trailers', 'extras', 'info', 'media', 'sec-episodes', 'sec-info', 'sec-media'].forEach(function (key) {
      r[key] = U.qs('.js-' + key, el);
    });
    r.play = U.qs('[data-action="play"]', el);
    r.list = U.qs('[data-action="list"]', el);
    r.watched = U.qs('[data-action="watched"]', el);
    r.like = U.qs('[data-action="like"]', el);
    r.playlist = U.qs('[data-action="playlist"]', el);

    const scroller = window.App.Scroller.create(r.content, { onChange: opts.onScroll || null });

    /* ------------------------------ Helpers ----------------------------- */

    function uid() {
      return window.App.Session.userId();
    }

    function ref() {
      return item || seed;
    }

    function isExternal() {
      return Api.getSourceInfo(ref()).isExternal;
    }

    function isSeries() {
      return !!item && item.Type === 'Series' && seasons.length > 0;
    }

    /** Alvo de Reproduzir / Marcar como visto: filme, ou episódio da série. */
    function isCollection() {
      return ref().Type === 'BoxSet';
    }

    function playTarget() {
      if (episodeCtx || (item && item.Type === 'Series')) {
        return resumeEpisode;
      }
      if (isCollection()) {
        // 1º título ainda não visto (ou o primeiro, se todos foram vistos)
        return collectionItems.find(function (it) { return !(it.UserData && it.UserData.Played); }) || collectionItems[0] || null;
      }
      return ref();
    }

    /** Sinopse cortada pelas 3 linhas? (só então ela entra no foco) */
    function overviewClamped() {
      return !!r.overview.textContent && r.overview.scrollHeight > r.overview.clientHeight + 2;
    }

    function notifyZones() {
      if (opts.onZonesChanged) {
        opts.onZonesChanged();
      }
    }

    /* ------------------------------- Topo ------------------------------- */

    function metaLine() {
      if (episodeCtx) {
        const type = episodeCtx._isAnime ? 'Anime' : 'Série';
        return [type].concat((episodeCtx.Genres || []).slice(0, 2)).join(' · ');
      }
      return Api.getMetaLine(ref());
    }

    function techLine() {
      const source = episodeCtx || ref();
      const parts = [];
      if (source.ProductionYear) {
        parts.push(String(source.ProductionYear));
      }
      if (source.Type === 'Series') {
        if (source.ChildCount) {
          parts.push(source.ChildCount + (source.ChildCount === 1 ? ' temporada' : ' temporadas'));
        }
      } else if (source.Type === 'BoxSet') {
        const count = collectionItems.length || source.ChildCount;
        if (count) {
          parts.push(count + (count === 1 ? ' título' : ' títulos'));
        }
      } else if (source.RunTimeTicks) {
        parts.push(U.formatRuntime(source.RunTimeTicks));
      }
      // Vídeos com menos de 1 min geram duração vazia: não criar chip em branco
      return parts.filter(Boolean).map(function (p) {
        return '<span class="badge badge--new">' + U.escape(p) + '</span>';
      }).join('') + UI.techBadges(source);
    }

    /** Atualiza textos sem recriar elementos (nada pisca entre Peek e tela cheia). */
    function setText(node, text) {
      if (node.textContent !== text) {
        node.textContent = text;
      }
    }

    function setHtml(node, html) {
      if (node.innerHTML !== html) {
        node.innerHTML = html;
      }
    }

    function renderTop() {
      const it = ref();
      const badgeClass = it._badge === 'Novo' ? 'badge--new' : 'badge--gold';
      setHtml(r.badge, it._badge ? '<span class="badge ' + badgeClass + '">' + U.escape(it._badge) + '</span>' : '');
      // Logo oficial (da série, se aberto por um episódio) com recuo para o texto — 8D
      UI.titleLogo(r.title, Api.getLogoUrl(it, 640) || (episodeCtx ? Api.getLogoUrl(episodeCtx, 640) : null),
        episodeCtx ? episodeCtx.SeriesName : it.Name);
      setText(r.subtitle, episodeCtx ? [U.formatEpisode(episodeCtx), episodeCtx.Name].filter(Boolean).join(' · ') : '');
      setHtml(r.meta, '<span>' + U.escape(metaLine()) + '</span>' + UI.ratingBadge(it.OfficialRating));
      setText(r.overview, (episodeCtx ? episodeCtx.Overview : it.Overview) || '');
      setHtml(r.tech, techLine());

      const source = Api.getSourceInfo(it);
      setText(r.source, source.isExternal ? source.label + (it._radar ? ' · ' + it._radar.status : '') : '');

      const c = Api.getCredits(it, 3);
      let credits = '';
      if (c.actors.length) {
        credits += '<div><b>Estrelando</b> ' + U.escape(c.actors.map(function (p) { return p.Name; }).join(', ')) + '</div>';
      }
      if (c.directors.length) {
        credits += '<div><b>Direção</b> ' + U.escape(c.directors.map(function (p) { return p.Name; }).join(', ')) + '</div>';
      }
      setHtml(r.credits, credits);
    }

    function updateActions() {
      const it = ref();
      const target = playTarget();
      const external = isExternal();

      // Reproduzir / Continuar
      const label = U.qs('span', r.play);
      if (external) {
        r.play.classList.remove('btn--media');
        r.play.classList.add('btn--media-ghost', 'is-disabled');
        setText(label, 'Não disponível no servidor');
        U.qs('.icon', r.play).classList.add('is-hidden');
      } else {
        const started = !!target && Api.getProgress(target) > 0;
        const ep = target && target.Type === 'Episode' ? ' ' + U.formatEpisode(target) : '';
        setText(label, (started ? 'Continuar' : 'Reproduzir') + ep);
      }

      // Minha Lista (o item da série/filme; com episódio, só após carregar a série)
      const fav = !!(item && item.UserData && item.UserData.IsFavorite) || (!episodeCtx && !!(it.UserData && it.UserData.IsFavorite));
      setHtml(r.list, I.get(fav ? 'check' : 'plus', { size: 28 }));
      r.list.setAttribute('data-label', fav ? 'Na Minha Lista' : 'Adicionar à Minha Lista');

      // Curtir (8B, D-116): o filme/série/coleção — separado da Minha Lista
      const likeSource = item || (episodeCtx ? null : it);
      const liked = !!(likeSource && likeSource.UserData && likeSource.UserData.Likes === true);
      const canOrganize = !external && Api.hasFeature('playlists');
      r.like.classList.toggle('is-hidden', external || !Api.hasFeature('likes'));
      r.like.classList.toggle('is-selected', liked);
      r.like.setAttribute('data-label', liked ? 'Curtido' : 'Curtir');
      r.playlist.classList.toggle('is-hidden', !canOrganize || isCollection());

      // Marcar como visto (a coleção não tem: marcaria todos os títulos dela)
      const played = !!(target && target.UserData && target.UserData.Played);
      r.watched.classList.toggle('is-hidden', external || !target || isCollection());
      r.watched.classList.toggle('is-disabled', external || !target);
      r.watched.classList.toggle('is-selected', played);
      r.watched.setAttribute('data-label', played ? 'Visto' : 'Marcar como visto');

      // Linha de retomada
      const progress = !external && target ? Api.getProgress(target) : 0;
      setHtml(r.resume, progress > 0
        ? '<div class="progress"><div class="progress__fill" style="transform:scaleX(' + progress.toFixed(3) + ')"></div></div>' +
          '<span>' + U.escape([target.Type === 'Episode' ? U.formatEpisode(target) : '', U.formatRemaining(target)].filter(Boolean).join(' · ')) + '</span>'
        : '');
    }

    /* ------------------------------ Seções ------------------------------ */

    /**
     * Rótulos amigáveis ("Temporada Desconhecida" → "Episódios") e uma temporada
     * sintética para episódios sem temporada (SeasonId ausente ou desconhecido),
     * senão eles sumiriam da lista.
     */
    function isUnknownSeason(s) {
      return (s.IndexNumber === undefined || s.IndexNumber === null) &&
        (!s.Name || /desconhecid|unknown/i.test(s.Name));
    }

    function seasonIds() {
      const ids = {};
      seasons.forEach(function (s) {
        if (s.Id) {
          ids[s.Id] = true;
        }
      });
      return ids;
    }

    function normalizeSeasons(list, episodes) {
      const real = list.slice();
      const ids = {};
      real.forEach(function (s) { ids[s.Id] = true; });
      const orphans = episodes.some(function (e) { return !e.SeasonId || !ids[e.SeasonId]; });
      if (orphans) {
        // Junta os órfãos à "Temporada Desconhecida" do servidor, se houver; senão cria uma
        const unknown = real.find(isUnknownSeason);
        if (unknown) {
          unknown._orphans = true;
        } else {
          real.push({ Id: null, Name: '', _orphans: true });
        }
      }
      real.forEach(function (s) {
        s._label = U.seasonLabel(s, real.length);
      });
      return real;
    }

    /** Episódios da temporada; a que recolhe órfãos é filtrada localmente. */
    function episodesOf(season, episodes) {
      if (!season) {
        return [];
      }
      const ids = season._orphans ? seasonIds() : null;
      return episodes.filter(function (e) {
        if (season.Id && e.SeasonId === season.Id) {
          return true;
        }
        return !!ids && (!e.SeasonId || !ids[e.SeasonId]);
      });
    }

    function renderSeasons() {
      r.seasons.innerHTML = seasons.map(function (s, i) {
        return UI.button({ label: s._label || s.Name, variant: 'media-ghost', selected: i === seasonIndex, attrs: { 'data-season': i } });
      }).join('');
    }

    function renderEpisodes(episodes) {
      U.empty(r.episodes);
      rows.episodes = window.App.Carousel.create({
        id: 'd-episodes',
        layout: 'episode',
        items: episodes,
        viewportWidth: ROW_VIEWPORT,
        onSelect: function (ep) { play(ep); },
        onFocusItem: function (ep) {
          renderMediaInfo(ep);
          r['ep-overview'].textContent = [U.formatEpisode(ep), ep.Name].filter(Boolean).join(' · ') + (ep.Overview ? ' — ' + ep.Overview : '');
        }
      });
      r.episodes.appendChild(rows.episodes.el);
      activateRow(rows.episodes);
      r['ep-overview'].textContent = '';
    }

    function renderCast() {
      const people = item.People || [];
      U.empty(r.cast);
      rows.cast = null;
      if (!people.length) {
        return;
      }
      rows.cast = window.App.Carousel.create({
        id: 'd-cast',
        title: 'Elenco e equipe',
        layout: 'cast',
        items: people,
        viewportWidth: ROW_VIEWPORT,
        onSelect: function (person) {
          if (!person.Id || /^alc-/.test(person.Id)) {
            window.App.Toast.show('Sem página para ' + person.Name);
            return;
          }
          openRoute('person', { personId: person.Id, person: person });
        }
      });
      r.cast.appendChild(rows.cast.el);
    }

    function openItem(rel) {
      if (opts.onOpenRelated) {
        opts.onOpenRelated(rel);
      } else {
        window.App.Router.go('details', { itemId: rel.Id, item: rel });
      }
    }

    /**
     * Coleção (8B): "Nesta coleção" quando o item É a coleção; senão
     * "Parte da coleção X" com a capa da coleção primeiro e os outros títulos.
     */
    function renderCollection(title, list) {
      U.empty(r.collection);
      rows.collection = null;
      if (!list.length) {
        return;
      }
      rows.collection = window.App.Carousel.create({
        id: 'd-collection',
        title: title,
        layout: 'poster',
        items: list,
        viewportWidth: ROW_VIEWPORT,
        onSelect: function (rel) {
          if (isCollection()) {
            play(rel);
            return;
          }
          openItem(rel);
        }
      });
      r.collection.appendChild(rows.collection.el);
      activateRow(rows.collection);
      if (!rowsActive) {
        markFirstSection(); // a coleção chega depois e pode vir antes das outras
      }
    }

    /** Depois do carregamento: procura a coleção do título (não bloqueia o resto). */
    function loadCollection(token) {
      if (isCollection() || isExternal() || !Api.hasFeature('collections') || episodeCtx) {
        return;
      }
      const id = item.Id;
      Api.getCollectionsFor(id).then(function (sets) {
        if (!sets.length || !guard.isCurrent(token)) {
          return null;
        }
        const set = sets[0];
        return Api.getCollectionItems(set.Id).then(function (list) {
          if (!guard.isCurrent(token)) {
            return;
          }
          const others = list.filter(function (it) { return it.Id !== id; });
          if (!others.length) {
            return;
          }
          renderCollection('Parte da coleção · ' + set.Name, [set].concat(others));
          notifyZones();
        });
      }).then(null, function () { /* sem coleção: a seção some */ });
    }

    function renderRelated(similar) {
      U.empty(r.related);
      rows.related = null;
      if (!similar.length) {
        return;
      }
      rows.related = window.App.Carousel.create({
        id: 'd-related',
        title: 'Relacionados',
        layout: 'poster',
        items: similar,
        viewportWidth: ROW_VIEWPORT,
        onSelect: openItem
      });
      r.related.appendChild(rows.related.el);
    }

    function openRoute(name, params) {
      if (opts.onOpenRoute) {
        opts.onOpenRoute(name, params);
      } else {
        window.App.Router.go(name, params);
      }
    }

    /** Trailer: local → Player; do YouTube → app do YouTube (TV) / nova aba (PC). */
    function openTrailer(t) {
      if (t._youtube) {
        U.openYouTube(t._youtube, t.Name);
        return;
      }
      play(t);
    }

    function renderExtras(extras) {
      const it = ref();
      // Trailers do YouTube (RemoteTrailers do Jellyfin/TMDB) com a arte do título
      const remote = (it.RemoteTrailers || []).map(function (t, i) {
        return {
          Id: it.Id + '-yt' + i, Name: t.Name || 'Trailer', Type: 'Trailer', _youtube: t.Url,
          _art: it, _mock: it._mock, _source: 'server', UserData: {}
        };
      });
      const trailers = (extras.trailers || []).concat(remote);
      [['trailers', 'Trailers', trailers], ['extras', 'Conteúdo bônus', extras.extras || []]].forEach(function (def) {
        const key = def[0];
        U.empty(r[key]);
        rows[key] = null;
        if (!def[2].length) {
          return;
        }
        rows[key] = window.App.Carousel.create({
          id: 'd-' + key,
          title: def[1],
          layout: 'extra',
          items: def[2],
          viewportWidth: ROW_VIEWPORT,
          onSelect: function (x) {
            if (key === 'trailers') {
              openTrailer(x);
            } else {
              play(x);
            }
          }
        });
        r[key].appendChild(rows[key].el);
        activateRow(rows[key]);
      });
    }

    function infoColumn(title, list) {
      if (!list.length) {
        return '';
      }
      return '<div class="mediainfo__col"><h3 class="mediainfo__head">' + U.escape(title) + '</h3>' +
        list.map(function (p) {
          return '<div class="mediainfo__row"><span class="mediainfo__label">' + U.escape(p[0]) + '</span>' +
            '<span class="mediainfo__value">' + U.escape(p[1]) + '</span></div>';
        }).join('') + '</div>';
    }

    /** Informações técnicas do arquivo; numa série, do episódio focado/selecionado (D-82). */
    function renderMediaInfo(target) {
      const t = target || (item && item.Type === 'Series' ? resumeEpisode : item);
      if (!t || t === mediaTarget) {
        return;
      }
      const info = isExternal() ? null : Api.getMediaInfo(t);
      if (!info) {
        r['sec-media'].classList.add('is-hidden');
        return;
      }
      mediaTarget = t;
      const heading = t.Type === 'Episode'
        ? [U.formatEpisode(t), t.Name].filter(Boolean).join(' · ')
        : info.title;
      r.media.innerHTML =
        '<div class="mediainfo__title">' + U.escape(heading) + '</div>' +
        '<div class="mediainfo__cols">' +
          infoColumn('Arquivo', info.file) +
          infoColumn('Vídeo', info.video) +
          info.audio.map(function (a, i) {
            return infoColumn(info.audio.length > 1 ? 'Áudio ' + (i + 1) : 'Áudio', a);
          }).join('') +
          info.subtitles.map(function (sub, i) {
            return infoColumn(info.subtitles.length > 1 ? 'Legenda ' + (i + 1) : 'Legenda', sub);
          }).join('') +
        '</div>';
      r['sec-media'].classList.remove('is-hidden');
    }

    function renderInfo() {
      const langSource = item.Type === 'Series' && resumeEpisode ? resumeEpisode : item;
      const langs = Api.getLanguages(langSource);
      // Faixa sem idioma marcado no arquivo: avisa em vez de "—"
      const streams = langSource.MediaStreams || [];
      const has = function (type) { return streams.some(function (st) { return st.Type === type; }); };
      if (!langs.audio.length && has('Audio')) {
        langs.audio = ['Idioma não informado'];
      }
      if (!langs.subtitles.length && has('Subtitle')) {
        langs.subtitles = ['Idioma não informado'];
      }
      const fields = [
        ['Estúdio', item.Studios && item.Studios[0] ? item.Studios[0].Name : '—'],
        ['Lançamento', item.PremiereDate ? U.formatDateLong(item.PremiereDate) + ' de ' + item.ProductionYear : String(item.ProductionYear || '—')],
        ['Classificação', item.OfficialRating === 'L' ? 'Livre' : (item.OfficialRating ? item.OfficialRating + ' anos' : '—')],
        item.Type === 'BoxSet'
          ? ['Títulos', String(collectionItems.length || item.ChildCount || 0)]
          : [item.Type === 'Series' ? 'Temporadas' : 'Duração', item.Type === 'Series' ? String(item.ChildCount || 0) : (U.formatRuntime(item.RunTimeTicks) || '—')],
        ['Áudio', langs.audio.join(', ') || '—'],
        ['Legendas', langs.subtitles.join(', ') || '—'],
        ['Nota', item.CommunityRating ? item.CommunityRating.toFixed(1) + ' / 10' : '—'],
        ['Origem', Api.getSourceInfo(item).label]
      ];
      r.info.innerHTML = fields.map(function (f) {
        return '<div class="dview__field"><div class="dview__field-label">' + U.escape(f[0]) + '</div>' +
          '<div class="dview__field-value">' + U.escape(f[1]) + '</div></div>';
      }).join('');
      r['sec-info'].classList.remove('is-hidden');
    }

    /* ------------------------------- Ações ------------------------------ */

    function play(target) {
      const t = target || playTarget();
      if (!t || isExternal()) {
        window.App.Toast.show('"' + ref().Name + '" ainda não está no servidor');
        return;
      }
      if (opts.onPlay) {
        opts.onPlay(t);
        return;
      }
      window.App.Router.go('player', { item: t });
    }

    function toggleList() {
      const target = item || seed;
      Api.toggleFavorite(uid(), target.Id).then(function (userData) {
        target.UserData = userData;
        updateActions();
        window.App.Toast.show(userData.IsFavorite ? 'Adicionado à Minha Lista' : 'Removido da Minha Lista');
      }, U.toastError('Minha Lista'));
    }

    /** O que Curtir/Playlist afetam: o filme/série/coleção (não o episódio). */
    function organizeTarget() {
      return item || (episodeCtx ? null : seed);
    }

    function toggleLike() {
      const target = organizeTarget();
      if (!target) {
        return;
      }
      const liked = !!(target.UserData && target.UserData.Likes === true);
      Api.setLike(uid(), target.Id, liked ? null : true).then(function (userData) {
        target.UserData = U.extend(target.UserData, { Likes: userData && userData.Likes === true ? true : (liked ? null : true) });
        window.App.State.listsDirty = true;
        updateActions();
        window.App.Toast.show(liked ? 'Curtida removida' : 'Você curtiu "' + target.Name + '"');
      }, U.toastError('Curtir'));
    }

    /** Linhas do modal: "Nova playlist…" + cada playlist (✓ quando o título está nela). */
    function playlistRows(entries) {
      return [{ id: 'new', icon: 'plus', label: 'Nova playlist…' }].concat(entries.map(function (e) {
        const count = e.playlist.ChildCount;
        return {
          id: e.playlist.Id,
          icon: 'playlist',
          label: e.playlist.Name,
          value: e.entryId ? 'Nesta playlist' : (count ? count + (count === 1 ? ' título' : ' títulos') : ''),
          checked: !!e.entryId,
          entry: e
        };
      }));
    }

    function refreshPlaylists(modal, target, keepStatus) {
      return Api.getPlaylistsFor(target.Id).then(function (entries) {
        modal.update(playlistRows(entries));
        if (!keepStatus) {
          modal.setStatus(entries.length ? '' : 'Nenhuma playlist ainda: crie a primeira.');
        }
      }, function (err) {
        modal.setStatus('Não foi possível ler as playlists: ' + err.message);
      });
    }

    function createPlaylistFor(modal, target) {
      window.App.Keyboard.open({
        title: 'Nova playlist',
        hint: '"' + target.Name + '" entra nela',
        value: '',
        mode: 'text',
        onDone: function (value) {
          const name = String(value || '').trim();
          if (!name) {
            return;
          }
          modal.setStatus('Criando "' + name + '"…');
          Api.createPlaylist(name, [target.Id]).then(function () {
            window.App.State.listsDirty = true;
            modal.setStatus('"' + target.Name + '" adicionado a "' + name + '"');
            return refreshPlaylists(modal, target, true);
          }, function (err) {
            modal.setStatus('Não foi possível criar: ' + err.message);
          });
        }
      });
    }

    function togglePlaylistEntry(modal, target, row) {
      const e = row.entry;
      const name = e.playlist.Name;
      modal.setStatus(e.entryId ? 'Removendo…' : 'Adicionando…');
      const request = e.entryId
        ? Api.removeFromPlaylist(e.playlist.Id, [e.entryId])
        : Api.addToPlaylist(e.playlist.Id, [target.Id]);
      request.then(function () {
        window.App.State.listsDirty = true;
        modal.setStatus(e.entryId ? 'Removido de "' + name + '"' : 'Adicionado a "' + name + '"');
        return refreshPlaylists(modal, target, true);
      }, function (err) {
        modal.setStatus('Não foi possível salvar: ' + err.message);
      });
    }

    function openPlaylists() {
      const target = organizeTarget();
      if (!target || isExternal()) {
        return;
      }
      const modal = window.App.ChoiceModal.open({
        title: 'Adicionar à playlist',
        subtitle: target.Name,
        items: playlistRows([]),
        onSelect: function (row, index, m) {
          if (row.id === 'new') {
            createPlaylistFor(m, target);
          } else {
            togglePlaylistEntry(m, target, row);
          }
        }
      });
      modal.setStatus('Carregando playlists…');
      refreshPlaylists(modal, target, false);
    }

    function openOverview() {
      const it = episodeCtx || ref();
      window.App.TextModal.open({
        title: episodeCtx ? [U.formatEpisode(episodeCtx), episodeCtx.Name].filter(Boolean).join(' · ') : it.Name,
        subtitle: episodeCtx ? episodeCtx.SeriesName : 'Sinopse',
        text: it.Overview || ''
      });
    }

    function toggleWatched() {
      const target = playTarget();
      if (!target) {
        return;
      }
      Api.setPlayed(uid(), target.Id, !target.UserData.Played).then(function (userData) {
        target.UserData = userData;
        updateActions();
        const label = target.Type === 'Episode' && U.formatEpisode(target) ? U.formatEpisode(target) : '"' + target.Name + '"';
        window.App.Toast.show(label + (userData.Played ? ' marcado como visto' : ' marcado como não visto'));
      }, U.toastError('Marcar como visto'));
    }

    function onActionSelect(button) {
      switch (button.getAttribute('data-action')) {
        case 'play': play(); break;
        case 'list': toggleList(); break;
        case 'like': toggleLike(); break;
        case 'playlist': openPlaylists(); break;
        case 'watched': toggleWatched(); break;
        default: break;
      }
    }

    /* ---------------------------- Temporadas ---------------------------- */

    function changeSeason(index) {
      if (index === seasonIndex || !seasons[index]) {
        return;
      }
      seasonIndex = index;
      U.qsa('[data-season]', r.seasons).forEach(function (chip, i) {
        chip.classList.toggle('is-selected', i === seasonIndex);
      });
      const token = seasonGuard.next();
      const request = seasons[index]._orphans
        ? Promise.resolve(episodesOf(seasons[index], seriesEpisodes))
        : Api.getEpisodes(item.Id, seasons[index].Id);
      request.then(function (episodes) {
        if (!seasonGuard.isCurrent(token)) {
          return;
        }
        renderEpisodes(episodes);
        notifyZones();
      }, U.toastError('Episódios'));
    }

    function scheduleSeason(index) {
      clearTimeout(seasonTimer);
      seasonTimer = setTimeout(function () { changeSeason(index); }, SEASON_DEBOUNCE_MS);
    }

    /* ------------------------------- Zonas ------------------------------ */

    function withFollow(row, sectionEl) {
      if (!row.followWrapped) {
        const base = row.zone.onFocus;
        row.zone.onFocus = function (focusedEl, index, zone) {
          base(focusedEl, index, zone);
          scroller.follow(focusedEl, sectionEl);
        };
        row.followWrapped = true;
      }
      return row.zone;
    }

    function getZones() {
      const zones = [{
        id: 'd-overview',
        orientation: 'horizontal',
        items: function () { return overviewClamped() ? [r.overview] : []; },
        onFocus: function () { scroller.reset(); },
        onSelect: openOverview
      }, {
        id: 'd-actions',
        orientation: 'horizontal',
        items: function () { return U.qsa('.dview__actions .btn', el); },
        onFocus: function () { scroller.reset(); },
        onSelect: onActionSelect
      }];
      if (isSeries()) {
        zones.push({
          id: 'd-seasons',
          orientation: 'horizontal',
          items: function () { return U.qsa('.btn', r.seasons); },
          onFocus: function (chip, index) {
            scroller.follow(chip, r['sec-episodes']);
            scheduleSeason(index);
          },
          onSelect: function (chip, index) {
            clearTimeout(seasonTimer);
            changeSeason(index);
          }
        });
        if (rows.episodes) {
          zones.push(withFollow(rows.episodes, r['sec-episodes']));
        }
      }
      ['collection', 'related', 'trailers', 'extras', 'cast'].forEach(function (key) {
        if (rows[key]) {
          zones.push(withFollow(rows[key], rows[key].el));
        }
      });
      zones.push({
        id: 'd-info',
        orientation: 'horizontal',
        items: function () { return r['sec-info'].classList.contains('is-hidden') ? [] : [r.info]; },
        onFocus: function (focusedEl) { scroller.follow(focusedEl, r['sec-info']); }
      });
      zones.push({
        id: 'd-media',
        orientation: 'horizontal',
        items: function () { return r['sec-media'].classList.contains('is-hidden') ? [] : [r.media]; },
        onFocus: function (focusedEl) { scroller.follow(focusedEl, r['sec-media']); }
      });
      return zones;
    }

    /* ------------------------------- Dados ------------------------------ */

    function activateRow(row) {
      if (row && rowsActive) {
        row.activate();
      }
    }

    /**
     * Peek: só a 1ª seção com conteúdo existe na página (.is-first); as outras
     * ficam fora do layout/pintura até a tela cheia (pintar todas custava ~1 s
     * na TV a cada título). Ativa as imagens da fila dessa seção.
     */
    function markFirstSection() {
      let first = null;
      U.qsa('.dview__sections > *', el).forEach(function (sec) {
        sec.classList.remove('is-first');
        if (!first && !sec.classList.contains('is-hidden') && sec.children.length) {
          first = sec;
        }
      });
      if (!first) {
        return;
      }
      first.classList.add('is-first');
      Object.keys(rows).forEach(function (k) {
        if (rows[k] && first.contains(rows[k].el)) {
          rows[k].activate();
        }
      });
    }

    /** Libera as imagens de todas as filas (Peek → tela cheia). */
    function activateRows() {
      if (rowsActive) {
        return;
      }
      rowsActive = true;
      el.classList.remove('is-deferred');
      Object.keys(rows).forEach(function (k) {
        if (rows[k]) {
          rows[k].activate();
        }
      });
    }

    function pickResume(episodes) {
      return episodes.find(function (ep) { return ep.UserData.PlaybackPositionTicks > 0 && !ep.UserData.Played; }) ||
        episodes.find(function (ep) { return !ep.UserData.Played; }) ||
        episodes[0] || null;
    }

    function finalize(similar, allEpisodes, extras) {
      if (isSeries()) {
        const fromCtx = episodeCtx && allEpisodes.find(function (e) { return e.Id === episodeCtx.Id; });
        resumeEpisode = fromCtx || pickResume(allEpisodes);
        seasonIndex = Math.max(0, seasons.findIndex(function (s) {
          return !!resumeEpisode && episodesOf(s, [resumeEpisode]).length > 0;
        }));
        renderSeasons();
        renderEpisodes(episodesOf(seasons[seasonIndex], allEpisodes));
        r['sec-episodes'].classList.remove('is-hidden');
      }
      renderTop();
      updateActions();
      renderCast();
      if (isCollection()) {
        renderCollection('Nesta coleção', collectionItems);
      }
      renderRelated(similar);
      renderExtras(extras || {});
      renderInfo();
      renderMediaInfo(null);
      [rows.cast, rows.related, rows.collection].forEach(activateRow);
      if (!rowsActive) {
        markFirstSection();
      }
      notifyZones();
    }

    /** Carrega o item completo, temporadas/episódios e relacionados (uma vez). */
    function load() {
      if (loading) {
        return loading;
      }
      const id = episodeCtx ? episodeCtx.SeriesId : seed.Id;
      const token = guard.next();
      loading = Api.getItem(uid(), id).then(function (full) {
        if (!guard.isCurrent(token)) {
          return null;
        }
        item = full;
        const jobs = [Api.getSimilar(item.Id, 12), Api.getExtras(item.Id)];
        if (item.Type === 'Series' && item.ChildCount) {
          jobs.push(Api.getSeasons(item.Id), Api.getEpisodes(item.Id));
        }
        if (item.Type === 'BoxSet') {
          jobs.push(Promise.resolve([]), Api.getCollectionItems(item.Id));
        }
        return Promise.all(jobs);
      }).then(function (res) {
        if (!res || !guard.isCurrent(token)) {
          return;
        }
        if (item.Type === 'BoxSet') {
          collectionItems = res[3] || [];
          res[3] = [];
        }
        seriesEpisodes = res[3] || [];
        seasons = item.Type === 'Series' ? normalizeSeasons(res[2] || [], seriesEpisodes) : [];
        finalize(res[0], seriesEpisodes, res[1]);
        loadCollection(token);
      }).catch(function (err) {
        window.App.Toast.show('Erro ao carregar os detalhes: ' + err.message);
      });
      return loading;
    }

    function loadBackdrop() {
      if (backdropLoaded) {
        return;
      }
      backdropLoaded = true;
      const src = Api.getBackdropImage(seed, { width: 1920 });
      U.setImage(r.backdrop, src.url, src.fallback);
    }

    // Render imediato com o item recebido
    renderTop();
    updateActions();

    return {
      el: el,
      load: load,
      loadBackdrop: loadBackdrop,
      activateRows: activateRows,
      getZones: getZones,
      getItem: ref,
      play: function () { play(); },
      scrollToTop: function () { scroller.reset(); },
      destroy: function () {
        guard.cancel();
        seasonGuard.cancel();
        clearTimeout(seasonTimer);
      }
    };
  }

  return { create: create };
})();

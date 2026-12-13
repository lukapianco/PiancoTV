/* ==========================================================================
   player.js — Player de vídeo (App.PlayerScreen). Ver .ai/04-SCREENS-SPEC.md §7.

   params: { item }  (Filme, Episódio ou Série — série toca o episódio de "Continuar")

   Teclas (controles ocultos):
     OK / ▶❚❚      tocar/pausar (e mostra os controles)
     ← / →         -10s / +10s; segurando acelera (10 → 30 → 60 → 120s)
     ↑ / ↓         mostra os controles
     BACK          salva o progresso e sai
   Controles visíveis: barra (←/→ busca) e botões (⏮ ⏪ ⏯ ⏩ ⏭ Áudio e legendas, Informações).
   Informações (D-85): quadro com reprodutor, tipo de stream, dimensões, quadros
   perdidos e a mídia original; atualiza a cada 1s e fica aberto até BACK/botão.
   Somem após 4s sem tecla durante a reprodução.
   Fim do episódio: "A seguir" com contagem; sem próximo, volta.

   8C — Player avançado:
     PlaybackInfo → versões do arquivo e faixas padrão pelas preferências da
       conta; "Áudio e legendas" lista as faixas reais (+ coluna Versão com 2+).
       TV: trocar faixa/versão reabre o HLS na mesma posição (legenda queimada);
       PC: legenda de texto por <track>, áudio fica o padrão do arquivo.
     Segmentos (/MediaSegments): botão "Pular abertura/resumo/créditos/prévia"
       (OK com os controles ocultos aciona); Ajustes pode pular sozinho.
       Créditos com próximo episódio → "Próximo episódio".
     Capítulos: marcas na barra, nome da cena atual e gaveta "Cenas".
     Prévia ao buscar: miniatura do Trickplay (ou do capítulo) sobre a barra.
   ========================================================================== */
window.App = window.App || {};

window.App.PlayerScreen = (function () {
  'use strict';

  const HIDE_MS = 4000;
  const REPORT_MS = 10000;
  const SEEK_STEPS = [10, 10, 30, 60, 120];
  const SEEK_COMBO_MS = 600;
  // Pausado por muito tempo: encerra a sessão no Jellyfin (libera conversão e conexão); OK retoma (D-151)
  const IDLE_STOP_MS = 15 * 60 * 1000;
  const UPNEXT_SECONDS = 8;
  const TRACK_W = 1776; // largura da barra (1920 - 2 × 72)
  const PREVIEW_W = 320; // prévia ao buscar (trickplay / capítulo)
  const PREVIEW_MS = 1500;
  const SKIP_LABEL = { Intro: 'Pular abertura', Recap: 'Pular resumo', Outro: 'Pular créditos', Preview: 'Pular prévia', Commercial: 'Pular comercial' };
  const SKIPPED = { Intro: 'Abertura pulada', Recap: 'Resumo pulado', Outro: 'Créditos pulados', Preview: 'Prévia pulada', Commercial: 'Comercial pulado' };

  function create() {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const I = window.App.Icons;
    const Api = window.App.Api;
    const guard = U.createRequestGuard();

    let root = null;
    let r = {};
    let engine = null;
    let item = null;
    let adjacent = { previous: null, next: null };
    let duration = 0;
    let current = 0;
    let controlsVisible = false;
    let panelOpen = false;
    let upnextOpen = false;
    let hideTimer = null;
    let reportTimer = null;
    let upnextTimer = null;
    let flashTimer = null;
    let startFraction = 0;
    let finished = false;
    let combo = { count: 0, last: 0, total: 0, dir: 0 };
    let audioIndex = 0;
    let subtitleIndex = -1;
    let unsubscribers = [];
    let infoOpen = false;
    let infoTimer = null;
    let fullItem = null; // item completo (MediaSources, Chapters, Trickplay)
    const startGuard = U.createRequestGuard();
    // 8C
    let playback = { sessionId: null, sources: [], sourceIndex: 0 };
    let audioStream = null;   // Index (MediaStreams) da faixa de áudio; null = padrão do servidor
    let subtitleStream = -1;  // Index da legenda; -1 = desativadas
    let segments = [];
    let activeSegment = null;
    let autoSkipped = {};
    let chapters = [];
    let chapterShown = -1;
    let scenesOpen = false;
    let trick = null;
    let trickTile = -1;
    let previewTimer = null;
    let ready = false; // motor pronto: antes disso OK/Play não pausam (o vídeo começa sozinho)
    let quietResume = false; // recarga por troca de faixa: sem o toast "Continuando de…"
    let idleStopTimer = null;
    let sleeping = false;    // sessão encerrada por pausa longa: sem motor até o usuário retomar

    function uid() {
      return window.App.Session.userId();
    }

    /* ---------------------------- Template ----------------------------- */

    function template() {
      return '' +
        '<div class="player__stage js-stage"></div>' +
        '<div class="player__poster"><img class="media__img js-poster" alt=""></div>' +
        '<div class="player__sim-label badge badge--new">Simulação · vídeo de teste indisponível</div>' +
        '<div class="player__spinner"></div>' +
        '<div class="player__flash js-flash"></div>' +
        '<div class="player__seekhint js-seekhint"></div>' +
        '<div class="player__chrome js-chrome">' +
          '<div class="player__shade-top"></div>' +
          '<div class="player__shade-bottom"></div>' +
          '<div class="player__top">' +
            '<div class="player__title ellipsis js-title"></div>' +
            '<div class="player__subtitle ellipsis js-subtitle"></div>' +
          '</div>' +
          '<div class="player__bottom">' +
            '<div class="player__preview js-preview">' +
              '<div class="player__preview-frame js-preview-frame"><img class="player__preview-img js-preview-img" alt=""></div>' +
              '<div class="player__preview-time tabular js-preview-time"></div>' +
            '</div>' +
            '<div class="player__scrub focusable js-scrub" data-label="Linha do tempo">' +
              '<div class="player__track"><div class="player__fill js-fill"></div><div class="js-chapters"></div></div>' +
              '<div class="player__knob js-knob"></div>' +
            '</div>' +
            '<div class="player__times tabular"><span class="js-elapsed">0:00</span>' +
              '<span class="player__chapter-name ellipsis js-chapter"></span><span class="js-remaining">-0:00</span></div>' +
            '<div class="btn-row player__controls">' +
              UI.button({ label: 'Cenas', icon: 'scenes', variant: 'media-ghost', className: 'player__scenes-btn is-hidden', attrs: { 'data-action': 'scenes' } }) +
              UI.button({ icon: 'skipPrev', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'prev', 'data-label': 'Episódio anterior' } }) +
              UI.button({ icon: 'rewind', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'rw', 'data-label': 'Voltar 10s' } }) +
              UI.button({ icon: 'pause', iconOnly: true, variant: 'media', className: 'player__play', attrs: { 'data-action': 'toggle', 'data-label': 'Reproduzir/Pausar' } }) +
              UI.button({ icon: 'forward', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'ff', 'data-label': 'Avançar 10s' } }) +
              UI.button({ icon: 'skipNext', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'next', 'data-label': 'Próximo episódio' } }) +
              UI.button({ icon: 'info', iconOnly: true, variant: 'media-ghost', attrs: { 'data-action': 'info', 'data-label': 'Informações de reprodução' } }) +
              UI.button({ label: 'Áudio e legendas', icon: 'subtitles', variant: 'media-ghost', className: 'player__tracks-btn', attrs: { 'data-action': 'tracks' } }) +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="player__panel js-panel">' +
          '<h2 class="player__panel-title">Áudio, legendas e qualidade</h2>' +
          '<div class="player__panel-cols">' +
            '<div class="player__panel-col"><h3 class="player__panel-sub">Áudio</h3><div class="js-audio"></div></div>' +
            '<div class="player__panel-col"><h3 class="player__panel-sub">Legendas</h3><div class="js-subs"></div></div>' +
            '<div class="player__panel-col"><h3 class="player__panel-sub">Qualidade</h3><div class="js-quality"></div></div>' +
            '<div class="player__panel-col is-hidden js-versions-col"><h3 class="player__panel-sub">Versão</h3><div class="js-versions"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="player__skip js-skip"></div>' +
        '<div class="player__scenes js-scenes">' +
          '<h2 class="player__panel-title">Cenas</h2>' +
          '<div class="player__scenes-viewport"><div class="player__scenes-row js-scenes-row"></div></div>' +
        '</div>' +
        '<div class="player__upnext js-upnext"></div>' +
        '<div class="player__sleep js-sleep">' +
          '<div class="player__sleep-icon">' + I.get('pause', { size: 40 }) + '</div>' +
          '<div class="player__sleep-body">' +
            '<div class="player__sleep-title">Reprodução encerrada</div>' +
            '<p class="player__sleep-text">O vídeo ficou pausado por 15 minutos, então a sessão foi encerrada no servidor. A posição está salva.</p>' +
            '<div class="player__sleep-hint"><span class="player__sleep-key">OK</span><span class="js-sleep-resume">Continuar</span>' +
              '<span class="player__sleep-key">BACK</span><span>Sair</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="player__info js-info"></div>';
    }

    /* ------------------------------ Tempo ------------------------------ */

    function renderTime() {
      const f = duration > 0 ? Math.max(0, Math.min(1, current / duration)) : 0;
      r.fill.style.transform = 'scaleX(' + f.toFixed(4) + ')';
      U.setTransform(r.knob, Math.round(f * TRACK_W), 0);
      r.elapsed.textContent = U.formatTimecode(current);
      r.remaining.textContent = '-' + U.formatTimecode(Math.max(0, duration - current));
      if (chapters.length > 1) {
        const ci = chapterAt(f);
        if (ci !== chapterShown) {
          chapterShown = ci;
          r.chapter.textContent = chapters[ci].Name || 'Cena ' + (ci + 1);
        }
      }
    }

    /* ------------------- Tempo do título × tempo do vídeo ------------------- */

    function runtimeTicks() {
      return (fullItem && fullItem.RunTimeTicks) || item.RunTimeTicks || 0;
    }

    /** Segundos do título (segmentos/capítulos) → segundos do vídeo (iguais no Jellyfin; no mock, proporcionais). */
    function toVideo(sec) {
      const rt = runtimeTicks() / 10000000;
      return rt && duration ? sec / rt * duration : sec;
    }

    function toTitle(sec) {
      const rt = runtimeTicks() / 10000000;
      return rt && duration ? sec / duration * rt : sec;
    }

    /* ----------------------------- Capítulos ----------------------------- */

    function chapterFraction(i) {
      const rt = runtimeTicks();
      return rt ? Math.max(0, Math.min(1, (chapters[i].StartPositionTicks || 0) / rt)) : 0;
    }

    /** Índice do capítulo na fração f da duração. */
    function chapterAt(f) {
      let index = 0;
      for (let i = 0; i < chapters.length; i++) {
        if (chapterFraction(i) <= f + 0.0001) {
          index = i;
        }
      }
      return index;
    }

    function renderChapters() {
      const show = chapters.length > 1;
      r.chapters.innerHTML = show ? chapters.slice(1).map(function (c, i) {
        return '<span class="player__chapter" style="transform:translate3d(' + Math.round(chapterFraction(i + 1) * TRACK_W) + 'px,0,0)"></span>';
      }).join('') : '';
      U.qs('[data-action="scenes"]', root).classList.toggle('is-hidden', !show);
      chapterShown = -1;
      r.chapter.textContent = '';
    }

    function seekToFraction(f) {
      if (!engine || !duration) {
        return;
      }
      current = Math.max(0, Math.min(duration - 1, f * duration));
      engine.seek(current);
      renderTime();
    }

    function scrollScenes(el) {
      const row = r['scenes-row'];
      const cards = U.qsa('.scene-card', row);
      const last = cards[cards.length - 1];
      const total = last ? last.offsetLeft + last.offsetWidth : 0;
      const offset = Math.max(0, Math.min(total - TRACK_W, el.offsetLeft + el.offsetWidth / 2 - TRACK_W / 2));
      U.setTransform(row, -Math.round(Math.max(0, offset)), 0);
    }

    function openScenes() {
      if (chapters.length < 2) {
        return;
      }
      scenesOpen = true;
      const source = fullItem || item;
      const fallback = Api.getWideImage(item, { width: PREVIEW_W });
      r['scenes-row'].innerHTML = chapters.map(function (c, i) {
        const at = chapterFraction(i) * (runtimeTicks() / 10000000);
        return '<div class="scene-card focusable"' + UI.attrString({ 'data-label': c.Name || 'Cena ' + (i + 1) }) + '>' +
          '<div class="scene-card__img"><img class="card__img js-scene-img" alt=""></div>' +
          '<div class="scene-card__name ellipsis">' + U.escape(c.Name || 'Cena ' + (i + 1)) + '</div>' +
          '<div class="scene-card__time tabular">' + U.formatTimecode(at) + '</div>' +
          '</div>';
      }).join('');
      U.qsa('.js-scene-img', r.scenes).forEach(function (img, i) {
        U.setImage(img, Api.getChapterImageUrl(source, i, PREVIEW_W) || fallback.url, fallback.fallback);
      });
      root.classList.add('is-scenes');
      r.scenes.classList.add('is-open');
      window.App.Focus.setZones([{
        id: 'p-scenes',
        orientation: 'horizontal',
        items: function () { return U.qsa('.scene-card', r.scenes); },
        onFocus: function (el) { scrollScenes(el); },
        onSelect: function (el, i) {
          seekToFraction(chapterFraction(i));
          closeScenes();
        }
      }], { focus: false });
      window.App.Focus.focus('p-scenes', duration ? chapterAt(current / duration) : 0);
    }

    function closeScenes() {
      scenesOpen = false;
      root.classList.remove('is-scenes');
      r.scenes.classList.remove('is-open');
      window.App.Focus.setZones(controlZones(), { focus: false });
      window.App.Focus.focusElement(U.qs('[data-action="scenes"]', root));
      scheduleHide();
    }

    /* ------------------- Prévia ao buscar (Trickplay) ------------------- */

    /** Miniatura do ponto da barra: Trickplay; sem ele, a imagem do capítulo. */
    function showPreview() {
      if (!duration) {
        return;
      }
      const f = Math.max(0, Math.min(1, current / duration));
      const frame = r['preview-frame'];
      const img = r['preview-img'];
      let shown = false;
      if (trick) {
        const index = Math.min(trick.count - 1, Math.floor(toTitle(current) * 1000 / trick.interval));
        const per = trick.cols * trick.rows;
        const tile = Math.floor(index / per);
        const local = index % per;
        const scale = PREVIEW_W / trick.width;
        frame.style.height = Math.round(trick.height * scale) + 'px';
        img.style.width = Math.round(trick.cols * trick.width * scale) + 'px';
        if (tile !== trickTile) {
          trickTile = tile;
          img.src = trick.tileUrl(tile);
        }
        U.setTransform(img, -Math.round((local % trick.cols) * trick.width * scale), -Math.round(Math.floor(local / trick.cols) * trick.height * scale));
        shown = true;
      } else if (chapters.length > 1) {
        const url = Api.getChapterImageUrl(fullItem || item, chapterAt(f), PREVIEW_W);
        if (url) {
          frame.style.height = Math.round(PREVIEW_W * 9 / 16) + 'px';
          img.style.width = PREVIEW_W + 'px';
          U.setTransform(img, 0, 0);
          if (img.getAttribute('src') !== url) {
            img.src = url;
          }
          trickTile = -1;
          shown = true;
        }
      }
      if (!shown) {
        return; // sem imagem: o aviso "+0:30" (seekhint) já basta
      }
      r['preview-time'].textContent = U.formatTimecode(current) +
        (chapters.length > 1 ? ' · ' + (chapters[chapterAt(f)].Name || '') : '');
      U.setTransform(r.preview, Math.max(0, Math.min(TRACK_W - PREVIEW_W, Math.round(f * TRACK_W - PREVIEW_W / 2))), 0);
      r.preview.classList.add('is-visible');
      clearTimeout(previewTimer);
      previewTimer = setTimeout(function () {
        if (r.preview) {
          r.preview.classList.remove('is-visible');
        }
      }, PREVIEW_MS);
    }

    /* --------------------------- Segmentos (8C) --------------------------- */

    function segmentAt(sec) {
      return segments.filter(function (seg) { return sec >= seg.start && sec < seg.end - 1; })[0] || null;
    }

    function skipLabel(seg) {
      return seg.type === 'Outro' && adjacent.next ? 'Próximo episódio' : (SKIP_LABEL[seg.type] || 'Pular');
    }

    function skipVisible() {
      return r.skip.classList.contains('is-open');
    }

    function showSkip(seg) {
      r.skip.innerHTML = UI.button({ label: skipLabel(seg), icon: 'skipNext', variant: 'media', attrs: { 'data-action': 'skip' } });
      r.skip.classList.add('is-open');
    }

    function hideSkip() {
      if (!skipVisible()) {
        return;
      }
      const cur = window.App.Focus.current();
      r.skip.classList.remove('is-open');
      if (cur.zoneId === 'p-skip') {
        window.App.Focus.focus('p-scrub', 0);
      }
    }

    function skipSegment(seg, auto) {
      if (!seg) {
        return;
      }
      hideSkip();
      if (seg.type === 'Outro' && adjacent.next) {
        if (auto) {
          showControls();
          showUpnext(); // contagem: dá para cancelar com "Voltar"
        } else {
          goEpisode(adjacent.next);
        }
        return;
      }
      seekToFraction(Math.min(duration - 1, toVideo(seg.end)) / duration);
      if (auto) {
        window.App.Toast.show(SKIPPED[seg.type] || 'Trecho pulado');
      }
    }

    /** A cada tempo: entrou/saiu de um segmento → botão (ou pulo automático). */
    function updateSegment() {
      if (!segments.length || !duration || upnextOpen) {
        return;
      }
      const seg = segmentAt(toTitle(current));
      if (seg === activeSegment) {
        return;
      }
      activeSegment = seg;
      if (!seg) {
        hideSkip();
        return;
      }
      const mode = window.App.PlayerPrefs.skipMode(seg.type);
      const key = seg.type + '@' + seg.start;
      if (mode === 'auto' && !autoSkipped[key]) {
        autoSkipped[key] = true; // voltando para dentro do trecho, aparece o botão
        skipSegment(seg, true);
        return;
      }
      if (mode === 'off') {
        hideSkip();
        return;
      }
      showSkip(seg);
    }

    /**
     * Relata a posição. opts: { played, stopped, paused }.
     * Converte pela fração (no mock o vídeo de teste não tem a duração do título;
     * no Jellyfin as durações coincidem e a conta dá a posição real).
     */
    function reportProgress(opts) {
      const o = opts || {};
      if (!item || !duration || !item.RunTimeTicks || finished || item._noProgress || sleeping) {
        return; // depois de "visto" ou da sessão encerrada não relata mais (evita reabrir a sessão no servidor)
      }
      if (o.played) {
        finished = true;
      }
      const ticks = Math.round((current / duration) * item.RunTimeTicks);
      const source = currentSource();
      Api.reportProgress(uid(), item.Id, ticks, U.extend(o, {
        playSessionId: playback.sessionId || undefined,
        mediaSourceId: source ? source.id : undefined,
        audioIndex: typeof audioStream === 'number' ? audioStream : undefined,
        subtitleIndex: subtitleStream,
        playMethod: engine && engine.name === 'avplay' ? 'Transcode' : 'DirectPlay'
      })).then(null, function () {
        /* falha de rede ao relatar: não interrompe a reprodução */
      });
      window.App.State.progressDirty = true;
    }

    /* ---------------------------- Controles ---------------------------- */

    function scheduleHide() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        if (!engine || engine.isPaused() || panelOpen || upnextOpen || scenesOpen) {
          return;
        }
        hideControls();
      }, HIDE_MS);
    }

    function showControls(zoneId, index) {
      if (!controlsVisible) {
        controlsVisible = true;
        r.chrome.classList.add('is-visible');
        window.App.Focus.focus(zoneId || 'p-scrub', index || 0);
      } else if (zoneId) {
        window.App.Focus.focus(zoneId, index || 0);
      }
      scheduleHide();
    }

    function hideControls() {
      controlsVisible = false;
      r.chrome.classList.remove('is-visible');
      window.App.Focus.focus('p-scrub', 0); // foco "invisível" na barra
    }

    function flash(iconName) {
      r.flash.innerHTML = I.get(iconName, { size: 64 });
      clearTimeout(flashTimer);
      U.restartAnimation(r.flash, 'is-flashing');
      flashTimer = setTimeout(function () { r.flash.classList.remove('is-flashing'); }, 700);
    }

    function renderPlayButton(paused) {
      const btn = U.qs('[data-action="toggle"]', root);
      btn.innerHTML = I.get(paused ? 'play' : 'pause', { size: 28 });
    }

    /* ----------------------------- Ações ------------------------------- */

    function togglePlay() {
      if (!engine) {
        return;
      }
      if (engine.isPaused()) {
        engine.play();
        flash('play');
      } else {
        engine.pause();
        flash('pause');
        reportProgress({ paused: true });
      }
    }

    function seekBy(seconds) {
      if (!engine || !duration) {
        return;
      }
      current = Math.max(0, Math.min(duration - 1, current + seconds));
      engine.seek(current);
      renderTime();
    }

    /** ←/→: passos maiores quando a tecla é repetida/segurada. */
    function seekKey(dir) {
      const now = Date.now();
      if (now - combo.last < SEEK_COMBO_MS && combo.dir === dir) {
        combo.count += 1;
      } else {
        combo.count = 0;
        combo.total = 0;
      }
      combo.last = now;
      combo.dir = dir;
      const step = SEEK_STEPS[Math.min(combo.count, SEEK_STEPS.length - 1)];
      combo.total += step;
      seekBy(dir * step);
      showPreview();
      r.seekhint.textContent = (dir > 0 ? '+' : '−') + U.formatTimecode(combo.total);
      r.seekhint.className = 'player__seekhint js-seekhint ' + (dir > 0 ? 'is-right' : 'is-left');
      U.restartAnimation(r.seekhint, 'is-flashing');
    }

    function goEpisode(target) {
      if (!target) {
        return;
      }
      reportProgress({ stopped: true });
      window.App.Router.replace('player', { item: target });
    }

    /* ------------------- Pausa longa: encerrar e retomar (D-151) ------------------- */

    function armIdleStop() {
      clearTimeout(idleStopTimer);
      idleStopTimer = setTimeout(function () {
        idleStopTimer = null;
        if (root && engine && ready && engine.isPaused() && !upnextOpen) {
          sleep();
        }
      }, IDLE_STOP_MS);
    }

    function clearIdleStop() {
      clearTimeout(idleStopTimer);
      idleStopTimer = null;
    }

    /** Relata o fim (/Sessions/Playing/Stopped) e solta o motor; a arte do título fica na tela. */
    function sleep() {
      reportProgress({ stopped: true });
      startFraction = duration ? Math.min(0.99, current / duration) : startFraction;
      sleeping = true;
      const position = current;
      if (engine) {
        engine.destroy();
        engine = null;
      }
      current = position; // desmontar o <video> zera o tempo: a barra fica onde parou
      renderTime();
      ready = false;
      document.documentElement.classList.remove('is-avplay');
      root.classList.remove('has-video', 'is-loading');
      if (panelOpen) {
        closePanel();
      }
      if (scenesOpen) {
        closeScenes();
      }
      if (infoOpen) {
        toggleInfo();
      }
      hideSkip();
      U.qs('.js-sleep-resume', root).textContent = 'Continuar de ' + U.formatTimecode(current);
      r.sleep.classList.add('is-open');
      showControls();
    }

    /** Retoma de onde parou: PlaybackInfo novo (sessão nova no servidor) e o motor de novo. */
    function wake() {
      sleeping = false;
      r.sleep.classList.remove('is-open');
      root.classList.add('is-loading');
      const source = currentSource();
      const token = startGuard.next();
      Api.getPlaybackInfo(item.Id, {
        maxBitrate: window.App.PlayerPrefs.get('maxBitrate') || undefined,
        mediaSourceId: source ? source.id : undefined
      }).then(function (info) {
        if (!startGuard.isCurrent(token) || !root || sleeping) {
          return;
        }
        if (info && info.playSessionId) {
          playback.sessionId = info.playSessionId;
        }
        startEngine(false);
      });
    }

    function exit() {
      clearIdleStop();
      reportProgress({ stopped: true });
      window.App.Router.back();
      window.App.PeekModal.resume(); // se o Player foi aberto do Peek, ele reaparece
    }

    function onButton(btn) {
      switch (btn.getAttribute('data-action')) {
        case 'toggle': togglePlay(); break;
        case 'rw': seekBy(-10); break;
        case 'ff': seekBy(10); break;
        case 'prev': goEpisode(adjacent.previous); break;
        case 'next': goEpisode(adjacent.next); break;
        case 'tracks': openPanel(); break;
        case 'info': toggleInfo(); break;
        case 'scenes': openScenes(); break;
        default: break;
      }
      scheduleHide();
    }

    /* ------------------- Informações de reprodução (D-85) ------------------ */

    function streamType() {
      const url = Api.getStreamUrl(item) || '';
      if (/master\.m3u8/.test(url)) {
        return 'HLS (o servidor converte quando preciso)';
      }
      if (/static=true/.test(url)) {
        return 'Reprodução direta (arquivo original)';
      }
      return 'Vídeo de teste (demonstração)';
    }

    function pick(list, label) {
      const hit = (list || []).filter(function (p) { return p[0] === label; })[0];
      return hit ? hit[1] : '';
    }

    function join(parts) {
      return parts.filter(Boolean).join(' · ');
    }

    function infoRows() {
      const stats = (engine && engine.getStats) ? engine.getStats() : {};
      const media = Api.getMediaInfo(fullItem || item);
      const rows = [
        ['Reprodutor', stats.player || '—'],
        ['Tipo de stream', streamType()],
        ['Dimensões', join(['1920×1080', stats.width ? stats.width + '×' + stats.height : ''])],
        ['Quadros perdidos', stats.dropped === undefined ? '' : stats.dropped + ' de ' + stats.decoded],
        ['Buffer', stats.buffered === undefined ? '' : Math.round(stats.buffered) + ' s à frente']
      ];
      const original = [];
      if (media) {
        const audio = media.audio[0] || [];
        original.push(
          ['Formato', join([pick(media.file, 'Formato'), pick(media.file, 'Tamanho'), pick(media.file, 'Bitrate total')])],
          ['Vídeo', join([pick(media.video, 'Codec'), pick(media.video, 'Perfil'), pick(media.video, 'Nível') ? 'Lv ' + pick(media.video, 'Nível') : '',
            pick(media.video, 'Resolução'), pick(media.video, 'Taxa de quadros'), pick(media.video, 'Bitrate')])],
          ['Profundidade', join([pick(media.video, 'Profundidade de bits'), pick(media.video, 'Formato de pixel'), pick(media.video, 'Intervalo')])],
          ['Cores', join([pick(media.video, 'Espaço de cor'), pick(media.video, 'Transferência'), pick(media.video, 'Cores primárias')])],
          ['Áudio', join([pick(audio, 'Codec'), pick(audio, 'Perfil'), pick(audio, 'Canais'), pick(audio, 'Bitrate'), pick(audio, 'Taxa de amostra')])]
        );
      }
      function block(title, list) {
        const lines = list.filter(function (p) { return p[1]; });
        if (!lines.length) {
          return '';
        }
        return '<h3 class="player__info-head">' + U.escape(title) + '</h3>' + lines.map(function (p) {
          return '<div class="player__info-row"><span class="player__info-label">' + U.escape(p[0]) + '</span>' +
            '<span class="player__info-value">' + U.escape(p[1]) + '</span></div>';
        }).join('');
      }
      return block('Informação de reprodução', rows) + block('Mídia original', original);
    }

    function renderInfo() {
      if (infoOpen && root) {
        r.info.innerHTML = infoRows();
      }
    }

    function toggleInfo() {
      infoOpen = !infoOpen;
      r.info.classList.toggle('is-open', infoOpen);
      clearInterval(infoTimer);
      if (!infoOpen) {
        return;
      }
      renderInfo();
      infoTimer = setInterval(renderInfo, 1000);
      // Itens das filas não trazem MediaSources: busca o item completo uma vez
      if (!fullItem && item) {
        Api.getItem(uid(), item.Id).then(function (full) {
          fullItem = full;
          renderInfo();
        }, function () { /* sem dados do arquivo: mostra só a reprodução */ });
      }
    }

    /* ------------------------ Áudio e legendas -------------------------- */

    function currentSource() {
      return playback.sources[playback.sourceIndex] || null;
    }

    function streamsOf(type) {
      const source = currentSource();
      return source ? source.streams.filter(function (st) { return st.Type === type; }) : [];
    }

    function streamByIndex(index) {
      const source = currentSource();
      return source ? source.streams.filter(function (st) { return st.Index === index; })[0] || null : null;
    }

    function isAvplay() {
      return !!engine && engine.name === 'avplay';
    }

    /** Parâmetros do stream (PlaybackInfo); sem ele, a URL antiga (padrões do arquivo). */
    function streamOptions() {
      const source = currentSource();
      const max = window.App.PlayerPrefs.get('maxBitrate');
      if (!source) {
        return { maxBitrate: max || undefined };
      }
      return {
        mediaSourceId: source.id,
        audioIndex: typeof audioStream === 'number' ? audioStream : undefined,
        subtitleIndex: subtitleStream,
        maxBitrate: max || undefined,
        playSessionId: playback.sessionId || undefined
      };
    }

    /** PC: legenda de texto por <track>; TV: já vem queimada no HLS. */
    function applyTextTrack() {
      if (!engine || isAvplay() || typeof engine.setTextTrack !== 'function') {
        return;
      }
      const source = currentSource();
      const st = subtitleStream >= 0 ? streamByIndex(subtitleStream) : null;
      engine.setTextTrack(st && Api.isTextSubtitle(st) ? Api.getSubtitleUrl(item, source.id, st.Index) : null);
    }

    /** Reabre o stream na mesma posição (troca de faixa/versão na TV). */
    function reloadStream() {
      if (!engine) {
        return;
      }
      startFraction = duration ? Math.min(0.99, current / duration) : startFraction;
      quietResume = true;
      root.classList.add('is-loading');
      startEngine(false);
    }

    /** Opções das colunas: faixas reais (PlaybackInfo) ou, sem elas, os idiomas do item. */
    function audioOptions() {
      const list = streamsOf('Audio');
      if (list.length) {
        return list.map(function (st) {
          return { value: st.Index, label: Api.describeStream(st), selected: st.Index === audioStream };
        });
      }
      const langs = Api.getLanguages(item).audio;
      return (langs.length ? langs : ['Original']).map(function (label, i) {
        return { value: i, label: label, selected: i === audioIndex, legacy: true };
      });
    }

    function subtitleOptions() {
      if (currentSource()) {
        return [{ value: -1, label: 'Desativadas', selected: subtitleStream < 0 }].concat(streamsOf('Subtitle').map(function (st) {
          return { value: st.Index, label: Api.describeStream(st), selected: st.Index === subtitleStream };
        }));
      }
      return ['Desativadas'].concat(Api.getLanguages(item).subtitles).map(function (label, i) {
        return { value: i - 1, label: label, selected: i - 1 === subtitleIndex, legacy: true };
      });
    }

    function versionOptions() {
      if (playback.sources.length < 2) {
        return [];
      }
      return playback.sources.map(function (source, i) {
        const mbps = source.bitrate ? ' · ' + Math.round(source.bitrate / 1000000) + ' Mbps' : '';
        return { value: i, label: (source.name || 'Versão ' + (i + 1)) + mbps, selected: i === playback.sourceIndex };
      });
    }

    /** Teto de qualidade (mesma preferência de Ajustes; vale no HLS da TV). */
    function qualityOptions() {
      const current = window.App.PlayerPrefs.get('maxBitrate');
      return window.App.PlayerPrefs.options('maxBitrate').map(function (o) {
        return { value: o.value, label: o.label, selected: o.value === current };
      });
    }

    function renderPanel() {
      function option(o) {
        return '<div class="player__option focusable' + (o.selected ? ' is-selected' : '') + '"' + UI.attrString({ 'data-label': o.label }) + '>' +
          '<span class="player__option-check">' + (o.selected ? I.get('check', { size: 24 }) : '') + '</span>' +
          '<span class="ellipsis">' + U.escape(o.label) + '</span></div>';
      }
      const versions = versionOptions();
      r.audio.innerHTML = audioOptions().map(option).join('');
      r.subs.innerHTML = subtitleOptions().map(option).join('');
      r.versions.innerHTML = versions.map(option).join('');
      r.quality.innerHTML = qualityOptions().map(option).join('');
      r['versions-col'].classList.toggle('is-hidden', !versions.length);
      r.panel.classList.toggle('has-versions', versions.length > 0);
    }

    function selectAudio(i) {
      const o = audioOptions()[i];
      if (o.legacy) {
        audioIndex = o.value;
        engine.setAudioTrack(o.value);
      } else {
        audioStream = o.value;
        if (isAvplay()) {
          reloadStream();
        }
      }
      renderPanel();
      window.App.Toast.show('Áudio: ' + o.label + (o.legacy || isAvplay() ? '' : ' · no PC toca a faixa padrão do arquivo'));
    }

    function selectSubtitle(i) {
      const o = subtitleOptions()[i];
      let note = '';
      if (o.legacy) {
        subtitleIndex = o.value;
        engine.setSubtitle(o.value);
      } else {
        subtitleStream = o.value;
        if (isAvplay()) {
          reloadStream();
        } else {
          const st = streamByIndex(o.value);
          if (st && !Api.isTextSubtitle(st)) {
            note = ' · legenda de imagem: aparece só na TV';
          }
          applyTextTrack();
        }
      }
      renderPanel();
      window.App.Toast.show('Legendas: ' + o.label + note);
    }

    function selectQuality(i) {
      const o = qualityOptions()[i];
      if (o.selected) {
        return;
      }
      window.App.PlayerPrefs.set('maxBitrate', o.value);
      renderPanel();
      if (isAvplay()) {
        reloadStream();
      }
      window.App.Toast.show('Qualidade: ' + o.label + (isAvplay() ? '' : ' · no PC toca o arquivo original'));
    }

    function selectVersion(i) {
      if (i === playback.sourceIndex) {
        return;
      }
      playback.sourceIndex = i;
      const source = currentSource();
      audioStream = source.defaultAudio;
      subtitleStream = source.defaultSubtitle;
      trick = Api.getTrickplay(fullItem || item, source.id);
      trickTile = -1;
      renderPanel();
      reloadStream();
      window.App.Toast.show('Versão: ' + (source.name || 'Versão ' + (i + 1)));
    }

    function panelZones() {
      return [
        {
          id: 'p-audio',
          orientation: 'vertical',
          items: function () { return U.qsa('.player__option', r.audio); },
          onSelect: function (el, i) { selectAudio(i); }
        },
        {
          id: 'p-subs',
          orientation: 'vertical',
          items: function () { return U.qsa('.player__option', r.subs); },
          onSelect: function (el, i) { selectSubtitle(i); }
        },
        {
          id: 'p-quality',
          orientation: 'vertical',
          items: function () { return U.qsa('.player__option', r.quality); },
          onSelect: function (el, i) { selectQuality(i); }
        },
        {
          id: 'p-versions',
          orientation: 'vertical',
          items: function () { return U.qsa('.player__option', r.versions); },
          onSelect: function (el, i) { selectVersion(i); }
        }
      ];
    }

    function controlZones() {
      return [
        {
          // Botão "Pular abertura/…" (8C): ↑ da barra chega nele
          id: 'p-skip',
          orientation: 'horizontal',
          items: function () { return skipVisible() ? U.qsa('.btn', r.skip) : []; },
          onSelect: function () { skipSegment(activeSegment, false); }
        },
        {
          id: 'p-scrub',
          orientation: 'horizontal',
          items: function () { return [r.scrub]; },
          onSelect: togglePlay,
          nav: {
            left: function () { seekKey(-1); scheduleHide(); return true; },
            right: function () { seekKey(1); scheduleHide(); return true; }
          }
        },
        {
          id: 'p-buttons',
          orientation: 'horizontal',
          items: function () { return U.qsa('.player__controls .btn', root); },
          onSelect: onButton
        }
      ];
    }

    function openPanel() {
      panelOpen = true;
      renderPanel();
      r.panel.classList.add('is-open');
      window.App.Focus.setZones(panelZones(), { focus: false });
      window.App.Focus.focus('p-audio', Math.max(0, audioOptions().findIndex(function (o) { return o.selected; })));
    }

    function closePanel() {
      panelOpen = false;
      r.panel.classList.remove('is-open');
      window.App.Focus.setZones(controlZones(), { focus: false });
      window.App.Focus.focusElement(U.qs('[data-action="tracks"]', root));
      scheduleHide();
    }

    /* ------------------------------ A seguir ---------------------------- */

    function showUpnext() {
      const next = adjacent.next;
      if (upnextOpen || !next) {
        return;
      }
      hideSkip();
      upnextOpen = true;
      let seconds = UPNEXT_SECONDS;
      r.upnext.innerHTML =
        '<div class="player__upnext-thumb"><img class="card__img js-upnext-img" alt=""></div>' +
        '<div class="player__upnext-body">' +
          '<div class="player__upnext-label">A seguir · <span class="js-count">' + seconds + 's</span></div>' +
          '<div class="player__upnext-title ellipsis">' + U.escape([U.formatEpisode(next), next.Name].filter(Boolean).join(' · ')) + '</div>' +
          '<div class="btn-row">' +
            UI.button({ label: 'Assistir agora', icon: 'play', variant: 'media', attrs: { 'data-action': 'now' } }) +
            UI.button({ label: 'Voltar', variant: 'media-ghost', attrs: { 'data-action': 'back' } }) +
          '</div>' +
        '</div>';
      const src = Api.getWideImage(next, { width: 384 });
      U.setImage(U.qs('.js-upnext-img', r.upnext), src.url, src.fallback);
      r.upnext.classList.add('is-open');
      window.App.Focus.setZones([{
        id: 'p-upnext',
        orientation: 'horizontal',
        items: function () { return U.qsa('.btn', r.upnext); },
        onSelect: function (btn) {
          if (btn.getAttribute('data-action') === 'now') {
            goEpisode(next);
          } else {
            exit();
          }
        }
      }], { focus: false });
      window.App.Focus.focus('p-upnext', 0);

      upnextTimer = setInterval(function () {
        seconds -= 1;
        const count = U.qs('.js-count', r.upnext);
        if (count) {
          count.textContent = seconds + 's';
        }
        if (seconds <= 0) {
          clearInterval(upnextTimer);
          goEpisode(next);
        }
      }, 1000);
    }

    function onEnded() {
      reportProgress({ played: true });
      if (upnextOpen) {
        return; // "A seguir" já aberto pelos créditos (8C)
      }
      if (adjacent.next) {
        showControls();
        showUpnext();
      } else {
        window.App.Toast.show('Fim de "' + (item.SeriesName || item.Name) + '"');
        setTimeout(function () {
          if (root) {
            exit();
          }
        }, 1500);
      }
    }

    /* ------------------------------ Motor ------------------------------- */

    function startEngine(simulated) {
      const stage = r.stage;
      if (engine) {
        engine.destroy();
      }
      root.classList.toggle('is-simulated', !!simulated);
      ready = false;
      engine = window.App.PlayerEngine.create(stage, {
        onReady: function (d) {
          ready = true;
          duration = d;
          root.classList.remove('is-loading');
          renderTime();
          if (startFraction > 0 && !quietResume) {
            window.App.Toast.show('Continuando de ' + U.formatTimecode(startFraction * d));
          }
          quietResume = false;
        },
        onTime: function (cur, d) {
          if (sleeping) {
            return; // avisos atrasados do motor já desmontado (zerariam a posição)
          }
          current = cur;
          if (d && isFinite(d)) {
            duration = d;
          }
          renderTime();
          updateSegment();
        },
        onState: function (state, info) {
          if (sleeping) {
            return;
          }
          root.classList.toggle('is-loading', state === 'buffering');
          if (state === 'playing') {
            clearIdleStop();
            root.classList.add('has-video');
            renderPlayButton(false);
          } else if (state === 'paused') {
            armIdleStop();
            renderPlayButton(true);
            showControls();
          } else if (state === 'ended') {
            renderPlayButton(true);
            onEnded();
          } else if (state === 'error') {
            if (info && info.engine === 'html5' && !simulated) {
              root.classList.remove('has-video');
              window.App.Toast.show('Vídeo de teste indisponível — usando simulação');
              startEngine(true);
            } else {
              window.App.Toast.show('Não foi possível reproduzir este título');
            }
          }
        }
      }, { simulated: simulated, duration: item.RunTimeTicks ? item.RunTimeTicks / 10000000 : 1800 });

      document.documentElement.classList.toggle('is-avplay', engine.name === 'avplay');
      engine.load(Api.getStreamUrl(item, streamOptions()), startFraction);
      applyTextTrack();
    }

    /** Série → episódio de "Continuar" (em andamento → próximo não visto → primeiro). */
    function resolveTarget(target) {
      if (target.Type !== 'Series') {
        return Promise.resolve(target);
      }
      return Api.getEpisodes(target.Id).then(function (eps) {
        return eps.find(function (e) { return e.UserData.PlaybackPositionTicks > 0 && !e.UserData.Played; }) ||
          eps.find(function (e) { return !e.UserData.Played; }) || eps[0];
      });
    }

    function start(target) {
      item = target;
      fullItem = null;
      playback = { sessionId: null, sources: [], sourceIndex: 0 };
      audioStream = null;
      subtitleStream = -1;
      segments = [];
      activeSegment = null;
      autoSkipped = {};
      chapters = [];
      trick = null;
      trickTile = -1;
      const isEpisode = item.Type === 'Episode';
      r.title.textContent = isEpisode ? item.SeriesName : item.Name;
      r.subtitle.textContent = isEpisode ? [U.formatEpisode(item), item.Name].filter(Boolean).join(' · ') : Api.getMetaLine(item);
      const poster = Api.getBackdropImage(item, { width: 1920 });
      U.setImage(r.poster, poster.url, poster.fallback);

      const ud = item.UserData || {};
      const progress = Api.getProgress(item);
      startFraction = !ud.Played && progress > 0.01 && progress < 0.95 ? progress : 0;

      const navButtons = { prev: U.qs('[data-action="prev"]', root), next: U.qs('[data-action="next"]', root) };
      navButtons.prev.classList.add('is-disabled');
      navButtons.next.classList.add('is-disabled');
      if (isEpisode) {
        const token = guard.next();
        Api.getAdjacentEpisodes(item.Id).then(function (adj) {
          if (!guard.isCurrent(token) || !root) {
            return;
          }
          adjacent = adj;
          navButtons.prev.classList.toggle('is-disabled', !adj.previous);
          navButtons.next.classList.toggle('is-disabled', !adj.next);
        }, function () {
          /* sem vizinhos (falha de rede): ⏮/⏭ continuam desabilitados */
        });
      } else {
        // Filme: sem episódios vizinhos (ocultos e fora do foco)
        navButtons.prev.classList.add('is-hidden', 'is-disabled');
        navButtons.next.classList.add('is-hidden', 'is-disabled');
      }

      // 8C: item completo (capítulos, trickplay), PlaybackInfo (versões, faixas
      // padrão da conta) e segmentos — cada um com recuo; depois o motor
      const token = startGuard.next();
      Promise.all([
        Api.getItem(uid(), item.Id).then(null, function () { return null; }),
        Api.getPlaybackInfo(item.Id, { maxBitrate: window.App.PlayerPrefs.get('maxBitrate') || undefined }),
        Api.getSegments(item.Id)
      ]).then(function (res) {
        if (!startGuard.isCurrent(token) || !root) {
          return;
        }
        fullItem = res[0];
        if (res[1] && res[1].sources.length) {
          playback = { sessionId: res[1].playSessionId, sources: res[1].sources, sourceIndex: 0 };
          audioStream = currentSource().defaultAudio;
          subtitleStream = currentSource().defaultSubtitle;
        }
        segments = res[2] || [];
        chapters = (fullItem && fullItem.Chapters) || [];
        trick = Api.getTrickplay(fullItem || item, currentSource() ? currentSource().id : item.Id);
        renderChapters();
        startEngine(false);
        reportTimer = setInterval(function () {
          if (engine && !engine.isPaused()) {
            reportProgress();
          }
        }, REPORT_MS);
      });
      showControls();
    }

    /* -------------------------- Ciclo de vida -------------------------- */

    /** Teclas vistas antes da navegação (D-52). */
    function intercept(action) {
      if (sleeping) {
        if (action === 'SELECT' || action === 'PLAY_PAUSE' || action === 'PLAY') {
          wake();
          return true;
        }
        return action !== 'BACK'; // BACK sai (onBack); o resto não faz nada
      }
      if (!engine) {
        return action !== 'BACK'; // carregando: só BACK passa
      }
      if (!ready && (action === 'SELECT' || action === 'PLAY_PAUSE' || action === 'PLAY' || action === 'PAUSE')) {
        return true; // ainda preparando: um OK aqui pausaria o início automático
      }
      if (upnextOpen) {
        return false; // navegação normal entre "Assistir agora" e "Voltar"
      }
      if (scenesOpen) {
        if (action === 'BACK') {
          closeScenes();
          return true;
        }
        return false;
      }
      if (panelOpen) {
        if (action === 'BACK') {
          closePanel();
          return true;
        }
        return false;
      }
      if (action === 'BACK') {
        if (infoOpen) {
          toggleInfo(); // BACK fecha primeiro o quadro de informações
          return true;
        }
        return false;
      }
      if (action === 'STOP') {
        exit();
        return true;
      }
      if (action === 'FF' || action === 'RW') {
        seekBy(action === 'FF' ? 30 : -30);
        showControls();
        return true;
      }
      if (action === 'PLAY_PAUSE' || action === 'PLAY' || action === 'PAUSE') {
        if (action === 'PLAY_PAUSE' || (action === 'PLAY') === engine.isPaused()) {
          togglePlay();
        }
        showControls();
        return true;
      }
      if (!controlsVisible) {
        // Botão "Pular…" na tela: OK pula direto (como nos apps de streaming)
        if (action === 'SELECT' && skipVisible()) {
          skipSegment(activeSegment, false);
          return true;
        }
        if (action === 'LEFT' || action === 'RIGHT') {
          seekKey(action === 'RIGHT' ? 1 : -1);
          showControls('p-scrub', 0);
        } else if (action === 'SELECT') {
          togglePlay();
          showControls('p-scrub', 0);
        } else if (action === 'DOWN') {
          showControls('p-buttons', 2);
        } else {
          showControls('p-scrub', 0);
        }
        return true; // com os controles ocultos, toda tecla só os revela
      }
      scheduleHide();
      return false;
    }

    function mount(container, params) {
      root = container;
      root.classList.add('player', 'is-loading');
      root.innerHTML = template();
      ['stage', 'poster', 'flash', 'seekhint', 'chrome', 'title', 'subtitle', 'scrub', 'fill', 'knob', 'elapsed', 'remaining',
        'panel', 'audio', 'subs', 'upnext', 'info', 'chapters', 'chapter', 'preview', 'preview-frame', 'preview-img', 'preview-time',
        'versions', 'versions-col', 'quality', 'skip', 'scenes', 'scenes-row', 'sleep'].forEach(function (key) {
        r[key] = U.qs('.js-' + key, root);
      });

      window.App.Focus.pushLayer('screen', controlZones(), { initialZone: 'p-scrub', intercept: intercept });

      // App em segundo plano (TV): pausa
      const onVisibility = function () {
        if (document.hidden && engine && !engine.isPaused()) {
          engine.pause();
          reportProgress({ paused: true });
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      unsubscribers.push(function () { document.removeEventListener('visibilitychange', onVisibility); });

      const target = params && params.item;
      if (!target) {
        window.App.Toast.show('Nada para reproduzir');
        return;
      }
      resolveTarget(target).then(function (resolved) {
        if (root) {
          start(resolved);
        }
      }, function (err) {
        U.toastError('Reprodução')(err);
        if (root) {
          window.App.Router.back();
        }
      });
    }

    function unmount() {
      guard.cancel();
      startGuard.cancel();
      clearTimeout(previewTimer);
      clearTimeout(hideTimer);
      clearTimeout(flashTimer);
      clearInterval(reportTimer);
      clearInterval(upnextTimer);
      clearInterval(infoTimer);
      clearIdleStop();
      unsubscribers.forEach(function (off) { off(); });
      unsubscribers = [];
      if (engine) {
        engine.destroy();
        engine = null;
      }
      document.documentElement.classList.remove('is-avplay');
      root = null;
    }

    function onBack() {
      if (upnextOpen) {
        clearInterval(upnextTimer);
      }
      exit();
      return true;
    }

    /** Tela de descanso (8E): só com o vídeo pausado ou a sessão encerrada (carregando ou tocando = acordado). */
    function keepAwake() {
      if (sleeping) {
        return false;
      }
      return !engine || !ready || !engine.isPaused();
    }

    return {
      mount: mount,
      unmount: unmount,
      onBack: onBack,
      keepAwake: keepAwake
    };
  }

  return { create: create };
})();

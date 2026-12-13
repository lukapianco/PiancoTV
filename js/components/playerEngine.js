/* ==========================================================================
   playerEngine.js — Motores de reprodução (App.PlayerEngine)

   Mesma interface para três implementações:
     'avplay'    — Samsung Tizen (webapis.avplay). O vídeo é desenhado numa
                   camada de hardware ATRÁS da página: a página precisa ficar
                   transparente (classe html.is-avplay, aplicada pelo Player).
     'html5'     — <video> (navegador do PC, testes).
     'simulated' — sem vídeo: o tempo corre por timer. Usado quando o vídeo
                   de teste não carrega (offline) — a UI continua testável.

   const engine = App.PlayerEngine.create(container, callbacks, { simulated, duration });
   callbacks: onReady(duration), onTime(current, duration), onState(state, info)
     state: 'buffering' | 'playing' | 'paused' | 'ended' | 'error'
   engine: name, load(url, startFraction), play(), pause(), isPaused(), seek(seconds),
           getTime(), getDuration(), setAudioTrack(n), setSubtitle(n | -1), destroy()
           getStats() → { player, width, height, dropped, decoded, buffered } (D-85)
           setTextTrack(url | null) → legenda WebVTT externa (só HTML5; 8C). O VTT
             é baixado por fetch e vira Blob: o <track> de outra origem seria barrado.
   ========================================================================== */
window.App = window.App || {};

window.App.PlayerEngine = (function () {
  'use strict';

  const READY_TIMEOUT_MS = 9000; // sem metadados nesse tempo → erro (o Player cai na simulação)

  function noop() {}

  /* ----------------------------- HTML5 <video> ----------------------------- */

  function html5(container, cb) {
    const video = document.createElement('video');
    video.className = 'player__video';
    video.preload = 'auto';
    container.appendChild(video);

    let startFraction = 0;
    let ready = false;
    let destroyed = false;
    let readyTimer = null;
    let textTrack = null;   // <track> atual
    let textBlob = null;    // URL do Blob do VTT (revogada ao trocar)
    let textToken = 0;

    function clearText() {
      if (textTrack && textTrack.parentNode) {
        textTrack.parentNode.removeChild(textTrack);
      }
      if (textBlob) {
        URL.revokeObjectURL(textBlob);
      }
      textTrack = null;
      textBlob = null;
    }

    function setTextTrack(url) {
      const token = ++textToken;
      clearText();
      if (!url) {
        return;
      }
      fetch(url).then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.text();
      }).then(function (vtt) {
        if (token !== textToken || destroyed) {
          return;
        }
        textBlob = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
        const t = document.createElement('track');
        t.kind = 'subtitles';
        t.src = textBlob;
        t.default = true;
        video.appendChild(t);
        textTrack = t;
        t.track.mode = 'showing';
      }).catch(function (e) {
        console.warn('[Player] legenda indisponível', e);
      });
    }

    function fail(reason) {
      if (destroyed) {
        return;
      }
      clearTimeout(readyTimer);
      cb.onState('error', { engine: 'html5', reason: reason });
    }

    video.addEventListener('loadedmetadata', function () {
      ready = true;
      clearTimeout(readyTimer);
      const duration = video.duration;
      if (startFraction > 0 && isFinite(duration)) {
        video.currentTime = startFraction * duration;
      }
      cb.onReady(duration);
    });
    video.addEventListener('timeupdate', function () { cb.onTime(video.currentTime, video.duration); });
    video.addEventListener('playing', function () { cb.onState('playing'); });
    video.addEventListener('pause', function () { cb.onState('paused'); });
    video.addEventListener('waiting', function () { cb.onState('buffering'); });
    video.addEventListener('ended', function () { cb.onState('ended'); });
    video.addEventListener('error', function () { fail('media-error'); });

    function play() {
      const p = video.play();
      if (p && typeof p.then === 'function') {
        // Autoplay bloqueado (sem gesto do usuário): fica pausado esperando o OK
        p.then(noop, function () { cb.onState('paused'); });
      }
    }

    return {
      name: 'html5',
      load: function (url, fraction) {
        startFraction = fraction || 0;
        readyTimer = setTimeout(function () {
          if (!ready) {
            fail('timeout');
          }
        }, READY_TIMEOUT_MS);
        video.src = url;
        play();
      },
      play: play,
      pause: function () { video.pause(); },
      isPaused: function () { return video.paused; },
      seek: function (seconds) { video.currentTime = seconds; },
      getTime: function () { return video.currentTime; },
      getDuration: function () { return video.duration; },
      getStats: function () {
        let ahead = 0;
        const b = video.buffered;
        for (let i = 0; i < b.length; i++) {
          if (b.start(i) <= video.currentTime && b.end(i) >= video.currentTime) {
            ahead = b.end(i) - video.currentTime;
          }
        }
        return {
          player: 'Player de vídeo HTML5',
          width: video.videoWidth, height: video.videoHeight,
          dropped: video.webkitDroppedFrameCount, decoded: video.webkitDecodedFrameCount,
          buffered: ahead
        };
      },
      setAudioTrack: noop,  // <video> com MP4 não expõe trilhas de forma portátil
      setSubtitle: noop,
      setTextTrack: setTextTrack,
      destroy: function () {
        destroyed = true;
        clearText();
        clearTimeout(readyTimer);
        video.pause();
        video.removeAttribute('src');
        video.load();
        if (video.parentNode) {
          video.parentNode.removeChild(video);
        }
      }
    };
  }

  /* ------------------------- Samsung AVPlay (Tizen) ------------------------ */

  function avplay(container, cb) {
    const av = window.webapis.avplay;
    // AVPlay exige um <object type="application/avplayer"> no DOM
    const object = document.createElement('object');
    object.type = 'application/avplayer';
    object.className = 'player__avplay';
    container.appendChild(object);

    let duration = 0;
    let current = 0;
    let paused = true;
    let destroyed = false;

    function safe(fn) {
      try {
        return fn();
      } catch (e) {
        console.error('[AVPlay]', e);
        return undefined;
      }
    }

    function tracks(type) {
      const all = safe(function () { return av.getTotalTrackInfo(); }) || [];
      return all.filter(function (t) { return t.type === type; });
    }

    return {
      name: 'avplay',
      load: function (url, fraction) {
        try {
          av.open(url);
          av.setDisplayRect(0, 0, 1920, 1080);
          safe(function () { av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX'); });
          av.setListener({
            onbufferingstart: function () { cb.onState('buffering'); },
            onbufferingcomplete: function () { cb.onState(paused ? 'paused' : 'playing'); },
            oncurrentplaytime: function (ms) {
              current = ms / 1000;
              cb.onTime(current, duration);
            },
            onstreamcompleted: function () { cb.onState('ended'); },
            onerror: function (e) { cb.onState('error', { engine: 'avplay', reason: e }); }
          });
          av.prepareAsync(function () {
            if (destroyed) {
              return;
            }
            duration = av.getDuration() / 1000;
            cb.onReady(duration);
            const target = fraction > 0 ? Math.floor(fraction * duration * 1000) : 0;
            if (target) {
              safe(function () { av.seekTo(target, noop, noop); });
            }
            av.play();
            paused = false;
            cb.onState('playing');
            // Rede: às vezes o play() logo após o prepare não pega; insiste uma vez.
            // E no HLS transcodificado (troca de qualidade/faixa) o seekTo feito em
            // READY pode ser ignorado: já tocando, confere a posição e pula de novo.
            setTimeout(function () {
              if (destroyed) {
                return;
              }
              const state = safe(function () { return av.getState(); });
              if (!paused && (state === 'READY' || state === 'PAUSED')) {
                safe(function () { av.play(); });
              }
              const now = safe(function () { return av.getCurrentTime(); }) || 0;
              if (target && now < target - 3000) {
                current = target / 1000;
                safe(function () { av.seekTo(target, noop, noop); });
              }
            }, 1500);
          }, function (e) {
            cb.onState('error', { engine: 'avplay', reason: e });
          });
        } catch (e) {
          cb.onState('error', { engine: 'avplay', reason: e });
        }
      },
      play: function () {
        safe(function () { av.play(); });
        paused = false;
        cb.onState('playing');
      },
      pause: function () {
        safe(function () { av.pause(); });
        paused = true;
        cb.onState('paused');
      },
      isPaused: function () { return paused; },
      seek: function (seconds) {
        current = seconds;
        safe(function () { av.seekTo(Math.floor(seconds * 1000), noop, noop); });
      },
      getTime: function () { return current; },
      getDuration: function () { return duration; },
      getStats: function () {
        // AVPlay: largura/altura vêm do extra_info (JSON) da trilha de vídeo atual
        const info = safe(function () { return av.getCurrentStreamInfo(); }) || [];
        const video = info.filter(function (t) { return t.type === 'VIDEO'; })[0];
        const extra = video ? safe(function () { return JSON.parse(video.extra_info); }) || {} : {};
        return { player: 'AVPlay (Samsung)', width: extra.Width, height: extra.Height };
      },
      setTextTrack: noop, // TV: legenda vai queimada no HLS (SubtitleMethod=Encode)
      setAudioTrack: function (n) {
        const list = tracks('AUDIO');
        if (list[n]) {
          safe(function () { av.setSelectTrack('AUDIO', list[n].index); });
        }
      },
      setSubtitle: function (n) {
        const list = tracks('TEXT');
        if (n < 0 || !list[n]) {
          safe(function () { av.setSilentSubtitle(true); });
          return;
        }
        safe(function () {
          av.setSilentSubtitle(false);
          av.setSelectTrack('TEXT', list[n].index);
        });
      },
      destroy: function () {
        destroyed = true;
        safe(function () { av.stop(); });
        safe(function () { av.close(); });
        if (object.parentNode) {
          object.parentNode.removeChild(object);
        }
      }
    };
  }

  /* ------------------------------ Simulação ------------------------------- */

  function simulated(container, cb, opts) {
    const TICK_MS = 250;
    const duration = (opts && opts.duration) || 1800;
    let current = 0;
    let paused = true;
    let timer = null;
    let readyTimer = null;

    function stop() {
      clearInterval(timer);
      timer = null;
    }

    function play() {
      if (!paused) {
        return;
      }
      paused = false;
      timer = setInterval(function () {
        current = Math.min(duration, current + TICK_MS / 1000);
        cb.onTime(current, duration);
        if (current >= duration) {
          stop();
          paused = true;
          cb.onState('ended');
        }
      }, TICK_MS);
      cb.onState('playing');
    }

    function pause() {
      stop();
      paused = true;
      cb.onState('paused');
    }

    return {
      name: 'simulated',
      load: function (url, fraction) {
        current = (fraction || 0) * duration;
        readyTimer = setTimeout(function () {
          cb.onReady(duration);
          cb.onTime(current, duration);
          play();
        }, 300);
      },
      play: play,
      pause: pause,
      isPaused: function () { return paused; },
      seek: function (seconds) {
        current = Math.max(0, Math.min(duration, seconds));
        cb.onTime(current, duration);
      },
      getTime: function () { return current; },
      getDuration: function () { return duration; },
      getStats: function () { return { player: 'Simulação (sem vídeo)' }; },
      setAudioTrack: noop,
      setSubtitle: noop,
      setTextTrack: noop,
      destroy: function () {
        clearTimeout(readyTimer);
        stop();
      }
    };
  }

  function hasAvplay() {
    return !!(window.webapis && window.webapis.avplay);
  }

  function create(container, callbacks, options) {
    const opts = options || {};
    if (opts.simulated) {
      return simulated(container, callbacks, opts);
    }
    return hasAvplay() ? avplay(container, callbacks) : html5(container, callbacks);
  }

  return {
    create: create,
    hasAvplay: hasAvplay
  };
})();

/* ==========================================================================
   settings.js — Ajustes (App.SettingsScreen). Ver .ai/04-SCREENS-SPEC.md §6.

   Lista à esquerda + painel à direita descrevendo o item focado.
   Aparência: OK, ← ou → alternam o tema na hora (salvo em localStorage).
   Player (8C): Qualidade máxima, Abertura e resumo, Créditos e prévia —
   OK/→ avançam e ← volta a opção (App.PlayerPrefs, localStorage app.player.*).
   Tela de descanso (8E): mesmo comportamento (App.Screensaver.prefs,
   localStorage app.screensaver.delay).
   ← nos demais itens, ↑ no topo e BACK abrem o menu lateral.
   ========================================================================== */
window.App = window.App || {};

window.App.SettingsScreen = (function () {
  'use strict';

  function create() {
    const U = window.App.Utils;
    const I = window.App.Icons;
    let root = null;
    let list = null;
    let aside = null;
    let unsubscribers = [];

    function themeLabel() {
      return window.App.Theme.isDark() ? 'Escuro' : 'Claro';
    }

    /** " · Radar: TMDB ok, AniList ok" (só com servidor real; o mock tem Radar próprio). */
    function radarInfo() {
      if (!window.App.Radar || window.App.Api.describeSource().name !== 'jellyfin') {
        return '';
      }
      const r = window.App.Radar.describe();
      function label(v) {
        return v === 'idle' ? 'aguardando' : v;
      }
      return ' · Radar: TMDB ' + label(r.tmdb) + ', AniList ' + label(r.anilist);
    }

    function items() {
      const user = window.App.State.user;
      const src = window.App.Api.describeSource();
      const saved = window.App.JellyfinProvider.listServers().length;
      const others = saved > 1 ? ' Há ' + saved + ' servidores salvos neste aparelho: troque entre eles lá.' : '';
      const defs = [
        {
          key: 'theme', icon: window.App.Theme.isDark() ? 'moon' : 'sun', label: 'Aparência',
          value: themeLabel(), arrows: true,
          title: 'Aparência',
          desc: 'Alterna entre o modo claro e o escuro. Use ← → ou OK para trocar na hora; a escolha fica salva neste aparelho. Destaques e detalhes continuam escuros para valorizar as imagens.'
        },
        {
          key: 'quality', icon: 'sliders', label: 'Qualidade máxima', pref: 'maxBitrate',
          value: window.App.PlayerPrefs.label('maxBitrate'), arrows: true,
          title: 'Qualidade máxima',
          desc: 'Teto de qualidade do vídeo na TV. "Automática" deixa o servidor decidir; um limite menor ajuda em Wi-Fi fraco (o Jellyfin converte o vídeo para caber). Use ← → ou OK para trocar.'
        },
        {
          key: 'skipIntro', icon: 'skipNext', label: 'Abertura e resumo', pref: 'skipIntro',
          value: window.App.PlayerPrefs.label('skipIntro'), arrows: true,
          title: 'Abertura e resumo',
          desc: 'Quando o Jellyfin marca a abertura ou o "anteriormente" de um episódio: mostrar o botão "Pular abertura", pular sozinho (com aviso) ou não mostrar nada. Precisa de segmentos no servidor (Jellyfin 10.10+ com um provedor de segmentos).'
        },
        {
          key: 'skipOutro', icon: 'skipNext', label: 'Créditos e prévia', pref: 'skipOutro',
          value: window.App.PlayerPrefs.label('skipOutro'), arrows: true,
          title: 'Créditos e prévia',
          desc: 'Nos créditos finais e na prévia do próximo episódio: botão "Pular créditos" (ou "Próximo episódio"), pular sozinho (abre "A seguir" com contagem) ou não mostrar nada.'
        },
        {
          key: 'screensaver', icon: 'tv', label: 'Tela de descanso', pref: 'delay', store: window.App.Screensaver.prefs,
          value: window.App.Screensaver.prefs.label('delay'), arrows: true,
          title: 'Tela de descanso',
          desc: 'Depois desse tempo sem tocar no controle, a TV mostra filmes do servidor em tela cheia, com um relógio. Só aparecem títulos que este perfil pode ver. Qualquer tecla volta para onde você estava. Não aparece durante um vídeo tocando. Use ← → ou OK para trocar.'
        },
        {
          key: 'profile', icon: 'user', label: 'Perfil', value: user ? user.Name : '—', chevron: true,
          title: 'Perfil',
          desc: 'Volta para "Quem está assistindo?" para escolher outro perfil. Também dá para trocar pelo menu lateral, na linha com o seu nome.'
        },
        {
          key: 'server', icon: 'server', label: 'Servidor Jellyfin',
          value: src.name === 'jellyfin' ? (src.serverName || 'Conectado') + (saved > 1 ? ' (+' + (saved - 1) + ')' : '') : 'Não conectado', chevron: true,
          title: 'Servidor Jellyfin',
          desc: src.name === 'jellyfin'
            ? 'Conectado a ' + (src.serverName || 'Jellyfin') + ' (' + src.url + ') como ' + (src.userName || '—') + '. OK para trocar de servidor, adicionar outro ou esquecer este.' + others
            : 'Nenhum servidor conectado. OK para informar o endereço do seu servidor, usuário e senha.'
        },
        {
          key: 'about', icon: 'info', label: 'Sobre', value: 'v' + window.App.VERSION,
          title: 'Sobre o TV Piancó',
          logo: true,
          desc: 'TV Piancó, cliente Jellyfin para a sua TV. Versão ' + window.App.VERSION + ' · Feito para Samsung Tizen 4.0 (Chromium 56) · Dados: ' +
            (src.name === 'jellyfin' ? 'servidor Jellyfin' : 'sem servidor') + radarInfo() + ' · Tema atual: ' + themeLabel() + '.'
        }
      ];
      if (window.App.Config && window.App.Config.dev) {
        defs.push({
          key: 'ds', icon: 'palette', label: 'Design System', value: 'Desenvolvimento', chevron: true,
          title: 'Design System',
          desc: 'Ferramenta de desenvolvimento com todos os tokens e componentes ao vivo. Visível só com App.Config.dev ligado.'
        });
      }
      return defs;
    }

    let defs = [];

    function render(focusKey) {
      defs = items();
      list.innerHTML = defs.map(function (d) { return window.App.UI.settingsItem(d); }).join('');
      if (focusKey) {
        const index = defs.findIndex(function (d) { return d.key === focusKey; });
        window.App.Focus.setZones([zone()], { focus: false });
        window.App.Focus.focus('settings', Math.max(0, index));
      }
    }

    function defAt(index) {
      return defs[Math.max(0, Math.min(defs.length - 1, index))];
    }

    function showAside(def) {
      // "Sobre" mostra a logo do app no lugar do ícone
      const art = def.logo
        ? '<div class="settings__aside-logo">' + I.logo({ size: 'lg', stacked: true }) + '</div>'
        : '<div class="settings__aside-icon">' + I.get(def.icon, { size: 56 }) + '</div>';
      aside.innerHTML = art +
        '<h2 class="settings__aside-title">' + U.escape(def.title) + '</h2>' +
        '<p class="settings__aside-desc">' + U.escape(def.desc) + '</p>';
    }

    function run(def) {
      if (def.pref) {
        cyclePref(def, 1);
        return;
      }
      switch (def.key) {
        case 'theme':
          window.App.Theme.toggle();
          break;
        case 'profile':
          window.App.Router.reset('profiles');
          break;
        case 'server':
          window.App.Router.go('server');
          break;
        case 'about':
          window.App.Toast.show('TV Piancó v' + window.App.VERSION + ' · Tizen 4.0');
          break;
        case 'ds':
          window.App.Router.reset('design-system');
          break;
        default:
          break;
      }
    }

    /** Troca a opção do Player e redesenha mantendo o foco no item. */
    function cyclePref(def, dir) {
      (def.store || window.App.PlayerPrefs).cycle(def.pref, dir);
      render(def.key);
      showAside(defAt(defs.findIndex(function (d) { return d.key === def.key; })));
    }

    function zone() {
      return {
        id: 'settings',
        orientation: 'vertical',
        items: function () { return U.qsa('.settings-item', list); },
        onFocus: function (el, index) { showAside(defAt(index)); },
        onSelect: function (el, index) { run(defAt(index)); },
        nav: {
          // ←/→ em Aparência trocam o tema; ← nos demais abre o menu
          left: function (z) {
            const def = defAt(z.memory);
            if (def.pref) {
              cyclePref(def, -1);
            } else if (def.key === 'theme') {
              window.App.Theme.toggle();
            } else {
              window.App.Sidebar.open();
            }
            return true;
          },
          right: function (z) {
            const def = defAt(z.memory);
            if (def.pref) {
              cyclePref(def, 1);
            } else if (def.key === 'theme') {
              window.App.Theme.toggle();
            }
            return true;
          }
        }
      };
    }

    function mount(container) {
      root = container;
      root.classList.add('settings');
      root.innerHTML =
        '<div class="settings__main">' +
          '<h1 class="settings__title">Ajustes</h1>' +
          '<div class="settings__list js-list"></div>' +
        '</div>' +
        '<aside class="settings__aside js-aside"></aside>';
      list = U.qs('.js-list', root);
      aside = U.qs('.js-aside', root);
      render();

      window.App.Focus.pushLayer('screen', [zone()], {
        initialZone: 'settings',
        onEdge: function (dir) {
          if (dir === 'UP') {
            window.App.Sidebar.open();
          }
        }
      });

      // Trocar o tema re-renderiza os valores mantendo o foco no item
      unsubscribers.push(window.App.Events.on('theme:change', function () {
        const cur = window.App.Focus.current();
        if (cur.layer === 'screen' && cur.zoneId === 'settings') {
          render(defAt(cur.index).key);
        } else {
          render(); // ex.: tema trocado pelo menu lateral aberto por cima
        }
      }));
    }

    function unmount() {
      unsubscribers.forEach(function (off) { off(); });
      unsubscribers = [];
      root = null;
    }

    function onBack() {
      window.App.Sidebar.open();
      return true;
    }

    return {
      mount: mount,
      unmount: unmount,
      onBack: onBack
    };
  }

  return { create: create };
})();

/* ==========================================================================
   server.js — Ajustes › Servidor Jellyfin (App.ServerScreen, rota 'server')

   8A — vários servidores (D-107):
     "Servidores salvos": um item por servidor (✓ no ativo). OK troca para ele
       (provider novo) e abre "Quem está assistindo?".
     "Adicionar servidor": endereço, usuário (opcional) e senha — OK no campo
       abre o teclado virtual (App.Keyboard, D-86); "Concluído" desce.
       Sem usuário, só registra o servidor: os perfis (inclusive contas ocultas)
       entram depois por "Adicionar perfil" em Perfis (Quick Connect ou senha).
     Botões: Conectar · Esquecer este servidor (pede confirmação: 2º OK).
   Painel à direita: servidor focado / estado da conexão / erro.
   Conectar: /System/Info/Public → (AuthenticateByName) → salva → Perfis.
   ========================================================================== */
window.App = window.App || {};

window.App.ServerScreen = (function () {
  'use strict';

  /** Esquece o servidor ativo; vai para o próximo salvo ou para o formulário. */
  function disconnect() {
    const JP = window.App.JellyfinProvider;
    const cfg = JP.loadConfig();
    const name = cfg ? cfg.serverName : 'Servidor';
    return JP.clearConfig().then(function (next) {
      window.App.State.user = null;
      window.App.Utils.storage.remove('lastProfileId');
      if (next) {
        window.App.Api.setProvider(JP.create(next));
        window.App.Router.reset('profiles');
        window.App.Toast.show(name + ' esquecido · agora em ' + next.serverName);
      } else {
        window.App.Api.setProvider(null);
        window.App.Router.reset('server');
        window.App.Toast.show(name + ' esquecido');
      }
    });
  }

  /** Torna ativo um servidor salvo e abre os perfis dele. */
  function useServer(id) {
    const JP = window.App.JellyfinProvider;
    const cfg = JP.activate(id);
    if (!cfg) {
      return;
    }
    window.App.Api.setProvider(JP.create(cfg));
    window.App.State.user = null;
    if (cfg.userId) {
      window.App.Utils.storage.set('lastProfileId', cfg.userId);
    } else {
      window.App.Utils.storage.remove('lastProfileId');
    }
    window.App.Router.reset('profiles');
    window.App.Toast.show('Servidor: ' + (cfg.serverName || 'Jellyfin'));
  }

  function create() {
    const U = window.App.Utils;
    const UI = window.App.UI;
    const I = window.App.Icons;
    let root = null;
    let main = null;
    let scroller = null;
    let busy = false;
    let confirmForget = false;
    let servers = [];
    let offCommit = null;

    const FIELDS = [
      { key: 'url', icon: 'server', label: 'Endereço', type: 'url', placeholder: 'http://192.168.0.10:8096' },
      { key: 'user', icon: 'user', label: 'Usuário', type: 'text', placeholder: 'opcional' },
      { key: 'password', icon: 'key', label: 'Senha', type: 'password', placeholder: 'opcional' }
    ];

    function input(key) {
      return U.qs('.js-input-' + key, root);
    }

    function fieldTemplate(f) {
      return '<div class="settings-item field focusable" data-key="' + f.key + '" data-label="' + U.escape(f.label) + '">' +
        I.get(f.icon, { size: 32 }) +
        '<span class="settings-item__label">' + U.escape(f.label) + '</span>' +
        '<input class="field__input js-input-' + f.key + '" type="' + f.type + '" placeholder="' + U.escape(f.placeholder) + '"' +
          ' readonly tabindex="-1" autocomplete="off" autocapitalize="off" spellcheck="false">' +
        '</div>';
    }

    function serverTemplate(s) {
      return UI.settingsItem({
        key: 'srv',
        icon: s.active ? 'check' : 'server',
        label: s.serverName,
        value: s.url.replace(/^https?:\/\//, ''),
        chevron: true
      }, { 'data-id': s.id }).replace('settings-item focusable', 'settings-item server-item focusable' + (s.active ? ' is-active' : ''));
    }

    function setStatus(kind, title, lines) {
      const icons = { demo: 'server', ok: 'check', error: 'close', busy: 'server' };
      const aside = U.qs('.js-aside', root);
      aside.className = 'settings__aside server__status is-' + kind + ' js-aside';
      aside.innerHTML =
        '<div class="settings__aside-icon">' + I.get(icons[kind] || 'server', { size: 56 }) + '</div>' +
        '<h2 class="settings__aside-title">' + U.escape(title) + '</h2>' +
        lines.map(function (l) { return '<p class="settings__aside-desc">' + U.escape(l) + '</p>'; }).join('');
    }

    function renderStatus() {
      const src = window.App.Api.describeSource();
      if (src.name === 'jellyfin') {
        setStatus('ok', 'Conectado', [
          (src.serverName || 'Jellyfin') + (src.version ? ' · versão ' + src.version : ''),
          src.url,
          'Perfil: ' + (src.userName || '—')
        ]);
      } else {
        setStatus('demo', 'Sem servidor', [
          'Confira o endereço e escolha Conectar. Usuário e senha são opcionais: contas ocultas e o Quick Connect ficam em "Adicionar perfil", na tela de perfis.'
        ]);
      }
    }

    function showServer(s) {
      setStatus(s.active ? 'ok' : 'demo', s.serverName, [
        s.url + (s.version ? ' · versão ' + s.version : ''),
        s.profiles.length ? 'Perfis neste aparelho: ' + s.profiles.join(', ') : 'Nenhum perfil entrou ainda',
        s.active ? 'Servidor em uso. OK abre "Quem está assistindo?".' : 'OK troca para este servidor.'
      ]);
    }

    function setForgetLabel(armed) {
      const btn = U.qs('[data-action="forget"]', root);
      if (btn) {
        U.qs('span', btn).textContent = armed ? 'Confirmar: esquecer' : 'Esquecer este servidor';
        btn.classList.toggle('is-selected', armed);
      }
    }

    function connect() {
      if (busy) {
        return;
      }
      busy = true;
      setStatus('busy', 'Conectando…', ['Procurando o servidor em ' + (input('url').value || '—')]);
      window.App.JellyfinProvider.connect(input('url').value, input('user').value, input('password').value)
        .then(function (res) {
          busy = false;
          if (!root) {
            return;
          }
          input('password').value = '';
          window.App.Api.setProvider(window.App.JellyfinProvider.create(res.config));
          window.App.State.user = null;
          if (res.user) {
            window.App.Utils.storage.set('lastProfileId', res.user.Id);
            window.App.Toast.show('Conectado a ' + res.config.serverName + ' como ' + res.user.Name);
          } else {
            window.App.Toast.show('Servidor ' + res.config.serverName + ' salvo');
          }
          window.App.Router.reset('profiles');
        }, function (err) {
          busy = false;
          if (root) {
            setStatus('error', 'Não foi possível conectar', [err.message]);
          }
        });
    }

    function onAction(btn) {
      switch (btn.getAttribute('data-action')) {
        case 'connect':
          connect();
          break;
        case 'forget':
          if (!confirmForget) {
            confirmForget = true;
            setForgetLabel(true);
            setStatus('error', 'Esquecer este servidor?', [
              'Os perfis que entraram neste aparelho saem do servidor e o endereço é apagado. OK de novo para confirmar.'
            ]);
            return;
          }
          disconnect();
          break;
        default:
          break;
      }
    }

    /** OK num campo: teclado virtual; "Concluído" grava e desce para o próximo item. */
    function editField(row) {
      const key = row.getAttribute('data-key');
      const def = FIELDS.filter(function (f) { return f.key === key; })[0];
      const el = U.qs('.field__input', row);
      row.classList.add('is-editing');
      window.App.Keyboard.open({
        title: def.label,
        hint: def.key === 'url' ? 'Ex.: 192.168.0.10:8096 (http:// é opcional)'
          : (def.key === 'password' ? 'Deixe vazio se o usuário não tem senha' : 'Opcional: sem usuário, os perfis entram depois pela tela de perfis'),
        value: el.value,
        mode: def.type,
        onDone: function (value) {
          row.classList.remove('is-editing');
          el.value = value;
          const next = row.nextElementSibling;
          if (next) {
            window.App.Focus.focusElement(next);
          } else {
            window.App.Focus.focus('server-actions', 0);
          }
        },
        onCancel: function () {
          row.classList.remove('is-editing');
        }
      });
    }

    function follow(el) {
      if (scroller) {
        scroller.follow(el);
      }
    }

    function zones() {
      const list = [];
      if (servers.length) {
        list.push({
          id: 'server-list',
          orientation: 'grid',
          columns: 1,
          items: function () { return U.qsa('.server-item', root); },
          onFocus: function (el, index) { showServer(servers[index]); follow(el); },
          onSelect: function (el) { useServer(el.getAttribute('data-id')); }
        });
      }
      list.push({
        id: 'server-fields',
        orientation: 'grid',
        columns: 1,
        items: function () { return U.qsa('.field', root); },
        onFocus: function (el) { follow(el); },
        onSelect: editField
      });
      list.push({
        id: 'server-actions',
        orientation: 'horizontal',
        items: function () { return U.qsa('.js-actions .btn', root); },
        onFocus: function (el) { follow(el); },
        onBlur: function () {
          if (confirmForget) {
            confirmForget = false;
            setForgetLabel(false);
            renderStatus();
          }
        },
        onSelect: onAction
      });
      return list;
    }

    function mount(container) {
      root = container;
      root.classList.add('settings', 'server');
      servers = window.App.JellyfinProvider.listServers();
      const hasActive = servers.some(function (s) { return s.active; });
      root.innerHTML =
        '<div class="settings__main js-main">' +
          '<h1 class="settings__title">Servidor Jellyfin</h1>' +
          (servers.length
            ? '<h2 class="server__section">Servidores salvos</h2>' +
              '<div class="settings__list">' + servers.map(serverTemplate).join('') + '</div>' +
              '<h2 class="server__section">Adicionar servidor</h2>'
            : '') +
          '<div class="settings__list">' + FIELDS.map(fieldTemplate).join('') + '</div>' +
          '<div class="btn-row server__actions js-actions">' +
            UI.button({ label: 'Conectar', icon: 'arrowRight', attrs: { 'data-action': 'connect' } }) +
            (hasActive ? UI.button({ label: 'Esquecer este servidor', icon: 'close', variant: 'secondary', attrs: { 'data-action': 'forget' } }) : '') +
          '</div>' +
        '</div>' +
        '<aside class="settings__aside js-aside"></aside>';
      main = U.qs('.js-main', root);
      // A lista pode passar da tela com vários servidores: rola por transform
      scroller = window.App.Scroller.create(main, { viewportHeight: 892, topComfort: 120, bottomComfort: 48 });

      // Sem servidor salvo: endereço sugerido (D-97). Com servidores, o formulário é para um novo.
      if (!servers.length) {
        input('url').value = window.App.Config.defaultServerUrl || '';
      }

      U.qsa('.field__input', root).forEach(function (el) {
        el.addEventListener('blur', function () {
          el.parentNode.classList.remove('is-editing');
        });
      });
      offCommit = window.App.Events.on('input:commit', function (e) {
        const row = e.field && e.field.parentNode;
        if (!root || !row || !root.contains(row)) {
          return;
        }
        const next = row.nextElementSibling;
        if (next) {
          window.App.Focus.focusElement(next);
        } else {
          window.App.Focus.focus('server-actions', 0);
        }
      });

      renderStatus();
      window.App.Focus.pushLayer('screen', zones(), { initialZone: servers.length ? 'server-list' : 'server-fields' });
    }

    function unmount() {
      const active = document.activeElement;
      if (active && root && root.contains(active)) {
        active.blur();
      }
      if (offCommit) {
        offCommit();
        offCommit = null;
      }
      root = null;
      main = null;
      scroller = null;
    }

    return {
      mount: mount,
      unmount: unmount,
      keepAwake: function () { return true; } // formulário aberto: sem tela de descanso (8E)
      // sem onBack: BACK volta para Ajustes (Router.back)
    };
  }

  return {
    create: create,
    disconnect: disconnect,
    useServer: useServer
  };
})();

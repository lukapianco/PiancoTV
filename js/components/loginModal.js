/* ==========================================================================
   loginModal.js — Entrar num perfil do Jellyfin (App.LoginModal) — Fase 8A

   Uso:
     App.LoginModal.open({ mode: 'profile', profile, message })  → Promise<perfil>
     App.LoginModal.open({ mode: 'add' })                         → Promise<perfil>
   Cancelar (BACK na 1ª etapa) rejeita com err.cancelled = true.
   Quem chama é o App.Session (enter/addProfile); as telas só tratam o resultado.

   Etapas:
     choose   → "Quick Connect" ou "Senha" ("Usuário e senha" ao adicionar)
     qc       → código de 6 dígitos; confere a cada 3s (setTimeout encadeado,
                respostas atrasadas ignoradas); código expirado → "Novo código"
     password → teclado virtual embutido (App.Keyboard); ao adicionar, pede
                primeiro o usuário e depois a senha
   BACK volta uma etapa; na 1ª, cancela. A camada de foco 'login' engole tudo.

   App.LoginModal.preview(view, opts) → HTML estático do painel (Design System).
   ========================================================================== */
window.App = window.App || {};

window.App.LoginModal = (function () {
  'use strict';

  const LAYER = 'login';
  const POLL_MS = 3000;

  let active = null;

  function U() { return window.App.Utils; }
  function I() { return window.App.Icons; }
  function esc(v) { return U().escape(v); }

  /* ------------------------------ Marcação ----------------------------- */

  function serverName() {
    const src = window.App.Api.describeSource();
    return src.serverName || 'Jellyfin';
  }

  function headHtml(o) {
    const avatar = o.mode === 'add'
      ? '<div class="avatar avatar--sm avatar--add">' + I().get('plus', { size: 28 }) + '</div>'
      : window.App.UI.avatar(o.profile, 'sm');
    const title = o.mode === 'add' ? 'Adicionar perfil' : 'Entrar como ' + (o.profile ? o.profile.Name : '');
    return '<div class="loginmodal__head">' + avatar +
      '<div class="loginmodal__heading">' +
        '<h2 class="loginmodal__title">' + esc(title) + '</h2>' +
        '<div class="loginmodal__subtitle">' + esc(o.subtitle || serverName()) + '</div>' +
      '</div></div>';
  }

  function optionHtml(key, icon, title, desc, disabled) {
    return '<div class="login-option focusable' + (disabled ? ' is-disabled' : '') + '" data-option="' + key + '" data-label="' + esc(title) + '">' +
      '<div class="login-option__icon">' + I().get(icon, { size: 40 }) + '</div>' +
      '<div class="login-option__title">' + esc(title) + '</div>' +
      '<div class="login-option__desc">' + esc(desc) + '</div>' +
    '</div>';
  }

  function chooseHtml(o) {
    const qcOff = o.quickConnect === false;
    return (o.message ? '<p class="loginmodal__lead">' + esc(o.message) + '</p>' : '<p class="loginmodal__lead">Como você quer entrar?</p>') +
      '<div class="loginmodal__options js-options">' +
        optionHtml('qc', 'phone', 'Quick Connect',
          qcOff ? 'Desligado neste servidor' : 'Aprove um código no celular, sem digitar senha', qcOff) +
        optionHtml('password', 'key', o.mode === 'add' ? 'Usuário e senha' : 'Senha',
          o.mode === 'add' ? 'Digite o nome da conta e a senha' : 'Digite a senha pelo teclado da tela', false) +
      '</div>';
  }

  function codeHtml(code) {
    const digits = String(code || '').replace(/\D/g, '').split('');
    if (!digits.length) {
      return '<div class="login-code is-loading">' + new Array(7).join('<span class="login-code__digit"></span>') + '</div>';
    }
    return '<div class="login-code">' + digits.map(function (d, i) {
      return '<span class="login-code__digit' + (i === 3 ? ' login-code__digit--split' : '') + '">' + esc(d) + '</span>';
    }).join('') + '</div>';
  }

  function qcHtml(state) {
    const s = state || {};
    const UI = window.App.UI;
    return '<div class="loginmodal__qc">' +
        '<div class="js-code">' + codeHtml(s.code) + '</div>' +
        '<ol class="loginmodal__steps">' +
          '<li>No celular ou no computador, abra o Jellyfin já conectado à sua conta.</li>' +
          '<li>Vá em <b>Configurações › Quick Connect</b>.</li>' +
          '<li>Digite o código acima e confirme.</li>' +
        '</ol>' +
        '<div class="loginmodal__status js-status' + (s.error ? ' is-error' : '') + '">' +
          '<span class="loginmodal__pulse"></span><span class="js-status-text">' + esc(s.status || 'Pedindo um código ao servidor…') + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row loginmodal__actions js-actions">' +
        UI.button({ label: 'Novo código', icon: 'arrowRight', variant: 'secondary', attrs: { 'data-action': 'renew' } }) +
        UI.button({ label: 'Voltar', icon: 'chevronLeft', variant: 'secondary', attrs: { 'data-action': 'back' } }) +
      '</div>';
  }

  function passwordHtml(label, error) {
    return '<p class="loginmodal__lead js-field-label">' + esc(label) + '</p>' +
      '<div class="js-kb"></div>' +
      '<p class="loginmodal__error js-error">' + esc(error || '') + '</p>';
  }

  /** Painel estático para a tela Design System (sem foco, sem rede). */
  function preview(view, opts) {
    const o = Object.assign({ mode: 'profile', profile: { Id: 'ds', Name: 'Valeria', _avatar: { initials: 'VA', color: '#5B2333' } }, subtitle: 'pianco' }, opts || {});
    let body = '';
    if (view === 'qc') {
      body = qcHtml({ code: o.code || '482913', status: o.status || 'Aguardando aprovação…' });
    } else {
      body = chooseHtml(o);
    }
    return '<div class="loginmodal__panel loginmodal__panel--static">' + headHtml(o) +
      '<div class="loginmodal__body">' + body + '</div></div>';
  }

  /* ------------------------------ Estado ------------------------------- */

  function qs(sel) {
    return U().qs(sel, active.root);
  }

  function setBody(html) {
    stopKeyboard();
    active.root.classList.remove('is-typing');
    active.body.innerHTML = html;
  }

  function stopKeyboard() {
    if (active && active.detachKb) {
      active.detachKb();
      active.detachKb = null;
    }
    if (active) {
      active.kb = null;
    }
  }

  function stopPolling() {
    if (!active) {
      return;
    }
    active.qcToken++;
    if (active.qcTimer) {
      clearTimeout(active.qcTimer);
      active.qcTimer = null;
    }
  }

  function close(result, error) {
    if (!active) {
      return;
    }
    const a = active;
    stopPolling();
    stopKeyboard();
    active = null;
    window.App.Focus.popLayer(LAYER);
    a.root.classList.remove('is-open');
    setTimeout(function () {
      if (a.root.parentNode) {
        a.root.parentNode.removeChild(a.root);
      }
    }, 260);
    if (error) {
      a.reject(error);
    } else {
      a.resolve(result);
    }
  }

  function cancel() {
    const err = new Error('Login cancelado');
    err.cancelled = true;
    close(null, err);
  }

  function succeed(profile) {
    window.App.Toast.show('Entrou como ' + profile.Name);
    close(profile);
  }

  /* ------------------------------ Etapas ------------------------------- */

  function showChoose(focusKey) {
    stopPolling();
    active.view = 'choose';
    setBody(chooseHtml(active.o));
    window.App.Focus.setZones([{
      id: 'login-options',
      orientation: 'horizontal',
      items: function () { return U().qsa('.login-option', active.root); },
      onSelect: function (el) {
        if (el.getAttribute('data-option') === 'qc') {
          showQuickConnect();
        } else {
          showPassword(active.o.mode === 'add' ? 'user' : 'password');
        }
      }
    }], { focus: false });
    const options = U().qsa('.login-option', active.root);
    let index = options.findIndex(function (el) { return el.getAttribute('data-option') === focusKey; });
    if (index < 0 || options[index].classList.contains('is-disabled')) {
      index = options[0].classList.contains('is-disabled') ? 1 : 0;
    }
    window.App.Focus.focus('login-options', index);
  }

  function setQcStatus(text, isError) {
    const el = qs('.js-status');
    if (!el) {
      return;
    }
    el.classList.toggle('is-error', !!isError);
    U().qs('.js-status-text', el).textContent = text;
  }

  function poll(secret, token) {
    active.qcTimer = setTimeout(function () {
      if (!active || active.qcToken !== token) {
        return;
      }
      window.App.Api.quickConnectCheck(secret).then(function (r) {
        if (!active || active.qcToken !== token) {
          return;
        }
        if (!r.authenticated) {
          setQcStatus('Aguardando aprovação…', false);
          poll(secret, token);
          return;
        }
        setQcStatus('Aprovado! Entrando…', false);
        window.App.Api.quickConnectFinish(secret).then(function (profile) {
          if (active && active.qcToken === token) {
            succeed(profile);
          }
        }, function (err) {
          if (active && active.qcToken === token) {
            setQcStatus(err.message, true);
          }
        });
      }, function (err) {
        if (!active || active.qcToken !== token) {
          return;
        }
        if (err.code === 'expired') {
          setQcStatus('O código expirou. Escolha "Novo código".', true);
          window.App.Focus.focus('login-actions', 0);
          return;
        }
        // Falha de rede passageira: avisa e continua tentando
        setQcStatus(err.message + ' — tentando de novo…', true);
        poll(secret, token);
      });
    }, POLL_MS);
  }

  function requestCode() {
    stopPolling();
    const token = active.qcToken;
    U().qs('.js-code', active.root).innerHTML = codeHtml('');
    setQcStatus('Pedindo um código ao servidor…', false);
    window.App.Api.quickConnectStart().then(function (r) {
      if (!active || active.qcToken !== token) {
        return;
      }
      U().qs('.js-code', active.root).innerHTML = codeHtml(r.code);
      setQcStatus('Aguardando aprovação…', false);
      poll(r.secret, token);
    }, function (err) {
      if (active && active.qcToken === token) {
        setQcStatus(err.message, true);
      }
    });
  }

  function showQuickConnect() {
    active.view = 'qc';
    setBody(qcHtml({}));
    window.App.Focus.setZones([{
      id: 'login-actions',
      orientation: 'horizontal',
      items: function () { return U().qsa('.js-actions .btn', active.root); },
      onSelect: function (el) {
        if (el.getAttribute('data-action') === 'renew') {
          requestCode();
        } else {
          showChoose('qc');
        }
      }
    }], { focus: false });
    window.App.Focus.focus('login-actions', 1);
    requestCode();
  }

  /** step 'user' (só ao adicionar) → 'password' → entrar. */
  function showPassword(step, error) {
    stopPolling();
    active.view = 'password';
    active.step = step;
    const o = active.o;
    const label = step === 'user'
      ? 'Nome de usuário da conta no Jellyfin'
      : 'Senha de ' + (o.mode === 'add' ? active.username : o.profile.Name);
    setBody(passwordHtml(label, error));
    active.root.classList.add('is-typing');
    const kb = window.App.Keyboard.create({
      value: step === 'user' ? (active.username || '') : '',
      mode: step === 'user' ? 'text' : 'password',
      idPrefix: 'login-kb',
      wrap: true,
      size: 'lg',
      doneLabel: step === 'user' ? 'Continuar' : 'Entrar',
      onDone: function (value) {
        if (step === 'user') {
          if (!value.trim()) {
            qs('.js-error').textContent = 'Informe o usuário';
            return;
          }
          active.username = value.trim();
          showPassword('password');
        } else {
          submitPassword(value);
        }
      }
    });
    qs('.js-kb').appendChild(kb.el);
    active.kb = kb;
    active.detachKb = kb.attachPhysical();
    window.App.Focus.setZones(kb.zones, { focus: false });
    window.App.Focus.focus('login-kb-keys', 0);
  }

  function submitPassword(password) {
    if (active.busy) {
      return;
    }
    const name = active.o.mode === 'add' ? active.username : active.o.profile.Name;
    active.busy = true;
    qs('.js-error').textContent = 'Entrando…';
    const a = active;
    window.App.Api.loginWithPassword(name, password).then(function (profile) {
      a.busy = false;
      if (active === a) {
        succeed(profile);
      }
    }, function (err) {
      a.busy = false;
      if (active === a) {
        // Usuário/senha errados: recomeça a senha (o teclado limpa o campo)
        showPassword('password', err.status === 401 ? 'Usuário ou senha incorretos' : err.message);
      }
    });
  }

  function onBack() {
    if (!active) {
      return true;
    }
    if (active.view === 'password' && active.step === 'password' && active.o.mode === 'add') {
      showPassword('user');
    } else if (active.view !== 'choose') {
      showChoose(active.view === 'qc' ? 'qc' : 'password');
    } else {
      cancel();
    }
    return true;
  }

  /* -------------------------------- API -------------------------------- */

  function open(options) {
    if (active) {
      cancel();
    }
    const o = Object.assign({ mode: 'profile', profile: null, message: '' }, options || {});
    return new Promise(function (resolve, reject) {
      const root = U().el('div', 'loginmodal');
      root.innerHTML = '<div class="loginmodal__dim"></div>' +
        '<div class="loginmodal__panel">' + headHtml(o) + '<div class="loginmodal__body js-body"></div></div>';
      document.getElementById('overlay-root').appendChild(root);
      active = {
        root: root,
        body: U().qs('.js-body', root),
        o: o,
        view: 'choose',
        step: null,
        username: '',
        busy: false,
        kb: null,
        detachKb: null,
        qcToken: 0,
        qcTimer: null,
        resolve: resolve,
        reject: reject
      };
      window.App.Focus.pushLayer(LAYER, [], {
        onBack: onBack,
        onAction: function () { return true; } // modal: nada vaza para baixo
      });
      showChoose('qc');
      void root.offsetWidth; // reflow antes da transição de opacidade
      root.classList.add('is-open');

      // Quick Connect desligado no servidor → opção esmaecida
      const a = active;
      window.App.Api.authOptions().then(function (opts) {
        if (active !== a || a.view !== 'choose') {
          a.o.quickConnect = opts.quickConnect;
          return;
        }
        a.o.quickConnect = opts.quickConnect;
        if (opts.quickConnect === false) {
          showChoose('password');
        }
      }, function () { /* sem resposta: as duas opções continuam */ });
    });
  }

  return {
    open: open,
    close: cancel,
    preview: preview,
    isOpen: function () { return !!active; },
    /** Só testes/desenvolvimento: estado atual. */
    current: function () { return active ? { view: active.view, step: active.step, kb: active.kb } : null; }
  };
})();

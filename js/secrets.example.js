/* Modelo de js/secrets.js — copie para js/secrets.js e preencha.
   js/secrets.js é do dono: fica fora do controle de versão, vai no .wgt para a TV
   e o Claude não lê nem edita (bloqueado em .claude/settings.json).
   Sem o arquivo ou com a chave vazia, o Radar usa só o AniList. */
(function () {
  'use strict';
  window.App = window.App || {};
  window.App.Secrets = {
    tmdbKey: '' // chave da API do TMDB (v3, 32 caracteres) ou token de leitura v4 ("eyJ...")
  };
})();

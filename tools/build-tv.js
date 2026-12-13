/* ==========================================================================
   tools/build-tv.js — Monta a versão da TV em build/tv (Fase 7c)
   NÃO faz parte do app. Node puro, sem dependências:   node tools/build-tv.js

   O que faz (a pasta do projeto continua sendo a versão de desenvolvimento):
     - copia index.html, css/ e js/ (o js/secrets.js vai junto, sem ser lido;
       js/secrets.example.js fica de fora);
     - index.html: injeta <script src="$WEBAPIS/webapis/webapis.js"> (AVPlay)
       antes dos scripts do app;
     - js/app.js: App.Config.dev = false (sem Design System, sem #rota inicial);
     - gera config.xml (privilégios, acesso à rede, tela cheia) e icon.png.
   Depois:  tizen package -t wgt -s <perfil> -- build/tv
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'build', 'tv');
const PACKAGE_ID = 'StrmJfTv01';          // 10 caracteres [0-9a-zA-Z]
const APP_NAME = 'StreamingTV';
const VERSION = readVersion();

function readVersion() {
  const m = /VERSION\s*=\s*'([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8'));
  return m ? m[1] : '1.0.0';
}

/** Esvazia a pasta (sem apagá-la: um terminal aberto nela bloquearia no Windows). */
function rmrf(dir) {
  if (!fs.existsSync(dir)) {
    return;
  }
  fs.readdirSync(dir).forEach(function (name) {
    fs.rmSync(path.join(dir, name), { recursive: true, force: true });
  });
}

function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  fs.readdirSync(src, { withFileTypes: true }).forEach(function (e) {
    if (skip && skip(e.name)) {
      return;
    }
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) {
      copyDir(s, d, skip);
    } else {
      fs.copyFileSync(s, d);
    }
  });
}

/* ------------------------------ Ícone PNG ------------------------------ */

function crc32(buf) {
  let c;
  let crc = 0xFFFFFFFF;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xFF;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    }
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/**
 * Ícone 512×423 (padrão Samsung TV) da marca TV Piancó: fundo verde #194B32,
 * ▶ e onda do rio na base em verde-claro #D0E4AE (mesma ideia da logo SVG).
 */
function makeIcon(file) {
  const W = 512;
  const H = 423;
  const raw = Buffer.alloc((W * 4 + 1) * H);
  const cx = W / 2 + 18;
  const cy = H / 2;
  const s = 120;
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const i = y * (W * 4 + 1) + 1 + x * 4;
      // triângulo ▶: vértices (cx-s*0.8, cy-s), (cx-s*0.8, cy+s), (cx+s, cy)
      const inTri = x >= cx - s * 0.8 && Math.abs(y - (cy - 24)) <= (cx + s - x) * (s / (s * 1.8));
      // rio: faixa ondulada na base (1,5 ondas na largura)
      const inRiver = y > H * 0.8 + 12 * Math.sin((x / W) * Math.PI * 3);
      const lime = inTri || inRiver;
      raw[i] = lime ? 0xD0 : 0x19;
      raw[i + 1] = lime ? 0xE4 : 0x4B;
      raw[i + 2] = lime ? 0xAE : 0x32;
      raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;  // bits
  ihdr[9] = 6;  // RGBA
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]));
}

/* ------------------------------ config.xml ----------------------------- */

function configXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<widget xmlns="http://www.w3.org/ns/widgets" xmlns:tizen="http://tizen.org/ns/widgets"
        id="http://localhost/${APP_NAME}" version="${VERSION}" viewmodes="maximized">
  <tizen:application id="${PACKAGE_ID}.${APP_NAME}" package="${PACKAGE_ID}" required_version="4.0"/>
  <tizen:profile name="tv-samsung"/>
  <name>TV Piancó</name>
  <description>Cliente Jellyfin para Samsung TV</description>
  <icon src="icon.png"/>
  <content src="index.html"/>
  <feature name="http://tizen.org/feature/screen.size.all"/>

  <!-- Rede: Jellyfin (LAN), TMDB, imagens do TMDB, AniList -->
  <access origin="*" subdomains="true"/>

  <tizen:privilege name="http://tizen.org/privilege/internet"/>
  <tizen:privilege name="http://tizen.org/privilege/tv.inputdevice"/>
  <tizen:privilege name="http://tizen.org/privilege/application.launch"/>
  <tizen:privilege name="http://developer.samsung.com/privilege/avplay"/>

  <tizen:setting screen-orientation="landscape" context-menu="disable"
                 background-support="disable" encryption="disable"
                 install-location="auto" hwkey-event="enable"/>
</widget>
`;
}

/* -------------------------------- Build -------------------------------- */

function build() {
  rmrf(OUT);
  fs.mkdirSync(OUT, { recursive: true });

  copyDir(path.join(ROOT, 'css'), path.join(OUT, 'css'));
  copyDir(path.join(ROOT, 'js'), path.join(OUT, 'js'), function (name) {
    return name === 'secrets.example.js';
  });

  // index.html com o webapis da TV (AVPlay) antes dos scripts do app
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const anchor = '<script src="js/core/utils.js"></script>';
  if (html.indexOf(anchor) < 0) {
    throw new Error('index.html: âncora dos scripts não encontrada');
  }
  html = html.replace(anchor, '<script src="$WEBAPIS/webapis/webapis.js"></script>\n  ' + anchor);
  fs.writeFileSync(path.join(OUT, 'index.html'), html);

  // App.Config.dev = false
  const appFile = path.join(OUT, 'js', 'app.js');
  let app = fs.readFileSync(appFile, 'utf8');
  if (!/dev:\s*true/.test(app)) {
    throw new Error('js/app.js: "dev: true" não encontrado');
  }
  app = app.replace(/dev:\s*true/, 'dev: false');
  fs.writeFileSync(appFile, app);

  fs.writeFileSync(path.join(OUT, 'config.xml'), configXml());
  makeIcon(path.join(OUT, 'icon.png'));

  console.log('build/tv pronto — versão ' + VERSION + ', app ' + PACKAGE_ID + '.' + APP_NAME);
}

build();

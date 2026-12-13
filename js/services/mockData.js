/* ==========================================================================
   mockData.js — Dados de demonstração no formato DTO do Jellyfin
   (BaseItemDto / UserDto) + extensões do cliente com prefixo "_".
   Títulos, elenco e sinopses são FICTÍCIOS.

   O banco é construído sob demanda (getDb), sem efeitos ao carregar o script.
   Acesso deve passar por App.Api (MockProvider) — telas não leem daqui.
   ========================================================================== */
window.App = window.App || {};

window.App.MockData = (function () {
  'use strict';

  const TICKS_PER_MINUTE = 600000000;
  const DAY_MS = 86400000;

  /** Configuração do mock (pode ser alterada no console para testes). */
  const config = {
    remoteImages: true,   // false = só placeholders SVG gerados (offline)
    latencyMin: 80,       // atraso artificial de "rede" (ms)
    latencyMax: 220
  };

  /* ---------------------------------------------------------------------
     Pools de nomes (fictícios)
     --------------------------------------------------------------------- */
  const CAST_POOL = [
    'Helena Moraes', 'Rafael Antunes', 'Lívia Castro', 'Bruno Tavares', 'Camila Rocha',
    'Diego Fontana', 'Marina Vasques', 'Thiago Lemos', 'Beatriz Navarro', 'Caio Ferraz',
    'Júlia Prado', 'Otávio Reis', 'Sofia Albuquerque', 'Lucas Bittencourt', 'Aline Duarte',
    'Gabriel Sato', 'Renata Kobayashi', 'Pedro Valadares', 'Isadora Lins', 'Mateus Correia'
  ];
  const DIRECTOR_POOL = [
    'Ana Mendes', 'Ricardo Saldanha', 'Tomás Okada', 'Clara Vilela', 'Eduardo Brandão', 'Mariana Hayashi'
  ];
  const ROLE_POOL = [
    'Clara', 'Davi', 'Inês', 'Rui', 'Akemi', 'Joaquim', 'Lia', 'Ícaro', 'Yuki', 'Benedito', 'Nina', 'Kenji'
  ];
  const EPISODE_TITLES = [
    'O Começo', 'Sombras do Passado', 'Ponto sem Retorno', 'A Proposta', 'Fogo Cruzado',
    'Verdades Ocultas', 'O Plano', 'Revelação', 'Aliados Improváveis', 'Contra o Tempo',
    'A Queda', 'Recomeço', 'Sob a Superfície', 'O Preço da Escolha', 'Último Aviso'
  ];
  const EPISODE_HOOKS = [
    'Uma descoberta inesperada muda os planos do grupo.',
    'Um velho inimigo reaparece no pior momento possível.',
    'As alianças são colocadas à prova quando ninguém mais confia em ninguém.',
    'Um segredo do passado vem à tona e ameaça tudo.',
    'Uma decisão difícil precisa ser tomada antes do amanhecer.',
    'O plano perfeito começa a desmoronar peça por peça.',
    'Uma pista escondida leva a um lugar que ninguém esperava.'
  ];

  /* ---------------------------------------------------------------------
     Catálogo — Filmes no servidor
     media: { uhd, hdr, ch (canais de áudio), cc (legenda) }
     --------------------------------------------------------------------- */
  const MOVIES = [
    { id: 'mv-001', name: 'O Último Farol', genres: ['Drama', 'Suspense'], year: 2025, premiere: '2025-11-14', minutes: 118, rating: '14', score: 8.1, studio: 'Atlântica Filmes', color: '#1F3A5A', badge: 'Novo', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'Uma faroleira solitária encontra um náufrago sem memória e precisa decidir se ele é a salvação ou a ameaça que a ilha esperava.' },
    { id: 'mv-002', name: 'Rota de Fuga: Lisboa', genres: ['Ação', 'Suspense'], year: 2024, minutes: 124, rating: '16', score: 7.4, studio: 'Vértice Studios', color: '#6B2E1F', media: { uhd: true, ch: 6, cc: true },
      overview: 'Um ex-agente aposentado é arrastado para uma perseguição pelas ladeiras de Lisboa quando a filha de um velho parceiro desaparece.' },
    { id: 'mv-003', name: 'Café com Saudade', genres: ['Comédia', 'Romance'], year: 2023, minutes: 102, rating: '12', score: 7.0, studio: 'Bossa Produções', color: '#7A5230', media: { ch: 2, cc: true },
      overview: 'Dois desconhecidos dividem a mesma mesa de um café histórico todas as manhãs — até que um bilhete esquecido muda tudo.' },
    { id: 'mv-004', name: 'Horizonte Vermelho', genres: ['Ficção científica', 'Aventura'], year: 2025, premiere: '2025-10-03', minutes: 141, rating: '12', score: 8.4, studio: 'Órbita Pictures', color: '#8C2F1B', badge: 'Novo', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'A primeira tripulação brasileira a pousar em Marte descobre que não está sozinha — e que a missão nunca foi apenas científica.' },
    { id: 'mv-005', name: 'A Casa das Marés', genres: ['Terror', 'Mistério'], year: 2024, minutes: 97, rating: '16', score: 6.9, studio: 'Névoa Filmes', color: '#22343C', media: { ch: 6, cc: true },
      overview: 'Ao herdar uma casa à beira-mar, uma família percebe que os cômodos mudam de lugar sempre que a maré sobe.' },
    { id: 'mv-006', name: 'Doze Badaladas', genres: ['Ação', 'Thriller'], year: 2025, premiere: '2025-08-22', minutes: 112, rating: '16', score: 7.2, studio: 'Vértice Studios', color: '#5A1E24', media: { uhd: true, ch: 6, cc: true },
      overview: 'Um grupo de mercenários tem até a meia-noite para atravessar a Europa e impedir um leilão de armas que pode mudar o rumo de uma guerra.' },
    { id: 'mv-007', name: 'O Mapa de Areia', genres: ['Aventura', 'Família'], year: 2022, minutes: 109, rating: 'L', score: 7.6, studio: 'Bossa Produções', color: '#C08A3E', media: { ch: 6, cc: true },
      overview: 'Três irmãos encontram um mapa antigo no sótão do avô e partem numa aventura pelas dunas dos Lençóis Maranhenses.' },
    { id: 'mv-008', name: 'Sinfonia do Asfalto', genres: ['Drama', 'Música'], year: 2023, minutes: 128, rating: '14', score: 7.9, studio: 'Lumen Filmes', color: '#3B2A4F', media: { ch: 6, cc: true },
      overview: 'Um maestro em decadência monta uma orquestra com músicos de rua de São Paulo para uma última apresentação.' },
    { id: 'mv-009', name: 'Cidade de Neon', genres: ['Ficção científica', 'Policial'], year: 2024, minutes: 133, rating: '16', score: 8.0, studio: 'Órbita Pictures', color: '#2A1B5C', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'Em 2079, uma detetive com memórias implantadas investiga um assassinato que ela mesma parece ter cometido.' },
    { id: 'mv-010', name: 'Pequenos Gigantes', genres: ['Animação', 'Família'], year: 2025, premiere: '2025-07-11', minutes: 94, rating: 'L', score: 7.3, studio: 'Estúdio Colmeia', color: '#3E7A3A', media: { uhd: true, ch: 6, cc: true },
      overview: 'Uma colônia de formigas precisa se unir a besouros rivais para salvar o jardim de uma reforma desastrosa.' },
    { id: 'mv-011', name: 'Entre Montanhas', genres: ['Drama', 'Aventura'], year: 2024, minutes: 121, rating: '12', score: 7.5, studio: 'Lumen Filmes', color: '#4B6475', media: { uhd: true, ch: 2, cc: true },
      overview: 'Um guia de montanha e uma fotógrafa ficam presos por uma nevasca e precisam confiar um no outro para sobreviver.' },
    { id: 'mv-012', name: 'Operação Maré Alta', genres: ['Ação', 'Comédia'], year: 2025, premiere: '2025-11-21', minutes: 106, rating: '14', score: 6.8, studio: 'Vértice Studios', color: '#1C5C7A', badge: 'Top 10', media: { uhd: true, ch: 6, cc: true },
      overview: 'Dois policiais que se odeiam são forçados a trabalhar disfarçados num cruzeiro de luxo infiltrado por contrabandistas.' },
    { id: 'mv-013', name: 'O Jardim Secreto de Inês', genres: ['Drama', 'Fantasia'], year: 2023, minutes: 115, rating: '10', score: 7.7, studio: 'Estúdio Colmeia', color: '#4F6B2C', media: { ch: 2, cc: true },
      overview: 'Uma menina descobre que as plantas do jardim da avó guardam lembranças de quem as plantou.' },
    { id: 'mv-014', name: 'Noite sem Fim', genres: ['Terror'], year: 2025, minutes: 99, rating: '18', score: 6.6, studio: 'Névoa Filmes', color: '#141A2B', media: { hdr: true, ch: 6 },
      overview: 'Numa cidade onde o sol não nasce há sete dias, um grupo de sobreviventes descobre o que se esconde na escuridão.' },
    { id: 'mv-015', name: 'Correnteza', genres: ['Suspense', 'Drama'], year: 2024, minutes: 117, rating: '14', score: 7.8, studio: 'Atlântica Filmes', color: '#24485A', media: { uhd: true, ch: 6, cc: true },
      overview: 'Uma advogada ambiental arrisca tudo para provar que uma barragem esconde uma tragédia anunciada.' },
    { id: 'mv-016', name: 'Sabor da Estrada', genres: ['Documentário', 'Gastronomia'], year: 2023, minutes: 88, rating: 'L', score: 8.2, studio: 'Bossa Produções', color: '#A35B2A', media: { ch: 2, cc: true },
      overview: 'Um chef viaja de kombi pelo interior do Brasil em busca de receitas que estão desaparecendo.' }
  ];

  /* ---------------------------------------------------------------------
     Séries e Animes no servidor
     seasons × episodes gerados; dub = áudio em português disponível
     --------------------------------------------------------------------- */
  const SERIES = [
    { id: 'sr-001', name: 'Mestre do Disfarce', genres: ['Crime', 'Drama'], year: 2023, minutes: 48, rating: '14', score: 8.3, studio: 'Lumen Séries', color: '#2C3E50', seasons: 2, episodes: 5, status: 'Continuing', media: { uhd: true, ch: 6, cc: true },
      overview: 'Inspirado nas histórias de um ladrão lendário, um homem usa disfarces e muita astúcia para vingar a injustiça cometida contra o pai.' },
    { id: 'sr-002', name: 'Fronteira Gelada', genres: ['Ação', 'Suspense'], year: 2025, premiere: '2025-10-10', minutes: 52, rating: '16', score: 7.6, studio: 'Vértice Séries', color: '#3A5568', seasons: 1, episodes: 8, status: 'Continuing', badge: 'Novo episódio', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'Quando um avião cai numa região isolada do Alasca, uma xerife precisa proteger a única testemunha enquanto uma tempestade se aproxima.' },
    { id: 'sr-003', name: 'Hospital Central', genres: ['Drama', 'Medicina'], year: 2021, minutes: 45, rating: '14', score: 7.9, studio: 'Lumen Séries', color: '#2E6B6B', seasons: 3, episodes: 6, status: 'Ended', media: { ch: 2, cc: true },
      overview: 'Os plantões, as perdas e as pequenas vitórias da equipe de emergência do maior hospital público do país.' },
    { id: 'sr-004', name: 'Os Herdeiros', genres: ['Drama', 'Suspense'], year: 2024, minutes: 55, rating: '16', score: 8.0, studio: 'Atlântica Séries', color: '#4A3B2A', seasons: 1, episodes: 6, status: 'Continuing', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'Após a morte do patriarca, quatro irmãos disputam o controle de um império do café — e de todos os seus segredos.' },
    { id: 'sr-005', name: 'Monstros do Abismo', genres: ['Ficção científica', 'Aventura'], year: 2024, minutes: 50, rating: '12', score: 7.7, studio: 'Órbita Séries', color: '#1E4D5C', seasons: 2, episodes: 5, status: 'Continuing', media: { uhd: true, hdr: true, ch: 6, cc: true },
      overview: 'Uma equipe de cientistas investiga criaturas colossais que despertam no fundo do oceano Atlântico.' },
    { id: 'sr-006', name: 'Detetive Aurora', genres: ['Policial', 'Mistério'], year: 2022, minutes: 47, rating: '14', score: 7.4, studio: 'Lumen Séries', color: '#5C3A5E', seasons: 2, episodes: 6, status: 'Continuing', media: { ch: 6, cc: true },
      overview: 'Uma detetive com memória fotográfica resolve crimes impossíveis numa Salvador cheia de histórias.' },
    { id: 'sr-007', name: 'Vizinhos de Porta', genres: ['Comédia'], year: 2023, minutes: 24, rating: '10', score: 7.1, studio: 'Bossa Séries', color: '#C2703D', seasons: 2, episodes: 6, status: 'Continuing', media: { ch: 2, cc: true },
      overview: 'Seis vizinhos de um prédio sem elevador transformam cada reunião de condomínio em um pequeno caos.' },

    // Animes
    { id: 'an-001', name: 'Lâmina do Crepúsculo', genres: ['Ação', 'Fantasia'], year: 2024, minutes: 24, rating: '14', score: 8.7, studio: 'Studio Hoshizora', color: '#5B2333', seasons: 2, episodes: 6, status: 'Continuing', anime: true, dub: true, badge: 'Novo episódio', media: { ch: 2, cc: true },
      overview: 'Uma jovem espadachim herda uma lâmina amaldiçoada que só desperta ao pôr do sol — e passa a ser caçada por todos os clãs.' },
    { id: 'an-002', name: 'Academia Estelar', genres: ['Ação', 'Ficção científica', 'Escolar'], year: 2025, minutes: 24, rating: '12', score: 8.1, studio: 'Kumo Animation', color: '#24316B', seasons: 1, episodes: 8, status: 'Continuing', anime: true, dub: false, media: { ch: 2, cc: true },
      overview: 'Na academia mais exigente da galáxia, um cadete sem poderes precisa provar que merece pilotar um mecha.' },
    { id: 'an-003', name: 'Cozinha dos Espíritos', genres: ['Slice of life', 'Fantasia'], year: 2025, minutes: 24, rating: 'L', score: 8.4, studio: 'Studio Hoshizora', color: '#B5653A', seasons: 1, episodes: 8, status: 'Continuing', anime: true, dub: false, media: { ch: 2, cc: true },
      overview: 'Uma cozinheira abre um restaurante noturno frequentado apenas por espíritos famintos — e por suas histórias.' },
    { id: 'an-004', name: 'Ronin Digital', genres: ['Ação', 'Cyberpunk'], year: 2024, minutes: 24, rating: '16', score: 8.2, studio: 'Kumo Animation', color: '#1A2E4A', seasons: 1, episodes: 6, status: 'Ended', anime: true, dub: true, media: { uhd: true, ch: 6, cc: true },
      overview: 'Em Neo-Edo, um samurai cibernético vende seus serviços para quem pagar mais, até aceitar o contrato errado.' },
    { id: 'an-005', name: 'Pétalas de Outono', genres: ['Romance', 'Drama'], year: 2023, minutes: 24, rating: '12', score: 8.0, studio: 'Aozora Works', color: '#9C4A3A', seasons: 1, episodes: 6, status: 'Ended', anime: true, dub: true, media: { ch: 2, cc: true },
      overview: 'Dois estudantes trocam cartas anônimas pela biblioteca da escola sem saber que já se conhecem.' },
    { id: 'an-006', name: 'Caçadores de Relíquias', genres: ['Aventura', 'Comédia'], year: 2023, minutes: 24, rating: '12', score: 7.8, studio: 'Aozora Works', color: '#7A5A1E', seasons: 2, episodes: 6, status: 'Continuing', anime: true, dub: true, media: { ch: 2, cc: true },
      overview: 'Uma dupla atrapalhada de arqueólogos percorre ruínas encantadas em busca de relíquias que realizam desejos.' },
    { id: 'an-007', name: 'O Reino Invertido', genres: ['Isekai', 'Fantasia'], year: 2025, minutes: 24, rating: '14', score: 7.9, studio: 'Kumo Animation', color: '#3D2B6B', seasons: 1, episodes: 8, status: 'Continuing', anime: true, dub: true, media: { ch: 2, cc: true },
      overview: 'Um programador renasce num mundo onde a magia funciona como código — e encontra um bug capaz de destruir tudo.' },
    { id: 'an-008', name: 'Pequeno Ninja Kaito', genres: ['Comédia', 'Família'], year: 2022, minutes: 22, rating: 'L', score: 7.2, studio: 'Studio Hoshizora', color: '#2F7A5A', seasons: 1, episodes: 6, status: 'Ended', anime: true, dub: true, media: { ch: 2, cc: true },
      overview: 'Kaito quer ser o maior ninja da vila, mas primeiro precisa aprender a não tropeçar na própria sombra.' }
  ];

  /* ---------------------------------------------------------------------
     Radar — títulos externos (TMDB / AniList) que NÃO estão no servidor
     --------------------------------------------------------------------- */
  const RADAR = [
    { id: 'rd-001', type: 'Movie', source: 'tmdb', name: 'Ecos de Marte', genres: ['Ficção científica', 'Drama'], year: 2026, minutes: 132, rating: '12', color: '#7A2E1E', radarStatus: 'Estreia nos cinemas',
      overview: 'Uma engenheira recebe sinais de rádio vindos de Marte com a voz da mãe, desaparecida há vinte anos.' },
    { id: 'rd-002', type: 'Movie', source: 'tmdb', name: 'A Rainha do Deserto', genres: ['Aventura', 'Ação'], year: 2026, minutes: 126, rating: '14', color: '#B0782E', radarStatus: 'Estreia nos cinemas',
      overview: 'Uma arqueóloga e um contrabandista atravessam o Saara atrás do túmulo perdido de uma rainha guerreira.' },
    { id: 'rd-003', type: 'Movie', source: 'tmdb', name: 'Último Trem para Kyoto', genres: ['Drama', 'Romance'], year: 2025, minutes: 110, rating: '12', color: '#5E3A4E', radarStatus: 'Em cartaz',
      overview: 'Dois estranhos perdem o último trem da noite e atravessam Kyoto a pé até o amanhecer.' },
    { id: 'rd-004', type: 'Movie', source: 'tmdb', name: 'Guardiões do Vale', genres: ['Animação', 'Família'], year: 2025, minutes: 98, rating: 'L', color: '#2E6B3E', radarStatus: 'Em cartaz',
      overview: 'Uma raposa e um lobo precisam proteger o vale encantado de uma máquina que devora florestas.' },
    { id: 'rd-005', type: 'Series', source: 'anilist', anime: true, name: 'Kitsune: A Raposa de Nove Caudas', genres: ['Fantasia', 'Ação'], year: 2025, minutes: 24, rating: '14', color: '#C2502A', radarStatus: 'Em exibição no Japão',
      overview: 'Uma raposa espiritual presa no corpo de uma colegial precisa recuperar suas nove caudas antes do eclipse.' },
    { id: 'rd-006', type: 'Series', source: 'anilist', anime: true, name: 'Mecha Zero: Despertar', genres: ['Mecha', 'Ficção científica'], year: 2025, minutes: 24, rating: '12', color: '#3A4A6B', radarStatus: 'Em exibição no Japão',
      overview: 'Quando a última cidade flutuante perde a energia, uma piloto novata desperta o mecha proibido do avô.' },
    { id: 'rd-007', type: 'Series', source: 'anilist', anime: true, name: 'Melodia de Inverno', genres: ['Música', 'Romance'], year: 2025, minutes: 24, rating: '10', color: '#6B8BA8', radarStatus: 'Em exibição no Japão',
      overview: 'Uma pianista que perdeu a audição de um ouvido forma uma banda improvável com colegas do clube de neve.' },
    { id: 'rd-008', type: 'Series', source: 'tmdb', name: 'O Pacto', genres: ['Suspense', 'Drama'], year: 2026, minutes: 50, rating: '16', color: '#2B2B3A', radarStatus: 'Estreia em streaming',
      overview: 'Cinco amigos de infância fizeram um pacto aos doze anos. Vinte anos depois, um deles decide cobrá-lo.' },
    { id: 'rd-009', type: 'Movie', source: 'anilist', anime: true, name: 'Asas de Papel', genres: ['Drama', 'Fantasia'], year: 2026, minutes: 105, rating: '10', color: '#4A7AA8', radarStatus: 'Estreia nos cinemas',
      overview: 'Um menino que dobra pássaros de papel descobre que cada um deles ganha vida ao entardecer.' }
  ];

  /* ---------------------------------------------------------------------
     Perfis, destaques, coleções, progresso e lançamentos
     --------------------------------------------------------------------- */
  const PROFILES = [
    { Id: 'u-flavio', Name: 'Flavio', PrimaryImageTag: null, _avatar: { initials: 'FL', emoji: null, color: '#3A3F4B' } },
    { Id: 'u-valeria', Name: 'Valeria', PrimaryImageTag: null, _avatar: { initials: 'VA', emoji: '🌹', color: '#E2502A' } },
    { Id: 'u-convidado', Name: 'Convidado', PrimaryImageTag: null, _avatar: { initials: 'CO', emoji: '🛸', color: '#3FBFA0' } }
  ];

  const FEATURED_IDS = ['mv-001', 'an-001', 'sr-001', 'mv-004', 'mv-012', 'sr-002'];

  // Linha de destaque exibida no Hero (ex.: "Filme número 1 do servidor")
  const HIGHLIGHTS = {
    'mv-001': 'Filme número 1 do servidor',
    'an-001': 'Novo episódio todo domingo',
    'sr-001': 'Temporada 2 completa',
    'mv-004': 'Em 4K HDR com som 5.1',
    'mv-012': 'Top 10 do servidor esta semana',
    'sr-002': 'Episódios novos toda sexta'
  };
  const FAVORITE_IDS = ['mv-004', 'an-001', 'sr-004', 'an-003', 'rd-001'];
  const CINEMA_NIGHT_IDS = ['mv-004', 'mv-002', 'mv-012', 'mv-009', 'mv-001', 'mv-011'];

  // Itens em "Continuar Assistindo"
  const RESUME_PLAN = [
    { id: 'sr-001', season: 2, episode: 2, progress: 0.9, daysAgo: 0 },
    { id: 'mv-006', progress: 0.62, daysAgo: 1 },
    { id: 'an-004', season: 1, episode: 4, progress: 0.55, daysAgo: 1 },
    { id: 'sr-005', season: 1, episode: 3, progress: 0.3, daysAgo: 2 },
    { id: 'an-007', season: 1, episode: 2, progress: 0.8, daysAgo: 3 },
    { id: 'mv-009', progress: 0.45, daysAgo: 4 },
    { id: 'sr-002', season: 1, episode: 5, progress: 0.2, daysAgo: 5 }
  ];

  // Calendário: day 0 = hoje, -1 = ontem, > 0 = em breve
  const RELEASE_PLAN = [
    { id: 'an-001', day: 0, time: '19:00', season: 2, episode: 6, tags: ['Dub', 'Leg'] },
    { id: 'an-002', day: 0, time: '14:30', season: 1, episode: 8, tags: ['Leg'] },
    { id: 'sr-002', day: 0, time: '22:00', season: 1, episode: 8, tags: ['Dub', 'Leg'] },
    { id: 'rd-005', day: 0, time: '12:00', season: 1, episode: 1, tags: ['Leg'] },
    { id: 'rd-006', day: 0, time: '16:00', season: 1, episode: 3, tags: ['Leg'] },
    { id: 'mv-012', day: 0, time: '00:00', tags: ['Streaming'] },
    { id: 'rd-003', day: 0, time: '18:00', tags: ['Cinema'] },

    { id: 'an-003', day: -1, time: '13:00', season: 1, episode: 8, tags: ['Leg'] },
    { id: 'an-006', day: -1, time: '17:30', season: 2, episode: 6, tags: ['Dub', 'Leg'] },
    { id: 'sr-006', day: -1, time: '21:00', season: 2, episode: 6, tags: ['Dub', 'Leg'] },
    { id: 'rd-007', day: -1, time: '11:00', season: 1, episode: 2, tags: ['Leg'] },
    { id: 'an-007', day: -1, time: '20:00', season: 1, episode: 8, tags: ['Dub', 'Leg'] },
    { id: 'mv-010', day: -1, time: '00:00', tags: ['Streaming'] },
    { id: 'rd-004', day: -1, time: '18:00', tags: ['Cinema'] },

    { id: 'an-005', day: 2, time: '19:30', season: 2, episode: 1, tags: ['Dub', 'Leg'] },
    { id: 'rd-001', day: 3, time: '18:00', tags: ['Cinema'] },
    { id: 'rd-008', day: 5, time: '00:00', season: 1, episode: 1, tags: ['Streaming'] },
    { id: 'rd-002', day: 6, time: '18:00', tags: ['Cinema'] },
    { id: 'rd-009', day: 10, time: '18:00', tags: ['Cinema'] }
  ];

  let db = null;

  /* ---------------------------------------------------------------------
     Construção
     --------------------------------------------------------------------- */

  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function pickMany(pool, seed, count) {
    const out = [];
    for (let i = 0; out.length < count && i < pool.length * 2; i++) {
      const value = pool[(seed + i * 7) % pool.length];
      if (!out.includes(value)) {
        out.push(value);
      }
    }
    return out;
  }

  function buildPeople(def) {
    const seed = hash(def.id);
    const actors = pickMany(CAST_POOL, seed, 4).map(function (name, i) {
      return { Name: name, Role: ROLE_POOL[(seed + i) % ROLE_POOL.length], Type: 'Actor', Id: 'p-' + hash(name) };
    });
    const director = DIRECTOR_POOL[seed % DIRECTOR_POOL.length];
    return actors.concat([{ Name: director, Role: 'Direção', Type: 'Director', Id: 'p-' + hash(director) }]);
  }

  function buildStreams(def) {
    const m = def.media || {};
    const channels = m.ch || 2;
    const streams = [{
      Type: 'Video',
      Codec: m.uhd ? 'hevc' : 'h264',
      Width: m.uhd ? 3840 : 1920,
      Height: m.uhd ? 2160 : 1080,
      VideoRange: m.hdr ? 'HDR' : 'SDR'
    }];
    if (def.anime) {
      streams.push({ Type: 'Audio', Language: 'jpn', Channels: channels, IsDefault: !def.dub });
      if (def.dub) {
        streams.push({ Type: 'Audio', Language: 'por', Channels: channels, IsDefault: true });
      }
      streams.push({ Type: 'Subtitle', Language: 'por', IsDefault: !def.dub });
    } else {
      streams.push({ Type: 'Audio', Language: 'por', Channels: channels, IsDefault: true });
      if (m.cc) {
        streams.push({ Type: 'Subtitle', Language: 'por', IsDefault: false });
      }
    }
    return streams;
  }

  function buildProviderIds(def) {
    const seed = hash(def.id);
    const ids = { Tmdb: String(100000 + (seed % 800000)) };
    if (def.anime) {
      ids.AniList = String(10000 + (seed % 170000));
    } else {
      ids.Imdb = 'tt' + (1000000 + (seed % 8000000));
    }
    return ids;
  }

  function emptyUserData() {
    return {
      PlaybackPositionTicks: 0,
      PlayedPercentage: 0,
      Played: false,
      IsFavorite: false,
      UnplayedItemCount: 0,
      LastPlayedDate: null
    };
  }

  function mockMeta(color, seed) {
    // images.*: caminho local opcional (ex.: 'assets/img/mock/mv-001-poster.jpg'); null = automático
    return { color: color, seed: seed, images: { primary: null, backdrop: null, thumb: null, logo: null } };
  }

  function buildBaseItem(def, type) {
    const source = def.source || 'server';
    const isExternal = source !== 'server';
    const userData = emptyUserData();
    userData.IsFavorite = FAVORITE_IDS.includes(def.id);

    return {
      Id: def.id,
      Name: def.name,
      OriginalTitle: def.original || def.name,
      Type: type,
      Overview: def.overview,
      Taglines: def.tagline ? [def.tagline] : [],
      ProductionYear: def.year,
      PremiereDate: (def.premiere || (def.year + '-03-01')) + 'T00:00:00.000Z',
      RunTimeTicks: def.minutes ? def.minutes * TICKS_PER_MINUTE : null,
      OfficialRating: def.rating,
      CommunityRating: def.score || null,
      Genres: def.genres.slice(),
      Studios: def.studio ? [{ Name: def.studio }] : [],
      People: buildPeople(def),
      ImageTags: { Primary: 'mock-primary', Thumb: 'mock-thumb' },
      BackdropImageTags: ['mock-backdrop'],
      ProviderIds: buildProviderIds(def),
      UserData: userData,
      MediaStreams: isExternal ? [] : buildStreams(def),
      _source: source,
      _isAnime: !!def.anime,
      _badge: def.badge || null,
      _highlight: HIGHLIGHTS[def.id] || null,
      _radar: isExternal ? {
        provider: source === 'anilist' ? 'AniList' : 'TMDB',
        status: def.radarStatus || 'Em breve'
      } : null,
      _mock: mockMeta(def.color, def.id)
    };
  }

  function buildSeries(def, store) {
    const series = buildBaseItem(def, 'Series');
    const seasonCount = def.seasons || 0;
    const seasons = [];
    const allEpisodes = [];

    series.Status = def.status || 'Continuing';
    series.ChildCount = seasonCount;

    for (let s = 1; s <= seasonCount; s++) {
      const seasonId = def.id + '-s' + s;
      const season = {
        Id: seasonId,
        Name: 'Temporada ' + s,
        Type: 'Season',
        SeriesId: def.id,
        SeriesName: def.name,
        IndexNumber: s,
        ChildCount: def.episodes,
        ProductionYear: def.year + s - 1,
        ImageTags: { Primary: 'mock-primary' },
        UserData: emptyUserData(),
        _source: series._source,
        _isAnime: series._isAnime,
        _mock: mockMeta(def.color, seasonId)
      };
      const episodes = [];

      for (let e = 1; e <= def.episodes; e++) {
        const episodeId = seasonId + 'e' + e;
        const seed = hash(def.id) + s * 5 + e;
        const episode = {
          Id: episodeId,
          Name: EPISODE_TITLES[seed % EPISODE_TITLES.length],
          Type: 'Episode',
          SeriesId: def.id,
          SeriesName: def.name,
          SeasonId: seasonId,
          SeasonName: season.Name,
          ParentIndexNumber: s,
          IndexNumber: e,
          Overview: EPISODE_HOOKS[seed % EPISODE_HOOKS.length],
          ProductionYear: def.year + s - 1,
          PremiereDate: new Date(Date.UTC(def.year + s - 1, 0, 10 + (e - 1) * 7)).toISOString(),
          RunTimeTicks: def.minutes * TICKS_PER_MINUTE,
          OfficialRating: def.rating,
          Genres: def.genres.slice(),
          ImageTags: { Primary: 'mock-primary' },
          ProviderIds: {},
          UserData: emptyUserData(),
          MediaStreams: JSON.parse(JSON.stringify(series.MediaStreams)),
          _source: series._source,
          _isAnime: series._isAnime,
          _mock: mockMeta(def.color, episodeId)
        };
        episodes.push(episode);
        allEpisodes.push(episode);
        store.byId[episodeId] = episode;
      }

      store.episodesBySeason[seasonId] = episodes;
      store.byId[seasonId] = season;
      seasons.push(season);
    }

    series.RecursiveItemCount = allEpisodes.length;
    series.UserData.UnplayedItemCount = allEpisodes.length;
    store.seasonsBySeries[def.id] = seasons;
    store.episodesBySeries[def.id] = allEpisodes;
    return series;
  }

  function findEpisode(store, seriesId, season, episode) {
    const list = store.episodesBySeries[seriesId] || [];
    return list.find(function (ep) {
      return ep.ParentIndexNumber === season && ep.IndexNumber === episode;
    }) || null;
  }

  function applyResume(store) {
    store.resumeIds = [];
    RESUME_PLAN.forEach(function (plan, order) {
      const target = plan.season
        ? findEpisode(store, plan.id, plan.season, plan.episode)
        : store.byId[plan.id];
      if (!target) {
        return;
      }
      const lastPlayed = new Date(Date.now() - plan.daysAgo * DAY_MS - (order + 1) * 37 * 60000);
      target.UserData.PlaybackPositionTicks = Math.round(target.RunTimeTicks * plan.progress);
      target.UserData.PlayedPercentage = Math.round(plan.progress * 1000) / 10;
      target.UserData.LastPlayedDate = lastPlayed.toISOString();

      if (target.Type === 'Episode') {
        // Episódios anteriores ficam marcados como vistos
        const series = store.byId[plan.id];
        const episodes = store.episodesBySeries[plan.id];
        const index = episodes.indexOf(target);
        for (let i = 0; i < index; i++) {
          episodes[i].UserData.Played = true;
          episodes[i].UserData.PlayedPercentage = 100;
        }
        series.UserData.UnplayedItemCount = episodes.length - index;
        series.UserData.LastPlayedDate = lastPlayed.toISOString();
      }
      store.resumeIds.push(target.Id);
    });
  }

  function build() {
    const store = {
      profiles: JSON.parse(JSON.stringify(PROFILES)),
      items: [],
      byId: {},
      seasonsBySeries: {},
      episodesBySeason: {},
      episodesBySeries: {},
      resumeIds: [],
      featuredIds: FEATURED_IDS.slice(),
      collections: { cinemaNight: CINEMA_NIGHT_IDS.slice() }
    };

    MOVIES.forEach(function (def) {
      const item = buildBaseItem(def, 'Movie');
      store.items.push(item);
      store.byId[item.Id] = item;
    });

    SERIES.forEach(function (def) {
      const item = buildSeries(def, store);
      store.items.push(item);
      store.byId[item.Id] = item;
    });

    RADAR.forEach(function (def) {
      const item = def.type === 'Series' ? buildSeries(def, store) : buildBaseItem(def, 'Movie');
      store.items.push(item);
      store.byId[item.Id] = item;
    });

    applyResume(store);
    return store;
  }

  /** Banco em memória (construído na primeira chamada). */
  function getDb() {
    if (!db) {
      db = build();
    }
    return db;
  }

  /** Recria o banco (útil em testes no console). */
  function resetDb() {
    db = null;
  }

  /**
   * Lançamentos com datas relativas ao dia atual.
   * Retorna [{ id:'today'|'yesterday'|'upcoming', title, date, items:[ReleaseEntry] }]
   * ReleaseEntry.itemId referencia o banco; App.Api anexa o item completo.
   */
  function buildReleases(now) {
    const store = getDb();
    const base = now ? new Date(now.getTime()) : new Date();
    base.setHours(0, 0, 0, 0);

    const yesterday = new Date(base.getTime());
    yesterday.setDate(yesterday.getDate() - 1);

    const groups = {
      today: { id: 'today', title: 'Hoje', date: base.toISOString(), items: [] },
      yesterday: { id: 'yesterday', title: 'Ontem', date: yesterday.toISOString(), items: [] },
      upcoming: { id: 'upcoming', title: 'Em Breve', date: null, items: [] }
    };

    RELEASE_PLAN.forEach(function (plan) {
      if (!store.byId[plan.id]) {
        return;
      }
      const date = new Date(base.getTime());
      date.setDate(date.getDate() + plan.day);
      const parts = plan.time.split(':');
      date.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);

      const episode = plan.season ? findEpisode(store, plan.id, plan.season, plan.episode) : null;
      let key = null;
      if (plan.day === 0) {
        key = 'today';
      } else if (plan.day === -1) {
        key = 'yesterday';
      } else if (plan.day > 0) {
        key = 'upcoming';
      }
      if (!key) {
        return;
      }

      groups[key].items.push({
        id: plan.id + '@' + plan.day + '-' + plan.time,
        itemId: plan.id,
        episodeId: episode ? episode.Id : null,
        kind: plan.season ? 'episode' : 'movie',
        episodeLabel: plan.season ? 'T' + plan.season + ' E' + plan.episode : null,
        episodeTitle: episode ? episode.Name : null,
        time: plan.time,
        date: date.toISOString(),
        dayOffset: plan.day,
        tags: plan.tags.slice()
      });
    });

    Object.keys(groups).forEach(function (key) {
      groups[key].items.sort(function (a, b) {
        return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
      });
    });

    return [groups.today, groups.yesterday, groups.upcoming];
  }

  return {
    TICKS_PER_MINUTE: TICKS_PER_MINUTE,
    config: config,
    getDb: getDb,
    resetDb: resetDb,
    buildReleases: buildReleases
  };
})();

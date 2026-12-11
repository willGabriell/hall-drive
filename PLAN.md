# hall-drive: plano do core (v0)

Jogo de direção cozy em 1ª pessoa, low poly, tráfego com densidade ajustável.
Serve de demo jogável para [analogkb](https://github.com/willGabriell/analogkb): acelerador, freio e esterço proporcionais à profundidade da tecla.

## Stack

- Vite + TypeScript + three.js + `analogkb` (npm 0.1.0)
- Sem engine de física e sem framework de UI: HUD em HTML/CSS por cima do canvas.
- Deploy em HTTPS (GitHub Pages ou Vercel), porque WebHID exige HTTPS ou localhost.

## Estrutura

```
src/
  main.ts       loop com passo fixo, cena, renderer, liga os módulos
  input.ts      único arquivo que conhece a analogkb → { throttle, brake, steer }
  road.ts       road.at(s) → posição/direção no mundo + chunks reciclados
  player.ts     física do carro em road-space (só simulação)
  cockpit.ts    cockpit low poly + câmera 1ª pessoa (só leitura do player)
  traffic.ts    pool de veículos, faixas, seguir o da frente, densidade
  hud.ts        velocímetro, slider de densidade, botão de conectar teclado
  scenery.ts    céu em gradiente + props instanciados ao lado da estrada
  world.ts      tudo que pertence a um mapa num grupo: trocar mapa = dispose + create
  settings.ts   escolhas do jogador no localStorage
  menu.ts       central multimídia (menu inicial + pausa)
  cars.ts       modelos e pinturas do carro
  audio.ts      contexto WebAudio, buses, volumes, sons de interface
  sounds.ts     motor, vento, pneus, cascalho, trânsito passando, batida
  music.ts      rádio lo-fi gerativo
  maps/map.ts     formato de um mapa
  maps/forest.ts  paleta, fog, céu, cenário (dados, não lógica)
```

## Contratos que seguram as melhorias futuras

São quatro decisões de arquitetura. Valem desde o v0 porque mudá-las depois custa caro.

1. **A gameplay roda em road-space.** Todo veículo tem `s` (distância ao longo da estrada) e `x` (deslocamento lateral). Só a renderização converte para o mundo, via `road.at(s)`.
   - No v0 a estrada é reta e `road.at` devolve `(x=0, y=0, z=-s)`.
   - Curvas e colinas entram depois só mudando `road.at`. Tráfego, colisão e física não mudam.
2. **Mapa é um objeto de dados:** `{ palette, fog, sky, scenery(s) → props, profile? }`. O mapa `hills` é só outro arquivo com um perfil de elevação.
3. **`player` expõe estado legível:** `speed`, `throttle`, `rpm` e `lateralVel`. O áudio (pitch do motor) e a câmera (FOV, balanço) só leem esse estado e não mexem na física.
4. **Loop com passo fixo** (acumulador, 60 Hz) para física e IA. O comportamento não muda com o FPS do monitor (60 ou 144 Hz) e o render interpola.

## Commits do core

Cada item é um commit pequeno e jogável ou visível.

| # | Commit | Pronto quando |
|---|---|---|
| 0 | scaffold: vite + ts + three + analogkb | cena vazia com céu e fog renderiza |
| 1 | road: `road.at(s)`, chunks reciclados, faixas pintadas, chão | câmera anda sozinha sem fim |
| 2 | input: `Analog` + `DigitalKeyboardAdapter`, botão WebHID, `granted()` no load | barras de debug mostram throttle/brake/steer |
| 3 | player: aceleração, arrasto, freio, esterço proporcional à velocidade, limite da pista | dirigir pela estrada |
| 4 | camera: cockpit low poly, FOV com a velocidade, leve balanço | sensação de velocidade |
| 5 | traffic: pool, faixas, velocidade alvo, frear atrás do da frente, spawn/recycle perto do player | carros na estrada |
| 6 | traffic: caminhões (mais longos e lentos) e variedade de cor | ultrapassar caminhão |
| 7 | collision: AABB em road-space, batida = perde velocidade + empurrão, sem game over | bater não quebra nada |
| 8 | hud: velocímetro, slider de densidade, status do teclado, pausa | jogável sem console |
| 9 | map forest: árvores com InstancedMesh, paleta cozy, luz de fim de tarde | primeira impressão bonita |
| 10 | deploy | link público em HTTPS |

O v0 fecha no item 10.

## Detalhes do core

- **Input:**
  - Acelerador = `depth('KeyW')`, freio = `depth('KeyS')`, esterço = `depth('KeyD') - depth('KeyA')`.
  - As setas servem como alias.
  - `curve` e `deadzone` ficam expostos no HUD como knobs de calibração.
  - Placas RongYuan param de digitar enquanto transmitem, então nada no jogo pode depender de digitação.
- **Física fake:**
  - `speed += (throttle*accel - brake*brakeForce - drag*speed²) * dt`
  - `x += steer * steerRate * f(speed) * dt`
  - `f(speed)` sobe rápido e satura, para o carro não virar parado nem ficar louco em alta velocidade.
- **Tráfego:**
  - Densidade em veículos/km. O pool tem tamanho fixo e só ativa N veículos.
  - Veículo que fica mais de 300 m atrás do player é reposicionado à frente, fora da vista no fog.
  - Seguir: `alvo = min(vAlvo, vDaFrente * gap/gapSeguro)`. É um IDM simplificado, sem mudança de faixa no v0.
- **Visual cozy desde o v0:** `flatShading`, `MeshLambertMaterial`, uma paleta de 6 cores por mapa, fog colorido que esconde o spawn e `HemisphereLight` com sol baixo.

## Depois do v0

Em ordem sugerida, cada linha é um passo independente.

- **Estrada:** curvas suaves (`road.at` com curvatura por ruído), depois o mapa `hills` com elevação.
- **Áudio:** motor em WebAudio com pitch por `rpm`, vento por `speed`, rádio lo-fi opcional (cozy).
- **Gráficos:** ciclo dia/noite (faróis à noite), post-processing leve (bloom, vinheta), chuva.
- **Gameplay:** IA trocando de faixa, mão dupla, pisca-alerta, retrovisor, modo foto para o post.
- **Performance:** InstancedMesh para o tráfego, LOD no cenário, floating origin se `s` ficar enorme.
- **Demo da lib:** overlay mostrando a profundidade de W/A/S/D em tempo real. É o que vende no LinkedIn.

## Fora do escopo do v0

Física real, menu de seleção de mapa (só existe forest), modelos 3D importados, mobile e gamepad.

---

# Polimento 1: menu inicial ("tela de rota no painel")

Estrutura escolhida na rodada do impeccable: o menu é a **central multimídia do próprio carro**.
O jogo abre já em 1ª pessoa, parado no acostamento, com o tráfego passando. Uma tela no centro do painel tem as abas **Destino / Carro / Som** e o botão **Partir**.

## Brief

- **Quem chega:** visitante do post, quase sempre sem teclado Hall Effect (ver PRODUCT.md). Em 5 s ele precisa entender que é uma demo de teclado analógico e conseguir sair dirigindo.
- **Momento assinatura, "Segure W para partir":** o anel do botão Partir enche na velocidade da profundidade do W.
  - Meio aperto enche devagar; aperto total enche rápido.
  - Cheio, a tela afunda no painel e o carro sai do acostamento.
  - A lib é demonstrada antes do primeiro metro.
- **Mundo visual:** o que já existe, sem mudança. Low poly, fim de tarde, creme `#fff6e8` com tinta `#3d3340` e acento `#e07a5f`, system-ui. A tela ganha moldura na cor do painel (`#4a4350`) para parecer parte do carro, não um modal.
- **Navegação sem digitar,** porque placas analógicas param de mandar eventos de tecla:
  - mouse em tudo;
  - A/D trocam de aba;
  - W segurado parte;
  - P abre e fecha a pausa.

  As teclas são lidas por profundidade (`pressed()`), então funcionam nos dois teclados.
- **Abas:**
  - **Destino:** cards de mapa gerados dos dados do mapa (nome, frase de clima, faixa com as cores reais da paleta) e densidade do trânsito. Mapa futuro aparece como card "em breve", desabilitado. Sem screenshots falsos.
  - **Carro:** chips de pintura. O capô recolore ao vivo, que é o que se vê de dentro. Os dados já preveem modelos, mas a UI só mostra modelo quando existir um segundo.
  - **Som:** Geral, Efeitos e Música (sliders + mudo), salvos no navegador. Uma linha avisa que o áudio chega em breve, até ele existir.
- **Barra de status da tela:** "Teclado comum · Conectar Hall Effect" ou "Hall Effect: M75". A conexão sai do canto da tela de jogo e vai pra cá.
- **Pausa = a mesma tela.** P traz a central de volta com "Continuar" no lugar de "Partir", e trocar de mapa na pausa leva de volta ao acostamento.
- **HUD dirigindo:** teclas WASD e velocímetro ficam. O painel de densidade sai do canto (vai pro Destino) e sobra um botão discreto de pausa.
- **Estados:**
  - primeira visita (dicas de controle no topo da tela);
  - voltando (lembra mapa, cor, volume e densidade);
  - sem WebHID (o botão Conectar some e o status diz por quê);
  - `prefers-reduced-motion` (sem órbita nem afundar da tela, só fade).
- **Fora do escopo:**
  - áudio real;
  - mapa hills;
  - modelos de carro;
  - tela de calibração (deadzone/curva) — fica para depois, numa aba "Teclado" só quando houver placa conectada.

## Commits

| # | Commit | Pronto quando |
|---|---|---|
| 1 | `settings.ts`: mapa, cor, densidade e volumes no `localStorage` | recarregar a página mantém as escolhas |
| 2 | Estados do jogo `menu → dirigindo ⇄ pausa` em `main.ts`; começa parado no acostamento | dá pra jogar sem menu visual, só por P |
| 3 | `world.ts` + `maps/index.ts`: mundo recriável por mapa (`createWorld(map)` / `dispose`) | trocar mapa em runtime sem recarregar |
| 4 | Central multimídia: moldura no painel, abas, status, Partir; mouse + A/D | menu navegável |
| 5 | "Segure W para partir": anel enche pela profundidade, tela afunda, carro sai do acostamento | assinatura funcionando |
| 6 | Aba Destino: cards de mapa a partir dos dados + densidade | escolher mapa e trânsito |
| 7 | Aba Carro: chips de pintura com o capô recolorindo ao vivo; tipo `CarModel` | escolher cor |
| 8 | Aba Som: Geral, Efeitos, Música e mudo, salvos | sliders persistem |
| 9 | Pausa reutiliza a central; HUD enxuto | fluxo completo |
| 10 | Passe final: motion, reduced-motion, telas baixas, detector do impeccable, review de acabamento | pronto pra post |

## Depois do menu

1. Áudio: motor por velocidade, vento, rádio lo-fi; os sliders ganham função.
2. Mapa hills (elevação em `road.at`).
3. Segundo modelo de carro.
4. Aba Teclado com calibração.

---

# Polimento 2: o que aprender com o Quickdrive

Fonte: página da Steam (Rischer Kriebl, lançado em 10/12/2026), 18 screenshots e frames dos
vídeos. É inspiração de técnica, não cópia: o Quickdrive é arcade competitivo (contra o relógio,
batida encerra a corrida); o hall-drive continua cozy, sem placar e sem game over.

## Curadoria: o que faz o Quickdrive funcionar

**Estética**
- Flat, low poly e **sem texturas**, igual ao nosso. O que faz parecer "ilustrado" são:
  - céu em camadas pintadas: nuvens em faixas, sol com halo em anéis, montanhas distantes em 2–3 planos de cor (perspectiva atmosférica);
  - um marco no horizonte por bioma (monte nevado, skyline, palmeiras): identidade em um frame;
  - paleta de bioma forte e coesa (sakura rosa, deserto laranja, noite roxa, inverno azul).
- Cockpit vivo: mãos e braços no volante, painel com relógios, faixa da cor do carro no painel, **retrovisor funcionando** (mostra o tráfego atrás).
- **Sensação de velocidade** é o que mais se destaca:
  - linhas brancas de vento nas bordas da tela e blur radial nas laterais;
  - objetos próximos borram ao passar;
  - postes refletores, placas chevron nas curvas e placas de saída dão referência de velocidade.
- Câmera inclina com o volante (horizonte gira poucos graus) e as mãos giram junto.
- HUD mínimo e editorial: chip no canto superior esquerdo (nome do trecho, km/total, tempo) e velocímetro grande em itálico bold no canto inferior direito.
- Feedback de evento por tipografia grande e curta ("CRASH", "GOLD", "180 M BEHIND").

**Level design**
- Cada bioma é um trecho fixo (~6 km) com **um comportamento próprio escrito em uma linha** no menu (ex.: curvas e morros, carros entrando por acessos). 10 biomes + conjuntos extras.
- Tráfego idêntico a cada tentativa: o jogador aprende onde abrem as brechas. Domínio por repetição.
- Cards de bioma com barrinhas de dificuldade.
- Ritmo vem do tráfego (pelotões, acessos, caminhões lentos) mais do que da geometria.

**Som**
- A música cresce ao longo da corrida (camadas entrando), puxando o estado de flow.

## O que levar pro hall-drive (dentro do navegador e do clima cozy)

Auditei o código com as skills `game-feel`, `camera-systems`, `audio-design`, `game-ui-ux`,
`performance-optimization`, `level-design` e `threejs-materials-lighting`. Bugs e dívidas que elas
apontaram entram junto.

### Fase A: sensação de velocidade (maior diferença hoje)

| # | Commit | Por quê / pronto quando |
|---|---|---|
| A1 | Mobiliário da estrada: postes refletores a cada 25 m, placas chevron no lado de fora das curvas, marco de km | referência de velocidade e aviso da curva antes dela chegar (level design: telegrafar) |
| A2 | Linhas de vento nas bordas (overlay 2D barato, alpha pela velocidade) | a 120 km/h a tela "corre"; desliga em reduzir movimento |
| A3 | Câmera: roll de 1–2° com esterço e curva, olhar levemente pra dentro da curva; tremida por trauma² com senos (hoje é `Math.random` por frame, que "chia") | skill camera/game-feel; mesmo feel a 30 e 144 fps |
| A4 | Opção "Reduzir movimento" na aba Som→Conforto (tremida, roll, linhas) | acessibilidade, padrão já seguido no menu |

### Fase B: cockpit e mundo

| # | Commit | Por quê / pronto quando |
|---|---|---|
| B1 | Retrovisor funcionando: segunda câmera em viewport pequeno (scissor), baixa resolução, a cada 2 frames | vê o caminhão chegando atrás; custo medido < 2 ms |
| B2 | Mãos e antebraços low poly no volante, girando com ele; relógios no painel; faixa da cor do carro | o cockpit ganha vida e a profundidade do A/D fica visível nas mãos |
| B3 | Céu em camadas: 2–3 silhuetas de morros distantes com cor atmosférica, nuvens em faixas, halo do sol; marco de horizonte por mapa (dados do mapa) | o frame vira ilustração |
| B4 | Tráfego variado: sedã, perua, van, pickup; sombra "blob" sob cada veículo | carros parecem pousados no chão, sem custo de shadow map |

### Fase C: ritmo e tráfego (level design cozy)

| # | Commit | Por quê / pronto quando |
|---|---|---|
| C1 | Trânsito em ondas: trechos calmos e pelotões alternando ao longo da estrada (dente de serra com descanso), multiplicando a densidade escolhida | ritmo sem precisar de placar |
| C2 | Troca de faixa com seta piscando no tráfego (IDM + checagem de brecha) | estrada viva; ultrapassar exige ler os outros |
| C3 | Comportamento por mapa em uma linha + 2 barrinhas (curvas, trânsito) no card de Destino | ex.: Floresta "curvas preguiçosas, trânsito leve" |

### Fase D: som (audio-design)

| # | Commit | Por quê / pronto quando |
|---|---|---|
| D1 | Sliders com ganho ao quadrado (hoje linear: metade do slider quase não muda nada) | bug apontado pela skill |
| D2 | Rádio adaptativo por camadas: parado só teclado e chiado; bateria entra acima de ~60 km/h; melodia em velocidade de cruzeiro; trocas no compasso | a música acompanha a viagem, como no Quickdrive, sem competição |
| D3 | Pass-by com tom por veículo e leve variação; pico ≤ −1 dBFS medido renderizando offline | menos repetição, sem clipar |

### Fase E: interface e controles (game-ui-ux)

| # | Commit | Por quê / pronto quando |
|---|---|---|
| E1 | Gamepad (Gamepad API): gatilhos analógicos pra acelerar/frear, analógico pra esterçar, menu navegável com foco visível | quem não tem Hall Effect sente o "meio aperto" num controle; o teclado continua o herói |
| E2 | Texto mínimo 18 px em 1080p (hoje km/h e dicas têm 13 px), contraste 4,5:1 conferido | skill game-ui-ux |
| E3 | HUD: velocímetro maior em itálico, chip discreto de km rodados e nome do mapa | leitura rápida, estilo editorial |

### Fase F: desempenho e robustez (performance-optimization)

| # | Commit | Por quê / pronto quando |
|---|---|---|
| F1 | Medir: tempo de frame médio e p95 numa cena de pior caso (densidade 60, curva), draw calls via `renderer.info`; orçamento 16,6 ms | número antes de otimizar |
| F2 | Origem flutuante: recentralizar o mundo a cada ~2 km (hoje a posição cresce sem limite e float32 começa a tremer depois de dezenas de km) | dirigir 1 h sem tremedeira |
| F3 | Qualidade automática: reduz pixel ratio e desliga retrovisor/linhas se o p95 passar do orçamento | roda bem em notebook fraco |

**Medição F1 (2026-12-11, `?debug`):** 1280×720, dpr 1, densidade 60, Radeon RX 7600:
render 0,66 ms médio, p95 0,9 ms (com `gl.finish`), **296 draw calls**, 37 mil triângulos. O
gargalo provável em máquina fraca é draw call (cada carro do trânsito são ~5 meshes), não
triângulo. Alvo: < 150 calls com densidade 60.

**E1 (gamepad) adiado** a pedido do autor.

## Ordem sugerida

A → B → D1 (rápido) → C → E → F2/F3, medindo com F1 antes da fase B (o retrovisor é o item
mais caro). Depois disso, voltamos ao roadmap: mapa Colinas, segundo carro, aba Teclado.

## Fora do escopo (de propósito)

- Contra o relógio, medalhas, ranking e game over: o Quickdrive é isso; nós somos o oposto.
- Multiplayer.
- Pós-processamento pesado (motion blur real, bloom): o overlay 2D entrega a sensação gastando quase nada.

---

# Polimento 3: braços novos e câmbio de verdade

Hoje as marchas existem só para o som (`GEAR_TOP` em `player.ts`): a aceleração não depende da
marcha e ninguém troca nada. Os braços são duas caixas amarelas retas presas ao volante.
As duas coisas entram juntas porque a troca de marcha é a animação principal dos braços novos:
a mão direita sai do volante, empurra a alavanca e volta.

## Decisões (2026-12-11)

- **Câmbio automático e manual**, escolhido na aba Carro. Automático é o padrão (o visitante joga
  em segundos); o braço anima nos dois modos.
- **Manual sequencial: E sobe, Q desce.** Lidas por profundidade com `pressed()`, então funcionam
  no teclado comum e na placa Hall Effect (que não manda eventos de tecla).
- **Sem embreagem.** Fora do escopo.
- **Cozy:** o motor nunca morre. Marcha alta em baixa velocidade só puxa fraco; marcha baixa demais
  bate no limitador e corta. Reduzir com o giro alto demais é recusado (a alavanca dá um tranco e
  volta), em vez de estourar o motor.

## Desenho

**Física (`player.ts`)**
- Cada marcha tem relação própria: força = `ENGINE × torque(rpm) × relação`. Marchas baixas
  empurram forte e acabam cedo; altas empurram pouco e vão longe. A curva de torque é uma tabela
  pequena (fraca em baixa, pico no meio, cai perto do corte).
- O `rpm` passa a sair da velocidade e da marcha (`v × relação × k`), não mais de faixas fixas.
  O som (`sounds.ts`) já lê `rpm` e não muda.
- Troca dura ~0,25 s: o torque some durante ela (o carro "respira"), coincidindo com a mão na
  alavanca. Automático sobe perto do corte e desce quando o giro cai abaixo de ~1800 rpm.
- Estado novo no `player`: `gear`, `shifting` (0..1, progresso da troca) e `shiftDir` (±1). A
  câmera e os braços só leem, como manda o contrato 3.

**Braços (`cockpit.ts` → novo `arms.ts`)**
- Cada braço vira ombro → cotovelo → mão com **IK de dois ossos** (lei dos cossenos): dado onde a
  mão precisa estar, o cotovelo se resolve sozinho, apontando para fora e para baixo. Comprimentos
  fixos, então o braço nunca estica nem encolhe.
- Peças low poly com sombreamento chapado: manga com punho dobrado, antebraço afinando, mão com
  palma, bloco de dedos fechado no aro e polegar. Mesma paleta (pele `0xe2b08f`, manga `0xe3a93f`).
- Os ombros ficam fora da tela (atrás e abaixo da câmera); só antebraço e mão aparecem, como no
  cockpit atual.
- Alvos da mão: um ponto no aro do volante (gira com o volante, como hoje com o fator 0,45) e um
  ponto na bola da alavanca.
- Máquina de estados da mão direita: `volante → indo (0,12 s) → empurra/puxa (0,1 s) → voltando
  (0,15 s)`, interpolada com ease. Durante a troca o volante segue esterçando com a mão esquerda.
- Reduzir movimento (`settings.calm`): a mão vai e volta sem o tranco da alavanca.

**Alavanca e console**
- Console central baixo com coifa, alavanca e bola. A bola precisa aparecer no canto inferior
  direito dirigindo em 16:9 e 4:3 (hoje a borda de baixo da tela fica ~35° abaixo do olho).
- A alavanca inclina para frente e para trás no empurrão e volta ao centro (sequencial).

**HUD e menu**
- Marcha atual ao lado do velocímetro ("3", "N" parado no acostamento), maior no manual.
- Aba Carro: seletor "Câmbio: Automático / Manual" salvo em `settings.gearbox`.
- Dica de controle no manual: "E sobe · Q desce".

## Commits

| # | Commit | Pronto quando |
|---|---|---|
| 1 | `player.ts`: relações por marcha, curva de torque, rpm pela velocidade, troca com corte de torque, automático | o carro acelera diferente por marcha; som e rpm seguem; aceleração 0–100 parecida com a de hoje no automático |
| 2 | `settings.gearbox` + `input.ts`: E/Q por profundidade; manual troca, recusa redução perigosa | trocar no manual pelo teclado comum e pela placa |
| 3 | `arms.ts`: IK de dois ossos, peças novas de braço e mão, mãos no aro (sem troca ainda) | visual novo dirigindo; esterço igual ao de hoje; cotovelo nunca atravessa o painel |
| 4 | Console, coifa e alavanca visíveis no canto inferior direito | a bola aparece em 16:9 e 4:3 |
| 5 | Animação da troca: mão direita vai à alavanca, empurra/puxa, volta; alavanca inclina; tranco na recusa | sincronizado com o corte de torque nos dois modos |
| 6 | HUD com a marcha + seletor na aba Carro + dica E/Q | fluxo completo sem console |
| 7 | Som: "clunk" curto da alavanca e queda de giro audível na troca | a troca se ouve sem olhar |
| 8 | Passe final: reduzir movimento, quedas de qualidade, medição F1 (draw calls e frame time) | sem regressão de desempenho |

## Verificação

- `?debug` expõe `hd.player.gear`, `shifting` e `rpm`; um teste rápido no console acelera do zero
  ao topo no automático e confere que as marchas sobem em ordem e o rpm nunca passa do corte.
- Screenshot dirigindo em 16:9 e 4:3: mãos no aro, bola da alavanca visível, cotovelos fora do
  painel; e um no meio da troca.
- Medição F1 antes e depois do commit 3: os braços novos não devem somar mais que ~6 draw calls.

**Feito (2026-12-11).** Commits 3–5 saíram juntos (IK, alavanca e animação dependem um do
outro). Medição: 0–100 km/h em 6,7 s no automático (antes 6,2 s), topo ~160 km/h (antes ~146);
**113 draw calls** e 37 mil triângulos parado no acostamento com 7 veículos (antes 109). O tempo
de frame não foi medido de novo: o painel do navegador estava oculto (1 fps).

## Fora do escopo

Embreagem, H-pattern, motor morrendo, câmbio diferente por modelo de carro (vem com o segundo carro).

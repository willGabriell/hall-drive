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

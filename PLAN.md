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

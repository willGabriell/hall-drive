# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

Cada commit registra o que mudou em **[Não lançado]**. Uma versão só é fechada
(seção nova com número e data, tag git) quando o autor do projeto autorizar.

## [Não lançado]

### Adicionado
- Scaffold: Vite + TypeScript + three.js + analogkb.
- Cena base com céu, fog, luz e chão; loop com passo fixo de 60 Hz.
- PLAN.md com o plano do core (v0) e o roadmap depois dele.
- Estrada infinita de 3 faixas com acostamento e faixas pintadas, em chunks reciclados.
- Road-space `(s, x)`: a gameplay usa só essas coordenadas; `place()` converte para o mundo.
- Input via analogkb: acelerador (W/↑), freio (S/↓) e esterço (A-D/←→) de 0 a 1; fallback de teclado comum; botão de conectar teclado Hall Effect e reconexão automática.
- HUD com teclas WASD que enchem conforme a profundidade do aperto.
- Física do carro: aceleração, freio, arrasto, acostamento mais lento; esterço proporcional à profundidade da tecla (0–100 km/h em ~6 s, máxima ~145 km/h).
- Render interpolado entre passos da simulação (suave em monitores de 144 Hz).
- Cockpit low poly em 1ª pessoa: capô, painel, colunas, teto e volante que gira conforme a profundidade do esterço.
- Câmera: FOV aumenta com a velocidade, leve trepidação da estrada, olha na direção do deslocamento lateral.
- Tráfego: carros low poly nas 3 faixas, faixa da esquerda mais rápida, seguem o veículo da frente (IDM) sem colidir entre si, luz de freio acende ao frear. Densidade em veículos/km; aparecem e somem escondidos no fog ou atrás da câmera.
- Caminhões (12 m, 60–80 km/h) só nas faixas da direita, 1 a cada 5 veículos; cores variadas.
- Colisão com o tráfego (caixas em road-space): batida de frente/traseira separa os carros e tira velocidade, raspada lateral empurra pro lado; tremida de câmera proporcional ao impacto. Sem game over.
- HUD jogável: velocímetro em km/h, slider de densidade do trânsito (0–60 veículos/km), pausa (tecla P ou botão; pausa sozinho ao trocar de janela) e cartão inicial com os controles.
- Mapa forest (fim de tarde de outono): céu em gradiente com sol baixo à frente, fog na cor do horizonte, pinheiros, árvores alaranjadas, arbustos e pedras low poly.
- Mapas viram dados (`src/maps/`): paleta, luz, céu e cenário; o motor só lê.
- Cenário com InstancedMesh em tiles reciclados (poucas draw calls para centenas de árvores).
- PRODUCT.md (público, propósito e restrições) e plano do menu inicial no PLAN.md.
- Escolhas do jogador salvas no navegador (`settings.ts`): mapa, carro, cor, densidade do trânsito e volumes; valores inválidos voltam ao padrão.
- Estados do jogo: começa parado no acostamento com o tráfego passando (menu), W parte, P alterna pausa; trocar de janela pausa.
- `world.ts` e registro de mapas (`maps/index.ts`): o mapa pode ser trocado em tempo real (descarta e recria o mundo); mapas ganham nome e frase de clima.
- Central multimídia no painel (menu inicial e pausa): status do teclado com botão de conectar, frase de apresentação, abas Destino/Carro/Som (mouse, setas ou A/D por profundidade) e botão Partir/Continuar. A câmera olha para o console enquanto a central está aberta.
- Fonte Nunito (self-hosted via @fontsource) e CSS movido para `src/style.css`.
- "Segure W para partir/continuar": o botão enche na velocidade da profundidade do W (aperto total ~0,9 s, meio aperto o dobro); a central afunda no painel ao sair e sobe ao voltar. Clique também funciona.
- Aba Destino: card por mapa com miniatura desenhada a partir das cores reais do mapa (céu, sol, chão, estrada), Colinas como "em breve", e slider de trânsito. Trocar de mapa na pausa volta ao acostamento.
- Aba Carro: 8 pinturas cozy (Terracota, Mostarda, Sálvia, Petróleo, Céu, Ameixa, Creme, Grafite) com o capô recolorindo ao vivo; `cars.ts` já prevê modelos (só Hatch por enquanto).
- Aba Som: volumes Geral, Efeitos e Música e botão Silenciar, salvos no navegador (o áudio em si vem na próxima fase).
- Núcleo de áudio (`audio.ts`): WebAudio sintetizado, sem arquivos; liga no primeiro clique ou tecla; buses de efeitos e música com limitador; volumes e mudo da aba Som aplicados ao vivo. A aba avisa quando o navegador ainda não liberou o som.
- Som do carro: motor sintetizado (dente-de-serra + sub em lowpass que abre com o acelerador) com câmbio falso de 5 marchas (rpm cai na troca), vento e rolagem que crescem com a velocidade, cascalho no acostamento. No menu, o W acelera o motor parado enquanto o botão enche. Tudo silencia na pausa.
- Som do trânsito: o veículo mais próximo passa como um "whoosh" com pan estéreo pelo lado em que está; caminhões mais graves e altos. Batidas têm um baque proporcional ao impacto.
- Sons de interface discretos: tique ao trocar de aba, nota ao escolher mapa ou pintura (cada pintura num tom), arpejo subindo ao partir/continuar e descendo ao pausar.
- Rádio lo-fi gerativo (`music.ts`): progressão Fmaj7–Em7–Dm9–Cmaj9 a 76 BPM com teclado suave, baixo, batida com swing, melodia pentatônica aleatória e chiado de vinil; toca no menu, na pausa e dirigindo, no volume Música.

### Alterado
- HUD enxuto ao dirigir: teclas WASD de profundidade, velocímetro e botão Pausa (P). Densidade e conexão do teclado foram para a central; o cartão central de controles foi substituído por ela.

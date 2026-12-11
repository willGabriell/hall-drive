# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

Cada commit registra o que mudou em **[Não lançado]**. Uma versão só é fechada
(seção nova com número e data, tag git) quando o autor do projeto autorizar.

## [Não lançado]

### Adicionado
- Estrada com curvas e relevo (`track.ts`): retas e curvas suaves geradas sem fim (entrada e saída em ~90 m, sem tranco), com viés de voltar ao rumo inicial para o pôr do sol ficar quase sempre à frente; subidas e descidas por senoides lentas. Começa com 400 m de reta onde o carro estaciona. Cada mapa define o próprio traçado (curva máxima, tamanho de retas e curvas, altura dos morros, quanto o chão sobe ao se afastar da pista).
- Estrada, chão, árvores, tráfego e o próprio carro seguem o traçado: posição, rumo e inclinação. O chão virou faixas largas por chunk, com um leve vale ao redor da pista.
- Curva empurra o carro para fora (curvatura × velocidade²): segurar a faixa pede um aperto parcial do A/D, proporcional à curva e à velocidade. Na curva mais fechada da floresta a 130 km/h, cerca de um quarto do curso da tecla.
- Mobiliário da estrada: postes com refletor âmbar a cada 18 m dos dois lados (referência de velocidade) e placas chevron do lado de fora das curvas, apontando para onde a estrada vira.
- Linhas de vento nas bordas da tela a partir de ~55 km/h, mais fortes e rápidas com a velocidade (canvas 2D por cima, quase sem custo); somem no menu, na pausa e com Reduzir movimento.
- Câmera viva: olha para dentro da curva que vem, inclina com a curva e com o volante; tremida da batida suave (senos sobre um trauma ao quadrado) em vez de ruído aleatório por frame, igual a 30 e 144 fps.
- "Reduzir movimento" na aba Som: desliga linhas de vento, inclinação, olhar na curva e tremida. Começa ligado se o sistema pede menos movimento.
- Tráfego variado: sedã, perua, van e picape (além do caminhão), cada um com sombra de contato no asfalto. Cada veículo agora é uma malha só com cores por vértice: de 296 para 117 draw calls com densidade 60.
- Cockpit com mãos no volante (seguem o giro em parte, como mãos deslizando no aro), antebraços em diagonal, relógios de velocidade e rotação com ponteiro, e uma faixa da cor do carro no painel.
- Retrovisor funcionando: câmera traseira em textura 256×64, espelhada, renderizada a cada 2 frames (≤ 0,24 ms). O tráfego de trás agora surge e some a mais de 170 m, fora do alcance do espelho.
- Céu em camadas pintadas: halo em dois anéis ao redor do sol, nuvens em faixas longas e três cristas de morros distantes cuja cor desbota rumo ao horizonte. Névoa da floresta mais distante (90–470 m) para o fundo aparecer entre as árvores.
- Rádio em camadas que acompanham a viagem: parado ou devagar só teclado, baixo e chiado; a batida entra acima de ~60 km/h e a melodia em velocidade de cruzeiro (~100 km/h). As trocas acontecem só no início do compasso, com histerese para não piscar.
- Cada veículo tem seu próprio tom de passagem; pior caso medido offline (motor no máximo, caminhão passando, batida, volume 100%) em −2,4 dBFS.
- Trânsito em ondas: a estrada alterna trechos calmos e pelotões a cada 1,5 km (dente de serra com descanso); a densidade escolhida vira a média.
- Carros trocam de faixa: presos atrás de alguém mais lento por 3 s, ligam a seta por 1,6 s, conferem a brecha (inclusive você) e passam em 2 s, virando o nariz; voltam para a direita quando a pista está livre. Caminhões ficam nas faixas da direita. 12 min simulados sem nenhuma sobreposição (folga mínima 11,6 m).
- Card de destino mostra como a estrada se comporta: uma linha de clima e dois medidores de 3 traços (Curvas, Relevo).
- HUD de leitura rápida: velocímetro maior e em itálico (44–64 px), rótulo km/h e botão de pausa em 18 px, e um chip discreto com o nome do mapa e os km rodados. Chips do HUD quase opacos para o texto secundário passar de 4,5:1 mesmo sobre o asfalto. Textos pequenos do menu sobem para 13–15 px.
- Origem flutuante: a cada 2 km o mundo é deslocado de volta para perto de (0, 0), evitando o tremido de precisão de float em viagens longas. Testado por 8 km: estrada e árvores continuam ao lado do carro depois de cada deslocamento.
- Qualidade automática: dirigindo, a cada ~3 s o jogo mede o p95 do tempo de frame; acima de 22 ms (~45 fps) desce um degrau: resolução 75%, sem retrovisor, sem riscos de vento, resolução 50%. Só desce, nunca sobe.

### Corrigido
- Sliders de volume agora aplicam o ganho ao quadrado: antes, quase toda a mudança audível ficava no quinto inferior do curso.

## [0.1.0] - 2026-12-11

Primeira versão jogável: um mapa, tráfego, menu inicial e áudio, tudo no navegador.

### Adicionado

#### Direção
- Input via [analogkb](https://github.com/willGabriell/analogkb): acelerador (W/↑), freio (S/↓) e esterço (A-D/←→) de 0 a 1 pela profundidade da tecla; teclado comum como fallback; conexão de teclado Hall Effect via WebHID com reconexão automática.
- Física do carro: aceleração, freio, arrasto e acostamento mais lento; esterço proporcional à profundidade (0–100 km/h em ~6 s, máxima ~145 km/h).
- Cockpit low poly em 1ª pessoa: capô, painel, colunas, teto e volante que gira com o esterço.
- Câmera: FOV cresce com a velocidade, leve trepidação da estrada, acompanha o deslocamento lateral.

#### Estrada e tráfego
- Estrada infinita de 3 faixas com acostamento, em chunks reciclados; toda a gameplay em road-space `(s, x)`.
- Tráfego de carros e caminhões (1 a cada 5, só nas faixas da direita): faixa da esquerda mais rápida, cada veículo segue o da frente (IDM) sem colidir, luz de freio ao frear. Densidade de 0 a 60 veículos/km; aparecem e somem fora da vista.
- Colisão com o tráfego: batida separa os carros e tira velocidade, raspada empurra pro lado, câmera treme conforme o impacto. Sem game over.

#### Mapa
- Floresta, fim de tarde de outono: céu em gradiente com sol baixo, fog na cor do horizonte, pinheiros, árvores alaranjadas, arbustos e pedras.
- Mapas são dados (`src/maps/`: paleta, luz, céu, cenário) e podem ser trocados em tempo real; cenário com InstancedMesh em tiles reciclados.

#### Menu (central multimídia no painel)
- O jogo abre parado no acostamento com o tráfego passando; a câmera olha para a central.
- "Segure W para partir": o botão enche na velocidade da profundidade do W (aperto total ~0,9 s); a central afunda no painel ao sair. Clique também funciona.
- Aba Destino: card por mapa com miniatura desenhada a partir das cores do mapa, Colinas como "em breve", slider de trânsito.
- Aba Carro: 8 pinturas (Terracota, Mostarda, Sálvia, Petróleo, Céu, Ameixa, Creme, Grafite) com o capô recolorindo ao vivo.
- Aba Som: volumes Geral, Efeitos e Música e botão Silenciar.
- Abas por mouse, setas ou A/D (lidos por profundidade, funcionam com o teclado analógico).
- Pausa (P ou botão, e ao trocar de janela) reabre a mesma central com "Segure W para continuar".
- Escolhas salvas no navegador; valores inválidos voltam ao padrão.
- HUD enxuto ao dirigir: teclas WASD que enchem com a profundidade, velocímetro e botão Pausa.

#### Áudio (tudo sintetizado com WebAudio, sem arquivos)
- Motor com câmbio falso de 5 marchas (rpm cai na troca) e timbre que abre com o acelerador; no menu, o W acelera o motor parado.
- Vento e rolagem que crescem com a velocidade, cascalho no acostamento.
- Trânsito passando como "whoosh" com pan estéreo (caminhões mais graves), baque nas batidas.
- Sons de interface discretos ao trocar de aba, escolher mapa/pintura, partir e pausar.
- Rádio lo-fi gerativo: Fmaj7–Em7–Dm9–Cmaj9 a 76 BPM com teclado, baixo, batida com swing, melodia aleatória e chiado de vinil.
- O som liga no primeiro clique ou tecla; a aba Som avisa enquanto o navegador não liberou.

[Não lançado]: https://github.com/willGabriell/hall-drive/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/willGabriell/hall-drive/releases/tag/v0.1.0

# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

Cada commit registra o que mudou em **[Não lançado]**. Uma versão só é fechada
(seção nova com número e data, tag git) quando o autor do projeto autorizar.

## [Não lançado]

## [0.4.0] - 2026-12-12

A viagem ganha o mundo: cinco destinos com arte própria (Floresta, Deserto, Tóquio à noite,
Litoral com a orla e o Morro do Careca, Serra Nevada com neve), estrada de mão dupla com
ultrapassagem e um segundo carro, o Cupê.

### Adicionado

#### Mapas
- **Deserto:** sol gigante encostado no horizonte, céu do roxo ao laranja com raios de luz, mesas de pedra vermelha com faixas de estrato, cactos, ocotillos de pontas vermelhas, yuccas, pilares de pedra, bolas de feno, postes de telégrafo com isoladores e uma caixa d'água solitária ao longe. Retas de mais de 1 km.
- **Tóquio:** noite numa via expressa elevada, com mureta e a cidade lá embaixo. Torres com milhares de janelas acesas, letreiros neon verticais e no topo, outdoors altos, postes com poça de luz, mar de luzes no horizonte e céu estrelado. Faróis e lanternas de todos os carros acesos, com reflexo no asfalto; o carro do jogador projeta o farol na pista. As curvas mais fechadas do jogo.
- **Litoral:** orla de fim de tarde. À direita: calçadão com postes, mureta e uma faixa larga de areia (seca e depois molhada) até a espuma na beira, com coqueiros, guarda-sóis coloridos, toalhas e barracas; brilho do sol cintilando no mar turquesa e veleiros. Lá na frente a praia faz uma enseada, com hotéis e encosta verde, até o Morro do Careca, modelado a partir de fotos: uma crista de dunas coberta de mata, de topo largo e arredondado como uma duna, com o cume careca e a larga língua de areia descendo em diagonal até a praia, e a vila de Ponta Negra colorida no pé. À esquerda: casas brancas com telhado de barro, ciprestes, buganvílias e agaves. Estrada plana, como numa avenida de praia.
- **Serra Nevada:** neve caindo em volta do carro, montanhas de rocha com picos brancos no horizonte, cabanas de madeira com janelas acesas e luz na neve, balizas vermelhas e brancas na beira, bétulas peladas e pedras com neve. Subidas fortes e pista lisa: o volante responde mais devagar e o carro abre mais nas curvas.
- Os cinco mapas aparecem liberados na aba Destino; os cards "em breve" saíram.
- **Floresta, nova arte:** bétulas brancas de copa dourada, bordos vermelhos, pinheiros altos ao fundo, samambaias, troncos caídos, pedras com musgo, cerca de madeira na beira e partículas de luz flutuando no sol baixo.
- Céu de fim de tarde: o céu esquenta perto do sol, com raios de luz suaves (Floresta e Deserto); o chão ganha manchas de cor (folhas, areia, neve azulada) em vez de uma cor só.
- Os cards da aba Destino mostram o brilho e o lado do sol de cada mapa.

#### Estrada
- Mão dupla: duas faixas no sentido contrário à esquerda, depois de uma faixa dupla amarela, com acostamento e balizas próprias.
- Tráfego na contramão: segue o carro da frente, mantém a faixa (caminhões na da beira) e soma as velocidades no som de passagem. Volume em 70% do trânsito escolhido.
- Ultrapassagem: o carro pode cruzar a faixa amarela. Quem vem de frente freia cedo ao ver o jogador na sua faixa; batida de frente para os dois carros, sem game over.
- Quem vem de frente pisca o farol alto ao ver o jogador na sua faixa e buzina se ele não sai (caminhão com buzina grave e longa).

#### Carros
- **Cupê:** segundo modelo, escolhido na aba Carro. Motor mais forte, giro até 7200 rpm, cinco marchas mais longas (passa dos 180 km/h), banco mais baixo, capô comprido com faixas e ronco de seis cilindros.

## [0.3.0] - 2026-12-11

O carro ganha vida por dentro e por fora: câmbio de 5 marchas com a mão do motorista indo
à alavanca em H, cabine fechada com retrovisores laterais e um tráfego que parece de verdade.

### Adicionado

#### Câmbio
- Câmbio de 5 marchas de verdade: cada marcha tem força e alcance próprios, com curva de torque; o giro segue as rodas e a 1ª patina até 2600 rpm na saída. 0–100 km/h em 7,0 s, máxima ~160 km/h.
- Automático (padrão) ou manual, na aba Carro. No manual, **E** sobe e **Q** desce, lidos por profundidade (funcionam no teclado comum e na placa Hall Effect). Redução que passaria do corte é recusada, sem estourar o motor.
- Chip da marcha ao lado do velocímetro, maior e escuro no manual.
- "Clunk" da alavanca quando a marcha entra; um mais fraco na redução recusada.

#### Cockpit
- Braços novos com IK de dois ossos (ombro, cotovelo, punho): mãos fechadas no aro, deslizando com o volante.
- Alavanca em H com bola branca impressa "1 3 5 / 2 4 R": fica na posição da marcha atual e, na troca, a mão direita a leva até o neutro, atravessa a grade e encaixa na próxima. O torque some enquanto a mão está na alavanca.
- Cabine fechada: colunas, travessa do teto e trilhos formam a moldura do para-brisa; capô curvo com vincos, palhetas, portas com forro e apoio de braço, painel com cobertura dos relógios (com marcações), saídas de ar, rádio aceso e quebra-sóis.
- Retrovisores laterais com reflexo, reaproveitando a imagem do retrovisor central (sem render extra).

#### Tráfego
- Veículos remodelados a partir de perfis laterais: caixas de roda, cabine que afina para cima, vidros recuados com colunas, calotas, para-choques, faróis, grade, placa e lanternas por tipo. Van com portas traseiras, picape com caçamba aberta, caminhão com defletor, frisos no baú, barras de trava e para-barros. +4 draw calls no total.

### Corrigido
- A picape nunca aparecia no trânsito: a vaga do caminhão no pool sempre caía no índice dela.

## [0.2.0] - 2026-12-11

Polimento inspirado no estudo do Quickdrive: estrada com curvas e relevo, cockpit e céu
mais vivos, tráfego que se comporta como gente, áudio que acompanha a viagem e um jogo
que se mantém leve em viagens longas e máquinas fracas.

### Adicionado

#### Estrada e mapa
- Estrada com curvas e relevo (`track.ts`): retas e curvas suaves geradas sem fim (entrada e saída em ~90 m), com viés de voltar ao rumo inicial para o pôr do sol ficar quase sempre à frente; subidas e descidas por senoides lentas. Começa com 400 m de reta. Cada mapa define o próprio traçado.
- Estrada, chão, árvores, tráfego e o carro seguem o traçado (posição, rumo e inclinação); o chão virou faixas largas com um leve vale ao redor da pista.
- Mobiliário da estrada: postes com refletor âmbar a cada 18 m (referência de velocidade) e placas chevron do lado de fora das curvas.
- Céu em camadas pintadas: halo ao redor do sol, nuvens em faixas longas e três cristas de morros que desbotam rumo ao horizonte. Névoa da floresta mais distante (90–470 m).
- Card de destino com uma linha de clima e medidores de Curvas e Relevo.

#### Direção e câmera
- Curva empurra o carro para fora (curvatura × velocidade²): segurar a faixa pede um aperto parcial do A/D.
- Câmera viva: olha para dentro da curva que vem, inclina com a curva e o volante; tremida da batida suave e igual a 30 e 144 fps.
- Linhas de vento nas bordas da tela a partir de ~55 km/h.
- "Reduzir movimento" na aba Som desliga vento, inclinação, olhar na curva e tremida; começa ligado se o sistema pede menos movimento.
- Cockpit com mãos no volante, antebraços, relógios de velocidade e rotação e faixa da cor do carro no painel.
- Retrovisor funcionando (câmera traseira a cada 2 frames, ≤ 0,24 ms); o tráfego de trás surge e some fora do alcance do espelho.

#### Tráfego
- Sedã, perua, van e picape além do caminhão, com sombra de contato; uma malha por veículo (296 → 117 draw calls com densidade 60).
- Trânsito em ondas: trechos calmos e pelotões a cada 1,5 km; a densidade escolhida vira a média.
- Troca de faixa com seta: presos atrás de alguém mais lento, sinalizam, conferem a brecha (inclusive você) e passam; voltam para a direita quando livre. 12 min simulados sem sobreposição.

#### Áudio
- Rádio em camadas: parado só teclado, baixo e chiado; a batida entra acima de ~60 km/h e a melodia em cruzeiro (~100 km/h), trocando no início do compasso.
- Tom de passagem próprio por veículo; pior caso medido em −2,4 dBFS.

#### Interface
- HUD de leitura rápida: velocímetro maior em itálico, km/h e Pausa em 18 px, chip com nome do mapa e km rodados; contraste acima de 4,5:1 sobre o asfalto. Textos pequenos do menu maiores (13–15 px).

#### Desempenho
- Origem flutuante: a cada 2 km o mundo volta para perto de (0, 0), sem tremido de precisão em viagens longas.
- Qualidade automática: com p95 do frame acima de 22 ms, desce um degrau (resolução 75%, sem retrovisor, sem vento, resolução 50%). Só desce.
- `?debug` expõe renderer, cena, jogador, tráfego e mundo para medições.

### Corrigido
- Sliders de volume aplicam o ganho ao quadrado; antes, quase toda a mudança audível ficava no começo do curso.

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

[Não lançado]: https://github.com/willGabriell/hall-drive/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/willGabriell/hall-drive/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/willGabriell/hall-drive/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/willGabriell/hall-drive/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/willGabriell/hall-drive/releases/tag/v0.1.0

# hall-drive

Jogo de direção cozy, low poly, em primeira pessoa, que roda no navegador. Estrada infinita,
tráfego na densidade que você quiser, sem placar nem game over.

É a vitrine da [analogkb](https://github.com/willGabriell/analogkb): num teclado Hall Effect,
meio aperto do W é meia aceleração e meio aperto do A é meia curva. Num teclado comum ele
funciona igual, só que tudo ou nada.

## Controles

| Tecla | Ação |
| --- | --- |
| W / ↑ | acelerar (segure no menu para partir) |
| S / ↓ | frear |
| A D / ← → | esterçar; no menu, trocar de aba |
| P | pausa |

Teclado Hall Effect: Chrome ou Edge, botão **Conectar Hall Effect** na central.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
```

Vite + TypeScript + three.js. Áudio todo sintetizado com WebAudio, sem arquivos de som.

Histórico em [CHANGELOG.md](CHANGELOG.md), plano e roadmap em [PLAN.md](PLAN.md).

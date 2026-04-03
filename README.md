# City RP 2 (Mobile Browser 3D)

City RP 2 é um protótipo jogável em **3D para mobile** que roda direto no navegador (Android/iOS), sem Unity ou Unreal.

## O que já tem

- Câmera em terceira pessoa.
- Cidade 3D procedural com prédios, vias e calçadas.
- Ciclo dinâmico de dia/noite.
- Clima dinâmico (limpo, chuva, neblina) com pista molhada.
- Trânsito com IA básica.
- NPCs pedestres com movimentação autônoma.
- Sistema de procurado (0–5) com perseguição policial.
- HUD mobile (joystick esquerdo + câmera direita + ações touch).
- Missões simples (marcador de objetivo) e economia básica.

## Como executar

```bash
python3 -m http.server 8080
```

Depois abra:

- `http://localhost:8080` no desktop
- ou no celular, usando o IP da sua máquina na mesma rede.

## Controles

### Mobile
- Joystick esquerdo: mover personagem.
- Área direita: girar câmera.
- Botão `SPRINT`: correr.
- Botão `AÇÃO`: interagir/entrar no veículo mais próximo.
- Botão `CLIMA`: alterna clima.

### Desktop
- `W A S D`: mover
- Mouse (arrastar): câmera
- `Shift`: sprint
- `E`: ação/interagir
- `C`: trocar clima

## Estrutura

- `index.html` — canvas, HUD e overlays.
- `styles.css` — layout mobile-first.
- `src/game.js` — lógica de render, IA, tráfego, polícia, missões e HUD.

## Observação

Este repositório foi renomeado para **City RP 2** e não usa marcas ou nomes protegidos de terceiros.

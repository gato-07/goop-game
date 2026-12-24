<img src="assets/icon.svg" width="64" height="64" alt="">

## JUEGO HECHO CON IA
### Planeo hacer todo el arte conceptual y diseños por mi mismo, en estas primeras versiones todos los modelos son de la ia también.
### Agentes usados: Gemini Neon.

# GOOP — Acción Cenital

Juego de acción **top-down (cenital / estilo Vampire Survivors)** con arenas por oleadas, combate 360°, jefe final y el sistema de evolución **Altar A+B** (Ramas de stats, Reliquias y Elementales), construido con **TypeScript + HTML5 Canvas + Vite + Web Audio API**.

## Cómo ejecutar

```bash
npm install
npm run dev
```

Abre la URL local que muestre Vite (por defecto `http://localhost:5173`).

Otros comandos útiles:
- `npm test` — Ejecuta la suite de Vitest (`stats.test.ts` y `game.test.ts`).
- `npm run build` — Verifica tipos estrictos con TypeScript (`tsc --noEmit`) y genera el bundle de producción en `dist/`.

## Controles

| Acción | Teclas / Ratón |
| --- | --- |
| Moverse (8 direcciones) | `WASD` o Flechas |
| Apuntar 360° | Ratón (o dirección de movimiento si no usas ratón) |
| Ataque cuerpo a cuerpo (Hoja combo x3 o Látigo + Parry) | `J`, `X` o Clic izquierdo |
| Disparo Goop 360° (consume energía) | `K`, `C` o Clic derecho |
| Dash evasivo 8 direcciones (invulnerable) | `Shift`, `Espacio` o `L` |
| Cambiar arma (Hoja / Látigo) | `Q`, `Tab`, `1` (Hoja) o `2` (Látigo) |
| Abrir / Cerrar Altar de Evolución (A+B) | `I` o `E` |
| Pausa | `P` o `Esc` |
| Reiniciar arena | `R` |
| Silenciar / Activar audio | `M` |

## Arenas y Oleadas

Cada arena mide `36×26` tiles (`1296×936 px`) con charcos de peligro animados, runas de impulso (`+40%` velocidad temporal), un Altar del Santuario y un Portal de salida que se abre al despejar todas las oleadas:

1. **Bosque Ámbar** — 3 oleadas (`Crawler`, `Jumper`, `Spitter`).
2. **Ruinas de Cobalto** — 4 oleadas con `Charger` y fuego cruzado.
3. **Trono del Gloom** — 4 oleadas que culminan con el jefe **Rey Gloom**.

## Combate 360°

- **Hoja Goop (`1`)**: combo rápido en arco creciente (`10` → `20` → `30` daño base, tercer golpe con mayor alcance y bono de crítico). Refleja proyectiles enemigos (**Parry**).
- **Látigo Goop (`2`)**: látigo elástico de largo alcance (`138 px`). Golpea por `20` de daño base en el cuerpo y asesta un crítico garantizado (**`CRIT!`**, `30` de daño base y mayor empuje) en la punta exterior. También refleja proyectiles (**Parry**).
- **Disparo Goop**: proyectil lineal sin gravedad hacia el cursor (`540 px/s`, `20` daño base, consume `22` energía).

## Sistema de Evolución — Altar A+B (`I` / `E`)

Los enemigos derrotados sueltan **Orbes dorados** (atraídos por imán dentro de `115 px`, `+25` orbes cada uno).

### Propuesta A — Ramas de Progresión (Máx. rango 5)
- **Ámbar (Brutalidad)**: `+8%` daño melee y `+0.10×` daño crítico por rango.
- **Cobalto (Fluido)**: `+10%` daño de disparo y elemental, `+15` energía máx. y `+2.5/s` regeneración por rango.
- **Médula (Supervivencia)**: `+10` HP máx., `+3%` velocidad, `-6%` cooldown de dash y `+15%` daño de parry por rango.

### Propuesta B — Reliquias (3 ranuras activas)
- **Núcleo de Espina**: `+16%` Crit %, `+0.25×` Crit × (`-10` HP máx.).
- **Punta Resonante**: amplía el sweetspot del Látigo (`42%` → `56%`) y añade `+0.20×` Crit × con Látigo.
- **Reflejo Viscoso**: hacer **Parry** recarga `+30` energía y garantiza crítico en el próximo golpe.
- **Inercia Elástica**: matar con Látigo reduce el CD del Dash `0.25s` y da `+15%` velocidad por `1.5s`.
- **Dash Acometida**: el Dash inflige `15` de daño al atravesar enemigos y aplica el elemento del arma activa.
- **Frenesí Ámbar**: con combo `x4+`, otorga `+15%` Crit % y `+10%` velocidad.
- **Corazón Espeso**: `+20` HP máx. y `+0.35s` de invulnerabilidad al recibir daño (`-8%` velocidad).

### Infusiones Elementales (independientes para Hoja y Látigo)
- **Neutro**: daño físico puro.
- **Ácido**: DoT venenoso y **Corrosión** (`+25%` daño recibido).
- **Magma**: DoT de quemadura; al hacer crítico sobre un enemigo quemado provoca **Detonación** explosiva.
- **Crio-Gel** (`45` orbes): ralentiza `35%` y **congela** al acumular 3 cargas.
- **Voltaico** (`45` orbes): cadena eléctrica del `40%` al enemigo cercano.
- **Reacción Vapor**: golpear con **Magma** a un enemigo **congelado** dispara un estallido de vapor en área.

## Enemigos

- **Crawler** (`30 HP`): enjambre veloz que persigue serpenteando.
- **Jumper** (`40 HP`): embiste a saltos en 2D elevándose sobre su sombra.
- **Spitter** (`50 HP`): mantiene distancia media orbitando y dispara plasma morado reflejable.
- **Charger** (`70 HP`): telegrafía su línea de carga con un láser y embiste en línea recta.
- **Rey Gloom** (`360 HP`, Arena 3 Oleada 4): jefe en dos fases que alterna abanicos dirigidos, saltos con onda de choque radial y anillos de proyectiles.

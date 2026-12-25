<p align="center"><img src="assets/icon.svg" width="64" height="64" alt="GOOP"></p>

# GOOP — Acción cenital

GOOP es un juego de acción top-down en TypeScript y HTML5 Canvas. Sobrevive oleadas, derrota jefes, mejora tu personaje y cruza el portal para avanzar por arenas procedurales. Se puede jugar en solitario o en cooperativo en línea. La edición actual tiene ambientación navideña, con gorros para personajes y enemigos.

## Requisitos y ejecución

- Node.js y npm instalados.
- Para desarrollo local:

```bash
npm install
npm run dev
```

Abre la dirección local que indique Vite (por defecto, `http://localhost:5173`).

Comandos del proyecto:

```bash
npm test       # Suite completa de Vitest
npm run build  # Comprueba TypeScript y crea el bundle de producción en dist/
npm run preview
```

## Controles de teclado y mouse

| Acción | Controles |
| --- | --- |
| Moverse | `WASD` o flechas |
| Dash / esquivar | `Shift`, `Espacio` o `L` |
| Atacar | Clic izquierdo, `J` o `X` |
| Ataque cargado | Mantener clic izquierdo, `J` o `X` |
| Disparo Goop | Clic derecho, `K` o `C` |
| Magia elemental | Clic medio, `F`, `U` o `V` |
| Cambiar arma | `Q`, `Tab` o `1`–`4` |
| Abrir el Altar A+B | `I` o `E` |
| Pausar / menú | `P` o `Esc` |
| Activar el Orbe Rojo cercano | `E` |
| Silenciar / activar audio | `M` |

El juego también ofrece controles táctiles en dispositivos compatibles. El panel **Controles** del menú muestra el mapa vigente de teclas.

## Arenas, oleadas y jefes

Las arenas avanzan indefinidamente y se generan con mapas procedurales. Los biomas rotan entre **Bosque Ámbar**, **Ruinas de Cobalto** y **Trono del Gloom**. La composición y cantidad de enemigos aumenta gradualmente; cada tercera arena incluye una oleada de jefe. El jefe de las arenas de jefe activas es **El Grinch**.

El Orbe Rojo puede aparecer en una arena con estas probabilidades:

- Arena normal: **45%**.
- Arena de jefe: **30%**.

El orbe es opcional. Acércate y pulsa `E` en PC, o usa el botón táctil contextual, para invocar otro jefe. Derrotarlo convierte la recompensa de esa arena en un cofre de desafío con reliquias de rareza **épica o superior**. El jefe opcional cuenta para la validación de la partida.

Al despejar una arena aparece un cofre junto al portal. En solitario debes reclamar la reliquia antes de cruzar. En cooperativo, cada jugador puede elegir su recompensa al acercarse; quien no la haya reclamado recibe una reliquia automáticamente al entrar el equipo al portal.

## Combate y progresión

### Armas

El personaje tiene cuatro armas cuerpo a cuerpo desbloqueables desde la tienda entre arenas:

- **Hoja Goop**: combo rápido de tres cortes en arco.
- **Látigo Goop**: alcance largo y golpe crítico en la punta.
- **Martillo de Guerra**: golpe pesado, empuje y ataque cargado sísmico.
- **Búmeran Goop**: lanzamiento perforante que regresa.

El ataque cargado depende del arma activa. El **Disparo Goop** es un proyectil a distancia que consume energía.

### Altar A+B y elementos

El Altar A+B ofrece tres ramas de mejora, cada una con un máximo de 10 rangos:

- **Ámbar (Brutalidad)**: daño cuerpo a cuerpo y daño crítico.
- **Cobalto (Fluido)**: daño de disparo y elemental, energía y regeneración.
- **Médula (Supervivencia)**: vida, velocidad, dash y parry.

Las infusiones se asignan por arma: **Neutro**, **Ácido**, **Magma**, **Crio-Gel** y **Voltaico**. Ácido aplica veneno y corrosión; Magma quema y puede detonar; Crio-Gel ralentiza y congela; Voltaico encadena daño. Combinar Magma y Crio-Gel puede provocar una reacción de vapor. Cada elemento también habilita su magia elemental.

### Reliquias

Hay **20 reliquias pasivas**, cuatro por rareza. Se obtienen en cofres de arena y quedan activas permanentemente durante la partida:

| Rareza | Color | Reliquias |
| --- | --- | --- |
| Común | Gris | Lentes del Buscador, Pezuña Veloz, Jeringa Viscosa, Corazón de Gelatina |
| Rara | Azul | Pluma de Aliento, Condensador de Carga, Colmillo de Cosecha, Guantelete Sísmico |
| Épica | Púrpura | Ukelele de Tormenta, Fuego Fatuo, Prisma Elemental, Égida Reflejo |
| Legendaria | Roja | Ojo de Polifemo, Dagas Ceremoniales, Pacto de Sangre, Marca de Artemisa |
| Divina | Amarilla | Trébol de 57 Hojas, Corona de los Dioses, Reloj de Cronos, Rayo del Olimpo |

Los cofres normales ofrecen hasta tres opciones ponderadas por rareza y progreso. Los cofres de jefe solo ofrecen reliquias raras o superiores; los cofres de desafío, épicas o superiores. Si no queda ninguna reliquia elegible para ese tipo de cofre, entrega `75` orbes y curación completa como recompensa alternativa.

## Enemigos

Las oleadas mezclan **Crawler**, **Jumper**, **Spitter**, **Charger**, **Orbiter**, **Bulwark**, **Bomber** y **Phantom**. Las arenas de jefe y el Orbe Rojo añaden jefes con ataques propios.

## Tecnología

- TypeScript, Vite y HTML5 Canvas.
- Web Audio API para efectos de sonido.
- PeerJS para cooperativo en línea.
- Vitest para pruebas.

El proyecto se encuentra en desarrollo. El arte conceptual y los diseños finales están planificados por el autor; algunos recursos de las primeras versiones se generaron con IA.

# ⚽ REGLAMENTO OFICIAL DEL MOTOR DE SIMULACIÓN DE PARTIDOS

## 📌 Regla de Distribución de Probabilidad de Victoria

El motor de simulación determina los ganadores, resultados y eventos de cada encuentro en función del rendimiento dinámico de los futbolistas en cancha, ajustándose a la siguiente fórmula según la presencia o ausencia de expulsiones:

---

### 1️⃣ CASO A: CON EXPULSIONES (Tarjetas Rojas en el Partido)
Cuando hay al menos un jugador expulsado en el terreno de juego, los pesos del partido se redistribuyen formalmente de la siguiente manera:

| Factor | Porcentaje | Descripción |
| :--- | :---: | :--- |
| **OVR Titulares / Activos en Cancha** | **70%** | Media global (OVR) del 11 titular o de los futbolistas activos actualmente en el terreno de juego. |
| **Penalización por Expulsión** | **10%** | Pérdida de control de juego, reducción del volumen ofensivo y descompensación defensiva por jugar con 10 o 9 hombres. |
| **Ventaja de Localía** | **10%** | Impulso anímico, apoyo de la afición local y conocimiento del campo (+2.8 pts de rating efectivo para el anfitrión). |
| **Sorpresa (David vs Goliat)** | **10%** | Azar contextual y margen de magia del fútbol (actuación heroica del portero modesto, errores no forzados o contragolpes letales). |

---

### 2️⃣ CASO B: SIN EXPULSIONES (Partido 11 vs 11 Completo)
Cuando no existen tarjetas rojas durante el encuentro, el 10% correspondiente a la disciplina se suma directamente al peso de la calidad futbolística de los titulares:

| Factor | Porcentaje | Descripción |
| :--- | :---: | :--- |
| **OVR Titulares / Activos en Cancha** | **80%** | Media global (OVR) de la alineación titular o futbolistas activos en cancha. Determina el 80% de la fuerza del equipo. |
| **Ventaja de Localía** | **10%** | Impulso anímico, apoyo de la afición local y conocimiento del campo (+2.8 pts de rating efectivo para el anfitrión). |
| **Sorpresa (David vs Goliat)** | **10%** | Azar contextual y margen de magia del fútbol (actuación heroica del portero modesto, errores no forzados o contragolpes letales). |

---

## ⚙️ Integración en el Código del Juego

Esta regla está implementada de manera estricta y permanente en los motores de simulación del juego:
* **`src/utils/matchEngine.ts`**: Simulación minuto a minuto con cambios tácticos y partidos en vivo.
* **`src/utils/scheduleGenerator.ts`**: Generación de marcadores rápidos (`generateScore`).
* **`src/utils/cupTournamentEngine.ts`**: Simulación de partidos de torneos y copas.

1. **OVR Activo en Cancha:** Se calcula dinámicamente sobre la media OVR de los futbolistas que están jugando en ese instante (excluyendo expulsados o sustituidos).
2. **Conmutación Automática:** Al ocurrir una tarjeta roja, el motor conmuta de forma automática el peso del OVR de 80% a 70% y aplica el 10% de vulnerabilidad por inferioridad numérica.
3. **Mantenimiento:** Esta regla es Inquebrantable e Invariable para todas las ligas y competiciones del juego.

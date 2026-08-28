# 📈 MANUAL MAESTRO DE PROGRESIÓN, RENDIMIENTO Y POTENCIAL DINÁMICO

## 1. Filosofía de Mérito Deportivo
En este simulador, la media global (**OVR**) de un futbolista representa su calidad real demostrada en la cancha. No existen subidas regaladas ni declives arbitrarios.

---

## 2. Parámetros de Crecimiento (Subida de OVR)

### A. Liga Local vs. Escaparate Internacional
| Tipo de Competición | Peso / Multiplicador | XP Base por Jornada | Bonificación por Destacar (Goles/Asist/MVP) |
| :--- | :---: | :---: | :---: |
| **Liga Regular Nacional** | **1.0x (Lenta)** | +0.10% – +0.30% | +0.5% – +1.5% |
| **Copa Doméstica / Playoffs** | **1.5x (Moderada)** | +0.25% – +0.50% | +1.5% – +3.0% |
| **Torneos Internacionales** *(Copa Centroamericana, Concacaf Champions Cup, Copa Libertadores, Mundial de Clubes)* | **3.5x – 5.0x (Élite)** | +0.60% – +1.20% | **+4.0% – +12.0%** *(Salto estelar)* |

### B. Desempeño Individual en Partido
* **Calificación ≥ 8.5 (Masterclass):** +3.5% XP directo.
* **Calificación 7.6 – 8.4 (Sobresaliente):** +1.8% XP directo.
* **Calificación 6.8 – 7.5 (Sólido):** +0.4% XP directo.
* **Goles & Asistencias:**
  * Gol: +1.5% a +2.5% XP (según posición).
  * Doblete o Hat-trick: +4.0% a +8.0% XP.
  * Asistencia clave: +1.2% a +1.8% XP.
* **Porteros & Defensas:** Valla invicta (+1.0% XP adicional) en victorias.
* **MVP del Partido:** +2.5% XP extra y seguimiento de ojeadores internacionales.

---

## 3. Potencial Oculto Condicionado al Rendimiento

* **El Techo Teórico (`potential`):** Es el límite biológico/deportivo máximo del jugador.
* **Mecanismo de Desbloqueo Dinámico:**
  * Un jugador joven (ej. 19 años, 60 OVR con 82 de potencial) **no llegará a 82 automáticamente**.
  * Si juega de forma discreta o regular (partidos de 6.0 sin destacar), su progreso se estancará al alcanzar su nivel actual (+0 a +1 OVR) y **se quedará como un jugador del montón**.
  * Para seguir subiendo y desbloquear su potencial oculto, debe acumular **partidos sobresalientes (`standoutMatchesCount`)** y brillar en instancias importantes.

---

## 4. Reglas de Bajada de Media (OVR) por Mal Rendimiento

* **Causa Exclusiva: Rendimiento Deficiente en la Cancha:**
  * Calificación < 5.8: Penalización de **-1.0% a -2.5% XP**.
  * Goleadas encajadas (3+ goles) con errores defensivos: Penalización a defensas y arqueros.
  * Acumulación de partidos deficientes (`poorMatchesCount`).
* **Degradación de OVR (-1 OVR):**
  * Si la barra de progreso retrocede y cae por debajo de 0% acumulando números negativos tras actuaciones deficientes consecutivas, el jugador pierde -1 de OVR.
  * Al bajar de OVR, se recalculan inmediatamente a la baja su valor de mercado y salario Transfermarkt.
* **Protección de Veteranos Competitivos:**
  * Un veterano (33+ años) que juega bien y mantiene calificaciones altas (≥ 7.0) **NO baja de OVR**, premiando su vigencia y profesionalismo.

# DIRECTIVA DE ECONOMÍA Y ESCALA DE NIVELES MUNDIAL (TIPO TRANSFERMARKT)

## 📌 Principios Fundamentales Inquebrantables (Lectura Obligatoria al Agregar Cualquier Liga)
1. **METODOLOGÍA TRANSFERMARKT OBLIGATORIA:** Las valoraciones de mercado siguen estrictamente los algoritmos de **Transfermarkt** basados en calidad deportiva (OVR 35-95), curva de depreciación por edad (wonderkid vs prime vs veteranía), posición táctica (prima para delanteros) y coeficiente de la liga.
2. **NOMBRES FICTICIOS O GENÉRICOS DE JUGADORES:** No utilizar nombres reales de futbolistas profesionales en planteles nuevos. Todos los planteles deben contar con nombres ficticios o generados culturalmente coherentes con la nacionalidad y cultura del club.
3. **ESCALA REGIONAL DE NIVELES (40 - 95 OVR):** El nivel/rating global de los jugadores debe respetar estrictamente la jerarquía del fútbol mundial.
4. **MONEDA Y CONVERSIÓN FIDEDIGNA:** Configurar siempre el código ISO, símbolo, y tasa de cambio oficial fidedigna respecto al USD en `src/utils/finance.ts`.
5. **DIRECTIVA DE REINICIO ABSOLUTO (PARTIDA DESDE CERO):** Cada vez que se inicie una nueva partida o campaña, se DEBE garantizar un reinicio absoluto de todos los estados. Está terminantemente prohibido heredar, filtrar o arrastrar datos de partidas anteriores (como presupuestos de tesorería, registros financieros, canteras, historiales de temporadas, resultados grabados, contratos de patrocinio o atributos de plantilla modificados). Toda la inicialización de clubes y jugadores debe realizarse clonando profundamente las estructuras originales (`JSON.parse(JSON.stringify(ALL_DATABASE_CLUBS))`) para evitar mutaciones de referencias en memoria y asegurar que la nueva partida empiece 100% limpia desde cero.

---

## 📊 Escala Oficial Mundial de Niveles (Ratings OVR 40 – 95)

| Tier | Categoría / Ligas | Rating Estrella | Rating Titular | Rating Suplente | Rating Cantera/Joven | Media Club |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Tier 1** | **Élite Mundial** (Top 5 UEFA: Real Madrid, Man City, Bayern, PSG) | **90 – 95** | **84 – 89** | **78 – 83** | **70 – 77** | **88 – 92** |
| **Tier 2** | **Alta Competición Continental** (Liga MX, MLS, Brasileirão, River/Boca) | **82 – 87** | **77 – 81** | **72 – 76** | **64 – 71** | **78 – 85** |
| **Tier 3** | **Ligas Medianas & Desarrollo** (Argentina resto, Colombia, Chile, Perú, Canadá CPL) | **74 – 78** | **68 – 73** | **60 – 67** | **52 – 59** | **70 – 77** |
| **Tier 4** | **Élite Centroamérica** (Saprissa, Alajuelense, CD Olimpia, Motagua, Herediano) | **65 – 68** | **61 – 64** | **54 – 60** | **48 – 53** | **62 – 66** |
| **Tier 5** | **Centroamérica Media & Regular** (Guatemala, El Salvador, Panamá, Nicaragua) | **60 – 64** | **54 – 59** | **48 – 53** | **42 – 47** | **56 – 63** |
| **Tier 6** | **Semiprofesional** (Belice Premier League, Ligas Caribeñas, Ligas Menores) | **48 – 54** | **42 – 47** | **38 – 41** | **35 – 39** | **42 – 52** |

---

## 💰 Matriz Oficial Transfermarkt de Valores de Mercado y Salarios

### Tier 1: Élite Mundial (Top 5 UEFA: Premier League, LaLiga, Serie A, Bundesliga, Ligue 1)
- **Súper-Estrellas Mundiales (90–95 OVR):**
  - Valor Transfermarkt: **€75,000,000 – €200,000,000** ($80M – $215M USD)
  - Sueldo Individual: **$800,000 – $2,200,000 USD/mes** ($185k – $500k USD/semana)
- **Titulares Élite Top (84–89 OVR):**
  - Valor Transfermarkt: **€30,000,000 – €75,000,000** ($32M – $80M USD)
  - Sueldo Individual: **$340,000 – $750,000 USD/mes** ($80k – $175k USD/semana)
- **Rotación Top / Suplentes de Primer Nivel (78–83 OVR):**
  - Valor Transfermarkt: **€10,000,000 – €28,000,000** ($11M – $30M USD)
  - Sueldo Individual: **$140,000 – $320,000 USD/mes** ($32k – $75k USD/semana)
- **Canteranos y Promesas (70–77 OVR):**
  - Valor Transfermarkt: **€2,500,000 – €10,000,000** ($2.7M – $11M USD)
  - Sueldo Individual: **$30,000 – $110,000 USD/mes** ($7k – $25k USD/semana)

---

### Tier 2: Alta Competición Continental (Liga MX, MLS, Brasileirão Serie A, River Plate & Boca Juniors)
- **Estrellas de la Liga / Franquicia (80–85 OVR):**
  - Valor Transfermarkt: **€6,000,000 – €15,000,000** ($6.5M – $16.5M USD) *(ej. Zendejas €10M, Brunetta €9M, Cuypers €10M)*
  - Sueldo Individual: **$110,000 – $280,000 USD/mes** (ej. $1.3M – $3.4M USD/año)
- **Titulares Consolidados (76–80 OVR):**
  - Valor Transfermarkt: **€2,500,000 – €6,000,000** ($2.7M – $6.5M USD)
  - Sueldo Individual: **$50,000 – $110,000 USD/mes**
- **Titulares Medios / Rotación (71–75 OVR):**
  - Valor Transfermarkt: **€800,000 – €2,400,000** ($850k – $2.6M USD)
  - Sueldo Individual: **$22,000 – $48,000 USD/mes**
- **Suplentes y Canteranos (64–70 OVR):**
  - Valor Transfermarkt: **€250,000 – €800,000** ($270k – $860k USD)
  - Sueldo Individual: **$7,500 – $20,000 USD/mes**

---

### Tier 3: Ligas Medianas Internacionales (Argentina resto, Colombia, Chile, Perú, Canadá CPL, Uruguay)
- **Estrellas del Torneo (73–78 OVR):**
  - Valor Transfermarkt: **€1,200,000 – €3,500,000** ($1.3M – $3.8M USD)
  - Sueldo Individual: **$18,000 – $32,000 USD/mes**
- **Titulares Regulares (67–72 OVR):**
  - Valor Transfermarkt: **€400,000 – €1,100,000** ($430k – $1.2M USD)
  - Sueldo Individual: **$7,500 – $16,000 USD/mes**
- **Suplentes / Recambios (60–66 OVR):**
  - Valor Transfermarkt: **€120,000 – €380,000** ($130k – $410k USD)
  - Sueldo Individual: **$3,200 – $7,000 USD/mes**
- **Juveniles / Cantera (52–59 OVR):**
  - Valor Transfermarkt: **€30,000 – €110,000** ($32k – $120k USD)
  - Sueldo Individual: **$1,200 – $3,000 USD/mes**

---

### Tier 4: Élite de Centroamérica (Deportivo Saprissa, LD Alajuelense, CS Herediano, CD Olimpia, Motagua)
- **Estrellas del Club (64–68 OVR):**
  - Valor Transfermarkt: **€300,000 – €650,000** ($320k – $700k USD)
  - Sueldo Individual: **$2,500 – $4,200 USD/mes** (₡1.3M – ₡2.2M CRC / L62k – L105k HNL)
- **Titulares Clave (60–63 OVR):**
  - Valor Transfermarkt: **€150,000 – €300,000** ($160k – $320k USD)
  - Sueldo Individual: **$1,500 – $2,400 USD/mes**
- **Suplentes Habituales (54–59 OVR):**
  - Valor Transfermarkt: **€60,000 – €140,000** ($65k – $150k USD)
  - Sueldo Individual: **$900 – $1,450 USD/mes**
- **Juveniles Cantera (48–53 OVR):**
  - Valor Transfermarkt: **€20,000 – €55,000** ($22k – $60k USD)
  - Sueldo Individual: **$550 – $850 USD/mes**

---

### Tier 5: Centroamérica Media (Liga Mayor de Guatemala, Primera División El Salvador, LPF Panamá, Liga Primera Nicaragua)
- **Estrellas / Extranjeros Top (60–64 OVR):**
  - Valor Transfermarkt: **€175,000 – €450,000** ($190k – $480k USD) *(ej. Pinto €200k, Samayoa/Muñoz €500k-€600k)*
  - Sueldo Individual: **$1,800 – $3,500 USD/mes** (Q14,000 – Q27,000 GTQ / C$66,000 – C$130,000 NIO)
- **Titulares Nacionales (54–59 OVR):**
  - Valor Transfermarkt: **€70,000 – €160,000** ($75k – $175k USD)
  - Sueldo Individual: **$850 – $1,650 USD/mes** (Q6,600 – Q12,800 GTQ)
- **Suplentes de Plantel (48–53 OVR):**
  - Valor Transfermarkt: **€30,000 – €65,000** ($32k – $70k USD)
  - Sueldo Individual: **$480 – $800 USD/mes** (Q3,700 – Q6,200 GTQ)
- **Juveniles / Reservas (40–47 OVR):**
  - Valor Transfermarkt: **€8,000 – €28,000** ($9k – $30k USD)
  - Sueldo Individual: **$250 – $450 USD/mes** (Q1,950 – Q3,500 GTQ)

---

### Tier 6: Semiprofesional & Ligas en Desarrollo (Belice Premier League, Caribe, Ligas Menores)
- **Figuras Destacadas (48–54 OVR):**
  - Valor Transfermarkt: **€15,000 – €35,000** ($16k – $38k USD)
  - Sueldo Individual: **$500 – $900 USD/mes** (BZ$1,000 – BZ$1,800 BZD)
- **Titulares (42–47 OVR):**
  - Valor Transfermarkt: **€6,000 – €14,000** ($6.5k – $15k USD)
  - Sueldo Individual: **$300 – $480 USD/mes** (BZ$600 – BZ$960 BZD)
- **Suplentes / Amateurs (35–41 OVR):**
  - Valor Transfermarkt: **€1,500 – €5,500** ($1.6k – $6k USD)
  - Sueldo Individual: **$150 – $280 USD/mes** (BZ$300 – BZ$560 BZD)

---

## 🌐 Tiers Económicos Oficiales por Clubes y Presupuestos

| Confederación / Liga | Tier | Presupuesto Anual Club (USD) | Masa Salarial Mensual (USD/mes) | Derechos TV Anuales (USD/año) | Moneda Oficial |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **UEFA Top 5** (Inglaterra, España, Alemania, Italia, Francia) | Tier 1 | $30M – $160M | $4.5M – $20M | $35M – $165M | EUR (€), GBP (£) |
| **Liga MX (México)** | Tier 2 | $16M – $36M | $1.4M – $2.6M | $8M – $24M | MXN (MX$, 18.5) |
| **MLS (Estados Unidos)** | Tier 2 | $18M – $38M | $1.5M – $3.2M | $9M – $22M | USD ($, 1.0) |
| **Brasileirão Serie A (Brasil)** | Tier 2 | $15M – $35M | $1.3M – $2.8M | $8M – $28M | BRL (R$, 5.45) |
| **River Plate & Boca Juniors (Argentina)** | Tier 2 | $20M – $32M | $1.8M – $2.5M | $12M – $16M | ARS (AR$, 1250) |
| **Primera División Argentina (Resto)** | Tier 3 | $1.5M – $10M | $100k – $750k | $3.5M – $8M | ARS (AR$, 1250) |
| **Canadá (Canadian Premier League)** | Tier 3 | $1.2M – $2.5M | $80k – $160k | $450k – $1.2M | CAD (CA$, 1.36) |
| **Colombia, Chile, Perú, Uruguay** | Tier 3 | $1.2M – $7.5M | $80k – $550k | $600k – $3.5M | COP, CLP, PEN, UYU |
| **Costa Rica (Saprissa, Alajuelense, Herediano)** | Tier 4 | $500k – $800k | $35k – $50k | $180k – $280k | CRC (₡, 515.0) |
| **Honduras (CD Olimpia, Motagua, Real España)** | Tier 4 | $450k – $750k | $30k – $48k | $160k – $260k | HNL (L, 24.8) |
| **Guatemala (Liga Nacional)** | Tier 5 | $40k – $680k | $2.5k – $42k | $60k – $240k | GTQ (Q, 7.8) |
| **Costa Rica (Resto de Liga Promerica)** | Tier 5 | $50k – $350k | $3.5k – $24k | $70k – $160k | CRC (₡, 515.0) |
| **Honduras (Resto de Liga Betcris)** | Tier 5 | $45k – $320k | $3.0k – $22k | $80k – $180k | HNL (L, 24.8) |
| **El Salvador (Primera División)** | Tier 5 | $35k – $300k | $2.5k – $22k | $35k – $140k | USD ($, 1.0) |
| **Panamá (LPF)** | Tier 5 | $35k – $280k | $2.5k – $20k | $30k – $110k | PAB/USD ($, 1.0) |
| **Nicaragua (Liga Primera)** | Tier 5 | $25k – $250k | $2.0k – $18k | $15k – $65k | NIO (C$, 36.8) |
| **Belice (Premier League of Belize)** | Tier 6 | $35k – $95k | $1.8k – $4.5k | $2.5k – $9k | BZD (BZ$, 2.0) |
| **Caribe y Semiprofesionales** | Tier 6 | $25k – $80k | $1.2k – $3.8k | $2k – $8k | Monedas locales |

---

## ⚖️ Procedimiento Obligatorio al Crear o Modificar Cualquier Liga
1. **Paso 1 - Lectura y Clasificación:** Consultar esta tabla y ubicar el país en su **Tier exacto**.
2. **Paso 2 - Motor Transfermarkt en `src/utils/transfermarkt.ts`:** Invocar `calculateTransfermarktPlayer` para todos los cálculos de valor y salario.
3. **Paso 3 - Tipos de Cambio y Moneda en `src/utils/finance.ts`:** Registrar la tasa de cambio oficial fidedigna (`exchangeRateToUSD`), símbolo de divisa y rangos de taquilla/TV acordes a su economía.
4. **Paso 4 - Verificación de Nombres y Ratings:** Garantizar que los nombres de los jugadores sean ficticios/generados y los ratings respeten la tabla oficial (ej. Belice OVR 40-52; Guatemala OVR 50-64; México OVR 70-82; Top UEFA OVR 75-94).
5. **Paso 5 - Fair Play Financiero:** La masa salarial mensual proyectada del club no debe superar el 70% - 75% de sus ingresos mensuales totales.
6. **Paso 6 - Formato Oficial de Competición y Fixture:** Incluir reglamento oficial (Apertura/Clausura o Liga anual, liguilla/playoffs, cupos internacionales, descensos, límite de extranjeros y regla Sub-20/23) con generación completa de calendario.

---

## 📈 REGLAMENTO OFICIAL DE PROGRESIÓN, RENDIMIENTO Y POTENCIAL DINÁMICO

1. **SUBIDA POR MÉRITO Y RENDIMIENTO REAL:**
   - **Liga Local (Progresión Mínima/Lenta):** La participación en torneos de liga regular aporta únicamente una progresión base mínima (+0.1% a +0.3% por jornada). El simple cumplimiento de partidos domésticos no infla artificialmente a los futbolistas.
   - **Escaparate Internacional (Multiplicador de Élite x3 a x5):** Las competiciones continentales e internacionales (Copa Centroamericana, Concacaf Champions Cup, Copa Libertadores, Mundial de Clubes) son el verdadero trampolín de crecimiento. Destacar internacionalmente (goles, asistencias, MVP, calificaciones ≥ 7.6, porterías a cero) otorga saltos acelerados de progresión (+4% a +12% de XP por partido estelar) y dispara el interés de clubes extranjeros.

2. **POTENCIAL OCULTO CONDICIONADO AL RENDIMIENTO:**
   - Todo jugador cuenta con un techo de potencial máximo (`potential`), pero **SOLO podrá alcanzarlo si demuestra un rendimiento sobresaliente y constante en la cancha**.
   - Si un jugador es joven pero encadena partidos mediocres o discretos (calificaciones de 6.0 sin goles ni asistencias), **su desarrollo se estanca y se queda como un futbolista del montón**, sin poder acceder a su techo de potencial teórico.
   - Cada actuación sobresaliente (`standoutMatchesCount`) desbloquea márgenes dinámicos para que el jugador siga creciendo hacia su verdadero techo.

3. **BAJADA DE MEDIA (OVR) EXCLUSIVAMENTE POR MAL RENDIMIENTO:**
   - La pérdida de nivel no ocurre únicamente por edad, sino que está regida por el **rendimiento deficiente en el campo de juego**.
   - Calificaciones bajas continuadas (< 5.8), errores defensivos graves o rachas prolongadas de bajo impacto restan puntos de progresión (% negativo) y acumulan partidos deficientes (`poorMatchesCount`).
   - Si un jugador encadena malas actuaciones hasta agotar su barra de progreso y caer en números negativos acumulados, **sufre una bajada directa de -1 OVR**, sufriendo una devaluación en su ficha y salario Transfermarkt.
   - Un veterano que mantiene un alto nivel competitivo y buenas calificaciones no sufrirá caídas injustificadas de OVR.

---

## ⚽ REGLAMENTO OFICIAL DE SIMULACIÓN DE PARTIDOS (PONDERACIÓN DINÁMICA 80%/70% - 10% - 10% - 10%)

1. **CALIDAD Y JERARQUÍA EN CANCHA (OVR ONCE TITULAR O JUGADORES EN PARTIDO):**
   - **80% SIN EXPULSIONES (11 vs 11):** Si no hay tarjetas rojas, el **80%** del resultado y rendimiento proviene del OVR medio de los 11 titulares o jugadores activos en cancha.
   - **70% CON EXPULSIONES (Jugar con 10 o 9):** Si hay expulsiones, el OVR pasa al **70%**, cediendo un **10%** a la penalización por inferioridad numérica.

2. **10% — FACTOR LOCALÍA (VENTAJA DE CAMPO Y AFICIÓN):**
   - El equipo anfitrión cuenta con un 10% de ventaja estructural reflejada en mayor empuje anímico (+10% en volumen ofensivo y +2.8 puntos de rating efectivo) y mayor dificultad de definición para la visita.

3. **10% — INFERIORIDAD NUMÉRICA / EXPULSIONES (SÓLO SI HAY EXPULSADOS):**
   - Sufrir una expulsión (tarjeta roja) activa un 10% de penalización por descompensación táctica y vulnerabilidad defensiva. Si no hay expulsiones, este 10% se suma al OVR titular en cancha (alcanzando el 80%).

4. **10% — FACTOR "DAVID CONTRA GOLIAT" (MAGIA Y SORPRESAS DEL FÚTBOL):**
   - Una ventana del 10% de azar contextual donde el equipo modesto (underdog) puede dar la campanada y ganarle al gigante mediante inspiración estelar de su guardameta, repliegue ultradefensivo o contragolpes de máxima efectividad.




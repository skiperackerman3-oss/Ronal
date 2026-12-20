# FASE 5.7A — METODOLOGÍA OFICIAL CONGELADA DE VALIDACIÓN EMPÍRICA
**Proyecto:** Centroamérica Manager  
**Fecha de Congelamiento Metodológico:** 2026-09-19  
**Objetivo:** Establecer una metodología estadística y empírica formal, estricta, reproducible y completamente blindada contra el sesgo de confirmación y p-hacking, antes de la ejecución de la Fase 5.7B.

---

## 1. REVISIÓN DEL ESTADO ACTUAL DEL MOTOR
El Match Engine auditado en las Fases 5.5 y 5.6 permanece **completamente congelado**:
- **Motor Matemático:** Bivariado Poisson corregido con parámetros Dixon-Coles ($\rho = -0.10$).
- **Matriz de Salida:** $16 \times 16$ (goles de 0 a 15 por equipo) normalizada a 1.0.
- **Relación Fuerza-Goles:**
  - $D_{\text{strength}} = K \times \Delta\text{OVR}$ con $K = 10$.
  - $D_{\text{match}} = D_{\text{strength}} + \text{HOME\_ELO}$ ($\text{HOME\_ELO} = 35$ si no es neutral).
  - $\text{GD} = \text{GD\_MAX} \times \tanh(D_{\text{match}} / D_{\text{scale}})$ con $\text{GD\_MAX} = 4.8$, $D_{\text{scale}} = 350$.
  - $T = T_0 + T_{\text{bump}} \times (1 - \exp(-|D_{\text{strength}}| / T_{\text{scale}}))$ con $T_0 = 2.40$, $T_{\text{bump}} = 2.80$, $T_{\text{scale}} = 325$.
  - $\lambda_H = \max(0.05, (T + \text{GD}) / 2)$, $\lambda_A = \max(0.05, (T - \text{GD}) / 2)$.
- **Invarianza por Delta:** El motor actual ignora el nivel absoluto y evalúa exclusivamente $\Delta\text{OVR} = \text{OVR}_H - \text{OVR}_A$.
- **Referencia Oficial Congelada:** `phase55_full_3721.csv` (3.721 filas).

---

## 2. SELECCIÓN DE LA MÉTRICA DE FUERZA REAL

### 2.1 Métrica Primaria Rectora Única: Rating Elo Pre-Partido Oficial
Para la totalidad del estudio comparativo principal se establece **UNA ÚNICA MÉTRICA DE FUERZA REAL RECTORA**:
- **Nombre Exacto de la Métrica:** **Rating Elo Pre-Partido Oficial** (`pre_match_elo`).
- **Sistema Utilizado:** Algoritmo Elo estándar dinámico de actualización partido a partido con base histórica continua.
- **Escala Nativa:** Puntos Elo continuos (escala universal con media histórica $\approx 1.500$ puntos para primer nivel internacional, rango operativo observado $900 - 2.100$ puntos).
- **Fuentes Oficiales por Población:**
  - *Población Centroamericana (Principal):* **Concacaf Club Ranking Index Oficial** (publicado y mantenido por CONCACAF para todos los clubes de Centroamérica, Liga MX y MLS).
  - *Población de Control Europeo (UEFA):* **ClubElo Database** (API oficial pública de Lars Schiefler con cobertura exhaustiva histórica día a día).
- **Fecha y Valor Disponible Antes de Cada Partido:**
  - El rating de cada equipo se fija estrictamente al valor computado hasta las **23:59 del día natural inmediatamente anterior** a la fecha del partido.
  - Ningún resultado del propio partido interviene en el cálculo de esta métrica.
- **Fórmulas Operativas Formales:**
  - `strength_home_pre_match`: $S_H = \text{Elo}_{\text{pre}}(Home)$
  - `strength_away_pre_match`: $S_A = \text{Elo}_{\text{pre}}(Away)$
  - `strength_difference`: $\Delta\text{Strength} = S_H - S_A$
  - `strength_mean`: $\text{StrengthMean} = \frac{S_H + S_A}{2}$
- **Tratamiento de Cobertura en Clubes Menores:**
  - Si un club recién ascendido o menor de alguna liga centroamericana no cuenta con puntuación previa en el ranking oficial de CONCACAF antes de disputar un partido, dicho encuentro se clasifica como `DATOS INSUFICIENTES` y queda **formalmente excluido** de la muestra.
  - **Queda estrictamente prohibido** inventar ratings iniciales, promediar arbitrariamente o sustituir silenciosamente el rating faltante por otra métrica.

### 2.2 Métricas Secundarias / Controles (Estrictamente Segregadas)
Las siguientes métricas quedan clasificadas única y exclusivamente como **Métricas Secundarias de Control y Auditoría Cruzada**:
1. **Diferencial de Probabilidades Implícitas de Mercado (Fair-Odds Consenso Pinnacle/Bet365):**
   - Utilizada exclusivamente para auditar la liquidez informativa del mercado respecto a ausencias de última hora.
   - **No se mezcla ni se fusiona** con la métrica principal.
2. **Ratings Retrospectivos de Torneo Local:**
   - Modelos alternativos de liga local se mantienen como controles secundarios aislados.
3. **Regla de Prohibición de Mezcla:**
   - **Queda terminantemente prohibido convertir o combinar diferentes sistemas de rating mediante Z-score** en la muestra principal. Todos los análisis de buckets, Brier Score, Log Loss y contrastes de hipótesis se realizarán única y exclusivamente sobre la métrica primaria rectora (`pre_match_elo`).

---

## 3. CONVERSIÓN OVR ↔ FUERZA REAL

### Formulación de la Hipótesis de Conversión:
El videojuego cuantifica la jerarquía mediante la escala $\text{OVR} \in [35, 95]$. La arquitectura matemática del Match Engine vincula el OVR con el diferencial Elo a través del multiplicador $K$:
$$D_{\text{strength}} = K \times \Delta\text{OVR}$$
Bajo el parámetro actual congelado ($K = 10$):
$$\Delta\text{Fuerza\_Real (Elo)} = 10 \times \Delta\text{OVR}$$

**Equivalencias Nominales Congeladas:**
- $\Delta\text{OVR} = 5 \implies \Delta\text{Elo} = 50$ puntos.
- $\Delta\text{OVR} = 10 \implies \Delta\text{Elo} = 100$ puntos.
- $\Delta\text{OVR} = 20 \implies \Delta\text{Elo} = 200$ puntos.
- $\Delta\text{OVR} = 30 \implies \Delta\text{Elo} = 300$ puntos.
- $\Delta\text{OVR} = 50 \implies \Delta\text{Elo} = 500$ puntos.

> **ESTADO DE LA HIPÓTESIS:** **PENDIENTE DE VALIDAR EMPÍRICAMENTE EN FASE 5.7B**.  
> Esta relación es una hipótesis de diseño del modelo y NO una ley física del fútbol. El factor $K=10$ permanecerá estrictamente inalterado durante la auditoría. Queda terminantemente prohibido optimizar o ajustar $K$ para forzar una concordancia artificial con los datos empíricos.

---

## 4. POBLACIÓN OBJETIVO Y ESTRATIFICACIÓN

### Regla de Exclusión Poblacional:
- **Población Exclusiva:** **CLUBES PROFESIONALES**.
- **Exclusión Absoluta:** Queda prohibido mezclar partidos de selecciones nacionales con partidos de clubes en la muestra principal.

### Grupos de Población:
1. **Población Principal (Foco de Centroamérica Manager):**
   - Costa Rica (Liga Promerica).
   - Honduras (Liga Betcris).
   - Guatemala (Liga Nacional).
   - El Salvador (Primera División).
   - Panamá (LPF).
   - Nicaragua (Liga Primera).
   - Torneos Internacionales Concacaf: Copa Centroamericana de Concacaf y Concacaf Champions Cup.
2. **Población de Control Continental (Tier 2):**
   - Liga MX (México).
   - Major League Soccer (MLS).
3. **Población de Control de Alta Precisión (Tier 1 UEFA):**
   - Premier League, La Liga, Serie A, Bundesliga (utilizadas para validación de muestras de gran volumen y alta liquidez de datos).

*Regla de Datos Insuficientes:* Si una liga centroamericana específica no cuenta con registros históricos completos de minutos y marcadores pre-partido auditables, se etiquetará como `DATOS INSUFICIENTES` y no se inventarán ni interpolarán datos.

---

## 5. PERÍODO TEMPORAL Y VENTANA DE ESTUDIO

### Período Principal Congelado:
- **Fecha Inicial:** 1 de julio de 2021.
- **Fecha Final:** 30 de junio de 2024.
- **Temporadas Completas Incluidas:**
  - Temporada 2021-2022.
  - Temporada 2022-2023.
  - Temporada 2023-2024.
- **Motivo de Selección:** Período post-pandemia con calendarios normalizados, reglas homogéneas de 5 sustituciones en 3 ventanas, disponibilidad completa de actas arbitrales oficiales y ratings Elo estables pre-partido.

### Período de Robustez Secundario (Separado):
- Torneo Apertura 2024 / Otoño 2024 (muestra "Out-of-Time" de prueba ciega si se requiere contraste temporal).

---

## 6. BUCKETS PREDEFINIDOS DE DIFERENCIA ($\Delta\text{OVR}$)

Los partidos se asignarán a buckets fijos basados en el diferencial de fuerza pre-partido convertido a escala OVR ($\Delta\text{OVR}_{\text{eq}} = \Delta S / 10$):

| Bucket ID | Rango de Diferencia ($\Delta\text{OVR}_{\text{eq}}$) | Rango Diferencial Elo ($\Delta S$) | Mínimo de Observaciones ($N_{\text{min}}$) |
| :---: | :---: | :---: | :---: |
| **B0** | $[0.0, 4.9]$ | $[0, 49]$ | $50$ |
| **B1** | $[5.0, 9.9]$ | $[50, 99]$ | $50$ |
| **B2** | $[10.0, 14.9]$ | $[100, 149]$ | $50$ |
| **B3** | $[15.0, 19.9]$ | $[150, 199]$ | $30$ |
| **B4** | $[20.0, 29.9]$ | $[200, 299]$ | $30$ |
| **B5** | $[30.0, 39.9]$ | $[300, 399]$ | $30$ |
| **B6** | $[40.0, 49.9]$ | $[400, 499]$ | $20$ |
| **B7** | $[50.0, \infty)$ | $[500, \infty)$ | $15$ |

### Regla Objetiva de Fusión Muestral (Anti-P-Hacking):
- Si al compilar los datos un bucket presenta $N < N_{\text{min}}$, se aplicará automáticamente la siguiente regla unidireccional predefinida:
  - B6 y B7 se fusionan en el bucket consolidado **`40+ OVR`**.
  - Si B5 tiene $N < 30$, se fusiona con B4 en el bucket **`20–39 OVR`**.
  - Si B3 tiene $N < 30$, se fusiona con B2 en el bucket **`10–19 OVR`**.
- La fusión dependerá única y exclusivamente del contador de filas $N$, sin inspeccionar previamente los porcentajes de victorias o goles del bucket.

---

## 7. PROTOCOLO DEL NIVEL ABSOLUTO DE FUERZA

### Formulación Matemática:
$$\text{StrengthMean} = \frac{S_H + S_A}{2}$$
*Nota:* El nivel absoluto se calcula a partir de la métrica de rating externa ($S$), nunca del OVR interno del juego.

### Estratificación Congelada por Terciles Empíricos:
Para evaluar si el nivel absoluto influye en la tasa de goles manteniendo idéntico $\Delta S$, se dividirá la población total en **Terciles Empíricos de Rating**:
- **T1 — Nivel Absoluto Bajo:** Tercil inferior ($0\% - 33.3\%$ de $\text{StrengthMean}$).
- **T2 — Nivel Absoluto Medio:** Tercil intermedio ($33.4\% - 66.6\%$ de $\text{StrengthMean}$).
- **T3 — Nivel Absoluto Alto:** Tercil superior ($66.7\% - 100\%$ de $\text{StrengthMean}$).

---

## 8. FORMULACIÓN DE HIPÓTESIS ESTADÍSTICA (INVARIANZA POR DELTA)

### 8.1 Hipótesis Nula y Alternativa Formales
- **Hipótesis Nula ($H_0$):**
  > Manteniendo constante la diferencia relativa de fuerza ($\Delta S$ en el mismo bucket), el nivel absoluto de los equipos ($\text{StrengthMean}$) **NO modifica significativamente** el promedio de goles totales esperados ($G_{\text{tot}}$) ni la distribución categórica de resultados ($1X2$).
  > $$\mathbb{E}[G_{\text{tot}} \mid \Delta S, T_1] = \mathbb{E}[G_{\text{tot}} \mid \Delta S, T_3]$$
  > $$P(1X2 = k \mid \Delta S, T_1) = P(1X2 = k \mid \Delta S, T_3), \quad \forall k \in \{H, D, A\}$$

- **Hipótesis Alternativa ($H_1$):**
  > Manteniendo constante la diferencia relativa de fuerza, el nivel absoluto de los equipos **SÍ modifica significativamente** el promedio de goles totales o la distribución de resultados 1X2.

---

### 8.2 Pruebas Estadísticas para Goles Totales ($G_{\text{tot}}$ — Variable Cuantitativa Continua/Discreta)
- **Variable Dependiente:** Goles totales reglamentarios a 90 minutos ($G_{\text{tot}} = \text{goals\_home\_90} + \text{goals\_away\_90}$).
- **Factores Evaluados:** Nivel Absoluto ($\text{StrengthMean}$ en 3 terciles: T1 Bajo, T2 Medio, T3 Alto) y Bucket de Diferencia ($\Delta\text{OVR}_{\text{eq}}$).
- **Métodos Estadísticos Asignados:**
  1. **Two-Way ANOVA (Análisis de Varianza de Dos Vías):** Con término de interacción ($\Delta S \times \text{StrengthMean}$). Se evalúa si se cumplen los supuestos de homocedasticidad (Test de Levene) y normalidad residual.
  2. **Test de Kruskal-Wallis (No Paramétrico):** Se ejecuta dentro de cada bucket de diferencia como prueba robusta si se rechazan los supuestos paramétricos de ANOVA, evaluando si existen diferencias en las medianas de goles entre terciles de nivel absoluto.
  3. **Regresión Lineal Múltiple Especificada:**
     $$G_{\text{tot}} = \beta_0 + \beta_1 |\Delta S| + \beta_2 \text{StrengthMean} + \epsilon$$
     Se evalúa la significancia estadística del coeficiente $\beta_2$ ($t$-test con errores estándar robustos HC3).
- **Nivel de Significancia:** $\alpha = 0.05$.

---

### 8.3 Pruebas Estadísticas para Resultado 1X2 (Variable Categórica Multinomial)
- **Variable Dependiente:** Resultado oficial a 90 minutos ($1X2 \in \{H, D, A\}$).
- **Grupos Comparados:** Terciles de nivel absoluto (T1 Bajo vs T2 Medio vs T3 Alto) manteniendo fijo el bucket de $\Delta\text{OVR}$.
- **Prueba Primaria: Test de Chi-cuadrado de Independencia ($\chi^2$):**
  - **Hipótesis:** Independencia entre el nivel absoluto ($\text{StrengthMean}$) y la distribución de frecuencias de victorias locales, empates y victorias visitantes ($3 \times 3$ tabla de contingencia por bucket).
  - **Fórmula:** $\chi^2 = \sum \frac{(O_{ij} - E_{ij})^2}{E_{ij}}$ con $(r-1)(c-1) = 4$ grados de libertad.
  - **Nivel de Significancia:** $\alpha = 0.05$.
- **Prueba Alternativa: Test Exacto de Fisher-Freeman-Halton:**
  - **Condición Obligatoria de Uso:** Si más del $20\%$ de las celdas de la tabla de contingencia presentan frecuencias esperadas $E_{ij} < 5$, o cualquier celda presenta $E_{ij} < 1$, se descarta automáticamente la aproximación asintótica de $\chi^2$ y se calcula el **Test Exacto de Fisher para tablas $R \times C$ (Fisher-Freeman-Halton)** o remuestreo de Monte Carlo exacto ($B = 10.000$ réplicas).
- **Criterio de Rechazo de $H_0$:** Si $p < 0.05$ en $\chi^2$ o Fisher Exacto, se concluye que el nivel absoluto altera de forma estadísticamente significativa la probabilidad de 1X2.

---

## 9. PREVENCIÓN DE LOOK-AHEAD BIAS Y REGLAS DE INTEGRIDAD

1. **Ratings Pre-Match Estrictos:**
   - La fuerza $S_H$ y $S_A$ asignada a un partido debe haber sido calculada con los resultados producidos hasta las 23:59 del día anterior a la disputa del encuentro.
   - Queda estrictamente prohibido utilizar ratings que incorporen el resultado del partido en estudio o clasificaciones finales de temporada que contengan información futura.
2. **Tratamiento de Prórroga y Penales:**
   - **Goles Válidos:** Únicamente los convertidos en el tiempo reglamentario de 90 minutos + tiempo añadido (`goals_home_90`, `goals_away_90`).
   - Los goles anotados en prórrogas de 30 minutos o tandas de penales quedan estrictamente excluidos del conteo de goles, marcadores y derivación 1X2.
   - Partidos con datos incompletos donde solo se reporte el marcador tras prórroga se excluyen de la muestra bajo la etiqueta `EXCLUSION_TIEMPO_NO_DESGLOSADO`.
3. **Cambios de Plantilla y Lesiones:**
   - No se realizarán ajustes manuales ad-hoc a los ratings por bajas individuales, suspensiones o cambio de técnico para garantizar la total reproducibilidad de la auditoría.

---

## 10. MÉTRICAS FORMALES DE COMPARACIÓN Y SUS LÍMITES

1. **Error Absoluto Medio (MAE):**
   $$\text{MAE} = \frac{1}{M} \sum_{i=1}^M |f_{\text{obs}, i} - P_{\text{pred}, i}|$$
   *Mide la desviación media de las frecuencias de marcadores y resultados.*
2. **Brier Score Multiclase (Evaluación Probabilística Partido a Partido):**
   $$\text{BS} = \frac{1}{N} \sum_{k=1}^N \sum_{j \in \{H, D, A\}} (P_{k, j} - y_{k, j})^2$$
   *donde $y_{k, j} = 1$ si ocurrió el resultado $j$ y $0$ en caso contrario. $P_{k, j}$ es la probabilidad asignada por el modelo Fase 5.5 a ese partido específico según su $\Delta\text{OVR}_{\text{eq}}$.*
3. **Log Loss (Cross-Entropy Loss):**
   $$\text{LogLoss} = -\frac{1}{N} \sum_{k=1}^N \ln(\max(10^{-15}, P_{k, \text{actual}}))$$
   *Penaliza severamente a modelos que asignan probabilidades ínfimas a eventos que terminan ocurriendo.*
4. **Calibración de Colas (Goleadas):**
   Diferencia porcentual entre la tasa observada de victorias por $\ge 3$, $\ge 4$ y $\ge 5$ goles y la integral de cola de la matriz de la Fase 5.5.

---

## 11. CONTROLES DE SESGO Y CRITERIOS DE EXCLUSIÓN PREDEFINIDOS

Se aplicarán las siguientes exclusiones uniformes antes de computar métricas:
1. **Partidos Suspendidos o No Concluidos:** Partidos finalizados antes del minuto 90 por violencia, clima o abandono (`EXCLUSION_PARTIDO_INCOMPLETO`).
2. **Sanciones Disciplinarias en Despacho:** Partidos cuyo marcador en cancha fue revocado por alineación indebida administrativa (`EXCLUSION_RESOLUCION_ADMINISTRATIVA`).
3. **Muestra Mínima:** Si un bucket o cruce de celdas no alcanza $N = 30$, se aplicará la regla de fusión predefinida o se declarará formalmente `DATOS INSUFICIENTES`.

---

## 12. TABLA FINAL DE CONTROL METODOLÓGICO FASE 5.7A

| Elemento | Decisión Metodológica | Estado |
| :--- | :--- | :---: |
| **Métrica de fuerza** | Rating Elo Pre-Partido Oficial (`pre_match_elo`) como métrica rectora única | **DEFINIDO** |
| **Fuente** | Concacaf Club Ranking Oficial (Centroamérica) y ClubElo API (Control UEFA) | **DEFINIDO** |
| **Conversión OVR** | Hipótesis de diseño formal: $\Delta\text{Fuerza\_Real} = 10 \times \Delta\text{OVR}$ | **DEFINIDO** |
| **Parámetro K** | $K = 10$ congelado; validación empírica identificada como pendiente para 5.7B | **DEFINIDO** |
| **Buckets $\Delta\text{OVR}$** | 8 buckets nominales predefinidos: $0-4, 5-9, 10-14, 15-19, 20-29, 30-39, 40-49, 50+$ | **DEFINIDO** |
| **Nivel absoluto** | $\text{StrengthMean} = (S_H + S_A)/2$ estratificado por Terciles Empíricos congelados | **DEFINIDO** |
| **Población** | Clubes profesionales (Centroamérica primario, Liga MX/MLS y UEFA como controles) | **DEFINIDO** |
| **Período** | 1 de julio de 2021 a 30 de junio de 2024 (3 temporadas cerradas) | **DEFINIDO** |
| **Muestra mínima** | $N \ge 50$ en deltas bajos/medios; $N \ge 30$ en deltas altos; regla de fusión fija | **DEFINIDO** |
| **Prórroga** | Excluida: Solo se contabilizan los 90 minutos reglamentarios + tiempo añadido | **DEFINIDO** |
| **Penales** | Excluidos: Las definiciones por penales no suman goles al partido | **DEFINIDO** |
| **Brier Score** | Brier multiclase calculado partido a partido con predicción individual del modelo | **DEFINIDO** |
| **Log Loss** | Multi-class cross-entropy partido a partido acotada en $10^{-15}$ | **DEFINIDO** |
| **Pruebas estadísticas** | Two-Way ANOVA/Kruskal-Wallis/Regresión ($G_{\text{tot}}$) y $\chi^2$/Fisher Exacto ($1X2$) ($\alpha = 0.05$) | **DEFINIDO** |
| **Exclusiones** | Partidos incompletos, resoluciones en despacho y falta de desglose reglamentario | **DEFINIDO** |
| **Fuentes** | Documentadas y catalogadas en `phase57_sources.md` y `phase57A_data_schema.md` | **DEFINIDO** |

---

## 13. CLASIFICACIÓN DE CIERRE
Todas las decisiones metodológicas, parámetros, hipótesis, esquemas de datos, fuentes y reglas de exclusión han sido definidos formally, documentados de manera reproducible y congelados.

# METODOLOGÍA LISTA PARA 5.7B

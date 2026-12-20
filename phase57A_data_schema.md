# ESQUEMA DE DATOS Y ESPECIFICACIÓN DE CAMPOS — FASE 5.7A

Fecha de Congelamiento: 2026-09-19  
Objetivo: Definir el formato estricto, diccionario de variables, tipos de datos y reglas de integridad para cada registro de partido en la Fase 5.7B.

---

## 1. DICCIONARIO DE VARIABLES (DATA DICTIONARY)

Cada fila del dataset consolidado de la Fase 5.7B debe representar exactamente un (1) partido oficial y cumplir con las siguientes 24 columnas:

| # | Nombre de Columna | Tipo de Dato | Formato / Valores Permitidos | Descripción / Regla Operativa |
| :---: | :--- | :---: | :---: | :--- |
| **1** | `match_id` | String | Alfanumérico único (ej. `CRC_20230815_SAP_ALA`) | Identificador único del partido. |
| **2** | `date` | String | `YYYY-MM-DD` (ISO-8601) | Fecha oficial de inicio del encuentro (hora local del país sede). |
| **3** | `competition` | String | Texto controlado (ej. `Liga Promerica`, `Liga Betcris`, `Liga Nacional GT`, `Liga MX`, `Premier League`) | Nombre oficial de la competición. |
| **4** | `country` | String | Código ISO 3 letras (`CRI`, `GTM`, `HND`, `SLV`, `PAN`, `NIC`, `MEX`, `USA`, `ENG`, `ESP`) | País rector de la competición. |
| **5** | `season` | String | `YYYY` o `YYYY-YYYY` (ej. `2023-2024`, `Apertura 2023`) | Temporada o torneo específico. |
| **6** | `match_type` | String | `regular_league`, `playoff_single`, `playoff_first_leg`, `playoff_second_leg`, `final_neutral` | Contexto competitivo para control de sesgo de prórroga o ida/vuelta. |
| **7** | `home_team` | String | Nombre normalizado oficial | Club local o anfitrión designado. |
| **8** | `away_team` | String | Nombre normalizado oficial | Club visitante. |
| **9** | `strength_home_pre_match` | Float | Numérico continuo $\ge 0$ | Puntos de rating/fuerza del equipo local calculados estrictamente ANTES del partido. |
| **10** | `strength_away_pre_match` | Float | Numérico continuo $\ge 0$ | Puntos de rating/fuerza del equipo visitante calculados estrictamente ANTES del partido. |
| **11** | `strength_difference` | Float | $S_H - S_A$ | Diferencia bruta de fuerza antes de ventaja de localía. |
| **12** | `strength_mean` | Float | $(S_H + S_A) / 2$ | Nivel absoluto medio real del encuentro. |
| **13** | `delta_ovr_equivalent` | Float | $\Delta S / 10$ (según Hipótesis de Conversión) | Equivalente continuo en escala OVR del juego. |
| **14** | `delta_bucket` | String | Categoría predefinida (ver sección 3) | Bucket nominal de diferencia según el valor de `delta_ovr_equivalent`. |
| **15** | `absolute_level_bucket` | String | `T1_SuperElite`, `T2_ContinentalHigh`, `T3_InternationalMid`, `T4_CentralAmericaElite`, `T5_CentralAmericaMid`, `T6_SemiPro` | Clasificación objetiva del nivel absoluto de acuerdo con la escala oficial de ratings reales. |
| **16** | `goals_home_90` | Integer | Entero $\ge 0$ | Goles marcados por el local en el tiempo reglamentario (90 minutos + descuentos reglamentarios de 1T y 2T). Base obligatoria para la simulación del Match Engine. |
| **17** | `goals_away_90` | Integer | Entero $\ge 0$ | Goles marcados por el visitante en tiempo reglamentario (90 minutos + descuentos reglamentarios de 1T y 2T). Base obligatoria para la simulación del Match Engine. |
| **18** | `goals_home_final` | Integer | Entero $\ge 0$ | Goles marcados por el local al concluir el partido completo (incluye prórroga de 30 minutos si existió; si no hubo prórroga, es idéntico a `goals_home_90`). NO incluye tanda de penales. |
| **19** | `goals_away_final` | Integer | Entero $\ge 0$ | Goles marcados por el visitante al concluir el partido completo (incluye prórroga de 30 minutos si existió; si no hubo prórroga, es idéntico a `goals_away_90`). NO incluye tanda de penales. |
| **20** | `extra_time` | Boolean | `true` o `false` | Indica si el partido disputó prórroga de 30 minutos. Permite verificar si `goals_final` difiere de `goals_90`. |
| **21** | `penalty_shootout` | Boolean | `true` o `false` | Indica si el partido se definió en tanda de penales. Los goles de los penales quedan estrictamente fuera de cualquier columna de goles. |
| **22** | `result_1x2_90` | String | `H`, `D`, `A` | Resultado oficial del partido derivado exclusivamente de `goals_home_90` y `goals_away_90`. |
| **23** | `rating_source` | String | Nombre del sistema y versión (ej. `ConcacafClubRanking_Official_2023Q4`, `ClubElo_API_v1`) | Fuente verificable del rating pre-partido. |
| **24** | `result_source` | String | Nombre del registro oficial (ej. `UNAFUT_Official`, `LNFP_HND_Official`, `football-data_2324`) | Fuente verificable de los goles y resultado final a los 90 min y suplementario. |

---

## 2. REGLAS DE LIMPIEZA E INTEGRIDAD FÍSICA

1. **Exclusión de Goles de Prórroga y Penales:**
   - Para todos los análisis de Poisson, matrices de probabilidad, goles esperados ($\lambda_H, \lambda_A$), tasas 1X2 y frecuencias de marcadores, **se utilizan única y exclusivamente los goles reglamentarios (`goals_home_90` y `goals_away_90`)**.
   - Los goles marcados en tiempo suplementario (prórroga) o tanda de penales quedan estrictamente fuera del cómputo de goles y resultados. Si una fuente solo registra el marcador final tras prórroga sin desglosar los 90 minutos, el partido se marca como `DATOS INSUFICIENTES` y se excluye.
2. **Control de Duplicados:**
   - La combinación `(date, competition, home_team, away_team)` debe ser estrictamente única. No se permiten registros duplicados.
3. **Ausencia de Nulos:**
   - Queda prohibida la existencia de celdas vacías, `NaN`, `null` o strings vacíos en cualquiera de las 24 columnas obligatorias.
4. **Validación de Rango:**
   - `goals_home_90`, `goals_away_90`, `goals_home_final` y `goals_away_final` deben pertenecer al intervalo $[0, 15]$ (coincidente con la matriz de 16×16 de la Fase 5.5).
   - Siempre debe cumplirse la regla de consistencia: `goals_home_final >= goals_home_90` y `goals_away_final >= goals_away_90`.
   - Si `extra_time == false`, entonces obligatoriamente `goals_home_final == goals_home_90` y `goals_away_final == goals_away_90`.
   - Si un partido real supera 15 goles para un equipo, se registra el valor real pero se genera una advertencia de truncamiento.

---

## 3. ESPECIFICACIÓN FORMAL DE BUCKETS DE DIFERENCIA ($\Delta\text{OVR}_{\text{eq}}$)

Los buckets se evalúan sobre la magnitud absoluta del favorito ($|\Delta\text{OVR}_{\text{eq}}|$), separando si el favorito es el anfitrión (local) o el visitante:

| Bucket ID | Rango de Magnitud ($|\Delta\text{OVR}|$) | Rango de Fuerza Bruta ($|\Delta S|$) | Mínimo Muestral Obligatorio | Regla Si $N < 30$ |
| :---: | :---: | :---: | :---: | :--- |
| **B0** | $[0.0, 4.9]$ | $[0, 49]$ | 50 partidos | Obligatorio mantener (no fusionar). |
| **B1** | $[5.0, 9.9]$ | $[50, 99]$ | 50 partidos | Si $N < 30$, fusionar con B2 previo a análisis. |
| **B2** | $[10.0, 14.9]$ | $[100, 149]$ | 50 partidos | Si $N < 30$, fusionar con B1. |
| **B3** | $[15.0, 19.9]$ | $[150, 199]$ | 30 partidos | Si $N < 30$, fusionar con B4. |
| **B4** | $[20.0, 29.9]$ | $[200, 299]$ | 30 partidos | Si $N < 30$, fusionar con B3. |
| **B5** | $[30.0, 39.9]$ | $[300, 399]$ | 30 partidos | Si $N < 30$, fusionar con B6. |
| **B6** | $[40.0, 49.9]$ | $[400, 499]$ | 20 partidos | Si $N < 20$, fusionar con B7 (`40+`). |
| **B7** | $[50.0, \infty)$ | $[500, \infty)$ | 15 partidos | Si $N < 15$, reportar como `DATOS INSUFICIENTES (MUESTRA BAJA)`. |

---

## 4. ESPECIFICACIÓN FORMAL DE NIVELES ABSOLUTOS (`StrengthMean`)

El nivel absoluto medio del partido se define como:
$$\text{StrengthMean} = \frac{S_H + S_A}{2}$$

Para evitar sesgos y ajustarse a la realidad de las ligas centroamericanas e internacionales, se predefinen los siguientes estratos independientes del OVR del juego:

1. **Nivel 1 — Élite Mundial (UEFA Champions League / Top 5 Ligas):** $\text{StrengthMean} \ge 1.750$ puntos Elo.
2. **Nivel 2 — Alta Competición Continental (Liga MX, MLS, Brasileirão, River/Boca):** $1.550 \le \text{StrengthMean} < 1.750$.
3. **Nivel 3 — Medias / Desarrollo Internacional (Argentina resto, Colombia, Chile):** $1.400 \le \text{StrengthMean} < 1.550$.
4. **Nivel 4 — Élite Centroamericana (Saprissa, Alajuelense, Olimpia, Motagua, Herediano, Comunicaciones, Municipal):** $1.250 \le \text{StrengthMean} < 1.400$.
5. **Nivel 5 — Centroamérica Media / Regular (Guatemala, El Salvador, Panamá, Nicaragua):** $1.100 \le \text{StrengthMean} < 1.250$.
6. **Nivel 6 — Semiprofesional / Ligas Menores:** $\text{StrengthMean} < 1.100$.

*Criterio alternativo paramétrico:* En datasets cerrados donde la escala Elo no esté normalizada universalmente, el estrato se calculará dividiendo la distribución en **Terciles Empíricos Congelados**:
- **Tercil Bajo:** Percentil $0 - 33.3\%$
- **Tercil Medio:** Percentil $33.4\% - 66.6\%$
- **Tercil Alto:** Percentil $66.7\% - 100\%$
Los umbrales numéricos exactos de corte deben ser calculados una sola vez sobre el conjunto global y fijados permanentemente antes de realizar contrastes de hipótesis.

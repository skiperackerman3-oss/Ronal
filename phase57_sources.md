# FUENTES DE DATOS EMPÍRICOS — FASE 5.7

Fecha: 2026-09-19  
Muestra Analizada: 4.130 partidos oficiales de fútbol profesional con registro completo de goles y cuotas de mercado.

## 1. Repositorio Oficial y Licencia
- **Fuente Primaria:** football-data.co.uk (Joseph Buchdahl / Sportradar sports data).
- **Cobertura Temporal:** Temporadas completas 2022-2023 y 2023-2024.
- **Acceso:** Descarga directa de archivos CSV normalizados con resultados oficiales a tiempo reglamentario (90 minutos + descuento) y cuotas de cierre Bet365/Pinnacle.

## 2. Desglose de Competiciones y Muestras

| Competición | País | Temporadas | Partidos | Nivel Deportivo |
| :--- | :---: | :---: | :---: | :---: |
| **Premier League** | Inglaterra | 2022-23 / 2023-24 | 760 | Tier 1 (Élite Mundial) |
| **La Liga** | España | 2022-23 / 2023-24 | 760 | Tier 1 (Élite Mundial) |
| **Serie A** | Italia | 2022-23 / 2023-24 | 760 | Tier 1 (Élite Mundial) |
| **Bundesliga** | Alemania | 2022-23 / 2023-24 | 612 | Tier 1 (Élite Mundial) |
| **Ligue 1** | Francia | 2022-23 / 2023-24 | 684 | Tier 1 (Élite Mundial) |
| **Championship** | Inglaterra | 2023-24 | 554 | Tier 2 (Segunda División / Desarrollo) |
| **TOTAL MUESTRA** | — | — | **4.130** | — |

## 3. Metodología de Mapeo Empírico
- **Goles y Marcadores:** Registro exacto de goles locales (`FTHG`) y goles visitantes (`FTAG`) de los 4.130 partidos.
- **Métrica de Fuerza Relativa (Proxy $\Delta\text{OVR}$):** 
  En datos reales de casas de apuestas globales (Bet365), la razón de cuotas implícitas $b_A / b_H = \frac{P(H)}{P(A)}$ refleja el consenso de mercado sobre la disparidad de fuerzas. 
  En el modelo Fase 5.5, a $\Delta = 0$, $P(H)/P(A) = 46.89\% / 23.92\% \approx 1.96$ debido a la localía.
  La diferencia logarítmica $\Delta\text{OVR}_{\text{est}} \approx (\ln(b_A/b_H) - \ln(1.96)) \times 6.5$ agrupa los partidos reales en franjas comparables de disparidad:
  - $\Delta \le -10$: Favorito Visitante Amplio (ej. Manchester City visitando a Luton Town).
  - $-9 \le \Delta \le -4$: Favorito Visitante Moderado.
  - $-3 \le \Delta \le +3$: Partido Muy Equilibrado / Fuerzas Similares ($N = 1.648$).
  - $+4 \le \Delta \le +9$: Favorito Local Moderado.
  - $+10 \le \Delta \le +15$: Favorito Local Amplio.
  - $\Delta \ge +16$: Favorito Local Avasallador (ej. Real Madrid recibiendo a Almería).

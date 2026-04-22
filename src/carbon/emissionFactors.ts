// src/carbon/emissionFactors.ts

/** Facteur d'émission pour un agent IA */
export interface EmissionFactor {
  wattsPerToken: number;       // consommation estimée en Wh par token (non officielle)
  gridGCO2PerKWh: number;      // intensité carbone du réseau en gCO₂/kWh
  gridSource: string;          // source de la donnée réseau
}

/**
 * Facteurs statiques basés sur la littérature (inférence LLM).
 * Sources: Bannour et al. 2021, Ligozat et al. 2022.
 * wattsPerToken: extrapolé, non publié par les fournisseurs.
 * gridGCO2PerKWh: réseau électrique français, RTE/ADEME 2023.
 */
export const EMISSION_FACTORS: Record<string, EmissionFactor> = {
  'copilot': {
    wattsPerToken: 0.000035,
    gridGCO2PerKWh: 58,
    gridSource: 'RTE/ADEME 2023',
  },
  'claude-code': {
    wattsPerToken: 0.000042,
    gridGCO2PerKWh: 58,
    gridSource: 'RTE/ADEME 2023',
  },
};

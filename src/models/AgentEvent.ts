/** Événement normalisé émis par chaque AgentProvider */
export interface AgentEvent {
  id: string;
  agentId: string;                              // "copilot" | "claude-code" | ...
  timestamp: number;                            // ms epoch
  type: 'completion' | 'chat' | 'inline' | 'agent-chain';
  tokenCount: number;                           // réels (mode avancé) ou estimés (basique)
  tokensAreReal: boolean;                       // false si estimé par heuristique
  metadata?: Record<string, unknown>;           // chainId pour les chaînes d'agents
}

/** Détail du calcul CO₂, affiché dans le dashboard */
export interface CarbonBreakdown {
  tokenCount: number;
  tokensAreReal: boolean;
  energyWh: number;                            // tokenCount × wattsPerToken
  gridIntensity: number;                       // gCO₂/kWh
  gridSource: string;                          // ex: "RTE/ADEME 2023"
  formulaNote: string;                         // formule lisible
  wattsPerTokenIsEstimated: boolean;           // toujours true (données non publiées)
}

/** Résultat du calcul CO₂ pour un AgentEvent */
export interface CarbonRecord {
  eventId: string;
  agentId: string;
  timestamp: number;
  co2Grams: number;
  breakdown: CarbonBreakdown;
}

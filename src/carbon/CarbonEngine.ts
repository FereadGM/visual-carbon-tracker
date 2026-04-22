// src/carbon/CarbonEngine.ts
import { AgentEvent, CarbonRecord } from '../models/AgentEvent';
import { EMISSION_FACTORS } from './emissionFactors';

type RecordCallback = (record: CarbonRecord) => void;

/** Calcule le CO₂ des AgentEvent et maintient l'historique de session */
export class CarbonEngine {
  private records: CarbonRecord[] = [];
  private listeners: RecordCallback[] = [];

  /**
   * Calcule le CO₂ d'un AgentEvent sans l'enregistrer.
   * Retourne null si l'agentId est inconnu.
   */
  calculate(event: AgentEvent): CarbonRecord | null {
    const factor = EMISSION_FACTORS[event.agentId];
    if (!factor) {
      return null;
    }

    // Formule: énergie (Wh) = tokens × wattsPerToken
    const energyWh = event.tokenCount * factor.wattsPerToken;
    // Formule: CO₂ (g) = énergie (Wh) × intensité (gCO₂/kWh) / 1000
    const co2Grams = (energyWh * factor.gridGCO2PerKWh) / 1000;

    return {
      eventId: event.id,
      agentId: event.agentId,
      timestamp: event.timestamp,
      co2Grams,
      breakdown: {
        tokenCount: event.tokenCount,
        tokensAreReal: event.tokensAreReal,
        energyWh,
        gridIntensity: factor.gridGCO2PerKWh,
        gridSource: factor.gridSource,
        formulaNote: 'energyWh × gridIntensity / 1000',
        wattsPerTokenIsEstimated: true, // les fournisseurs ne publient pas cette valeur
      },
    };
  }

  /** Calcule, enregistre et notifie les listeners */
  process(event: AgentEvent): void {
    const record = this.calculate(event);
    if (!record) {
      console.warn(`[CarbonEngine] AgentId inconnu: ${event.agentId}`);
      return;
    }
    this.records.push(record);
    this.listeners.forEach(cb => cb(record));
  }

  /**
   * Abonne un callback aux nouveaux CarbonRecord.
   * Retourne une fonction de désabonnement pour éviter les fuites mémoire.
   */
  onRecord(callback: RecordCallback): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  /** Retourne le total CO₂ (g) par agent pour la session */
  getTotalsByAgent(): Record<string, number> {
    return this.records.reduce((acc, r) => {
      acc[r.agentId] = (acc[r.agentId] ?? 0) + r.co2Grams;
      return acc;
    }, {} as Record<string, number>);
  }

  /** Retourne la somme totale CO₂ (g) de la session */
  getSessionTotal(): number {
    return this.records.reduce((sum, r) => sum + r.co2Grams, 0);
  }

  /** Retourne tous les records triés du plus récent au plus ancien */
  getRecords(): CarbonRecord[] {
    return [...this.records].sort((a, b) => b.timestamp - a.timestamp);
  }

  /** Vide les records en mémoire (ne touche pas au globalState) */
  clearSession(): void {
    this.records = [];
  }
}

import { AgentEvent } from '../models/AgentEvent';

/** Contrat implémenté par chaque agent IA supporté */
export interface AgentProvider {
  readonly agentId: string;
  /** Démarre la collecte d'événements et appelle onEvent pour chaque AgentEvent */
  activate(onEvent: (event: AgentEvent) => void): void;
  /** Arrête la collecte et libère les ressources */
  deactivate(): void;
}

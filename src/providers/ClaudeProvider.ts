import { AgentProvider } from './AgentProvider';
import { AgentEvent } from '../models/AgentEvent';

/**
 * Provider pour Claude Code — stub pour extension future.
 * En mode avancé, les appels à api.anthropic.com sont interceptés
 * directement par l'AnthropicInterceptor du ProxyServer.
 */
export class ClaudeProvider implements AgentProvider {
  readonly agentId = 'claude-code';

  activate(_onEvent: (event: AgentEvent) => void): void {
    // Implémentation future: écouter les hooks Claude Code
  }

  deactivate(): void {
    // Rien à libérer
  }
}

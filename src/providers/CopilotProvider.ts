import * as vscode from 'vscode';
import { v4 as uuidv4 } from 'uuid';
import { AgentProvider } from './AgentProvider';
import { AgentEvent } from '../models/AgentEvent';

/** Seuil en caractères pour considérer une insertion comme une complétion Copilot */
const MIN_COPILOT_INSERT_CHARS = 20;
/** Nombre de lignes de contexte incluses dans l'estimation des tokens entrants */
const CONTEXT_LINES = 50;

/**
 * Estime le nombre de tokens à partir d'un nombre de caractères.
 * Ratio BPE standard: 1 token ≈ 4 caractères.
 * Exporté pour les tests unitaires.
 */
export function estimateTokensFromChars(charCount: number): number {
  return Math.round(charCount / 4);
}

/** Provider pour GitHub Copilot — collecte via événements VS Code (mode basique) */
export class CopilotProvider implements AgentProvider {
  readonly agentId = 'copilot';
  private disposables: vscode.Disposable[] = [];
  private onEventCallback?: (event: AgentEvent) => void;

  /** Active la collecte d'événements via les APIs VS Code */
  activate(onEvent: (event: AgentEvent) => void): void {
    this.onEventCallback = onEvent;

    // Écoute les changements de document pour détecter les insertions Copilot
    const docListener = vscode.workspace.onDidChangeTextDocument(e => {
      this.handleDocumentChange(e);
    });
    this.disposables.push(docListener);
  }

  deactivate(): void {
    this.disposables.forEach(d => d.dispose());
    this.disposables = [];
  }

  /** Filtre les insertions larges probablement issues de Copilot */
  private handleDocumentChange(e: vscode.TextDocumentChangeEvent): void {
    for (const change of e.contentChanges) {
      // Insertion pure (pas de remplacement) dépassant le seuil
      if (change.text.length > MIN_COPILOT_INSERT_CHARS && change.rangeLength === 0) {
        const tokenCount = this.estimateEventTokens(change.text, e.document);
        const event: AgentEvent = {
          id: uuidv4(),
          agentId: this.agentId,
          timestamp: Date.now(),
          type: 'completion',
          tokenCount,
          tokensAreReal: false,
        };
        this.onEventCallback?.(event);
      }
    }
  }

  /** tokens estimés = contexte envoyé + complétion reçue */
  private estimateEventTokens(insertedText: string, document: vscode.TextDocument): number {
    const contextChars = this.getContextCharCount(document);
    const outputChars = insertedText.length;
    return estimateTokensFromChars(contextChars + outputChars);
  }

  /** Compte les caractères dans les N premières lignes (proxy du contexte envoyé) */
  private getContextCharCount(document: vscode.TextDocument): number {
    const lineCount = Math.min(document.lineCount, CONTEXT_LINES);
    let charCount = 0;
    for (let i = 0; i < lineCount; i++) {
      charCount += document.lineAt(i).text.length;
    }
    return charCount;
  }
}

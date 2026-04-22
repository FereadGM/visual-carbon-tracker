# AI Carbon Tracker — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a VS Code extension that tracks AI agent requests (Copilot, Claude Code) and estimates their carbon footprint using a layered architecture with optional HTTPS proxy for inter-agent tracking.

**Architecture:** Three independent layers — AgentProviders (event collection), CarbonEngine (CO₂ calculation), DashboardPanel (WebView). An opt-in local HTTPS proxy intercepts agent API calls for real token counts and inter-agent chain tracking.

**Tech Stack:** TypeScript 5, VS Code Extension API 1.85+, Node.js built-ins (http/https/tls/net), node-forge (certificates), Chart.js (dashboard), uuid, mocha + ts-node (unit tests)

---

### Task 1: Scaffold the VS Code extension project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.vscodeignore`
- Create: `.mocharc.json`
- Create: `src/extension.ts` (stub)

- [ ] **Step 1: Create package.json**

```json
{
  "name": "ai-carbon-tracker",
  "displayName": "AI Carbon Tracker",
  "description": "Estime le bilan carbone des requêtes aux agents IA (Copilot, Claude Code)",
  "version": "0.0.1",
  "publisher": "your-publisher-id",
  "engines": { "vscode": "^1.85.0" },
  "categories": ["Other"],
  "activationEvents": ["onStartupFinished"],
  "main": "./out/extension",
  "contributes": {
    "commands": [
      {
        "command": "aiCarbon.openDashboard",
        "title": "AI Carbon Tracker: Ouvrir le tableau de bord"
      },
      {
        "command": "aiCarbon.setupProxy",
        "title": "AI Carbon Tracker: Configurer le proxy avancé"
      }
    ],
    "configuration": {
      "title": "AI Carbon Tracker",
      "properties": {
        "aiCarbon.proxyMode": {
          "type": "boolean",
          "default": false,
          "description": "Active le proxy local HTTPS pour capturer les inter-agents"
        },
        "aiCarbon.proxyPort": {
          "type": "number",
          "default": 3131,
          "description": "Port du proxy local"
        },
        "aiCarbon.proxyCertPath": {
          "type": "string",
          "default": "",
          "description": "Chemin vers le certificat CA généré (rempli automatiquement)"
        }
      }
    }
  },
  "scripts": {
    "vscode:prepublish": "npm run compile",
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./",
    "test:unit": "mocha",
    "test": "node ./out/test/runTest.js"
  },
  "dependencies": {
    "chart.js": "^4.4.0",
    "node-forge": "^1.3.1",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "@types/mocha": "^10.0.6",
    "@types/node": "^20.0.0",
    "@types/node-forge": "^1.3.10",
    "@types/uuid": "^9.0.7",
    "@types/vscode": "^1.85.0",
    "@vscode/test-electron": "^2.3.8",
    "mocha": "^10.3.0",
    "ts-node": "^10.9.2",
    "typescript": "^5.3.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2020",
    "outDir": "./out",
    "lib": ["ES2020"],
    "sourceMap": true,
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", ".vscode-test"]
}
```

- [ ] **Step 3: Create .vscodeignore**

```
.vscode/**
.vscode-test/**
src/**
.gitignore
**/tsconfig.json
**/*.map
**/*.ts
node_modules/**
!node_modules/node-forge/**
!node_modules/uuid/**
!node_modules/chart.js/**
```

- [ ] **Step 4: Create .mocharc.json**

```json
{
  "require": "ts-node/register",
  "spec": "src/test/unit/**/*.test.ts",
  "timeout": 15000
}
```

- [ ] **Step 5: Create src/extension.ts (stub)**

```typescript
// src/extension.ts
import * as vscode from 'vscode';

// Point d'entrée de l'extension — appelé par VS Code au démarrage
export function activate(_context: vscode.ExtensionContext): void {
  console.log('AI Carbon Tracker activé');
}

// Appelé lorsque l'extension est désactivée ou VS Code se ferme
export function deactivate(): void {
  console.log('AI Carbon Tracker désactivé');
}
```

- [ ] **Step 6: Install dependencies and compile**

```bash
npm install
npm run compile
```

Expected: répertoire `out/` créé, aucune erreur TypeScript.

- [ ] **Step 7: Commit**

```bash
git add package.json tsconfig.json .vscodeignore .mocharc.json src/extension.ts
git commit -m "feat: scaffold VS Code extension project"
```

---

### Task 2: Define shared models

**Files:**
- Create: `src/models/AgentEvent.ts`
- Create: `src/test/unit/models.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
// src/test/unit/models.test.ts
import * as assert from 'assert';
import { AgentEvent, CarbonRecord } from '../../models/AgentEvent';

describe('AgentEvent', () => {
  it('devrait accepter les champs requis', () => {
    const event: AgentEvent = {
      id: '123',
      agentId: 'copilot',
      timestamp: Date.now(),
      type: 'completion',
      tokenCount: 100,
      tokensAreReal: false,
    };
    assert.strictEqual(event.agentId, 'copilot');
    assert.strictEqual(event.tokensAreReal, false);
  });

  it('devrait accepter un metadata chainId pour les inter-agents', () => {
    const event: AgentEvent = {
      id: '456',
      agentId: 'copilot',
      timestamp: Date.now(),
      type: 'agent-chain',
      tokenCount: 200,
      tokensAreReal: false,
      metadata: { chainId: 'chain-abc-123' },
    };
    assert.strictEqual(event.metadata?.chainId, 'chain-abc-123');
  });
});

describe('CarbonRecord', () => {
  it('devrait avoir un breakdown complet', () => {
    const record: CarbonRecord = {
      eventId: '123',
      agentId: 'copilot',
      timestamp: Date.now(),
      co2Grams: 0.00065,
      breakdown: {
        tokenCount: 320,
        tokensAreReal: false,
        energyWh: 0.0112,
        gridIntensity: 58,
        gridSource: 'RTE/ADEME 2023',
        formulaNote: 'energyWh × gridIntensity / 1000',
        wattsPerTokenIsEstimated: true,
      },
    };
    assert.strictEqual(record.breakdown.gridSource, 'RTE/ADEME 2023');
    assert.strictEqual(record.breakdown.wattsPerTokenIsEstimated, true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test:unit -- --spec "src/test/unit/models.test.ts"
```

Expected: FAIL — `Cannot find module '../../models/AgentEvent'`

- [ ] **Step 3: Implement src/models/AgentEvent.ts**

```typescript
// src/models/AgentEvent.ts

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
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test:unit -- --spec "src/test/unit/models.test.ts"
```

Expected: `2 passing`

- [ ] **Step 5: Commit**

```bash
git add src/models/AgentEvent.ts src/test/unit/models.test.ts
git commit -m "feat: define AgentEvent and CarbonRecord models"
```

---

### Task 3: Implement emission factors and CarbonEngine

**Files:**
- Create: `src/carbon/emissionFactors.ts`
- Create: `src/carbon/CarbonEngine.ts`
- Create: `src/test/unit/CarbonEngine.test.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// src/test/unit/CarbonEngine.test.ts
import * as assert from 'assert';
import { CarbonEngine } from '../../carbon/CarbonEngine';
import { EMISSION_FACTORS } from '../../carbon/emissionFactors';
import { AgentEvent } from '../../models/AgentEvent';

// Helper pour créer un AgentEvent de test
function makeEvent(agentId: string, tokenCount: number, tokensAreReal = false): AgentEvent {
  return {
    id: 'test-id',
    agentId,
    timestamp: 1000,
    type: 'completion',
    tokenCount,
    tokensAreReal,
  };
}

describe('EMISSION_FACTORS', () => {
  it('devrait contenir les facteurs pour copilot', () => {
    assert.ok(EMISSION_FACTORS['copilot']);
    assert.strictEqual(EMISSION_FACTORS['copilot'].gridGCO2PerKWh, 58);
  });

  it('devrait contenir les facteurs pour claude-code', () => {
    assert.ok(EMISSION_FACTORS['claude-code']);
    assert.strictEqual(EMISSION_FACTORS['claude-code'].gridGCO2PerKWh, 58);
  });
});

describe('CarbonEngine.calculate', () => {
  let engine: CarbonEngine;

  beforeEach(() => {
    engine = new CarbonEngine();
  });

  it('devrait calculer le CO₂ correctement pour copilot', () => {
    const event = makeEvent('copilot', 320);
    const record = engine.calculate(event);

    // energyWh = 320 × 0.000035 = 0.0112
    // co2 = 0.0112 × 58 / 1000 = 0.00064960
    assert.ok(record !== null);
    assert.strictEqual(record!.breakdown.tokenCount, 320);
    assert.strictEqual(record!.breakdown.gridIntensity, 58);
    assert.strictEqual(record!.breakdown.gridSource, 'RTE/ADEME 2023');
    assert.strictEqual(record!.breakdown.wattsPerTokenIsEstimated, true);
    assert.ok(Math.abs(record!.breakdown.energyWh - 0.0112) < 0.0001);
    assert.ok(Math.abs(record!.co2Grams - 0.0006496) < 0.000001);
  });

  it('devrait retourner null si agentId inconnu', () => {
    const event = makeEvent('unknown-agent', 100);
    const result = engine.calculate(event);
    assert.strictEqual(result, null);
  });

  it('devrait émettre via onRecord lors du process', (done) => {
    const event = makeEvent('copilot', 100);
    engine.onRecord((record) => {
      assert.strictEqual(record.agentId, 'copilot');
      done();
    });
    engine.process(event);
  });

  it('devrait accumuler les totaux par agent', () => {
    engine.process(makeEvent('copilot', 100));
    engine.process(makeEvent('copilot', 200));
    engine.process(makeEvent('claude-code', 150));

    const totals = engine.getTotalsByAgent();
    assert.ok(totals['copilot'] > 0);
    assert.ok(totals['claude-code'] > 0);
  });

  it('devrait calculer le total global de la session', () => {
    engine.process(makeEvent('copilot', 100));
    engine.process(makeEvent('copilot', 200));
    const total = engine.getSessionTotal();
    assert.ok(total > 0);
  });

  it('onRecord devrait retourner une fonction de désabonnement', () => {
    let count = 0;
    const unsubscribe = engine.onRecord(() => count++);
    engine.process(makeEvent('copilot', 100));
    assert.strictEqual(count, 1);
    unsubscribe();
    engine.process(makeEvent('copilot', 100));
    assert.strictEqual(count, 1); // pas de nouvel appel après désabonnement
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:unit -- --spec "src/test/unit/CarbonEngine.test.ts"
```

Expected: FAIL — `Cannot find module '../../carbon/CarbonEngine'`

- [ ] **Step 3: Implement src/carbon/emissionFactors.ts**

```typescript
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
```

- [ ] **Step 4: Implement src/carbon/CarbonEngine.ts**

```typescript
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
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npm run test:unit -- --spec "src/test/unit/CarbonEngine.test.ts"
```

Expected: `7 passing`

- [ ] **Step 6: Compile**

```bash
npm run compile
```

Expected: aucune erreur.

- [ ] **Step 7: Commit**

```bash
git add src/carbon/ src/test/unit/CarbonEngine.test.ts
git commit -m "feat: implement CarbonEngine and emission factors"
```

---

### Task 4: Implement AgentProvider interface and CopilotProvider

**Files:**
- Create: `src/providers/AgentProvider.ts`
- Create: `src/providers/CopilotProvider.ts`
- Create: `src/providers/ClaudeProvider.ts`
- Create: `src/test/unit/tokenEstimation.test.ts`

- [ ] **Step 1: Write failing tests for la logique d'estimation**

```typescript
// src/test/unit/tokenEstimation.test.ts
import * as assert from 'assert';
import { estimateTokensFromChars } from '../../providers/CopilotProvider';

describe('estimateTokensFromChars', () => {
  it('devrait estimer 1 token par 4 caractères (ratio BPE)', () => {
    assert.strictEqual(estimateTokensFromChars(400), 100);
  });

  it('devrait arrondir au token le plus proche', () => {
    // 10 chars → 2.5 → 3 tokens
    assert.strictEqual(estimateTokensFromChars(10), 3);
  });

  it('devrait retourner 0 pour un charCount nul', () => {
    assert.strictEqual(estimateTokensFromChars(0), 0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test:unit -- --spec "src/test/unit/tokenEstimation.test.ts"
```

Expected: FAIL — `Cannot find module '../../providers/CopilotProvider'`

- [ ] **Step 3: Implement src/providers/AgentProvider.ts**

```typescript
// src/providers/AgentProvider.ts
import { AgentEvent } from '../models/AgentEvent';

/** Contrat implémenté par chaque agent IA supporté */
export interface AgentProvider {
  readonly agentId: string;
  /** Démarre la collecte d'événements et appelle onEvent pour chaque AgentEvent */
  activate(onEvent: (event: AgentEvent) => void): void;
  /** Arrête la collecte et libère les ressources */
  deactivate(): void;
}
```

- [ ] **Step 4: Implement src/providers/CopilotProvider.ts**

```typescript
// src/providers/CopilotProvider.ts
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
```

- [ ] **Step 5: Implement src/providers/ClaudeProvider.ts (stub)**

```typescript
// src/providers/ClaudeProvider.ts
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
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
npm run test:unit -- --spec "src/test/unit/tokenEstimation.test.ts"
```

Expected: `3 passing`

- [ ] **Step 7: Compile**

```bash
npm run compile
```

Expected: aucune erreur.

- [ ] **Step 8: Commit**

```bash
git add src/providers/ src/test/unit/tokenEstimation.test.ts
git commit -m "feat: implement AgentProvider interface and CopilotProvider"
```

---

### Task 5: Implement DashboardPanel and WebView

**Files:**
- Create: `src/dashboard/webview/style.css`
- Create: `src/dashboard/webview/index.html`
- Create: `src/dashboard/webview/main.js`
- Create: `src/dashboard/DashboardPanel.ts`

- [ ] **Step 1: Create src/dashboard/webview/style.css**

```css
/* src/dashboard/webview/style.css */
:root {
  --bg: var(--vscode-editor-background);
  --fg: var(--vscode-editor-foreground);
  --border: var(--vscode-panel-border);
  --warning: #e5a619;
  --accent: #4ec9b0;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background: var(--bg);
  color: var(--fg);
  font-family: var(--vscode-font-family);
  font-size: var(--vscode-font-size);
  padding: 16px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.mode-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--warning);
  color: #000;
}

.mode-badge.advanced { background: var(--accent); }

.totals {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--vscode-editor-inactiveSelectionBackground);
  border-radius: 4px;
}

.total-item { display: flex; flex-direction: column; }
.total-label { font-size: 11px; opacity: 0.7; }
.total-value { font-size: 20px; font-weight: bold; color: var(--accent); }

.grid {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 16px;
  margin-bottom: 16px;
}

.card {
  background: var(--vscode-editor-inactiveSelectionBackground);
  border-radius: 4px;
  padding: 12px;
}

.card h3 {
  font-size: 12px;
  margin-bottom: 8px;
  opacity: 0.8;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.agent-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  border-bottom: 1px solid var(--border);
}

.events-table { width: 100%; }
.events-table table { width: 100%; border-collapse: collapse; }
.events-table th,
.events-table td {
  text-align: left;
  padding: 4px 8px;
  font-size: 12px;
}

.events-table th { opacity: 0.7; border-bottom: 1px solid var(--border); }
.events-table tr:hover {
  background: var(--vscode-list-hoverBackground);
  cursor: pointer;
}

.breakdown-modal {
  display: none;
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--vscode-editor-background);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 20px;
  min-width: 380px;
  z-index: 100;
}

.breakdown-modal.visible { display: block; }

.breakdown-modal pre {
  font-family: var(--vscode-editor-font-family);
  font-size: 12px;
  margin: 8px 0;
  line-height: 1.7;
  white-space: pre-wrap;
}

.warning-text { color: var(--warning); font-size: 11px; margin-top: 8px; }

.btn {
  margin-top: 12px;
  padding: 6px 12px;
  background: var(--vscode-button-background);
  color: var(--vscode-button-foreground);
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 99;
}

.overlay.visible { display: block; }
```

- [ ] **Step 2: Create src/dashboard/webview/index.html**

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; script-src {{NONCE}}; style-src {{WEBVIEW_CSP_SOURCE}} 'unsafe-inline';">
  <link rel="stylesheet" href="{{STYLE_URI}}">
  <title>AI Carbon Tracker</title>
</head>
<body>

<div class="header">
  <h2>AI Carbon Tracker</h2>
  <span class="mode-badge" id="modeBadge">Mode: Basique ⚠️</span>
</div>

<div class="totals">
  <div class="total-item">
    <span class="total-label">Session</span>
    <span class="total-value" id="sessionTotal">0.000000g CO₂eq</span>
  </div>
  <div class="total-item">
    <span class="total-label">Projet (cumulé)</span>
    <span class="total-value" id="projectTotal">0.000000g CO₂eq</span>
  </div>
</div>

<div class="grid">
  <div class="card">
    <h3>Par agent</h3>
    <div id="agentBreakdown"><p style="opacity:0.5">Aucune donnée</p></div>
  </div>
  <div class="card">
    <h3>Évolution temporelle (7 jours)</h3>
    <canvas id="timelineChart" height="150"></canvas>
  </div>
</div>

<div class="card events-table">
  <h3>Derniers événements</h3>
  <table>
    <thead>
      <tr>
        <th>Heure</th>
        <th>Agent</th>
        <th>Type</th>
        <th>Tokens</th>
        <th>CO₂</th>
        <th></th>
      </tr>
    </thead>
    <tbody id="eventsBody"></tbody>
  </table>
</div>

<button class="btn" id="setupProxyBtn" style="display:none">
  Activer le mode avancé (proxy HTTPS)
</button>

<!-- Modal de breakdown détaillé -->
<div class="overlay" id="overlay" onclick="closeBreakdown()"></div>
<div class="breakdown-modal" id="breakdownModal">
  <h3>Détail du calcul</h3>
  <pre id="breakdownContent"></pre>
  <p class="warning-text" id="breakdownWarning"></p>
  <button class="btn" onclick="closeBreakdown()">Fermer</button>
</div>

<script nonce="{{NONCE}}" src="{{CHART_URI}}"></script>
<script nonce="{{NONCE}}" src="{{MAIN_URI}}"></script>
</body>
</html>
```

- [ ] **Step 3: Create src/dashboard/webview/main.js**

```javascript
// src/dashboard/webview/main.js
/* global Chart, acquireVsCodeApi */

const vscode = acquireVsCodeApi();

// État local du dashboard
let allRecords = [];
let sessionTotal = 0;
let projectTotal = 0;
let proxyModeActive = false;
let chart = null;

// Initialise le graphique Chart.js d'évolution temporelle
function initChart() {
  const ctx = document.getElementById('timelineChart').getContext('2d');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'CO₂ (g)',
        data: [],
        borderColor: '#4ec9b0',
        backgroundColor: 'rgba(78,201,176,0.1)',
        tension: 0.3,
        fill: true,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#ccc', font: { size: 10 } } },
        y: { ticks: { color: '#ccc', font: { size: 10 } }, beginAtZero: true }
      }
    }
  });
}

// Groupe les records par jour pour alimenter le graphique
function buildChartData(records) {
  const byDay = {};
  // Fenêtre glissante des 7 derniers jours
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  records
    .filter(r => r.timestamp >= cutoff)
    .forEach(r => {
      const day = new Date(r.timestamp).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
      byDay[day] = (byDay[day] ?? 0) + r.co2Grams;
    });
  return { labels: Object.keys(byDay), values: Object.values(byDay) };
}

function renderTotals() {
  document.getElementById('sessionTotal').textContent = `${sessionTotal.toFixed(6)}g CO₂eq`;
  document.getElementById('projectTotal').textContent = `${projectTotal.toFixed(6)}g CO₂eq`;
}

function renderAgentBreakdown() {
  const byAgent = {};
  allRecords.forEach(r => {
    byAgent[r.agentId] = (byAgent[r.agentId] ?? 0) + r.co2Grams;
  });

  const container = document.getElementById('agentBreakdown');
  if (Object.keys(byAgent).length === 0) {
    container.innerHTML = '<p style="opacity:0.5">Aucune donnée</p>';
    return;
  }

  container.innerHTML = Object.entries(byAgent)
    .map(([agent, co2]) =>
      `<div class="agent-row"><span>${agent}</span><span>${co2.toFixed(6)}g</span></div>`
    ).join('');
}

function renderEvents() {
  const tbody = document.getElementById('eventsBody');
  // Affiche les 50 événements les plus récents
  tbody.innerHTML = allRecords.slice(0, 50).map(r => {
    const time = new Date(r.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tokenLabel = r.breakdown.tokensAreReal
      ? String(r.breakdown.tokenCount)
      : `~${r.breakdown.tokenCount}`;
    // Sérialise le record pour le passer au handler onclick
    const recordJson = JSON.stringify(r).replace(/'/g, '&#39;');
    return `<tr onclick='showBreakdown(${recordJson})'>
      <td>${time}</td>
      <td>${r.agentId}</td>
      <td>${r.breakdown ? 'completion' : '—'}</td>
      <td>${tokenLabel}</td>
      <td>${r.co2Grams.toFixed(6)}g</td>
      <td>🔍</td>
    </tr>`;
  }).join('');
}

// Affiche le modal de breakdown pour un CarbonRecord donné
function showBreakdown(record) {
  const b = record.breakdown;
  const wattsPerToken = b.tokenCount > 0 ? (b.energyWh / b.tokenCount) : 0;
  const lines = [
    `Tokens            : ${b.tokensAreReal ? b.tokenCount + ' (réels)' : '~' + b.tokenCount + ' (estimés)'}`,
    `Énergie           : ${b.tokenCount} × ${wattsPerToken.toExponential(2)} Wh/token = ${b.energyWh.toFixed(6)} Wh`,
    `Intensité CO₂     : ${b.gridIntensity} gCO₂/kWh (${b.gridSource})`,
    `CO₂               : ${b.energyWh.toFixed(6)} × ${b.gridIntensity} / 1000 = ${record.co2Grams.toFixed(6)} g`,
    `Formule           : ${b.formulaNote}`,
  ];

  document.getElementById('breakdownContent').textContent = lines.join('\n');
  document.getElementById('breakdownWarning').textContent = b.wattsPerTokenIsEstimated
    ? '⚠️ wattsPerToken est une estimation non officielle.\nSources: Bannour et al. 2021, Ligozat et al. 2022'
    : '';

  document.getElementById('breakdownModal').classList.add('visible');
  document.getElementById('overlay').classList.add('visible');
}

function closeBreakdown() {
  document.getElementById('breakdownModal').classList.remove('visible');
  document.getElementById('overlay').classList.remove('visible');
}

function renderModeBadge() {
  const badge = document.getElementById('modeBadge');
  const btn = document.getElementById('setupProxyBtn');
  if (proxyModeActive) {
    badge.textContent = 'Mode: Avancé ✓';
    badge.classList.add('advanced');
    btn.style.display = 'none';
  } else {
    badge.textContent = 'Mode: Basique ⚠️';
    badge.classList.remove('advanced');
    btn.style.display = 'block';
  }
}

// Re-render complet du dashboard
function render() {
  renderTotals();
  renderAgentBreakdown();
  renderEvents();
  renderModeBadge();

  if (chart) {
    const data = buildChartData(allRecords);
    chart.data.labels = data.labels;
    chart.data.datasets[0].data = data.values;
    chart.update();
  }
}

// Réception des messages depuis l'extension TypeScript
window.addEventListener('message', event => {
  const msg = event.data;
  switch (msg.type) {
    case 'init':
      // Chargement initial: historique complet + état proxy
      allRecords = msg.records ?? [];
      sessionTotal = msg.sessionTotal ?? 0;
      projectTotal = msg.projectTotal ?? 0;
      proxyModeActive = msg.proxyModeActive ?? false;
      render();
      break;

    case 'newRecord':
      // Nouveau CarbonRecord reçu en temps réel
      allRecords.unshift(msg.record);
      sessionTotal += msg.record.co2Grams;
      projectTotal += msg.record.co2Grams;
      render();
      break;

    case 'proxyModeChanged':
      proxyModeActive = msg.active;
      renderModeBadge();
      break;
  }
});

// Délègue le clic "Activer le mode avancé" à l'extension
document.getElementById('setupProxyBtn').addEventListener('click', () => {
  vscode.postMessage({ type: 'setupProxy' });
});

// Expose showBreakdown et closeBreakdown globalement (appelées depuis les onclick inline)
window.showBreakdown = showBreakdown;
window.closeBreakdown = closeBreakdown;

// Initialisation au chargement de la page
initChart();
vscode.postMessage({ type: 'ready' });
```

- [ ] **Step 4: Implement src/dashboard/DashboardPanel.ts**

```typescript
// src/dashboard/DashboardPanel.ts
import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { CarbonEngine } from '../carbon/CarbonEngine';
import { CarbonRecord } from '../models/AgentEvent';

/** Gère le cycle de vie du WebView Dashboard (singleton par fenêtre VS Code) */
export class DashboardPanel {
  private static instance?: DashboardPanel;

  private readonly panel: vscode.WebviewPanel;
  private projectRecords: CarbonRecord[];
  private readonly unsubscribeEngine: () => void;

  private constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly engine: CarbonEngine,
  ) {
    // Restaure l'historique projet depuis le globalState persistant
    const stored = context.globalState.get<CarbonRecord[]>(this.storageKey(), []);
    this.projectRecords = stored ?? [];

    this.panel = vscode.window.createWebviewPanel(
      'aiCarbonDashboard',
      'AI Carbon Tracker',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        // Autorise le chargement de ressources depuis ces répertoires
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, 'src', 'dashboard', 'webview'),
          vscode.Uri.joinPath(context.extensionUri, 'node_modules', 'chart.js', 'dist'),
        ],
      },
    );

    this.panel.webview.html = this.buildHtml();

    // Reçoit les messages du WebView (ready, setupProxy)
    this.panel.webview.onDidReceiveMessage(msg => this.handleMessage(msg));

    // Abonne le panel aux nouveaux records — désabonnement à la fermeture
    this.unsubscribeEngine = engine.onRecord(record => {
      this.projectRecords.push(record);
      this.saveProjectHistory();
      this.panel.webview.postMessage({ type: 'newRecord', record });
    });

    // Nettoie le singleton et le listener quand le panel est fermé
    this.panel.onDidDispose(() => {
      this.unsubscribeEngine();
      DashboardPanel.instance = undefined;
    });
  }

  /** Ouvre ou ramène au premier plan le dashboard */
  static open(context: vscode.ExtensionContext, engine: CarbonEngine): DashboardPanel {
    if (DashboardPanel.instance) {
      DashboardPanel.instance.panel.reveal();
      return DashboardPanel.instance;
    }
    DashboardPanel.instance = new DashboardPanel(context, engine);
    return DashboardPanel.instance;
  }

  /** Notifie le WebView d'un changement d'état du mode proxy */
  notifyProxyModeChange(active: boolean): void {
    this.panel.webview.postMessage({ type: 'proxyModeChanged', active });
  }

  /** Notifie le dashboard si un panel est actuellement ouvert (sinon no-op) */
  static notifyProxyModeIfOpen(active: boolean): void {
    DashboardPanel.instance?.notifyProxyModeChange(active);
  }

  private handleMessage(msg: { type: string }): void {
    if (msg.type === 'ready') {
      // Le WebView est prêt — on envoie l'état initial complet
      const config = vscode.workspace.getConfiguration('aiCarbon');
      this.panel.webview.postMessage({
        type: 'init',
        records: this.engine.getRecords(),
        sessionTotal: this.engine.getSessionTotal(),
        projectTotal: this.projectRecords.reduce((s, r) => s + r.co2Grams, 0),
        proxyModeActive: config.get<boolean>('proxyMode', false),
      });
    } else if (msg.type === 'setupProxy') {
      vscode.commands.executeCommand('aiCarbon.setupProxy');
    }
  }

  /** Persiste l'historique projet dans le globalState VS Code */
  private saveProjectHistory(): void {
    // Conserve les 10 000 derniers records pour éviter une croissance infinie
    const trimmed = this.projectRecords.slice(-10000);
    this.context.globalState.update(this.storageKey(), trimmed);
  }

  /** Clé de stockage unique par dossier de projet */
  private storageKey(): string {
    const folders = vscode.workspace.workspaceFolders;
    const projectPath = folders?.[0]?.uri.fsPath ?? 'default';
    return `aiCarbon.history.${projectPath}`;
  }

  /** Construit le HTML du WebView en substituant les URIs et le nonce CSP */
  private buildHtml(): string {
    const { webview } = this.panel;
    // Nonce aléatoire pour la Content Security Policy (protection XSS)
    const nonce = crypto.randomBytes(16).toString('hex');

    const webviewDir = vscode.Uri.joinPath(this.context.extensionUri, 'src', 'dashboard', 'webview');
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDir, 'style.css'));
    const mainUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDir, 'main.js'));
    const chartUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'node_modules', 'chart.js', 'dist', 'chart.umd.js')
    );

    const htmlPath = path.join(
      this.context.extensionUri.fsPath,
      'src', 'dashboard', 'webview', 'index.html'
    );
    let html = fs.readFileSync(htmlPath, 'utf8');

    // Substitue les placeholders dans le template
    return html
      .replace(/\{\{NONCE\}\}/g, nonce)
      .replace('{{WEBVIEW_CSP_SOURCE}}', webview.cspSource)
      .replace('{{STYLE_URI}}', styleUri.toString())
      .replace('{{CHART_URI}}', chartUri.toString())
      .replace('{{MAIN_URI}}', mainUri.toString());
  }
}
```

- [ ] **Step 5: Compile**

```bash
npm run compile
```

Expected: aucune erreur TypeScript.

- [ ] **Step 6: Commit**

```bash
git add src/dashboard/
git commit -m "feat: implement DashboardPanel and WebView with Chart.js"
```

---

### Task 6: Wire extension.ts and add status bar indicator

**Files:**
- Modify: `src/extension.ts`

- [ ] **Step 1: Remplacer src/extension.ts par l'implémentation complète**

```typescript
// src/extension.ts
import * as vscode from 'vscode';
import { CarbonEngine } from './carbon/CarbonEngine';
import { CopilotProvider } from './providers/CopilotProvider';
import { ClaudeProvider } from './providers/ClaudeProvider';
import { DashboardPanel } from './dashboard/DashboardPanel';
import { AgentProvider } from './providers/AgentProvider';

let engine: CarbonEngine;
let statusBarItem: vscode.StatusBarItem;
let activeProviders: AgentProvider[] = [];

/** Appelé par VS Code au démarrage de l'extension */
export function activate(context: vscode.ExtensionContext): void {
  engine = new CarbonEngine();

  // Instancie et active tous les providers d'agents
  activeProviders = [new CopilotProvider(), new ClaudeProvider()];
  activeProviders.forEach(p => p.activate(event => engine.process(event)));

  // Crée l'indicateur CO₂ dans la status bar (coin bas-droit)
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'aiCarbon.openDashboard';
  statusBarItem.text = '$(pulse) 0.000g CO₂';
  statusBarItem.tooltip = 'AI Carbon Tracker — cliquer pour ouvrir le dashboard';
  statusBarItem.show();

  // Met à jour la status bar à chaque nouveau record
  engine.onRecord(() => {
    const total = engine.getSessionTotal();
    statusBarItem.text = `$(pulse) ${total.toFixed(3)}g CO₂`;
  });

  // Commande: ouvrir le tableau de bord
  const openCmd = vscode.commands.registerCommand('aiCarbon.openDashboard', () => {
    DashboardPanel.open(context, engine);
  });

  // Commande: lancer le wizard de configuration du proxy avancé
  const proxyCmd = vscode.commands.registerCommand('aiCarbon.setupProxy', async () => {
    await setupProxyWizard(context);
  });

  context.subscriptions.push(statusBarItem, openCmd, proxyCmd);

  // Désactive les providers proprement à la fermeture de l'extension
  context.subscriptions.push({
    dispose: () => activeProviders.forEach(p => p.deactivate()),
  });
}

/** Appelé par VS Code à la désactivation de l'extension */
export function deactivate(): void {
  statusBarItem?.dispose();
}

/**
 * Wizard de configuration du proxy HTTPS (mode avancé, opt-in).
 * Génère le certificat CA, configure le port et active le proxy.
 */
async function setupProxyWizard(context: vscode.ExtensionContext): Promise<void> {
  const choice = await vscode.window.showInformationMessage(
    'Le mode avancé installe un certificat CA local pour intercepter le trafic ' +
    'HTTPS des agents IA et capturer les tokens réels. Cette opération ne se fait qu\'une seule fois.',
    'Continuer',
    'Annuler',
  );

  if (choice !== 'Continuer') { return; }

  // Import dynamique: évite de charger le proxy en mode basique
  const { CertManager } = await import('./proxy/CertManager');
  const { ProxyServer } = await import('./proxy/ProxyServer');

  try {
    const certManager = new CertManager(context.globalStorageUri.fsPath);
    await certManager.ensureCerts();

    const config = vscode.workspace.getConfiguration('aiCarbon');
    const port = config.get<number>('proxyPort', 3131);

    const proxy = new ProxyServer(port, certManager, engine);
    await proxy.start();

    // Persiste les settings dans la configuration utilisateur VS Code
    await config.update('proxyMode', true, vscode.ConfigurationTarget.Global);
    await config.update('proxyCertPath', certManager.getCACertPath(), vscode.ConfigurationTarget.Global);

    // Configure VS Code pour router via le proxy local
    await vscode.workspace.getConfiguration('http')
      .update('proxy', `http://127.0.0.1:${port}`, vscode.ConfigurationTarget.Global);

    // Met à jour le badge du dashboard si le panel est ouvert
    DashboardPanel.notifyProxyModeIfOpen(true);

    vscode.window.showInformationMessage(
      `Mode avancé activé sur le port ${port}. ` +
      `Installez le certificat CA avec la commande :\n` +
      `certutil -addstore -user Root "${certManager.getCACertPath()}"`,
    );
  } catch (err) {
    // Fallback silencieux: le mode basique reste actif
    vscode.window.showErrorMessage(
      `Impossible de démarrer le proxy: ${(err as Error).message}. ` +
      `Le mode basique reste actif.`,
    );
  }
}
```

- [ ] **Step 2: Compile**

```bash
npm run compile
```

Expected: aucune erreur.

- [ ] **Step 3: Smoke test manuel**

Appuyer `F5` dans VS Code pour ouvrir l'hôte d'extension. Vérifier :
- L'indicateur `$(pulse) 0.000g CO₂` est visible dans la status bar
- La commande `AI Carbon Tracker: Ouvrir le tableau de bord` est disponible (`Ctrl+Shift+P`)
- Le dashboard s'ouvre avec les sections totaux, graphique, tableau
- Le badge `Mode: Basique ⚠️` est affiché
- Le bouton "Activer le mode avancé" est présent

- [ ] **Step 4: Commit**

```bash
git add src/extension.ts
git commit -m "feat: wire extension activation, status bar and proxy wizard"
```

---

### Task 7: Implement CertManager

**Files:**
- Create: `src/proxy/CertManager.ts`
- Create: `src/test/unit/CertManager.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// src/test/unit/CertManager.test.ts
import * as assert from 'assert';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { CertManager } from '../../proxy/CertManager';

describe('CertManager', () => {
  let tmpDir: string;
  let manager: CertManager;

  beforeEach(() => {
    // Répertoire temporaire isolé pour chaque test
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'certmgr-test-'));
    manager = new CertManager(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('devrait générer le certificat CA s\'il n\'existe pas', async () => {
    await manager.ensureCerts();
    assert.ok(fs.existsSync(manager.getCACertPath()), 'Cert CA introuvable');
  });

  it('devrait ne pas régénérer si le cert CA existe déjà', async () => {
    await manager.ensureCerts();
    const mtime1 = fs.statSync(manager.getCACertPath()).mtimeMs;
    await manager.ensureCerts();
    const mtime2 = fs.statSync(manager.getCACertPath()).mtimeMs;
    assert.strictEqual(mtime1, mtime2, 'Le cert a été régénéré sans raison');
  });

  it('devrait générer un cert TLS pour un hostname donné', async () => {
    await manager.ensureCerts();
    const { cert, key } = manager.getCertForHost('api.anthropic.com');
    assert.ok(cert.length > 0);
    assert.ok(key.length > 0);
  });

  it('devrait retourner le même cert pour le même hostname (cache)', async () => {
    await manager.ensureCerts();
    const c1 = manager.getCertForHost('api.anthropic.com');
    const c2 = manager.getCertForHost('api.anthropic.com');
    assert.strictEqual(c1.cert, c2.cert);
  });

  it('devrait lever une erreur si getCertForHost est appelé avant ensureCerts', () => {
    assert.throws(
      () => manager.getCertForHost('api.anthropic.com'),
      /ensureCerts/,
    );
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:unit -- --spec "src/test/unit/CertManager.test.ts"
```

Expected: FAIL — `Cannot find module '../../proxy/CertManager'`

- [ ] **Step 3: Implement src/proxy/CertManager.ts**

```typescript
// src/proxy/CertManager.ts
import * as forge from 'node-forge';
import * as fs from 'fs';
import * as path from 'path';

export interface HostCert {
  cert: string;  // PEM
  key: string;   // PEM
}

/**
 * Gère la génération et le stockage des certificats TLS pour le proxy MITM.
 * Génère un CA auto-signé, puis des certs par hostname signés par ce CA.
 * L'utilisateur doit installer le CA cert dans son store système une seule fois.
 */
export class CertManager {
  private readonly caKeyPath: string;
  private readonly caCertPath: string;
  private caKey?: forge.pki.rsa.PrivateKey;
  private caCert?: forge.pki.Certificate;
  // Cache en mémoire des certs déjà générés pour éviter la regénération
  private readonly hostCertCache = new Map<string, HostCert>();

  constructor(private readonly storageDir: string) {
    this.caKeyPath = path.join(storageDir, 'ca.key.pem');
    this.caCertPath = path.join(storageDir, 'ca.cert.pem');
  }

  /**
   * Génère le CA s'il n'existe pas encore et charge les clés en mémoire.
   * Doit être appelé une fois avant getCertForHost.
   */
  async ensureCerts(): Promise<void> {
    if (fs.existsSync(this.caCertPath) && fs.existsSync(this.caKeyPath)) {
      // Charge les certs existants depuis le disque
      this.caKey = forge.pki.privateKeyFromPem(fs.readFileSync(this.caKeyPath, 'utf8'));
      this.caCert = forge.pki.certificateFromPem(fs.readFileSync(this.caCertPath, 'utf8'));
      return;
    }

    fs.mkdirSync(this.storageDir, { recursive: true });

    // Génère une paire de clés RSA 2048 bits pour le CA
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();

    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 5);

    const attrs = [
      { name: 'commonName', value: 'AI Carbon Tracker CA' },
      { name: 'organizationName', value: 'AI Carbon Tracker' },
    ];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);

    // Extension basicConstraints cA:true pour pouvoir signer d'autres certs
    cert.setExtensions([
      { name: 'basicConstraints', cA: true },
      { name: 'keyUsage', keyCertSign: true, cRLSign: true },
    ]);

    cert.sign(keys.privateKey, forge.md.sha256.create());

    this.caKey = keys.privateKey;
    this.caCert = cert;

    fs.writeFileSync(this.caKeyPath, forge.pki.privateKeyToPem(keys.privateKey));
    fs.writeFileSync(this.caCertPath, forge.pki.certificateToPem(cert));
  }

  /** Génère (ou récupère du cache) un cert TLS signé par le CA pour un hostname */
  getCertForHost(hostname: string): HostCert {
    if (!this.caKey || !this.caCert) {
      throw new Error('CertManager: ensureCerts() doit être appelé avant getCertForHost()');
    }

    const cached = this.hostCertCache.get(hostname);
    if (cached) { return cached; }

    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();

    cert.publicKey = keys.publicKey;
    // Numéro de série unique basé sur le timestamp
    cert.serialNumber = Date.now().toString(16);
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);

    cert.setSubject([{ name: 'commonName', value: hostname }]);
    cert.setIssuer(this.caCert.subject.attributes);

    // SubjectAltName obligatoire pour les navigateurs/clients TLS modernes
    cert.setExtensions([
      { name: 'subjectAltName', altNames: [{ type: 2, value: hostname }] },
    ]);

    cert.sign(this.caKey, forge.md.sha256.create());

    const result: HostCert = {
      cert: forge.pki.certificateToPem(cert),
      key: forge.pki.privateKeyToPem(keys.privateKey),
    };

    this.hostCertCache.set(hostname, result);
    return result;
  }

  getCACertPath(): string {
    return this.caCertPath;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm run test:unit -- --spec "src/test/unit/CertManager.test.ts"
```

Expected: `5 passing` (peut prendre ~10-15s — génération RSA)

- [ ] **Step 5: Compile**

```bash
npm run compile
```

Expected: aucune erreur.

- [ ] **Step 6: Commit**

```bash
git add src/proxy/CertManager.ts src/test/unit/CertManager.test.ts
git commit -m "feat: implement CertManager for HTTPS proxy certificates"
```

---

### Task 8: Implement ProxyServer and interceptors

**Files:**
- Create: `src/proxy/interceptors/CopilotInterceptor.ts`
- Create: `src/proxy/interceptors/AnthropicInterceptor.ts`
- Create: `src/proxy/ProxyServer.ts`
- Create: `src/test/unit/ProxyServer.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// src/test/unit/ProxyServer.test.ts
import * as assert from 'assert';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { CertManager } from '../../proxy/CertManager';
import { ProxyServer } from '../../proxy/ProxyServer';
import { CarbonEngine } from '../../carbon/CarbonEngine';
import { CopilotInterceptor } from '../../proxy/interceptors/CopilotInterceptor';
import { AnthropicInterceptor } from '../../proxy/interceptors/AnthropicInterceptor';

describe('CopilotInterceptor', () => {
  it('devrait matcher les hostnames Copilot connus', () => {
    assert.ok(CopilotInterceptor.matches('api.githubcopilot.com'));
    assert.ok(!CopilotInterceptor.matches('api.anthropic.com'));
  });

  it('devrait parser un usage.total_tokens valide', () => {
    const body = JSON.stringify({ usage: { total_tokens: 450 } });
    const event = CopilotInterceptor.parseResponse(body, '/v1/completions');
    assert.ok(event !== null);
    assert.strictEqual(event!.tokenCount, 450);
    assert.strictEqual(event!.tokensAreReal, true);
    assert.strictEqual(event!.agentId, 'copilot');
  });

  it('devrait retourner null si usage absent', () => {
    const event = CopilotInterceptor.parseResponse('{"data": []}', '/v1/completions');
    assert.strictEqual(event, null);
  });
});

describe('AnthropicInterceptor', () => {
  it('devrait matcher les hostnames Anthropic connus', () => {
    assert.ok(AnthropicInterceptor.matches('api.anthropic.com'));
    assert.ok(!AnthropicInterceptor.matches('api.githubcopilot.com'));
  });

  it('devrait parser input_tokens + output_tokens', () => {
    const body = JSON.stringify({ usage: { input_tokens: 300, output_tokens: 150 } });
    const event = AnthropicInterceptor.parseResponse(body, '/v1/messages');
    assert.ok(event !== null);
    assert.strictEqual(event!.tokenCount, 450);
    assert.strictEqual(event!.tokensAreReal, true);
    assert.strictEqual(event!.agentId, 'claude-code');
  });

  it('devrait détecter un chainId dans les metadata', () => {
    const body = JSON.stringify({
      usage: { input_tokens: 100, output_tokens: 50 },
      metadata: { chain_id: 'chain-xyz' },
    });
    const event = AnthropicInterceptor.parseResponse(body, '/v1/messages');
    assert.strictEqual(event!.type, 'agent-chain');
    assert.strictEqual(event!.metadata?.chainId, 'chain-xyz');
  });
});

describe('ProxyServer', () => {
  let certManager: CertManager;
  let engine: CarbonEngine;
  let proxy: ProxyServer;
  let tmpDir: string;

  // Setup coûteux: une seule fois pour tout le describe (génération RSA)
  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-test-'));
    certManager = new CertManager(tmpDir);
    await certManager.ensureCerts();
    engine = new CarbonEngine();
    proxy = new ProxyServer(3132, certManager, engine);
    await proxy.start();
  });

  after(async () => {
    await proxy.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('devrait être running après start()', () => {
    assert.ok(proxy.isRunning());
  });

  it('devrait être stopped après stop()', async () => {
    const p = new ProxyServer(3133, certManager, engine);
    await p.start();
    assert.ok(p.isRunning());
    await p.stop();
    assert.strictEqual(p.isRunning(), false);
  });

  it('devrait retourner isRunning() = false avant start()', () => {
    const p = new ProxyServer(3134, certManager, engine);
    assert.strictEqual(p.isRunning(), false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:unit -- --spec "src/test/unit/ProxyServer.test.ts"
```

Expected: FAIL — `Cannot find module '../../proxy/ProxyServer'`

- [ ] **Step 3: Implement src/proxy/interceptors/CopilotInterceptor.ts**

```typescript
// src/proxy/interceptors/CopilotInterceptor.ts
import { v4 as uuidv4 } from 'uuid';
import { AgentEvent } from '../../models/AgentEvent';

/** Endpoints GitHub Copilot à intercepter */
const COPILOT_HOSTS = ['api.githubcopilot.com', 'copilot-proxy.githubusercontent.com'];

export const CopilotInterceptor = {
  /** Vérifie si ce hostname doit être intercepté par ce provider */
  matches(hostname: string): boolean {
    return COPILOT_HOSTS.some(h => hostname === h || hostname.endsWith(`.${h}`));
  },

  /**
   * Parse le corps de la réponse API Copilot pour extraire les tokens réels.
   * Structure attendue: { usage: { total_tokens: number } }
   * Retourne null si la réponse n'est pas parseable ou ne contient pas d'usage.
   */
  parseResponse(responseBody: string, requestPath: string): AgentEvent | null {
    try {
      const data = JSON.parse(responseBody);
      const totalTokens = data?.usage?.total_tokens;
      if (typeof totalTokens !== 'number') { return null; }

      const type = requestPath.includes('/chat') ? 'chat' : 'completion';

      return {
        id: uuidv4(),
        agentId: 'copilot',
        timestamp: Date.now(),
        type,
        tokenCount: totalTokens,
        tokensAreReal: true,
      };
    } catch {
      return null;
    }
  },
};
```

- [ ] **Step 4: Implement src/proxy/interceptors/AnthropicInterceptor.ts**

```typescript
// src/proxy/interceptors/AnthropicInterceptor.ts
import { v4 as uuidv4 } from 'uuid';
import { AgentEvent } from '../../models/AgentEvent';

const ANTHROPIC_HOSTS = ['api.anthropic.com'];

export const AnthropicInterceptor = {
  matches(hostname: string): boolean {
    return ANTHROPIC_HOSTS.includes(hostname);
  },

  /**
   * Parse le corps de la réponse API Anthropic.
   * Structure attendue: { usage: { input_tokens, output_tokens }, metadata?: { chain_id } }
   * Le champ chain_id détecte les chaînes d'agents (inter-agents).
   */
  parseResponse(responseBody: string, _requestPath: string): AgentEvent | null {
    try {
      const data = JSON.parse(responseBody);
      const inputTokens = data?.usage?.input_tokens;
      const outputTokens = data?.usage?.output_tokens;
      if (typeof inputTokens !== 'number' || typeof outputTokens !== 'number') { return null; }

      const chainId = data?.metadata?.chain_id as string | undefined;

      return {
        id: uuidv4(),
        agentId: 'claude-code',
        timestamp: Date.now(),
        type: chainId ? 'agent-chain' : 'completion',
        tokenCount: inputTokens + outputTokens,
        tokensAreReal: true,
        metadata: chainId ? { chainId } : undefined,
      };
    } catch {
      return null;
    }
  },
};
```

- [ ] **Step 5: Implement src/proxy/ProxyServer.ts**

```typescript
// src/proxy/ProxyServer.ts
import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import * as tls from 'tls';
import { CertManager } from './CertManager';
import { CarbonEngine } from '../carbon/CarbonEngine';
import { CopilotInterceptor } from './interceptors/CopilotInterceptor';
import { AnthropicInterceptor } from './interceptors/AnthropicInterceptor';

// Liste de tous les intercepteurs disponibles
const INTERCEPTORS = [CopilotInterceptor, AnthropicInterceptor];

/** Proxy HTTP/HTTPS local qui intercepte les appels aux agents IA connus */
export class ProxyServer {
  private server: http.Server;
  private running = false;

  constructor(
    private readonly port: number,
    private readonly certManager: CertManager,
    private readonly engine: CarbonEngine,
  ) {
    this.server = this.buildServer();
  }

  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.listen(this.port, '127.0.0.1', () => {
        this.running = true;
        resolve();
      });
      this.server.once('error', reject);
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      this.server.close(() => {
        this.running = false;
        resolve();
      });
    });
  }

  isRunning(): boolean {
    return this.running;
  }

  private buildServer(): http.Server {
    const server = http.createServer((req, res) => {
      this.handleHttpRequest(req, res);
    });

    // Gère les tunnels HTTPS via la méthode HTTP CONNECT
    server.on('connect', (req, clientSocket, head) => {
      this.handleConnect(req, clientSocket as net.Socket, head);
    });

    return server;
  }

  /** Relaie une requête HTTP (port 80) en inspectant la réponse si nécessaire */
  private handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    const proxyReq = http.request(
      { hostname: url.hostname, port: url.port || 80, path: url.pathname + url.search, method: req.method, headers: req.headers },
      (proxyRes) => {
        const chunks: Buffer[] = [];
        proxyRes.on('data', (c: Buffer) => chunks.push(c));
        proxyRes.on('end', () => {
          const body = Buffer.concat(chunks).toString();
          this.tryIntercept(url.hostname, url.pathname, body);
          res.writeHead(proxyRes.statusCode ?? 200, proxyRes.headers);
          res.end(body);
        });
      },
    );
    proxyReq.on('error', () => res.end());
    req.pipe(proxyReq);
  }

  /**
   * Gère les tunnels HTTPS (méthode CONNECT).
   * Pour les endpoints connus: interception TLS avec cert dynamique.
   * Pour les autres: tunnel transparent sans inspection.
   */
  private handleConnect(req: http.IncomingMessage, clientSocket: net.Socket, head: Buffer): void {
    const [hostname, portStr] = (req.url ?? ':443').split(':');
    const port = parseInt(portStr ?? '443', 10);

    const interceptor = INTERCEPTORS.find(i => i.matches(hostname));

    if (interceptor) {
      // Interception TLS: génère un cert signé par notre CA pour ce hostname
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');

      const { cert, key } = this.certManager.getCertForHost(hostname);

      // Socket TLS serveur — le client pensera parler directement à l'API
      const tlsSocket = new tls.TLSSocket(clientSocket, { isServer: true, cert, key });

      // Serveur HTTP interne qui lit les requêtes déchiffrées
      const innerServer = http.createServer((innerReq, innerRes) => {
        const chunks: Buffer[] = [];
        const proxyReq = https.request(
          { hostname, port, path: innerReq.url, method: innerReq.method, headers: innerReq.headers },
          (proxyRes) => {
            proxyRes.on('data', (c: Buffer) => chunks.push(c));
            proxyRes.on('end', () => {
              const body = Buffer.concat(chunks).toString();
              this.tryIntercept(hostname, innerReq.url ?? '/', body);
              innerRes.writeHead(proxyRes.statusCode ?? 200, proxyRes.headers);
              innerRes.end(body);
            });
          },
        );
        proxyReq.on('error', () => innerRes.end());
        innerReq.pipe(proxyReq);
      });

      innerServer.emit('connection', tlsSocket);
    } else {
      // Tunnel transparent: passe-plat sans inspection
      const serverSocket = net.connect(port, hostname, () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head.length > 0) { serverSocket.write(head); }
        serverSocket.pipe(clientSocket);
        clientSocket.pipe(serverSocket);
      });
      serverSocket.on('error', () => clientSocket.destroy());
    }
  }

  /** Tente de parser la réponse avec un intercepteur et transmet l'AgentEvent au CarbonEngine */
  private tryIntercept(hostname: string, requestPath: string, body: string): void {
    const interceptor = INTERCEPTORS.find(i => i.matches(hostname));
    if (!interceptor) { return; }

    const event = interceptor.parseResponse(body, requestPath);
    if (event) {
      this.engine.process(event);
    }
  }
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
npm run test:unit -- --spec "src/test/unit/ProxyServer.test.ts"
```

Expected: `9 passing`

- [ ] **Step 7: Run all unit tests**

```bash
npm run test:unit
```

Expected: tous les tests passent (models, CarbonEngine, tokenEstimation, CertManager, ProxyServer).

- [ ] **Step 8: Compile**

```bash
npm run compile
```

Expected: aucune erreur.

- [ ] **Step 9: Commit**

```bash
git add src/proxy/ src/test/unit/ProxyServer.test.ts
git commit -m "feat: implement ProxyServer with HTTPS interception and interceptors"
```

---

### Task 9: Final integration smoke test

**Files:** aucun nouveau fichier

- [ ] **Step 1: Run tous les tests unitaires**

```bash
npm run test:unit
```

Expected: tous les tests passent.

- [ ] **Step 2: Compile finale**

```bash
npm run compile
```

Expected: aucune erreur TypeScript, répertoire `out/` à jour.

- [ ] **Step 3: Smoke test du mode basique (F5)**

Ouvrir le projet dans VS Code et appuyer `F5`. Vérifier :
1. Indicateur `$(pulse) 0.000g CO₂` visible dans la status bar
2. Commande `AI Carbon Tracker: Ouvrir le tableau de bord` accessible (`Ctrl+Shift+P`)
3. Le dashboard s'ouvre avec le layout complet
4. Badge `Mode: Basique ⚠️` visible, bouton "Activer le mode avancé" présent
5. Ouvrir un fichier `.ts` et insérer un bloc de code de plus de 20 caractères d'un coup — un événement doit apparaître dans le tableau
6. Cliquer sur l'événement → modal avec breakdown et avertissement `⚠️ wattsPerToken`

- [ ] **Step 4: Smoke test du mode avancé (optionnel)**

1. Exécuter la commande `AI Carbon Tracker: Configurer le proxy avancé`
2. Cliquer "Continuer"
3. Vérifier que le message de succès indique le chemin du certificat CA
4. Installer le certificat : `certutil -addstore -user Root "<chemin_cert>"`
5. Redémarrer VS Code
6. Vérifier que le badge passe à `Mode: Avancé ✓` après le redémarrage
7. Effectuer une requête Copilot — vérifier que les tokens affichés sont "réels" (sans `~`)

- [ ] **Step 5: Commit final**

```bash
git add .
git commit -m "feat: complete AI Carbon Tracker VS Code extension"
```

# AI Carbon Tracker — Design Spec
**Date :** 2026-04-16
**Statut :** Approuvé

---

## 1. Objectif

Extension Visual Studio Code qui analyse les requêtes faites aux agents IA (GitHub Copilot en priorité, extensible à Claude Code et autres) et estime le bilan carbone du projet. L'estimation est basée sur l'état actuel de la recherche, avec transparence totale sur les hypothèses de calcul.

---

## 2. Architecture générale

L'extension suit une **architecture en couches avec interface `AgentProvider`** (Approche B).

Trois couches indépendantes :
1. **Providers** — chaque agent implémente `AgentProvider` et émet des `AgentEvent` normalisés
2. **Carbon Engine** — reçoit les `AgentEvent`, applique les facteurs d'émission, produit des `CarbonRecord`
3. **Dashboard WebView** — consomme les `CarbonRecord` et affiche les données

Ajouter un nouvel agent = créer un nouveau provider, sans modifier les autres couches.

---

## 3. Structure des fichiers

```
src/
├── extension.ts                  # Point d'entrée VS Code (activate/deactivate)
├── providers/
│   ├── AgentProvider.ts          # Interface commune (contrat)
│   ├── CopilotProvider.ts        # Implémentation Copilot
│   └── ClaudeProvider.ts         # Implémentation future Claude Code
├── proxy/
│   ├── ProxyServer.ts            # Serveur HTTP/HTTPS local (mode avancé)
│   ├── CertManager.ts            # Génération et gestion du certificat auto-signé
│   └── interceptors/
│       ├── CopilotInterceptor.ts
│       └── AnthropicInterceptor.ts
├── carbon/
│   ├── CarbonEngine.ts           # Calcul CO₂ à partir des AgentEvents
│   └── emissionFactors.ts        # Facteurs statiques (tokens → CO₂eq)
├── dashboard/
│   ├── DashboardPanel.ts         # Gestion du WebView (ouvrir, fermer, refresh)
│   └── webview/
│       ├── index.html
│       ├── main.js               # Graphiques via Chart.js
│       └── style.css
└── models/
    └── AgentEvent.ts             # Types normalisés partagés entre couches
```

---

## 4. Modèles de données

### `AgentEvent`
Unité normalisée émise par chaque provider :

```typescript
interface AgentEvent {
  id: string;                      // UUID
  agentId: string;                 // "copilot" | "claude-code" | ...
  timestamp: number;               // ms epoch
  type: "completion" | "chat" | "inline" | "agent-chain";
  tokenCount: number;              // tokens réels (mode avancé) ou estimés (mode basique)
  tokensAreReal: boolean;          // true si extrait du corps de réponse API, false si estimé
  metadata?: Record<string, unknown>; // chainId pour les inter-agents
}
```

Le type `"agent-chain"` couvre les interactions entre agents. Les événements liés partagent un `metadata.chainId`.

### `CarbonRecord`
Résultat du calcul CO₂ pour un événement :

```typescript
interface CarbonRecord {
  eventId: string;
  agentId: string;
  timestamp: number;
  co2Grams: number;
  breakdown: {
    tokenCount: number;
    tokensAreReal: boolean;      // true si tokens réels (mode avancé)
    energyWh: number;            // tokenCount × wattsPerToken
    gridIntensity: number;       // gCO₂/kWh
    gridSource: string;          // "RTE/ADEME 2023"
    formulaNote: string;         // "energyWh × gridIntensity / 1000"
    wattsPerTokenIsEstimated: boolean; // true si wattsPerToken non officiel
  }
}
```

### Facteurs d'émission statiques

```typescript
const EMISSION_FACTORS = {
  "copilot": {
    wattsPerToken: 0.000035,       // estimation (non publiée officiellement)
    gridGCO2PerKWh: 58,            // réseau électrique français, RTE/ADEME 2023
  },
  "claude-code": {
    wattsPerToken: 0.000042,       // estimation (non publiée officiellement)
    gridGCO2PerKWh: 58,
  },
}
```

**Transparence :** `wattsPerToken` est une estimation extrapolée de la littérature sur l'inférence LLM (Bannour et al. 2021, Ligozat et al. 2022). GitHub et Anthropic ne publient pas ces données. Chaque calcul est affiché avec un avertissement explicite.

---

## 5. Collecte des événements

### Mode basique (défaut, zéro setup)

Collecte via les événements VS Code natifs :

- **Complétions inline :** wrapping de `vscode.languages.registerInlineCompletionItemProvider`
- **Insertions Copilot :** `vscode.workspace.onDidChangeTextDocument` — filtre les insertions larges (> 20 caractères en une opération)
- **Chat Copilot :** `vscode.extensions.getExtension('GitHub.copilot-chat')` — écoute les commandes exportées

**Estimation des tokens (mode basique) :**
- `tokensIn` ≈ taille du contexte (fichier ± N lignes autour du curseur)
- `tokensOut` ≈ longueur de la complétion reçue
- Ratio : 1 token ≈ 4 caractères (standard BPE)

**Limitation :** les interactions agent → agent en arrière-plan ne sont pas capturées dans ce mode.

### Mode avancé (opt-in)

Proxy HTTP/HTTPS local intégré à l'extension :

- Démarre automatiquement à l'activation si `aiCarbon.proxyMode: true`
- Écoute sur le port configurable (défaut : `3131`)
- Intercepte les appels vers les endpoints connus (`api.githubcopilot.com`, `api.anthropic.com`)
- Lit les corps de requête/réponse pour extraire les **tokens réels**
- Capture les chaînes d'agents via un `chainId` injecté dans les métadonnées

**Setup unique requis :**
1. Génération d'un certificat auto-signé (`CertManager`)
2. Installation dans le store de certificats Windows
3. Configuration automatique de `http.proxy` dans les settings VS Code

Le wizard de setup est accessible depuis un bouton dans le dashboard. Le mode basique reste actif si le setup n'est pas complété.

### Settings de l'extension

```json
{
  "aiCarbon.proxyMode": false,
  "aiCarbon.proxyPort": 3131,
  "aiCarbon.proxyCertPath": ""
}
```

---

## 6. Dashboard WebView

**Déclenchement :** commande `aiCarbon.openDashboard` (palette de commandes) + indicateur CO₂ dans la status bar.

### Layout

```
┌─────────────────────────────────────────────────┐
│  AI Carbon Tracker              [Mode: Basique ⚠️]│
├─────────────────────────────────────────────────┤
│  Session: 2.3g CO₂eq    Projet: 18.7g CO₂eq     │
├──────────────────┬──────────────────────────────┤
│  Par agent       │  Évolution temporelle         │
│  Copilot  1.8g   │  [graphique ligne / semaine]  │
│  Claude   0.5g   │                               │
├──────────────────┴──────────────────────────────┤
│  Derniers événements                    [détail] │
│  14:32  Copilot completion  ~320 tokens  0.003g  │
│  14:31  Copilot chat        ~850 tokens  0.008g  │
└─────────────────────────────────────────────────┘
```

### Breakdown détaillé (clic sur [détail])

```
Tokens estimés : 320
Énergie        : 320 × 0.000035 = 0.0112 Wh
Intensité CO₂  : 58 gCO₂/kWh (RTE/ADEME 2023)
CO₂            : 0.0112 × 58 / 1000 = 0.00065g
⚠️ wattsPerToken est une estimation — voir sources
```

### Stack technique

- **HTML/CSS/JS vanilla** + **Chart.js** pour les graphiques
- Pas de framework lourd (React, Vue) — performance et simplicité
- Communication WebView ↔ extension via `postMessage`

### Persistance

- `vscode.ExtensionContext.globalState` pour l'historique entre sessions
- Données stockées par projet (basé sur `vscode.workspace.workspaceFolders[0].uri.fsPath`)

---

## 7. Flux de données complet

```
[Événement VS Code / Proxy]
        ↓
[CopilotProvider / ClaudeProvider]
        ↓ AgentEvent
[CarbonEngine]
        ↓ CarbonRecord
[globalState + DashboardPanel]
        ↓ postMessage
[WebView Chart.js]
```

---

## 8. Gestion des erreurs

- Si Copilot n'est pas installé : le provider se désactive silencieusement, message dans le dashboard
- Si le proxy ne peut pas démarrer (port occupé) : fallback automatique vers le mode basique + notification
- Si le certificat est invalide ou expiré : wizard de renouvellement proposé dans le dashboard
- Les erreurs de calcul n'interrompent pas la session — elles sont loggées et affichées dans le dashboard

---

## 9. Sources

- Bannour et al. (2021) — *Evaluating the Carbon Footprint of NLP Methods*
- Ligozat et al. (2022) — *Unifying the discussion on carbon footprint of AI*
- RTE / ADEME (2023) — Intensité carbone du réseau électrique français : 58 gCO₂/kWh
- IEA — Statistiques mondiales sur l'intensité carbone des réseaux électriques

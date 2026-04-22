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
// Instance du serveur proxy (mode avancé, null si mode basique)
let activeProxy: { stop(): Promise<void> } | null = null;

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

  // Met à jour la status bar à chaque nouveau record — l'unsubscribe est libéré à la désactivation
  const unsubscribeStatusBar = engine.onRecord(() => {
    const total = engine.getSessionTotal();
    statusBarItem.text = `$(pulse) ${total.toFixed(3)}g CO₂`;
  });
  context.subscriptions.push({ dispose: unsubscribeStatusBar });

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
  // Arrête le proxy s'il était actif
  activeProxy?.stop().catch(() => undefined);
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

    activeProxy = new ProxyServer(port, certManager, engine);
    await activeProxy.start();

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

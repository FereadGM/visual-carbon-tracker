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

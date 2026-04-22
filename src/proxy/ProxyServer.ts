// src/proxy/ProxyServer.ts — stub, implémenté en Task 8
import { CertManager } from './CertManager';
import { CarbonEngine } from '../carbon/CarbonEngine';
export class ProxyServer {
  constructor(private readonly port: number, private readonly certManager: CertManager, private readonly engine: CarbonEngine) {}
  async start(): Promise<void> { throw new Error('Not implemented'); }
  async stop(): Promise<void> { throw new Error('Not implemented'); }
  isRunning(): boolean { return false; }
}

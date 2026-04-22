// src/proxy/CertManager.ts — stub, implémenté en Task 7
export class CertManager {
  constructor(private readonly storageDir: string) {}
  async ensureCerts(): Promise<void> { throw new Error('Not implemented'); }
  getCertForHost(_hostname: string): { cert: string; key: string } { throw new Error('Not implemented'); }
  getCACertPath(): string { throw new Error('Not implemented'); }
}

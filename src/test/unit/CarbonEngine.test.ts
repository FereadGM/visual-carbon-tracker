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

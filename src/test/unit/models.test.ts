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

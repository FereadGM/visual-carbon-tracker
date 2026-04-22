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

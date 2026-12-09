import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KPAY_SOROBAN_CONTRACT_ID,
  toStroopsBigInt,
  encodeCreateIntentParams,
} from '../frontend/src/services/sorobanEscrowHelper.js';

const SENDER = 'G' + 'A'.repeat(55);
const RECEIVER = 'G' + 'B'.repeat(55);
const TOKEN_SAC = 'C' + 'D'.repeat(55);

test('converts decimal XLM/USDC amounts to exact stroop BigInt', () => {
  assert.equal(toStroopsBigInt('12.5'), 125000000n);
  assert.throws(() => toStroopsBigInt(0), /positive/i);
});

test('encodes KPayContract::create_intent invocation parameters cleanly', () => {
  const spec = encodeCreateIntentParams({
    sender: SENDER,
    receiver: RECEIVER,
    tokenAddress: TOKEN_SAC,
    amount: '25.25',
    conditionType: 'fee',
    conditionValue: 100,
  });
  assert.equal(spec.contractId, KPAY_SOROBAN_CONTRACT_ID);
  assert.equal(spec.method, 'create_intent');
  assert.equal(spec.args.amountStroops, 252500000n);
  assert.equal(spec.args.conditionType, 1);
  assert.equal(spec.args.conditionValue, 100n);
});

import test from 'node:test'; import assert from 'node:assert';
import {toBaseUnits,fromBaseUnits,estimateFee,evaluatePolicy,parseIntent,buildSdkPlan,buildMcpCall,receiptCommitment,DEFAULT_POLICY} from '../lib.mjs';
const R='0x1111111111111111111111111111111111111111';
test('base units 18dec',()=>{assert.equal(toBaseUnits('12.5'),12500000000000000000n);assert.equal(fromBaseUnits(12500000000000000000n),'12.5');});
test('fee bps model',()=>{assert.equal(estimateFee(10000n,{variableRateBps:10}),10n);});
test('parse intent',()=>{const i=parseIntent(`pay 12.5 USDT to ${R} privately`);assert.equal(i.flow,'private_send');assert.equal(i.chainId,56);});
test('policy auto approve small',()=>{const v=evaluatePolicy({chainId:56,token:'USDT',amount:'10',recipient:R,flow:'private_send'});assert.equal(v.verdict,'AUTO_APPROVED');});
test('policy needs approval',()=>{const v=evaluatePolicy({chainId:56,token:'USDT',amount:'40',recipient:R,flow:'private_send'});assert.equal(v.verdict,'NEEDS_HUMAN_APPROVAL');});
test('policy blocks over cap + wrong chain + allowlist',()=>{
  assert.equal(evaluatePolicy({chainId:56,token:'USDT',amount:'999',recipient:R,flow:'private_send'}).allowed,false);
  assert.equal(evaluatePolicy({chainId:1,token:'USDT',amount:'10',recipient:R,flow:'private_send'}).allowed,false);
  assert.equal(evaluatePolicy({chainId:56,token:'USDT',amount:'10',recipient:R,flow:'private_send'},{...DEFAULT_POLICY,allowlist:['0x2222222222222222222222222222222222222222']}).allowed,false);
  assert.equal(evaluatePolicy({chainId:56,token:'USDT',amount:'10',recipient:R,flow:'private_send'},DEFAULT_POLICY,195).allowed,false);});
test('sdk plan exact',()=>{const p=buildSdkPlan({token:'USDT',amount:'10',recipient:R,flow:'private_send'});assert.equal(p.method,'depositAndWithdraw');assert.equal(p.args[0],56);assert.equal(p.amountBase,'10000000000000000000');});
test('mcp call exact',()=>{const c=buildMcpCall({token:'USDC',amount:'5',recipient:R,flow:'private_send'});assert.equal(c.tool,'private_send');assert.equal(c.arguments.chainId,56);});
test('receipt commitment deterministic',async()=>{const i={token:'USDT',amount:'10',recipient:R,flow:'private_send'};assert.equal(await receiptCommitment(i,'AUTO_APPROVED'),await receiptCommitment(i,'AUTO_APPROVED'));assert.equal((await receiptCommitment(i,'X')).length,64);});

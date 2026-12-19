// 404Agent — policy-guarded private payments for AI agents on BNB Chain via Hinkal.
// Pure logic, no keys, no network. Execution is delegated to Hinkal MCP / SDK.
export const BSC_CHAIN_ID = 56;
export const TOKENS = {
  USDT: { symbol:'USDT', address:'0x55d398326f99059fF775485246999027B3197955', decimals:18 },
  USDC: { symbol:'USDC', address:'0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals:18 },
  WBNB: { symbol:'WBNB', address:'0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', decimals:18 },
};
export const FLOWS = ['private_send','deposit','withdraw','private_transfer'];
const ADDR = /^0x[0-9a-fA-F]{40}$/;
export const isAddress = a => typeof a==='string' && ADDR.test(a.trim());
export function toBaseUnits(amount, decimals=18){
  const s=String(amount).trim();
  if(!/^\d+(\.\d+)?$/.test(s)) throw new Error('invalid amount');
  const [w,f='']=s.split('.');
  if(f.length>decimals) throw new Error('too many decimals');
  return BigInt(w)*10n**BigInt(decimals)+BigInt(f.padEnd(decimals,'0')||'0');
}
export function fromBaseUnits(v,decimals=18){
  const b=BigInt(v), d=10n**BigInt(decimals);
  const w=b/d, f=(b%d).toString().padStart(decimals,'0').replace(/0+$/,'');
  return f?`${w}.${f}`:`${w}`;
}
// Hinkal relayer fee model (docs FAQ): flatFee + amount*variableRate/10000, rate in bps.
export function estimateFee(amountBase, {flatFeeBase=0n, variableRateBps=10}={}){
  const amt=BigInt(amountBase);
  return BigInt(flatFeeBase) + (amt*BigInt(variableRateBps))/10000n;
}
export const DEFAULT_POLICY = Object.freeze({
  chainId: BSC_CHAIN_ID, allowedTokens:['USDT','USDC'],
  perTxCapUsd: 50, dailyCapUsd: 200, allowlist:[], // empty = any valid address, still capped
  requireApprovalAboveUsd: 25, dryRunDefault: true,
});
export function evaluatePolicy(intent, policy=DEFAULT_POLICY, spentTodayUsd=0){
  const reasons=[];
  if(intent.chainId!==policy.chainId) reasons.push(`chain ${intent.chainId} != policy ${policy.chainId} (BSC only)`);
  if(!policy.allowedTokens.includes(intent.token)) reasons.push(`token ${intent.token} not allowed`);
  if(!FLOWS.includes(intent.flow)) reasons.push(`flow ${intent.flow} not allowed`);
  if(!isAddress(intent.recipient)) reasons.push('recipient is not a valid EVM address');
  const amt=Number(intent.amount);
  if(!(amt>0)) reasons.push('amount must be > 0');
  if(amt>policy.perTxCapUsd) reasons.push(`amount ${amt} > per-tx cap ${policy.perTxCapUsd}`);
  if(spentTodayUsd+amt>policy.dailyCapUsd) reasons.push(`daily cap exceeded (${spentTodayUsd}+${amt} > ${policy.dailyCapUsd})`);
  if(policy.allowlist.length && !policy.allowlist.map(a=>a.toLowerCase()).includes(String(intent.recipient).toLowerCase()))
    reasons.push('recipient not in allowlist');
  const needsApproval = amt>policy.requireApprovalAboveUsd;
  return { allowed: reasons.length===0, reasons, needsApproval,
           verdict: reasons.length? 'BLOCKED' : needsApproval? 'NEEDS_HUMAN_APPROVAL':'AUTO_APPROVED' };
}
// Parse a natural-language agent instruction, e.g. "pay 12.5 USDT to 0xabc... privately"
export function parseIntent(text){
  const t=String(text);
  const amt=t.match(/(\d+(?:\.\d+)?)\s*(USDT|USDC|WBNB|BNB)\b/i);
  const addr=t.match(/0x[0-9a-fA-F]{40}/);
  if(!amt||!addr) throw new Error('could not parse amount/token/recipient');
  let token=amt[2].toUpperCase(); if(token==='BNB') token='WBNB';
  const flow=/shield|deposit/i.test(t)?'deposit':/withdraw|unshield/i.test(t)?'withdraw':'private_send';
  return { chainId:BSC_CHAIN_ID, token, amount:amt[1], recipient:addr[0], flow };
}
// Exact Hinkal SDK (@hinkal/common) call plan — depositAndWithdraw = public→public private send.
export function buildSdkPlan(intent){
  const tok=TOKENS[intent.token]; if(!tok) throw new Error('unknown token');
  const base=toBaseUnits(intent.amount, tok.decimals);
  const fee=estimateFee(base);
  const calls={
    private_send:{ method:'depositAndWithdraw', args:[BSC_CHAIN_ID, tok.address, [base.toString()], [intent.recipient]] },
    deposit:{ method:'deposit', args:[BSC_CHAIN_ID, [tok.address], [base.toString()]] },
    withdraw:{ method:'withdraw', args:[BSC_CHAIN_ID, [tok.address], [base.toString()], intent.recipient] },
    private_transfer:{ method:'transfer', args:[BSC_CHAIN_ID, [tok.address], [base.toString()], intent.recipient] },
  };
  return { sdk:'@hinkal/common', init:"prepareEthersHinkal(signer) // or prepareWagmiHinkal",
           ...calls[intent.flow], amountBase:base.toString(), estFeeBase:fee.toString(),
           estFeeFormatted:fromBaseUnits(fee,tok.decimals), token:tok };
}
// Exact Hinkal MCP tool call an agent would make after policy approval.
export function buildMcpCall(intent){
  const tok=TOKENS[intent.token];
  const map={
    private_send:{tool:'private_send',arguments:{chainId:BSC_CHAIN_ID,tokenAddress:tok.address,recipients:[{address:intent.recipient,amount:String(intent.amount)}]}},
    deposit:{tool:'deposit',arguments:{chainId:BSC_CHAIN_ID,tokenAddress:tok.address,amount:String(intent.amount)}},
    withdraw:{tool:'withdraw',arguments:{chainId:BSC_CHAIN_ID,tokenAddress:tok.address,amount:String(intent.amount),toAddress:intent.recipient}},
    private_transfer:{tool:'private_transfer',arguments:{chainId:BSC_CHAIN_ID,tokenAddress:tok.address,amount:String(intent.amount),recipient:intent.recipient}},
  };
  return map[intent.flow];
}
export function mcpConfig(){
  return { mcpServers:{ hinkal:{ command:'npx', args:['-y','@hinkal/mcp'] } },
           note:'npm i -g @hinkal/mcp ; custodial wallet created server-side on first use, starts empty — fund only the policy daily cap.' };
}
export async function receiptCommitment(intent, verdict){
  const payload=JSON.stringify({app:'404Agent',chainId:BSC_CHAIN_ID,token:intent.token,amount:String(intent.amount),
    recipient:intent.recipient.toLowerCase(),flow:intent.flow,verdict});
  const buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

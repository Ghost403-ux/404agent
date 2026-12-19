# 404Agent — Private Payments for AI Agents on BNB Chain

Policy-guarded private payments for AI agents, built on **Hinkal** (MCP + SDK) for the BNB Privacy Hackathon Hinkal track ($2,500).

Agents leak their spend graph on-chain. 404Agent puts a policy engine in front of Hinkal private transactions on BSC (chain 56): the agent proposes an intent, policy decides (caps, allowlist, human approval), Hinkal executes privately — no public link between agent wallet and recipient.

## Run
```bash
npm test          # 9/9
python3 -m http.server 8000   # open index.html, dry-run demo
```
## Execute for real (not in demo)
- MCP: `npm i -g @hinkal/mcp` — custodial agent wallet created server-side, starts empty. Fund only the daily cap.
- SDK: `npm i @hinkal/common` → `prepareEthersHinkal(signer)` → `depositAndWithdraw(56, token, [amount], [recipient])`.
## Honest limits
Deposit leg public; sender↔recipient link/amount/history shielded. MCP wallet custodial — caps are the mitigation. Demo dry-run only, no wallet, no broadcast.
Built by Ghost404, Indonesia.

# RESEARCH — Hinkal (verified 20 Dec 2026)
- 4 paths: API (enclave REST, own wallet), SDK (@hinkal/common v0.4.2, prepareEthers/WagmiHinkal, deposit/withdraw/transfer/depositAndWithdraw(chainId,token,[amt],[recipients])), WaaS (custodial org wallets, Ed25519 X-Stamp), MCP (@hinkal/mcp v0.0.8, custodial wallet server-side, tools deposit/withdraw/private_send/private_transfer/get_all_balances).
- BSC supported; private-send ~7s BNB Chain; flows public→private/private→private/private→public/public→public.
- Relayer fee: flatFee + amount*variableRate/10000 (bps), on top.
- Nullifying/viewing key: read-only balances, cannot spend.
- Sources: hinkal.io/docs/choose-your-integration-comparison, docs.hinkal.io FAQ, socket.dev @hinkal/common README, npm view versions.
- Gate: real execution needs funded wallet (MCP custodial or own signer) — no spend in this build; demo dry-run with exact calls.

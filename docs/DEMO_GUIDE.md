# Classroom demo
1. Follow README.md. Sign in as admin with CampusDemo1! (or the password exported before initial seed).
2. Open Campus project award. Expand draft settings to edit three candidate names, voting times (UTC), and the roster of student01 through student10. Alternatively create a new election.
3. Select Mở bầu cử. Sign out and log in as student01 with the same demo password.
4. Open the election, select a candidate and confirm. Compare the displayed receipt with the ballot event. Repeat voting to see rejection.
5. As admin close, begin tallying and publish. Sign out. Compare public event choices and totals. Each Ballot event indexes the election-scoped signer and carries a zero-based candidate number.
6. Independently inspect a displayed hash in WSL using:
```bash
curl -s http://127.0.0.1:8545 -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_getTransactionReceipt","params":["REPLACE_WITH_HASH"]}'
```
Run npm test with both services running. Run npx playwright install --with-deps chromium followed by npm run test:browser for the UI. Tests create elections and advance the development chain clock. Use a fresh demo for a presentation.

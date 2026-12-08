# Verified implementation
Public and Anonymous Voting run from creation through mined ballots, closure and publication on local Hardhat. Secret Voting is now available as an experimental local-demo protocol. See the verified update below.
- Production frontend build passed.
- Contract and HTTP regression suite: 12 passed, zero failed or skipped.
- Chromium: public and anonymous workflows passed including mobile width check. Anonymous browser test rejects changed choice, changed preparation prefix, invalid credential signature and duplicate submission; confirms omission of Cookie, Referer and Authorization headers.
- Concurrent issuance: distinct requests returned 200 and 409, identical retry recovered the response, ineligible request returned 403.
- Representative ballot gas from mined receipts: Public 83,119; Anonymous 2,050,244. These are single measurements on local Hardhat.
- Anonymous ballot observed at block 62: 0xa4bacecaf1c00f55e711164204243c80602b948e964bc6b2946638f45f2188b4.
- Public baseline checkpoint dac64c4; anonymous implementation checkpoint 3c67c0a.

## Verified update on 2026-12-08

Secret Voting now implements browser-side exponential ElGamal on BN254 using @noble/curves 1.2.0. SecretElection verifies disjunctive Chaum-Pedersen binary proofs, a one-hot sum proof, anonymous RSA-PSS credentials and ciphertext authorization. Accepted ciphertext vectors are accumulated on-chain. Aggregate decryption is checked with Chaum-Pedersen proofs before finalization.

- npm run build passed.
- npm test passed 31 tests with zero failures or skips.
- Browser workflows for anonymous and secret modes passed, including malformed requests, duplicate ballots, session-free submission and mobile width 390.
- A separate student02 browser check selected a candidate in the active secret demo on desktop and mobile.
- Secret browser ballot gas was 2,469,065 for two candidates in this run.
- Negative contract tests cover zero selections, multiple selections, nonbinary plaintext, malformed curve points, invalid proofs, modified ciphertext, wrong credentials, replay, duplicate voting, early tally, wrong tally, unverified finalization and immutable finalized results. Empty elections finalize with a verified zero tally.

The secret protocol integration has not received an independent cryptographic audit. One authority retains the decryption secret in the local SQLite database and can decrypt individual ballots or obtain early results. The demo makes no secrecy guarantee against that authority. Protect and back up the database together with chain state. Public and anonymous elections deployed before this update continue using their existing ABIs.
# Verified implementation
Public and Anonymous Voting run from creation through mined ballots, closure and publication on local Hardhat. Secret Voting remains unavailable. A binary election would still require an encryption validity proof and verifiable aggregate decryption; neither verifier has been integrated.
- Production frontend build passed.
- Contract and HTTP regression suite: 12 passed, zero failed or skipped.
- Chromium: public and anonymous workflows passed including mobile width check. Anonymous browser test rejects changed choice, changed preparation prefix, invalid credential signature and duplicate submission; confirms omission of Cookie, Referer and Authorization headers.
- Concurrent issuance: distinct requests returned 200 and 409, identical retry recovered the response, ineligible request returned 403.
- Representative ballot gas from mined receipts: Public 83,119; Anonymous 2,050,244. These are single measurements on local Hardhat.
- Anonymous ballot observed at block 62: 0xa4bacecaf1c00f55e711164204243c80602b948e964bc6b2946638f45f2188b4.
- Public baseline checkpoint dac64c4; anonymous implementation checkpoint 3c67c0a.

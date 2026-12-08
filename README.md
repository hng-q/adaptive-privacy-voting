# Adaptive Privacy Voting System
Run from the repository root in Ubuntu WSL2 with Node 22.23.3 and npm 10.
In terminal 1 run:
```bash
npm ci
npm run build
npm run chain
```
In terminal 2 run `npm start`. Open http://localhost:3000. The API compiles Solidity with the locked solc version and deploys a draft election on first startup. Use the same running node when restarting the API. Hardhat loses its state when stopped. To start an independent demo after stopping both processes, archive the existing SQLite file under a unique filename before restarting.
See docs/DEMO_GUIDE.md for accounts and tests.

Public, Anonymous and experimental Secret Voting are available. Secret Voting uses browser-side homomorphic encryption and on-chain ballot and tally proof checks. The single key holder can decrypt individual ballots. This integration has not been independently audited. For a fresh paired chain/database demo, stop both services and run `bash scripts/reset-demo.sh` before restarting them. See [the four-minute guide](docs/DEMO_GUIDE.md) and [Vietnamese presentation summary](docs/PRESENTATION_SUMMARY.md).

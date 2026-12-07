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

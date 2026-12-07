# Public voting architecture
```mermaid
flowchart LR
  V[Student or administrator] --> UI[React UI]
  A[Public auditor] --> UI
  UI --> API[Express API]
  API --> DB[(SQLite accounts and drafts)]
  API --> ID[Election-scoped signer]
  ID --> R[Relayer]
  R --> E[PublicElection contract]
  API --> E
  E --> L[Ballot and transition logs]
  L --> UI
```
Each election has its own address. Draft settings are editable in SQLite. Activation commits candidate order, eligible signer addresses and time bounds in one transaction. The server serializes writes and waits for a mined receipt. Contract counters and event logs provide results. The state machine advances Draft → Active → Closed → Tallying → Finalized. The admin may close early. After the deadline the contract stops accepting votes even before manual closure.
Future modes require separate verifier contracts and client ballot flows. The mode selector disables both, and the creation API accepts only public. Anonymous submission will require a separate unauthenticated endpoint.

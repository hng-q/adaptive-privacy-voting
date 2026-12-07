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
Public and Anonymous use separate contract deployments. Only Secret remains unavailable.

## Implemented anonymous path
The selector now enables Public and Anonymous. Secret remains disabled. The identity and relay routes share one process on loopback. SQLite holds roster, issuer key per contract, and one blinded request/response per eligible account. Unblinded serial, ballot and ephemeral signing key are absent from the issuance table. The browser retains retry state in sessionStorage. Logout clears local credentials.
```mermaid
sequenceDiagram
 participant V as Student browser
 participant I as Identity API
 participant R as Relayer
 participant C as PublicElection
 V->>I: Authenticated choice
 I->>R: Election-scoped custodial signature
 R->>C: Vote and pay gas
 C-->>V: Confirmed count and event via API
```
```mermaid
sequenceDiagram
 participant B as Browser
 participant I as Identity API
 participant R as Anonymous relay
 participant A as AnonymousElection
 B->>I: Authenticated blinded credential request
 I-->>B: Blind signature from election issuer
 B->>B: Unblind and sign choice with ephemeral key
 B->>R: Credential and ballot without session or referrer
 R->>A: Submit and pay gas
 A->>A: Verify PSS and ballot signature, spend serial and count
 A-->>B: Mined receipt via relay
```

# PROJECT: Adaptive Privacy Blockchain Voting System

## 1. Role and objective

Act as a senior full-stack blockchain engineer with expertise in applied cryptography, Solidity, Ethereum, secure software architecture, and modern web development.

Design and implement a working MVP of a modular, privacy-preserving blockchain voting platform.

This project is a university final-term assignment for a Practical Blockchain course. It should demonstrate meaningful blockchain integration, practical usability, modular architecture, and improvements over conventional smart-contract voting.

This is not a production-grade national election system or a cryptographic research project.

Prioritize:

- A working end-to-end application.
- Correctness and security.
- Real blockchain integration.
- Maintainable and modular architecture.
- Practical implementation speed.
- Clear documentation.
- Reproducible testing.
- A professional user interface.

Do not unnecessarily overengineer the system.

## 2. Project concept

Project name:

Adaptive Privacy Voting System (APVS)

The platform supports multiple elections with configurable privacy modes.

Different elections may require different levels of privacy.

Example use cases:

- Public voting for selecting an event date.
- Anonymous voting for student feedback.
- Secret ballot voting for electing student representatives.

The main contribution is combining configurable privacy, modular voting protocols, walletless participation, identity–ballot separation, and blockchain-based verification into one application.

Do not claim that these techniques are globally novel.

## 3. Development environment

The development environment is Windows with Ubuntu WSL2.

Prefer a development workflow that works reliably inside Ubuntu WSL2.

Use the following stack unless there is a strong technical reason to change it:

- Frontend: Next.js, React, TypeScript.
- Styling: Tailwind CSS.
- Backend: Node.js, TypeScript.
- Database: PostgreSQL or SQLite for a lightweight MVP.
- Smart contracts: Solidity.
- Blockchain development: Hardhat.
- Blockchain integration: Ethers.js v6 or Viem.
- Local blockchain: Hardhat Network.
- Deployment target: EVM-compatible blockchain.
- Cryptography: established and maintained libraries.

Use a monorepo structure.

Do not introduce unnecessary microservices, Kubernetes, message brokers, or distributed infrastructure.

Before selecting cryptographic libraries, verify their actual APIs, maintenance status, browser compatibility, and Solidity verification feasibility.

Do not invent library APIs.

## 4. User roles

### Administrator

The administrator can:

- Log in.
- Create elections.
- Add candidates.
- Configure eligible voters.
- Select the election privacy mode.
- Configure start and end times.
- Start and close elections.
- Monitor participation.
- Publish results according to the selected protocol.

The administrator must not be able to modify election rules, candidates, eligibility configuration, or privacy mode after the election starts.

### Voter

The voter can:

- Log in using a simulated student account.
- View eligible elections.
- View candidate information.
- Obtain voting authorization.
- Cast a vote.
- Check whether the ballot was recorded.
- View published results.

Voters should not need MetaMask, personal blockchain wallets, or cryptocurrency.

### Public Auditor

The auditor can:

- View public election information.
- Inspect blockchain transaction references.
- Inspect accepted ballot records.
- Verify published results according to the election protocol.
- Inspect election configuration and lifecycle events.

Do not expose private voter information through the auditor interface.

## 5. Election lifecycle

Implement an explicit election state machine:

DRAFT → ACTIVE → CLOSED → TALLYING → FINALIZED

Requirements:

- Election configuration is mutable only during DRAFT.
- Ballots are accepted only during ACTIVE and within the configured voting period.
- No ballots are accepted after the election closes.
- Results are finalized only according to the selected voting protocol.
- Finalized results cannot be modified.
- Each election has a unique identifier.
- Prevent replay attacks across elections.
- Emit appropriate blockchain events for important state transitions.

## 6. Configurable privacy modes

Implement the following modes incrementally.

### Mode A: Public Voting

Purpose:

Provide a simple baseline for comparison.

Features:

- Eligible voters only.
- One voter, one vote.
- Public ballot choices.
- On-chain vote counting.
- Public results.
- Relayer-supported walletless voting.

Because transactions are submitted by a relayer, do not use msg.sender as the voter identity.

Use an appropriate election-scoped authorization mechanism.

The smart contract must independently validate voting authorization and prevent duplicate votes.

Do not rely exclusively on frontend or backend checks.

### Mode B: Anonymous Voting

Purpose:

Separate real-world voter identity from the submitted ballot.

Use:

- Blind Signature.
- Election-scoped anonymous credential.
- Unique serial number.
- Relayer.

Credential issuance flow:

1. The voter authenticates with the Identity Service.
2. The client generates a cryptographically secure random credential serial number.
3. The client constructs an election-scoped credential message.
4. The client blinds the credential message.
5. The Identity Service verifies eligibility and checks whether a credential has already been issued.
6. The Identity Service signs the blinded message.
7. The client unblinds the signature.
8. The client obtains a valid anonymous voting credential.

Voting flow:

1. The voter selects a candidate.
2. The client submits the credential, signature, and ballot through the Relayer.
3. The smart contract verifies the authorization.
4. The smart contract verifies that the credential has not already been used.
5. The smart contract records the ballot and marks the credential as spent.

Security requirements:

- Never store a mapping between student identity and unblinded credential serial number.
- Credential issuance must be atomic and resistant to concurrent duplicate requests.
- Bind credentials to the intended election and protocol.
- Prevent cross-election and cross-contract replay.
- Use secure randomness.
- Use an established blind-signature construction.
- Do not use textbook RSA or custom insecure cryptographic primitives.
- Do not silently replace blind-signature verification with a trusted backend approval.

Protect submitted ballots against unauthorized modification, credential theft, and transaction front-running. Design a cryptographic binding between the voting authorization and the intended ballot.

If additional mechanisms are necessary, explain and implement them.

The Identity Service should not be able to directly link an unblinded credential to its issuance transcript under the assumptions of the selected blind-signature protocol.

Document remaining metadata-correlation risks.

### Mode C: Secret Ballot Voting

Purpose:

Protect both voter identity and individual ballot contents.

Use:

- Anonymous voting authorization from Mode B.
- Homomorphic Encryption.
- Cryptographic ballot validity proof.
- Verifiable tallying.
- Relayer.

The initial MVP supports single-choice elections with multiple candidates.

Represent a ballot as a one-hot vector.

For three candidates:

- Candidate A: [1, 0, 0]
- Candidate B: [0, 1, 0]
- Candidate C: [0, 0, 1]

Encrypt the ballot on the client side.

A valid ballot must satisfy:

- Every plaintext component is either 0 or 1.
- The sum of all plaintext components equals 1.
- The ciphertext is correctly formed under the election public key.

The ballot validity proof must be cryptographically bound to the submitted ciphertext, election configuration, and relevant public inputs.

Reject malformed or invalid encrypted ballots.

Do not treat frontend validation as a cryptographic proof.

Use homomorphic aggregation to calculate an encrypted tally.

After the election closes, decrypt the aggregate tally.

Provide a mechanism to verify that the published result corresponds to the accepted encrypted ballots and the correct decryption.

Investigate established approaches such as exponential ElGamal with suitable zero-knowledge proofs or another practical, well-supported homomorphic voting construction.

Do not assume that Paillier, ElGamal, or arbitrary encryption schemes can be efficiently verified on Ethereum without investigation.

Choose the implementation based on correctness, available libraries, proof compatibility, and EVM verification cost.

Do not implement a fake proof verifier.

Do not return true unconditionally from any verification function.

If full cryptographic verification cannot be implemented safely within the MVP scope:

- Keep Secret Ballot Voting explicitly marked as experimental or unavailable.
- Document the exact technical blocker.
- Preserve a working Public and Anonymous Voting application.
- Do not silently weaken the security model.

## 7. Threat model and trust assumptions

Explicitly document the following actors:

- Honest voter.
- Malicious voter.
- Election administrator.
- Identity Service.
- Relayer.
- Tallying Authority.
- Blockchain observer.

Address at least:

- Unauthorized voting.
- Duplicate voting.
- Duplicate credential issuance.
- Invalid signatures.
- Invalid encrypted ballots.
- Cross-election replay.
- Ballot modification.
- Transaction front-running.
- Credential theft.
- Metadata correlation.
- Incorrect tally publication.
- Administrator privilege abuse.

For the initial MVP, threshold decryption is optional and should not block development.

A single Tallying Authority may hold the decryption key.

However, explicitly document that the key holder may be able to decrypt individual ballots and obtain early results.

Do not claim that the MVP guarantees ballot secrecy or fairness against the key holder.

Also document that:

- Blind signatures do not automatically prevent a malicious issuer from creating unauthorized credentials.
- Walletless voting does not automatically guarantee anonymity.
- Relayers can observe network metadata.
- Blockchain does not guarantee that a compromised frontend correctly encrypts the user's intended vote.
- The MVP does not guarantee coercion resistance or receipt-freeness.

## 8. System architecture

Design the system with the following logical modules.

### Presentation Layer

- Admin Dashboard.
- Voter Interface.
- Public Auditor Interface.

### Identity Service

- Authentication.
- Voter eligibility.
- Credential issuance.
- Issuance status tracking.

### Client-side Cryptographic Layer

- Secure random generation.
- Credential blinding.
- Signature unblinding.
- Credential management.
- Ballot encryption.
- Ballot proof generation.

Sensitive cryptographic operations must happen on the client where required by the protocol.

### Relayer Service

- Accept authorized voting requests.
- Submit blockchain transactions.
- Manage transaction status.
- Return transaction hashes.
- Handle transaction failures.

The relayer should not require the voter's authenticated identity for anonymous ballot submission.

Do not log sensitive ballot information, credentials, secrets, authentication identifiers, or unnecessary identifying metadata.

### Blockchain Layer

Suggested components:

- ElectionFactory or ElectionManager.
- PublicVoting module.
- AnonymousVoting module.
- SecretVoting module.
- CredentialVerifier.
- BallotVerifier.
- SpentCredentialRegistry.
- TallyVerification module.

These are suggested logical components, not a requirement to create a separate contract for every component.

Prefer a simple and maintainable Solidity architecture.

Avoid unnecessary upgradeable proxies and complex contract inheritance.

The selected voting protocol must be fixed before an election becomes active.

## 9. Data storage

Store off-chain:

- User accounts.
- Student identifiers.
- Authentication information.
- Election metadata.
- Candidate descriptions.
- Credential issuance status.
- Non-sensitive application information.

Store on-chain, where appropriate:

- Election identifiers.
- Election configuration or commitments to configuration.
- Election lifecycle state.
- Privacy mode.
- Accepted ballots or encrypted ballots.
- Spent credential identifiers.
- Verification information.
- Finalized results.
- Relevant events.

Do not store personal student information, plaintext secret ballots, private keys, or cryptographic secrets on-chain.

Do not store unblinded credential identifiers alongside student identities in the database.

## 10. Frontend requirements

Create a professional and usable web application.

Design theme:

- Minimalism.
- Professional academic/institutional appearance.
- Light background.
- Dark navy typography.
- Subtle blue accent.
- Clean tables and forms.
- Consistent spacing.
- Responsive layout.
- Vietnamese-compatible font such as Be Vietnam Pro or Inter.

Avoid:

- Decorative blockchain graphics.
- Excessive gradients.
- Excessive animations.
- Unnecessary dashboard widgets.
- Fake statistics.

Use Vietnamese for user-facing interface labels where appropriate.

Required pages:

- Landing page.
- Login page.
- Election list.
- Election details.
- Voting page.
- Voting confirmation page.
- Results page.
- Admin dashboard.
- Election creation page.
- Candidate management page.
- Eligible voter management page.
- Public auditor page.

Election creation must include a privacy-mode selector.

For each privacy mode, clearly explain:

- What information is public.
- What information is protected.
- Who must be trusted.
- Whether results are visible before the election closes.

Display actual blockchain transaction hashes and confirmation states.

Do not simulate blockchain transactions using fake data.

## 11. Implementation phases

Implement incrementally.

### Phase 0: Technical investigation

Before writing the complete application:

- Inspect the existing repository.
- Check installed development tools.
- Identify existing files that should be preserved.
- Evaluate blind-signature implementation options.
- Evaluate EVM signature verification feasibility.
- Evaluate homomorphic encryption and ballot proof options.
- Identify technical blockers.
- Produce a concise implementation plan.

Create a technical decision document.

Do not spend excessive time researching unrelated protocols.

### Phase 1: Working foundation

Implement:

- Monorepo setup.
- Local blockchain.
- Smart contract deployment.
- Database.
- Simulated student authentication.
- Admin election management.
- Candidate management.
- Eligible voter management.
- Public Voting.
- Relayer.
- Results page.
- Blockchain transaction verification.

Phase 1 must be fully functional before proceeding.

### Phase 2: Anonymous Voting

Implement:

- Client-side credential generation.
- Blind-signature issuance.
- Signature unblinding.
- Credential verification.
- Duplicate issuance prevention.
- Spent credential tracking.
- Anonymous relayer submission.
- Anonymous election mode.

Add tests and verify the complete voting flow.

### Phase 3: Secret Ballot Voting

Implement:

- Election encryption keys.
- Client-side ballot encryption.
- Cryptographic ballot validity proofs.
- Proof verification.
- Encrypted ballot recording.
- Homomorphic aggregation.
- Aggregate decryption.
- Tally verification.
- Secret election mode.

Proceed only after validating the selected cryptographic construction.

Do not compromise security merely to mark the feature as complete.

### Phase 4: Integration and presentation readiness

- Improve the UI.
- Add seed data.
- Add demo accounts.
- Add example elections.
- Improve error handling.
- Run end-to-end tests.
- Document security assumptions.
- Prepare a reproducible demo.

Threshold decryption is a future extension unless the previous phases are complete and sufficient time remains.

## 12. Testing requirements

Implement automated tests for:

### Core election logic

- Election creation.
- Candidate configuration.
- Election activation.
- Unauthorized voting rejection.
- Duplicate voting rejection.
- Voting before the start time.
- Voting after the end time.
- Election configuration modification after activation.
- Result modification after finalization.

### Anonymous voting

- Successful credential issuance.
- Duplicate credential issuance.
- Concurrent credential issuance requests.
- Valid blind-signature verification.
- Invalid signature rejection.
- Duplicate serial number rejection.
- Cross-election replay rejection.
- Modified ballot rejection.
- Unauthorized credential use.
- Absence of identity-to-credential mappings.

### Secret voting

- Valid encrypted ballot acceptance.
- Malformed ciphertext rejection.
- Invalid ballot proof rejection.
- Rejection of ballots encrypting values other than 0 or 1.
- Rejection of ballots containing multiple selected candidates.
- Proof replay rejection.
- Correct encrypted aggregation.
- Correct aggregate decryption.
- Incorrect tally rejection.

### Integration

- Frontend to backend communication.
- Backend to blockchain communication.
- Relayer transaction submission.
- Transaction confirmation.
- Complete admin-to-voter-to-results workflow.

Do not fabricate test results.

Report actual passed, failed, and skipped tests.

## 13. Demo scenario

Seed the system with:

- One administrator.
- Ten simulated student accounts.
- Three candidates.
- One Public Voting election.
- One Anonymous Voting election.
- One Secret Ballot election if implemented.

The demo should allow the presenter to:

1. Log in as an administrator.
2. Create an election.
3. Select a privacy mode.
4. Add candidates.
5. Configure eligible voters.
6. Activate the election.
7. Log in as a voter.
8. Obtain voting authorization.
9. Cast a ballot without MetaMask.
10. View the actual blockchain transaction.
11. Attempt to vote twice and observe rejection.
12. Close the election.
13. Finalize and verify results.

Provide clear instructions for reproducing the demo.

## 14. Documentation requirements

Create:

- README.md
- docs/ARCHITECTURE.md
- docs/THREAT_MODEL.md
- docs/CRYPTOGRAPHIC_DESIGN.md
- docs/TECHNICAL_DECISIONS.md
- docs/IMPLEMENTATION_STATUS.md
- docs/DEMO_GUIDE.md

The documentation should include:

- System architecture diagrams using Mermaid.
- Election lifecycle.
- Data flow diagrams.
- On-chain versus off-chain responsibilities.
- Credential issuance flow.
- Voting flow for each privacy mode.
- Cryptographic protocol explanations.
- Trust assumptions.
- Known limitations.
- Actual implementation status.
- Instructions for local development.
- Instructions for deployment.
- Test results.

Include references to the official documentation or specifications of the cryptographic constructions and libraries used.

## 15. Coding and execution instructions

You are expected to implement the application, not merely produce a conceptual architecture or code snippets.

Work directly in the repository.

Before modifying existing files, inspect the repository and preserve unrelated user work.

Do not delete existing files or overwrite unrelated changes.

Follow these rules:

- Keep the implementation simple.
- Prefer established libraries.
- Use TypeScript where appropriate.
- Use environment variables for secrets.
- Provide an .env.example file.
- Never commit real private keys.
- Use local development keys only in development environments.
- Use reproducible dependency versions.
- Add meaningful error handling.
- Run tests after each implementation phase.
- Fix implementation errors before moving forward.
- Avoid placeholder cryptographic implementations.
- Avoid fake blockchain integrations.
- Avoid unnecessary infrastructure.

When a technical decision is low-risk and reversible, make a reasonable choice and document it.

When a decision changes the security model or requires weakening a stated security property, explicitly identify the issue instead of silently proceeding.

Prioritize completing Phase 1 and Phase 2 quickly.

Treat Phase 3 as an advanced implementation milestone.

Do not deploy to a public network or spend real funds without explicit authorization.

## 16. Acceptance criteria

The minimum successful MVP must demonstrate:

- A working web application.
- Administrator election management.
- Real deployed local smart contracts.
- Public Voting.
- Anonymous Voting using an actual cryptographic authorization mechanism.
- Walletless voting through a relayer.
- Duplicate voting prevention enforced by smart contracts.
- Blockchain transaction inspection.
- Election lifecycle enforcement.
- Automated tests.
- Reproducible local setup.

The advanced MVP additionally demonstrates:

- Secret Ballot Voting.
- Client-side homomorphic encryption.
- Cryptographic ballot validity verification.
- Verifiable encrypted tallying.

Only advertise features that have actually been implemented and tested.

## 17. Start now

Begin by inspecting the repository and development environment.

Then:

1. Produce a concise technical plan.
2. Identify cryptographic feasibility and potential blockers.
3. Select practical libraries and architecture.
4. Implement Phase 1.
5. Run and fix tests.
6. Implement Phase 2.
7. Run and fix tests.
8. Investigate and implement Phase 3 if technically feasible.
9. Complete documentation and demo preparation.

Do not stop after writing the plan.

Continue with implementation unless a genuine blocker requires user input.

At the end, provide:

- What was implemented.
- How to run the application.
- How to run the tests.
- Actual test results.
- Important architectural decisions.
- Security assumptions.
- Known limitations.
- Remaining work.
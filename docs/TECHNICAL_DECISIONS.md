# Technical investigation
Repository inspection found a specification and documentation skeleton. Ubuntu WSL2 had Node 22.23.3, npm 10.9.9 and registry access.
Implementation sequence: validate contract and lifecycle, add SQLite and authentication, connect the relayer, expose voter/admin/auditor views, exercise contract/API/browser paths.
The UI uses a React/Vite static build and the API serves it from one origin. This avoids a second application server, reverse proxy and cross-origin cookie configuration for the local demo. The implementation uses JavaScript modules and CSS. Node's built-in SQLite driver avoids native addon installation. Use solc-js pinned locally for offline compilation after dependency installation.
A contract per election isolates spent sets and freezes the protocol by construction. Avoid adding unused protocol interfaces until Phase 2 selects an independently verifiable scheme. See CRYPTOGRAPHIC_DESIGN.md for research gates.

# Security policy

## Status

TensorFoundry has no deployed service and no released software. This policy covers the repository now and the product once it exists.

## Reporting a vulnerability

Do not open a public issue that contains exploit details or personal data.

Use **Security → Report a vulnerability** on the GitHub repository. This needs GitHub private vulnerability reporting, which the owner must enable; it was disabled when this file was written (2026-12-15). If the button is missing, open a public issue that says only "security contact requested".

There is no bounty program and no guaranteed response time yet. Response targets will be set before the first public release.

## Rules for contributors

- Never commit credentials, tokens, student records or exported pilot data.
- Learner Python never runs inside the API process. See the [coding sandbox specification](docs/planning/12-CODING-SANDBOX.md).
- Text from learners, retrieved documents and language models is untrusted input.
- Identity, cohort membership and permissions are decided on the server.

The threat model is in [Security and privacy](docs/planning/16-SECURITY-AND-PRIVACY.md).

# AGENTS.md

## Feature work is tracked in a GitHub project

- Before starting, say whether you think the work is a feature (more than one
  pull request, or more than one repository) and get the user's answer. Do
  not classify it yourself.
- For a feature, create a private project in the `appbox-co` organisation by
  copying the template, and keep it private:
  `gh project copy 2 --source-owner appbox-co --target-owner appbox-co --title "<feature>"`.
  If the feature already has a project, use that one.
- Add one item per piece of work, across every repository the feature
  touches, and set its Area. Issues and pull requests are added as items.
  Work without a pull request (a migration to apply, a decision, a follow-up)
  goes in as a draft item; open an issue only when the work is handed to
  someone else.
- Keep each item's status current: Todo, In progress, In review, Done. An
  item is Done when its pull request is merged and the verification result is
  in the pull request body, or, without a pull request, when the work is
  completed and checked.
- Work that is deferred or found along the way becomes an item, not only a
  line in a pull request or a chat.
- Every pull request for the feature links the project.

## A change is not done until it is verified

- Run the `verify` skill (`.claude/skills/verify/SKILL.md`) after any change
  that alters behaviour, before saying it works and before a pull request is
  merged.
- This repository has no test framework: lint and build, then look at the
  changed page signed in, in a browser, against a non-production API.
- The pull request body says what was run, the result, the code that was
  under test, and what was not checked. A check that did not run is not a
  pass.
- Do not edit a test or a check in the same change to make it pass. No skips,
  sleeps or retries to quiet a failing check.
- Never test against production hosts or data.

## A bug that got past the checks is reported back

- When you find a bug in code that is already merged or deployed, whatever
  you were working on, add an item to the private "Verification feedback"
  project (`appbox-co`, project 8). Do it without asking, and as well as
  fixing or reporting the bug.
- The item says how to catch that kind of bug before production: what broke,
  why the tests, the staging journeys and the review missed it, and the check
  that would have caught it. The `verify` skill has the command.
- No customer names, ticket text or secrets in the item. A ticket number is
  enough.

## A change is reviewed before rollout

- Before a change is merged or rolled out, run the `review-before-rollout`
  skill. Two separate agents review the diff: the latest Claude Opus at
  extra-high effort and the latest Claude Sonnet. Start each fresh and give
  it the diff and what the change is for, not your conclusions.
- They check that the code is not overly complex, does not reach beyond what
  was asked, and is maintainable.
- Fix what they find, or say in the pull request body why a finding was left.
  The pull request body says that the review ran, which models did it, and
  what they found.
- The review is in addition to the `verify` skill, not instead of it. If the
  review changes the code, verify again.

## Copy goes through the avoid-ai-writing skill

- Any copy shown on the frontend or to a user goes through the
  `avoid-ai-writing` skill before it is committed: page and interface text,
  error and status messages, notifications, emails, docs and blog posts.
  A short string is not an exception.
- The pull request body says that it was run.

## Cryptography

Use these choices in new code and configuration, and move existing code to
them when you change it. Existing uses that don't follow them are tracked in
the private GitHub project 32, "Post-quantum cryptography transition"
(https://github.com/orgs/appbox-co/projects/32). Don't copy them, and add an
item when you find another. The same rules are in the AGENTS.md of cylo-api,
cylo-serverapi, appbox (frontend), appbox-kubernetes, appbox-mcp,
server-images, router-configurations and SNWeb. Change them together.

We plan on two assumptions: RSA and elliptic-curve cryptography may be broken
before large quantum computers exist, and the new post-quantum algorithms may
still have flaws nobody has found. Hence the order of preference below.

- Use a symmetric secret when we control both ends. It depends on neither
  elliptic curves nor the new algorithms.
  - Encryption: AES-256-GCM with a fresh random nonce per message.
    ChaCha20-Poly1305 is fine where the protocol fixes it, as in WireGuard.
  - Tokens and messages that we both issue and verify: HMAC-SHA-512 (JWT
    `HS512`) with a key of at least 256 bits.
  - Key derivation: HKDF-SHA-512. Hashes: SHA-384 or SHA-512.
  - Passwords: keep bcrypt where it is in use; use Argon2id for new stores.
  - Keys come from a CSPRNG and are stored as secrets, never written in code
    or derived from a constant.
- Key exchange is always hybrid, post-quantum plus classical.
  - TLS 1.3 groups, in this order: `SecP384r1MLKEM1024` where we run both
    ends, then `X25519MLKEM768`, the hybrid browsers support. Add a
    classical-only group only for a named client that can't do either.
  - SSH: `mlkem768x25519-sha256` first. Never pin `KexAlgorithms` to a list
    without it.
  - age: post-quantum recipients only (`age-keygen -pq`).
  - WireGuard: every peer has a `PresharedKey`. IPsec: post-quantum preshared
    keys (RFC 8784).
- Avoid public-key signatures when we are both signer and verifier, and use
  HMAC instead. Where a signature is needed, use ML-DSA-87, or composite
  ML-DSA with ECDSA P-384, once the library supports it. Until then use ECDSA
  P-384 (`ES384`) or RSA-PSS with at least 3072 bits (`PS384`). Software and
  firmware signing: ML-DSA-87 or LMS.
- Certificates and CAs: ECDSA P-384. RSA-3072 only for a client that can't
  use ECDSA.
- SSH user and host keys: `ecdsa-sha2-nistp384`, then `ssh-mldsa87-p384`
  (ML-DSA-87 with P-384) once a released OpenSSH supports it. Not
  `ssh-mldsa44-ed25519`, whose classical half is Ed25519. Limit where each
  key may log in from.
- TLS 1.3 for new services. TLS 1.2 only for a named client that needs it,
  with ECDHE P-384 and AES-256-GCM.
- Never turn off certificate or host key checks (`InsecureSkipVerify`,
  `CURLOPT_SSL_VERIFYPEER => false`, `StrictHostKeyChecking=no`).
- Read algorithm choices from configuration with one default, so the next
  change is a configuration change and not a code change.
- Not for new work: RSA below 3072 bits, P-256 (`ES256`), Ed25519 or X25519
  on their own, DH below 3072 bits, SHA-1, MD5, AES-128, 3DES, CBC without a
  MAC, and the `ssh-rsa` signature.

Browsers and passkey authenticators mostly support only `X25519MLKEM768` and
`ES256`. Accept those two there, and nowhere else.

### In this repository

The frontend does no cryptography of its own. Passkey options come from
cylo-api, and Vercel and Cloudflare terminate TLS. Don't add encryption or
signing in the browser or in Next.js server code; if a feature needs it, the
work belongs in cylo-api. A hash used only as a cache key may stay SHA-256.

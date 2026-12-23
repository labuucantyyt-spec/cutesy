# Security Specification — lacevouch

## Data Invariants
1. Every document in `/configs/{configId}`, `/vouches/{vouchId}`, and `/templates/{templateId}` belongs to exactly one authenticated, email-verified user (`ownerId == request.auth.uid`).
2. `configId` on `/configs/{configId}` must equal `request.auth.uid` so each user controls only their own configuration and Discord webhook URL.
3. All embed hex values are strictly locked to `#ffffff` (case-insensitive `^#[fF]{6}$`).
4. `ownerId` and `createdAt` are immutable after document creation.
5. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
6. Document IDs must match `^[a-zA-Z0-9_\\-]+$` and stay within 128 characters.
7. `imageUrls` on `/vouches/{vouchId}` is bounded to at most 4 items, with type verification on index 0 when non-empty.
8. Every write strictly verifies allowed and required keys to block shadow fields.
9. `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid`.
10. Webhook delivery happens exclusively through `/api/send-vouch`, which enforces an allowlist of official Discord webhook hosts and HTTPS only.

## Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated read/write** on `/configs/{uid}` or `/vouches/{id}` -> `PERMISSION_DENIED`.
2. **Identity spoofing**: Create vouch with `ownerId: "victim-uid"` while authenticated as `attacker-uid` -> `PERMISSION_DENIED`.
3. **Cross-tenant config hijack**: Write `/configs/victim-uid` as `attacker-uid` -> `PERMISSION_DENIED`.
4. **Unverified email write**: Attempt create/update when `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
5. **Shadow field injection**: Create/update vouch with extra key `isVerified: true` -> `PERMISSION_DENIED`.
6. **Embed hex tampering**: Attempt setting `embedHex: "#ff0000"` instead of `#ffffff` -> `PERMISSION_DENIED`.
7. **ID poisoning**: Create document with 150-char or symbol-laden ID `bad$id!` -> `PERMISSION_DENIED`.
8. **Timestamp forgery**: Send client-fabricated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable field mutation**: Update `ownerId` or `createdAt` on an existing vouch -> `PERMISSION_DENIED`.
10. **Array overflow**: Send `imageUrls` with 5+ URLs or non-string first item -> `PERMISSION_DENIED`.
11. **Value poisoning on update**: Send `rating: 99` or `reason` longer than 600 chars -> `PERMISSION_DENIED`.
12. **Blanket list query**: Query `/vouches` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.

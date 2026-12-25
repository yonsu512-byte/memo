# Security Specification — 인연수첩 (Personal People Management)

## 1. Data Invariants & Ownership Model
1. **Strict Owner Isolation (PII Protection)**: Every collection stores private PII (`email`, `phone`, `address`, `birthDate`, personal notes). Only the authenticated, verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read, list, create, update, or delete records under `/users/{userId}/**`.
2. **Relational Hierarchy (Master Gate)**:
   - `/users/{userId}`: root account document.
   - `/users/{userId}/people/{personId}`: belongs strictly to `userId` (`ownerId == userId`).
   - `/users/{userId}/people/{personId}/exchanges/{exchangeId}`: cannot exist without an existing parent `Person` owned by `userId` (`ownerId == userId`, `personId == personId`).
   - `/users/{userId}/people/{personId}/plans/{planId}`: cannot exist without an existing parent `Person` owned by `userId` (`ownerId == userId`, `personId == personId`).
3. **Immutability & Temporal Integrity**:
   - `uid`, `ownerId`, `personId`, and `createdAt` are immutable after creation.
   - `createdAt == request.time` on `create`; `updatedAt == request.time` on `create` and `update`.
4. **No Shadow Fields / Volumetric Bounds**:
   - Every string field enforces `.size()` limits matching `firebase-blueprint.json`.
   - `characterTags` is strictly bounded to `<= 10` items with element type guarding.
   - Every document `create` uses `hasAll` + `hasOnly`; every `update` uses action-branched `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Cross-User Read/Write**: User B attempts `get`/`list`/`create` on `/users/userA/people/p1`. -> Expected: `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: User A with `email_verified: false` attempts to create a `Person` doc. -> Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Create**: Create `Person` with extra field `isAdmin: true`. -> Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Update**: Update `Person` with `affectedKeys` including `role: 'admin'`. -> Expected: `PERMISSION_DENIED`.
5. **OwnerId Spoofing**: Create `Person` under `/users/userA/people/p1` with `ownerId: 'userB'`. -> Expected: `PERMISSION_DENIED`.
6. **Immutable Owner Transfer**: Update `Person` changing `ownerId` from `userA` to `userB`. -> Expected: `PERMISSION_DENIED`.
7. **Orphaned Exchange Write**: Create `Exchange` under `/users/userA/people/nonexistent/exchanges/e1`. -> Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Create `Person` with document ID exceeding 128 chars or containing invalid characters (`../hack`). -> Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create `Person` with `createdAt` set to a past date instead of `request.time`. -> Expected: `PERMISSION_DENIED`.
10. **Volumetric String Attack**: Update `Person` setting `specialMemories` to a 5,000-character string (limit: 2,000). -> Expected: `PERMISSION_DENIED`.
11. **Array Poisoning**: Create `Person` with `characterTags` containing 15 items or non-string first item `[123]`. -> Expected: `PERMISSION_DENIED`.
12. **Type Poisoning on Update**: Update `PlanItem` setting `completed` to `"yes"` (string instead of boolean) or `direction` on `Exchange` to `"stolen"`. -> Expected: `PERMISSION_DENIED`.

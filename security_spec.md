# SellMate AI Firestore Security Specification

## 1. Data Invariants
1. **Admin Identity Integrity**: Admin access in Firestore requires `request.auth != null`, `request.auth.token.email_verified == true`, AND existence of `/admins/$(request.auth.uid)`. Email strings alone never grant admin access, and clients cannot create/update/delete `/admins/{adminUid}`.
2. **Profile & PII Isolation**: `/users/{userId}` contains PII (`email`). Only the owning verified user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`) may `get` it; `list` queries on `/users` strictly enforce `resource.data.uid == request.auth.uid` (never blanket reads or `exists()` in `list`).
3. **Zero Privilege/Plan Self-Escalation**: Users creating their own `/users/{userId}` profile must start with `planId == 'free'` and cannot update `planId`, `uid`, or `createdAt`. Users creating `/usage/{userId}` must start with `planId == 'free'` and `aiAnalysisCount == 0`, and updates cannot lower `aiAnalysisCount` or alter `planId` / `aiMonthlyLimit`.
4. **Strict Ownership of Subcollections**: `/users/{userId}/products/{productId}` and `/users/{userId}/history/{historyId}` enforce parent document ownership (`exists(/users/$(userId))`) and `ownerUid == userId == request.auth.uid` with immutable `ownerUid` and `createdAt`.
5. **Immutable Operational Logs**: `/activityLogs/{logId}` may only be created by the verified actor (`actorUid == request.auth.uid`) and never updated or deleted by clients. `/errorLogs/{errorId}` is readable only by verified admins (`get`) and never writable by clients.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Unverified email (`email_verified: false`) attempting write to `/users/u1`
3. Normal user attempting to create `/admins/u1` (`{ uid: "u1", role: "admin", active: true }`)
4. Normal user attempting `get` on another user `/users/u2`
5. Normal user attempting blanket `list` on `/users` without `where('uid', '==', auth.uid)`
6. User creating `/users/u1` with `planId: "business"` (plan spoofing)
7. User updating `/users/u1` with shadow key `isAdmin: true` or modifying `planId`
8. User creating `/usage/u1` with `aiAnalysisCount: 0` and updating it to `-5` or changing `aiMonthlyLimit: 999`
9. User injecting oversized 2KB document ID into `/users/{id}`
10. User creating `/users/u1/products/p1` with `ownerUid: "u2"` (identity spoofing)
11. User updating `/users/u1/products/p1` to mutate `createdAt` or `ownerUid` (immortal field tampering)
12. Normal user reading `/errorLogs/err1` or modifying `/activityLogs/log1`

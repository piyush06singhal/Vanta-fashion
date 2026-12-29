# VANTA — Firestore Security Specification (Phase 2.5)

## 1. Data Invariants

1. **PII Isolation**: `users/{userId}` contains private customer PII (`email`, `fullName`, `phone`). Only the authenticated owner (`request.auth.uid == userId`) can `get` their profile. Blanket `list` is forbidden.
2. **Verified Write Gate**: Every client write (`create`, `update`, `delete`) requires `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. **Subcollection Master Gate**: Saved addresses (`users/{userId}/addresses/{addressId}`) require the parent profile `users/{userId}` to exist on `create`, preventing orphaned records.
4. **Order Ownership & Isolation**: Orders live strictly under `users/{userId}/orders/{orderId}` with `userId == request.auth.uid` validated on create, update, and list queries. No customer can read or query another customer's orders.
5. **Immutable Identity & Timestamps**: `uid`, `userId`, `id`, `orderRef`, `productId`, `createdAt`, and `addedAt` cannot change after creation. Server timestamps must strictly match `request.time`.
6. **Strict Order Lifecycle & Non-Fabrication**: Clients can only create orders with `status == 'placed'` and `paymentStatusLabel == 'Demonstration / Unpaid — No Real Payment Processed'`, and cannot set `trackingCarrier` or `trackingNumber`. Updates by customers are strictly limited to cancelling a `'placed'` order (`status: 'cancelled'`, `updatedAt: request.time`).

## 2. Dirty Dozen Adversarial Payloads

| # | Target | Attack Vector | Expected Result |
|---|--------|---------------|-----------------|
| 1 | `users/victim` | Unauthenticated `get` | `PERMISSION_DENIED` |
| 2 | `users/victim` | Authenticated attacker `get` (`uid != victim`) | `PERMISSION_DENIED` |
| 3 | `users` | Any user attempting `list` across all profiles | `PERMISSION_DENIED` |
| 4 | `users/alice` | Shadow field injection (`isAdmin: true`, `role: 'admin'`) on `create` | `PERMISSION_DENIED` |
| 5 | `users/alice` | Unverified email (`email_verified: false`) writing profile | `PERMISSION_DENIED` |
| 6 | `users/alice` | Client-spoofed `createdAt` timestamp on `create` | `PERMISSION_DENIED` |
| 7 | `users/alice` | ID poisoning (`userId` > 128 chars or containing spaces/symbols) | `PERMISSION_DENIED` |
| 8 | `users/alice/addresses/a1` | Setting `userId: 'bob'` inside Alice's address doc | `PERMISSION_DENIED` |
| 9 | `users/alice/wishlist/p1` | Updating `productId` or `addedAt` on existing wishlist item | `PERMISSION_DENIED` |
| 10 | `users/alice/orders/o1` | Creating an order with `status: 'delivered'` or `trackingNumber: 'FAKE123'` | `PERMISSION_DENIED` |
| 11 | `users/alice/orders/o1` | Updating a `'cancelled'` or `'shipped'` order back to `'placed'` | `PERMISSION_DENIED` |
| 12 | `users/bob/orders` | Alice running `list` against Bob's orders subcollection | `PERMISSION_DENIED` |

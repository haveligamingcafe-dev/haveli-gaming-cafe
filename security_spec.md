# Haveli – The Gaming Cafe Security Specification

## 1. Data Invariants
1. **PII Isolation**: Customer PII (`customerName`, `customerPhone`, `notes`, `foodOrder`, `grandTotal`) lives exclusively in `/bookings/{bookingId}` and is readable ONLY by verified owners/admins (`isOwner()`).
2. **Non-PII Public Slot Availability**: `/publicSlots/{slotId}` stores only `date`, `stationId`, `startMinutes`, `durationHours`, `endMinutes`, `status`, `createdAt`, and `updatedAt` so the customer Slot Maker can detect conflicting time slots without accessing any PII.
3. **Atomic Batch Creation**: A public customer booking MUST create `/bookings/{id}` and `/publicSlots/{id}` atomically in the same Firestore `writeBatch`, verified via `existsAfter()`.
4. **Status & Terminal State Integrity**: Public `create` can only set `status == 'pending'` and `source == 'web'`. Once a booking reaches `'completed'` or `'cancelled'`, only an owner can inspect or adjust records, and server timestamps (`request.time`) are strictly enforced on every create and update.
5. **Owner Access Control**: Bootstrapped owner is `haveligamingcafe@gmail.com` with `request.auth.token.email_verified == true`, plus explicit UIDs stored in `/admins/{uid}`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated PII Read**: Anonymous user calls `getDoc(doc(db, 'bookings', 'b1'))` -> Denied (requires `isOwner()`).
2. **Unauthenticated PII List Scrape**: Anonymous user calls `getDocs(collection(db, 'bookings'))` -> Denied (requires `isOwner()`).
3. **Non-Owner Signed-In PII Read**: Random verified Gmail user (`attacker@gmail.com`) queries `/bookings` -> Denied.
4. **Shadow Field Injection on Booking Create**: Payload adds `isPaid: true` or `role: 'admin'` -> Denied (`keys().hasOnly(...)`).
5. **Status Forgery on Public Booking Create**: Customer sends `status: 'confirmed'` or `status: 'completed'` -> Denied (`incoming().status == 'pending'`).
6. **Orphaned Booking Without Slot**: Customer creates `/bookings/b1` without creating `/publicSlots/b1` in the same batch -> Denied (`existsAfter`).
7. **Orphaned Public Slot Without Booking**: Non-owner creates `/publicSlots/s1` without `/bookings/s1` -> Denied (`existsAfter`).
8. **ID Poisoning**: Creating `/bookings/invalid id with spaces and 2kb...` -> Denied (`isValidId`).
9. **Client Timestamp Spoofing**: Sending `createdAt: new Date('2020-01-01')` -> Denied (`incoming().createdAt == request.time`).
10. **Public Update/Cancel Hijack**: Customer attempts `updateDoc(doc(db, 'bookings', 'b1'), { status: 'cancelled' })` -> Denied (`isOwner()` only).
11. **Array Exhaustion**: Sending 50 strings in `foodOrder` -> Denied (`foodOrder.size() <= 15`).
12. **Self-Admin Escalation**: Random user writes `/admins/{uid}` to grant themselves owner access -> Denied (`isOwner()` only).

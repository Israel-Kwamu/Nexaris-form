# Security Specification

## Data Invariants
- A Lead must have a fullName and email.
- A Lead status must be one of: 'new', 'pending', 'completed', 'rejected'.
- Only admins can read the 'leads' collection.
- Only admins can write to the 'admins' collection.
- Clients (unauthenticated) can create documents in 'leads'.
- Admins are defined by their email being in the 'admins' collection.

## Dirty Dozen Payloads
1. Create lead with missing fullName.
2. Create lead with unauthorized status (e.g., 'completed').
3. Create lead with massive projectile ID.
4. Update lead status without admin privileges.
5. Update lead fields other than status (e.g., email) by a non-owner.
6. Read leads as a non-admin.
7. Delete leads as a non-admin.
8. Inject Shadow Field 'isVerified' into Lead.
9. Email spoofing: Authenticate as admin email but not verified.
10. Query scraping: List all leads without filtering.
11. PII Breach: Read other people's emails in leads.
12. Resource Exhaustion: Send 1MB string as name.

## Rule Invariants
- `request.auth.token.email_verified == true` for any admin action.
- `affectedKeys().hasOnly(['status', 'updatedAt'])` for lead status updates.

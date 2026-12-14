# PrepMate — Test Credentials

## Auth: Emergent-managed Clerk (development instance on preview)
No static admin/user accounts are seeded. Create test users at runtime via the Clerk
Backend API using the dev secret key (`CLERK_SECRET_KEY`, in the backend environment).
See `/app/auth_testing.md` for the exact scripts.

- Email pattern for manual sign-up testing: `<name>+clerk_test@example.com`
  - Email verification code is always `424242` (no real email sent).
- Suggested backend test users:
  - `jane+clerk_test@example.com` / `Test-pass-12345!`
  - `bob+clerk_test@example.com` / `Test-pass-12345!` (for data-isolation checks)

## Notes
- There are no roles/admin in this first session; every user only sees their own profile and sheet.

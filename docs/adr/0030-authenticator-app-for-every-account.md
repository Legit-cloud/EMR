# 30. An authenticator app for every account, and a fresh code for risky actions

Date: 2026-12-09
Status: Accepted (replaces ADR 0017)

## Context

ADR 0017 moved every account to an emailed one-time code. An emailed code is only as strong
as the mailbox, and password reset also goes by email, so whoever controls a mailbox could
reset the password and read the code. The product owner asked for Google Authenticator
for everyone, set up on first sign-in, and for a code to be asked again before risky actions.

## Decision

**Sign-in.** Every account signs in with its password and then a 6-digit code from an
authenticator app (TOTP, through django-otp). SMS and email codes are not used.

- A sign-in without a code answers `401 mfa_required`, or `401 mfa_setup_required` when the
  account has no authenticator yet. The latter carries the secret and a QR code (drawn on the
  server with `segno`), shown only to someone who has just given the right password.
- Setting up needs no separate screen: the first correct code confirms the authenticator,
  signs the user in and returns 8 one-time **recovery codes**, shown once. A recovery code works
  in place of an app code and is used up when it does. Codes typed with spaces or dashes are
  accepted. A TOTP code can be used once; django-otp throttles wrong guesses.
- Sign-up no longer starts a session. The new administrator signs in next and sets up the
  authenticator like everyone else.
- `SIGNIN_CODE_REQUIRED=false` still turns the second step off, for local development only.
  It is now on by default everywhere, including the compose file. `MFA_REQUIRED_ROLES` is gone,
  since every role is required.

**Risky actions.** A viewset lists `step_up_actions`. Calling one needs a code confirmed in the
last `STEP_UP_MINUTES` (default 10), otherwise the API answers `403 step_up_required`. Signing
in counts as a confirmation. `POST /api/accounts/auth/step-up/` confirms again (a wrong code
answers 400, so it never signs the person out). The web app asks in a dialog and repeats the
request. The list: creating, changing and deactivating users, resetting an authenticator,
giving or removing roles, marking a record as an error, setting a patient's status (including
death), paying an invoice, adding or changing insurers and loading the starter list, signing a
prescription, and reversing a journal entry.

**Lost phone.** A recovery code gets the person in. A tenant admin can reset someone's
authenticator (`POST /api/accounts/users/{id}/reset-authenticator/`, audited and itself a
risky action): their devices and bearer tokens are removed and they set up a new one at the
next sign-in.

## Consequences

- Someone who has a user's password before that user has ever signed in can set up their own
  authenticator first. Invited people should sign in and set up soon after the invitation.
- A lost phone with no recovery codes needs an admin. If the only administrator is locked out,
  the platform operator must remove the devices in the database.
- There is no screen yet to regenerate recovery codes; an admin reset is the way.
- Existing email devices are left in the database and ignored (the `otp_email` plugin is no
  longer installed). Every user, including those already using the system, sets up an
  authenticator at their next sign-in.
- The browser tests give each seeded user an authenticator with a known key and compute codes.

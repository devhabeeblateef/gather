# Gather QA results

Test date: 2026-12-30

## Backend

Passed live smoke checks:

- `GET /api/health`
- `GET /api/events`
- `GET /api/events/:eventId`
- `GET /api/events/mine`
- Authentication-required responses for protected routes
- Login validation and invalid credentials
- Refresh-token login and rotation
- Logout
- Event creation and deletion
- Public join, participation status and leave
- Guest session creation, guest join and guest leave
- Event profile inheritance and event-specific override
- Public and private participant/profile visibility checks
- Invitation creation, copy, revoke and invalid-token validation
- Waitlist FIFO position
- Waitlist-offer uniqueness
- Owner-only role authorization
- Role assignment, listing and removal
- Browser guest join, directory and leave
- Two-user directory and attendee-profile visibility test
- Cross-user hidden-skill and hidden-social-link test
- Redesigned discovery cards and dashboard sections
- Accessible custom confirmation dialogs for destructive actions
- Active navigation states and improved mobile spacing
- Attending-events section on the dashboard

No SQL migrations were executed during testing. Migration 008 was already present and the existing schema was inspected read-only.

Temporary test event 7 was soft-deleted. Temporary test event 8 and its waitlist participation were cleaned up. Temporary guest participations were changed to `left`.

## Frontend

Passed browser checks:

- Public landing page
- Event discovery and no-results search
- Event details
- Login validation and password visibility
- Registration password mismatch
- Protected-route redirect
- Authenticated dashboard
- Event creation
- Event management save
- Invitation creation
- Invitation QR display
- Copy link
- Share-link fallback
- Invitation revoke
- Profile save
- Skill and social-link editing
- Waitlist display
- Guest join
- Attendee directory after guest join
- Guest leave
- Sign-out
- Soft-delete event confirmation

## Known testing limits

- Full browser role assignment/removal was not performed with an owner account in the browser.
- No production database reset or migration was performed.

# Gather SQL migrations

No migrations existed in this repository before these files were created. Execute only against a designated Gather database, in this exact order:

1. `001_create_identity_auth.sql` - identity/auth baseline for fresh/repository setup. These 001-007 files predate the inspected existing schema and must not be used to recreate tables in the existing Gather database.
2. `002_create_events.sql` - events and co-host/moderator roles. Existing events may need owner identities prepared before foreign keys are enabled.
3. `003_create_invitations.sql` - invitation records. Uses the required `fk_invitee_identity` foreign-key name.
4. `004_create_participation.sql` - participation and event-specific profile records.
5. `005_create_profile_visibility.sql` - global skills and event-specific skill overrides.
6. `006_create_waitlist_audit.sql` - waitlist offers, check-ins and audit logs.
7. `007_create_social_links.sql` - global and event-specific social links.
8. `008_reconcile_existing_gather_schema.sql` - reconciles the inspected 21-table Gather database. It extends avatar length, waitlist positions and uniqueness, invitation timestamps, event constraints and pending waitlist-offer uniqueness. It must be executed manually by the database owner.

No migration is executed automatically by the application. Do not execute 001-007 as redundant CREATE statements against the existing database. Review and back up the existing database, then execute 008 once only. No 009 migration is required for event-profile inheritance: `NULL` inherits a global field, while a non-NULL value, including an intentionally cleared string value, overrides it.

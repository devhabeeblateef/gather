# Gather architecture

Gather uses a thin Express HTTP layer over CommonJS services and direct prepared SQL statements. React communicates through a centralized API client.

## Identity and accounts

An identity represents a person or guest. A registered account belongs to an identity and may have multiple provider records. Guest sessions create an identity but never issue registered refresh tokens.

## Authentication

Registered users receive 15-minute HS256 access tokens with `accountId` and the identity as `sub`. Refresh tokens are random opaque values, hashed with SHA-256 and stored in `auth_sessions`. Sessions rotate during refresh and are revoked on reuse or logout.

## Authorization

The backend verifies access tokens and event ownership or staff roles. Owners and co-hosts/moderators have distinct event management permissions. Owner identity is never accepted from request bodies.

## Participation

Join and leave operations use MySQL transactions and row locks. Capacity counts owners, staff and confirmed identities as a unique set. Full events receive a `waitlisted` record with a FIFO position. Leaving an occupied slot promotes the earliest waitlisted person.

## Profiles

Global profiles provide default fields. A participation profile can override selected fields. Global skills and social links are hidden per event through override tables.

## Invitations

Invitation links contain random opaque tokens whose SHA-256 hashes are stored in MySQL. Private events require a valid, unexpired, unrevoked token.

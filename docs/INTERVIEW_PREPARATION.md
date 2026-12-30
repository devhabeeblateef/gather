# Gather interview preparation

## Problem

Gather gives event hosts useful attendee context and lets participants discover relevant people instead of relying on registration counts or ad hoc introductions.

## Why MySQL

The repository already selected MySQL for relational integrity, prepared statements and transactions. It is appropriate for accounts, identities, events, invitations and participation because foreign keys and row locks make key relationships enforceable.

## Accounts versus identities

An identity is the person or guest. An account is the registered login capability associated with an identity. Provider rows allow a single account to link local, Google or GitHub credentials.

## Security

Access tokens are short-lived HS256 JWTs. Refresh tokens are opaque random values hashed before database storage. Refresh rotation and session-family reuse detection reduce replay risk. Refresh tokens remain in HTTP-only cookies.

## Capacity and waitlists

Capacity operations use transactions and `SELECT ... FOR UPDATE`. The event row and participation rows are locked. Capacity counts owners, staff and confirmed identities once, using a unique identity union.

# Gather API

All write endpoints validate request IDs and payloads. Responses use `{ success, message?, data }`-style JSON.

## Authentication

- `POST /api/auth/register` - create a registered identity/account
- `POST /api/auth/login` - returns an access token and sets an HTTP-only refresh cookie
- `POST /api/auth/refresh` - rotates the refresh token
- `POST /api/auth/logout` - revokes the current refresh session
- `GET /api/auth/me` - current registered profile

## Events

- `GET /api/events`
- `GET /api/events/:eventId`
- `POST /api/events` - authenticated
- `PATCH /api/events/:eventId` - owner or event manager
- `DELETE /api/events/:eventId` - owner or event manager

## Participation and directory

- `POST /api/events/:eventId/join` - registered join
- `POST /api/events/:eventId/leave` - registered leave
- `GET /api/events/:eventId/participants?page=&limit=&search=`

## Invitations and roles

- `POST /api/events/:eventId/invitations` - event manager
- `GET /api/events/:eventId/invitations` - event manager
- `GET /api/events/:eventId/invitations/validate?token=...`
- `DELETE /api/events/:eventId/invitations/:invitationId` - event manager
- `POST /api/events/:eventId/roles` - event manager
- `DELETE /api/events/:eventId/roles/:identityId` - event manager

## Guests

- `POST /api/events/:eventId/guest-session`
- `POST /api/events/:eventId/guest-join`

## Profiles

- `GET /api/profile/skills`
- `PUT /api/profile/skills`
- `GET /api/profile/social-links`
- `PUT /api/profile/social-links`
- `GET /api/events/:eventId/profile`
- `PUT /api/events/:eventId/profile`
- `GET /api/events/:eventId/participants/:identityId/profile`
- `GET /api/events/:eventId/participation`

# Supabase Storage API Validation Checklist

Run only against an explicitly identified disposable Supabase project. Do not use production or shared projects.

## Setup

- Apply only the five migration files in timestamp order.
- Confirm the `profile-photos` bucket is private.
- Confirm the bucket limit is 2 MiB and MIME types are `image/webp` and `image/jpeg`.
- Seed distinct authenticated users: owner, eligible tripmate, unrelated user, pending invitee, removed member, and archived-trip member.
- Use separate JWTs for every role.

## Owner operations

- [ ] Owner uploads a valid WebP or JPEG object under `<owner-uuid>/avatar/<version-uuid>.<ext>`.
- [ ] Owner can create a signed URL and read the current object.
- [ ] Owner replaces the photo using a different version UUID and does not reuse `avatar.jpg`.
- [ ] Owner can delete the old object after the profile pointer and database update succeed.
- [ ] Owner deletion succeeds for an object owned by the owner.

## Tripmate authorization

- [ ] An active member with `view_trip` in a planning trip can read the owner's current photo.
- [ ] An active member with `view_trip` in an active trip can read the owner's current photo.
- [ ] An active member with `view_trip` in a completed trip can read the owner's current photo.
- [ ] An unrelated user receives a denied read/signing response.
- [ ] A pending invitee who is not an active member receives a denied read/signing response.
- [ ] A removed member receives a denied read/signing response.
- [ ] A member of only an archived trip receives a denied read/signing response.
- [ ] Revoking `view_trip` blocks new reads and signed URL creation.

## Ownership and path restrictions

- [ ] Cross-user upload to another user's UUID folder is denied.
- [ ] Cross-user update/move into or out of another user's UUID folder is denied.
- [ ] Cross-user deletion is denied.
- [ ] Malformed UUID folders, malformed version UUID names, and unsupported extensions are denied.

## Payload restrictions

- [ ] A valid WebP payload under 2 MiB is accepted.
- [ ] A valid JPEG payload under 2 MiB is accepted.
- [ ] A payload above 2 MiB is rejected.
- [ ] A PNG or other unsupported MIME type is rejected.
- [ ] The MIME/content type matches the object extension and bucket allowlist.

## Signed URL lifetime and revocation

- [ ] Signed URLs are issued with a 300-second lifetime.
- [ ] A URL returns access for no longer than its 300-second configured lifetime.
- [ ] After membership revocation, a new signed URL cannot be issued.
- [ ] Any signed URL issued before revocation may remain usable until its existing expiry.
- [ ] Revoke only the disposable test fixture and retain no credentials.

## Database policy tests versus API tests

The SQL test suite verifies profile RLS and helper/policy presence. It does not by itself prove Supabase Storage upload, read, update, delete, MIME, size, or signed-URL behavior. The checklist items above are the separate runtime Storage API validation.

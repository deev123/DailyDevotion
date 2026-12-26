# Daily Devotion browser storage

The React app runs `appStorage.initialize()` before mounting any components.
Only `manager.ts` accesses localStorage. Use `keys` for global settings and
`componentKey(id, field)` for individual fields. Keep parsing and validation
of feature-specific values with their feature. The separate IndexedDB
databases for audio and PDFs keep their existing IDs and contents.

## Version 1

The prefix `dd:` belongs to this app. Reset clears that namespace after the
audio and PDF stores have been cleared. Unknown legacy keys outside the
namespace are left alone. The [independent test inventory](../../tests/storage/legacy-fixture.mjs)
lists the old and new keys, including settings, layout, reader progress,
speech, notes, video, audio, PDF settings, flashcards, Psalter and catechisms.

Daily notes keep HTML and the Notes tab keeps plain text. Both use individual
`dd:note:<id>:title`, `:text` and `:state` fields. The Notes tab also stores
`:collapsed` per note and only IDs in `dd:layout:notes:order`. If the old
array and the newer order both exist, the order wins. The old array is kept
under `dd:legacy:notebook` until reset to prevent resurrecting deleted notes.

## Upgrades and recovery

Close other tabs using the old app before upgrading. New tabs coordinate
initialization through Web Locks where available. Older builds do not
participate. Avoid running both versions at once.

1. Read `dd:meta:schemaVersion`. An absent marker means version zero.
2. Plan the next step from a snapshot. Reuse identical staged values on retry.
3. Write to new paths, read back every value and check the source values.
4. Write and verify the version marker. Only then remove unchanged legacy keys.

The copy needs temporary space for both versions. On a failed copy, the
manager rolls back its new writes and leaves the source intact. The startup
screen prevents React defaults from overwriting the profile. Close other tabs
and retry after resolving the failure. Do not clear browser data. A malformed
notebook, conflicting destination or unsupported version can require recovery
or a newer build. An interruption after committing can leave redundant legacy
keys. The version marker prevents importing them on subsequent normal loads.

## Future changes

Keep published key mappings and migration steps stable. For a new persisted
format, append a step in `migrations.ts` that plans writes to unused paths and
returns the source keys it consumed. Preserve IDs referenced by IndexedDB.
Add independent input and expected values to the tests, including an upgrade
from each supported version. Check retry, quota failure, reset and an edit
after reload. Never put real user data in a fixture.

From the React app directory, run `npm run test:storage`, then
`npm run test:browser -- storage.spec.ts`. The full suites are `npm test`
and `npm run test:browser`.

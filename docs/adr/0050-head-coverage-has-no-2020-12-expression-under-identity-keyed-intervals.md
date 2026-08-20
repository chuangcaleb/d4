# ADR-0050 — Head coverage has no 2020-12 expression under identity-keyed intervals

**Context.** DR-038 claimed requiring a position at `0` is "trivially" expressible once
intervals are a mapping (`required: ["0"]`), and DR-039 put `SET_HEAD_UNCOVERED` on the
exception list on that basis: in contract, schema-invalid, but non-blocking. Both were written
against **position-keyed** intervals (`"0.25": {...}`), the shape live at the time.

DR-044 rejected position-keying and keyed intervals by **identity** instead
(`h1: { at: 0, ... }`). `required: ["0"]` requires a property literally named `"0"`; an
identity key is an author-chosen string with no relationship to position. "Some interval has
`at: 0`" is an existential claim over a mapping's *values*, and 2020-12 has no vocabulary for
that — no `contains` for objects, nothing that reaches inside a value to test a field. DR-044
noted the asymmetry it was buying (points can never be position-keyed, since `at` may be
`{after: k}`) but did not carry it back to correct DR-038 and DR-039's tables.

**Decision.** `SET_HEAD_UNCOVERED` is **not in the contract**. It is cross-field, reached the
same way `SET_GAP`/`SET_OVERLAP` would have been before DR-038 removed them, and the same way
duplicate `at` within a set already is (DR-044). It is not on an exception list because there
is nothing for the schema to state an exception to.

The drawn behaviour is unchanged: `error` severity, non-blocking, hatched red band from `0` to
the first `at` (DR-011). Only the *route* changes — cross-field rather than in-contract-but-
excepted — so an author gets no editor squiggle for this one violation, unlike `SET_EMPTY`.

**Rejected.** *Re-expressing head coverage some other way in-contract* — e.g. a sibling
`hasZero` boolean maintained in parallel with the keys. Rejected for the reason DR-044 rejected
a second identity for intervals generally: a derived field an author must keep in sync is worse
than no field, and nothing else in the format asks an author to restate a fact the data already
determines.

*Leaving DR-038/DR-039 as written.* The specs (`04 §4.1`, `04 §4.3`) already state the
corrected fact — cross-field, exception list closed at one — so the records and the specs
disagreed. Silence would leave the mismatch for the next reader to rediscover.

**Consequences.** The exception list (DR-039) is a closed list of **one**: `SET_EMPTY`. This
amends DR-039's table and its "both survive... move into `04 §4.3`'s mirrored-by-schema set"
consequence — `SET_HEAD_UNCOVERED` survives, but outside that set, alongside `SET_GAP` and
`SET_OVERLAP`'s successor reasoning in DR-038, not inside it.

This amends DR-038's consequence that head coverage is "trivially" expressible once intervals
are a mapping — true only for the position-keyed shape DR-038 assumed, and false since DR-044.

`04 §4.1`'s "Amended rather than superseded" note for DR-034-by-DR-039 (a "two-item exception
list") is stale for the same reason and is corrected alongside this record.

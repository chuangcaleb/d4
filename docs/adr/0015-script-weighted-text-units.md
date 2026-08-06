# ADR-0015 — Text measured in script-weighted units

**Context.** A 400-character limit means two unrelated things at once: an information
budget and a layout budget. They pull in opposite directions from the same fact about
CJK, and conveniently cancel.

**Decision.** Count grapheme clusters, weighting East-Asian wide scripts as 2.

**Rejected.** `String.length` — counts UTF-16 code units, so `👨‍👩‍👧` is 8 and `é` is 1 or
2 depending on normalization. Wrong for every purpose here. Measuring in rendered
pixels — genuinely layout-fair, but font-dependent, platform-unstable, unvalidatable
outside a browser, and unpredictable to the user.

**Consequences.** A lint rule bans `String.length` on user text. Counters must explain
themselves, or a Chinese author typing 200 characters and seeing `400/400` reads it as
a bug.

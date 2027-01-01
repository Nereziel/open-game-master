# Czech publication readings

The records in this folder are read-only translations for the Czech patch.
They are kept separate from upstream application code and canonical rules.

The SRD spell, item, monster, species and selected class/archetype fields are drawn from the existing Czech SRD 5.1
rulebook and its English counterpart. A record is included only where the
current English page yields the source fingerprint used by the published
reader. The authored feats and spells are translations of
src/lib/srd/authored-feats.json and src/lib/srd/authored-spells.json. Additional feats, species fields and the Acolyte background are translated
from their served English pack records. The monster ability pairs match both
the English name and complete description, and are checked against the live
reader without translating mechanical data. No Russian translated prose is reused.

Source names and fingerprints must match the live English content; edited
or mismatched fields remain English. Third-party spell readings are checked against the upstream v0.51.1
content pack (SHA-256 of the decompressed SQLite:
`5aa2c66610515fbbfa89d508580da2c7f41a12e2bca0398bda46e6ee50379b63`) and the current served English records. For future readings, use
the actual English source of the installed pack, not a translated catalog
or an inferred source fingerprint. See docs/czech-patch.md and the upstream
translation guide. The SRD 5.1 attribution and CC-BY-4.0 licence remain in
the rulebook and application licence page.

All current nonempty spell material fields are localized except Legend Lore,
whose v0.51.1 entry contains the malformed price “250 inches”. The
source is intentionally left English rather than inventing a currency.
The Level Up feat fields use the actual served English rules and separate
its expertise dice and exertion from the SRD's proficiency bonus.

All 1,593 current served nonempty item descriptions in the v0.51.1
reference database are covered, including the SRD documents, Vault of
Magic (805 new readings), Level Up Advanced 5e (316), Tome of Heroes (29)
and Tal'Dorei (1). Translations preserve the source rules, including dice,
costs, tables, and variants. Incomplete source descriptions are not
reconstructed; the obvious source dice typo "a5d8" is rendered as 5k8.
Third-party names without an established Czech equivalent are translated
consistently with the Czech D&D terminology.

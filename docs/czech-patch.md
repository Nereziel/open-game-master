# Czech language patch

The fork carries Czech translation data without permanently modifying upstream
application code. Run the local patch from a source checkout of this fork.
It uses only Node.js (the same version required by the app); no internet,
administrator privileges, Python or PowerShell is needed.

## Windows

```bat
apply-czech.cmd
npm run build
```

Select **Čeština** in Settings > Language. If you have not set up the server
yet, follow the normal installation instructions, including dependency
installation. The patch itself neither installs dependencies nor builds or
restarts the app.

## After an upstream update

Remove the patch before fetching/merging or pulling upstream changes. Do not
commit the generated changes under `src/`.

```bat
apply-czech.cmd --undo
git pull
apply-czech.cmd --check
apply-czech.cmd
npm run build
```

Use the merge/sync command appropriate for your checkout instead of
`git pull` if synchronizing a fork with its upstream. On Linux/macOS, substitute
`node scripts/apply-czech.mjs` for `apply-czech.cmd`.

* `--check`: dry-run; checks all known anchors and reports what would change.
* `--undo`: removes only the patch's recognized changes; leaves the Czech
  translation JSON files and unrelated code untouched.
* `--undo --check`: preview the removal.

Reapplying a compatible patch is a no-op. It matches unique source text,
rather than version numbers or line offsets, and checks all files before
writing. If upstream changes the expected structure, it stops without
changing files instead of guessing. Update the helper's anchors for that
version before trying again. A new English string missing from the Czech
catalog still falls back to English; this is not an automatic translator.

The patch also enables Czech labels for class choices, lineage variants,
spell and equipment pickers, and character creation. Spell detail dialogs
display translated material components (including costs and consumption)
and duration when a matching catalog entry exists. The original source
values remain unchanged for spell rules, exports and saves; unfamiliar
material descriptions fall back to English.

The Czech-only UI anchor table (scripts/czech-ui-patch.json) enables
existing catalog translations in previously hard-coded labels. It does not
replace command examples or mechanical identifiers. The publication reader
also loads src/lib/content/reading-cs for spells, items, feats, monsters, races,
classes, archetypes and backgrounds. These
readings use the same source fingerprint and source-qualified name checks
as upstream; a changed English field reads in English, not a stale Czech
translation. The current readings cover verified matches to the bundled
English/Czech SRD 5.1 rulebook and the project's authored English feats and all 189 spells. Additional spell
readings and material components are matched to the upstream v0.51.1
content database and verified against the current English reader. The matched SRD bestiary includes 308 monster records, and all 13 SRD
species rows carry translated prose. All other current nonempty material components are covered, except the
malformed Legend Lore entry, and the remaining Level Up feat descriptions,
requirements and benefits are translated. All 1,593 served nonempty item descriptions in the reference pack are
covered, including the SRD, Vault of Magic, Level Up Advanced 5e,
Tome of Heroes, and Tal'Dorei. The 1,151 newly translated records include
equipment, source-matched magic items and their Czech display names.
Other categories of third-party readings may remain untranslated. The reference book already includes
the Czech SRD text; the reading catalogs expose that text in content dialogs
without changing canonical mechanics, saves or exports.

The patch enables Czech menus, the character builder, translated names,
the SRD rulebook and Czech as a story-reading locale (where the existing
story translation feature is enabled). For Czech only, it combines the
original Latin subsets with matching Latin Extended WOFF2 subsets of
Ysabeau Office, Cinzel, Source Serif 4 and Geist Mono. The pinned Fontsource
assets and their OFL licenses are contained in scripts/czech-fonts.json;
the patch extracts them locally and verifies their checksums. No downloads
are needed during patching or building. Other languages and Plain lettering
remain unchanged. If upstream changes the original font files, the patch
refuses to mix different versions until its bundle is updated.
Czech is not added as a native
campaign/server language: upstream's Snowball language support has no
Czech stemmer/stop list. Rulebook searching uses its existing English index
fallback. This does not patch the separate desktop client's own shell or
an already compiled installation.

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

The patch enables Czech menus, the character builder, translated names,
the SRD rulebook and Czech as a story-reading locale (where the existing
story translation feature is enabled). For Czech only, it selects complete
local system fonts (Segoe UI, Georgia and Consolas, with portable fallbacks)
instead of the bundled Latin-only subsets. This avoids mixed Czech glyphs
and works offline; other languages and Plain lettering remain unchanged.
Czech is not added as a native
campaign/server language: upstream's Snowball language support has no
Czech stemmer/stop list. Rulebook searching uses its existing English index
fallback. This does not patch the separate desktop client's own shell or
an already compiled installation.

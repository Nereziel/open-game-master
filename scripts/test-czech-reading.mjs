import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { register } from "node:module";
register("./lib/register-routes.mjs", import.meta.url);

const read = (file) => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
const { publicationReaders } = await import("../src/lib/content/published-text.ts");
const { contentReadingData } = await import("../src/lib/content/published-reading-logic.ts");
const { sourcePrint } = await import("../src/lib/content/source-print.ts");
const { hasPublicationKind } = await import("../src/lib/content/publication-locales.ts");
const { publicationCatalog } = await import("../src/lib/content/publication-catalogs.ts");
const { installNameTables } = await import("../src/lib/i18n/fr-tables.ts");
const { contentName, subclassName, classFeatureName } = await import("../src/lib/content/names.ts");
const feats = read("src/lib/srd/authored-feats.json").feats;
const spellNames = read("src/lib/srd/manifest/spells.json").spells;
const names = read("src/lib/content/names-cs.json");
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
for (const feat of feats) assert.ok(names.feats[slug(feat.name)], feat.name);
for (const spell of spellNames) assert.ok(names.spells[slug(spell.n)], spell.n);
const tables = Object.fromEntries(["feats", "items", "spells"].map(kind => [kind, read("src/lib/content/reading-cs/" + kind + ".json")]));
const fixtureReaders = publicationReaders(Object.fromEntries(Object.entries(tables).map(([kind, data]) => [kind, async () => ({ default: data })])), { preserveMonsterData: true });
// Also run this in the clean repository without an applied patch. Once
// applied, verify the real registration, not just an injected fixture.
const active = hasPublicationKind("cs", "feats");
const reader = active ? publicationCatalog("cs") : fixtureReaders;
assert.ok(reader);
if (active) {
  assert.ok(hasPublicationKind("cs", "spells"));
  assert.ok(hasPublicationKind("cs", "items"));
  assert.equal(hasPublicationKind("cs", "monsters"), false);
}
for (const feat of feats) {
  const key = "odm-expanded:" + slug(feat.name);
  const fields = tables.feats[key].fields;
  for (const field of fields) assert.equal(field.source, sourcePrint(feat[field.path[0]]), key);
  const row = { source: "open5e", documentSlug: "odm-expanded", slug: slug(feat.name), name: feat.name, data: feat };
  const entry = await reader.entry("feats", row);
  assert.deepEqual(entry.data, row.data, "canonical data must be unchanged");
  assert.notEqual(contentReadingData(entry).desc, feat.desc, feat.name);
  const changed = { ...row, data: { ...row.data, desc: "new English source" } };
  assert.equal(contentReadingData(await reader.entry("feats", changed)).desc, changed.data.desc);
  const homebrew = { ...row, source: "homebrew" };
  assert.equal(await reader.entry("feats", homebrew), homebrew);
}
const { textKey } = await import("../src/lib/language/text-logic.ts");
const authoredSpells = read("src/lib/srd/authored-spells.json").spells;
for (const spell of authoredSpells) {
  const slug = "odm-" + textKey(spell.name).replace(/[^a-z0-9]+/g, "-");
  const record = tables.spells["odm-expanded:" + slug];
  assert.ok(record, spell.name);
  for (const field of record.fields) assert.equal(field.source, sourcePrint(spell[field.path[0]]), spell.name);
  const row = { source: "open5e", documentSlug: "odm-expanded", slug, name: spell.name, data: spell };
  const entry = await reader.entry("spells", row);
  assert.deepEqual(entry.data, spell);
  assert.notEqual(contentReadingData(entry).desc, spell.desc);
}
// Optional integration test against the upstream reference pack. A newer
// release may legitimately invalidate individual fingerprints; the reader
// must show the live English in that case, not a stale translation.
const packPath = process.env.CONTENT_DB_PATH || new URL("../data/content/open5e.sqlite", import.meta.url);
if (existsSync(packPath)) {
  const { getEntryDetail } = await import("../src/lib/content/index.ts");
  const reference = createHash("sha256").update(readFileSync(packPath)).digest("hex") ===
    "5aa2c66610515fbbfa89d508580da2c7f41a12e2bca0398bda46e6ee50379b63";
  let matched = 0;
  let external = 0;
  for (const [key, record] of Object.entries(tables.spells)) {
    const row = getEntryDetail("spells", key.slice(key.indexOf(":") + 1));
    if (!row || row.documentSlug + ":" + row.slug !== key || row.name !== record.name) continue;
    const projected = await reader.entry("spells", row);
    assert.deepEqual(projected.data, row.data, key);
    const shown = contentReadingData(projected);
    for (const field of record.fields) {
      const at = (data) => field.path.reduce((node, part) => node?.[part], data);
      const english = at(row.data);
      const valid = sourcePrint(english) === field.source;
      assert.deepEqual(at(shown), valid ? field.translated : english, key + ":" + field.path.join("."));
      if (valid) {
        matched++;
        if (!["odm-expanded", "wotc-srd"].includes(row.documentSlug)) external++;
      }
    }
  }
  console.log(`Pack spell readings: ${matched} active fields, ${external} third-party fields`);
  if (reference) {
    assert.ok(matched >= 650, "reference pack should activate at least 650 spell fields");
    assert.ok(external >= 90, "reference pack should activate third-party spell fields");
  }
}
const book = read("src/lib/rulebook/srd-5.1.json");
const bless = book.pages.find(row => row.id === "bless");
const desc = bless.md.split("\n\n").slice(5).join("\n\n").split("\n\n***At Higher Levels***")[0];
const source = { source: "open5e", documentSlug: "wotc-srd", slug: "bless", name: "Bless", data: { desc, school: "enchantment", casting_time: "1 action" } };
const shown = await reader.entry("spells", source);
assert.deepEqual(shown.data, source.data);
assert.match(contentReadingData(shown).desc, /Požehnáš/);
installNameTables("cs", names);
assert.equal(contentName("spells", "Booming Blade", "cs"), "Dunivé ostří");
assert.equal(contentName("feats", "Athlete", "cs"), "Atlet");
assert.equal(subclassName("fighter", "Battle Master", "cs"), "Mistr boje");
assert.equal(classFeatureName("fighter", "Extra Attack", "cs"), "Útok navíc");
console.log("Czech publication reading: source fingerprints, edited and homebrew fallbacks, canonical mechanics and name catalogs passed");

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
const tables = Object.fromEntries(["archetypes", "backgrounds", "classes", "feats", "items", "monsters", "races", "spells"].map(kind => [kind, read("src/lib/content/reading-cs/" + kind + ".json")]));
const fixtureReaders = publicationReaders(Object.fromEntries(Object.entries(tables).map(([kind, data]) => [kind, async () => ({ default: data })])), { preserveMonsterData: true });
// Also run this in the clean repository without an applied patch. Once
// applied, verify the real registration, not just an injected fixture.
const active = hasPublicationKind("cs", "feats");
const reader = active ? publicationCatalog("cs") : fixtureReaders;
assert.ok(reader);
if (active) {
  assert.ok(hasPublicationKind("cs", "spells"));
  assert.ok(hasPublicationKind("cs", "items"));
  for (const kind of Object.keys(tables)) assert.ok(hasPublicationKind("cs", kind), kind);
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
  for (const field of record.fields) {
    // The served entry may receive a material component from the live pack
    // even when the bundled authored spell has no material field.
    if (field.path[0] === "material" && spell.material === undefined) continue;
    assert.equal(field.source, sourcePrint(spell[field.path[0]]), spell.name);
  }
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
  const { getEntryDetail, allPackSpells } = await import("../src/lib/content/index.ts");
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
  const materialMissing = [];
  let materialCount = 0;
  for (const row of allPackSpells()) {
    if (typeof row.data.material !== "string" || !row.data.material.trim()) continue;
    const field = tables.spells[row.documentSlug + ":" + row.slug]?.fields.find(f => f.path.join(".") === "material" && f.source === sourcePrint(row.data.material));
    if (field) {
      materialCount++;
      const projected = await reader.entry("spells", row);
      assert.equal(contentReadingData(projected).material, field.translated, row.name);
      assert.deepEqual(projected.data, row.data, row.name);
    } else materialMissing.push(row.documentSlug + ":" + row.slug);
  }
  if (reference) assert.deepEqual(materialMissing, ["wotc-srd:legend-lore"], "only the malformed English component remains untranslated");
  console.log(`Spell components: ${materialCount} active, ${materialMissing.length} missing`);

  // Every new kind is fingerprinted against the actual served English row.
  // Never project a changed value or return localized data to the engine.
  for (const kind of ["archetypes", "backgrounds", "classes", "feats", "items", "monsters", "races"]) {
    let count = 0;
    for (const [key, record] of Object.entries(tables[kind])) {
      if (kind === "feats" && key.startsWith("odm-expanded:")) continue;
      const row = getEntryDetail(kind, key.slice(key.indexOf(":") + 1));
      if (!row || row.documentSlug + ":" + row.slug !== key || row.name !== record.name) {
        assert.ok(!reference, "missing reference row: " + key);
        continue;
      }
      const projected = await reader.entry(kind, row);
      assert.deepEqual(projected.data, row.data, key);
      const shown = contentReadingData(projected);
      const paths = new Set();
      for (const field of record.fields) {
        const path = field.path.join(".");
        assert.ok(!paths.has(path), key + ":" + path);
        paths.add(path);
        const at = (data) => field.path.reduce((node, part) => node?.[part], data);
        const english = at(row.data);
        const valid = sourcePrint(english) === field.source;
        if (reference) assert.ok(valid, key + ":" + path);
        assert.deepEqual(at(shown), valid ? field.translated : english, key + ":" + path);
        if (valid) count++;
      }
    }
    console.log(`Pack ${kind} readings: ${count} active fields`);
  }
  const { getContentDb } = await import("../src/lib/content/db.ts");
  const missingItems = [];
  let itemCount = 0;
  for (const sql of getContentDb().prepare("SELECT slug, name, document_slug FROM items").all()) {
    const row = getEntryDetail("items", sql.slug);
    if (!row || row.documentSlug !== sql.document_slug || row.slug !== sql.slug || row.name !== sql.name) continue;
    if (typeof row.data.desc !== "string" || !row.data.desc.trim()) continue;
    const key = row.documentSlug + ":" + row.slug;
    const record = tables.items[key];
    const field = record?.name === row.name && record.fields.find(f => f.path.join(".") === "desc" && f.source === sourcePrint(row.data.desc));
    if (!field) { missingItems.push(key); continue; }
    const projected = await reader.entry("items", row);
    assert.deepEqual(projected.data, row.data, key);
    assert.equal(contentReadingData(projected).desc, field.translated, key);
    itemCount++;
  }
  if (reference) {
    assert.deepEqual(missingItems, [], "all served reference item descriptions should be translated");
    assert.equal(itemCount, 1593);
  }
  console.log(`Item descriptions: ${itemCount} active, ${missingItems.length} missing`);
  if (active && reference) {
    const { describeContentEntry } = await import("../src/lib/help/index.ts");
    const { monsterBlockText } = await import("../src/lib/help/monster-block-text.ts");
    const t = Object.assign((key, vars) => key.replace(/\{([^}]+)\}/g, (_, name) => String(vars?.[name] ?? "")), { locale: "cs" });
    const dataFor = async (kind, slug) => contentReadingData(await reader.entry(kind, getEntryDetail(kind, slug)));
    const elf = describeContentEntry(await dataFor("races", "elf"), undefined, t);
    assert.match(elf, /Vidění ve tmě/);
    assert.match(elf, /Bystré smysly/);
    const acolyte = describeContentEntry(await dataFor("backgrounds", "acolyte"), undefined, t);
    assert.match(acolyte, /Útočiště věřících/);
    assert.match(acolyte, /Doporučené charakteristiky akolyty/);
    const fighter = describeContentEntry(await dataFor("feats", "tenacious"), undefined, t);
    assert.match(fighter, /záchranných hodech/);
    const power = describeContentEntry(await dataFor("feats", "power-caster"), undefined, t);
    assert.match(power, /Zdvojnásob dosah/);
    const acid = await dataFor("items", "srd_acid");
    assert.match(acid.desc, /2k6 kyselinového zranění/);
    const orb = await dataFor("items", "orb-of-dragonkind");
    assert.match(orb.desc, /Přivolání draků/);
    assert.doesNotMatch(orb.desc, /undefined/);
    const goblin = monsterBlockText(await dataFor("monsters", "goblin"), t);
    assert.match(goblin, /Hbitý únik/);
    assert.match(goblin, /Krátký luk/);
  }
  if (reference) {
    assert.ok(matched >= 650, "reference pack should activate at least 650 spell fields");
    assert.ok(external >= 90, "reference pack should activate third-party spell fields");
  }
}
const wolf = tables.monsters["wotc-srd:wolf"];
const bite = wolf.fields.find(field => field.path.join(".") === "actions.0.desc");
assert.ok(bite);
const changedWolf = { source: "open5e", documentSlug: "wotc-srd", slug: "wolf", name: "Wolf",
  data: { actions: [{ name: "Bite", desc: "Changed attack", attack_bonus: 99 }] } };
assert.deepEqual(contentReadingData(await reader.entry("monsters", changedWolf)).actions[0].desc, "Changed attack");
assert.equal((await reader.entry("monsters", changedWolf)).data.actions[0].attack_bonus, 99);
const book = read("src/lib/rulebook/srd-5.1.json");
const bless = book.pages.find(row => row.id === "bless");
const desc = bless.md.split("\n\n").slice(5).join("\n\n").split("\n\n***At Higher Levels***")[0];
const source = { source: "open5e", documentSlug: "wotc-srd", slug: "bless", name: "Bless", data: { desc, school: "enchantment", casting_time: "1 action" } };
const shown = await reader.entry("spells", source);
assert.deepEqual(shown.data, source.data);
assert.match(contentReadingData(shown).desc, /Požehnáš/);
installNameTables("cs", names);
assert.equal(contentName("items", "Orb of Dragonkind", "cs"), "Dračí koule");
assert.equal(contentName("items", "Assassin's Blood", "cs"), "Vrahova krev");
assert.equal(contentName("feats", "Destiny’s Call", "cs"), "Volání osudu");
assert.equal(contentName("feats", "Power Caster", "cs"), "Mocný sesilatel");
assert.equal(contentName("spells", "Booming Blade", "cs"), "Dunivé ostří");
assert.equal(contentName("feats", "Athlete", "cs"), "Atlet");
assert.equal(subclassName("fighter", "Battle Master", "cs"), "Mistr boje");
assert.equal(classFeatureName("fighter", "Extra Attack", "cs"), "Útok navíc");
console.log("Czech publication reading: source fingerprints, edited and homebrew fallbacks, canonical mechanics and name catalogs passed");

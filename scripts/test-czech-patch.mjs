// Test the offline patch in an isolated source fixture, never modifying the
// developer's checkout (which may already have the patch applied).
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "ogm-czech-patch-"));
const files = [
  "scripts/apply-czech.mjs", "scripts/czech-fonts.json", "scripts/czech-ui-patch.json",
  ...new Set(JSON.parse(readFileSync(join(root, "scripts/czech-ui-patch.json"), "utf8")).map(entry => entry.file)),
  ...["ysabeau-office", "ysabeau-office-italic", "source-serif-4",
    "source-serif-4-italic", "cinzel", "geist-mono"].flatMap(name =>
      [`src/app/fonts/${name}.woff2`, `src/app/fonts/cs-${name}.woff2`]),
  "src/app/fonts/cs-fonts-LICENSE.txt",
  "src/lib/i18n/cs.json", "src/lib/content/names-cs.json", "src/lib/rulebook/srd-5.1-cs.json",
  "src/lib/i18n/translate.ts", "src/lib/i18n/catalog-loader.ts", "src/app/layout.tsx",
  "src/app/globals.css", "src/lib/request-locale.ts", "src/instrumentation.ts", "src/lib/messages-logic.ts",
  "src/app/settings/LanguageSection.tsx", "src/components/ui/LanguageFlag.tsx",
  "src/lib/content/names.ts", "src/lib/characters/class-words.ts",
  "src/app/characters/builder/LineageCarousel.tsx", "src/lib/gender.ts",
  "src/lib/rulebook/book.ts", "src/lib/pdf-import/vocabulary.ts",
  "src/lib/story-language-logic.ts", "src/lib/story-translation-logic.ts",
  "src/app/characters/builder/steps/ClassChoices.tsx",
  "src/app/characters/builder/RacialChoicesSection.tsx",
  "src/app/characters/builder/buildMath.ts",
  "src/app/characters/builder/steps/CallingStep.tsx",
  "src/app/characters/builder/steps/IdentityStep.tsx",
  "src/app/characters/builder/ContentPicker.tsx",
  "src/app/characters/builder/RacialCantripPicker.tsx",
  "src/app/characters/builder/BackgroundKitSection.tsx",
  "src/app/characters/builder/steps/SpellsGearStep.tsx",
  "src/lib/help/index.ts",
  "src/lib/content/publication-locales.ts", "src/lib/content/publication-catalogs.ts",
  "src/lib/content/reading-cs/archetypes.json", "src/lib/content/reading-cs/backgrounds.json", "src/lib/content/reading-cs/classes.json", "src/lib/content/reading-cs/feats.json", "src/lib/content/reading-cs/items.json", "src/lib/content/reading-cs/monsters.json", "src/lib/content/reading-cs/races.json", "src/lib/content/reading-cs/spells.json",
  "src/lib/dm/direct-npc-question.ts", "src/app/licenses/page.tsx", "src/lib/i18n/cs-catalog.ts",
];
const run = (...args) => spawnSync(process.execPath, [join(dir, files[0]), ...args], { encoding: "utf8" });
const success = (...args) => {
  const result = run(...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
const snapshot = () => files.map(file => existsSync(join(dir, file)) ? readFileSync(join(dir, file)) : null);
try {
  for (const file of files) {
    if (!existsSync(join(root, file))) continue;
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    copyFileSync(join(root, file), join(dir, file));
  }
  success("--undo");
  const windowsFile = join(dir, "src/lib/i18n/translate.ts");
  writeFileSync(windowsFile, readFileSync(windowsFile, "utf8").replace(/\r?\n/g, "\r\n"));
  const baseline = snapshot();
  assert.match(success("--check"), /Preflight OK/);
  assert.deepEqual(snapshot(), baseline, "dry run never writes");
  assert.match(success(), /Czech patch applied/);
  const patched = snapshot();
  assert.match(readFileSync(windowsFile, "utf8"), /"ru", "cs"/);
  assert.ok(existsSync(join(dir, "src/lib/i18n/cs-catalog.ts")));
  const classChoices = readFileSync(join(dir, "src/app/characters/builder/steps/ClassChoices.tsx"), "utf8");
  assert.ok(classChoices.includes('(locale === "zh" || locale === "cs") && !isPoolKind(slot.kind)'));
  const lineageChoices = readFileSync(join(dir, "src/app/characters/builder/RacialChoicesSection.tsx"), "utf8");
  assert.ok(lineageChoices.includes('(locale === "zh" || locale === "cs") && !race.id.startsWith("homebrew:")'));
  const help = readFileSync(join(dir, "src/lib/help/index.ts"), "utf8");
  assert.ok(help.includes('translateContext(t.locale, material, "spell.metadata.material")'));
  const catalog = JSON.parse(readFileSync(join(dir, "src/lib/i18n/cs.json"), "utf8"));
  assert.equal(catalog.contexts["A bit of bat fur."]["spell.metadata.material"], "kousek netopýří srsti");
  assert.equal(catalog.contexts["a diamond worth at least 50 gp"]["spell.metadata.material"], "diamant v hodnotě alespoň 50 zl");
  assert.equal(catalog.contexts["a diamond worth at least 500 gp, consumed"]["spell.metadata.material"], "diamant v hodnotě alespoň 500 zl, který se spotřebuje");
  const publicationLocales = readFileSync(join(dir, "src/lib/content/publication-locales.ts"), "utf8");
  assert.ok(publicationLocales.includes('["ru", "zh", "cs"] as const'));
  const publicationCatalogs = readFileSync(join(dir, "src/lib/content/publication-catalogs.ts"), "utf8");
  for (const kind of ["archetypes", "backgrounds", "classes", "feats", "items", "monsters", "races", "spells"]) {
    assert.ok(publicationCatalogs.includes(`./reading-cs/${kind}.json`));
    const reading = JSON.parse(readFileSync(join(dir, `src/lib/content/reading-cs/${kind}.json`), "utf8"));
    assert.ok(Object.keys(reading).length > 0);
    for (const [key, record] of Object.entries(reading)) {
      assert.ok(key.includes(":") && record.name && record.fields.length);
      for (const field of record.fields) assert.ok(field.path.length && field.source && field.translated);
    }
  }
  const css = readFileSync(join(dir, "src/app/globals.css"), "utf8");
  const fonts = css.match(/html:lang\(cs\)\s*\{([^}]+)\}/)?.[1];
  assert.ok(fonts, "Czech font override is language-scoped");
  assert.match(fonts, /--font-ui: "OGM Czech Ysabeau Office", system-ui, sans-serif;/);
  assert.match(fonts, /--font-display: "OGM Czech Cinzel",/);
  assert.match(fonts, /--font-source-serif: "OGM Czech Source Serif 4",/);
  assert.match(fonts, /--font-code-face: "OGM Czech Geist Mono",/);
  assert.match(css, /html\[data-lettering="plain"\] body \{/);
  const bundle = JSON.parse(readFileSync(join(dir, "scripts/czech-fonts.json"), "utf8"));
  for (const font of bundle.fonts) {
    assert.deepEqual(readFileSync(join(dir, "src/app/fonts", font.name)), Buffer.from(font.data, "base64"));
    assert.ok(css.includes(font.unicodeRange));
    assert.ok(css.includes(`url("./fonts/${font.name}")`));
  }
  assert.ok(existsSync(join(dir, "src/app/fonts/cs-fonts-LICENSE.txt")));


  assert.match(success(), /already applied/);
  assert.deepEqual(snapshot(), patched, "repeated apply is a no-op");
  assert.match(success("--undo", "--check"), /Preflight OK/);
  assert.deepEqual(snapshot(), patched);
  success("--undo");
  assert.deepEqual(snapshot(), baseline, "undo restores original bytes, including CRLF");
  assert.match(success("--undo"), /already removed/);

  // Simulate an upstream change late in preflight: none of the earlier
  // otherwise applicable changes may be written.
  const changed = join(dir, "src/lib/dm/direct-npc-question.ts");
  writeFileSync(changed, readFileSync(changed, "utf8").replace('ru: "Не могу сказать наверняка."', 'ru: "changed upstream"'));
  const incompatible = snapshot();
  const fail = run();
  assert.equal(fail.status, 1, fail.stdout + fail.stderr);
  assert.match(fail.stderr, /unexpected anchor/);
  assert.deepEqual(snapshot(), incompatible, "incompatible checkout is not partially patched");
  console.log("test-czech-patch: dry-run, apply, idempotence, undo, CRLF and incompatible-source checks passed");
} finally {
  rmSync(dir, { recursive: true, force: true });
}

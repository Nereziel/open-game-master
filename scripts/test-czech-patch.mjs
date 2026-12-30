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
  "scripts/apply-czech.mjs",
  "src/lib/i18n/cs.json", "src/lib/content/names-cs.json", "src/lib/rulebook/srd-5.1-cs.json",
  "src/lib/i18n/translate.ts", "src/lib/i18n/catalog-loader.ts", "src/app/layout.tsx",
  "src/app/globals.css", "src/lib/request-locale.ts", "src/instrumentation.ts", "src/lib/messages-logic.ts",
  "src/app/settings/LanguageSection.tsx", "src/components/ui/LanguageFlag.tsx",
  "src/lib/content/names.ts", "src/lib/characters/class-words.ts",
  "src/app/characters/builder/LineageCarousel.tsx", "src/lib/gender.ts",
  "src/lib/rulebook/book.ts", "src/lib/pdf-import/vocabulary.ts",
  "src/lib/story-language-logic.ts", "src/lib/story-translation-logic.ts",
  "src/lib/dm/direct-npc-question.ts", "src/app/licenses/page.tsx", "src/lib/i18n/cs-catalog.ts",
];
const run = (...args) => spawnSync(process.execPath, [join(dir, files[0]), ...args], { encoding: "utf8" });
const success = (...args) => {
  const result = run(...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
const snapshot = () => files.map(file => existsSync(join(dir, file)) ? readFileSync(join(dir, file), "utf8") : null);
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
  const css = readFileSync(join(dir, "src/app/globals.css"), "utf8");
  const fonts = css.match(/html:lang\(cs\)\s*\{([^}]+)\}/)?.[1];
  assert.ok(fonts, "Czech font override is language-scoped");
  assert.match(fonts, /--font-ui: "Segoe UI", system-ui, sans-serif;/);
  assert.match(fonts, /--font-display: Georgia,/);
  assert.match(fonts, /--font-source-serif: Georgia,/);
  assert.match(fonts, /--font-code-face: Consolas,/);
  assert.match(css, /html\[data-lettering="plain"\] body \{/);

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

// Czech presentation and narration vocabulary without changing engine names.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
register("./lib/register-routes.mjs", import.meta.url);

await import("../src/lib/i18n/cs-catalog.ts");
const { translate } = await import("../src/lib/i18n/translate.ts");
const { spellSupportFor, spellSupportWord } = await import("../src/lib/srd/spell-support.ts");
const { narrationItemAlias } = await import("../src/lib/dm/czech-narration-item.ts");
const { languageDirective } = await import("../src/lib/dm/table-language-logic.ts");
const { withoutAsides, metaQuotes } = await import("../src/lib/dm/claims-logic.ts");
const { tradeOfferDisplay, tradeNoteDisplay } = await import("../src/lib/i18n/trade-display.ts");

const light = spellSupportFor("Light");
assert.ok(light);
assert.equal(spellSupportWord(light), "partly by hand");
assert.equal(translate("cs", spellSupportWord(light)), "část řeší PJ");
assert.equal(translate("cs", light.manual), "Nepřátelský tvor, který předmět drží nebo nosí, se může účinku vyhnout záchranným hodem na Obratnost. Tento hod vyhodnocuje PJ.");
assert.equal(translate("en", light.manual), light.manual);
const supports = readFileSync(new URL("../src/lib/srd/spell-support.ts", import.meta.url), "utf8");
for (const match of supports.matchAll(/(?:PARTIAL|NARRATED)\("([^"]+)"\)/g)) {
  assert.notEqual(translate("cs", match[1]), match[1], "untranslated spell support: " + match[1]);
}
assert.equal(translate("cs", "Arrange"), "Seřadit");
assert.equal(translate("cs", "Done", { context: "action.done" }), "Hotovo");
assert.equal(translate("cs", "Drag a handle, or use the arrows."), "Přetáhni kartu za úchyt nebo použij šipky.");
assert.equal(translate("cs", "Move {name} up", { name: "Sera" }), "Posunout kartu postavy Sera nahoru");

const boots = { name: "Boots of Speed", qty: 1 };
const skin = { name: "Waterskin", qty: 1 };
assert.equal(narrationItemAlias(boots, "czech"), " (Czech narration: Boty rychlosti)");
assert.equal(narrationItemAlias(skin, "czech"), " (Czech narration: Měch na vodu)");
assert.equal(narrationItemAlias(boots, "english"), "");
assert.equal(narrationItemAlias(boots, "french"), "");
assert.equal(narrationItemAlias({ ...boots, identified: false }, "czech"), "");
assert.equal(narrationItemAlias({ ...boots, slug: "homebrew:my-boots" }, "czech"), "");
assert.equal(narrationItemAlias({ name: "Sera's own relic" }, "czech"), "");
assert.equal(boots.name, "Boots of Speed");
assert.match(languageDirective("czech"), /CZECH PROSE:[\s\S]*Boty rychlosti|CZECH PROSE:[\s\S]*boty rychlosti/);
assert.match(languageDirective("czech"), /exact-match tool arguments/);
assert.doesNotMatch(languageDirective("french"), /CZECH PROSE/);
assert.equal(languageDirective("english"), "");

const aside = "Přenáším k ní věci, které výslovně sebrala, a zároveň sleduji zvuky z kostnice.";
const story = "Sera bere boty rychlosti.";
assert.deepEqual(metaQuotes(aside + " " + story, "czech"), [aside]);
assert.equal(withoutAsides(aside + " " + story, [], "czech"), story);
assert.equal(withoutAsides("„Přenáším k ní věci, které výslovně sebrala.“", [], "czech"), "„Přenáším k ní věci, které výslovně sebrala.“");
assert.equal(withoutAsides("Slyším kroky v kryptě.", [], "czech"), "Slyším kroky v kryptě.");
assert.equal(withoutAsides("Přesunu předměty do inventáře. " + story, [], "czech"), story);
const sera = { name: "Sera", equipment: [boots] };
const kara = { name: "Kara", equipment: [] };
const offer = { toCharacterId: "kara", give: [{ name: boots.name, qty: 1 }], giveCp: 0, want: [], wantCp: 100 };
assert.equal(tradeOfferDisplay(offer, sera, kara, "cs"), "Sera nabízí: Boty rychlosti; Kara má dát: 1 zl");
assert.equal(tradeOfferDisplay(offer, sera, kara, "en"), "Sera offers Boots of Speed to Kara for 1 gp");
assert.equal(tradeNoteDisplay("Kara accepted the offer: Sera offers nothing to Kara for 1 gp.", "cs"), "Nabídku přijala postava Kara: Sera nabízí: nic; Kara má dát: 1 zl.");
assert.equal(tradeNoteDisplay("The offer \"Sera offers nothing to Kara for 1 gp\" could not be applied (Fallen characters cannot trade). Nothing changed.", "cs"), "Obchod se nepodařilo uskutečnit: Sera nabízí: nic; Kara má dát: 1 zl. Nic se nezměnilo. Padlé postavy nemohou obchodovat.");
console.log("Czech session prose checks passed.");

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "vitest";
import catalog from "./cs-catalog-data";
import generatedCatalog from "./cs.json";
import authoredSubclassText from "./authored-subclass-text-cs.json";
import { installCatalog, translate } from "./translate";

const reviewedLabels = [
  ["Prepared list full", "Více kouzel připravit nelze"],
  ["Choose which die counts", "Vyber, která kostka platí"],
  ["Choose which die counts.", "Vyber, která kostka platí."],
  ["Fit board", "Zobrazit celou mapu"],
  ["Fit the whole board", "Zobrazit celou mapu"],
  ["Draw on the board", "Kreslit na mapu"],
  ["Enlarge battle map", "Zvětšit bojovou mapu"],
  ["Painted battle maps", "Ilustrované bojové mapy"],
  ["Change this square", "Změnit toto pole"],
  ["Point at a tile", "Ukázat na pole"],
  ["Tap a tile to point at it.", "Klepnutím na pole na něj ukážeš."],
  ["Now tap the tile it stands on.", "Teď klepni na pole, na kterém stojí."],
  ["names on tiles", "jména na polích"],
  ["The keys work while the board is lit: click it, or Tab to it.", "Ovládání klávesnicí funguje, když je mapa vybraná. Klikni na ni nebo ji vyber klávesou Tab."],
  ["New lore entry", "Nový záznam o světě"],
  ["Lore: {title}", "Záznam o světě: {title}"],
  ["Facts and lore:", "Fakta a informace o světě:"],
  [" World entries that link to it keep the link: {names}.", " Odkazy v záznamech o světě zůstanou zachované: {names}."],
  ["Add a beat", "Přidat dějový bod"],
  ["Reword this beat", "Přeformulovat dějový bod"],
  ["What happens in this beat", "Co se v tomto dějovém bodě stane"],
  ["The scene somebody has been waiting for. Becomes an arc beat.", "Scéna, na kterou někdo čekal. Stane se dějovým bodem příběhového oblouku."],
  ["What is already true when the campaign opens. Becomes a lore entry.", "Co ve světě platí už na začátku kampaně. Vznikne z toho záznam o světě."],
  ["Somewhere the party can stand. Becomes a lore entry.", "Místo, kde se družina může nacházet. Vznikne z něj záznam o světě."],
] as const;

describe("Czech runtime wording refinements", () => {
  beforeEach(() => installCatalog("cs", catalog));

  for (const [english, czech] of reviewedLabels) {
    it(`uses reviewed Czech wording for "${english}" without changing English`, () => {
      assert.equal(translate("cs", english), czech);
      assert.equal(translate("en", english), english);
    });
  }

  it("only overrides messages present in the generated catalog", () => {
    for (const [english] of reviewedLabels) {
      assert.ok(Object.hasOwn(generatedCatalog.messages, english), english);
    }
  });

  it("preserves placeholders and surrounding whitespace in each reviewed message", () => {
    for (const [english] of reviewedLabels) {
      const czech = translate("cs", english);
      assert.deepEqual(
        czech.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [],
        english.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [],
        english,
      );
      assert.equal(czech.match(/^\s*/)?.[0], english.match(/^\s*/)?.[0], english);
      assert.equal(czech.match(/\s*$/)?.[0], english.match(/\s*$/)?.[0], english);
    }
  });

  it("keeps the world record title when formatting its label", () => {
    assert.equal(
      translate("cs", "Lore: {title}", { title: "Ztracená věž" }),
      "Záznam o světě: Ztracená věž",
    );
    assert.equal(
      translate("en", "Lore: {title}", { title: "The lost tower" }),
      "Lore: The lost tower",
    );
  });

  it("keeps linked record names and the space joining the deletion warning", () => {
    const key = " World entries that link to it keep the link: {names}.";
    assert.equal(
      translate("cs", key, { names: "Věž, Stráž" }),
      " Odkazy v záznamech o světě zůstanou zachované: Věž, Stráž.",
    );
    assert.equal(
      translate("en", key, { names: "Tower, Guard" }),
      " World entries that link to it keep the link: Tower, Guard.",
    );
  });

  it("preserves every other generated message", () => {
    const reviewed = new Set<string>(reviewedLabels.map(([english]) => english));
    const messages: Record<string, string> = catalog.messages;
    for (const [key, text] of Object.entries(generatedCatalog.messages)) {
      if (!reviewed.has(key)) assert.equal(messages[key], text, key);
    }
  });

  it("keeps authored subclass prose when the generated catalog has no entry", () => {
    const messages: Record<string, string> = catalog.messages;
    for (const [key, text] of Object.entries(authoredSubclassText)) {
      if (!Object.hasOwn(generatedCatalog.messages, key)) {
        assert.equal(messages[key], text, key);
      }
    }
  });

  it("preserves the generated contextual translations and plural forms", () => {
    assert.deepEqual(catalog.contexts, generatedCatalog.contexts);
    assert.deepEqual(catalog.plurals, generatedCatalog.plurals);
  });
});

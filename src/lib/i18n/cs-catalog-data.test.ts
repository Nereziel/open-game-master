import assert from "node:assert/strict";
import { describe, it } from "vitest";
import catalog from "./cs-catalog-data";
import generatedCatalog from "./cs.json";
import authoredSubclassText from "./authored-subclass-text-cs.json";
import { installCatalog, translate } from "./translate";

describe("Czech runtime wording refinements", () => {
  it("explains that the preparation limit applies to spells", () => {
    installCatalog("cs", catalog);
    assert.equal(translate("cs", "Prepared list full"), "Více kouzel připravit nelze");
    assert.equal(translate("en", "Prepared list full"), "Prepared list full");
  });

  it("explains which die is counted without changing the English label", () => {
    installCatalog("cs", catalog);
    assert.equal(translate("cs", "Choose which die counts"), "Vyber, která kostka platí");
    assert.equal(translate("en", "Choose which die counts"), "Choose which die counts");
  });

  it("preserves every other generated message", () => {
    const reviewed = new Set(["Prepared list full", "Choose which die counts"]);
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

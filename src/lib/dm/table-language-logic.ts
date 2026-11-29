// The table-language directive: what tells every model call that writes for
// people which language the table plays in, and which words must stay the
// engine's own. Pure and alias-free so scripts/test-table-language.mjs can
// load it directly.
//
// One wording for every prose call: what stays English (anything the engine
// looks up by name) is the same everywhere, and a second wording would
// drift. It names no section of the DM's prompt, since most prose calls are
// not the DM turn, and no rule for image prompts, which every image job
// rewrites into English (src/lib/image-english.ts). English tables get no
// directive, so their prompts are unchanged.

import { TABLE_LANGUAGE_NAMES, type TableLanguage } from "../schemas/game-settings-options.ts";

export function languageDirective(language: TableLanguage): string {
  if (language === "english") {
    return "";
  }
  const name = TABLE_LANGUAGE_NAMES[language].english;
  const directive = `TABLE LANGUAGE: The players read ${name}. Write everything they will read in ${name}: narration, dialogue, and any new text you put in a tool argument or a reply field (a name you invent, a summary, a reason, a note). Never translate what the game matches exactly: names it already knows (characters, spells, items, conditions, creatures, skills), copied as the game writes them, or by their English rules name if it has not listed them yet; and every listed value and JSON key, written exactly as listed. If unsure whether the game matches a name, use English. In narration, call things by their ${name} names.`;
  if (language !== "czech") return directive;
  return directive + "\n\nCZECH PROSE: Write idiomatic, grammatically correct Czech with diacritics. Inflect nouns, character names and adjectives naturally for Czech cases and gender, keeping proper names recognizable. For example, use 'Sera sahá po Kaře' rather than malformed conjugation or declension. Use established Czech D&D terminology and the Czech narration labels alongside canonical item names when supplied. For example, Boots of Speed = boty rychlosti; Waterskin = měch na vodu. Inflect the Czech terms in the sentence. Keep canonical names and IDs exactly as supplied only in exact-match tool arguments, never mix English rules names into Czech public prose when a Czech name is available. Narrate the scene and confirmed consequences, not your internal plans, tool use or inventory bookkeeping. Do not speak as the GM about your own implementation steps (e.g. 'Přesunu předměty do inventáře a zkontroluji stav postavy.'). Describe what actually happens after the engine confirms it. Preserve legitimate character dialogue and requested out-of-character answers. Use natural Czech questions, not English word order.";
}

// A prose call's system prompt with the directive appended: unchanged for an
// English table.
export function withLanguage(system: string, language: TableLanguage): string {
  const directive = languageDirective(language);
  return directive ? `${system}\n\n${directive}` : system;
}

// Generated English campaign messages must stay canonical for the GM, while
// a Czech reader sees the same facts in the transcript and join banner.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./lib/register-routes.mjs", import.meta.url);

const { JOIN_NOTE_PREFIX, LEAD_NOTE_PREFIX, systemNoteWords, latestUnintroducedJoin } = await import("../src/lib/campaign-types.ts");
const { INTRODUCE_JOINER_NOW, leadDirectionDisplay, partyNoteDisplay, cadenceReasonDisplay } = await import("../src/lib/i18n/session-note-display.ts");
const { translate } = await import("../src/lib/i18n/translate.ts");
await import("../src/lib/i18n/cs-catalog.ts");

const instruction = "Introduce them into the scene at the next natural moment.";
const instructionCs = "Uveď novou postavu do děje při nejbližší vhodné příležitosti.";
const past = "Vyrostla v kapli. Její zápis obsahuje {name}.\nA story in English.";
const raw = "Liora, a human cleric, joins the party, taking the place of Thane, who fell. Their backstory: " + past + " " + instruction;
const notice = { id: "join", authorType: "system", seq: 1, content: JOIN_NOTE_PREFIX + raw };
assert.equal(partyNoteDisplay(systemNoteWords(notice.content), "cs"),
  "Do družiny se připojuje Liora (Člověk, Klerik) namísto padlé postavy Thane. Minulost postavy: " + past + " " + instructionCs);
assert.equal(partyNoteDisplay(raw, "en"), raw);
assert.equal(notice.content, JOIN_NOTE_PREFIX + raw);
assert.equal(latestUnintroducedJoin([notice]), notice);

assert.equal(partyNoteDisplay("Mira, a human fighter, joins the party. " + instruction, "cs"),
  "Do družiny se připojuje Mira (Člověk, Bojovník). " + instructionCs);
assert.equal(partyNoteDisplay("Mira, a human Star Caller, joins the party. " + instruction, "cs"),
  "Do družiny se připojuje Mira (Člověk, Star Caller). " + instructionCs);
assert.equal(partyNoteDisplay("Mira, a Moonkin Star Caller, joins the party. " + instruction, "cs"),
  "Do družiny se připojuje Mira (Moonkin Star Caller). " + instructionCs);
assert.equal(partyNoteDisplay("The party rests beside an old chapel.", "cs"), "The party rests beside an old chapel.");
assert.equal(partyNoteDisplay("Mira brings a companion into the party: Rowan, a human cleric. " + instruction, "cs"),
  "Mira přivádí do družiny společníka: Rowan (Člověk, Klerik). " + instructionCs);
assert.equal(partyNoteDisplay("A companion joins the party: Rowan, a human cleric. " + instruction, "cs"),
  "K družině se připojuje společník: Rowan (Člověk, Klerik). " + instructionCs);
assert.equal(partyNoteDisplay("Rowan is handed to the GM: from here they travel with the party as a companion, and the GM plays their turns.", "cs"),
  "Postavu Rowan přebírá PJ. Dál cestuje s družinou jako společník a její tahy hraje PJ.");
assert.equal(partyNoteDisplay("Mira's player is now the party lead.", "cs"), "Vedení družiny přebírá hráč postavy Mira.");
assert.equal(partyNoteDisplay("The party has a new lead.", "cs"), "Družina má nového vedoucího.");
assert.equal(partyNoteDisplay("Mira's player asks the GM to write a companion into the story at the next natural moment.", "cs"),
  "Hráč postavy Mira žádá PJ, aby při nejbližší vhodné příležitosti uvedl do příběhu společníka.");
assert.equal(partyNoteDisplay("A player asks the GM to write a temporary ally into the story at the next natural moment.", "cs"),
  "Hráč žádá PJ, aby při nejbližší vhodné příležitosti uvedl do příběhu dočasného spojence.");
assert.equal(partyNoteDisplay("The party lead sends Rowan on their way; they leave the party.", "cs"),
  "Vedoucí družiny posílá postavu Rowan vlastní cestou. Postava opouští družinu.");

assert.equal(INTRODUCE_JOINER_NOW, "Introduce the newly joined character into the scene now.");
const direction = LEAD_NOTE_PREFIX + INTRODUCE_JOINER_NOW;
assert.equal(leadDirectionDisplay(direction.slice(LEAD_NOTE_PREFIX.length), "cs"), "Uveď nově příchozí postavu do děje hned teď.");
assert.equal(leadDirectionDisplay(INTRODUCE_JOINER_NOW, "en"), INTRODUCE_JOINER_NOW);
assert.equal(leadDirectionDisplay("Introduce a new character tomorrow.", "cs"), "Introduce a new character tomorrow.");
assert.equal(leadDirectionDisplay(INTRODUCE_JOINER_NOW + " Keep this secret.", "cs"), INTRODUCE_JOINER_NOW + " Keep this secret.");
assert.equal(translate("cs", "Let the GM do it"), "Nechat to na PJ");
assert.equal(translate("cs", "A new adventurer"), "Nová postava v družině");
assert.equal(translate("cs", "Write intro"), "Napsat uvedení");
assert.equal(cadenceReasonDisplay("1 player action since anything was written down.", "cs"), "Počet akcí hráčů od posledního zápisu příběhu: 1.");
assert.equal(cadenceReasonDisplay("10 player actions since anything was written down.", "cs"), "Počet akcí hráčů od posledního zápisu příběhu: 10.");
assert.equal(cadenceReasonDisplay("1 roll since anything was written down.", "cs"), "Počet hodů od posledního zápisu příběhu: 1.");
assert.equal(cadenceReasonDisplay("13 rolls since anything was written down.", "cs"), "Počet hodů od posledního zápisu příběhu: 13.");
assert.equal(cadenceReasonDisplay("13 rolls since anything was written down.", "en"), "13 rolls since anything was written down.");

// Both display surfaces use the same helper. The request keeps the original
// direction, not the translated text that the player reads later.
const banner = readFileSync(new URL("../src/app/campaigns/[campaignId]/NewAdventurerBanner.tsx", import.meta.url), "utf8");
const transcript = readFileSync(new URL("../src/app/campaigns/[campaignId]/MessageParts.tsx", import.meta.url), "utf8");
assert.match(banner, /content: INTRODUCE_JOINER_NOW/);
assert.match(banner, /partyNoteDisplay\(text, t\.locale\)/);
assert.match(banner, /t\("Let the GM do it"\)/);
assert.match(transcript, /leadDirectionDisplay\(content\.slice\(LEAD_NOTE_PREFIX\.length\), t\.locale\)/);
assert.match(transcript, /partyNoteDisplay\(tradeNoteDisplay\(raw, t\.locale\), t\.locale\)/);
console.log("Session-note localization checks passed.");

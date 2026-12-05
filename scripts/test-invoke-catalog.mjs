// The drift guard between the two callers of the engine.
//
// The AI DM reaches the rules engine through tool calls; a human DM reaches
// it through the console, which renders itself from the adjudication
// catalog. A tool added for the model and not added to the catalog leaves a
// person unable to do something the machine can, which is the one failure
// human-DM mode exists to prevent. This test reads the tool names out of the
// source TEXTUALLY rather than importing the tool modules, because those
// modules pull in the database layer and this check has no business opening
// one.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "node:module";

register("./lib/register-alias.mjs", import.meta.url);

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const { ADJUDICATIONS, ADJUDICATION_NAMES, adjudication, checkArgs, consoleAdjudications, selectValue } =
  await import("../src/lib/dm/invoke-catalog.ts");
// Names retired into a merged tool (issue #471): still engine actions, never
// offered, so neither a form of their own nor a tool the scan should count.
const { RETIRED_TOOLS } = await import("../src/lib/dm/tool-merge-logic.ts");
const { consoleSummonShown, mixRecord } = await import("../src/lib/battlemap/hand-summon.ts");
const { summonCatalogue, summonSpellFor } = await import("../src/lib/srd/summon-spells.ts");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
}

// Every `_TOOL_NAMES = [...]` array and every `name: "..."` inside a tool
// definition the model is handed.
function toolNamesIn(relative) {
  const source = read(relative);
  const names = new Set();
  for (const match of source.matchAll(/TOOL_NAMES\s*=\s*(?:new Set\()?\[([^\]]*)\]/g)) {
    for (const quoted of match[1].matchAll(/"([a-z_]+)"/g)) {
      names.add(quoted[1]);
    }
  }
  // Tool definitions: `name: "x"` on the line after `function: {`.
  for (const match of source.matchAll(/function:\s*\{\s*\n\s*name:\s*"([a-z_]+)"/g)) {
    names.add(match[1]);
  }
  // The `tool("name", ...)` helper mutations.ts builds its list with.
  for (const match of source.matchAll(/^\s*tool\(\s*\n?\s*"([a-z_]+)"/gm)) {
    names.add(match[1]);
  }
  return names;
}

const TOOL_SOURCES = [
  "src/lib/dm/mutations.ts",
  "src/lib/dm/encounter-tools.ts",
  "src/lib/dm/encounter-tool-defs.ts",
  "src/lib/dm/encounter-tools-extra.ts",
  "src/lib/dm/legendary-tools.ts",
  "src/lib/dm/intent-tools.ts",
  "src/lib/dm/action-tools.ts",
  "src/lib/dm/check-tools.ts",
  "src/lib/dm/hazard-tools.ts",
  "src/lib/dm/rest-tools.ts",
  "src/lib/dm/pet-tools.ts",
  "src/lib/dm/social-tools.ts",
  "src/lib/dm/npc-state-tools.ts",
  "src/lib/dm/relationship-tools.ts",
  "src/lib/dm/world-tools.ts",
  "src/lib/dm/party-tools.ts",
  "src/lib/dm/effect-tools.ts",
  "src/lib/dm/scene-tools.ts",
  "src/lib/dm/ambience-tools.ts",
  "src/lib/dm/mount-tools.ts",
  "src/lib/dm/gear-tool.ts",
  "src/lib/dm/resource-tools.ts",
  "src/lib/dm/resource-tool-defs.ts",
  "src/lib/dm/companion-tools.ts",
  "src/lib/dm/cast-tools.ts",
  "src/lib/dm/prompt.ts",
  "src/lib/dm/note-tools.ts",
  "src/lib/dm/lore-search.ts",
  "src/lib/dm/prep-card-tool.ts",
  "src/lib/dm/binder-tools.ts",
  "src/lib/dm/faction-tools.ts",
  "src/lib/dm/shop-tools.ts",
  "src/lib/dm/settlement-tools.ts",
  "src/lib/dm/split-damage.ts",
  "src/lib/dm/explore-tools.ts",
  "src/lib/dm/merged-tool-defs.ts",
  "src/lib/image-tool.ts",
];

const aiToolNames = new Set();
for (const source of TOOL_SOURCES) {
  for (const name of toolNamesIn(source)) {
    if (!Object.hasOwn(RETIRED_TOOLS, name)) {
      aiToolNames.add(name);
    }
  }
}

// The two name sets invoke-dispatch routes on before it reaches its switch,
// read out of their own declarations. ENCOUNTER_TOOL_NAMES spreads two more
// lists, so those are read too.
function namedList(relative, constName) {
  const match = new RegExp(`${constName}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(read(relative));
  const names = match ? [...match[1].matchAll(/"([a-z_]+)"/g)].map((entry) => entry[1]) : [];
  // A regex that quietly matched nothing would make the dispatch check below
  // pass for the wrong reason.
  assert.ok(names.length > 0, `found no names in ${constName}`);
  return names;
}

const routedBySet = new Set([
  ...namedList("src/lib/dm/mutations.ts", "MUTATION_TOOL_NAMES"),
  ...namedList("src/lib/dm/encounter-tools.ts", "ENCOUNTER_TOOL_NAMES"),
  ...namedList("src/lib/dm/encounter-tools-extra.ts", "EXTRA_ENCOUNTER_TOOL_NAMES"),
  ...namedList("src/lib/dm/action-tools.ts", "ACTION_TOOL_NAMES"),
  // Lifting, lifestyles, downtime and afflictions: invoke-dispatch routes
  // EXPLORE_TOOL_NAMES to handleExploreCall before its switch.
  ...namedList("src/lib/dm/explore-tools.ts", "EXPLORE_TOOL_NAMES"),
]);

test("the tool scan actually found the tools", () => {
  // A regex that quietly matches nothing would make every check below pass.
  assert.ok(aiToolNames.size > 40, `only found ${aiToolNames.size} tool names`);
  for (const anchor of ["apply_damage", "pc_attack", "request_roll", "send_whisper"]) {
    assert.ok(aiToolNames.has(anchor), `scan missed ${anchor}`);
  }
});

test("every tool the model is offered has a catalog entry", () => {
  const missing = [...aiToolNames].filter((name) => !ADJUDICATION_NAMES.includes(name)).sort();
  assert.deepEqual(
    missing,
    [],
    `these tools exist for the AI DM but not for a human one: ${missing.join(", ")}`,
  );
});

test("no catalog entry invents an action the engine cannot perform", () => {
  const unknown = ADJUDICATION_NAMES.filter((name) => !aiToolNames.has(name)).sort();
  assert.deepEqual(unknown, [], `catalog lists actions no handler answers: ${unknown.join(", ")}`);
});

test("names are unique", () => {
  assert.equal(new Set(ADJUDICATION_NAMES).size, ADJUDICATION_NAMES.length);
});

test("every entry is renderable", () => {
  for (const entry of ADJUDICATIONS) {
    assert.ok(entry.label, `${entry.name} has no label`);
    assert.ok(entry.summary, `${entry.name} has no summary`);
    assert.ok(entry.category, `${entry.name} has no category`);
    // Every entry is offered as a form, so every entry needs fields.
    assert.ok(entry.fields.length > 0, `${entry.name} is offered with no fields`);
    const fieldNames = entry.fields.map((field) => field.name);
    assert.equal(new Set(fieldNames).size, fieldNames.length, `${entry.name} repeats a field`);
    for (const field of entry.fields) {
      assert.ok(field.label, `${entry.name}.${field.name} has no label`);
      if (field.kind === "select") {
        assert.ok(field.options?.length, `${entry.name}.${field.name} is a select with no options`);
      }
    }
  }
});

test("lookup finds an entry and refuses an unknown one", () => {
  assert.equal(adjudication("apply_damage")?.category, "party");
  assert.equal(adjudication("no_such_tool"), null);
  assert.equal(adjudication(""), null);
});

test("the pre-flight check catches what a form can get wrong", () => {
  const damage = adjudication("apply_damage");
  assert.match(checkArgs(damage, {}), /needs character/i);
  assert.match(
    checkArgs(damage, { characterId: "c1" }),
    /needs damage/i,
  );
  assert.equal(checkArgs(damage, { characterId: "c1", amount: 6 }), null);
  assert.match(
    checkArgs(damage, { characterId: "c1", amount: "six" }),
    /must be a number/,
  );
});

test("a select refuses a value outside its options", () => {
  const action = adjudication("take_action");
  assert.match(
    checkArgs(action, { characterId: "c1", action: "somersault" }),
    /must be one of/,
  );
  assert.equal(checkArgs(action, { characterId: "c1", action: "dodge" }), null);
});

test("a select's whole label is that option's value; a word of a label is refused with the value it stands for", () => {
  const stabilize = adjudication("stabilize");
  const how = stabilize.fields.find((field) => field.name === "method");
  assert.equal(selectValue(how, "check"), "check");
  assert.equal(selectValue(how, "Medicine check, DC 10"), "check");
  assert.equal(selectValue(how, "Spare the Dying"), "spell");
  // Every label of every select names its own option, and no other.
  for (const field of ADJUDICATIONS.flatMap((entry) => entry.fields)) {
    if (field.kind === "select" && field.options && !field.other) {
      for (const option of field.options) {
        assert.equal(selectValue(field, option.label), option.value, `${field.name}: ${option.label}`);
      }
    }
  }
  // Short of a whole label, the value stays as sent and checkArgs answers it.
  assert.equal(selectValue(how, "medicine"), "medicine");
  const refusal = checkArgs(stabilize, { characterId: "c1", healerId: "c2", method: "medicine" });
  assert.match(refusal, /must be one of: check, kit, spell\. For "medicine", send "check" \(Medicine check, DC 10\)\./);
  assert.equal(
    checkArgs(stabilize, { characterId: "c1", healerId: "c2", method: "bandage" }),
    "How must be one of: check, kit, spell.",
  );
  // A select that also takes a typed value keeps what was typed.
  const typed = ADJUDICATIONS.flatMap((entry) => entry.fields).find((field) => field.kind === "select" && field.other);
  const shown = typed.options.find((option) => option.label !== option.value);
  assert.equal(selectValue(typed, shown.label), shown.label);
});

test("a label's leading words as far as its value are that option; other words of a label are refused with the value, never left to the handler's schema", () => {
  const stabilize = adjudication("stabilize");
  const how = stabilize.fields.find((field) => field.name === "method");
  const send = (method) => checkArgs(stabilize, { characterId: "c1", healerId: "c2", method });
  assert.equal(selectValue(how, "Medicine check"), "check");
  assert.equal(selectValue(how, "medicine check, dc"), "check");
  assert.equal(selectValue(how, "Check"), "check");
  assert.equal(send("Medicine check"), null);
  // "medicine" stops short of the value: still the refusal with its hint.
  assert.equal(selectValue(how, "medicine"), "medicine");
  assert.match(send("medicine"), /For "medicine", send "check" \(Medicine check, DC 10\)\./);
  // Each of these holds a value's word, so the loose pre-flight passed it
  // and the handler's list refused it with a schema error.
  assert.equal(send("Medicine check DC 15"), 'How must be one of: check, kit, spell. For "Medicine check DC 15", send "check" (Medicine check, DC 10).');
  assert.equal(send("check, DC 10"), 'How must be one of: check, kit, spell. For "check, DC 10", send "check" (Medicine check, DC 10).');
  assert.equal(send("healer's kit"), `How must be one of: check, kit, spell. For "healer's kit", send "kit" (A use of their healer's kit).`);
  // Every select: its value in another case is that value, and its label's
  // leading words up to the value, where they stop short of the whole
  // label, name that option and no other.
  for (const field of ADJUDICATIONS.flatMap((entry) => entry.fields)) {
    if (field.kind !== "select" || !field.options || field.other) {
      continue;
    }
    for (const option of field.options) {
      assert.equal(selectValue(field, option.value.toUpperCase()), option.value, `${field.name}: ${option.value}`);
    }
  }
  // A value that only adds its own words to an option's speaks no label,
  // and stays for the handler to read as it always has: "dex save" is dex.
  const save = adjudication("cast_at_enemy").fields.find((field) => field.name === "saveAbility");
  const alone = { name: "x", label: "X", category: "combat", summary: "", fields: [save] };
  assert.equal(checkArgs(alone, { saveAbility: "dex save" }), null);
  assert.equal(selectValue(save, "dex save"), "dex save");
});

// "a grapple" is a run from the middle of Escape's label, "Escape a grapple
// or a spell's hold", and reads as the Grapple action: the refusal pointed it
// at "escape". Words from a label's middle that hold another option's value
// name neither option now; the values listed are the answer. A label's
// start, a run that reaches the value, or one that reads as no other option
// still names it.
test("a run from a label's middle that reads as another option points at neither: \"a grapple\" is not sent to Escape", () => {
  const take = adjudication("take_action");
  const actions = take.fields.find((field) => field.name === "action").options.map((option) => option.value).join(", ");
  for (const words of ["a grapple", "the creature they grapple", "grapple or a spell's hold"]) {
    assert.equal(checkArgs(take, { action: words }), `Action must be one of: ${actions}.`, words);
  }
  const ready = take.fields.find((field) => field.name === "readied");
  assert.equal(checkArgs({ ...take, fields: [ready] }, { readied: "a grapple" }), `Readied action must be one of: ${ready.options.map((option) => option.value).join(", ")}.`);
  const stash = adjudication("party_stash");
  assert.match(checkArgs(stash, { ...Object.fromEntries(stash.fields.filter((field) => field.required && field.name !== "do").map((field) => [field.name, "x"])), do: "Take money" }) ?? "", /For "Take money", send "withdraw"/);
  assert.match(checkArgs(take, { action: "a spell's hold" }) ?? "", /For "a spell's hold", send "escape" \(Escape a grapple or a spell's hold\)\.$/);
  const scene = adjudication("start_encounter").fields.find((field) => field.name === "scene");
  assert.match(checkArgs({ ...take, fields: [scene] }, { scene: "street" }) ?? "", /For "street", send "city" \(City street\)\.$/);
});

test("the console offers every entry exactly once", () => {
  // Not "every visible entry": nothing is hidden. If the engine can do it,
  // the person running the table can reach it.
  const groups = consoleAdjudications();
  const listed = groups.flatMap((group) => group.entries.map((entry) => entry.name));
  assert.deepEqual(listed.slice().sort(), ADJUDICATION_NAMES.slice().sort());
  assert.equal(new Set(listed).size, listed.length);
});

test("every catalog entry reaches a handler through the façade", () => {
  // The other direction of the same promise, and the one that was actually
  // broken: request_player_input and generate_image sat in the catalog, and
  // were offered as console forms, with no arm in the dispatcher to answer
  // them. A button that can only ever return "the engine has no action called
  // that" is worse than a missing button, because nothing looks wrong.
  //
  // Read textually for the same reason as the tool lists above: importing
  // invoke-dispatch pulls in the whole engine and opens a database.
  const cases = new Set(
    [...read("src/lib/dm/invoke-dispatch.ts").matchAll(/case "([a-z_]+)":/g)].map(
      (match) => match[1],
    ),
  );
  const dispatchable = new Set([...routedBySet, ...cases]);
  const orphans = ADJUDICATION_NAMES.filter((name) => !dispatchable.has(name)).sort();
  assert.deepEqual(orphans, [], `catalog entries with no dispatch arm: ${orphans.join(", ")}`);
});

test("every retired name still reaches its handler, and the tool that took its place has a form", () => {
  const cases = new Set(
    [...read("src/lib/dm/invoke-dispatch.ts").matchAll(/case "([a-z_]+)":/g)].map((match) => match[1]),
  );
  for (const [retired, merged] of Object.entries(RETIRED_TOOLS)) {
    assert.ok(!ADJUDICATION_NAMES.includes(retired), `${retired} is retired and offers no form of its own`);
    assert.ok(ADJUDICATION_NAMES.includes(merged), `${merged}, which took ${retired}'s place, has a form`);
    assert.ok(routedBySet.has(retired) || cases.has(retired), `${retired} still has a dispatch arm`);
  }
});

// ---- every form sends the fields its handler reads ----
//
// A form whose field is called enemyId, in front of a handler that reads
// targetEnemyId, is refused as invalid arguments however it is filled in.
// So each catalog entry's field names are held against the property names
// of the tool definition the model is given, which is written beside the
// handler's own schema. Read textually, like everything above.

// The index of the brace that closes the one at `from`.
function closingBrace(source, from) {
  let depth = 0;
  for (let index = from; index < source.length; index += 1) {
    const char = source[index];
    // A comment's words are no code: an apostrophe in one opens no string.
    if (source.startsWith("//", index)) {
      index = source.indexOf("\n", index);
      if (index < 0) {
        break;
      }
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      index += 1;
      while (index < source.length && source[index] !== char) {
        index += source[index] === "\\" ? 2 : 1;
      }
      continue;
    }
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
}

// The keys written directly inside an object literal's braces. A spread at
// that level is reported as the key "..." since it brings names this scan
// cannot see.
function topLevelKeys(objectText) {
  const keys = [];
  let depth = 0;
  for (let index = 0; index < objectText.length; index += 1) {
    const char = objectText[index];
    if (objectText.startsWith("//", index)) {
      index = objectText.indexOf("\n", index);
      if (index < 0) {
        break;
      }
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      // Escaped quotes stay inside the string: a description that quotes
      // "thieves' tools" must not end it early and hide the keys after it.
      index += 1;
      while (index < objectText.length && objectText[index] !== char) {
        index += objectText[index] === "\\" ? 2 : 1;
      }
      continue;
    }
    if (char === "{" || char === "[") {
      depth += 1;
    } else if (char === "}" || char === "]") {
      depth -= 1;
    } else if (depth === 1 && objectText.startsWith("...", index)) {
      // A spread of a named object (...ZONE_ARGS) is kept by name so the
      // caller can read that object's own keys; anything else stays "...".
      const spread = /^\.\.\.([A-Za-z_][A-Za-z0-9_]*)\s*[,}\n]/.exec(objectText.slice(index));
      keys.push(spread ? `...${spread[1]}` : "...");
      index += 2;
    } else if (depth === 1 && /[A-Za-z_]/.test(char) && /[\s{,]/.test(objectText[index - 1] ?? " ")) {
      const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*:/.exec(objectText.slice(index));
      if (match) {
        keys.push(match[1]);
        index += match[0].length - 1;
      }
    }
  }
  return keys;
}

// The property names of one tool's parameters, or null when no source
// declares the tool with a literal properties object.
// Where tool definitions are written: the scan list above, and the two
// modules whose tools reach it by name only.
const DEFINITION_SOURCES = [
  ...TOOL_SOURCES,
  "src/lib/dm/pc-attack.ts",
  "src/lib/dm/map-tools.ts",
  // aoe_damage's definition moved here from encounter-tools-extra.ts, and
  // add_enemies is defined beside the spawner; both names are routed by the
  // lists above, so only their properties were unread.
  "src/lib/dm/aoe-damage-tool.ts",
  "src/lib/dm/encounter-spawn.ts",
];

// The keys of the object literal a spread names: declared in the same file,
// or imported from "@/..." and declared there. Null when it cannot be read,
// which leaves the tool open (unchecked) rather than wrongly checked.
function spreadKeys(name, source, depth = 0) {
  const declared = (text) => new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?const\\s+${name}\\b[^=]*=\\s*\\{`).exec(text);
  let text = source;
  let found = declared(text);
  if (!found) {
    const imported = new RegExp(`import\\s*(?:type\\s*)?\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*"@/([^"]+)"`).exec(source);
    if (!imported) {
      return null;
    }
    try {
      text = read(`src/${imported[1]}.ts`);
    } catch {
      return null;
    }
    found = declared(text);
  }
  if (!found) {
    return null;
  }
  const open = found.index + found[0].length - 1;
  return expandSpreads(topLevelKeys(text.slice(open, closingBrace(text, open) + 1)), text, depth + 1);
}

// A key list with every named spread replaced by the keys it brings.
function expandSpreads(keys, source, depth = 0) {
  const out = [];
  for (const key of keys) {
    if (!key.startsWith("...") || key === "...") {
      out.push(key);
      continue;
    }
    const inner = depth < 4 ? spreadKeys(key.slice(3), source, depth) : null;
    out.push(...(inner ?? ["..."]));
  }
  return out;
}

// The keys of each list argument's items (pc_attack's attacks), for a form
// that sends one item flat (partsOf below).
function listItems(properties) {
  const items = {};
  for (const match of properties.matchAll(/\b([A-Za-z_]+):\s*\{\s*\n\s*type:\s*"array"/g)) {
    const list = properties.slice(match.index + match[0].indexOf("{"));
    const inner = list.slice(0, closingBrace(list, 0) + 1);
    const at = inner.indexOf("items:");
    const props = at < 0 ? -1 : inner.indexOf("properties:", at);
    if (props >= 0) {
      const from = inner.indexOf("{", props);
      items[match[1]] = topLevelKeys(inner.slice(from, closingBrace(inner, from) + 1));
    }
  }
  return items;
}

function toolProperties(name) {
  for (const relative of DEFINITION_SOURCES) {
    const source = read(relative);
    // A full definition: function: { name: "x", ... properties: { ... } }.
    const defined = new RegExp(`function:\\s*\\{\\s*\\n\\s*name:\\s*"${name}"`).exec(source);
    if (defined) {
      const end = closingBrace(source, source.indexOf("{", defined.index));
      const body = source.slice(defined.index, end + 1);
      const at = body.indexOf("properties:");
      if (at < 0) {
        continue;
      }
      const open = body.indexOf("{", at);
      const properties = body.slice(open, closingBrace(body, open) + 1);
      const keys = expandSpreads(topLevelKeys(properties), source);
      return { keys, items: listItems(properties), open: keys.includes("...") };
    }
    // mutations.ts: tool("x", "description", { ...properties }, [required]),
    // every one of which also takes characterId.
    const helper = new RegExp(`^\\s*tool\\(\\s*\\n?\\s*"${name}"`, "m").exec(source);
    if (helper) {
      const open = source.indexOf("{", helper.index);
      const close = closingBrace(source, open);
      const properties = source.slice(open, close + 1);
      const keys = expandSpreads(topLevelKeys(properties), source);
      // characterProperty, which the helper spreads into every one of them.
      return { keys: ["characterId", "reason", ...keys], items: listItems(properties), open: keys.includes("...") };
    }
  }
  return null;
}

// What the façade folds into the handler's shape before dispatch
// (src/lib/dm/invoke.ts normalizeArgs): the form's own names for them.
const FOLDED_BY_THE_FACADE = {
  set_effect: ["field", "mode", "value"],
  start_encounter: ["buildingEnemySide", "buildingOpenings"],
};

// What a handler folds itself: update_sheet turns the form's one named field
// and its value into the sheet's own key (src/lib/dm/update-sheet-args.ts).
const FOLDED_BY_THE_HANDLER = {
  update_sheet: ["field", "value"],
  // The form's second creature is Improved Reaper's, read from the one-target
  // shape (src/lib/dm/authored-reaper.ts); the model lists both in targets.
  cast_at_enemy: ["secondTargetEnemyId"],
};

// Fields only a person is offered: the handler reads them, and the model's
// tool definition leaves them out on purpose (who may see a roll or a quest,
// which handout to take down, an uploaded picture no prompt names, a
// legendary option played whole in one call: the console's dispatch reads its
// characters, enemy rows, square and spell in src/lib/dm/legendary-play.ts;
// the model names one target, and makes a move, a jump or a spell with the
// call its `next` names).
const FOR_A_PERSON_ONLY = {
  request_roll: ["visibility"],
  legendary_action: ["characterIds", "enemyIds", "x", "y", "spell"],
  set_quest: ["visibility"],
  dismiss_handout: ["handoutId"],
  show_handout: ["imagePath"],
  add_companion: ["background", "skills"],
  // The console's Kind picker; the storyteller names the kind in variant.
  cast_buff: ["kind"],
};

// A tool that takes a declaration's parts as a list (pc_attack's attacks,
// cast_at_enemy's targets) also reads one part sent flat, as a list of one
// (src/lib/dm/pc-attack-parts.ts, cast-at-enemy-targets.ts): a form that
// offers no list field sends one part, so the list's keys are the item's.
function partsOf(entry, found) {
  const offered = new Set(entry.fields.map((field) => field.name));
  return found.keys.flatMap((key) => (found.items?.[key] && !offered.has(key) ? found.items[key] : [key]));
}

function formDrift(entry) {
  const found = toolProperties(entry.name);
  if (!found || found.open) {
    return null;
  }
  const folded = [
    ...(FOLDED_BY_THE_FACADE[entry.name] ?? []),
    ...(FOLDED_BY_THE_HANDLER[entry.name] ?? []),
    ...(FOR_A_PERSON_ONLY[entry.name] ?? []),
  ];
  const keys = partsOf(entry, found);
  return entry.fields
    .map((field) => field.name)
    .filter((field) => !keys.includes(field) && !folded.includes(field));
}

const { COMBAT_ADJUDICATIONS } = await import("../src/lib/dm/catalog-combat.ts");
const COMBAT_NAMES = new Set(COMBAT_ADJUDICATIONS.map((entry) => entry.name));

// A console built from an older catalog (the client apps compile the
// server's screens) still sends the names its forms had; normalizeArgs maps
// each onto the name the handler reads, and the old one is gone.
const { normalizeArgs } = await import("../src/lib/dm/invoke.ts");
const OLDER_FORM_NAMES = [
  ["aoe_damage", { casterId: "c1" }, { casterCharacterId: "c1" }],
  ["aoe_damage", { ability: "Fire Breath" }, { enemyAbility: "Fire Breath" }],
  ["aoe_damage", { sculpt: ["c1"] }, { sparedCharacterIds: ["c1"] }],
  ["cast_at_player", { ability: "Poison Spit" }, { enemyAbility: "Poison Spit" }],
  ["move_token", { tokenName: "Bram", casterId: "c1" }, { token: "Bram", casterCharacterId: "c1" }],
  ["set_movement", { tokenName: "Bram" }, { token: "Bram" }],
  ["party_award", { amount: 50, delta: 10, name: "Rope" }, { xp: 50, gold: 10, item: "Rope" }],
  ["party_stash", { amount: 10, name: "Rope" }, { gold: 10, item: "Rope" }],
  ["haggle", { present: ["c2"] }, { presentCharacterIds: ["c2"] }],
  ["afflict", { kind: "disease", dc: 12 }, { kind: "disease", saveDc: 12 }],
  ["afflict", { kind: "madness", name: "short" }, { kind: "madness", duration: "short" }],
  // Issue #621 turned it back: enemyId is the enemy taking any action.
  ["take_action", { action: "escape", escapingEnemyId: "e1" }, { action: "escape", enemyId: "e1" }],
  ["set_quest", { questId: "q1", status: "done" }, { quest: "q1", status: "done" }],
  ["tick_objective", { questId: "q1", objectiveId: "o1" }, { quest: "q1", objective: "o1" }],
  ["show_handout", { loreId: "l1" }, { lore: "l1" }],
  ["grant_item", { name: "Rope" }, { item: "Rope" }],
  ["remove_item", { name: "Rope" }, { item: "Rope" }],
  ["reveal_item", { name: "an ornate ring" }, { item: "an ornate ring" }],
  ["use_spell_slot", { name: "Cure Wounds" }, { spell: "Cure Wounds" }],
  ["learn_spell", { name: "Shield" }, { spell: "Shield" }],
];
test("an older form's field names reach the names the handler reads", () => {
  for (const [name, sent, read] of OLDER_FORM_NAMES) {
    assert.deepEqual(normalizeArgs(adjudication(name), sent), read, name);
    const found = toolProperties(name);
    const defined = [...found.keys, ...Object.values(found.items).flat()];
    for (const key of Object.keys(read)) {
      assert.ok(defined.includes(key), `${name} defines no ${key}`);
    }
    // The model is offered only the new name; afflict keeps name for a disease or a poison.
    for (const key of Object.keys(sent).filter((key) => !(key in read) && !(name === "afflict" && key === "name"))) {
      assert.ok(!toolProperties(name).keys.includes(key), `${name} still offers ${key}`);
    }
  }
});

test("the property scan reads the tools it is pointed at", () => {
  assert.deepEqual(toolProperties("take_action").keys.sort(), [
    "ability", "action", "bonus", "characterId", "condition", "contestSkill", "damage", "damageType", "difficulty", "distanceFt",
    "enemyId", "item", "level", "mount", "petName", "readied", "reason", "scene", "shove", "skill", "spell", "targetCharacterId",
    "targetEnemyId", "toward", "trigger",
  ]);
  assert.ok(toolProperties("apply_damage").keys.includes("amount"));
  assert.ok(toolProperties("apply_damage").keys.includes("characterId"));
  assert.ok(toolProperties("pc_attack").keys.includes("attacks"));
  assert.ok(toolProperties("pc_attack").items.attacks.includes("targetEnemyId"));
  assert.ok(toolProperties("cast_at_enemy").items.targets.includes("darts"));
});

// The spell-area placement every area tool spreads in (src/lib/dm/zone-args.ts
// ZONE_ARGS): the scan used to stop at a spread and skip the tool, so these
// three forms could leave the four fields off unseen.
test("a tool's spread-in arguments are read like its own", () => {
  for (const name of ["use_spell_slot", "aoe_damage", "cast_at_enemy"]) {
    const found = toolProperties(name);
    assert.ok(found, `${name} has no readable definition`);
    assert.equal(found.open, false, `${name} still has a spread the scan cannot read`);
    for (const key of ["atX", "atY", "towardX", "towardY"]) {
      assert.ok(found.keys.includes(key), `${name} does not show ${key}`);
    }
  }
});

// Where a tool definition may live without the scan knowing: every engine
// file that defines one is read, except the Ask panel's own search tool,
// which the players' question box hands its model and no DM calls.
const NOT_A_DM_TOOL = new Set(["src/lib/dm/ask.ts"]);
test("every file that defines a tool is one the scan reads", () => {
  const unread = [];
  for (const file of readdirSync(path.join(root, "src/lib/dm"))) {
    const relative = `src/lib/dm/${file}`;
    if (!file.endsWith(".ts") || NOT_A_DM_TOOL.has(relative) || DEFINITION_SOURCES.includes(relative)) {
      continue;
    }
    if (/function:\s*\{\s*\n\s*name:\s*"[a-z_]+"/.test(read(relative))) {
      unread.push(relative);
    }
  }
  assert.deepEqual(unread, [], `tool definitions the drift checks never read: ${unread.join(", ")}`);
});

test("every combat form sends only fields its handler reads", () => {
  const drift = {};
  for (const entry of COMBAT_ADJUDICATIONS) {
    const extra = formDrift(entry);
    if (extra === null) {
      continue;
    }
    if (extra.length) {
      drift[entry.name] = extra;
    }
  }
  assert.deepEqual(drift, {}, `forms sending fields no handler reads: ${JSON.stringify(drift)}`);
});

// What the model is told to send and the handler does without: end_encounter
// reads the outcome off the roster when none is given
// (src/lib/dm/encounter-logic.ts resolveEncounterOutcome).
const HANDLER_FILLS_IN = {
  end_encounter: ["outcome"],
};

// What a tool requires, as a form sends it. The last `required` in the
// definition is the tool's own; any before it belong to the items of an
// array argument. A required list of parts (pc_attack's attacks) that the
// form does not offer as a list is its one part, sent flat (partsOf): what
// each part requires.
function requiredNames(entry, source, from) {
  const body = source.slice(from, closingBrace(source, source.indexOf("{", from)) + 1);
  const required = [...body.matchAll(/required:\s*\[([^\]]*)\]/g)].at(-1);
  const names = required ? [...required[1].matchAll(/"([A-Za-z_]+)"/g)].map((match) => match[1]) : [];
  return names.flatMap((name) => {
    const at = new RegExp(`\\b${name}:\\s*\\{\\s*\\n\\s*type:\\s*"array"`).exec(body);
    if (!at || entry.fields.some((field) => field.name === name)) {
      return [name];
    }
    const list = body.slice(at.index, closingBrace(body, body.indexOf("{", at.index)) + 1);
    const items = /required:\s*\[([^\]]*)\]/.exec(list);
    return items ? [...items[1].matchAll(/"([A-Za-z_]+)"/g)].map((match) => match[1]) : [];
  });
}

test("every combat form offers what its handler requires", () => {
  const missing = {};
  for (const entry of COMBAT_ADJUDICATIONS) {
    for (const relative of DEFINITION_SOURCES) {
      const source = read(relative);
      const defined = new RegExp(`function:\\s*\\{\\s*\\n\\s*name:\\s*"${entry.name}"`).exec(source);
      if (!defined) {
        continue;
      }
      const names = requiredNames(entry, source, defined.index);
      const offered = entry.fields.filter((field) => field.required).map((field) => field.name);
      const tolerated = HANDLER_FILLS_IN[entry.name] ?? [];
      const absent = names.filter((name) => !offered.includes(name) && !tolerated.includes(name));
      if (absent.length) {
        missing[entry.name] = absent;
      }
    }
  }
  assert.deepEqual(missing, {}, `forms that do not require what the handler does: ${JSON.stringify(missing)}`);
});

// The catalogs outside combat are held to the same rule. What is listed here
// is the drift they carry today, entry by entry, so the list can only shrink:
// a form that is fixed has to come off it, and a new mismatch fails at once.
const KNOWN_FORM_DRIFT = {};

test("the other forms carry no drift beyond what is already recorded", () => {
  const drift = {};
  for (const entry of ADJUDICATIONS) {
    if (COMBAT_NAMES.has(entry.name)) {
      continue;
    }
    const extra = formDrift(entry);
    if (extra?.length) {
      drift[entry.name] = extra.sort();
    }
  }
  assert.deepEqual(drift, KNOWN_FORM_DRIFT);
});

// What the model must send and a person is asked for another way.
const REQUIRED_ANOTHER_WAY = {
  ...HANDLER_FILLS_IN,
  // The form's flat fields become the one modifier (FOLDED_BY_THE_FACADE).
  set_effect: ["modifiers"],
  // A checkbox is never missing: it starts ticked (CatalogField.default).
  move_party: ["visionClear"],
  update_location: ["visionClear"],
  // A slot burned with no spell named still spends (Divine Smite, ODM's
  // rule), so the console leaves the spell optional.
  use_spell_slot: ["spell"],
};

test("every other form requires what its handler requires", () => {
  const missing = {};
  for (const entry of ADJUDICATIONS) {
    if (COMBAT_NAMES.has(entry.name)) {
      continue;
    }
    const offered = entry.fields.filter((field) => field.required).map((field) => field.name);
    const tolerated = REQUIRED_ANOTHER_WAY[entry.name] ?? [];
    for (const relative of DEFINITION_SOURCES) {
      const source = read(relative);
      const defined = new RegExp(`function:\\s*\\{\\s*\\n\\s*name:\\s*"${entry.name}"`).exec(source);
      if (!defined) {
        continue;
      }
      const names = requiredNames(entry, source, defined.index);
      const absent = names.filter((name) => !offered.includes(name) && !tolerated.includes(name));
      if (absent.length) {
        missing[entry.name] = absent;
      }
    }
  }
  assert.deepEqual(missing, {}, `forms that do not require what the handler does: ${JSON.stringify(missing)}`);
});

// ---- every field a handler offers has a place on its form ----
//
// The other direction of the drift above, and the one the second audit found
// open (U:UD1 to UD6): start_encounter had no lair switch, so a human DM could
// never run a lair action; take_rest had no hit dice to spend; aoe_damage
// could not name a player's spell. Each tool property the model may send is
// either a field on the form or named below with the reason a person does not
// need it.
const OMITTED_ON_PURPOSE = {
  // The console asks for one modifier as three flat fields (FOLDED_BY_THE_FACADE).
  set_effect: ["modifiers"],
  // update_sheet's form names one field and its value; the fold turns it into
  // any of these keys (src/lib/dm/update-sheet-args.ts).
  update_sheet: "*",
  // The roster is one text field the façade parses (parseRoster), so the
  // model's per-enemy object keys never appear as form fields.
  start_encounter: ["enemies"],
  // A person runs one character's downtime per form; the model may batch
  // several in activities, each with the same fields the form offers.
  downtime: ["activities"],
  // A person heals one creature per form; the model may name every creature
  // one spell heals in targets, each the call the form makes.
  heal: ["targets"],
  // A person's advantage stands as their ruling; only the AI names where it
  // comes from (src/lib/dm/pc-attack-options.ts claimedAdvantage). A person
  // walks the token on the board and ends the turn from the initiative bar;
  // approach and endTurn carry the move and the end a player declared around
  // their attack on the AI's one call (src/lib/dm/pc-attack-approach.ts).
  pc_attack: ["advantageSource", "approach", "endTurn"],
  // A controlled mount's own Dash, Disengage or Dodge, and an attack aimed
  // at it (SRD 5.1, Controlling a Mount): a person at the console narrates
  // the mount's action and rules the swing at it; the model, which cannot,
  // names it on the call. Only the AI shows the scene holds what an
  // improvised action uses, and how far it is (src/lib/dm/improvise.ts); a
  // person running the table knows it.
  take_action: ["mount", "scene", "distanceFt"],
  enemy_attack: ["advantageSource", "targetMount"],
  // A pet's own check (issue 1219): a person at the console rolls it as
  // "Something else" with the pet's d20 and bonus, read off its block; the
  // model names the pet and the server reads the block for it.
  request_roll: ["advantageSource", "seenIn", "petName"],
  // The light on what a check by sight looks at, where it is not the light
  // the roller stands in (src/lib/dm/place-light.ts rollerLight). Only the
  // model is held to naming the sense in the dark; a person at the console
  // rules the light as they see the scene, and sets the sense to match.
  group_check: ["seenIn"],
  // What a companion holds to is set by the class and alignment the form
  // does offer; the model alone may replace it, as a list of objects no form
  // field takes (issue 503). A hidden employer is a storyteller secret the
  // model sets, and a person running the table writes it in the story's
  // own notes rather than in a console form.
  add_companion: ["values", "agenda"],
  // Where a place sits in the region (issue 548). A person files an area
  // under a bigger place from that area's menu on the Map tab, and puts a
  // new place where it belongs by dragging it on the region map; the model
  // has neither, so only it says these on the call.
  move_party: ["partOf", "direction", "distance"],
  // The square a trap or hazard comes from, for the cover on its Dexterity
  // save (SRD 5.1, Cover). A person sees the board and rules that cover as
  // they set the DC; the model, which cannot point, names the square.
  apply_hazard: ["fromX", "fromY"],
};

function formOmissions(entry) {
  const found = toolProperties(entry.name);
  if (!found || found.open) {
    return null;
  }
  const allowed = OMITTED_ON_PURPOSE[entry.name];
  if (allowed === "*") {
    return [];
  }
  const offered = new Set(entry.fields.map((field) => field.name));
  // What the façade folds from another name (enemyIds -> targetEnemyId) is
  // offered under that other name.
  const aliases = {
    cast_at_enemy: { targetEnemyId: "enemyIds" },
    cast_at_player: { characterId: "characterIds" },
    start_encounter: { building: "buildingEnemySide" },
  };
  // waypoint tags the AI DM's call with the [NOW] step it accomplishes; a
  // person's console call never ticks a step (src/lib/dm/waypoint-tick.ts),
  // the arc panel does, so no form offers it.
  return partsOf(entry, found).filter(
    (key) =>
      key !== "..." &&
      key !== "reason" &&
      key !== "waypoint" &&
      !offered.has(key) &&
      !offered.has(aliases[entry.name]?.[key] ?? "") &&
      !(allowed ?? []).includes(key),
  );
}

test("every form offers every field its handler reads, or names why not", () => {
  const omitted = {};
  for (const entry of ADJUDICATIONS) {
    const missing = formOmissions(entry);
    if (missing?.length) {
      omitted[entry.name] = missing.sort();
    }
  }
  assert.deepEqual(omitted, {}, `forms that leave out a handler's field: ${JSON.stringify(omitted)}`);
});

// A form may not demand what the handler does without: aoe_damage's damage
// kept a player's Entangle (no damage at all) off the console, and
// cast_at_enemy's save kept a known spell from bringing its own.
const REQUIRED_BY_THE_FORM_ONLY = {
  // The façade folds the flat fields into modifiers (FOLDED_BY_THE_FACADE).
  set_effect: ["field"],
  // The handler refuses downtime without a character and an activity unless
  // activities lists several; the form runs one character, so it asks.
  downtime: ["characterId", "activity"],
};

test("no form requires a field its handler leaves optional", () => {
  const over = {};
  for (const entry of ADJUDICATIONS) {
    for (const relative of DEFINITION_SOURCES) {
      const source = read(relative);
      const defined = new RegExp(`function:\\s*\\{\\s*\\n\\s*name:\\s*"${entry.name}"`).exec(source);
      if (!defined) {
        continue;
      }
      const names = requiredNames(entry, source, defined.index);
      const tolerated = REQUIRED_BY_THE_FORM_ONLY[entry.name] ?? [];
      const extra = entry.fields
        .filter((field) => field.required && !names.includes(field.name) && !tolerated.includes(field.name))
        .map((field) => field.name);
      if (extra.length) {
        over[entry.name] = extra;
      }
      break;
    }
  }
  assert.deepEqual(over, {}, `forms that require what the handler does not: ${JSON.stringify(over)}`);
});

// ---- fixed values are picked, not typed (U:UD4) ----

const vocab = await import("../src/lib/dm/catalog-vocab.ts");
const { DAMAGE_TYPES } = await import("../src/lib/dm/damage-logic.ts");

test("the damage types offered are exactly the engine's", () => {
  assert.deepEqual([...vocab.DAMAGE_TYPE_VALUES], DAMAGE_TYPES);
});

test("the conditions offered are the SRD conditions the monster kit enforces", () => {
  const kit = read("src/lib/bestiary/kit.ts");
  const block = /export const CONDITIONS = \[([^\]]*)\]/.exec(kit);
  assert.ok(block, "kit.ts CONDITIONS not found");
  const listed = [...block[1].matchAll(/"([a-z]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...vocab.CONDITION_VALUES], listed);
});

test("trap severity, object material and size, and skills match the handlers' enums", () => {
  const hazard = read("src/lib/dm/hazard-tools.ts");
  const severity = /SEVERITY_ENUM = \[([^\]]*)\]/.exec(hazard);
  assert.deepEqual(
    vocab.TRAP_SEVERITY_OPTIONS.map((option) => option.value),
    [...severity[1].matchAll(/"([a-z]+)"/g)].map((match) => match[1]),
  );
  const objects = read("src/lib/dm/object-damage.ts");
  const materials = /OBJECT_MATERIALS[^=]*= \[([^\]]*)\]/.exec(objects);
  assert.deepEqual([...vocab.OBJECT_MATERIAL_VALUES], [...materials[1].matchAll(/"([a-z]+)"/g)].map((match) => match[1]));
  const sizes = /OBJECT_SIZES[^=]*= \[([^\]]*)\]/.exec(objects);
  assert.deepEqual(
    vocab.OBJECT_SIZE_OPTIONS.map((option) => option.value),
    [...sizes[1].matchAll(/"([a-z]+)"/g)].map((match) => match[1]),
  );
  const skills = JSON.parse(read("src/lib/srd/skills.json")).skills.map((skill) => skill.id);
  assert.deepEqual(vocab.SKILL_OPTIONS.map((option) => option.value), skills);
});

// Field names the engine reads as a damage type, a condition or a trap's
// severity. None of them may be a text box on any form.
const DAMAGE_TYPE_FIELDS = new Set(["type", "damageType"]);
test("no form asks for a damage type, a condition or a severity as free text", () => {
  const typed = [];
  for (const entry of ADJUDICATIONS) {
    for (const field of entry.fields) {
      const isDamageType = DAMAGE_TYPE_FIELDS.has(field.name) && entry.name !== "apply_hazard" && entry.name !== "request_roll"
        ? true
        : field.name === "damageType";
      // apply_hazard's and request_roll's `type`/`kind` are not damage types.
      const damageTypeField = isDamageType && !(field.name === "type" && ["apply_hazard", "summon_pet", "set_npc"].includes(entry.name));
      const conditionField = field.name === "condition";
      const severityField = field.name === "severity";
      if ((damageTypeField || conditionField || severityField) && field.kind !== "select") {
        typed.push(`${entry.name}.${field.name}`);
      }
      if (damageTypeField && field.kind === "select") {
        assert.deepEqual(field.options.map((option) => option.value), [...vocab.DAMAGE_TYPE_VALUES], `${entry.name}.${field.name}`);
      }
    }
  }
  assert.deepEqual(typed, []);
});

// A homebrew damage type is legitimate: the handlers take any word and a
// resistance answers only the type it names (test-enforce-damage-types holds
// "sonic" and "fir" landing whole). So the damage type pick offers the SRD's
// thirteen first and takes another typed in, as the condition pick does.
test("a condition pick takes a story condition and a damage type pick a homebrew type", () => {
  const condition = adjudication("set_condition");
  assert.equal(checkArgs(condition, { characterId: "c1", condition: "soaked" }), null);
  const damage = adjudication("apply_damage");
  assert.ok(damage.fields.find((field) => field.name === "type").other, "the damage type pick has an 'other' entry");
  assert.equal(checkArgs(damage, { characterId: "c1", amount: 4, type: "sonic" }), null);
  // The delegated AI writes the type its own way; the handler reads it.
  assert.equal(checkArgs(damage, { characterId: "c1", amount: 4, type: "Fire damage" }), null);
});

test("multi-target forms pick creatures instead of typing ids (U:UD5)", () => {
  assert.equal(adjudication("aoe_damage").fields.find((field) => field.name === "enemyIds").kind, "enemies");
  // The damage tray is apply_damage's targets now (issue #471).
  assert.equal(adjudication("apply_damage").fields.find((field) => field.name === "targets").kind, "shares");
  for (const name of ["move_token", "set_movement"]) {
    assert.equal(adjudication(name).fields.find((field) => field.name === "token").kind, "combatant", name);
  }
  const split = adjudication("apply_damage");
  assert.equal(checkArgs(split, { amount: 9, targets: [{ enemyId: "e1", share: "half" }] }), null);
  assert.match(checkArgs(split, { amount: 9, targets: ["e1 half"] }), /list of rows/);
  const rest = adjudication("take_rest");
  assert.equal(checkArgs(rest, { kind: "short", spend: [{ characterId: "c1", dice: 2 }] }), null);
});

test("the lair switch, a player's area spell and chosen hit dice reach the console (U:UD1, UD2, UD6)", () => {
  const start = adjudication("start_encounter");
  assert.equal(start.fields.find((field) => field.name === "lair")?.kind, "boolean");
  const aoe = adjudication("aoe_damage");
  for (const name of ["casterCharacterId", "spell", "level", "casterEnemyId"]) {
    assert.ok(aoe.fields.some((field) => field.name === name), `aoe_damage.${name}`);
  }
  assert.equal(aoe.fields.find((field) => field.name === "damage").required, undefined);
  // A successful save halves by default, as the handler says; an unticked
  // box would send false and quietly take the half away.
  assert.equal(aoe.fields.find((field) => field.name === "halfOnSave").default, true);
  assert.equal(adjudication("take_rest").fields.find((field) => field.name === "spend")?.kind, "hitDice");
});

const { needsConfirm } = await import("../src/lib/dm/catalog-types.ts");

test("what cannot be taken back asks first (U:UD8)", () => {
  assert.ok(needsConfirm(adjudication("end_encounter"), {}));
  assert.ok(needsConfirm(adjudication("dismiss_companion"), { characterId: "c1" }));
  const ending = adjudication("relationship_end");
  assert.ok(needsConfirm(ending, { reason: "death" }));
  assert.equal(needsConfirm(ending, { reason: "parting" }), null);
  assert.equal(needsConfirm(adjudication("apply_damage"), {}), null);
});

const { describeAdjudicationResult } = await import("../src/lib/dm/catalog-result.ts");
const said = (result) => describeAdjudicationResult(result).map((line) => line.text);
const { translate: translateSlotResult, installCatalog } = await import("../src/lib/i18n/translate.ts");
for (const locale of ["cs", "fr"]) {
  installCatalog(locale, JSON.parse(read(`src/lib/i18n/${locale}.json`)));
}

test("the console localizes known slot outcomes without rewriting the engine result", () => {
  const fixtures = [
    [
      "{spell} cast as a ritual: no slot spent.",
      "{spell} sesláno jako rituál: žádná pozice kouzla nebyla utracena.",
      "{spell} lancé comme rituel : aucun emplacement dépensé."
    ],
    [
      "{spell} completes the casting Slow held back: no slot spent.",
      "Sesílání kouzla {spell}, zdržené Zpomalením, je dokončeno: žádná pozice kouzla nebyla utracena.",
      "L’incantation de {spell}, retardée par Lenteur, est terminée : aucun emplacement dépensé."
    ],
    [
      "{spell} is a Signature Spell: cast at 3rd level with no slot, once until a short rest.",
      "{spell} je typické kouzlo: sesláno na 3. stupni bez pozice, jednou do krátkého odpočinku.",
      "{spell} est un sort de prédilection : lancé au niveau 3 sans emplacement, une fois jusqu’au prochain repos court."
    ],
    [
      "{spell} is cast without a slot (a feat's spell at will).",
      "{spell} sesláno bez pozice kouzla (neomezené sesílání díky odbornosti).",
      "{spell} lancé sans emplacement (sort à volonté grâce à un don)."
    ],
    [
      "{spell} is cast without a slot (a feat's free cast): once until a short rest.",
      "{spell} sesláno bez pozice kouzla díky odbornosti: jednou do krátkého odpočinku.",
      "{spell} lancé sans emplacement grâce à un don : une fois jusqu’au prochain repos court."
    ],
    [
      "{spell} is cast without a slot (a feat's free cast): once until a long rest.",
      "{spell} sesláno bez pozice kouzla díky odbornosti: jednou do důkladného odpočinku.",
      "{spell} lancé sans emplacement grâce à un don : une fois jusqu’au prochain repos long."
    ],
    [
      "{spell} is cast as a Mystic Arcanum, with no spell slot: once until a long rest.",
      "{spell} sesláno jako mystický taj bez pozice kouzla: jednou do důkladného odpočinku.",
      "{spell} lancé comme arcanum mystique sans emplacement : une fois jusqu’au prochain repos long."
    ],
    [
      "{spell} is cast through Mantle of Majesty: no slot spent.",
      "{spell} sesláno díky schopnosti Plášť majestátu: žádná pozice kouzla nebyla utracena.",
      "{spell} lancé grâce au Manteau de majesté : aucun emplacement dépensé."
    ],
    [
      "{spell} is cast through Read Thoughts: no slot spent, and the reading ends.",
      "{spell} sesláno díky Čtení myšlenek: žádná pozice kouzla nebyla utracena a čtení končí.",
      "{spell} lancé grâce à Lecture des pensées : aucun emplacement dépensé et la lecture prend fin."
    ],
    [
      "{spell} is a cantrip: no spell slot is spent. Cantrips are unlimited.",
      "{spell} je trik. Nevyžaduje pozici kouzel a lze ho sesílat neomezeně.",
      "{spell} est un sort mineur : aucun emplacement dépensé. Les sorts mineurs sont illimités."
    ],
    [
      "{spell} is mastered (Spell Mastery): cast at its own level, no slot is spent.",
      "{spell} je mistrovsky zvládnuté kouzlo (Mistr kouzel): sesláno na vlastním stupni bez utracení pozice.",
      "{spell} est maîtrisé (Maîtrise des sorts) : lancé à son propre niveau sans dépenser d’emplacement."
    ],
    [
      "{spell} is cast with no spell slot ({condition}, now spent).",
      "{spell} sesláno bez pozice kouzla ({condition}, nyní vyčerpáno).",
      "{spell} lancé sans emplacement ({condition}, désormais dépensé)."
    ],
    [
      "{spell} is cast with no spell slot ({condition}, for the minute).",
      "{spell} sesláno bez pozice kouzla ({condition}, po dobu jedné minuty).",
      "{spell} lancé sans emplacement ({condition}, pendant la minute)."
    ],
    [
      "{spell} is cast through {source} with no spell slot, at will.",
      "{spell} sesláno díky {source} bez pozice kouzla, dle libosti.",
      "{spell} lancé grâce à {source} sans emplacement, à volonté."
    ],
    [
      "level {level}: {left}/{max} left",
      "{level}. úroveň: zbývá {left}/{max}",
      "niveau {level} : {left}/{max} restant(s)"
    ],
    [
      "pact slot level {level}: {left}/{max} left",
      "pozice paktové magie {level}. úrovně: zbývá {left}/{max}",
      "emplacement de pacte de niveau {level} : {left}/{max} restant(s)"
    ]
  ];
  const vars = { spell: "Custom [A+B]", condition: "Custom mark", source: "Custom ancestry", level: "2", left: "1", max: "3" };
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [en, cs, fr] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", fr]]) {
      for (const field of ["slot", "slotSpent"]) {
        const result = { ok: true, [field]: raw };
        const t = (key, vars) => translateSlotResult(locale, key, vars);
        assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
        assert.equal(result[field], raw);
      }
    }
  }
  const t = (key, vars) => translateSlotResult("cs", key, vars);
  for (const slot of ["Custom unknown slot note.", "level two: 1/3 left", "Custom [A+B] cast as a ritual: no slot spent. Extra text."]) {
    assert.deepEqual(describeAdjudicationResult({ slot }, t), [{ text: slot, tone: "info" }]);
  }
  const raw = fill(fixtures[0][0]);
  assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
});


test("slot outcomes cover points, genre casts and counted grants", () => {
  const fixtures = [
    [
      "{spell} is cast through {source}, with no spell slot.",
      "{spell} sesláno díky {source} bez pozice kouzla.",
      "{spell} lancé grâce à {source}, sans emplacement de sort."
    ],
    [
      "{spell} is cast through {source}, with no spell slot: once until a long rest.",
      "{spell} sesláno díky {source} bez pozice kouzla: jednou do důkladného odpočinku.",
      "{spell} lancé grâce à {source}, sans emplacement de sort : une fois jusqu’au prochain repos long."
    ],
    [
      "{spell} is cast through {source} with no spell slot: once, and again after a short rest, as a level {level} spell.",
      "{spell} sesláno díky {source} bez pozice kouzla na {level}. úrovni: jednou, znovu po krátkém odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement au niveau {level} : une fois, puis de nouveau après un repos court."
    ],
    [
      "{spell} is cast through {source} with no spell slot: once, and again after a short rest.",
      "{spell} sesláno díky {source} bez pozice kouzla: jednou, znovu po krátkém odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement : une fois, puis de nouveau après un repos court."
    ],
    [
      "{spell} is cast through {source} with no spell slot: {count} times, and again after a short rest, as a level {level} spell.",
      "{spell} sesláno díky {source} bez pozice kouzla na {level}. úrovni: {count}krát, znovu po krátkém odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement au niveau {level} : {count} fois, puis de nouveau après un repos court."
    ],
    [
      "{spell} is cast through {source} with no spell slot: {count} times, and again after a short rest.",
      "{spell} sesláno díky {source} bez pozice kouzla: {count}krát, znovu po krátkém odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement : {count} fois, puis de nouveau après un repos court."
    ],
    [
      "{spell} is cast through {source} with no spell slot: once, and again after a long rest, as a level {level} spell.",
      "{spell} sesláno díky {source} bez pozice kouzla na {level}. úrovni: jednou, znovu po důkladném odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement au niveau {level} : une fois, puis de nouveau après un repos long."
    ],
    [
      "{spell} is cast through {source} with no spell slot: once, and again after a long rest.",
      "{spell} sesláno díky {source} bez pozice kouzla: jednou, znovu po důkladném odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement : une fois, puis de nouveau après un repos long."
    ],
    [
      "{spell} is cast through {source} with no spell slot: {count} times, and again after a long rest, as a level {level} spell.",
      "{spell} sesláno díky {source} bez pozice kouzla na {level}. úrovni: {count}krát, znovu po důkladném odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement au niveau {level} : {count} fois, puis de nouveau après un repos long."
    ],
    [
      "{spell} is cast through {source} with no spell slot: {count} times, and again after a long rest.",
      "{spell} sesláno díky {source} bez pozice kouzla: {count}krát, znovu po důkladném odpočinku.",
      "{spell} lancé grâce à {source} sans emplacement : {count} fois, puis de nouveau après un repos long."
    ],
    [
      "{spell} is cast through {source} with no spell slot, at will, as a level {level} spell.",
      "{spell} sesláno díky {source} bez pozice kouzla na {level}. úrovni, dle libosti.",
      "{spell} lancé grâce à {source} sans emplacement, à volonté, au niveau {level}."
    ],
    [
      "{spell} is cast with 1 sorcery point in place of a spell slot ({source}). {left} left.",
      "{spell} sesláno za 1 čarodějný bod místo pozice kouzla ({source}). Zbývá: {left}.",
      "{spell} lancé avec 1 point de sorcellerie au lieu d’un emplacement de sort ({source}). Il en reste {left}."
    ],
    [
      "{spell} is cast with 1 sorcery point in place of a spell slot ({source}), with no verbal, somatic or material component. {left} left.",
      "{spell} sesláno za 1 čarodějný bod místo pozice kouzla ({source}), bez verbální, pohybové či surovinové složky. Zbývá: {left}.",
      "{spell} lancé avec 1 point de sorcellerie au lieu d’un emplacement de sort ({source}), sans composante verbale, somatique ni matérielle. Il en reste {left}."
    ],
    [
      "{spell} is cast with 1 sorcery point in place of a spell slot ({source}); {name} sees through it. {left} left.",
      "{spell} sesláno za 1 čarodějný bod místo pozice kouzla ({source}); postava {name} skrze něj vidí. Zbývá: {left}.",
      "{spell} lancé avec 1 point de sorcellerie au lieu d’un emplacement de sort ({source}) ; {name} voit à travers. Il en reste {left}."
    ],
    [
      "{spell} is cast with {cost} sorcery points in place of a spell slot ({source}). {left} left.",
      "{spell} sesláno za čarodějné body (počet: {cost}) místo pozice kouzla ({source}). Zbývá: {left}.",
      "{spell} lancé avec {cost} points de sorcellerie au lieu d’un emplacement de sort ({source}). Il en reste {left}."
    ],
    [
      "{spell} is cast with {cost} sorcery points in place of a spell slot ({source}), with no verbal, somatic or material component. {left} left.",
      "{spell} sesláno za čarodějné body (počet: {cost}) místo pozice kouzla ({source}), bez verbální, pohybové či surovinové složky. Zbývá: {left}.",
      "{spell} lancé avec {cost} points de sorcellerie au lieu d’un emplacement de sort ({source}), sans composante verbale, somatique ni matérielle. Il en reste {left}."
    ],
    [
      "{spell} is cast with {cost} sorcery points in place of a spell slot ({source}); {name} sees through it. {left} left.",
      "{spell} sesláno za čarodějné body (počet: {cost}) místo pozice kouzla ({source}); postava {name} skrze něj vidí. Zbývá: {left}.",
      "{spell} lancé avec {cost} points de sorcellerie au lieu d’un emplacement de sort ({source}) ; {name} voit à travers. Il en reste {left}."
    ]
  ];
  const vars = {"spell":"Custom [A+B]","source":"Custom (A+B)","name":"Iris [A+B]","count":"3","cost":"5","level":"2","left":"0"};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [en, cs, fr] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", fr]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      for (const field of ["slot", "slotSpent"]) {
        const result = Object.freeze({ [field]: raw });
        assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
        assert.equal(result[field], raw);
      }
      assert.deepEqual(describeAdjudicationResult({ slot: raw + " Extra." }, t), [{ text: raw + " Extra.", tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const raw of [
    "Custom is cast through Source with no spell slot: 1 times, and again after a long rest.",
    "Custom is cast through Source with no spell slot, at will, as a level ten spell.",
    "Custom is cast with many sorcery points in place of a spell slot (Source). 0 left.",
    "Custom is cast with 2 sorcery points in place of a spell slot (Source). -1 left.",
    "Custom is cast through Source with no spell slot: once, and again after a daily rest.",
  ]) assert.deepEqual(describeAdjudicationResult({ slot: raw }, t), [{ text: raw, tone: "info" }]);
});

test("a result shows hit points, resistance, temp HP absorbed and broken concentration (U:UD3)", () => {
  const lines = said({
    ok: true,
    hp: "3/30",
    resistance: "Tharn is resistant to fire",
    tempHpAbsorbed: 5,
    concentrationBroken: "Bless",
  });
  assert.ok(lines.includes("HP now 3/30"), lines.join(" | "));
  assert.ok(lines.includes("Tharn is resistant to fire"));
  assert.ok(lines.includes("Temporary hit points absorbed 5"));
  assert.ok(lines.includes("Concentration on Bless broken"));
  assert.equal(describeAdjudicationResult({ concentrationBroken: "Bless" })[0].tone, "bad");
  const held = said({ ok: true, hp: "20/30", concentration: { spell: "Bless", dc: 10, rolled: 14, held: true } });
  assert.ok(held.includes("Concentration on Bless: rolled 14 against DC 10, held"), held.join(" | "));
  const down = said({ ok: true, hp: "0/30", dropped: true, dying: "0 successes, 1 failure" });
  assert.ok(down.includes("Down at 0 HP"));
  assert.ok(down.includes("Dying: 0 successes, 1 failure"));
});

test("an area result reads one line per creature caught", () => {
  const lines = said({
    ok: true,
    spell: "Fireball",
    damageRolled: 28,
    results: [
      { target: "Goblin 1", save: 8, success: false, damage: 28, dead: true },
      { target: "Aldric", save: 17, success: true, damage: 14, hp: "20/34" },
    ],
  });
  assert.ok(lines.includes("28 damage"));
  assert.ok(lines.includes("Goblin 1: failed the save (8), 28 damage, dead"), lines.join(" | "));
  assert.ok(lines.includes("Aldric: made the save (17), 14 damage, HP 20/34"));
  assert.ok(lines.includes("Spell: Fireball"));
});

test("a spell's area and what a walk met read as the engine's own lines", () => {
  const cast = describeAdjudicationResult({ ok: true, area: "Web covers 16 squares around (12,2) for 1 hour: difficult terrain." });
  assert.deepEqual(cast, [{ text: "Web covers 16 squares around (12,2) for 1 hour: difficult terrain.", tone: "info" }]);
  const walked = describeAdjudicationResult({
    ok: true,
    zoneEffects: ["Spike Growth: 5 piercing to Goblin 1.", "It is held fast at (4,4)."],
    opportunityAttacks: ["Kael strikes as it leaves: 7 slashing."],
  });
  assert.deepEqual(walked.map((line) => line.text), [
    "Kael strikes as it leaves: 7 slashing.",
    "Spike Growth: 5 piercing to Goblin 1.",
    "It is held fast at (4,4).",
  ]);
  assert.ok(walked.every((line) => line.tone === "bad"));
});

// Prismatic Spray's rows (src/lib/dm/prismatic.ts) carry the rays each
// creature drew and what each did.
test("a Prismatic Spray result says each creature's rays and what they did", () => {
  const lines = said({
    ok: true,
    spell: "Prismatic Spray",
    results: [
      { target: "Ogre", save: 9, success: false, rays: ["red"], effects: ["red: 31 fire"] },
      { target: "Goblin 2", save: 15, success: true, rays: ["indigo", "violet"], effects: ["indigo: no effect", "violet: no effect"] },
    ],
  });
  assert.ok(lines.includes("Ogre: failed the save (9), ray red, red: 31 fire"), JSON.stringify(lines));
  assert.ok(lines.includes("Goblin 2: made the save (15), rays indigo, violet, indigo: no effect, violet: no effect"), JSON.stringify(lines));
});

// A summoning spell's creature and a shape spell's beast are picked from the
// engine's own form table, and anything else can still be typed.
test("cast_buff's choice offers the engine's summon and beast forms and still takes a typed choice", () => {
  const entry = adjudication("cast_buff");
  const variant = entry.fields.find((field) => field.name === "variant");
  assert.equal(variant.kind, "select");
  assert.ok(variant.other, "no typed choice for Enlarge/Reduce and the rest");
  const values = variant.options.map((option) => option.value);
  // Find Familiar's forms come from the familiar table (src/lib/srd/familiar-forms.ts).
  for (const form of ["wolf", "skeleton", "giant spider", "owl", "imp", "pseudodragon"]) {
    assert.ok(values.includes(form), `${form} is not offered`);
  }
  assert.equal(checkArgs(entry, { characterId: "c1", spell: "Enlarge/Reduce", variant: "enlarge" }), null);
});

test("a result with nothing to read is still a confirmation", () => {
  assert.deepEqual(said({ ok: true }), ["Done."]);
  assert.deepEqual(said(null), ["Done."]);
});

const { foldFieldValue, UPDATE_SHEET_FIELDS } = await import("../src/lib/dm/update-sheet-args.ts");
const SCORES = { str: 10, dex: 12, con: 14, int: 8, wis: 13, cha: 15 };

test("Correct a sheet turns a named field and its value into the sheet's own key", () => {
  assert.deepEqual(foldFieldValue({ field: "level", value: "5" }, SCORES), { args: { level: 5 } });
  assert.deepEqual(foldFieldValue({ field: "alignment", value: " LG " }, SCORES), { args: { alignment: "LG" } });
  assert.deepEqual(foldFieldValue({ field: "maxHp", value: 40 }, SCORES), { args: { maxHp: 40 } });
  assert.deepEqual(foldFieldValue({ field: "currentHp", value: "1,000" }, SCORES), { args: { currentHp: 1000 } });
  assert.deepEqual(foldFieldValue({ field: "str", value: "16" }, SCORES), {
    args: { abilities: { ...SCORES, str: 16 } },
  });
  assert.deepEqual(foldFieldValue({ field: "conditions", value: "poisoned, prone" }, SCORES), {
    args: { conditions: ["poisoned", "prone"] },
  });
  assert.deepEqual(foldFieldValue({ field: "conditions", value: "" }, SCORES), { args: { conditions: [] } });
  // A field is its key, as the form's select sends it: a word for one, in
  // any language, is no field, and a word typed as the list is its entry.
  for (const field of ["Max HP", "hp", "pv max", "punti ferita"]) {
    assert.match(foldFieldValue({ field, value: 40 }, SCORES).error, /no field called/, field);
  }
  assert.deepEqual(foldFieldValue({ field: "conditions", value: "none" }, SCORES), { args: { conditions: ["none"] } });
  // The model's own keys pass through, and win over the pair beside them.
  assert.deepEqual(foldFieldValue({ level: 3, gold: 10 }, SCORES), { args: { level: 3, gold: 10 } });
  assert.deepEqual(foldFieldValue({ field: "level", value: 9, level: 4 }, SCORES), { args: { level: 4 } });
  // What cannot be read is refused, never guessed.
  assert.match(foldFieldValue({ field: "shoe size", value: 9 }, SCORES).error, /no field called/);
  assert.match(foldFieldValue({ field: "level", value: "five" }, SCORES).error, /whole number/);
  assert.match(foldFieldValue({ field: "level", value: "4.5" }, SCORES).error, /whole number/);
  assert.match(foldFieldValue({ field: "level" }, SCORES).error, /becomes/);
  // Left empty, only the list is answered: a name or a number is asked for
  // again, and a value left out is no answer at all (table audit
  // 2026-10-26, T09).
  for (const field of ["alignment", "name", "level", "str"]) {
    assert.match(foldFieldValue({ field, value: "" }, SCORES).error, /becomes/, field);
    assert.match(foldFieldValue({ field, value: "  " }, SCORES).error, /becomes/, field);
  }
  assert.match(foldFieldValue({ field: "conditions" }, SCORES).error, /becomes/);
  assert.deepEqual(foldFieldValue({ field: "conditions", value: "  " }, SCORES), { args: { conditions: [] } });
  // Every field the form offers is one the fold knows.
  for (const field of UPDATE_SHEET_FIELDS) {
    const value = field.kind === "text" ? "x" : field.kind === "list" ? "prone" : "3";
    assert.ok("args" in foldFieldValue({ field: field.name, value }, SCORES), field.name);
  }
});

// Issue #666: the console's Dash and Disengage can name whom they go to,
// and a host without that reads no such field; the enemy field goes to an
// older host under the key that host reads (it knew only escapingEnemyId).
const { fieldForHost } = await import("../src/lib/dm/catalog-types.ts");
test("take_action's destination fields ask for the host, and the enemy field reaches an older host under its old key", () => {
  const fields = adjudication("take_action").fields;
  const named = (name) => fields.find((field) => field.name === name);
  const offers = () => true;
  const older = () => false;
  for (const name of ["toward"]) {
    assert.ok(named(name), name);
    assert.ok(fieldForHost(named(name), offers), `${name} on a host that has it`);
    assert.equal(fieldForHost(named(name), older), null, `${name} hidden on an older host`);
  }
  assert.equal(fieldForHost(named("enemyId"), offers).name, "enemyId");
  assert.equal(fieldForHost(named("enemyId"), older).name, "escapingEnemyId");
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*moveWithAction: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*moveWithAction\?: boolean/);
});

// The console compiled into the apps can open an older server, whose
// take_action refuses "improvise" outright and whose Search takes only
// Perception or Investigation: there the console offers no improvised action
// (nor one to ready), and Search keeps the two skills that host reads.
test("take_action's improvised action and its skills ask for the host", () => {
  const fields = adjudication("take_action").fields;
  const named = (name) => fields.find((field) => field.name === name);
  const values = (field) => field.options.map((option) => option.value);
  for (const name of ["action", "readied"]) {
    assert.ok(values(fieldForHost(named(name), () => true)).includes("improvise"), `${name} offers it on a host that has it`);
    assert.ok(!values(fieldForHost(named(name), () => false)).includes("improvise"), `${name} offers it to an older host`);
    assert.ok(values(fieldForHost(named(name), () => false)).includes("dodge"), `${name} keeps the rest on an older host`);
  }
  assert.equal(values(fieldForHost(named("skill"), () => true)).length, 18);
  const older = fieldForHost(named("skill"), () => false);
  assert.deepEqual(values(older), ["investigation", "perception"]);
  assert.equal(older.label, "Search with");
  // The skill reads only for the actions that take one.
  assert.deepEqual(named("skill").onlyWhen, { field: "action", equals: ["search", "improvise"] });
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*improvisedActions: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*improvisedActions\?: boolean/);
});

// A meal from the story (issue 793): the same field on all three forms, waiting
// for the host's flag since an older host drops it unread, and hidden from a
// table that does not count food and water.
test("pass_time, travel and take_rest ask for a meal, only under the supplies variant", () => {
  for (const tool of ["pass_time", "travel", "take_rest"]) {
    const meal = adjudication(tool).fields.find((entry) => entry.name === "meal");
    assert.equal(meal?.kind, "text", tool);
    assert.equal(meal.required, undefined, `${tool} needs no meal`);
    assert.equal(meal.variant, "supplies", tool);
    assert.equal(fieldForHost(meal, () => false), null, `${tool} hidden on an older host`);
  }
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*suppliesMeal: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*suppliesMeal\?: boolean/);
  assert.match(read("src/app/campaigns/[campaignId]/DmActionForm.tsx"), /!field\.variant \|\| variantRules\[field\.variant\]/);
  // The water to be found counts for nothing without the variant either.
  for (const tool of ["pass_time", "travel"]) {
    assert.equal(adjudication(tool).fields.find((entry) => entry.name === "water")?.variant, "supplies", `${tool}'s water`);
  }
  // Every form is told the table's rules: the assist rail's suggestions and
  // the held asks showed the meal at a table without the variant.
  for (const file of ["DmConsolePanel", "DmAssistPanel", "HeldAsks"]) {
    const source = read(`src/app/campaigns/[campaignId]/${file}.tsx`);
    const forms = source.split("<DmActionForm").slice(1).map((rest) => rest.slice(0, rest.indexOf("/>")));
    assert.ok(forms.length, `${file} opens a form`);
    for (const form of forms) {
      assert.match(form, /variantRules=\{variantRules\}/, `a form in ${file} is not told the table's rules`);
    }
  }
});

// The fields a declaration's parts brought to the console (PR 749): an older
// host strips them unread, so an app compiled with them asks first. There a
// "Two-Weapon Fighting" or a flurry strike was swung as the Attack action's
// own swing, and Days or Blows came back as one stretch or one blow
// (PR 749 review); the attack's field is that host's bonusAttack.
test("pc_attack's Made with, travel's Days and damage_object's Blows ask for the host", () => {
  const field = (tool, name) => adjudication(tool).fields.find((entry) => entry.name === name);
  for (const [tool, name] of [["pc_attack", "feature"], ["travel", "days"], ["damage_object", "blows"]]) {
    assert.ok(field(tool, name), `${tool} ${name}`);
    assert.equal(fieldForHost(field(tool, name), () => true)?.name, name, `${tool} ${name} on a host that has it`);
  }
  assert.equal(fieldForHost(field("pc_attack", "feature"), () => false)?.name, "bonusAttack");
  assert.equal(fieldForHost(field("travel", "days"), () => false), null);
  assert.equal(fieldForHost(field("damage_object", "blows"), () => false), null);
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*actionParts: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*actionParts\?: boolean/);
});

// Magic ammunition (G18): an older host strips pc_attack's ammo unread and
// fires ordinary arrows, so the console asks for the host.
test("pc_attack's Ammunition asks for the host", () => {
  const field = adjudication("pc_attack").fields.find((entry) => entry.name === "ammo");
  assert.ok(field, "pc_attack has no Ammunition field");
  assert.ok(fieldForHost(field, () => true), "Ammunition on a host that has it");
  assert.equal(fieldForHost(field, () => false), null, "Ammunition shown to an older host");
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*magicAmmo: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*magicAmmo\?: boolean/);
});

// The console's Background and Skills for a new companion: an older host's
// add_companion strips both unread and recruits by the class list's first
// skills, so the app's console shows them only to a host that reads them.
test("add_companion's background and skills ask for the host", () => {
  const fields = adjudication("add_companion").fields;
  for (const name of ["background", "skills"]) {
    const field = fields.find((entry) => entry.name === name);
    assert.ok(field, name);
    assert.ok(fieldForHost(field, () => true), `${name} on a host that has it`);
    assert.equal(fieldForHost(field, () => false), null, `${name} hidden on an older host`);
  }
  assert.ok(read("src/lib/capabilities.ts").match(/^\s*companionTraining: true,$/m), "the server flags it");
  assert.match(read("src/lib/use-capabilities.ts"), /features\?: \{[^}]*companionTraining\?: boolean/);
});

// A human GM fields an invented foe by its challenge rating and renames a
// monster from the console's "Start a fight" box: the form used to keep the
// monster and count alone, so "pass cr" in the refusal could not be done.
test("the console's enemy lines carry an invented foe's challenge rating, a reskin's name and an earlier fight's enemyId", () => {
  const start = normalizeArgs(adjudication("start_encounter"), { enemies: "Sludge Wraith cr 2 x3\nbandit as Raider\n2 Mire Imp (CR 1/2)\ngoblin x2" });
  assert.deepEqual(start.enemies, [
    { monster: "Sludge Wraith", count: 3, cr: 2 },
    { monster: "bandit", count: 1, name: "Raider" },
    { monster: "Mire Imp", count: 2, cr: 0.5 },
    { monster: "goblin", count: 2 },
  ]);
  const listed = normalizeArgs(adjudication("add_enemies"), { enemies: [{ monster: "goblin", returning: "e1" }, { monster: "Bog Thing", cr: 3, name: "The Bog" }] });
  assert.deepEqual(listed.enemies, [
    { monster: "goblin", count: 1, returning: "e1" },
    { monster: "Bog Thing", count: 1, cr: 3, name: "The Bog" },
  ]);
});

test("cast_buff's form picks a summoning's kind and each target's form from the catalogue, never typed (issue 685)", () => {
  const entry = adjudication("cast_buff");
  const kind = entry.fields.find((field) => field.name === "kind");
  const mix = entry.fields.find((field) => field.name === "mix");
  assert.equal(kind?.kind, "summonKind", "Find Steed's kind is a pick, not a word in Another choice");
  assert.equal(mix?.kind, "summonMix", "Animate Dead's bones and corpses are steppers");
  assert.equal(kind.host?.feature, "summonPicker");
  assert.equal(mix.host?.feature, "summonPicker");
  assert.equal(checkArgs(entry, { characterId: "c1", spell: "Animate Dead", mix: [{ variant: "Skeleton", count: 2 }] }), null);
  assert.match(checkArgs(entry, { characterId: "c1", spell: "Animate Dead", mix: ["two skeletons"] }) ?? "", /list of rows/);
  const familiar = adjudication("summon_pet").fields.find((field) => field.name === "creatureType");
  assert.deepEqual(familiar?.options.map((option) => option.value), ["celestial", "fey", "fiend"]);
  assert.deepEqual(familiar?.onlyWhen, { field: "kind", equals: ["familiar"] });
  // Summon a pet's Creature is a pick over what the engine takes; an older
  // host keeps the text box it had.
  const creature = adjudication("summon_pet").fields.find((field) => field.name === "form");
  assert.equal(creature?.kind, "petForm");
  assert.equal(creature.host?.feature, "summonPicker");
  assert.equal(creature.host?.older?.kind, "text");
  assert.equal(consoleSummonShown("summonKind", summonCatalogue(summonSpellFor("Find Steed"))), true);
  assert.equal(consoleSummonShown("summonKind", summonCatalogue(summonSpellFor("Conjure Animals"))), false, "no kind to pick");
  assert.equal(consoleSummonShown("summonMix", summonCatalogue(summonSpellFor("Animate Dead"))), true);
  assert.equal(consoleSummonShown("summonMix", null), false, "no spell named yet");
  assert.deepEqual(mixRecord([{ variant: "Skeleton", count: 2 }]), { Skeleton: 2 });
});

// The 2026-11-15 rules audit's new console fields: each is one an older host
// strips unread (a pet's save forced on its owner, enemies caught by
// nobody, a scroll copied with no check) or refuses, so an app holding a
// newer console hides it there.
test("the rules audit's new console fields ask for the host", () => {
  const field = (tool, name) => adjudication(tool).fields.find((entry) => entry.name === name);
  for (const [tool, name, flag] of [
    ["learn_spell", "from", "scrollCopy"],
    ["cast_at_player", "petName", "petSaves"],
    ["heal", "petName", "petHealing"],
    ["take_action", "petName", "familiarHelp"],
    ["apply_hazard", "enemyIds", "enemyHazards"],
    ["apply_hazard", "minutes", "frigidWater"],
    ["apply_hazard", "place", "setTraps"],
    ["damage_object", "bound", "manaclesBound"],
    ["enemy_attack", "charged", "chargeRuns"],
    ["pet_attack", "charged", "chargeRuns"],
  ]) {
    assert.ok(field(tool, name), `${tool}.${name}`);
    assert.ok(fieldForHost(field(tool, name), () => true), `${tool}.${name} on a host that has it`);
    assert.equal(fieldForHost(field(tool, name), () => false), null, `${tool}.${name} hidden on an older host`);
    assert.ok(read("src/lib/capabilities.ts").match(new RegExp(`^\\s*${flag}: true,$`, "m")), `the server flags ${flag}`);
    assert.match(read("src/lib/use-capabilities.ts"), new RegExp(`features\\?: \\{[^}]*${flag}\\?: boolean`));
  }
  // pc_attack's run was Charger's alone on an older host, and reads so there.
  const charged = field("pc_attack", "charged");
  assert.match(fieldForHost(charged, () => true).help, /Charge or Pounce/);
  assert.match(fieldForHost(charged, () => false).label, /Charger/);
  assert.doesNotMatch(fieldForHost(charged, () => false).help, /Pounce/);
  const hazardTypes = (offers) => fieldForHost(field("apply_hazard", "type"), offers).options.map((option) => option.value);
  assert.ok(hazardTypes(() => true).includes("frigid_water"));
  assert.ok(!hazardTypes(() => false).includes("frigid_water"), "an older host is offered no frigid water");
});


test("extra cast outcomes localize only known result fields and preserve unknown grants", () => {
  const fixtures = [
    [
      "granted",
      "{spell} is cast through Chains of Carceri. Chains of Carceri targets a celestial, fiend or elemental only, and not the same creature again until a long rest.",
      "{spell} sesláno díky Chains of Carceri. Chains of Carceri lze zacílit pouze na nebešťana, běsa nebo elementála, a na stejného tvora znovu až po důkladném odpočinku.",
      "{spell} lancé grâce à Chains of Carceri. Chains of Carceri ne cible qu’un céleste, un fiélon ou un élémentaire, et ne peut cibler de nouveau la même créature avant un repos long."
    ],
    [
      "granted",
      "{spell} is cast through Grasping Tentacles. Casting it gives the warlock temporary hit points equal to their warlock level, and damage cannot break their concentration on it.",
      "{spell} sesláno díky Grasping Tentacles. Seslání dá černokněžníkovi dočasné životy rovné jeho úrovni černokněžníka a zranění nemůže přerušit jeho soustředění na toto kouzlo.",
      "{spell} lancé grâce à Grasping Tentacles. Le lancement confère à l’occultiste des points de vie temporaires égaux à son niveau d’occultiste, et les dégâts ne peuvent pas interrompre sa concentration sur ce sort."
    ],
    [
      "granted",
      "{spell} is cast through Shapechanger. The free casting is on the wizard themselves, into a beast of challenge rating 1 or lower.",
      "{spell} sesláno díky Shapechanger. Bezplatné seslání cílí na samotného kouzelníka a promění ho ve zvíře s nebezpečností 1 nebo nižší.",
      "{spell} lancé grâce à Shapechanger. Le lancement gratuit cible le magicien lui-même et le transforme en bête de facteur de puissance 1 ou moins."
    ],
    [
      "granted",
      "{spell} is cast with a spell slot; {source} gives it without one, once a short rest.",
      "{spell} sesláno s pozicí kouzla; {source} umožňuje seslání bez pozice jednou za krátký odpočinek.",
      "{spell} lancé avec un emplacement de sort ; {source} permet de le lancer sans emplacement une fois par repos court."
    ],
    [
      "granted",
      "{spell} is cast with a spell slot; {source} gives it without one, once a long rest.",
      "{spell} sesláno s pozicí kouzla; {source} umožňuje seslání bez pozice jednou za důkladný odpočinek.",
      "{spell} lancé avec un emplacement de sort ; {source} permet de le lancer sans emplacement une fois par repos long."
    ],
    [
      "granted",
      "{spell} is cast with a spell slot; {source} gives it without one, {count} times a short rest.",
      "{spell} sesláno s pozicí kouzla; {source} umožňuje seslání bez pozice {count}krát za krátký odpočinek.",
      "{spell} lancé avec un emplacement de sort ; {source} permet de le lancer sans emplacement {count} fois par repos court."
    ],
    [
      "granted",
      "{spell} is cast with a spell slot; {source} gives it without one, {count} times a long rest.",
      "{spell} sesláno s pozicí kouzla; {source} umožňuje seslání bez pozice {count}krát za důkladný odpočinek.",
      "{spell} lancé avec un emplacement de sort ; {source} permet de le lancer sans emplacement {count} fois par repos long."
    ],
    [
      "granted",
      "{spell} is cast with a spell slot; {source} gives it without one.",
      "{spell} sesláno s pozicí kouzla; {source} umožňuje seslání bez pozice.",
      "{spell} lancé avec un emplacement de sort ; {source} permet de le lancer sans emplacement."
    ],
    [
      "granted",
      "{spell} is cast through {source}.",
      "{spell} sesláno díky {source}.",
      "{spell} lancé grâce à {source}."
    ],
    [
      "slotRefund",
      "{feature}: a spent level {level} slot comes back.",
      "{feature}: obnovena utracená pozice kouzla {level}. úrovně.",
      "{feature} : un emplacement de sort dépensé de niveau {level} est récupéré."
    ],
    [
      "completed",
      "{spell}'s casting is complete and it takes effect now; it costs no action.",
      "Sesílání kouzla {spell} je dokončeno a kouzlo nyní účinkuje; nevyžaduje žádnou akci.",
      "L’incantation de {spell} est terminée et le sort prend effet maintenant ; cela ne coûte aucune action."
    ]
  ];
  const vars = {"spell":"Custom [A+B]","source":"Custom Grant (A+B)","feature":"Custom Feature [A+B]","count":"3","level":"2"};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [field, en, cs, fr] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", fr]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = { [field]: raw };
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
      assert.equal(result[field], raw);
      assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const [field, raw] of [
    [
      "granted",
      "Custom [A+B] is cast through Custom Grant. An unknown note."
    ],
    [
      "granted",
      "Custom [A+B] is cast through Dr. Custom."
    ],
    [
      "granted",
      "Custom [A+B] is cast with a spell slot; Custom Grant gives it without one, 1 times a short rest."
    ],
    [
      "granted",
      "Custom [A+B] is cast with a spell slot; Custom Grant gives it without one, 3 times a week rest."
    ],
    [
      "slotRefund",
      "Custom Feature: a spent level 0 slot comes back."
    ],
    [
      "slotRefund",
      "Custom Feature: a spent level 9 slot comes back."
    ]
  ]) {
    assert.deepEqual(describeAdjudicationResult({ [field]: raw }, t), [{ text: raw, tone: "info" }]);
  }
});


test("cast outcome costs, last slot recovery and wild surge advice localize only in their result fields", () => {
  const fixtures = [
    [
      "debtComesDue",
      "The Debt Comes Due: that was {name}'s last spell slot, and it comes straight back (level {level}). The use is spent until a long rest.",
      "The Debt Comes Due: {name} právě utratil svou poslední pozici kouzla a ta se okamžitě obnovuje ({level}. úroveň). Použití se obnoví po důkladném odpočinku.",
      "The Debt Comes Due : {name} vient de dépenser son dernier emplacement de sort, qui est immédiatement récupéré (niveau {level}). L’utilisation est dépensée jusqu’au prochain repos long."
    ],
    [
      "cost",
      "their action",
      "jejich akce",
      "son action"
    ],
    [
      "cost",
      "their bonus action",
      "jejich bonusová akce",
      "son action bonus"
    ],
    [
      "cost",
      "their reaction",
      "jejich reakce",
      "sa réaction"
    ],
    [
      "wildMagicSurge",
      "Tides of Chaos is spent: the GM may have {name} roll on the wild magic table now, and if so use_resource \"Wild Magic Surge\" rolls it and gives the use back.",
      "Tides of Chaos je vyčerpáno: PJ nyní může nechat {name} hodit na tabulku divoké magie; v takovém případě use_resource \"Wild Magic Surge\" provede hod a obnoví použití schopnosti.",
      "Tides of Chaos est dépensé : le MJ peut maintenant faire lancer {name} sur la table de magie sauvage ; dans ce cas, use_resource \"Wild Magic Surge\" effectue le jet et rend l’utilisation."
    ],
    [
      "wildMagicSurge",
      "The GM may have {name} roll a d20 for a Wild Magic Surge now: use_resource \"Wild Magic Surge\" rolls it, and on a 1 rolls on the wild magic table.",
      "PJ nyní může nechat {name} hodit k20 na Wild Magic Surge: use_resource \"Wild Magic Surge\" provede hod a při výsledku 1 také hod na tabulku divoké magie.",
      "Le MJ peut maintenant faire lancer un d20 à {name} pour Wild Magic Surge : use_resource \"Wild Magic Surge\" effectue le jet et, sur un 1, lance sur la table de magie sauvage."
    ]
  ];
  const vars = {"name":"Iris (A+B)","spell":"Custom [A+B]","feature":"Custom Feature [A+B]","cost":"3","level":"9","left":"2"};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [field, en, cs, fr] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", fr]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = { [field]: raw };
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
      assert.equal(result[field], raw);
      assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const level of ["0", "10", "01"]) {
    const raw = fill(fixtures[0][1]).replace("(level 9)", "(level " + level + ")");
    assert.deepEqual(describeAdjudicationResult({ debtComesDue: raw }, t), [{ text: raw, tone: "info" }]);
  }
});


test("cast timing, lunar boons, refills and shares localize known result templates", () => {
  const fixtures = [
    [
      "refilled",
      "Benign Transposition is ready again: a conjuration spell of level 1 or higher was cast.",
      "Benign Transposition je opět připraveno: bylo sesláno kouzlo školy vyvolávání 1. nebo vyšší úrovně.",
      "Benign Transposition est de nouveau disponible : un sort d’invocation de niveau 1 ou supérieur a été lancé."
    ],
    [
      "castingTime",
      "1 minute of casting; the clock moved on.",
      "Doba sesílání: 1 minuta. Herní čas se posunul.",
      "Durée d’incantation : 1 minute. Le temps de jeu a avancé."
    ],
    [
      "castingTime",
      "{count} minutes of casting; the clock moved on.",
      "Doba sesílání: {count} min. Herní čas se posunul.",
      "Durée d’incantation : {count} minutes. Le temps de jeu a avancé."
    ],
    [
      "castingTime",
      "1 hour of casting; the clock moved on.",
      "Doba sesílání: 1 hodina. Herní čas se posunul.",
      "Durée d’incantation : 1 heure. Le temps de jeu a avancé."
    ],
    [
      "castingTime",
      "{count} hours of casting; the clock moved on.",
      "Doba sesílání: {count} h. Herní čas se posunul.",
      "Durée d’incantation : {count} heures. Le temps de jeu a avancé."
    ],
    [
      "lunarBoons",
      "Lunar Boons: the spell just cast is of the {phase} phase's schools, so the Metamagic costs 1 sorcery point less. {name} has {left}/{max} boons left.",
      "Lunar Boons: právě seslané kouzlo patří ke školám fáze {phase}, takže metamagie stojí o 1 čarodějný bod méně. {name}: zbývá {left}/{max} požehnání.",
      "Lunar Boons : le sort qui vient d’être lancé appartient aux écoles de la phase {phase}, donc la métamagie coûte 1 point de sorcellerie de moins. Il reste {left}/{max} bienfaits à {name}."
    ],
    [
      "lunarBoons",
      "Lunar Boons: a spell of the {phase} phase's schools, so the Metamagic costs 1 sorcery point less. {name} has {left}/{max} boons left.",
      "Lunar Boons: kouzlo patří ke školám fáze {phase}, takže metamagie stojí o 1 čarodějný bod méně. {name}: zbývá {left}/{max} požehnání.",
      "Lunar Boons : le sort appartient aux écoles de la phase {phase}, donc la métamagie coûte 1 point de sorcellerie de moins. Il reste {left}/{max} bienfaits à {name}."
    ],
    [
      "lunarBoons",
      "Lunar Boons: if the next spell {name} casts is of the {phase} phase's schools (abjuration or divination), 1 sorcery point comes back and a boon is spent.",
      "Lunar Boons: pokud další kouzlo postavy {name} patří ke školám fáze {phase} (vymítání nebo věštění), obnoví se 1 čarodějný bod a spotřebuje se jedno požehnání.",
      "Lunar Boons : si le prochain sort lancé par {name} appartient aux écoles de la phase {phase} (abjuration ou divination), 1 point de sorcellerie est récupéré et un bienfait est dépensé."
    ],
    [
      "lunarBoons",
      "Lunar Boons: if the next spell {name} casts is of the {phase} phase's schools (enchantment or necromancy), 1 sorcery point comes back and a boon is spent.",
      "Lunar Boons: pokud další kouzlo postavy {name} patří ke školám fáze {phase} (očarování nebo nekromancie), obnoví se 1 čarodějný bod a spotřebuje se jedno požehnání.",
      "Lunar Boons : si le prochain sort lancé par {name} appartient aux écoles de la phase {phase} (enchantement ou nécromancie), 1 point de sorcellerie est récupéré et un bienfait est dépensé."
    ],
    [
      "lunarBoons",
      "Lunar Boons: if the next spell {name} casts is of the {phase} phase's schools (illusion or transmutation), 1 sorcery point comes back and a boon is spent.",
      "Lunar Boons: pokud další kouzlo postavy {name} patří ke školám fáze {phase} (iluze nebo proměna), obnoví se 1 čarodějný bod a spotřebuje se jedno požehnání.",
      "Lunar Boons : si le prochain sort lancé par {name} appartient aux écoles de la phase {phase} (illusion ou transmutation), 1 point de sorcellerie est récupéré et un bienfait est dépensé."
    ],
    [
      "shares",
      "{spell} holds {count} attack rolls from this one casting; {left} left this turn at no further cost, each its own entry in pc_attack's attacks.",
      "Jediné seslání kouzla {spell} umožňuje {count} hodů na útok; v tomto tahu zbývá {left} bez dalších nákladů, každý jako samostatná položka attacks v pc_attack.",
      "Cette seule incantation de {spell} permet {count} jets d’attaque ; il en reste {left} ce tour sans coût supplémentaire, chacun dans une entrée attacks de pc_attack."
    ],
    [
      "shares",
      "{spell} holds {count} darts from this one casting; {left} left this turn at no further cost, each its own entry in cast_at_enemy's targets.",
      "Jediné seslání kouzla {spell} umožňuje {count} střel; v tomto tahu zbývá {left} bez dalších nákladů, každá jako samostatná položka targets v cast_at_enemy.",
      "Cette seule incantation de {spell} permet {count} projectiles ; il en reste {left} ce tour sans coût supplémentaire, chacun dans une entrée targets de cast_at_enemy."
    ],
    [
      "shares",
      "{spell} holds {count} darts from this one casting; {left} left this turn at no further cost, each its own entry in heal's targets.",
      "Jediné seslání kouzla {spell} umožňuje {count} střel; v tomto tahu zbývá {left} bez dalších nákladů, každá jako samostatná položka targets v heal.",
      "Cette seule incantation de {spell} permet {count} projectiles ; il en reste {left} ce tour sans coût supplémentaire, chacun dans une entrée targets de heal."
    ],
    [
      "shares",
      "{spell} holds {count} targets from this one casting; {left} left this turn at no further cost, each its own entry in cast_at_enemy's targets.",
      "Jediné seslání kouzla {spell} umožňuje zacílit na {count} cílů; v tomto tahu zbývá {left} bez dalších nákladů, každý jako samostatná položka targets v cast_at_enemy.",
      "Cette seule incantation de {spell} permet {count} cibles ; il en reste {left} ce tour sans coût supplémentaire, chacune dans une entrée targets de cast_at_enemy."
    ],
    [
      "shares",
      "{spell} holds {count} targets from this one casting; {left} left this turn at no further cost, each its own entry in heal's targets.",
      "Jediné seslání kouzla {spell} umožňuje zacílit na {count} cílů; v tomto tahu zbývá {left} bez dalších nákladů, každý jako samostatná položka targets v heal.",
      "Cette seule incantation de {spell} permet {count} cibles ; il en reste {left} ce tour sans coût supplémentaire, chacune dans une entrée targets de heal."
    ]
  ];
  const vars = {"name":"Iris (A+B)","spell":"Custom [A+B]","phase":"Full Moon","count":"3","left":"2","max":"4"};
  const fill = (text, values = vars) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  for (const [field, en, cs, fr] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", fr]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = { [field]: raw };
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
      assert.equal(result[field], raw);
      assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const [field, raw] of [
    [
      "refilled",
      "Benign Transposition is ready again: a conjuration spell of level 1 or higher was cast. Unknown note."
    ],
    [
      "castingTime",
      "1 hours of casting; the clock moved on."
    ],
    [
      "castingTime",
      "0 minutes of casting; the clock moved on."
    ],
    [
      "castingTime",
      "1.5 hours of casting; the clock moved on."
    ],
    [
      "lunarBoons",
      "Lunar Boons: a spell of the Full Moon phase's schools, so the Metamagic costs 1 sorcery point less. Iris has 5/4 boons left."
    ],
    [
      "lunarBoons",
      "Lunar Boons: a spell of the Full Moon phase's schools, so the Metamagic costs 1 sorcery point less. Iris has 02/4 boons left."
    ],
    [
      "lunarBoons",
      "Lunar Boons: a spell of the Full Moon phase's schools, so the Metamagic costs 1 sorcery point less. Iris has 1/04 boons left."
    ],
    [
      "shares",
      "Custom holds 2 attack rolls from this one casting; 3 left this turn at no further cost, each its own entry in pc_attack's attacks."
    ],
    [
      "shares",
      "Custom holds 2 attack rolls from this one casting; -1 left this turn at no further cost, each its own entry in pc_attack's attacks."
    ],
    [
      "shares",
      "Custom holds 2 attack rolls from this one casting; 1 left this turn at no further cost, each its own entry in custom_tool's attacks."
    ]
  ]) {
    assert.deepEqual(describeAdjudicationResult({ [field]: raw }, t), [{ text: raw, tone: "info" }]);
  }
  // Zero remaining uses and all remaining shares are both real outcomes.
  for (const [field, en, cs] of fixtures.filter(([field, key]) => field === "shares" || field === "lunarBoons" && key.includes("{left}"))) {
    for (const left of ["0", field === "shares" ? vars.count : vars.max]) {
      const values = { ...vars, left };
      assert.deepEqual(describeAdjudicationResult({ [field]: fill(en, values) }, t), [{ text: fill(cs, values), tone: "info" }]);
    }
  }
});


test("known ritual, stone, concentration, action and metamagic results support Czech and English fallback", () => {
  const fixtures = [
    [
      "stoneChange",
      "{feature}: {name} may change its benefit now (it is {choice}): use_resource \"{feature}\" with the new one in variant, before their turn ends.",
      "{feature}: postava {name} nyní může změnit jeho účinek (aktuálně {choice}): použij use_resource \"{feature}\" s novou volbou v argumentu variant před koncem tahu."
    ],
    [
      "droppedConcentration",
      "The earlier casting of {spell} ended when it was cast again; its effects are gone.",
      "Předchozí seslání kouzla {spell} skončilo jeho opětovným sesláním; jeho účinky pominuly."
    ],
    [
      "droppedConcentration",
      "{previous} ended when {spell} was cast; its effects are gone.",
      "Sesláním kouzla {spell} skončilo kouzlo {previous}; jeho účinky pominuly."
    ],
    [
      "droppedConcentration",
      "{name}'s casting of {spell} fails ({next} took the concentration): the spell does not take effect, and no spell slot is spent.",
      "Sesílání kouzla {spell} postavou {name} selhalo (soustředění vyžaduje kouzlo {next}): kouzlo nenabylo účinku a žádná pozice kouzla nebyla utracena."
    ],
    [
      "note",
      "{spell} cast as a ritual: {count} minutes of casting, no slot spent. The clock moved on.",
      "{spell} sesláno jako rituál: doba sesílání {count} min, žádná pozice kouzla nebyla utracena. Herní čas se posunul."
    ],
    [
      "note",
      "{spell} cast as a ritual: no slot spent. Awakened Spellbook: cast at the spell's own casting time, without a ritual's 10 extra minutes (once until a long rest).",
      "{spell} sesláno jako rituál: žádná pozice kouzla nebyla utracena. Awakened Spellbook: sesláno za běžnou dobu sesílání kouzla bez 10 dodatečných minut rituálu (jednou do důkladného odpočinku)."
    ],
    [
      "note",
      "{spell} cast as a ritual: no slot spent. Awakened Spellbook: cast at the spell's own casting time, without a ritual's 10 extra minutes (once until a long rest). 1 minutes of casting; the clock moved on.",
      "{spell} sesláno jako rituál: žádná pozice kouzla nebyla utracena. Awakened Spellbook: sesláno za běžnou dobu sesílání kouzla bez 10 dodatečných minut rituálu (jednou do důkladného odpočinku). Doba sesílání: 1 minuta. Herní čas se posunul."
    ],
    [
      "note",
      "{spell} cast as a ritual: no slot spent. Awakened Spellbook: cast at the spell's own casting time, without a ritual's 10 extra minutes (once until a long rest). {count} minutes of casting; the clock moved on.",
      "{spell} sesláno jako rituál: žádná pozice kouzla nebyla utracena. Awakened Spellbook: sesláno za běžnou dobu sesílání kouzla bez 10 dodatečných minut rituálu (jednou do důkladného odpočinku). Doba sesílání: {count} min. Herní čas se posunul."
    ],
    [
      "costNote",
      "Quickened Spell: {spell} took the bonus action instead of the action.",
      "Quickened Spell: kouzlo {spell} spotřebovalo bonusovou akci namísto akce."
    ],
    [
      "costNote",
      "{feature}: {spell} took the bonus action instead of the action.",
      "{feature}: kouzlo {spell} spotřebovalo bonusovou akci namísto akce."
    ],
    [
      "costNote",
      "{name} spends their additional action (Action Surge) on casting {spell}.",
      "Postava {name} spotřebuje dodatečnou akci (Action Surge) na seslání kouzla {spell}."
    ],
    [
      "costNote",
      "{name} spends their extra action (Haste) on casting {spell}.",
      "Postava {name} spotřebuje dodatečnou akci (Haste) na seslání kouzla {spell}."
    ],
    [
      "metamagic",
      "Twinned Spell: {spell} takes a second creature in range, for 1 sorcery point. The second target is another creature, never the first again.",
      "Twinned Spell: kouzlo {spell} zasáhne druhého tvora v dosahu za 1 čarodějný bod. Druhým cílem musí být jiný tvor, nikoli opět první."
    ],
    [
      "metamagic",
      "Twinned Spell: {spell} takes a second creature in range, for {count} sorcery points. The second target is another creature, never the first again.",
      "Twinned Spell: kouzlo {spell} zasáhne druhého tvora v dosahu za {count} čarodějných bodů. Druhým cílem musí být jiný tvor, nikoli opět první."
    ]
  ];
  const vars = {"name":"Iris (A+B)","spell":"Custom [A+B]","feature":"Custom Feature [A+B]","choice":"Fire Resistance","previous":"Custom Previous [A+B]","next":"Custom Next [A+B]","count":"10"};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [field, en, cs] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", en]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = Object.freeze({ [field]: raw });
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
      assert.equal(result[field], raw);
      if (field !== "note") {
        assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      }
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const [field, raw] of [
    [
      "stoneChange",
      "Custom Feature: Iris may change its benefit now (it is fire): use_resource \"Different Feature\" with the new one in variant, before their turn ends."
    ],
    [
      "costNote",
      "Unknown sentence. Custom Feature: Custom took the bonus action instead of the action."
    ],
    [
      "note",
      "Custom cast as a ritual: 01 minutes of casting, no slot spent. The clock moved on."
    ],
    [
      "metamagic",
      "Twinned Spell: Custom takes a second creature in range, for 1 sorcery points. The second target is another creature, never the first again."
    ],
    [
      "droppedConcentration",
      "Unknown sentence. Bless ended when Bane was cast; its effects are gone."
    ]
  ]) {
    assert.deepEqual(describeAdjudicationResult({ [field]: raw }, t), [{ text: raw, tone: "info" }]);
  }
});

test("awakened spellbook and twinned spell settlements localize only known result templates", () => {
  const fixtures = [
    [
      "awakenedSpellbook",
      "{spell} deals {type} damage in place of {own}: the type of {from}, a spell of the slot's level in the book.",
      "Kouzlo {spell} působí zranění typu {type} namísto typu {own}: tento typ má kouzlo {from} stejné úrovně jako použitá pozice, zapsané v knize kouzel."
    ],
    [
      "metamagic",
      "Twinned Spell: {spell} takes a second creature in range, for 1 sorcery point ({delta} given back: the price is the spell's level). The second target is another creature, never the first again.",
      "Twinned Spell: kouzlo {spell} zasáhne druhého tvora v dosahu za 1 čarodějný bod (vráceno bodů: {delta}; cena odpovídá úrovni kouzla). Druhým cílem musí být jiný tvor, nikoli opět první."
    ],
    [
      "metamagic",
      "Twinned Spell: {spell} takes a second creature in range, for {count} sorcery points ({charge} more charged: the price is the spell's level). The second target is another creature, never the first again.",
      "Twinned Spell: kouzlo {spell} zasáhne druhého tvora v dosahu za {count} čarodějných bodů (dodatečně utraceno bodů: {charge}; cena odpovídá úrovni kouzla). Druhým cílem musí být jiný tvor, nikoli opět první."
    ],
    [
      "metamagic",
      "Twinned Spell: {spell} takes a second creature in range, for {count} sorcery points ({delta} given back: the price is the spell's level). The second target is another creature, never the first again.",
      "Twinned Spell: kouzlo {spell} zasáhne druhého tvora v dosahu za {count} čarodějných bodů (vráceno bodů: {delta}; cena odpovídá úrovni kouzla). Druhým cílem musí být jiný tvor, nikoli opět první."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: it has a range of self. The 1 sorcery point paid for it is back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: má dosah na sesilatele. Vrací se 1 čarodějný bod utracený za zdvojení a kouzlo je sesláno na jediný cíl."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: it has a range of self. The {count} sorcery points paid for it are back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: má dosah na sesilatele. Vrací se {count} čarodějných bodů utracených za zdvojení a kouzlo je sesláno na jediný cíl."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: it can target more than one creature at this level. The 1 sorcery point paid for it is back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: na této úrovni může cílit na více než jednoho tvora. Vrací se 1 čarodějný bod utracený za zdvojení a kouzlo je sesláno na jediný cíl."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: it can target more than one creature at this level. The {count} sorcery points paid for it are back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: na této úrovni může cílit na více než jednoho tvora. Vrací se {count} čarodějných bodů utracených za zdvojení a kouzlo je sesláno na jediný cíl."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: twinning it costs {price} sorcery points. The 1 sorcery point paid for it is back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: jeho zdvojení stojí {price} čarodějných bodů. Vrací se 1 čarodějný bod utracený za zdvojení a kouzlo je sesláno na jediný cíl."
    ],
    [
      "metamagic",
      "Twinned Spell does not take {spell}: twinning it costs {price} sorcery points. The {count} sorcery points paid for it are back, and the spell is cast on its one target.",
      "Twinned Spell nelze použít na kouzlo {spell}: jeho zdvojení stojí {price} čarodějných bodů. Vrací se {count} čarodějných bodů utracených za zdvojení a kouzlo je sesláno na jediný cíl."
    ]
  ];
  const vars = {"spell":"Custom [A+B]","type":"fire","own":"cold","from":"Other [C+D]","count":"2","delta":"3","charge":"1","price":"5"};
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  for (const [field, en, cs] of fixtures) {
    const raw = fill(en);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", en]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = Object.freeze({ [field]: raw });
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: fill(expected), tone: "info" }]);
      assert.equal(result[field], raw);
      assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const [field, raw] of [
    [
      "metamagic",
      "Twinned Spell: Custom takes a second creature in range, for 1 sorcery point (0 given back: the price is the spell's level). The second target is another creature, never the first again."
    ],
    [
      "metamagic",
      "Twinned Spell: Custom takes a second creature in range, for 1 sorcery point (1 more charged: the price is the spell's level). The second target is another creature, never the first again."
    ],
    [
      "metamagic",
      "Twinned Spell: Custom takes a second creature in range, for 2 sorcery points (2 more charged: the price is the spell's level). The second target is another creature, never the first again."
    ],
    [
      "metamagic",
      "Twinned Spell: Custom takes a second creature in range, for 2 sorcery points (01 more charged: the price is the spell's level). The second target is another creature, never the first again."
    ],
    [
      "metamagic",
      "Twinned Spell does not take Custom: twinning it costs 2 sorcery points. The 2 sorcery points paid for it are back, and the spell is cast on its one target."
    ],
    [
      "metamagic",
      "Twinned Spell does not take Custom: unknown reason. The 1 sorcery point paid for it is back, and the spell is cast on its one target."
    ],
    [
      "awakenedSpellbook",
      "Custom deals fire damage in place of cold: the type of Other, a spell of the slot's level in the book. Unknown tail."
    ]
  ]) {
    assert.deepEqual(describeAdjudicationResult({ [field]: raw }, t), [{ text: raw, tone: "info" }]);
  }
});

test("failed enemy Counterspell and cantrip attack result notes localize with English fallback", () => {
  const fixtures = [
    [
      "counterspell",
      "{enemy} casts Counterspell (its reaction, a level-{slot} slot) ({ability} check {rolled} against DC {dc}) and fails: {name}'s {spell} goes ahead.",
      "Tvor {enemy} sesílá Counterspell (svou reakcí, z pozice {slot}. úrovně) (ověření {ability}: {rolled} proti SO {dc}) a neuspěje: kouzlo {spell} postavy {name} pokračuje."
    ],
    [
      "costNote",
      "Extra Attack: {spell} takes the place of one attack of the Attack action.",
      "Extra Attack: kouzlo {spell} nahrazuje jeden útok v rámci akce Útok."
    ],
    [
      "costNote",
      "{name} spends their additional action (Action Surge) on the Attack action. Extra Attack: {spell} takes the place of one attack of the Attack action.",
      "Postava {name} spotřebuje dodatečnou akci (Action Surge) na akci Útok. Extra Attack: kouzlo {spell} nahrazuje jeden útok v rámci akce Útok."
    ]
  ];
  const vars = {"enemy":"Enemy [C+D]","name":"Iris (A+B)","spell":"Custom [A+B]","slot":"3","ability":"INT","rolled":"12","dc":"15"};
  for (const [field, en, cs] of fixtures) {
    const raw = translateSlotResult("en", en, vars);
    for (const [locale, expected] of [["en", en], ["cs", cs], ["fr", en]]) {
      const t = (key, values) => translateSlotResult(locale, key, values);
      const result = Object.freeze({ [field]: raw });
      assert.deepEqual(describeAdjudicationResult(result, t), [{ text: translateSlotResult("en", expected, vars), tone: "info" }]);
      assert.equal(result[field], raw);
      assert.deepEqual(describeAdjudicationResult({ note: raw }, t), [{ text: raw, tone: "info" }]);
      const unknown = raw + " Unknown tail.";
      assert.deepEqual(describeAdjudicationResult({ [field]: unknown }, t), [{ text: unknown, tone: "info" }]);
    }
  }
  const t = (key, values) => translateSlotResult("cs", key, values);
  for (const invalid of [{"slot":"2"},{"dc":"13"},{"rolled":"15"},{"rolled":"012"},{"ability":"XYZ"}]) {
    const raw = translateSlotResult("en", fixtures[0][1], { ...vars, ...invalid });
    assert.deepEqual(describeAdjudicationResult({ counterspell: raw }, t), [{ text: raw, tone: "info" }]);
  }
  const raw = "Unknown sentence. " + translateSlotResult("en", fixtures[2][1], vars);
  assert.deepEqual(describeAdjudicationResult({ costNote: raw }, t), [{ text: raw, tone: "info" }]);
});

console.log(`invoke-catalog: ${passed} tests passed`);

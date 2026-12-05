// A check a player asks for by name, read from their words (issue 1219).
// Pure: no database, no model.
//
// A player asked for Stealth, for Perception and for their wolf's Perception
// before the party went on, and the AI told each outcome in prose ("your wolf
// lifts its muzzle without a growl") and moved the party, with no roll. Two
// things let that through:
//   - the question gate (player-word.ts deedUnasked, swayUnasked) held "Can I
//     make a Stealth check?" to be only a question, and refused the roll the
//     player was asking for;
//   - nothing in the turn noticed a check the player named that no tool
//     rolled (turn.ts sends the model back once, askedCheckPrompt).
// So a line asks for a check when it asks for dice outright ("roll for it",
// "a Perception check", "jet de Discrétion", "tirada de Sigilo",
// "Wahrnehmungswurf"), or, for the gate, when it names the very skill the
// call would roll.

import skillsJson from "@/lib/srd/skills.json";
import { textKey } from "@/lib/language/text-logic";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The English names a check goes by: every skill, and every ability.
const CHECK_NAMES = [...skillsJson.skills.map((skill) => skill.name), "Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"]
  .map(escape)
  .join("|");

// Words that ask for dice, in each language the server plays in. English:
// "roll" with what is rolled or why after it ("roll for it", "roll to climb",
// "roll Stealth", "roll a d20"; "I roll under the table" and "I roll to the
// side" ask for nothing), a check, save or roll named with its skill or
// ability ("a Perception check", "a Dex save"), "a skill check", "a saving
// throw". French "jet de", "test de"; Spanish "tirada", "tirar" (not "tirar
// de", to pull), "prueba de"; German "würfeln", "Wurf", "eine Probe", and a
// compound that ends in either ("Heimlichkeitswurf", "Athletikprobe"); an
// English "probe" alone asks for nothing. Czech asks with a named roll, a
// saving throw or an explicit request to roll dice.
const ROLL_ASK = new RegExp(
  [
    String.raw`(?<!\p{L})roll(?:s|ing)?\s+(?:for(?!\s+cover(?!\p{L}))|to\s+(?!(?:the|a|an|my|his|her|their|its|one|safety|cover)(?!\p{L}))\p{L}|dice|the\s+dice|initiative|a?\s*d\d+|(?:a|an|my|his|her|their|its)\s+(?:${CHECK_NAMES}|check|save|die)(?!\p{L})|(?:${CHECK_NAMES})(?!\p{L}))`,
    String.raw`(?<!\p{L})(?:${CHECK_NAMES}|str|dex|con|int|wis|cha|skill|ability)(?:\s*\((?:${CHECK_NAMES})\))?\s+(?:checks?|saves?|saving\s+throws?|rolls?)(?!\p{L})`,
    String.raw`(?<!\p{L})saving\s+throws?(?!\p{L})`,
    String.raw`(?<!\p{L})(?:jets?|tests?)\s+d(?:e|['’])`,
    String.raw`(?<!\p{L})(?:tiradas?|tirar(?!\s+(?:de|del)(?!\p{L}))|pruebas?\s+de)(?!\p{L})`,
    String.raw`(?<!\p{L})(?:würfel\p{L}*|wurf|(?:eine|die|der)\s+probe)(?!\p{L})|\p{L}{3,}(?:wurf|probe)(?!\p{L})`,
    String.raw`(?<!\p{L})(?:záchrann(?:ý|ého|ému|ém)\s+hod(?:u|em)?|hod(?:it|ím|íš|í|íme|íte|il|ila)?\s+si|si\s+hod(?:it|ím|íš|í|íme|íte|il|ila)|hod(?:u|em|it|ím|íš|í|íme|íte|il|ila)?\s+(?:kostkou|kostkami|[kd]\d+|na\s+(?:akrobaci|ovládání\s+zvířat|zacházení\s+se\s+zvířaty|mystik|arkán|atleti[ck]|klam|histori|dějin|vhled|zastrašov|pátrán|vyšetřov|lékařstv|medicín|přírod|vnímán|vystupov|přesvědčov|náboženstv|čachr|nenápadnost|plížen|přežit|sílu|síly|obratnost|odolnost|inteligenc|moudrost|charism|iniciativ|útok|záchran|vlastnost|dovednost)\p{L}*)|ověření\s+(?:akrobaci|ovládání\s+zvířat|zacházení\s+se\s+zvířaty|mystik|arkán|atleti[ck]|klam|histori|dějin|vhled|zastrašov|pátrán|vyšetřov|lékařstv|medicín|přírod|vnímán|vystupov|přesvědčov|náboženstv|čachr|nenápadnost|plížen|přežit|sílu|síly|obratnost|odolnost|inteligenc|moudrost|charism|iniciativ|útok|záchran|vlastnost|dovednost)\p{L}*)(?!\p{L})`,
  ].join("|"),
  "iu",
);

// Each skill by the names a table writes it, beside the SRD's English and the
// official French SRD's (skills.json): the Spanish and German books' own, and
// Czech forms including inflected skill names. A
// name may open a longer word, as German writes the check
// ("Heimlichkeitswurf", "Wahrnehmungsprobe").
const SKILL_NAMES: Record<string, readonly string[]> = {
  acrobatics: ["acrobacias", "akrobatik", "akrobaci"],
  animal_handling: ["trato con animales", "mit tieren umgehen", "umgang mit tieren", "ovládání zvířat", "zacházení se zvířaty"],
  arcana: ["arcanos", "arkane kunde", "mystik", "arkán"],
  athletics: ["atletismo", "athletik", "atletic", "atletik"],
  deception: ["engaño", "täuschen", "täuschung", "klamání", "klamu"],
  history: ["historia", "geschichte", "histori", "dějin"],
  insight: ["perspicacia", "motiv erkennen", "vhled"],
  intimidation: ["intimidación", "einschüchtern", "einschüchterung", "zastrašování", "zastrašov"],
  investigation: ["investigación", "nachforschungen", "pátrání", "vyšetřování"],
  medicine: ["medicina", "medizin", "heilkunde", "lékařství", "lékařstv", "medicín"],
  nature: ["naturaleza", "naturkunde", "natur", "přírod"],
  perception: ["percepción", "wahrnehmung", "vnímání", "vnímán"],
  performance: ["interpretación", "auftreten", "vystupování", "vystupov"],
  persuasion: ["persuasión", "überzeugen", "přesvědčování", "přesvědčov"],
  religion: ["religión", "religion", "náboženství", "náboženstv"],
  sleight_of_hand: ["juego de manos", "fingerfertigkeit", "čachr", "obratnost rukou"],
  stealth: ["sigilo", "heimlichkeit", "nenápadnost", "plížení"],
  survival: ["supervivencia", "überlebenskunst", "überleben", "přežití", "přežit"],
};

const SKILL_PATTERNS = skillsJson.skills.map((skill) => ({
  id: skill.id,
  pattern: new RegExp(`(?<!\\p{L})(?:${[skill.name, skill.fr, ...(SKILL_NAMES[skill.id] ?? [])].map((name) => escape(textKey(name))).join("|")})`, "u"),
}));

// The skills a line names, by id, in any of those languages.
function skillsNamed(text: string): Set<string> {
  const said = textKey(text);
  return new Set(SKILL_PATTERNS.filter((entry) => entry.pattern.test(said)).map((entry) => entry.id));
}

// Whether a line asks for dice outright.
export function asksForDice(text: string): boolean {
  return ROLL_ASK.test(text);
}

// Whether a line asks for the check a call would roll: it names that check's
// skill ("Can I use Acrobatics to cross?", "Kann ich auf Heimlichkeit
// würfeln?"), or asks for dice and names no other skill ("Could I roll to
// climb it?"). At a table that is a request, and the GM lets the player roll
// it. A question about a Perception check asks for no Athletics, and "How do
// we get up there?" names no check and stays a question.
export function asksForCheck(text: string, skill?: string): boolean {
  const named = skillsNamed(text);
  const id = textKey(skill ?? "").replace(/ /g, "_");
  return (id !== "" && named.has(id)) || (named.size === 0 && asksForDice(text));
}

// The tools whose call rolls or settles a check: once the turn made one, the
// model answered the ask, with the dice or with the engine's refusal.
export const CHECK_TOOLS: ReadonlySet<string> = new Set(["request_roll", "group_check", "check_notice", "social_check", "scene_check", "take_action", "npc_reaction"]);

export type AskedCheck = { characterId: string; name: string; quote: string };

// The checks the players asked for that nothing this turn rolled: none when
// the turn rolled any die or called a check's tool. `asked`: each player's
// character with their own lines since the GM last spoke.
export function checksAskedUnrolled(
  asked: readonly { characterId: string; name: string; lines: readonly string[] }[],
  calledTools: readonly string[],
  rolled: number,
): AskedCheck[] {
  if (rolled > 0 || calledTools.some((name) => CHECK_TOOLS.has(name))) {
    return [];
  }
  return asked.flatMap((entry) => {
    const line = entry.lines.find(asksForDice);
    return line ? [{ characterId: entry.characterId, name: entry.name, quote: line.trim().slice(0, 160) }] : [];
  });
}

// Sent once a turn when the reply told a check a player asked for with no
// roll. It leaves the ruling to the model: a check whose outcome is certain
// is narrated, as a table's GM would say so.
export function askedCheckPrompt(asked: readonly AskedCheck[]): string {
  const who = asked.map((entry) => `${entry.name} ("${entry.quote}", characterId=${entry.characterId})`).join(" and ");
  return `[System] ${who} asked for a check, and nothing this turn rolled it, so what your reply told of it has not happened. Call request_roll for it now (group_check when several try it together; petName with its owner's characterId for a familiar's or beast companion's check), then narrate from the result. If you must first ask the player what exactly they try, ask it and stop; only if no roll could change the outcome, narrate that plainly instead.`;
}

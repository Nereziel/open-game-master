// The transcript and the new-adventurer banner show the same canonical
// English note in the reader's language. Match only whole engine templates:
// names, custom content and backstories are data, not translation keys.
import { contentName } from "@/lib/content/names";
import { translate, type Locale, type TranslateVars } from "./translate";

export const INTRODUCE_JOINER_NOW = "Introduce the newly joined character into the scene now.";

export function leadDirectionDisplay(raw: string, locale: Locale): string {
  return raw === INTRODUCE_JOINER_NOW
    ? translate(locale, "Introduce the newly joined character into the scene now.")
    : raw;
}

// Old notes have one combined race/class label rather than separate fields.
// Prefer a split where both terms are known; keep the unrecognized part
// verbatim if only one term is in the locale's official-name maps.
function descriptionDisplay(raw: string, locale: Locale): string {
  let partial: string | undefined;
  for (const boundary of raw.matchAll(/ +/g)) {
    const index = boundary.index ?? 0;
    const species = raw.slice(0, index);
    const calling = raw.slice(index + boundary[0].length);
    if (!species || !calling) continue;
    const speciesLabel = contentName("species", species, locale);
    const callingLabel = contentName("classes", calling, locale);
    if (speciesLabel !== species && callingLabel !== calling) {
      return [speciesLabel, callingLabel].join(", ");
    }
    if (speciesLabel !== species) partial = [speciesLabel, calling].join(", ");
    else if (!partial && callingLabel !== calling) partial = [species, callingLabel].join(", ");
  }
  return partial ?? raw;
}

export function partyNoteDisplay(raw: string, locale: Locale): string {
  if (locale === "en") return raw;
  const t = (key: string, vars?: TranslateVars) => translate(locale, key, vars);

  // announceMidGameJoin: the optional backstory can contain punctuation,
  // line breaks and even the words used elsewhere in a system note.
  let match = /^([\s\S]+?), a ([\s\S]+?), joins the party(?:, taking the place of ([\s\S]+?), who fell)?\.(?: Their backstory: ([\s\S]*))? Introduce them into the scene at the next natural moment\.$/.exec(raw);
  if (match) {
    const [, name, description, replaced, backstory] = match;
    const key = replaced
      ? "{name}, a {description}, joins the party, taking the place of {replaced}, who fell."
      : "{name}, a {description}, joins the party.";
    if (t(key) === key) return raw;
    const head = t(key, { name, description: descriptionDisplay(description, locale), replaced: replaced ?? "" });
    const past = backstory === undefined ? "" : " " + t("Their backstory: {backstory}", { backstory });
    return head + past + " " + t("Introduce them into the scene at the next natural moment.");
  }

  // The companion creation route uses the same instruction with a
  // different announcement. Do not send the localized text to the engine.
  match = /^(?:(.+?) brings a companion into the party|A companion joins the party): ([\s\S]+?), a ([\s\S]+?)\. Introduce them into the scene at the next natural moment\.$/.exec(raw);
  if (match) {
    const [, bringer, name, description] = match;
    const key = bringer
      ? "{bringer} brings a companion into the party: {name}, a {description}."
      : "A companion joins the party: {name}, a {description}.";
    if (t(key) === key) return raw;
    return t(key, { bringer: bringer ?? "", name, description: descriptionDisplay(description, locale) })
      + " " + t("Introduce them into the scene at the next natural moment.");
  }
  match = /^([\s\S]+?) is handed to the GM: from here they travel with the party as a companion, and the GM plays their turns\.$/.exec(raw);
  if (match) return t("{name} is handed to the GM: from here they travel with the party as a companion, and the GM plays their turns.", { name: match[1] });

  if (raw === "The party has a new lead.") return t("The party has a new lead.");
  match = /^([\s\S]+?)'s player is now the party lead\.$/.exec(raw);
  if (match) return t("{name}'s player is now the party lead.", { name: match[1] });

  match = /^(?:([\s\S]+?)'s player|A player) asks the GM to write (a temporary ally|a companion) into the story at the next natural moment\.$/.exec(raw);
  if (match) {
    if (match[2] === "a temporary ally") {
      return match[1]
        ? t("{name}'s player asks the GM to write a temporary ally into the story at the next natural moment.", { name: match[1] })
        : t("A player asks the GM to write a temporary ally into the story at the next natural moment.");
    }
    return match[1]
      ? t("{name}'s player asks the GM to write a companion into the story at the next natural moment.", { name: match[1] })
      : t("A player asks the GM to write a companion into the story at the next natural moment.");
  }

  match = /^The party lead sends ([\s\S]+?) on their way; they leave the party\.$/.exec(raw);
  if (match) return t("The party lead sends {name} on their way; they leave the party.", { name: match[1] });
  return raw;
}

// The cadence decides which signal to name. Translate that signal, without
// changing its thresholds or guessing based on the other counter.
export function cadenceReasonDisplay(raw: string, locale: Locale): string {
  const match = /^(\d+) (player action|player actions|roll|rolls) since anything was written down\.$/.exec(raw);
  if (!match) return raw;
  const count = match[1];
  switch (match[2]) {
    case "player action": return translate(locale, "{count} player action since anything was written down.", { count });
    case "player actions": return translate(locale, "{count} player actions since anything was written down.", { count });
    case "roll": return translate(locale, "{count} roll since anything was written down.", { count });
    case "rolls": return translate(locale, "{count} rolls since anything was written down.", { count });
    default: return raw;
  }
}

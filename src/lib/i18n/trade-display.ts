// Presentation only: canonical summaries and offers remain unchanged for the engine.
import { contentName } from "@/lib/content/names";
import { itemDisplayName } from "@/lib/content/item-display";
import { formatPrice, localizeCoins } from "@/lib/srd/currency";
import type { CharacterSheet } from "@/lib/schemas/sheet";
import type { TradeLine, TradeOffer } from "@/lib/dm/trade-logic";
import { translate, type Locale } from "./translate";

type Trader = Pick<CharacterSheet, "name" | "equipment">;
const tradeKey = "{from} offers {give} to {to} for {want}";

function sideDisplay(lines: TradeLine[], cp: number, trader: Trader, locale: Locale): string {
  const parts = lines.map((line) => {
    const row = trader.equipment.find((item) => item.name === line.name);
    const name = row ? itemDisplayName(row, locale) : contentName("items", line.name, locale);
    return line.qty > 1 ? name + " x" + line.qty : name;
  });
  if (cp > 0) parts.push(localizeCoins(formatPrice(cp), locale));
  return parts.join(", ") || translate(locale, "nothing");
}

export function tradeOfferDisplay(offer: TradeOffer, from: Trader, to: Trader, locale: Locale): string {
  return translate(locale, tradeKey, {
    from: from.name, to: to.name,
    give: sideDisplay(offer.give, offer.giveCp, from, locale),
    want: sideDisplay(offer.want, offer.wantCp, to, locale),
  });
}

function historicSide(raw: string, locale: Locale): string {
  if (raw === "nothing") return translate(locale, "nothing");
  // Historic summaries do not carry item identity. Keep unknown names.
  return raw.split(", ").map((part) => {
    if (/^\d+ (?:gp|sp|cp|ep|pp)(?: \d+ (?:gp|sp|cp|ep|pp))*$/.test(part)) return localizeCoins(part, locale);
    const quantity = /^(.*?)( x\d+)?$/.exec(part);
    return quantity ? contentName("items", quantity[1], locale) + (quantity[2] ?? "") : part;
  }).join(", ");
}

export function tradeSummaryDisplay(raw: string, locale: Locale): string {
  if (locale !== "cs") return raw;
  const match = /^(.+?) offers (.+?) to (.+?) for (.+)$/.exec(raw);
  if (!match) return raw;
  const [, from, give, to, want] = match;
  return translate(locale, tradeKey, { from, to, give: historicSide(give, locale), want: historicSide(want, locale) });
}

export function tradeNoteDisplay(raw: string, locale: Locale): string {
  if (locale !== "cs") return raw;
  const patterns: Array<[RegExp, string, boolean]> = [
    [/^The lead accepted the offer for (.+?): (.+)\.$/, "The lead accepted the offer for {name}: {summary}.", true],
    [/^(.+?) accepted the offer: (.+)\.$/, "{name} accepted the offer: {summary}.", true],
    [/^The lead declined the offer for (.+?): (.+)\. Nothing changed\.$/, "The lead declined the offer for {name}: {summary}. Nothing changed.", true],
    [/^(.+?) declined the offer: (.+)\. Nothing changed\.$/, "{name} declined the offer: {summary}. Nothing changed.", true],
    [/^(.+?) withdrew the offer: (.+)\. Nothing changed\.$/, "{name} withdrew the offer: {summary}. Nothing changed.", true],
    [/^The offer lapsed unanswered: (.+)\. Nothing changed\.$/, "The offer lapsed unanswered: {summary}. Nothing changed.", false],
  ];
  for (const [pattern, key, named] of patterns) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const source = match[named ? 2 : 1];
    const summary = tradeSummaryDisplay(source, locale);
    if (summary === source) return raw;
    return translate(locale, key, { name: named ? (match[1] === "The lead" ? translate(locale, "The lead") : match[1]) : "", summary });
  }
  const failed = /^The offer "(.+)" could not be applied(?: \((.+)\))?\. Nothing changed\.$/.exec(raw);
  if (failed) {
    const summary = tradeSummaryDisplay(failed[1], locale);
    if (summary !== failed[1]) {
      const reason = failed[2] ? translate(locale, failed[2] + ".") : "";
      return translate(locale, "The trade could not be completed: {summary}. Nothing changed.", { summary }) + (reason ? " " + reason : "");
    }
  }
  return raw;
}

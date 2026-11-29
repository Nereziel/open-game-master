// English names are still the exact-match tool inputs; the annotation is
// vocabulary for Czech prose only, never a new name stored on the sheet.
import { itemDisplayName } from "@/lib/content/item-display";
import type { TableLanguage } from "@/lib/schemas/game-settings-options";

type Item = Parameters<typeof itemDisplayName>[0];

export function narrationItemAlias(item: Item, language: TableLanguage | undefined): string {
  if (language !== "czech") return "";
  const shown = itemDisplayName(item, "cs");
  return shown !== item.name ? " (Czech narration: " + shown + ")" : "";
}

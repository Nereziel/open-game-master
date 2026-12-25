import { hasPublicationCatalog, type PublicationLocale } from "./publication-locales";
import { publicationReaders } from "./published-text";
import { russianEntries, russianEntry, russianFeatures } from "./russian-text";

const catalogs: Record<PublicationLocale, ReturnType<typeof publicationReaders>> = {
  cs: publicationReaders({
    spells: () => import("./reading-cs/spells.json"),
    items: () => import("./reading-cs/items.json"),
    monsters: () => import("./reading-cs/monsters.json"),
  }),
  ru: { entry: russianEntry, entries: russianEntries, features: russianFeatures },
};

export function publicationCatalog(locale: string) {
  return hasPublicationCatalog(locale) ? catalogs[locale] : undefined;
}

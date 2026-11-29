// Keep authored subclass prose and reviewed UI wording in the same Czech
// chunk without editing the generated gettext catalog.
import catalog from "./cs.json";
import authoredSubclassText from "./authored-subclass-text-cs.json";

const combinedCatalog = {
  ...catalog,
  messages: {
    ...authoredSubclassText,
    ...catalog.messages,
    // Reviewed wording wins even after the generated catalog is refreshed.
    "Prepared list full": "Více kouzel připravit nelze",
    "Choose which die counts": "Vyber, která kostka platí",
    "Choose which die counts.": "Vyber, která kostka platí.",
    "Fit board": "Zobrazit celou mapu",
    "Fit the whole board": "Zobrazit celou mapu",
    "Draw on the board": "Kreslit na mapu",
    "Enlarge battle map": "Zvětšit bojovou mapu",
    "Painted battle maps": "Ilustrované bojové mapy",
    "Change this square": "Změnit toto pole",
    "Point at a tile": "Ukázat na pole",
    "Tap a tile to point at it.": "Klepnutím na pole na něj ukážeš.",
    "Now tap the tile it stands on.": "Teď klepni na pole, na kterém stojí.",
    "names on tiles": "jména na polích",
    "The keys work while the board is lit: click it, or Tab to it.": "Ovládání klávesnicí funguje, když je mapa vybraná. Klikni na ni nebo ji vyber klávesou Tab.",
    "New lore entry": "Nový záznam o světě",
    "Lore: {title}": "Záznam o světě: {title}",
    "Facts and lore:": "Fakta a informace o světě:",
    " World entries that link to it keep the link: {names}.": " Odkazy v záznamech o světě zůstanou zachované: {names}.",
    "Add a beat": "Přidat dějový bod",
    "Reword this beat": "Přeformulovat dějový bod",
    "What happens in this beat": "Co se v tomto dějovém bodě stane",
    "The scene somebody has been waiting for. Becomes an arc beat.": "Scéna, na kterou někdo čekal. Stane se dějovým bodem příběhového oblouku.",
    "What is already true when the campaign opens. Becomes a lore entry.": "Co ve světě platí už na začátku kampaně. Vznikne z toho záznam o světě.",
    "Somewhere the party can stand. Becomes a lore entry.": "Místo, kde se družina může nacházet. Vznikne z něj záznam o světě.",
  },
};

export default combinedCatalog;

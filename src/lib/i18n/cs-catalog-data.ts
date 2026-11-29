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
    " Your scores are not set yet, so each class says what it needs.": " Hodnoty vlastností zatím nejsou nastavené. U každého povolání proto najdeš jeho požadavky.",
    "This server uses the basic rules set (SRD 5.1), so some races, classes and backgrounds from other books are not offered.": "Server používá základní pravidla SRD 5.1. Některé druhy, povolání a zázemí z jiných příruček proto nejsou v nabídce.",
    " to rolls that use it. Tap any ⓘ to see which ability a skill leans on. A greyed skill is already yours from your race or background, so a class pick on it would be wasted.": " k hodům, při kterých ji používáš. Klepnutím na ⓘ zjistíš, ze které vlastnosti dovednost vychází. Zašedlé dovednosti už máš díky druhu nebo zázemí. Při výběru dovedností povolání proto zvol jiné.",
    "Their background: the skills and kit their past gave them.": "Zázemí postavy: dovednosti a výbava z jejího dřívějšího života.",
    "What your character did before adventuring.": "Čím se postava zabývala, než se vydala za dobrodružstvím.",
    "Backgrounds the builder offers, with the skills it grants.": "Zázemí dostupná při tvorbě postavy a dovednosti, které poskytují.",
    "from your sheet": "z deníku postavy",
    "Every number on the sheet and how it is made": "Všechny hodnoty v deníku postavy a jejich výpočet",
    "What would you love to see happen? A romance, a rival, a redemption, an old debt paid. Only you and the GM see this. The GM reads it every turn and steers toward it when the story allows. You can change it later from your character sheet.": "Co chceš v příběhu zažít? Romanci, soupeření, vykoupení nebo splacení starého dluhu? Tento text vidíte jen ty a PJ. PJ ho čte při každém tahu a podle možností příběhu zohledňuje tvá přání. Později ho můžeš upravit v deníku postavy.",
    "This table rolls hit points, so they are rolled again when {name} takes the seat.": "V této hře se životy určují hodem. Při připojení postavy {name} se proto hodí znovu.",
    "This level earned them and {name} has not made them yet. Pick them here, or leave any of them: the first level-up at this table offers what is left, and the character sheet lists it until then.": "Postavě {name} zbývají volby získané na této úrovni. Dokonči je tady, nebo některé nech na později. Při prvním postupu na další úroveň v této hře se nabídnou znovu. Do té doby je najdeš v deníku postavy.",
    "This level earned them and {name} has not made them yet. The first level-up at this table offers every one, with the usual pickers, and the character sheet lists them until then.": "Postavě {name} zbývají volby získané na této úrovni. Při prvním postupu na další úroveň v této hře se všechny zobrazí v obvyklých nabídkách. Do té doby je najdeš v deníku postavy.",
    "Your spellbook starts with {count} spells. Remove one to write in {name}.": "Počáteční počet kouzel v knize: {count}. Než zapíšeš kouzlo {name}, jedno odeber.",
    "You can prepare {count} spells{why}. Unprepare one to prepare {name}.": "Limit připravených kouzel: {count}{why}. Než připravíš kouzlo {name}, zruš přípravu jiného.",
    "Starts on feats; the editor's kind picker has backgrounds, species and subclasses.": "Nejprve se zobrazí odbornosti. V editoru můžeš přepnout také na zázemí, druhy a podpovolání.",
    "A {class} can prepare any spell on the {class} list. Choose what you start with prepared; in play you change them after a long rest.": "Jako {class} si můžeš připravit libovolné kouzlo ze seznamu povolání {class}. Vyber, která budeš mít na začátku připravená. Během hry můžeš připravená kouzla měnit po důkladném odpočinku.",
  },
};

export default combinedCatalog;

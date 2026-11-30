import assert from "node:assert/strict";
import { beforeEach, describe, it } from "vitest";
import catalog from "./cs-catalog-data";
import generatedCatalog from "./cs.json";
import authoredSubclassText from "./authored-subclass-text-cs.json";
import { installCatalog, translate } from "./translate";
import { CS_SESSION_MESSAGES } from "./cs-session-messages";
import { CS_FLOOR_MESSAGES, CS_FLOOR_CONTEXTS } from "./cs-floor-messages";

const reviewedLabels = [
  ["Prepared list full", "Více kouzel připravit nelze"],
  ["Choose which die counts", "Vyber, která kostka platí"],
  ["Choose which die counts.", "Vyber, která kostka platí."],
  ["Fit board", "Zobrazit celou mapu"],
  ["Fit the whole board", "Zobrazit celou mapu"],
  ["Draw on the board", "Kreslit na mapu"],
  ["Enlarge battle map", "Zvětšit bojovou mapu"],
  ["Painted battle maps", "Ilustrované bojové mapy"],
  ["Change this square", "Změnit toto pole"],
  ["Point at a tile", "Ukázat na pole"],
  ["Tap a tile to point at it.", "Klepnutím na pole na něj ukážeš."],
  ["Now tap the tile it stands on.", "Teď klepni na pole, na kterém stojí."],
  ["names on tiles", "jména na polích"],
  ["The keys work while the board is lit: click it, or Tab to it.", "Ovládání klávesnicí funguje, když je mapa vybraná. Klikni na ni nebo ji vyber klávesou Tab."],
  ["New lore entry", "Nový záznam o světě"],
  ["Lore: {title}", "Záznam o světě: {title}"],
  ["Facts and lore:", "Fakta a informace o světě:"],
  [" World entries that link to it keep the link: {names}.", " Odkazy v záznamech o světě zůstanou zachované: {names}."],
  ["Add a beat", "Přidat dějový bod"],
  ["Reword this beat", "Přeformulovat dějový bod"],
  ["What happens in this beat", "Co se v tomto dějovém bodě stane"],
  ["The scene somebody has been waiting for. Becomes an arc beat.", "Scéna, na kterou někdo čekal. Stane se dějovým bodem příběhového oblouku."],
  ["What is already true when the campaign opens. Becomes a lore entry.", "Co ve světě platí už na začátku kampaně. Vznikne z toho záznam o světě."],
  ["Somewhere the party can stand. Becomes a lore entry.", "Místo, kde se družina může nacházet. Vznikne z něj záznam o světě."],
  [" Your scores are not set yet, so each class says what it needs.", " Hodnoty vlastností zatím nejsou nastavené. U každého povolání proto najdeš jeho požadavky."],
  ["This server uses the basic rules set (SRD 5.1), so some races, classes and backgrounds from other books are not offered.", "Server používá základní pravidla SRD 5.1. Některé druhy, povolání a zázemí z jiných příruček proto nejsou v nabídce."],
  [" to rolls that use it. Tap any ⓘ to see which ability a skill leans on. A greyed skill is already yours from your race or background, so a class pick on it would be wasted.", " k hodům, při kterých ji používáš. Klepnutím na ⓘ zjistíš, ze které vlastnosti dovednost vychází. Zašedlé dovednosti už máš díky druhu nebo zázemí. Při výběru dovedností povolání proto zvol jiné."],
  ["Their background: the skills and kit their past gave them.", "Zázemí postavy: dovednosti a výbava z jejího dřívějšího života."],
  ["What your character did before adventuring.", "Čím se postava zabývala, než se vydala za dobrodružstvím."],
  ["Backgrounds the builder offers, with the skills it grants.", "Zázemí dostupná při tvorbě postavy a dovednosti, které poskytují."],
  ["from your sheet", "z deníku postavy"],
  ["Every number on the sheet and how it is made", "Všechny hodnoty v deníku postavy a jejich výpočet"],
  ["What would you love to see happen? A romance, a rival, a redemption, an old debt paid. Only you and the GM see this. The GM reads it every turn and steers toward it when the story allows. You can change it later from your character sheet.", "Co chceš v příběhu zažít? Romanci, soupeření, vykoupení nebo splacení starého dluhu? Tento text vidíte jen ty a PJ. PJ ho čte při každém tahu a podle možností příběhu zohledňuje tvá přání. Později ho můžeš upravit v deníku postavy."],
  ["This table rolls hit points, so they are rolled again when {name} takes the seat.", "V této hře se životy určují hodem. Při připojení postavy {name} se proto hodí znovu."],
  ["This level earned them and {name} has not made them yet. Pick them here, or leave any of them: the first level-up at this table offers what is left, and the character sheet lists it until then.", "Postavě {name} zbývají volby získané na této úrovni. Dokonči je tady, nebo některé nech na později. Při prvním postupu na další úroveň v této hře se nabídnou znovu. Do té doby je najdeš v deníku postavy."],
  ["This level earned them and {name} has not made them yet. The first level-up at this table offers every one, with the usual pickers, and the character sheet lists them until then.", "Postavě {name} zbývají volby získané na této úrovni. Při prvním postupu na další úroveň v této hře se všechny zobrazí v obvyklých nabídkách. Do té doby je najdeš v deníku postavy."],
  ["Your spellbook starts with {count} spells. Remove one to write in {name}.", "Počáteční počet kouzel v knize: {count}. Než zapíšeš kouzlo {name}, jedno odeber."],
  ["You can prepare {count} spells{why}. Unprepare one to prepare {name}.", "Limit připravených kouzel: {count}{why}. Než připravíš kouzlo {name}, zruš přípravu jiného."],
  ["Starts on feats; the editor's kind picker has backgrounds, species and subclasses.", "Nejprve se zobrazí odbornosti. V editoru můžeš přepnout také na zázemí, druhy a podpovolání."],
  ["A {class} can prepare any spell on the {class} list. Choose what you start with prepared; in play you change them after a long rest.", "Jako {class} si můžeš připravit libovolné kouzlo ze seznamu povolání {class}. Vyber, která budeš mít na začátku připravená. Během hry můžeš připravená kouzla měnit po důkladném odpočinku."],
  ["Take {name} off the shelf", "Odebrat z nabídky: {name}"],
  ["Name every line, or take it off the shelf.", "Pojmenuj každou položku, nebo ji z nabídky odeber."],
  ["The shelf is kept here; save again.", "Seznam zboží zůstal zachovaný. Zkus ho uložit znovu."],
  ["The party is not at {place}. Its shelf is for looking until they get there.", "Družina zatím není na místě {place}. Do jejího příchodu si můžeš zboží jen prohlížet."],
  ["The server could not be reached, so it is not known yet whether the shop was opened. What you typed is kept. Look at the market before opening it again.", "Se serverem se nepodařilo spojit. Není jisté, zda byl obchod vytvořen. Zadané údaje zůstaly zachované. Než to zkusíš znovu, zkontroluj tržiště."],
  ["{shop} has only {qty} of {item}.", "Obchod {shop}: {item}, skladem jen {qty} ks."],
  ["{shop} does not stock {item}.", "Obchod {shop} nemá v nabídce předmět {item}."],
  ["Not enough money: {item} x{qty} costs {price}; {name} has {purse}.", "Nedostatek peněz: {item} × {qty} stojí {price}, ale postava {name} má jen {purse}."],
  ["{name} does not carry {item}.", "Postava {name} nemá v inventáři předmět {item}."],
  ["You haggled here: the keeper held firm.", "Smlouvání už proběhlo, ale obchodník na slevu nepřistoupil."],
  ["The keeper holds firm: your prices stay where they were.", "Obchodník na slevu nepřistoupil. Ceny pro tebe zůstávají stejné."],
  ["You talked the keeper down: your prices here are {prices}.", "Sleva domluvena. Tvoje ceny v tomto obchodě: {prices}."],
  ["You talked the keeper down, but your prices here are already at their lowest.", "Obchodník by na slevu přistoupil, ale ceny pro tebe už jsou na minimu."],
  ["A bad failure (you missed the DC by 5 or more), but your prices here are already at their highest.", "Výrazný neúspěch: výsledek hodu je alespoň o 5 nižší než SO. Ceny pro tebe už ale jsou na maximu."],
  ["{who} has only {purse}.", "Postava {who} má k dispozici jen {purse}."],
  ["Gold {who} gives", "Zlaté mince od postavy {who}"],
  ["Silver {who} gives", "Stříbrné mince od postavy {who}"],
  ["Copper {who} gives", "Měděné mince od postavy {who}"],
  ["Nothing you carry goes here.", "Na toto místo nepatří žádný předmět z tvé výbavy."],
  ["Nothing {name} carries goes here.", "Na toto místo nepatří žádný předmět z výbavy postavy {name}."],
  ["How long the session runs", "Délka sezení"],
  ["Note, e.g. we pick up at the bridge (optional)", "Poznámka, např. pokračujeme u mostu (nepovinné)"],
  ["Plan a session and everyone at the table is asked whether they can make it.", "Naplánuj sezení a všichni dostanou výzvu k potvrzení účasti."],
  ["Call this session off? Everyone gets told.", "Zrušit toto sezení? Všichni dostanou oznámení."],
  ["Could not plan the session.", "Sezení se nepodařilo naplánovat."],
  ["Could not move the session.", "Termín sezení se nepodařilo změnit."],
  ["Pick a new date and time.", "Vyber nové datum a čas."],
  ["{count}h session", "Sezení na {count} h"],
  ["QR code for invite link {url}", "QR kód pozvánky: {url}"],
  ["Drawing the QR code", "Vytváření QR kódu"],
  ["Room code {code}", "Kód pro připojení: {code}"],
  ["Another device holds this room code", "Tento připojovací kód už používá jiné zařízení"],
  ["A friend who types it will not find this table.", "Pomocí tohoto kódu se ke tvé hře nikdo nepřipojí."],
  ["Make a new code and share that one.", "Vytvoř nový kód a pošli ho ostatním."],
  ["Ask the table's lead for a new code.", "Požádej vedoucího hry o nový kód."],
  ["Copying failed. Select the text and copy it by hand.", "Kopírování se nezdařilo. Označ text a zkopíruj ho ručně."],
  ["Join \"{title}\" on Open Game Master", "Připoj se ke kampani „{title}“ v Open Game Master"],
  ["Join my campaign on Open Game Master", "Připoj se k mé kampani v Open Game Master"],
  ["Generate a new invite code? Every link and QR shared so far stops working.", "Vytvořit nový kód pozvánky? Všechny dosud sdílené odkazy a QR kódy přestanou fungovat."],
  ["Could not regenerate the invite code.", "Nový kód pozvánky se nepodařilo vytvořit."],
  ["Scan to join", "Naskenuj kód a připoj se"],
  ["While you are sharing, a friend can type this code into the app and land here.", "Když sdílíš hru, ostatní se k ní mohou připojit zadáním tohoto kódu v aplikaci."],
  ["Spend a luck point: roll another d20, then choose which die counts.", "Použij bod štěstí: hoď další k20 a vyber, která kostka platí."],
  ["Add 1{die} to this check or save.", "K ověření vlastnosti nebo záchrannému hodu přičti 1{die}."],
  ["Chronal Shift: make {who} roll again", "Časový posun: nový hod postavy {who}"],
  ["Spend a use of Channel Divinity: add {bonus} to this attack roll.", "Použij Božskou přízeň a k hodu na útok přičti {bonus}."],
  ["Spend your use of Master Duelist: roll this attack again with advantage, and the new roll stands.", "Použij schopnost Mistr duelant: zopakuj hod na útok s výhodou. Platí nový výsledek."],
  ["Favored by the Gods: add {dice}", "Oblíbenec bohů: přidat {dice}"],
  ["Spend your use of Favored by the Gods: add {dice} to this {what}.", "Použij schopnost Oblíbenec bohů a zvyš výsledek o {dice} ({what})."],
  ["Use your reaction and a use of Channel Divinity: add {bonus} to this attack roll.", "Použij svou reakci a Božskou přízeň. K hodu na útok přičti {bonus}."],
  ["Use your reaction and a use of Flash of Genius: add {bonus} to this roll.", "Použij svou reakci a Záblesk geniality. K hodu přičti {bonus}."],
  ["Spend a use of Channel Divinity: this hit deals {damage} extra necrotic damage.", "Použij Božskou přízeň: zásah způsobí navíc nekrotické zranění ve výši {damage}."],
  ["Spend a use of Channel Divinity: this hit's lightning and thunder dice are dealt at their maximum instead of rolled.", "Použij Božskou přízeň: místo hodu použij nejvyšší možné hodnoty všech kostek bleskového a hromového zranění tohoto zásahu."],
  ["and may still fail", "a výsledek ještě nemusí stačit"],
  ["The roll stands in {left}s", "Hod se potvrdí za {left} s"],
  ["The roll stands in {left}s.", "Hod se potvrdí za {left} s."],
  ["Use Chronal Shift on {name}'s roll, or let it stand", "Použít Časový posun na hod postavy {name}, nebo ho ponechat"],
  ["Help {name}'s roll, or let it stand", "Upravit hod postavy {name}, nebo ho ponechat"],
  ["Let it stand ({name})", "Ponechat hod ({name})"],
  ["Keep the roll for them", "Potvrdit hod za hráče"],
  ["{who} can still make you roll it again with Chronal Shift.", "Kdo ještě může pomocí Časového posunu vynutit nový hod: {who}."],
  ["{who} can still help with this roll.", "Kdo ti ještě může pomoci s hodem: {who}."],
  ["The higher die counts in {left}s", "Za {left} s se použije vyšší výsledek na kostce"],
  ["Could not reach the table.", "Nepodařilo se spojit s hrou."],
  ["Every player has been asked for initiative; the order locks once the last roll is in. The monsters have already rolled.", "Všichni hráči dostali výzvu k hodu na iniciativu. Pořadí tahů se stanoví po posledním hodu. Nestvůry už mají odhozeno."],
  ["In so far: {list}", "Přijaté hody: {list}"],
  ["On a turn", "O tah vpřed"],
  ["Reset initiative", "Přehodit iniciativu"],
  ["Enemy turns before {name}: ", "Tahy nepřátel před tahem ({name}): "],
  ["Play them with the cards above the message box (or from the console), then hand on the turn. The players wait until you do.", "Odehraj tahy nepřátel pomocí karet nad polem pro zprávu nebo z konzole. Potom předej tah. Do té doby hráči čekají."],
  ["Done, hand on the turn", "Hotovo, předat tah"],
  ["{name} fights against the party: play their turn from the console, or", "Postava {name} bojuje proti družině. Odehraj její tah z konzole, nebo"],
  ["{name} is an AI companion: run their turn from the console, or", "Postava {name} je společník ovládaný AI. Spusť její tah z konzole, nebo"],
  ["The turn rests on players only", "Přímo lze předat tah jen hráčským postavám"],
  ["Order controls for {name}", "Ovládání pořadí: {name}"],
  ["Move {name} up the order", "Posunout v pořadí výš: {name}"],
  ["Move {name} down the order", "Posunout v pořadí níž: {name}"],
  ["Delay {name} to the bottom of the round", "Odložit tah na konec kola: {name}"],
  ["Take {name} out of the order? They get no more turns in this fight.", "Vyřadit z pořadí iniciativy: {name}? V tomto boji už nebude na tahu."],
  ["Take {name} out of the order", "Vyřadit z pořadí: {name}"],
  ["A slot of your own", "Přidat účastníka do iniciativy"],
  ["Stepping back moves the turn, not the world: hit points and conditions stay where the fight left them.", "Návrat o tah zpět nevrací průběh boje. Aktuální životy a stavy postav zůstávají beze změny."],
  ["{name} rolls a natural 20 on their death save and regains 1 HP!", "Postavě {name} padla při záchranném hodu proti smrti na kostce 20. Obnovuje si 1 život!"],
  ["{name} succeeds their third death save and is stable (unconscious at 0 HP). They regain 1 hit point in {hours} hour.", "Postava {name} uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (v bezvědomí, 0 životů). Obnoví si 1 život za {hours} h."],
  ["{name} succeeds their third death save and is stable (unconscious at 0 HP). They regain 1 hit point in {hours} hours.", "Postava {name} uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (v bezvědomí, 0 životů). Obnoví si 1 život za {hours} h."],
  ["{name} succeeds their third death save and is stable at 0 HP, still raging on their feet.", "Postava {name} uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (0 životů). Stále stojí na nohou a zuří."],
  ["{name} fails their third death save. Rage Beyond Death holds the death off: they die when the rage ends, if they are still at 0 hit points then.", "Postava {name} neuspěla ve třetím záchranném hodu proti smrti. Zuřivost za hranicí smrti oddaluje její smrt: zemře, až zuřivost skončí, pokud bude mít stále 0 životů."],
  ["{name} fails their final death save and dies.", "Postava {name} neuspěla v posledním záchranném hodu proti smrti a umírá."],
  ["{left} of {max} {label} slots left", "{label}: volné pozice {left}/{max}"],
  ["Mark one slot as spent", "Označit pozici za spotřebovanou"],
  ["Spend a {label} slot", "Spotřebovat pozici kouzel ({label})"],
  ["Correction: give one slot back", "Oprava: obnovit jednu pozici"],
  ["Give back a {label} slot", "Obnovit pozici kouzel ({label})"],
  ["No hit dice left until a long rest.", "Nemáš žádné kostky životů. Obnovují se při důkladném odpočinku."],
  ["Rolled: {healed} hit points back (now {hp}).", "Obnovené životy po hodu: {healed} (aktuálně {hp})."],
  ["Rolled: {healed} hit points back.", "Obnovené životy po hodu: {healed}."],
  ["Roll one hit die with your own dice and enter it here. Your Constitution is added, and you heal that much.", "Hoď vlastní kostkou životů a zadej výsledek. Přičte se oprava Odolnosti a obnovíš si tolik životů."],
  ["Spend a hit die", "Použít kostku životů"],
  ["Tap a spell to prepare it: it becomes ready after your next long rest. Tapping a ready spell unprepares it at once. Cantrips and subclass spells never change.", "Klepnutím na kouzlo ho vybereš k přípravě. Bude dostupné po příštím důkladném odpočinku. Klepnutím na připravené kouzlo jeho přípravu hned zrušíš. Triky a kouzla podpovolání se nemění."],
  ["({count} at long rest)", "(po důkladném odpočinku: +{count})"],
  ["Casting a spell of level I or higher uses up one slot of that level (or a higher one, to cast it stronger); cantrips never use one. Filled marks are slots still available, empty ones are spent. They all come back after a long rest", "Seslání kouzla 1. či vyšší úrovně spotřebuje pozici stejné úrovně (nebo vyšší, pro silnější účinek). Triky pozice nespotřebovávají. Plné značky označují volné pozice, prázdné vyčerpané. Všechny se obnoví po důkladném odpočinku"],
  [" (a warlock's pact slots after a short rest too)", " (pozice paktové magie černokněžníka i po krátkém odpočinku)"],
  [" The GM marks them as spells are cast; the buttons correct the count.", " PJ zaznamenává spotřebované pozice při sesílání kouzel. Tlačítka slouží k opravě počtu."],
  [" The GM marks them as you cast; the button marks one the count missed.", " PJ zaznamenává spotřebované pozice při sesílání. Tlačítkem můžeš zaznamenat pozici, která nebyla odečtena."],
  ["Minus marks a use spent. Uses come back at rests; the GM or the party lead corrects a wrong count.", "Mínusem označíš jedno použití za vyčerpané. Použití se obnovují při odpočinku. Chybný počet opravuje PJ nebo vedoucí družiny."],
  ["Minus spends, plus hands a use back as a correction.", "Mínusem odečteš jedno použití, plusem ho vrátíš při opravě počtu."],
  ["Correction: mark a hit die as spent", "Oprava: označit kostku životů za spotřebovanou"],
  ["The server does not know how to change prepared spells yet (HTTP 404). Restart or update the server this table runs on.", "Server zatím neumí měnit připravená kouzla (HTTP 404). Restartuj nebo aktualizuj server, na kterém hra běží."],
  ["Take \"{title}\" off the log?", "Odebrat z deníku „{title}“?"],
  ["Take it off", "Odebrat"],
  ["Opening the log...", "Načítání deníku..."],
  ["Write one", "Přidat záznam"],
  ["Objectives, one per line:\nAsk at the mill\nSearch the weir", "Cíle (každý na samostatný řádek):\nVyptat se ve mlýně\nProhledat jez"],
  ["Nothing on the log yet.", "Deník je zatím prázdný."],
  ["Mark {status}", "Nastavit stav: {status}"],
  ["Done: {text}", "Splněno: {text}"],
  ["Approve: publish to the whole party", "Schválit a zpřístupnit celé družině"],
  ["Pin to the top (the GM treats pinned notes as key canon)", "Připnout nahoru (PJ bere připnuté poznámky jako závazné informace)"],
  ["Suggest party note", "Navrhnout poznámku pro družinu"],
  ["Sent to the party lead for approval", "Poznámka bude odeslána vedoucímu družiny ke schválení"],
  ["Suggestions awaiting you", "Návrhy ke schválení"],
  ["My suggestions (awaiting the lead)", "Moje návrhy (čekají na schválení)"],
  ["Nothing recorded yet. Suggest a note and the party lead can publish it.", "Zatím žádné poznámky. Navrhni vlastní, vedoucí družiny ji může zveřejnit."],
  ["Laying out the years...", "Načítání časové osy..."],
  ["Show on the line", "Zobrazit na časové ose"],
  ["Nothing has happened yet. The first closed chapter starts the line.", "Časová osa je zatím prázdná. Začne první uzavřenou kapitolou."],
  ["Saved. The GM reads it from the next turn.", "Uloženo. PJ bude text číst od dalšího tahu."],
  ["A draft from your characters' backstories. Edit it, then save; nothing is kept until you do.", "Návrh vychází z minulosti jednotlivých postav. Uprav ho a ulož. Do té doby se nic neuloží."],
  ["{name} saved a newer version while you were editing. Your text is still here; saving it replaces theirs.", "Během tvých úprav byla uložena novější verze (autor: {name}). Tvůj text zůstal zachovaný. Uložením novější verzi přepíšeš."],
  ["Last saved by {name} on {date}. ", "Poslední uložení: {name}, {date}. "],
  ["Last saved by {name}. ", "Poslední uložení: {name}. "],
  ["Optional. The GM reads it from the next turn; the story plan takes it in when the lead regenerates the arc. ", "Nepovinné. PJ text čte od dalšího tahu. V plánu příběhu se zohlední, až vedoucí družiny znovu vytvoří příběhový oblouk. "],
  ["Optional. The GM reads it every turn and the story plan is built around it when the adventure begins. ", "Nepovinné. PJ text čte při každém tahu. Při zahájení dobrodružství podle něj sestaví plán příběhu. "],
  ["The lead, the GM and anyone with a character here can edit it; the latest save wins.", "Text může upravit vedoucí družiny, PJ i každý hráč, který má v kampani postavu. Platí poslední uložená verze."],
] as const;

describe("Czech runtime wording refinements", () => {
  beforeEach(() => installCatalog("cs", catalog));

  for (const [english, czech] of reviewedLabels) {
    it(`uses reviewed Czech wording for "${english}" without changing English`, () => {
      assert.equal(translate("cs", english), czech);
      assert.equal(translate("en", english), english);
    });
  }

  it("only overrides messages present in the generated catalog", () => {
    for (const [english] of reviewedLabels) {
      assert.ok(Object.hasOwn(generatedCatalog.messages, english), english);
    }
  });

  it("preserves placeholders and surrounding whitespace in each reviewed message", () => {
    for (const [english] of reviewedLabels) {
      const czech = translate("cs", english);
      assert.deepEqual(
        czech.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [],
        english.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [],
        english,
      );
      assert.equal(czech.match(/^\s*/)?.[0], english.match(/^\s*/)?.[0], english);
      assert.equal(czech.match(/\s*$/)?.[0], english.match(/\s*$/)?.[0], english);
    }
  });

  it("keeps the world record title when formatting its label", () => {
    assert.equal(
      translate("cs", "Lore: {title}", { title: "Ztracená věž" }),
      "Záznam o světě: Ztracená věž",
    );
    assert.equal(
      translate("en", "Lore: {title}", { title: "The lost tower" }),
      "Lore: The lost tower",
    );
  });

  it("keeps linked record names and the space joining the deletion warning", () => {
    const key = " World entries that link to it keep the link: {names}.";
    assert.equal(
      translate("cs", key, { names: "Věž, Stráž" }),
      " Odkazy v záznamech o světě zůstanou zachované: Věž, Stráž.",
    );
    assert.equal(
      translate("en", key, { names: "Tower, Guard" }),
      " World entries that link to it keep the link: Tower, Guard.",
    );
  });

  it("keeps the hero name and the repeated hit point roll on joining", () => {
    assert.equal(
      translate("cs", "This table rolls hit points, so they are rolled again when {name} takes the seat.", { name: "Kara" }),
      "V této hře se životy určují hodem. Při připojení postavy Kara se proto hodí znovu.",
    );
  });

  it("keeps the hero name and the option to defer unfinished choices", () => {
    assert.equal(
      translate("cs", "This level earned them and {name} has not made them yet. Pick them here, or leave any of them: the first level-up at this table offers what is left, and the character sheet lists it until then.", { name: "Kara" }),
      "Postavě Kara zbývají volby získané na této úrovni. Dokonči je tady, nebo některé nech na později. Při prvním postupu na další úroveň v této hře se nabídnou znovu. Do té doby je najdeš v deníku postavy.",
    );
  });

  it("keeps the hero name when choices wait for the next level-up", () => {
    assert.equal(
      translate("cs", "This level earned them and {name} has not made them yet. The first level-up at this table offers every one, with the usual pickers, and the character sheet lists them until then.", { name: "Kara" }),
      "Postavě Kara zbývají volby získané na této úrovni. Při prvním postupu na další úroveň v této hře se všechny zobrazí v obvyklých nabídkách. Do té doby je najdeš v deníku postavy.",
    );
  });

  for (const [count, why, book, prepared] of [
    [1, "", "Počáteční počet kouzel v knize: 1. Než zapíšeš kouzlo Štít, jedno odeber.", "Limit připravených kouzel: 1. Než připravíš kouzlo Štít, zruš přípravu jiného."],
    [3, " (včetně bonusu)", "Počáteční počet kouzel v knize: 3. Než zapíšeš kouzlo Štít, jedno odeber.", "Limit připravených kouzel: 3 (včetně bonusu). Než připravíš kouzlo Štít, zruš přípravu jiného."],
    [5, "", "Počáteční počet kouzel v knize: 5. Než zapíšeš kouzlo Štít, jedno odeber.", "Limit připravených kouzel: 5. Než připravíš kouzlo Štít, zruš přípravu jiného."],
  ] as const) {
    it(`formats a spell limit of ${count} without an incorrect counted noun`, () => {
      const vars = { count, why, name: "Štít" };
      assert.equal(translate("cs", "Your spellbook starts with {count} spells. Remove one to write in {name}.", vars), book);
      assert.equal(translate("cs", "You can prepare {count} spells{why}. Unprepare one to prepare {name}.", vars), prepared);
    });
  }

  it("keeps both class references and the long-rest timing in preparation help", () => {
    assert.equal(
      translate("cs", "A {class} can prepare any spell on the {class} list. Choose what you start with prepared; in play you change them after a long rest.", { class: "klerik" }),
      "Jako klerik si můžeš připravit libovolné kouzlo ze seznamu povolání klerik. Vyber, která budeš mít na začátku připravená. Během hry můžeš připravená kouzla měnit po důkladném odpočinku.",
    );
  });

  for (const [qty, expected] of [
    [0, "Obchod U kovadliny: Šíp, skladem jen 0 ks."],
    [1, "Obchod U kovadliny: Šíp, skladem jen 1 ks."],
    [3, "Obchod U kovadliny: Šíp, skladem jen 3 ks."],
    [5, "Obchod U kovadliny: Šíp, skladem jen 5 ks."],
    [20, "Obchod U kovadliny: Šíp, skladem jen 20 ks."],
  ] as const) {
    it(`keeps the shop, item and stock quantity ${qty}`, () => {
      assert.equal(
        translate("cs", "{shop} has only {qty} of {item}.", { shop: "U kovadliny", item: "Šíp", qty }),
        expected,
      );
    });
  }

  it("keeps all purchase amounts and the buyer in an insufficient-money warning", () => {
    const key = "Not enough money: {item} x{qty} costs {price}; {name} has {purse}.";
    const vars = { item: "Lektvar", qty: 3, price: "15 zl", name: "Kara", purse: "2 st 5 md" };
    assert.equal(
      translate("cs", key, vars),
      "Nedostatek peněz: Lektvar × 3 stojí 15 zl, ale postava Kara má jen 2 st 5 md.",
    );
    assert.equal(
      translate("en", key, vars),
      "Not enough money: Lektvar x3 costs 15 zl; Kara has 2 st 5 md.",
    );
  });

  it("names the offered coin denominations and the character whose purse limits them", () => {
    assert.equal(translate("cs", "Gold {who} gives", { who: "Kara" }), "Zlaté mince od postavy Kara");
    assert.equal(translate("cs", "Silver {who} gives", { who: "Arin" }), "Stříbrné mince od postavy Arin");
    assert.equal(translate("cs", "Copper {who} gives", { who: "Kara" }), "Měděné mince od postavy Kara");
    assert.equal(
      translate("cs", "{who} has only {purse}.", { who: "Arin", purse: "7 st" }),
      "Postava Arin má k dispozici jen 7 st.",
    );
  });

  it("keeps an item name in stock-removal and unavailable-stock messages", () => {
    assert.equal(
      translate("cs", "Take {name} off the shelf", { name: "Dýka" }),
      "Odebrat z nabídky: Dýka",
    );
    assert.equal(
      translate("cs", "{shop} does not stock {item}.", { shop: "U kovadliny", item: "Dýka" }),
      "Obchod U kovadliny nemá v nabídce předmět Dýka.",
    );
  });

  it("keeps the shop location and the browsing-only restriction until the party arrives", () => {
    assert.equal(
      translate("cs", "The party is not at {place}. Its shelf is for looking until they get there.", { place: "Starý most" }),
      "Družina zatím není na místě Starý most. Do jejího příchodu si můžeš zboží jen prohlížet.",
    );
  });

  it("keeps character and item names in inventory refusals", () => {
    assert.equal(
      translate("cs", "{name} does not carry {item}.", { name: "Kara", item: "Dýka" }),
      "Postava Kara nemá v inventáři předmět Dýka.",
    );
    assert.equal(
      translate("cs", "Nothing {name} carries goes here.", { name: "Kara" }),
      "Na toto místo nepatří žádný předmět z výbavy postavy Kara.",
    );
  });

  it("retains the negotiated price description verbatim", () => {
    assert.equal(
      translate("cs", "You talked the keeper down: your prices here are {prices}.", { prices: "o stupeň nižší" }),
      "Sleva domluvena. Tvoje ceny v tomto obchodě: o stupeň nižší.",
    );
  });

  for (const [count, expected] of [
    [1, "Sezení na 1 h"],
    [2, "Sezení na 2 h"],
    [4, "Sezení na 4 h"],
    [5, "Sezení na 5 h"],
  ] as const) {
    it(`formats a ${count}-hour session without inflecting a counted noun`, () => {
      assert.equal(translate("cs", "{count}h session", { count }), expected);
      assert.equal(translate("en", "{count}h session", { count }), `${count}h session`);
    });
  }

  for (const [title, expected] of [
    ["Ztracená věž", "Připoj se ke kampani „Ztracená věž“ v Open Game Master"],
    ["Věž {count} & popel", "Připoj se ke kampani „Věž {count} & popel“ v Open Game Master"],
  ] as const) {
    it(`keeps the campaign title verbatim in a shared invitation: ${title}`, () => {
      const key = "Join \"{title}\" on Open Game Master";
      assert.equal(translate("cs", key, { title, count: 3 }), expected);
      assert.equal(translate("en", key, { title, count: 3 }), `Join "${title}" on Open Game Master`);
    });
  }

  it("keeps the spaced room code readable by assistive technology", () => {
    const code = "A B 2 7";
    assert.equal(translate("cs", "Room code {code}", { code }), "Kód pro připojení: A B 2 7");
    assert.equal(translate("en", "Room code {code}", { code }), "Room code A B 2 7");
  });

  it("keeps the complete invitation URL in the QR alternative text", () => {
    const url = "https://example.test/j/AbC?mode=app&lang=cs#join";
    assert.equal(
      translate("cs", "QR code for invite link {url}", { url }),
      "QR kód pozvánky: https://example.test/j/AbC?mode=app&lang=cs#join",
    );
    assert.equal(
      translate("en", "QR code for invite link {url}", { url }),
      "QR code for invite link https://example.test/j/AbC?mode=app&lang=cs#join",
    );
  });

  it("joins the room-code warning with the action appropriate to the viewer", () => {
    const warning = translate("cs", "A friend who types it will not find this table.");
    assert.equal(
      `${warning} ${translate("cs", "Make a new code and share that one.")}`,
      "Pomocí tohoto kódu se ke tvé hře nikdo nepřipojí. Vytvoř nový kód a pošli ho ostatním.",
    );
    assert.equal(
      `${warning} ${translate("cs", "Ask the table's lead for a new code.")}`,
      "Pomocí tohoto kódu se ke tvé hře nikdo nepřipojí. Požádej vedoucího hry o nový kód.",
    );
  });

  for (const [left, expected] of [
    [0, "Hod se potvrdí za 0 s"],
    [1, "Hod se potvrdí za 1 s"],
    [12, "Hod se potvrdí za 12 s"],
  ] as const) {
    it(`preserves the countdown of ${left} seconds in both roll-confirmation variants`, () => {
      assert.equal(translate("cs", "The roll stands in {left}s", { left }), expected);
      assert.equal(translate("cs", "The roll stands in {left}s.", { left }), `${expected}.`);
      assert.equal(translate("en", "The roll stands in {left}s", { left }), `The roll stands in ${left}s`);
    });
  }

  it("distinguishes selecting the higher die from keeping the roll total", () => {
    assert.equal(
      translate("cs", "The higher die counts in {left}s", { left: 3 }),
      "Za 3 s se použije vyšší výsledek na kostce",
    );
  });

  for (const who of ["Kara", "Kara a Arin"]) {
    it(`keeps the names of all available helpers: ${who}`, () => {
      assert.equal(
        translate("cs", "{who} can still make you roll it again with Chronal Shift.", { who }),
        `Kdo ještě může pomocí Časového posunu vynutit nový hod: ${who}.`,
      );
      assert.equal(
        translate("cs", "{who} can still help with this roll.", { who }),
        `Kdo ti ještě může pomoci s hodem: ${who}.`,
      );
    });
  }

  it("retains the dice expression and roll type without imposing a Czech case on the substituted label", () => {
    assert.equal(
      translate("cs", "Spend your use of Favored by the Gods: add {dice} to this {what}.", { dice: "2d4", what: "záchranný hod" }),
      "Použij schopnost Oblíbenec bohů a zvyš výsledek o 2d4 (záchranný hod).",
    );
    assert.equal(
      translate("cs", "Add 1{die} to this check or save.", { die: "d10" }),
      "K ověření vlastnosti nebo záchrannému hodu přičti 1d10.",
    );
  });

  it("retains signed attack bonuses and distinguishes the reaction cost", () => {
    assert.equal(
      translate("cs", "Spend a use of Channel Divinity: add {bonus} to this attack roll.", { bonus: "+10" }),
      "Použij Božskou přízeň a k hodu na útok přičti +10.",
    );
    assert.equal(
      translate("cs", "Use your reaction and a use of Channel Divinity: add {bonus} to this attack roll.", { bonus: "+10" }),
      "Použij svou reakci a Božskou přízeň. K hodu na útok přičti +10.",
    );
    assert.equal(
      translate("cs", "Use your reaction and a use of Flash of Genius: add {bonus} to this roll.", { bonus: "+3" }),
      "Použij svou reakci a Záblesk geniality. K hodu přičti +3.",
    );
  });

  it("preserves additional necrotic damage and its amount", () => {
    assert.equal(
      translate("cs", "Spend a use of Channel Divinity: this hit deals {damage} extra necrotic damage.", { damage: 15 }),
      "Použij Božskou přízeň: zásah způsobí navíc nekrotické zranění ve výši 15.",
    );
  });

  it("renders the forward-turn control as an action rather than a status", () => {
    assert.equal(translate("cs", "On a turn"), "O tah vpřed");
    assert.equal(translate("en", "On a turn"), "On a turn");
  });

  it("keeps staged initiatives in the order they were reported", () => {
    assert.equal(
      translate("cs", "In so far: {list}", { list: "Kara 19, Arin 12" }),
      "Přijaté hody: Kara 19, Arin 12",
    );
  });

  it("keeps the space joining the enemy list to the next turn's name", () => {
    const key = "Enemy turns before {name}: ";
    assert.equal(translate("cs", key, { name: "Kara" }) + "Vlk, Skřet", "Tahy nepřátel před tahem (Kara): Vlk, Skřet");
    assert.equal(translate("cs", key, { name: "další hráč" }) + "Vlk", "Tahy nepřátel před tahem (další hráč): Vlk");
  });

  it("keeps names unchanged when moving, delaying or removing an initiative entry", () => {
    const vars = { name: "Kara {count}", count: 2 };
    assert.equal(translate("cs", "Move {name} up the order", vars), "Posunout v pořadí výš: Kara {count}");
    assert.equal(translate("cs", "Move {name} down the order", vars), "Posunout v pořadí níž: Kara {count}");
    assert.equal(translate("cs", "Delay {name} to the bottom of the round", vars), "Odložit tah na konec kola: Kara {count}");
    assert.equal(translate("cs", "Take {name} out of the order? They get no more turns in this fight.", vars), "Vyřadit z pořadí iniciativy: Kara {count}? V tomto boji už nebude na tahu.");
  });

  for (const [hours, expected] of [
    [1, "Postava Kara uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (v bezvědomí, 0 životů). Obnoví si 1 život za 1 h."],
    [2, "Postava Kara uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (v bezvědomí, 0 životů). Obnoví si 1 život za 2 h."],
    [4, "Postava Kara uspěla ve třetím záchranném hodu proti smrti a je stabilizovaná (v bezvědomí, 0 životů). Obnoví si 1 život za 4 h."],
  ] as const) {
    it(`preserves the ${hours}-hour recovery time after the third successful death save`, () => {
      const key = hours === 1
        ? "{name} succeeds their third death save and is stable (unconscious at 0 HP). They regain 1 hit point in {hours} hour."
        : "{name} succeeds their third death save and is stable (unconscious at 0 HP). They regain 1 hit point in {hours} hours.";
      assert.equal(translate("cs", key, { name: "Kara", hours }), expected);
    });
  }

  it("distinguishes a fatal death save from death held off until rage ends", () => {
    assert.equal(
      translate("cs", "{name} fails their final death save and dies.", { name: "Arin" }),
      "Postava Arin neuspěla v posledním záchranném hodu proti smrti a umírá.",
    );
    assert.equal(
      translate("cs", "{name} fails their third death save. Rage Beyond Death holds the death off: they die when the rage ends, if they are still at 0 hit points then.", { name: "Arin" }),
      "Postava Arin neuspěla ve třetím záchranném hodu proti smrti. Zuřivost za hranicí smrti oddaluje její smrt: zemře, až zuřivost skončí, pokud bude mít stále 0 životů.",
    );
  });

  for (const [healed, hp] of [[0, 7], [1, 8], [5, 12]] as const) {
    it(`keeps the healing amount ${healed} and the current HP without inflecting a counted noun`, () => {
      assert.equal(translate("cs", "Rolled: {healed} hit points back (now {hp}).", { healed, hp }), `Obnovené životy po hodu: ${healed} (aktuálně ${hp}).`);
      assert.equal(translate("cs", "Rolled: {healed} hit points back.", { healed }), `Obnovené životy po hodu: ${healed}.`);
    });
  }

  it("keeps the spell-slot level label and counts when spending or correcting a slot", () => {
    const vars = { label: "Pakt, úroveň III", left: 0, max: 2 };
    assert.equal(translate("cs", "{left} of {max} {label} slots left", vars), "Pakt, úroveň III: volné pozice 0/2");
    assert.equal(translate("cs", "Spend a {label} slot", vars), "Spotřebovat pozici kouzel (Pakt, úroveň III)");
    assert.equal(translate("cs", "Give back a {label} slot", vars), "Obnovit pozici kouzel (Pakt, úroveň III)");
  });

  it("joins ordinary spell-slot help to the period and optional pact-magic exception", () => {
    const key = "Casting a spell of level I or higher uses up one slot of that level (or a higher one, to cast it stronger); cantrips never use one. Filled marks are slots still available, empty ones are spent. They all come back after a long rest";
    const main = translate("cs", key);
    assert.equal(main + ".", "Seslání kouzla 1. či vyšší úrovně spotřebuje pozici stejné úrovně (nebo vyšší, pro silnější účinek). Triky pozice nespotřebovávají. Plné značky označují volné pozice, prázdné vyčerpané. Všechny se obnoví po důkladném odpočinku.");
    const pact = main + translate("cs", " (a warlock's pact slots after a short rest too)") + ".";
    assert.ok(pact.endsWith("po důkladném odpočinku (pozice paktové magie černokněžníka i po krátkém odpočinku)."));
    assert.ok(!pact.includes(". ("));
  });

  it("retains the pending preparation count until the long rest", () => {
    assert.equal(translate("cs", "({count} at long rest)", { count: 3 }), "(po důkladném odpočinku: +3)");
  });

  it("keeps the joiner for the GM's correction instruction", () => {
    const prefix = "Konec nápovědy.";
    assert.equal(prefix + translate("cs", " The GM marks them as spells are cast; the buttons correct the count."), "Konec nápovědy. PJ zaznamenává spotřebované pozice při sesílání kouzel. Tlačítka slouží k opravě počtu.");
  });

  it("keeps the quest title verbatim in the removal confirmation", () => {
    const title = "Ztracená věž {count}";
    assert.equal(translate("cs", "Take \"{title}\" off the log?", { title, count: 2 }), "Odebrat z deníku „Ztracená věž {count}“?");
    assert.equal(translate("en", "Take \"{title}\" off the log?", { title, count: 2 }), `Take "${title}" off the log?`);
  });

  for (const status of ["Aktivní", "Hotovo", "Neúspěšné", "Skryté"]) {
    it(`preserves the quest status label without changing its case: ${status}`, () => {
      assert.equal(translate("cs", "Mark {status}", { status }), `Nastavit stav: ${status}`);
    });
  }

  it("preserves the objective text in the accessible completion label", () => {
    assert.equal(translate("cs", "Done: {text}", { text: "Najít klíč {name}", name: "Arin" }), "Splněno: Najít klíč {name}");
  });

  it("keeps the two example objectives on separate lines", () => {
    assert.deepEqual(translate("cs", "Objectives, one per line:\nAsk at the mill\nSearch the weir").split("\n"), [
      "Cíle (každý na samostatný řádek):", "Vyptat se ve mlýně", "Prohledat jez",
    ]);
  });

  it("preserves the author name in the concurrent-edit warning", () => {
    assert.equal(
      translate("cs", "{name} saved a newer version while you were editing. Your text is still here; saving it replaces theirs.", { name: "Kara" }),
      "Během tvých úprav byla uložena novější verze (autor: Kara). Tvůj text zůstal zachovaný. Uložením novější verzi přepíšeš.",
    );
  });

  it("keeps save metadata separate from the guidance with and without a timestamp", () => {
    const vars = { name: "Kara", date: "29. 11. 2026" };
    const beforePlay = translate("cs", "Optional. The GM reads it every turn and the story plan is built around it when the adventure begins. ");
    const inPlay = translate("cs", "Optional. The GM reads it from the next turn; the story plan takes it in when the lead regenerates the arc. ");
    const permissions = translate("cs", "The lead, the GM and anyone with a character here can edit it; the latest save wins.");
    assert.equal(translate("cs", "Last saved by {name} on {date}. ", vars) + beforePlay + permissions,
      "Poslední uložení: Kara, 29. 11. 2026. Nepovinné. PJ text čte při každém tahu. Při zahájení dobrodružství podle něj sestaví plán příběhu. Text může upravit vedoucí družiny, PJ i každý hráč, který má v kampani postavu. Platí poslední uložená verze.");
    assert.equal(translate("cs", "Last saved by {name}. ", vars) + inPlay + permissions,
      "Poslední uložení: Kara. Nepovinné. PJ text čte od dalšího tahu. V plánu příběhu se zohlední, až vedoucí družiny znovu vytvoří příběhový oblouk. Text může upravit vedoucí družiny, PJ i každý hráč, který má v kampani postavu. Platí poslední uložená verze.");
  });

  it("localizes the table notices without losing any template fields", () => {
    for (const [english, czech] of Object.entries(CS_SESSION_MESSAGES)) {
      assert.equal(translate("cs", english), czech);
      assert.equal(translate("en", english), english);
      assert.deepEqual(czech.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [], english.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [], english);
    }
  });

  it("preserves every other generated message", () => {
    const reviewed = new Set<string>([...reviewedLabels.map(([english]) => english), ...Object.keys(CS_SESSION_MESSAGES), ...Object.keys(CS_FLOOR_MESSAGES)]);
    const messages: Record<string, string> = catalog.messages;
    for (const [key, text] of Object.entries(generatedCatalog.messages)) {
      if (!reviewed.has(key)) assert.equal(messages[key], text, key);
    }
  });

  it("keeps authored subclass prose when the generated catalog has no entry", () => {
    const messages: Record<string, string> = catalog.messages;
    for (const [key, text] of Object.entries(authoredSubclassText)) {
      if (!Object.hasOwn(generatedCatalog.messages, key)) {
        assert.equal(messages[key], text, key);
      }
    }
  });

  it("uses natural Czech at the table, preserving every field and the English source", () => {
    const placeholders = (text: string) => text.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? [];
    for (const [english, czech] of Object.entries(CS_FLOOR_MESSAGES)) {
      assert.equal(translate("cs", english), czech);
      assert.equal(translate("en", english), english);
      assert.deepEqual(placeholders(czech), placeholders(english), english);
    }
    for (const [english, entries] of Object.entries(CS_FLOOR_CONTEXTS)) {
      for (const [context, czech] of Object.entries(entries)) {
        assert.equal(translate("cs", english, { context }), czech);
        assert.equal(translate("en", english, { context }), english);
        assert.deepEqual(placeholders(czech), placeholders(english), english);
      }
    }
    assert.equal(translate("cs", "Spotlight", { context: "table.floor.banner" }), "Na řadě");
    assert.equal(translate("cs", "Spotlight", { context: "table.floor.action" }), "Předat slovo");
    assert.equal(translate("cs", "Release", { context: "table.floor.release" }), "Umožnit jednat všem");
    assert.equal(translate("cs", "Release", { context: "table.floor.releaseCombat" }), "Vrátit se k iniciativě");
    assert.equal(translate("cs", "Waiting on {names}... (OOC still open)", { names: "Sera, Liora" }), "Čeká se na: Sera, Liora. Mimo postavu můžeš psát dál.");
    assert.equal(translate("cs", "Next: spotlight on {names}", { names: "Sera" }), "Potom dostanou slovo: Sera");
    const generatedMessages: Record<string, string> = generatedCatalog.messages;
    assert.equal(translate("cs", "Release"), generatedMessages.Release ?? "Release");
  });

  it("preserves all other generated contextual translations and all plural forms", () => {
    const original: Record<string, Record<string, string>> = generatedCatalog.contexts;
    const merged: Record<string, Record<string, string>> = catalog.contexts;
    const reviewed: Record<string, Record<string, string>> = CS_FLOOR_CONTEXTS;
    for (const [english, entries] of Object.entries(original)) {
      for (const [context, value] of Object.entries(entries)) {
        assert.equal(merged[english]?.[context], reviewed[english]?.[context] ?? value, english + ": " + context);
      }
    }
    for (const [english, entries] of Object.entries(merged)) {
      for (const [context, value] of Object.entries(entries)) {
        assert.equal(value, reviewed[english]?.[context] ?? original[english]?.[context], english + ": " + context);
      }
    }
    assert.deepEqual(catalog.plurals, generatedCatalog.plurals);
  });
});

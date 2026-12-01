import { describe, expect, it } from "vitest";
import csCatalog from "./cs.json";
import frCatalog from "./fr.json";
import { catalogInstalled, installCatalog, translate, translatePlural, type TranslateVars } from "./translate";
import { localeFromAcceptLanguage, localeOfServerLanguage, parseLocale, resolveLocale, serverLanguageOfLocale } from "./locale";
import { localeTag } from "../messages-logic";
import { GENRE_PRESETS, genrePresetFor } from "../genres";
import { portalCards, presetTheme, settingList, typeInPlan } from "../../app/create-campaign/portals";

installCatalog("cs", csCatalog);
installCatalog("fr", frCatalog);

describe("Czech locale following the upstream French catalog", () => {
  it("recognizes Czech in explicit settings, browser headers and cookies", () => {
    expect(parseLocale("cs")).toBe("cs");
    expect(localeFromAcceptLanguage("cs-CZ,cs;q=0.9,en;q=0.5")).toBe("cs");
    expect(resolveLocale({ cookieHeader: "odm_locale=cs", acceptLanguage: "fr-FR" })).toBe("cs");
    expect(localeTag("cs")).toBe("cs-CZ");
  });

  it("keeps UI tags and server-language names in the same registry", () => {
    for (const [locale, server, tag] of [["en", "english", "en-US"], ["fr", "french", "fr-FR"], ["cs", "czech", "cs-CZ"]] as const) {
      expect(localeTag(locale)).toBe(tag);
      expect(serverLanguageOfLocale(locale)).toBe(server);
      expect(localeOfServerLanguage(server)).toBe(locale === "en" ? null : locale);
    }
    expect(localeOfServerLanguage("italian")).toBeNull();
  });

  it("explains automatic language selection in both translated interfaces", () => {
    const help = "The language of the menus and screens. Automatic uses the server language when a matching non-English interface is available, otherwise the browser language. The Game Master narrates in the table's own language.";
    expect(translate("en", help)).toBe(help);
    expect(translate("cs", help)).toContain("jazyk serveru");
    expect(translate("fr", help)).toContain("langue du serveur");
  });

  it("installs the original Czech gettext catalog", () => {
    expect(catalogInstalled("cs")).toBe(true);
    expect(translate("cs", "Language")).toBe("Jazyk");
    expect(translate("cs", "Cancel")).toBe("Zrušit");
    expect(translate("cs", "A missing translation")).toBe("A missing translation");
  });

  it("uses the same Czech combat labels as the 2014 rulebook", () => {
    expect(translate("cs", "AC")).toBe("OČ");
    expect(translate("cs", "Armor class")).toBe("Obranné číslo");
    expect(translate("cs", "Grappled")).toBe("uchvácený");
    expect(translate("cs", "Prone")).toBe("ležící");
    expect(translate("cs", "Exhaustion")).toBe("Únava");
    expect(translate("cs", "force")).toBe("silové");
    expect(translate("en", "AC")).toBe("AC");
  });

  it("preserves the upstream French translation catalog", () => {
    expect(translate("fr", "Language")).toBe("Langue");
    expect(translate("fr", "Cancel")).toBe("Annuler");
    expect(translate("en", "Language")).toBe("Language");
  });

  it("uses all three Czech plural forms without changing English", () => {
    const one = "{count} item";
    const many = "{count} items";
    expect(translatePlural("cs", one, many, { count: 1 })).toBe("1 předmět");
    expect(translatePlural("cs", one, many, { count: 3 })).toBe("3 předměty");
    expect(translatePlural("cs", one, many, { count: 5 })).toBe("5 předmětů");
    expect(translatePlural("cs", one, many, { count: 0 })).toBe("0 předmětů");
    expect(translatePlural("en", one, many, { count: 5 })).toBe("5 items");
  });
});


describe("Czech campaign theme presets", () => {
  it("localizes every built-in genre without changing prompt fields or French and English", () => {
    for (const preset of GENRE_PRESETS) {
      expect(genrePresetFor(preset.id, "en")).toBe(preset);
      if (preset.id === "custom") {
        expect(genrePresetFor(preset.id, "cs")).toBe(preset);
        continue;
      }
      expect(preset.defaultThemeByLocale?.cs).toBeTruthy();
      expect(genrePresetFor(preset.id, "cs")).toEqual({ ...preset, defaultTheme: preset.defaultThemeByLocale?.cs });
      expect(genrePresetFor(preset.id, "fr")).toEqual({ ...preset, defaultTheme: preset.defaultThemeByLocale?.fr });
      expect(genrePresetFor(preset.id, "cs").defaultTheme).not.toBe(preset.defaultTheme);
    }
  });

  it("uses the same catalog text for all eight genre cards and their help, without overwriting pack text", () => {
    const packDraft = { genre: "high_fantasy" as const, theme: "A world pack's own text", themeTouched: false, worldPack: "custom-pack" };
    for (const locale of ["en", "fr", "cs"] as const) {
      const t = (key: string, vars?: TranslateVars) => translate(locale, key, vars);
      const cards = portalCards("custom", t);
      expect(cards).toHaveLength(8);
      expect(settingList("custom", t)).toBe(cards.map((card) => `**${card.name}**: ${card.blurb}`).join("\n\n"));
      for (const [index, card] of cards.entries()) {
        const preset = GENRE_PRESETS[index];
        expect(card.name).toBe(t(preset.name, preset.id === "custom" ? { context: "creator.genre.custom" } : undefined));
        expect(card.blurb).toBe(t(preset.blurb));
      }
      expect(presetTheme(packDraft, locale)).toBe(packDraft);
    }
  });

  it("uses Czech on arrival and genre selection but preserves manually edited themes", () => {
    const draft = { genre: "high_fantasy" as const, theme: "", themeTouched: false, worldPack: "" };
    expect(presetTheme(draft, "cs").theme).toBe("Říše s bohatou historií, plná království, divokého pohraničí a pohřbených ruin");
    expect(typeInPlan(draft, "horror", "cs")?.text).toBe("Odloučené místo, kde se probudilo cosi prastarého a hladového");
    const typed = { ...draft, theme: "Můj svět", themeTouched: true };
    expect(presetTheme(typed, "cs")).toBe(typed);
    expect(typeInPlan(typed, "horror", "cs")).toBeNull();
  });
});

describe("Compact Czech campaign controls", () => {
  it("keeps mobile action labels concise and context-specific", () => {
    expect(translate("cs", "Coordinate", { context: "lead.floor.coordinate" })).toBe("Společná akce");
    expect(translate("cs", "Open floor", { context: "lead.floor.open" })).toBe("Povolit všem");
    expect(translate("cs", "Floor mode", { context: "lead.floor.mode" })).toBe("Režim tahů");
    expect(translate("cs", "Resolve now")).toBe("Vyhodnotit hned");
    expect(translate("cs", "waiting on {count}", { count: 3 })).toBe("Čeká: 3");
    expect(translate("en", "Coordinate", { context: "lead.floor.coordinate" })).toBe("Coordinate");
  });

  it("preserves the meaning and grammar of narration counts", () => {
    const one = "Table menu ({n} narration waiting)";
    const many = "Table menu ({n} narrations waiting)";
    expect(translatePlural("cs", one, many, { count: 1, n: 1 })).toBe("Nabídka hry (1 čekající vyprávění)");
    expect(translatePlural("cs", one, many, { count: 3, n: 3 })).toBe("Nabídka hry (3 čekající vyprávění)");
    expect(translatePlural("cs", one, many, { count: 5, n: 5 })).toBe("Nabídka hry (5 čekajících vyprávění)");
  });
});

describe("Czech character sheet and action cards", () => {
  it("uses compact labels for equipment, spell limits and card controls", () => {
    const labels = [
      ["attuning", "sladění"],
      ["Prepared list full", "Limit přípravy dosažen"],
      ["Customize your hand", "Upravit karty"],
      ["The rest of your hand", "Další karty"],
      ["In More", "Další karty"],
      ["Show what makes up this load", "Rozpis zátěže"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
    expect(translate("cs", "In Hand · seat {seat}", { seat: 3 })).toBe("Hlavní · 3");
    expect(translate("cs", "Save DC: {dc}. To hit: {attack}", { dc: 14, attack: "+6" })).toBe("SO záchrany: 14. Bonus k útoku: +6");
  });
});

describe("Czech combat and dice controls", () => {
  it("uses concise roll and initiative controls without changing the English fallback", () => {
    const labels = [
      ["Roll now", "Hodit hned"],
      ["Roll digitally instead", "Hodit digitálně"],
      ["Keep this roll", "Ponechat hod"],
      ["Choose which die counts", "Vyber platnou kostku"],
      ["On a turn", "Na tahu"],
      ["Done, hand on the turn", "Předat tah"],
      ["End encounter", "Ukončit střetnutí"],
      ["Dice sources", "Způsob házení"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
    expect(translate("cs", "Difficulty Class: {dc}", { dc: 15 })).toBe("SO 15");
    expect(translate("cs", "The roll stands in {left}s", { left: 5 })).toBe("Potvrzení hodu za 5 s");
    expect(translate("cs", "{name}, a reaction", { name: "Kara" })).toBe("Kara · reakce");
    expect(translate("cs", "As it stands, the attack misses.{still}", { still: " Ještě to můžeš změnit." })).toBe("Útok zatím míjí. Ještě to můžeš změnit.");
  });
});

describe("Czech character builder wording", () => {
  it("uses compact and consistent labels", () => {
    const labels = [
      ["Ability score improvements", "Zvýšení vlastností"],
      ["More than one class", "Kombinace povolání"],
      ["Spells by class", "Kouzla podle povolání"],
      ["Edit the whole build", "Upravit celou postavu"],
      ["Their place at the table", "Role v kampani"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
    expect(translate("cs", "Expertise (pick {count})", { count: 2 })).toBe("Kvalifikace (vyber 2)");
    expect(translate("cs", "Class skills (pick {count})", { count: 2 })).toBe("Dovednosti (vyber 2)");
    expect(translate("cs", "Take level {level}", { level: 5 })).toBe("Postoupit na úroveň 5");
    expect(translate("cs", "{placed} / 6 placed", { placed: 4 })).toBe("Přiřazeno 4/6");
  });

  it("inflects multiclass ordinals without changing their default translations", () => {
    const context = "builder.multiclass.ordinal";
    for (const [key, label] of [["second", "druhé"], ["third", "třetí"]] as const) {
      const ordinal = translate("cs", key, { context });
      expect(ordinal).toBe(label);
      expect(translate("cs", "Add a {ordinal} class", { ordinal })).toBe(`Přidat ${label} povolání`);
      expect(translate("en", key, { context })).toBe(key);
      expect(translate("fr", key, { context })).toBe(translate("fr", key));
    }
    expect(translate("cs", "second")).toBe("druhý");
  });
});

describe("Czech session planning and world lore", () => {
  it("uses concise labels and distinguishes lore from history", () => {
    const labels = [
      ["Quick times", "Nabídka časů"],
      ["Move it", "Změnit termín"],
      ["World lore", "Informace o světě"],
      ["Lore category", "Kategorie záznamu"],
      ["Lore check", "Ověřit soulad se světem"],
      ["Search the lore", "Hledat ve světě"],
      ["The world, entry by entry", "Záznamy o světě"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves session notification variables", () => {
    expect(translate("cs", "{campaign}: {session} is starting now. To the table!", {
      campaign: "Marrowův Brod", session: "Krypta",
    })).toBe("Marrowův Brod: Krypta právě začíná. Připoj se ke hře!");
    expect(translate("cs", "{user} can't make {session} in {campaign}.", {
      user: "Kara", session: "Krypta", campaign: "Marrowův Brod",
    })).toBe("Kara se nemůže zúčastnit sezení Krypta v kampani Marrowův Brod.");
    expect(translate("cs", "Session {number} is over: use OOC for table talk until the next one starts.", {
      number: 3,
    })).toBe("Sezení 3 skončilo. Do příště můžeš psát do chatu mimo hru (OOC).");
  });
});

describe("Czech AI settings and diagnostics", () => {
  it("distinguishes the storyteller, speech and reasoning controls", () => {
    const labels = [
      ["Effort", "Míra uvažování"],
      ["Bookkeeping effort", "Uvažování pomocného modelu"],
      ["Story model", "Model vypravěče"],
      ["Narration model", "Model předčítání"],
      ["API key", "API klíč"],
      ["Image model", "Model pro obrázky"],
      ["Test backend", "Otestovat AI službu"],
      ["Set up, but not answering", "Nastaveno, bez odezvy"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("keeps model and provider names in diagnostic messages", () => {
    expect(translate("cs", "{model} can run the storyteller loop", { model: "Qwen" })).toBe("Qwen zvládá herní tahy vypravěče");
    expect(translate("cs", "{model} cannot run the storyteller loop", { model: "Qwen" })).toBe("Qwen nezvládá herní tahy vypravěče");
    expect(translate("cs", "That looks like an {provider} key, so {provider} is chosen.", { provider: "OpenRouter" })).toBe("Klíč zřejmě patří poskytovateli OpenRouter. Automaticky byl vybrán OpenRouter.");
  });
});

describe("Czech sign-in and sharing UI", () => {
  it("uses compact labels for joining and player management", () => {
    const labels = [
      ["Host for friends", "Založit hru pro přátele"],
      ["Join with a code", "Připojit se pomocí kódu"],
      ["Join by sigil", "Připojit se pomocí kódu"],
      ["Invite code", "Kód pozvánky"],
      ["Requests for you", "Příchozí žádosti"],
      ["Checking your session", "Ověřuji přihlášení…"],
      ["Moderation queue", "Hlášení k vyřízení"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves the network address and warns about uncertain operations", () => {
    expect(translate("cs", "Only friends on your Wi-Fi can reach {url} until you share online.", { url: "http://localhost:3000" })).toBe("Bez online sdílení je adresa http://localhost:3000 dostupná jen ve stejné Wi-Fi síti.");
    expect(translate("cs", "The server could not be reached, so it is not known yet whether the copy was made. Check the list before duplicating it again.")).toBe("Server není dostupný. Není jisté, zda vznikla kopie. Než to zkusíš znovu, zkontroluj seznam.");
    expect(translate("cs", "The server could not be reached, so it is not known yet whether the card was added. Look at the board before adding it again.")).toBe("Server není dostupný. Není jisté, zda byla karta přidána. Než to zkusíš znovu, zkontroluj přehled karet.");
  });
});

describe("Czech workshop and map editor UI", () => {
  it("uses consistent names for preparation tools and custom content", () => {
    const labels = [
      ["The workshop shelf", "Přehled dílen"],
      ["Workshop commands", "Akce dílny"],
      ["Storyboard", "Dějová osnova"],
      ["The storyboard", "Dějová osnova"],
      ["The map drawer", "Knihovna map"],
      ["homebrew", "vlastní obsah"],
      ["Your homebrew", "Tvůj vlastní obsah"],
      ["From Homebrew", "Z vlastního obsahu"],
      ["Your stat blocks", "Vlastní bloky statistik"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves counts and imported spell names", () => {
    expect(translate("cs", "{count} in the drawer", { count: 3 })).toBe("V knihovně: 3");
    expect(translate("cs", "Spells copied into this table's Homebrew: {list}.", { list: "Fireball" })).toBe("Kouzla zkopírována do vlastního obsahu této kampaně: Fireball.");
  });

  it("keeps the warning that existing encounters retain their stats", () => {
    expect(translate("cs", "Forget {name}? It leaves the bestiary and its pickers. An NPC, a prepared fight or a template that already names it still fights with its stat block as it is now.", { name: "Goblin" })).toBe("Odebrat Goblin z bestiáře i výběrových nabídek? NPC, připravená střetnutí a šablony, které tento záznam už používají, si ponechají jeho současné statistiky.");
  });
});

describe("Czech trade and rest UI", () => {
  it("uses concise inventory, shop and rest labels", () => {
    const labels = [
      ["Offer the trade", "Odeslat nabídku obchodu"],
      ["Nothing carried.", "Prázdný inventář."],
      ["Bare shelves.", "Bez zboží."],
      ["Edit the shop and its shelf", "Upravit obchod a zboží"],
      ["No hit dice left", "Žádné kostky životů"],
      ["Short rest", "Krátký odpočinek"],
      ["Long rest", "Důkladný odpočinek"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves shop prices and resource counts", () => {
    expect(translate("cs", "You haggled here: your prices are {prices}.", { prices: "80 %" })).toBe("Výsledek smlouvání: tvoje ceny jsou 80 %.");
    expect(translate("cs", "{spend} has no use left ({left}/{max}). It comes back after a rest.", { spend: "Druhý dech", left: 0, max: 1 })).toBe("Druhý dech: zbývá 0/1 použití. Obnoví se po odpočinku.");
  });

  it("keeps the timing restrictions on hit dice and attunement", () => {
    expect(translate("cs", "Hit dice are spent at the end of a short rest, and a fight is going on.")).toBe("Kostky životů lze využít na konci krátkého odpočinku, ne během boje.");
    expect(translate("cs", "Attuning to an item, or ending it, takes a short rest, so not during a fight.")).toBe("Zahájení i ukončení sladění s předmětem vyžaduje krátký odpočinek. V boji to nelze.");
  });
});

describe("Czech GM console and travel UI", () => {
  it("uses consistent travel and relationship labels", () => {
    const labels = [
      ["GM console commands", "Akce konzole PJ"],
      ["The clock", "Herní čas"],
      ["Travel formation", "Pořadí družiny"],
      ["Travel time", "Doba cesty"],
      ["Covered a day", "Vzdálenost za den"],
      ["Bonds on", "Vztahy zapnuty"],
      ["Bonds tracked, romance off", "Vztahy zapnuty, romantika vypnuta"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves elapsed time and character names", () => {
    expect(translate("cs", "Time passes: {passed}", { passed: "2 h" })).toBe("Uplynulo: 2 h");
    expect(translate("cs", "Leave {name} out of the formation", { name: "Arin" })).toBe("Vyřadit Arin z pořadí");
  });

  it("uses the same label in relationship settings and their instructions", () => {
    expect(translate("cs", "Bonds and romance")).toBe("Vztahy a romantika");
    expect(translate("cs", "Relationship tracking is off for this campaign. Whoever runs the story can turn it on in Settings, under Bonds and romance.")).toContain("Nastavení > Vztahy a romantika");
  });
});

describe("Czech combat movement and turn control UI", () => {
  it("uses clear, compact turn labels", () => {
    const labels = [
      ["Turn floor", "Řízení tahů"],
      ["turns enforced", "tahy v pevném pořadí"],
      ["Turns: enforced", "Tahy: pevné pořadí"],
      ["Temp HP each turn", "Dočasné životy za tah"],
      ["You cannot reach that tile this turn.", "Na toto pole se v tomto tahu nedostaneš."],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves character, spell and target names", () => {
    expect(translate("cs", "It is {name}'s turn to move.", { name: "Kara" })).toBe("Na tahu je Kara.");
    expect(translate("cs", "Cast {spell} at {target}. Your reaction is spent until your next turn.", {
      spell: "Štít", target: "Kara",
    })).toBe("Sešli Štít na cíl Kara. Další reakci můžeš použít až ve svém příštím tahu.");
  });

  it("keeps the card capacity and the reserved end-turn slot", () => {
    expect(translate("cs", "A hand holds {count} chosen cards; End turn keeps the ninth seat. Move a card to More first.", {
      count: 8,
    })).toBe("Do nabídky se vejde 8 vybraných karet. Deváté místo je vyhrazeno pro ukončení tahu. Nejprve přesuň jednu kartu do nabídky Další.");
  });

  it("makes clear that out-of-character chat remains available", () => {
    expect(translate("cs", "Table talk. The GM does not respond, and it works even when the floor is locked.")).toBe("Chat mimo hru. PJ na něj nereaguje. Funguje i při pozastavených tazích.");
  });
});

describe("Czech spellcasting and target selection UI", () => {
  it("uses compact and consistent spell controls", () => {
    const labels = [
      ["Pact spell slots", "Pozice paktové magie"],
      ["Spell slots used / max", "Využito / celkem"],
      ["Cast at level", "Stupeň seslání"],
      ["Target AC", "OČ cíle"],
      ["Pick a target, here or on the board.", "Vyber cíl v nabídce nebo na mapě."],
      ["A cantrip: no slot, cast it as often as you like", "Trik: bez pozice kouzel, neomezené sesílání"],
      ["Spend a use", "Využít schopnost"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves the caster and both spells in the concentration warning", () => {
    expect(translate("cs", "Casting {next} will end {name}'s concentration on {current}. Replace {current}?", {"next":"Ticho","name":"Kara","current":"Požehnání"})).toBe("Sesláním kouzla Ticho přestane postava Kara udržovat kouzlo Požehnání. Nahradit Požehnání?");
  });

  it("preserves slot level and the different rest requirements", () => {
    expect(translate("cs", "{name} has no spell slot of level {level} or higher left for {spell}; spent slots come back on a long rest (a Pact Magic slot on a short one).", {"name":"Kara","level":2,"spell":"Ticho"})).toBe("Postava Kara nemá pro kouzlo Ticho volnou pozici 2. ani vyššího stupně. Pozice se obnovují po důkladném odpočinku, pozice paktové magie po krátkém.");
  });

  it("makes clear that keeping concentration spends nothing", () => {
    expect(translate("cs", "Casting {next} ends concentration on {current} and its effects. Keep it to spend nothing.", {"next":"Ticho","current":"Požehnání"})).toBe("Seslání kouzla Ticho ukončí soustředění na Požehnání i jeho účinky. Pokud ponecháš původní kouzlo, nic se nespotřebuje.");
  });
});

describe("Czech equipment and magic item UI", () => {
  it("uses concise equipment and attunement labels", () => {
    const labels = [
      ["Worn on", "Umístění na těle"],
      ["Places on the body", "Části těla"],
      ["Not worn (carried or held)", "Nenasazuje se (v inventáři či v ruce)"],
      ["Draw a weapon", "Tasit zbraň"],
      ["Stow a weapon", "Uložit zbraň"],
      ["Who may attune, and a curse", "Podmínky sladění a prokletí"],
      ["Each charge more, a level up", "Každý další náboj zvýší stupeň kouzla o 1"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves remaining charges, maximum and activation cost", () => {
    expect(translate("cs", "Charges {left}/{most}, costs {charges}", {"left":3,"most":5,"charges":2})).toBe("Náboje: 3/5 · spotřeba: 2");
  });

  it("preserves item and spell names and confirms that failed activation spends nothing", () => {
    expect(translate("cs", "{item} holds no charges, and {spell} from it costs {charges}. Nothing was spent.", {"item":"Hůl","spell":"Ohnivá koule","charges":2})).toBe("Předmět Hůl nemá žádné náboje. Seslání kouzla Ohnivá koule vyžaduje 2. Nic se nespotřebovalo.");
  });

  it("preserves both items when swapping equipment", () => {
    expect(translate("cs", "Put away {off}, take up {name}", {"off":"meč","name":"dýku"})).toBe("Uložit meč, vzít dýku do ruky");
  });
});

describe("Czech roll results and condition UI", () => {
  it("uses clear labels and keeps English unchanged", () => {
    const labels = [
      ["Natural 20", "20 na kostce"],
      ["Natural 1", "1 na kostce"],
      ["Condition it shows as", "Zobrazený stav"],
      ["Condition granted", "Získaný stav"],
      ["Save again each turn", "Opakovat záchranný hod každý tah"],
      ["Reroll this narration", "Přepsat vyprávění"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves interpolation and gameplay meaning", () => {
    expect(translate("cs", "Death saves: {successes}, {failures}. Three successes stabilize, three failures kill.", {"successes":1,"failures":2})).toBe("Záchranné hody proti smrti: úspěchy 1, neúspěchy 2. Tři úspěchy postavu stabilizují, tři neúspěchy znamenají smrt.");
    expect(translate("cs", "{name}'s death saves: {successes}, {failures}", {"name":"Kara","successes":0,"failures":1})).toBe("Záchranné hody proti smrti (Kara): úspěchy 0, neúspěchy 1");
    expect(translate("cs", "{name} rolls a natural 20 on their death save and regains 1 HP!", {"name":"Kara"})).toBe("Postavě Kara padla při záchranném hodu proti smrti 20 na kostce. Obnovuje si 1 život!");
    expect(translate("cs", "Reroll: have the GM write this moment again, with the same dice and outcome")).toBe("Přepsat vyprávění: PJ popíše situaci znovu, ale hody a jejich výsledek zůstanou stejné.");
  });
});

describe("Czech action card layout", () => {
  it("uses clear labels and keeps English unchanged", () => {
    const labels = [
      ["To Hand", "Mezi hlavní"],
      ["To More", "Mezi další"],
      ["In your hand", "Hlavní karty"],
      ["Show hand", "Zobrazit karty"],
      ["Hide your hand", "Skrýt karty"],
      ["Your turn, two ways", "Dvě možnosti, jak odehrát tah"],
      ["In hand", "V ruce"],
      ["in hand", "v ruce"],
      ["To hit", "Bonus k zásahu"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves interpolation and gameplay meaning", () => {
    expect(translate("cs", "In Hand · seat {seat}", {"seat":3})).toBe("Hlavní · 3");
    expect(translate("cs", "Back to your hand from {name}", {"name":"Kouzla"})).toBe("Zpět ke kartám z nabídky Kouzla");
    expect(translate("cs", "This did not happen. It went back to {name}'s hand.", {"name":"Kara"})).toBe("Akce neproběhla. Karta se vrátila do nabídky postavy Kara.");
    expect(translate("cs", "No cards chosen: only End turn sits in the hand. Add some below.")).toBe("Hlavní nabídka obsahuje jen tlačítko Ukončit tah. Další karty přidáš níže.");
  });
});

describe("Czech battle map and movement controls", () => {
  it("uses consistent map terminology and preserves English labels", () => {
    const labels = [
      ["Board", "Mapa"],
      ["Board controls", "Ovládání mapy"],
      ["Board view", "Zobrazení mapy"],
      ["Squares across", "Počet polí na šířku"],
      ["Squares down", "Počet polí na výšku"],
      ["No line of sight", "Bez přímého výhledu"],
      ["Measure an area", "Změřit plochu"],
      ["Tap another square to turn it.", "Klepnutím na jiné pole změň směr."],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves affected creatures, round and movement distances", () => {
    expect(translate("cs", "Battle map, round {round}", {"round":3})).toBe("Bojová mapa, kolo 3");
    expect(translate("cs", "Area catches: {names}", {"names":"Kara, Arin"})).toBe("V oblasti účinku: Kara, Arin");
    expect(translate("cs", "Undo move, {feet} feet", {"feet":10})).toBe("Vrátit pohyb · 10 stop");
  });

  it("preserves the movement cost and distinguishes free placement", () => {
    expect(translate("cs", "Moving carefully at half speed doubles every square: that move costs {cost} feet and {left} are left this turn.", {"cost":10,"left":20})).toBe("Při opatrném pohybu poloviční rychlostí stojí každé pole dvojnásobek pohybu. Spotřebováno: 10 stop, zbývá: 20 stop.");
    expect(translate("cs", "Tap where it should stand. The round's movement is not charged for this.")).toBe("Vyber cílové pole. Přesun se neodečítá z pohybu v tomto kole.");
  });
});

describe("Czech bestiary and encounter preparation", () => {
  it("uses consistent encounter and bestiary labels", () => {
    const labels = [
      ["Who is in it", "Účastníci střetnutí"],
      ["Where it happens", "Místo střetnutí"],
      ["Fights, budgeted", "Plánování střetnutí"],
      ["Legendary action cost", "Spotřeba legendárních akcí"],
      ["Uses a day", "Použití za den"],
      ["Test fight", "Testovací boj"],
      ["The test fight", "Testovací boj"],
      ["Forget this monster?", "Odebrat tuto nestvůru?"],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves creature rating and all encounter XP thresholds", () => {
    expect(translate("cs", "Creature, CR {cr}, built on the {basis} · Bestiary", {"cr":2,"basis":"Goblin"})).toBe("Tvor · nebezpečnost 2 · podle Goblin · Bestiář");
    expect(translate("cs", "{adjusted} adjusted XP against thresholds of {easy} easy, {medium} medium, {hard} hard, {deadly} deadly. Raw XP is {raw}; the rest is the many-enemies multiplier.", {"adjusted":600,"easy":200,"medium":400,"hard":600,"deadly":800,"raw":300})).toBe("Upravené ZK: 600. Hranice obtížnosti: snadná 200, střední 400, těžká 600, smrtící 800. Základní ZK: 300; rozdíl vzniká násobitelem za počet protivníků.");
  });
});

describe("Czech world records and story terminology", () => {
  it("uses consistent world, NPC and story labels", () => {
    const labels = [
      ["World entry", "Záznam o světě"],
      ["Lore entries", "Záznamy o světě"],
      ["NPC roster", "Seznam NPC"],
      ["Lore check:", "Kontrola souladu se světem:"],
      ["story beat", "dějový bod"],
      ["Play agrees", "Odpovídá stavu hry"],
      ["A false belief: play does not take it.", "Mylná domněnka: nemění skutečný stav hry."],
    ] as const;
    for (const [key, label] of labels) {
      expect(translate("cs", key)).toBe(label);
      expect(translate("en", key)).toBe(key);
    }
  });

  it("preserves story beat numbers, record counts and character perspectives", () => {
    expect(translate("cs", "Beat {n}", {"n":3})).toBe("Dějový bod 3");
    expect(translate("cs", "World entries: {count}", {"count":4})).toBe("Záznamy o světě: 4");
    expect(translate("cs", "One way: how {name} sees it, not returned", {"name":"Kara"})).toBe("Jednostranný vztah z pohledu postavy Kara");
    expect(translate("cs", "Play says {name} until you choose.", {"name":"Arin"})).toBe("Ve hře zatím platí Arin, dokud nerozhodneš jinak.");
  });

  it("preserves quest information", () => {
    expect(translate("cs", "Quest: {eyebrow} {line}. Open the quests.", {"eyebrow":"Nový","line":"Najdi zvon"})).toBe("Úkol: Nový Najdi zvon. Otevři deník úkolů.");
  });
});

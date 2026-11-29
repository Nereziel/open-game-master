// At a D&D table the floor is the right to act, not a physical floor.
// Contexts distinguish giving a player the floor from combat and other uses of Release.
export const CS_FLOOR_MESSAGES = {
  "Spotlight, waiting on": "Čeká se na odpovědi",
  "Open: anyone may act.": "Jednat mohou všichni hráči.",
  "Held: nobody acts until you open it.": "Herní akce jsou pozastavené, aby se hráči mohli domluvit.",
  "Spotlight: only the named players may act.": "Slovo mají vybraní hráči. Ostatní zatím čekají.",
  "The initiative order has it while the fight runs.": "Během boje se tahy řídí pořadím iniciativy.",
  "Let anyone act": "Umožnit jednat všem hráčům",
  "Hold every response while the table talks it over": "Pozastavit herní akce, dokud se hráči nedomluví",
  "Hold for talk": "Pozastavit kvůli domluvě",
  "On release: spotlight on {names}.": "Po domluvě dostanou slovo: {names}.",
  "Open the floor now; whatever has been answered goes to the GM": "Ukončit výzvu a předat dosavadní odpovědi PJ",
  "Give the floor": "Předat slovo",
  "What are you asking them? (optional)": "Otázka pro vybrané postavy (nepovinná)",
  "Only the picked players may act until each has answered or you release": "Jednat mohou jen vybraní hráči, dokud všichni neodpoví nebo výzvu neukončíš.",
  "Anyone may act": "Jednat mohou všichni",
  "Hold everyone": "Pozastavit akce hráčů",
  "Give the floor to named players with Give the floor, under Story.": "Konkrétním postavám můžeš předat slovo v části Příběh → Předat slovo.",
  "Who may speak right now": "Kdo právě může jednat",
  "Responses held": "Herní akce pozastaveny",
  "Allow responses": "Pokračovat ve hře",
  "Talk it over; the lead opens the floor.": "Domluvte se. Vedoucí družiny pak umožní pokračovat ve hře.",
  "Next: spotlight on {names}": "Potom dostanou slovo: {names}",
  "Enemy turns": "Tahy nepřátel",
  "The enemies act before {name}; the GM hands on the turn.": "Nejdřív jednají nepřátelé, poté PJ předá tah. Další na řadě: {name}.",
  "The party lead has the floor held for discussion... (OOC still open)": "Hráči se domlouvají. Mimo postavu můžeš psát dál.",
  "Waiting on {names}... (OOC still open)": "Čeká se na: {names}. Mimo postavu můžeš psát dál.",
  "{name}'s turn in combat... (OOC still open)": "V boji je na řadě {name}. Mimo postavu můžeš psát dál.",
  "The enemies are taking their turns... (OOC still open)": "Právě jednají nepřátelé. Mimo postavu můžeš psát dál.",
  "The Game Master is setting the scene... (OOC still open)": "PJ popisuje scénu. Mimo postavu můžeš psát dál.",
  "Table talk. The GM does not respond, and it works even when the floor is locked.": "Domluva mimo postavu. PJ na ni neodpovídá a můžeš ji používat i při pozastavených herních akcích.",
  "The floor did not change.": "Nepodařilo se změnit, kdo může jednat.",
  "That floor request could not be read.": "Požadavek na změnu pořadí jednání se nepodařilo přečíst.",
  "The initiative order owns the floor while a fight is running.": "Během boje určuje pořadí tahů iniciativa.",
  "Pick at least one living player character to give the floor to.": "Vyber alespoň jednu živou hráčskou postavu, které chceš předat slovo.",
  "The floor, story beats, hand-over switches, the queue and the tools.": "Řízení tahů, zápisy příběhu, předávání řízení, čekající akce a nástroje.",
  "How hard the floor is enforced on microphones. Soft shows whose turn it is without muting anyone. Strict pauses a player's microphone on the server, so the mute is real rather than a greyed-out button. Off ignores the floor entirely. The GM is never muted by any of these.": "Jak se pořadí jednání promítá do mikrofonů. Mírný režim jen ukazuje, kdo je na řadě. Přísný režim ostatním hráčům skutečně pozastaví mikrofon na serveru. Vypnuto znamená, že mikrofony pořadí jednání neomezují. Mikrofon PJ zůstává vždy dostupný."
} as const;

export const CS_FLOOR_CONTEXTS = {
  "Spotlight": {
    "table.floor.banner": "Na řadě",
    "table.floor.action": "Předat slovo",
    "table.floor.status": "Slovo mají vybraní hráči"
  },
  "Release": {
    "table.floor.release": "Umožnit jednat všem",
    "table.floor.releaseCombat": "Vrátit se k iniciativě"
  },
  "Open": {
    "table.floor.status": "Volné jednání"
  },
  "Held": {
    "table.floor.status": "Herní akce pozastaveny"
  },
  "Initiative": {
    "table.floor.status": "Bojová iniciativa"
  },
  "Floor mode": {
    "lead.floor.mode": "Kdo může jednat"
  },
  "Open floor": {
    "lead.floor.open": "Umožnit jednat všem"
  },
  "waiting": {
    "lead.floor.waiting": "čeká se na odpověď"
  },
  "answered": {
    "table.floor.answer": "odpověď odeslána"
  },
  "Hand on the turn": {
    "lead.floor.handOn": "Předat tah"
  }
} as const;

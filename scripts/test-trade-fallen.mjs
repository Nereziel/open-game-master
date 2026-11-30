// Exercise creation and resolution through the real routes.
import assert from "node:assert/strict";
import { openWorld } from "./lib/enforce-world.mjs";
import { suite } from "./lib/enforce-harness.mjs";

const { test, finish } = suite("test-trade-fallen");
const world = await openWorld();
const sera = world.addHero({ name: "Sera", class: "cleric", level: 2 });
const karaUser = world.addUser("kara-trade");
const kara = world.addHero({ user: karaUser, name: "Kara", class: "fighter", level: 2 });
const create = await world.route("campaigns/[campaignId]/item-proposals");
const resolve = await world.route("campaigns/[campaignId]/item-proposals/[proposalId]");
const { getItemProposal } = await import("../src/lib/db/item-proposals.ts");
const { tradeNoteDisplay } = await import("../src/lib/i18n/trade-display.ts");
await import("../src/lib/i18n/cs-catalog.ts");
world.patch(sera.id, { gold: 2, copper: 0 });
world.patch(kara.id, { gold: 5, copper: 0 });
const body = { toCharacterId: kara.id, give: [], giveCp: 0, want: [], wantCp: 100 };
const balances = () => [world.sheet(sera.id).gold, world.sheet(kara.id).gold];
async function offer() {
  world.signIn(world.owner);
  const response = await create.POST(new Request("http://test/", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ campaignId: world.campaignId }) });
  return { status: response.status, body: await response.json() };
}
await test("a trade started while both live cannot be approved after the recipient dies", async () => {
  const made = await offer();
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const id = made.body.proposal.id;
  world.patch(kara.id, { currentHp: 0, deathSaves: { successes: 0, failures: 3, stable: false, dead: true } });
  const before = balances();
  world.signIn(karaUser);
  const result = await resolve.POST(new Request("http://test/", { method: "POST", body: JSON.stringify({ action: "approve" }) }), { params: Promise.resolve({ campaignId: world.campaignId, proposalId: id }) });
  assert.equal(result.status, 409);
  assert.match((await result.json()).error, /Fallen characters cannot trade/);
  assert.deepEqual(balances(), before);
  assert.equal(getItemProposal(id).status, "declined");
  assert.equal((await offer()).status, 409);
  assert.deepEqual(balances(), before);
});
await test("a fallen proposer cannot trade either", async () => {
  const { computeTrade } = await import("../src/lib/dm/trade-logic.ts");
  const fallen = { ...world.sheet(sera.id), deathSaves: { successes: 0, failures: 3, stable: false, dead: true } };
  const living = { ...world.sheet(kara.id), deathSaves: null };
  assert.deepEqual(computeTrade(fallen, living, body), { error: "Fallen characters cannot trade." });
  assert.ok(!("error" in computeTrade(world.sheet(sera.id), living, body)), "living characters can still trade");
});
await test("old trade notes retain what actually happened but read in Czech", () => {
  const raw = "Kara accepted the offer: Sera offers nothing to Kara for 1 gp.";
  assert.equal(tradeNoteDisplay(raw, "cs"), "Nabídku přijala postava Kara: Sera nabízí: nic; Kara má dát: 1 zl.");
  assert.equal(tradeNoteDisplay(raw, "en"), raw);
});
finish();

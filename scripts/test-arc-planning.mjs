// Regression for a saga replan that used to hold the campaign and could
// keep a plan in which the first act fought the final boss (fork issue 132).
import assert from "node:assert/strict";
import { openWorld } from "./lib/enforce-world.mjs";
import { suite } from "./lib/enforce-harness.mjs";
import { fakeModel, held, reply, settleQueue } from "./lib/enforce-narrator.mjs";

const { test, finish } = suite("test-arc-planning");
const { generateStoryArc } = await import("../src/lib/dm/arc.ts");
const { lengthProfile, parseSagaJson } = await import("../src/lib/dm/arc-logic.ts");
const { createArcPlanningBudget } = await import("../src/lib/dm/arc-planning-budget.ts");
const { setStoryArc } = await import("../src/lib/db/campaigns.ts");
const { getDmStatus } = await import("../src/lib/dm/status.ts");
const { enqueueDmJob, stopDmJob } = await import("../src/lib/dm/queue.ts");

const model = await fakeModel();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const boss = (name) => ({ name, detail: "Guards the road." });
const plan = {
  title: "The River Crown",
  premise: "Tam Rill is stealing the river's magic.",
  antagonist: "Tam Rill",
  stakes: "The valley could run dry.",
  actPlan: [
    { title: "The Lower Ford", place: "Lower Ford", milestone: "Open the ford.", boss: boss("Warden"), allies: [], hooks: [] },
    { title: "The High Road", place: "High Road", milestone: "Find the crown.", boss: boss("Tam Rill"), allies: [], hooks: [] },
  ],
  finale: "Restore the river.",
  finaleBoss: boss("Tam Rill"),
  cast: [],
  subArcs: [],
};
const badPlan = { ...plan, actPlan: [{ ...plan.actPlan[0], boss: boss("Tam Rill") }, plan.actPlan[1]] };
const opening = {
  beats: [
    { text: "Discover the blocked ford.", waypoints: [{ kind: "place", text: "Lower Ford" }] },
    { text: "Free the ford from its warden.", waypoints: [{ kind: "fight", text: "Warden" }] },
  ],
  events: [],
};
const json = (value) => reply({ text: JSON.stringify(value) });

async function table() {
  const world = await openWorld({ gameSettings: { campaignLength: "short", worldSimulation: false, ttsEnabled: false } });
  world.addHero({ name: "Kara" });
  model.pointAt(world);
  return world;
}

function seedArc(world) {
  const arc = parseSagaJson(JSON.stringify({ ...plan, title: "The Existing Story", act1Beats: opening.beats }), lengthProfile("short"));
  assert.ok(arc, "the existing story fixture parses");
  setStoryArc(world.campaignId, arc);
  return world.campaign().storyArc;
}

async function untilRequests(count) {
  const deadline = Date.now() + 10_000;
  while (model.requests.length < count) {
    if (Date.now() >= deadline) throw new Error("the scripted model never received the expected planning request");
    await wait(20);
  }
}

await test("A correction is given the previous plan and its problems, and only the corrected plan is opened.", async () => {
  const world = await table();
  model.script([json(badPlan), json(plan), json(opening)]);
  await generateStoryArc(world.campaignId, { force: true });
  assert.equal(model.requests.length, 3);
  const prompt = model.requests[1].messages.find((message) => message.role === "user").content;
  assert.ok(prompt.includes("Your previous plan (JSON):"));
  assert.ok(prompt.includes(JSON.stringify(badPlan)));
  assert.match(prompt, /boss is the final boss/);
  assert.equal(world.campaign().storyArc?.saga?.sketches[0].boss?.name, "Warden");
  assert.equal(getDmStatus(world.campaignId), "idle");
});

await test("An unchanged invalid replan does not generate an opening or replace the existing story.", async () => {
  const world = await table();
  const before = seedArc(world);
  model.script([json(badPlan), json(badPlan), json(opening)]);
  await generateStoryArc(world.campaignId, { force: true });
  assert.equal(model.requests.length, 2);
  assert.deepEqual(world.campaign().storyArc, before);
  assert.equal(getDmStatus(world.campaignId), "idle");
});

await test("An opening that still fights a later boss after correction is not stored.", async () => {
  const world = await table();
  const before = seedArc(world);
  const wrong = { ...opening, beats: [opening.beats[0], { text: "Fight Tam Rill.", waypoints: [{ kind: "fight", text: "Tam Rill" }] }] };
  model.script([json(plan), json(wrong), json(wrong)]);
  await generateStoryArc(world.campaignId, { force: true });
  assert.equal(model.requests.length, 3);
  assert.deepEqual(world.campaign().storyArc, before);
  assert.equal(getDmStatus(world.campaignId), "idle");
});

await test("A planning deadline is shared across calls and a late answer cannot be returned to its caller.", async () => {
  const budget = createArcPlanningBudget(60_000, undefined, 1_000);
  try {
    const first = await budget.run(async (options) => options.timeoutMs);
    assert.ok(first > 0 && first <= 1_000);
    assert.equal(await budget.run(() => new Promise(() => {})), null);
    let called = false;
    assert.equal(await budget.run(async () => { called = true; return true; }), null);
    assert.equal(called, false);
  } finally {
    budget.close();
  }
});

await test("A stopped replan releases the queue, leaves the existing story intact and does not ask for opening beats.", async () => {
  const world = await table();
  const before = seedArc(world);
  const other = await table();
  const slow = held(json(plan));
  model.script([json(badPlan), slow.entry, json(opening)]);
  let behindRan = false;
  let otherRan = false;
  enqueueDmJob(world.campaignId, () => generateStoryArc(world.campaignId, { force: true }));
  try {
    await untilRequests(2);
    assert.equal(getDmStatus(world.campaignId), "plotting_arc");
    await enqueueDmJob(other.campaignId, async () => { otherRan = true; });
    assert.ok(otherRan, "another campaign can run while the model is held");
    const behind = enqueueDmJob(world.campaignId, async () => { behindRan = true; });
    assert.equal(stopDmJob(world.campaignId, "Test stop"), true);
    await settleQueue(world.campaignId, 10_000);
    await behind;
    assert.ok(behindRan);
    assert.deepEqual(world.campaign().storyArc, before);
    assert.equal(getDmStatus(world.campaignId), "idle");
  } finally {
    slow.release();
    await settleQueue(world.campaignId, 10_000);
  }
  await wait(100);
  assert.equal(model.requests.length, 2);
  assert.deepEqual(world.campaign().storyArc, before);
});

await test("The total planning deadline also releases a hung replan without a manual Stop.", async () => {
  const world = await table();
  const before = seedArc(world);
  const slow = held(json(plan));
  model.script([json(badPlan), slow.entry, json(opening)]);
  let behindRan = false;
  enqueueDmJob(world.campaignId, () => generateStoryArc(world.campaignId, { force: true, planningBudgetMs: 8_000 }));
  try {
    await untilRequests(2);
    enqueueDmJob(world.campaignId, async () => { behindRan = true; });
    await settleQueue(world.campaignId, 15_000);
    assert.ok(behindRan);
    assert.equal(getDmStatus(world.campaignId), "idle");
    assert.deepEqual(world.campaign().storyArc, before);
  } finally {
    slow.release();
    await settleQueue(world.campaignId, 10_000);
  }
  await wait(100);
  assert.equal(model.requests.length, 2);
  assert.deepEqual(world.campaign().storyArc, before);
});

model.close();
finish();

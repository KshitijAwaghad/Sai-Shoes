import { test } from "node:test";
import assert from "node:assert/strict";
import { watchScene } from "../src/pages/watchScene.js";

function frame(src, decode) {
  return Object.assign(new EventTarget(), {
    currentSrc: src, complete: true, naturalWidth: 900, decode,
  });
}

test("a cached scene waits for decode and commits only once", async () => {
  let resolve;
  const image = frame("chennai", () => new Promise((done) => { resolve = done; }));
  let commits = 0;
  watchScene(image, () => commits++, assert.fail);
  assert.equal(commits, 0);
  resolve();
  await Promise.resolve();
  image.dispatchEvent(new Event("load"));
  image.dispatchEvent(new Event("error"));
  assert.equal(commits, 1);
});

test("a superseded Shillong decode cannot replace Mumbai or report a late error", async () => {
  const results = [];
  for (const reject of [false, true]) {
    let settle;
    const old = frame("shillong", () => new Promise((done, fail) => { settle = reject ? fail : done; }));
    const stop = watchScene(old, () => results.push("shillong"), () => results.push("error"));
    stop();
    watchScene(frame("mumbai", async () => {}), () => results.push("mumbai"), assert.fail);
    settle();
    await Promise.resolve();
  }
  assert.deepEqual(results, ["mumbai", "mumbai"]);
});

test("changing the responsive source while decoding waits for the new crop", async () => {
  const results = [];
  const image = frame("wide", async () => {});
  watchScene(image, () => results.push(image.currentSrc), assert.fail);
  image.currentSrc = "portrait";
  await Promise.resolve();
  assert.deepEqual(results, []);
  image.dispatchEvent(new Event("load"));
  await Promise.resolve();
  assert.deepEqual(results, ["portrait"]);
});

test("network, decode and empty image failures never promote a frame", async () => {
  let failures = 0;
  const fail = () => failures++;
  const slow = frame("slow");
  slow.complete = false;
  watchScene(slow, assert.fail, fail);
  slow.dispatchEvent(new Event("error"));
  slow.complete = true;
  slow.dispatchEvent(new Event("load"));
  watchScene(frame("corrupt", async () => { throw new Error("Decode failed"); }), assert.fail, fail);
  const empty = frame("empty");
  empty.naturalWidth = 0;
  watchScene(empty, assert.fail, fail);
  await Promise.resolve();
  assert.equal(failures, 3);
});

import assert from "node:assert/strict";
import test from "node:test";
import { contactRecipient, messageRecipient } from "../lib/alert-routing.js";

const link = { from: "a", to: "b", status: "pending", via: "lookup" };
test("requests alert the invited person, acceptance alerts the requester", () => {
  assert.equal(contactRecipient(link).uid, "b");
  assert.equal(contactRecipient({...link,status:"accepted"},"pending").uid,"a");
});
test("welcome alerts the linked chat account only", () => {
  assert.equal(contactRecipient({...link,status:"accepted",via:"welcome"}).uid,"b");
});
test("declines and unchanged status stay silent", () => {
  assert.equal(contactRecipient({...link,status:"declined"},"pending"),undefined);
  assert.equal(contactRecipient(link,"pending"),undefined);
});
test("only the other accepted member gets a message alert", () => {
  assert.equal(messageRecipient(["a","b"],"accepted","b"),"a");
  assert.equal(messageRecipient(["a","b"],"accepted","c"),undefined);
  assert.equal(messageRecipient(["a","b"],"pending","a"),undefined);
  assert.equal(messageRecipient(undefined,undefined,"a"),undefined);
});

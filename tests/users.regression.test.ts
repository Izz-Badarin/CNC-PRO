import assert from "node:assert/strict";
import { createUser, getActiveUserId, listUsers, setActiveUserId, userStorageKey } from "../src/lib/users";
import { listBackups, rotateBackups } from "../src/lib/storage";

const values = new Map<string, string>();
const storage = {
  get length() { return values.size; },
  clear() { values.clear(); },
  getItem(key: string) { return values.get(key) ?? null; },
  key(index: number) { return [...values.keys()][index] ?? null; },
  removeItem(key: string) { values.delete(key); },
  setItem(key: string, value: string) { values.set(key, String(value)); },
} satisfies Storage;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });

const version = 99;
const first = createUser("Existing user", version);
setActiveUserId(first.id, version);
const second = createUser("New user", version);

assert.notEqual(first.id, second.id, "new user receives its own ID");
assert.equal(getActiveUserId(version), first.id, "creating a user does not activate it before the app saves the current user");
assert.deepEqual(listUsers(version).map((user) => user.id).sort(), [first.id, second.id].sort(), "new user is saved in the registry");
assert.notEqual(userStorageKey(first.id, version), userStorageKey(second.id, version), "each user has a separate settings/project storage key");

setActiveUserId(second.id, version);
assert.equal(getActiveUserId(version), second.id, "new user activates after the app completes its switch");

rotateBackups(version, "first-user-backup", first.id);
rotateBackups(version, "second-user-backup", second.id);
assert.equal(listBackups(version, first.id).length, 1, "first user lists only its own backup");
assert.equal(listBackups(version, second.id).length, 1, "second user lists only its own backup");
assert.match(storage.getItem(listBackups(version, first.id)[0].key) ?? "", /first-user-backup/);
assert.match(storage.getItem(listBackups(version, second.id)[0].key) ?? "", /second-user-backup/);
console.log("PASS users: creation ordering, isolated storage keys, and per-user backup scopes");

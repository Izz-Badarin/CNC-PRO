import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import { PanelPackDialog, createPanelPack, type PanelPackRow } from "../src/components/PanelPackDialog";
import type { PanelItem } from "../src/types";

// Exercise the actual dialog conversion and ProjectTab's functional append.
// This is a callback integration test, not a browser click/render test.
const row: PanelPackRow = {
  id: "row-1", name: "Shelf", w: 600, h: 300, thk: 16.5,
  mat: "plywood", matId: null, pack: 3, grain: true,
};
const rows: PanelPackRow[] = [row, {
  ...row, id: "row-2", name: "", mat: "mdf:white", thk: 0, pack: 2,
}];
let panels: PanelItem[] = createPanelPack([{ ...row, name: "Existing" }], 0);
const existing = panels[0];
let callbackCalls = 0;
const setPanels = (update: (previous: PanelItem[]) => PanelItem[]) => {
  panels = update(panels);
};
const onAdd = (added: PanelItem[]) => {
  callbackCalls++;
  setPanels((previous) => [...previous, ...added]);
};
const beforeRows = JSON.stringify(rows);
onAdd(createPanelPack(rows, panels.length));
assert.equal(callbackCalls, 1, "one successful submission calls onAdd once");
assert.equal(panels.length, 3, "two rows append exactly two panels");
assert.equal(panels[0], existing, "existing panel is preserved, not duplicated or replaced");
assert.equal(new Set(panels.map((panel) => panel.id)).size, panels.length, "panel IDs are unique");
assert.equal(panels.filter((panel) => panel.id === existing.id).length, 1);
assert.deepEqual(panels.slice(1).map((panel) => panel.pack), [3, 2], "quantity stays on each row, not expanded twice");
assert.equal(panels[1].thk, 16.5, "decimal thickness is preserved");
assert.equal(panels[2].thk, 0, "automatic thickness sentinel is preserved");
assert.equal(panels[2].name, "Panel-03");
assert.equal(panels[2].material, "mdf");
assert.equal(panels[2].finish, "white");
assert.equal(panels[2].grain, false);
assert.equal(JSON.stringify(rows), beforeRows, "conversion does not mutate dialog rows");

const beforeInvalid = panels;
for (const invalid of [{ w: 0 }, { h: NaN }, { thk: -1 }, { pack: 1.5 }, { pack: Infinity }]) {
  assert.throws(() => onAdd(createPanelPack([row, { ...row, ...invalid }], panels.length)), /Correct invalid panel rows/);
  assert.equal(panels, beforeInvalid, "invalid mixed pack must not append even its valid row");
  assert.equal(callbackCalls, 1, "invalid pack never reaches onAdd");
}
assert.throws(() => createPanelPack([], panels.length), /Correct invalid panel rows/);
// Server rendering checks the real component, but does not simulate browser events.
const props = { open: true, onClose: () => {}, onAdd: () => {}, settings: DEFAULT_SETTINGS, startIndex: 0 };
const html = renderToStaticMarkup(createElement(PanelPackDialog, props));
assert.match(html, /role="dialog"/);
assert.match(html, /Add Pack of Panels/);
assert.match(html, /Create 3 panels/);
assert.equal(renderToStaticMarkup(createElement(PanelPackDialog, { ...props, open: false })), "");
console.log("PASS panel-pack: render, append, unique IDs, quantities, decimal thickness, materials, unchanged drafts, atomic rejection");

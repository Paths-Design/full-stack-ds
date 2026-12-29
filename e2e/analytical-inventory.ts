import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

type StockRow = [region: string, key: string | number, value: number];

// An independently authored ledger. The observer reads the public UI and
// actual CSS geometry. It imports no producer, fixtures or artifact decoder.
const monday: StockRow[] = [["West", "Seattle", 100], ["West", "Portland", 80], ["East", "Boston", 60]];
const tuesday: StockRow[] = [["West", "Seattle", 120], ["West", "Portland", 90], ["East", "Boston", 70]];
const typed: StockRow[] = [["West", 1, 2], ["West", "1", 3]];

// These populations originate outside the built application and are submitted as files.
const initialUpload = { population: [
  { warehouse: "Halifax", lot: "a", region: "North", quantity: 17 },
  { warehouse: "Reno", lot: "b", region: "West", quantity: 12 },
  { warehouse: "Albany", lot: "a", region: "East", quantity: 5 },
  { warehouse: "Halifax", lot: "b", region: "North", quantity: 8 },
] };
const changedUpload = { order: "ascending", population: [
  { warehouse: "Boise", lot: "a", region: "Central", quantity: 5 },
  { warehouse: "Halifax", lot: "a", region: "North", quantity: 17 },
  { warehouse: "Albany", lot: "a", region: "East", quantity: 9 },
  { warehouse: "Boise", lot: "b", region: "Central", quantity: 20 },
] };
const initialStocks: StockRow[] = [["North", "Halifax", 25], ["West", "Reno", 12], ["East", "Albany", 5]];
const changedStocks: StockRow[] = [["East", "Albany", 9], ["North", "Halifax", 17], ["Central", "Boise", 25]];

async function attachInventoryFile(root: Locator, contents: unknown) {
  await root.getByLabel("Inventory JSON").setInputFiles({
    name: "stock.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(contents)),
  });
}

async function uploadInventory(page: Page, root: Locator, contents: unknown) {
  await attachInventoryFile(root, contents);
  const reply = page.waitForResponse(response => new URL(response.url()).pathname === "/__fsds/inventory" && response.request().method() === "POST");
  await root.getByRole("button", { name: "Analyze file" }).click();
  const response = await reply;
  const request: unknown = response.request().postDataJSON();
  expect(request).toEqual(contents);
  return { request, status: response.status(), response: await response.json() as unknown };
}

async function chartRowDistance(root: Locator) {
  return root.locator("[data-inventory-mark]").evaluateAll(marks => {
    const [first, second] = marks.map(mark => mark.getBoundingClientRect().top);
    return second - first;
  });
}

const label = ([region, key]: StockRow) => `${region} / ${JSON.stringify(key)}`;
const sentence = ([region, key, value]: StockRow) => {
  const location = String(key) === "1" ? `${typeof key} ${key}` : key;
  return `${region} / ${location}: ${value} items`;
};

async function observeInventory(root: Locator, rows: StockRow[], metric = true) {
  const record = await root.evaluate(region => {
    const shown = (node: Element) => node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const text = (node: Element) => shown(node) && node instanceof HTMLElement ? node.innerText.trim() : null;
    const matching = (selector: string) => [...region.querySelectorAll(selector)];
    return {
      headers: matching('table[aria-label="Stock records"] th').map(text),
      cells: matching('table[aria-label="Stock records"] tbody tr').map(row => [...row.querySelectorAll("td")].map(text)),
      sentences: matching('section[aria-label="Inventory text"] li').map(text),
      navigation: matching('[role="toolbar"] button').map(text),
      readout: matching('[role="status"]').map(text),
      scale: matching("[data-inventory-scale]").map(text),
      marks: matching("[data-inventory-mark]").map(mark => {
        const box = mark.getBoundingClientRect();
        return {
          label: text(mark.closest("li")!.querySelector("[data-inventory-mark-label]")!),
          description: mark.getAttribute("aria-label"),
          value: text(mark.closest("li")!.querySelector("[data-inventory-mark-value]")!),
          origin: box.left - mark.closest("ol")!.getBoundingClientRect().left,
          width: box.width,
          height: box.height,
          visible: shown(mark),
        };
      }),
    };
  });
  const equal = (actual: unknown, expected: unknown) => JSON.stringify(actual) === JSON.stringify(expected);
  const expectedText = rows.map(sentence);
  const expectedLabels = rows.map(label);
  const issues: string[] = [];
  if (!equal(record.headers, ["Region", "Location key", "Stock (items)"])) issues.push("table heading or unit");
  if (!equal(record.cells, rows.map(([region, key, value]) => [region, JSON.stringify(key), String(value)]))) issues.push("table identity or value");
  if (!equal(record.sentences, expectedText)) issues.push("text identity, value or unit");
  if (!equal(record.navigation, expectedLabels)) issues.push("navigation identity or order");
  if (!equal(record.readout, expectedText.slice(0, 1))) issues.push("navigation readout");
  if (!equal(record.scale, metric ? ["2 CSS px per unit · items"] : [])) issues.push("scale or unit");
  if (!equal(record.marks.map(mark => mark.label), metric ? expectedLabels : [])) issues.push("mark identity or order");
  if (!equal(record.marks.map(mark => mark.description), metric ? expectedText : [])) issues.push("mark accessible value or unit");
  if (!equal(record.marks.map(mark => mark.value), metric ? rows.map(row => String(row[2])) : [])) issues.push("mark visible value");
  if (metric && record.marks.some((mark, i) => !rows[i] || !mark.visible || mark.height <= 0 || mark.height !== record.marks[0].height || Math.abs(mark.width - rows[i][2] * 2) > 0.01 || Math.abs(mark.origin - record.marks[0].origin) > 0.01)) issues.push("metric extent or origin");
  return { ...record, issues };
}

export function testInventory() {
  test("dated lot comparison carries each day and withholds incomplete pairs", async ({ page }, info) => {
    const dir = "scripts/analytical-inventory/regional/";
    const prediction = readFileSync(dir + "comparison.json");
    expect(createHash("sha256").update(prediction).digest("hex")).toBe("34ae9843d9f6dd6bbb136213f83e1b48de5579dd392204e4840b8f70168fc18e");
    const { answer } = JSON.parse(prediction.toString()) as { answer: [string | number, string, number, number][] };
    const { stock, locations, products } = JSON.parse(readFileSync(dir + "experiment.json", "utf8")) as {
      stock: [number, number | string, string, number][]; locations: unknown[]; products: unknown[];
    };
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    await root.getByText("Analyze a stock file", { exact: true }).click();
    const table = root.getByRole("table", { name: "Stock by warehouse and product (items)" });
    for (const offset of [0, 6]) {
      const days = [1 + offset, 2 + offset];
      const comparison = { days, locations, products, locationField: "warehouse",
        stock: stock.map(([day, ...lot]) => [day + offset, ...lot]) };
      const exchange = await uploadInventory(page, root, { comparison });
      expect(exchange.response).toMatchObject({ kind: "comparison", result: { status: "selected", considered: 9 } });
      await expect(table).toBeVisible();
      await expect(table.getByRole("columnheader")).toHaveText(["Warehouse", "Product", ...days.map(d => "Day " + d), "Change"]);
      const rows = await table.locator("tbody tr").evaluateAll(trs => trs.map(tr => Array.from(tr.children, c => c.textContent)));
      expect(rows).toEqual(answer.map(([w, p, a, b]) => [JSON.stringify(w), JSON.stringify(p), String(a), String(b), a < b ? "+" + (b-a) : String(b-a)]));
      const path = info.outputPath("lots-" + offset + ".json");
      writeFileSync(path, JSON.stringify({ exchange, rows }, null, 2));
      await info.attach("lots-" + offset, { contentType: "application/json", path });
      await table.screenshot({ path: info.outputPath("lots-" + offset + ".png") });
    }
    const textOnly = await uploadInventory(page, root, { capability: "readback",
      comparison: { days: [1, 2], locations, products, locationField: "warehouse", stock } });
    expect(textOnly.response).toMatchObject({ kind: "comparison", result: { status: "selected", considered: 52,
      artifact: { carrier: { composition: { policy: { text: "shared" }, parts: [
        { composite: { parts: [{ channel: "text" }, { channel: "text" }] } },
      ] } } } } });
    await expect(table).toBeVisible();
    const cells = await table.locator("tbody tr").evaluateAll(trs => trs.map(tr => Array.from(tr.children, c => c.textContent)));
    expect(cells).toEqual(answer.map(([w, p, a, b]) => [JSON.stringify(w), JSON.stringify(p), String(a), String(b), a < b ? "+" + (b-a) : String(b-a)]));
    writeFileSync(info.outputPath("text-only.json"), JSON.stringify({ exchange: textOnly, rows: cells }, null, 2));
    const labels = ["A B", "A  B"];
    await uploadInventory(page, root, { comparison: {
      days: labels, locations, products, locationField: "warehouse",
      stock: stock.map(([day, ...lot]) => [labels[day - 1], ...lot]),
    } });
    await expect(table).toBeVisible();
    const headers = await table.getByRole("columnheader").allInnerTexts();
    writeFileSync(info.outputPath("headers.json"), JSON.stringify(headers));
    await table.screenshot({ path: info.outputPath("headers.png") });
    expect(headers.slice(2, 4)).toEqual(['Day "A B"', 'Day "A  B"']);
    const textMissing = await uploadInventory(page, root, { capability: "readback", comparison: {
      days: [1, 2], locations, products, locationField: "warehouse",
      stock: stock.filter(([day,,p]) => day !== 2 || p !== "q"),
    } });
    expect(textMissing.response).toMatchObject({ kind: "comparison", result: { status: "unproven" } });
    await expect(root.locator("[data-inventory-standing]")).toContainText(
      '[{"field":"product","value":"q"},{"field":"warehouse","value":1}]');
    await expect(table).toHaveCount(0);
    writeFileSync(info.outputPath("text-missing.json"), JSON.stringify(textMissing, null, 2));
    const missing = await uploadInventory(page, root, { comparison: { days: [1, 2], locations, products,
      locationField: "warehouse", stock: stock.filter(([day,,p]) => day !== 2 || p !== "q") } });
    const path = info.outputPath("missing.json");
    writeFileSync(path, JSON.stringify(missing, null, 2));
    await info.attach("missing", { contentType: "application/json", path });
    await expect(root.locator("[data-inventory-standing]")).toContainText("unproven");
    await expect(table).toHaveCount(0);
  });

  test("bound stock upload preserves typed associations through rebind and recovery", async ({page},info)=>{
    const bytes = readFileSync("scripts/analytical-inventory/lookup/web-expected.json");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe("9277f848aa9e18c2cf97fc72eaf9f44b2fcfe8ef968574c0f1e112ab64cd425f");
    type Expected = {status:string; keys?:Array<number|string>; values?:number[]; widths?:number[]; names?:string[]};
    const plan = JSON.parse(bytes.toString()) as {
      input:{snapshot:{stock:Array<Array<string|number>>;day:number;locationField:string};filter:string};
      cases:Record<string,Expected>;
    };
    const root = page.getByRole("region",{name:"Stock inventory",exact:true});
    await root.getByText("Analyze a stock file",{exact:true}).click();
    const original = plan.input.snapshot;
    const alternate = {...original,locationField:"alternate"};
    const links = original.stock.filter(r=>r[0]===2).map(r=>[[r[1],r[2]],r[1]]);
    const files:Record<string,unknown> = {
      warehouse:plan.input, alternate:{...plan.input,snapshot:alternate},
      stale:{...plan.input,snapshot:{...alternate,evidence:{complete:true,links}}},
      missing:{...plan.input,snapshot:{...original,evidence:{complete:false,links:links.slice(1)}}},
      absentDay:{...plan.input,snapshot:{...original,day:3}},
      mixed:{...plan.input,snapshot:{...original,stock:[...original.stock,[2,1,"m",1,"I"]]}},
      readback:{...plan.input,snapshot:alternate,capability:"readback"},
      ambiguousInput:{...plan.input,population:[]}, recovered:plan.input,
    };
    expect(Object.keys(files)).toEqual(Object.keys(plan.cases));
    for (const [name,file] of Object.entries(files)) {
      const expected=plan.cases[name];
      const upload=await uploadInventory(page,root,file);
      await info.attach(name+"-exchange",{contentType:"application/json",body:JSON.stringify(upload)});
      expect(upload.status,name).toBe(name==="ambiguousInput"?400:200);
      const standing=root.locator("[data-inventory-standing]");
      await expect(standing).toHaveText(new RegExp("^"+expected.status+"(?: ·|$)"));
      await expect(standing).toBeVisible();
      const marks=root.locator("[data-inventory-mark]");
      const table=root.getByRole("table",{name:"Stock records"});
      const buttons=root.getByRole("toolbar").getByRole("button");
      const text=root.getByRole("region",{name:"Inventory text"}).getByRole("listitem");
      const navigation=[];
      let visible;
      if (expected.status==="selected") {
        await expect(text).toHaveText(expected.names!);
        visible=await root.evaluate(node=>{
          const read=(selector:string)=>[...node.querySelectorAll<HTMLElement>(selector)].map(el=>
            el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})?el.innerText.trim():null);
          return {
            headers:read("table th"),cells:read("table td"),
            sentences:read("[aria-label='Inventory text'] li"),
            scale:read("[data-inventory-scale]"),labels:read("[data-inventory-mark-label]"),
            values:read("[data-inventory-mark-value]"),
          };
        });
        expect(visible).toEqual({
          headers:["Region","Location key","Stock (items)"],
          cells:expected.keys!.flatMap((key,i)=>["West",JSON.stringify(key),String(expected.values![i])]),
          sentences:expected.names,
          scale:expected.widths!.length?["2 CSS px per unit · items"]:[],
          labels:expected.widths!.length?expected.keys!.map(key=>"West / "+JSON.stringify(key)):[],
          values:expected.widths!.length?expected.values!.map(String):[],
        });
        await expect(table.locator("tbody tr")).toHaveCount(expected.keys!.length);
        await expect(buttons).toHaveCount(expected.keys!.length);
        await buttons.first().focus();
        for(const [i,key] of expected.keys!.entries()){
          await expect(table.locator("tbody tr").nth(i).locator("td")).toHaveText(["West",JSON.stringify(key),String(expected.values![i])]);
          await expect(buttons.nth(i)).toBeFocused();
          await expect(buttons.nth(i)).toHaveText("West / "+JSON.stringify(key));
          await expect(root.getByRole("status")).toHaveText(expected.names![i]);
          navigation.push([await buttons.nth(i).innerText(),await root.getByRole("status").innerText()]);
          await page.keyboard.press("ArrowRight");
        }
        await expect(buttons.first()).toBeFocused();
      } else {
        await expect(root.locator("table, [role=toolbar], [role=status], [aria-label='Inventory text']")).toHaveCount(0);
      }
      const geometry=await marks.evaluateAll(nodes=>nodes.map(node=>{
        const {left,width,height}=node.getBoundingClientRect();
        return {left,width,height,name:node.getAttribute("aria-label"),visible:node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})};
      }));
      expect(geometry.map(m=>m.width)).toEqual(expected.widths??[]);
      expect(geometry.map(m=>m.name)).toEqual(expected.widths?.length?expected.names:[]);
      expect(geometry.every(m=>m.visible&&m.left===geometry[0].left&&m.height===geometry[0].height&&m.height>0)).toBe(true);
      const cells=await table.locator("tbody tr").allInnerTexts();
      await info.attach(name+"-observed",{contentType:"application/json",body:JSON.stringify({
        standing:await standing.innerText(),geometry,navigation,cells,visible,text:await text.allInnerTexts(),
      })});
      if(name==="alternate"){
        const size=page.viewportSize()!;
        await page.setViewportSize({...size,height:1600});
        await root.evaluate(node=>node.scrollIntoView({block:"center"}));
        await info.attach("alternate-panel",{contentType:"image/png",body:await root.screenshot()});
        await page.setViewportSize(size);
      }
    }
  });

  test("regional stock preserves equal-value keys in text, marks and focus", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    await root.getByText("Analyze a stock file", { exact: true }).click();
    const population = [
      { warehouse: 1, region: "West", lot: "p", quantity: 4 },
      { warehouse: 1, region: "West", lot: "q", quantity: 2 },
      { warehouse: "number 1", region: "West", lot: "p", quantity: 6 },
      { warehouse: "B", region: "East", lot: "p", quantity: 0 },
      { warehouse: "I", region: "East", lot: "p", quantity: 2 },
    ];
    const upload = await uploadInventory(page, root, { population });
    expect(upload.status).toBe(200);
    const expected = ["West / number 1: 6 items", 'West / "number 1": 6 items', "East / I: 2 items", "East / B: 0 items"];
    const text = root.getByRole("region", { name: "Inventory text" }).getByRole("listitem");
    await expect(text).toHaveText(expected);
    const marks = root.locator("[data-inventory-mark]");
    const names = await marks.evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    expect(names).toEqual(expected);
    const buttons = root.getByRole("toolbar").getByRole("button");
    await buttons.first().focus();
    const navigation = [];
    for (const [i, value] of expected.entries()) {
      await expect(buttons.nth(i)).toBeFocused();
      await expect(root.getByRole("status")).toHaveText(value);
      navigation.push([await buttons.nth(i).innerText(), await root.getByRole("status").innerText()]);
      await page.keyboard.press("ArrowRight");
    }
    await expect(buttons.first()).toBeFocused();
    const geometry = await marks.evaluateAll(nodes => nodes.map(n => {
      const { width, height, left } = n.getBoundingClientRect();
      return { width, height, left };
    }));
    await info.attach("regional-inventory", { contentType: "application/json",
      body: JSON.stringify({ upload, names, navigation, geometry, text: await text.allInnerTexts() }, null, 2) });
    expect(geometry.map(g => g.width)).toEqual([12, 12, 4, 0]);
    expect(geometry.every(g => g.height > 0 && g.height === geometry[0].height && g.left === geometry[0].left)).toBe(true);
  });

  test("stock inventory realizes external files and isolates presentation choices", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    const scenario = root.getByRole("group", { name: "Scenario" });
    const navigation = root.getByRole("region", { name: "Inventory navigation" });
    const toolbar = navigation.getByRole("toolbar");
    const standing = root.locator("[data-inventory-standing]");
    await root.getByText("Analyze a stock file", { exact: true }).click();

    const initial = await uploadInventory(page, root, initialUpload);
    expect(initial.status).toBe(200);
    await expect(standing).toHaveText("selected");
    await expect(root.getByText("Uploaded stock file", { exact: true })).toBeVisible();
    const before = await observeInventory(root, initialStocks);
    expect(before.issues).toEqual([]);

    const changed = await uploadInventory(page, root, changedUpload);
    expect(changed.status).toBe(200);
    await expect(standing).toHaveText("selected");
    const after = await observeInventory(root, changedStocks);
    expect(after.issues).toEqual([]);
    await expect(root.getByRole("button", { name: /Reno/ })).toHaveCount(0);
    const comfortableDistance = await chartRowDistance(root);
    const compact = root.getByRole("button", { name: "Compact rows" });
    await compact.click();
    await expect(compact).toHaveAttribute("aria-pressed", "true");
    const compactDistance = await chartRowDistance(root);
    expect(Number.isFinite(compactDistance) && compactDistance > 0).toBe(true);
    expect(compactDistance).toBeLessThan(comfortableDistance);
    const afterDensity = await observeInventory(root, changedStocks);
    expect(afterDensity).toEqual(after);

    await scenario.getByRole("button").last().focus();
    await page.keyboard.press("Tab");
    await expect(root.getByRole("region", { name: "Inventory chart scale and bars" })).toBeFocused();
    await page.keyboard.press("Tab");
    const first = toolbar.getByRole("button", { name: label(changedStocks[0]), exact: true });
    await expect(first).toBeFocused();
    for (const row of [...changedStocks.slice(1), changedStocks[0]]) {
      await page.keyboard.press("ArrowRight");
      await expect(toolbar.getByRole("button", { name: label(row), exact: true })).toBeFocused();
      await expect(navigation.getByRole("status")).toHaveText(sentence(row));
    }
    const navigationTree = await navigation.ariaSnapshot();

    const filtered = await uploadInventory(page, root, { ...changedUpload, filter: "North" });
    expect(filtered.status).toBe(200);
    await expect(standing).toHaveText("selected");
    const afterFilter = await observeInventory(root, changedStocks.slice(1, 2));
    expect(afterFilter.issues).toEqual([]);

    const readback = await uploadInventory(page, root, { ...changedUpload, capability: "readback" });
    expect(readback.status).toBe(200);
    await expect(standing).toHaveText(/selected · Metric unsupported by target/);
    const afterReadback = await observeInventory(root, changedStocks, false);
    expect(afterReadback.issues).toEqual([]);
    expect(afterReadback.sentences).toEqual(after.sentences);
    expect(afterReadback.marks).toEqual([]);
    expect(after.marks).toHaveLength(changedStocks.length);
    const readbackNavigation = await navigation.ariaSnapshot();

    const refusals = [];
    for (const style of [{ density: "compact", baseline: "free" }, { density: "compact", aggregation: "mean" }]) {
      const escape = await uploadInventory(page, root, { ...changedUpload, style });
      expect(escape.status).toBe(400);
      await expect(standing).toHaveText("refused · Style only accepts a compact or comfortable density");
      await expect(root.locator('[data-inventory-mark], table, [role="toolbar"], [aria-label="Inventory text"]')).toHaveCount(0);
      refusals.push(escape);
      const recovery = await uploadInventory(page, root, changedUpload);
      expect(recovery.status).toBe(200);
      await expect(standing).toHaveText("selected");
      expect((await observeInventory(root, changedStocks)).issues).toEqual([]);
    }

    await page.setViewportSize({ width: 1280, height: 1800 });
    const path = info.outputPath("live-stock.png");
    await root.screenshot({ path });
    await info.attach("live-stock", { path, contentType: "image/png" });
    await info.attach("live-inventory-observations", { contentType: "application/json", body: JSON.stringify({
      initial, changed, filtered, readback, refusals, before, after, afterDensity, afterFilter, afterReadback, navigationTree, readbackNavigation,
      residue: { comfortableDistance, compactDistance },
      loss: { claim: "The stock sentences cannot distinguish metric availability.", withMetric: after.scale, readback: afterReadback.scale },
    }, null, 2) });
  });

  test("stock inventory discards an earlier response when a new file is submitted", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    const standing = root.locator("[data-inventory-standing]");
    await root.getByText("Analyze a stock file", { exact: true }).click();
    let release!: () => void;
    let producerReturned!: (status: number) => void;
    let deliveryAttempted!: (detail: string) => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const earlierStatus = new Promise<number>(resolve => { producerReturned = resolve; });
    const lateDelivery = new Promise<string>(resolve => { deliveryAttempted = resolve; });
    await page.route("**/__fsds/inventory", async route => {
      if (route.request().postDataJSON().order === "ascending") return route.continue();
      const response = await route.fetch();
      producerReturned(response.status());
      await held;
      try {
        await route.fulfill({ response });
        deliveryAttempted("Earlier producer response released");
      } catch (error) {
        deliveryAttempted(String(error));
      }
    });
    await attachInventoryFile(root, initialUpload);
    await root.getByRole("button", { name: "Analyze file" }).click();
    const canceled = page.waitForEvent("requestfailed", request => new URL(request.url()).pathname === "/__fsds/inventory"
      && request.postDataJSON().order === undefined);
    try {
      expect(await earlierStatus).toBe(200);
      await expect(standing).toHaveText("Analyzing stock file");
      await expect(root.locator('[data-inventory-mark], table, [role="toolbar"], [aria-label="Inventory text"]')).toHaveCount(0);
      expect((await uploadInventory(page, root, changedUpload)).status).toBe(200);
      await expect(standing).toHaveText("selected");
    } finally {
      release();
    }
    const canceledRequest = await canceled;
    expect(canceledRequest.failure()?.errorText).toMatch(/ABORT/);
    const delivery = await lateDelivery;
    const after = await observeInventory(root, changedStocks);
    expect(after.issues).toEqual([]);
    await info.attach("superseded-stock-response", { contentType: "application/json", body: JSON.stringify({
      earlierStatus: await earlierStatus, canceled: canceledRequest.failure(), delivery, after,
    }, null, 2) });
  });

  test("stock inventory keeps readback when the browser clamps a carried extent", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    await root.getByText("Analyze a stock file", { exact: true }).click();
    const upload = await uploadInventory(page, root, { population: [{ warehouse: "Port", lot: "a", region: "Bay", quantity: 25_000_000 }] });
    expect(upload.status).toBe(200);
    await expect(root.getByText("The browser could not realize the carried bar widths.", { exact: false })).toBeVisible();
    expect(upload.response).toMatchObject({ kind: "selection", result: { metric: true, rows: [{ key: "Port", value: 25_000_000, extent: 50_000_000 }] } });
    const readback = await observeInventory(root, [["Bay", "Port", 25_000_000]], false);
    expect(readback.issues).toEqual([]);
    const normal = await uploadInventory(page, root, changedUpload);
    expect(normal.status).toBe(200);
    await expect(root.getByRole("region", { name: "Inventory chart", exact: true })).toBeVisible();
    expect((await observeInventory(root, changedStocks)).issues).toEqual([]);
    await info.attach("clamped-stock-readback", { contentType: "application/json", body: JSON.stringify({ upload, readback, normal }, null, 2) });
  });

  test("stock inventory preserves typed values, task updates and navigable order", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    const picker = root.getByRole("group", { name: "Scenario" });
    const navigation = root.getByRole("region", { name: "Inventory navigation" });
    const toolbar = navigation.getByRole("toolbar", { name: "Inventory locations" });
    const live = navigation.getByRole("status");
    const records: Record<string, Awaited<ReturnType<typeof observeInventory>>> = {};
    const navigationTrees: Record<string, string> = {};

    const select = async (name: string) => {
      const choice = picker.getByRole("button", { name, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
    };
    for (const [name, rows, metric] of [
      ["Monday", monday, true],
      ["Tuesday", tuesday, true],
      ["Ascending", [...tuesday].reverse(), true],
      ["West", tuesday.slice(0, 2), true],
      ["Readback", tuesday, false],
      ["Typed", typed, true],
    ] as const) {
      await select(name);
      await expect(root.locator("[data-inventory-standing]")).toHaveText(/^selected(?:$| · )/);
      await expect(root.getByRole("table", { name: "Stock records" })).toBeVisible();
      records[name] = await observeInventory(root, rows, metric);
      expect(records[name].issues, name).toEqual([]);

      const first = toolbar.getByRole("button", { name: label(rows[0]), exact: true });
      const last = toolbar.getByRole("button", { name: label(rows[rows.length - 1]), exact: true });
      await expect(toolbar.locator('button[tabindex="0"]')).toHaveCount(1);
      await picker.getByRole("button").last().focus();
      if (metric) {
        await page.keyboard.press("Tab");
        await expect(root.getByRole("region", { name: "Inventory chart scale and bars" })).toBeFocused();
      }
      await page.keyboard.press("Tab");
      await expect(first).toBeFocused();
      await expect(live).toHaveText(sentence(rows[0]));
      await page.keyboard.press("End");
      await expect(last).toBeFocused();
      await expect(live).toHaveText(sentence(rows[rows.length - 1]));
      await page.keyboard.press("ArrowRight");
      await expect(first).toBeFocused();
      await page.keyboard.press("ArrowRight");
      const second = toolbar.getByRole("button", { name: label(rows[1]), exact: true });
      await expect(second).toBeFocused();
      await expect(second).toHaveAttribute("tabindex", "0");
      await expect(live).toHaveText(sentence(rows[1]));
      await page.keyboard.press("Home");
      await expect(first).toBeFocused();
      navigationTrees[name] = await navigation.ariaSnapshot();
    }

    const dispositions: Record<string, string> = {};
    for (const [name, status] of [["Invalid", "refused"], ["Missing", "unproven"], ["Empty", "empty"], ["Unsupported", "unsupported"]]) {
      await select("Monday");
      await expect(toolbar).toBeVisible();
      await select(name);
      const standing = root.locator("[data-inventory-standing]");
      await expect(standing).toHaveText(new RegExp(`^${status}(?:$| · )`));
      dispositions[name] = await standing.innerText();
      await expect(root.locator('[data-inventory-mark], table, [role="toolbar"], [aria-label="Inventory text"]')).toHaveCount(0);
      await expect(root.getByRole("button", { name: /Seattle|Portland|Boston/ })).toHaveCount(0);
    }

    await select("Tuesday");
    for (const width of [920, 1280]) {
      await page.setViewportSize({ width, height: 1600 });
      const result = await observeInventory(root, tuesday);
      expect(result.issues).toEqual([]);
      records[`Tuesday-${width}`] = result;
      const path = info.outputPath(`stock-inventory-${width}.png`);
      await root.screenshot({ path });
      await info.attach(`inventory-render-${width}`, { path, contentType: "image/png" });
    }
    await info.attach("inventory-observations", { body: JSON.stringify({ records, dispositions, navigationTrees }, null, 2), contentType: "application/json" });
  });

  test("stock inventory detects area distortion with correct widths", async ({ page }) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    expect((await observeInventory(root, monday)).issues).toEqual([]);
    await root.locator("[data-inventory-mark]").nth(1).evaluate((mark: HTMLElement) => { mark.style.height = "2rem"; });
    expect((await observeInventory(root, monday)).issues).toEqual(["metric extent or origin"]);
  });

  test("stock inventory observer rejects a wrong value shared by every output", async ({ page }, info) => {
    const root = page.getByRole("region", { name: "Stock inventory", exact: true });
    await root.getByRole("group", { name: "Scenario" }).getByRole("button", { name: "Monday" }).click();
    expect((await observeInventory(root, monday)).issues).toEqual([]);
    await root.evaluate(region => {
      const mark = region.querySelector<HTMLElement>("[data-inventory-mark]")!;
      const badText = "West / Seattle: 99 items";
      mark.style.width = "198px";
      mark.setAttribute("aria-label", badText);
      region.querySelector("[data-inventory-mark-value]")!.textContent = "99";
      region.querySelector("table tbody td:last-child")!.textContent = "99";
      region.querySelector('[aria-label="Inventory text"] li')!.textContent = badText;
      region.querySelector('[role="status"]')!.textContent = badText;
    });
    const result = await observeInventory(root, monday);
    expect(result.issues).toEqual([
      "table identity or value", "text identity, value or unit", "navigation readout", "mark accessible value or unit", "mark visible value", "metric extent or origin",
    ]);
    await info.attach("inventory-wrong-value", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  });
}

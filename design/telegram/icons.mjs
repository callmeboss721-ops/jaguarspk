import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as L from "lucide-react";
const names = { stock: "Package", low: "TriangleAlert", order: "ShoppingBag", money: "Wallet", delivery: "Bike", slip: "ScanLine", vip: "Crown", stamp: "Stamp", chart: "TrendingUp", expense: "ArrowUpCircle", income: "ArrowDownCircle", done: "CircleCheck" };
const out = {};
for (const [k, n] of Object.entries(names)) {
  out[k] = renderToStaticMarkup(React.createElement(L[n], { size: 256, strokeWidth: 2.2, color: "currentColor" }));
}
import fs from "node:fs";
fs.writeFileSync(new URL("./src/icons.json", import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).join(","));

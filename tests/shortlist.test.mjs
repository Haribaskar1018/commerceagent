import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSpecRows,
  CART_OUTCOME_LABEL,
  discountPercent,
  formatInr,
  parseSpecs,
  pickLabel,
  shortlistToMarkdown,
} from "../lib/shortlist.ts";

const products = [
  {
    title: "Alpha Buds",
    price: 1299,
    mrp: 2999,
    rating: 4.3,
    reviewCount: 12345,
    productUrl: "https://www.flipkart.com/alpha-buds/p/itm1",
    rationale: "Best overall balance of rating, reviews and price.",
    features: ["50h playback", "Fast charging"],
    specs: ["Battery: 50 hours", "Bluetooth: v5.3", "Color: Black"],
    recommended: true,
    rank: 1,
    cartOutcome: "added",
  },
  {
    title: "Beta Pods",
    price: 999,
    mrp: 1999,
    rating: 4.1,
    reviewCount: 800,
    productUrl: "https://www.flipkart.com/beta-pods/p/itm2",
    rationale: "Lowest price in this shortlist.",
    features: ["40h playback"],
    specs: ["Battery: 40 hours", "Bluetooth: v5.2"],
    recommended: true,
    rank: 2,
    cartOutcome: "buy-now-only",
  },
  {
    title: "Gamma Air",
    price: 1799,
    rating: 4.0,
    productUrl: "https://www.flipkart.com/gamma-air/p/itm3",
    features: [],
    specs: [],
    recommended: false,
    rank: 3,
  },
];

test("parseSpecs splits at the first colon and keeps unknown lines", () => {
  assert.deepEqual(
    parseSpecs(["Battery: 50 hours", "Ratio: 16:9", "Just a line", "", ": empty"]),
    [
      { label: "Battery", value: "50 hours" },
      { label: "Ratio", value: "16:9" },
      { label: "", value: "Just a line" },
    ]
  );
  assert.deepEqual(parseSpecs(undefined), []);
});

test("buildSpecRows merges labels, fills gaps with null and sorts by coverage", () => {
  const rows = buildSpecRows(products);
  assert.deepEqual(
    rows.map((row) => row.label),
    ["Battery", "Bluetooth", "Color"]
  );
  assert.deepEqual(rows[0].values, ["50 hours", "40 hours", null]);
  assert.deepEqual(rows[1].values, ["v5.3", "v5.2", null]);
  assert.deepEqual(rows[2].values, ["Black", null, null]);
  assert.equal(buildSpecRows(products, 1).length, 1);
});

test("pickLabel names the two picks and numbers the rest", () => {
  assert.equal(pickLabel(products[0], 0, products), "Top pick");
  assert.equal(pickLabel(products[1], 1, products), "Runner-up");
  assert.equal(pickLabel(products[2], 2, products), "Option 3");

  // Without a `recommended` flag, ranks one and two are the picks.
  const ranked = [
    { rank: 2 },
    { rank: 1 },
    { rank: 3 },
  ];
  assert.equal(pickLabel(ranked[1], 1, ranked), "Top pick");
  assert.equal(pickLabel(ranked[0], 0, ranked), "Runner-up");
  assert.equal(pickLabel(ranked[2], 2, ranked), "Option 3");
});

test("discountPercent and formatInr format Indian prices", () => {
  assert.equal(discountPercent({ price: 1299, mrp: 2999 }), 57);
  assert.equal(discountPercent({ price: 1299 }), null);
  assert.equal(discountPercent({ price: 1299, mrp: 1299 }), null);
  assert.match(formatInr(129900), /1,29,900/);
});

test("shortlistToMarkdown includes picks, specs, cart outcome and links", () => {
  const markdown = shortlistToMarkdown(products);
  assert.match(markdown, /^# ShopAgent shortlist/);
  assert.match(markdown, /## Top pick: Alpha Buds/);
  assert.match(markdown, /## Runner-up: Beta Pods/);
  assert.match(markdown, /## Option 3: Gamma Air/);
  assert.match(markdown, /- Price: .*1,299.*57% off/);
  assert.match(markdown, /- Rating: 4\.3★ \(12\.3K ratings\)/);
  assert.match(markdown, /- Why: Best overall balance/);
  assert.match(markdown, /- Features: 50h playback · Fast charging/);
  assert.match(markdown, /- Specs: Battery: 50 hours · Bluetooth: v5\.3/);
  assert.match(markdown, /- Cart: Added to cart/);
  assert.match(markdown, /- Cart: Buy now only/);
  assert.match(markdown, /- Link: https:\/\/www\.flipkart\.com\/alpha-buds\/p\/itm1/);
  assert.equal(CART_OUTCOME_LABEL.failed, "Couldn't add to cart");
});

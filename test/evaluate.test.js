import test from "node:test";
import assert from "node:assert/strict";
import { buildJobQuery, isJuniorTitle, isStillListed } from "../evaluate.js";

const now = new Date("2026-03-31T00:00:00Z");
const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000);

test("an ad's age is its listed age plus the days since it was scraped", () => {
  assert.equal(isStillListed({ listingDate: "5d ago", dateCrawled: daysAgo(25) }, now), true);
  assert.equal(isStillListed({ listingDate: "5d ago", dateCrawled: daysAgo(26) }, now), false);
});

test("hours and minutes are not counted as days", () => {
  assert.equal(isStillListed({ listingDate: "23h ago", dateCrawled: daysAgo(10) }, now), true);
  assert.equal(isStillListed({ listingDate: "45m ago", dateCrawled: daysAgo(0) }, now), true);
});

test("a missing listing date falls back to the scrape date", () => {
  assert.equal(isStillListed({ dateCrawled: daysAgo(3) }, now), true);
  assert.equal(isStillListed({ listingDate: "", dateCrawled: daysAgo(31) }, now), false);
});

test("senior titles are left out", () => {
  assert.equal(isJuniorTitle("Junior React Developer"), true);
  assert.equal(isJuniorTitle("Senior React Developer"), false);
});

test("the query skips emailed jobs and only treats .NET as a literal", () => {
  const query = buildJobQuery();
  assert.equal(query.emailedAt, null);
  const title = new RegExp(query.title.$regex, query.title.$options);
  assert.ok(title.test("ASP.NET Developer"));
  assert.ok(!title.test("Cabinet Maker"));
});

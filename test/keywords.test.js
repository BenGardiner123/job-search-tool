import test from "node:test";
import assert from "node:assert/strict";
import { KEYWORDS, TARGET_KEYWORDS, matchKeywords } from "../utils/constants.js";

test("java does not match javascript, and git does not match digital", () => {
  const found = matchKeywords("JavaScript role at a digital agency");
  assert.deepEqual(found, ["javascript"]);
});

test("common spellings still match", () => {
  const found = matchKeywords("ReactJS, ASP.NET, Node.js, HTML5 and REST APIs");
  for (const keyword of ["react", ".net", "node.js", "html", "html5", "rest api"]) {
    assert.ok(found.includes(keyword), `${keyword} should match`);
  }
});

test("each keyword is only listed once", () => {
  assert.equal(new Set(KEYWORDS).size, KEYWORDS.length);
});

test("every keyword the review looks for is one the scraper can save", () => {
  for (const keyword of TARGET_KEYWORDS) {
    assert.ok(KEYWORDS.includes(keyword), `${keyword} is never saved`);
  }
});

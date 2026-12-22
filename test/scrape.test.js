import test from "node:test";
import assert from "node:assert/strict";
import constants from "../utils/constants.js";
import { cleanJobUrl, extractJob, findNewJobs, parsePageCount } from "../scrape.js";

// Stands in for a Puppeteer element: $ returns null when nothing matches, as the real one does.
function fakeCard(fields) {
  return {
    $: async (selector) => {
      if (!(selector in fields)) return null;
      return { evaluate: async (read) => read(fields[selector]) };
    },
  };
}

test("an ad without a company or salary is still read", async () => {
  const job = await extractJob(
    fakeCard({
      [constants.JOB_TITLE]: {
        textContent: "Junior Developer",
        href: "https://www.seek.com.au/job/1?ref=search#sol=abc",
      },
      [constants.JOB_DETAILS]: { textContent: "Work with React" },
    })
  );
  assert.equal(job.title, "Junior Developer");
  assert.equal(job.company, "");
  assert.equal(job.salary, "");
  assert.equal(job.url, "https://www.seek.com.au/job/1");
  assert.deepEqual(job.keywords, ["react"]);
});

test("a card with no title link is skipped", async () => {
  assert.equal(await extractJob(fakeCard({})), null);
});

test("page count copes with thousands separators", () => {
  assert.equal(parsePageCount("1,234 junior web developer jobs"), 62);
  assert.equal(parsePageCount("20 jobs"), 1);
  assert.equal(parsePageCount("No matching results"), 0);
});

test("jobs are matched on address, not on wording", () => {
  const same = "Great team";
  const jobs = [
    { url: "https://x.test/job/1", details: same },
    { url: "https://x.test/job/2", details: same },
    { url: "https://x.test/job/2", details: same },
  ];
  // Older records were saved with tracking parameters on the address.
  const fresh = findNewJobs(jobs, ["https://x.test/job/1?ref=old"]);
  assert.deepEqual(fresh.map((job) => job.url), ["https://x.test/job/2"]);
});

test("an unreadable address does not throw", () => {
  assert.equal(cleanJobUrl(undefined), "");
  assert.equal(cleanJobUrl("not a url"), "not a url");
});

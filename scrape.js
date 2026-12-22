import puppeteer from "puppeteer";
import constants, { matchKeywords } from "./utils/constants.js";
import { Job } from "./models/job.js";

const jobTitle = "junior web developer"; // Setting the job title to search for.
const jobLocation = "Work from home"; // Setting the job location to search for
const searchUrl = constants.SEEK_URL + jobTitle + "-jobs?where=" + jobLocation; // Constructing the search URL
const JOBS_PER_PAGE = 20;

export default async function runJobScrape() {
  const browser = await puppeteer.launch({
    headless: false, // Launch Puppeteer in non-headless mode (visible browser window)
    args: ["--no-sandbox"], // Additional arguments for Puppeteer
  });

  try {
    const page = await browser.newPage();

    await page.goto(constants.SEEK_URL);
    await page.click(constants.KEYWORDS);
    await page.keyboard.type(jobTitle);
    await page.click(constants.LOCATION);
    await page.keyboard.type(jobLocation);
    await page.click(constants.SEARCH);
    await new Promise((r) => setTimeout(r, 2000)); // Give the results time to load

    const numPages = parsePageCount(
      await page.$eval(constants.JOBS_NUM, (el) => el.textContent)
    );
    console.log("Pages of results:", numPages);

    for (let pageNumber = 1; pageNumber <= numPages; pageNumber++) {
      await page.goto(searchUrl + "&page=" + pageNumber);
      console.log(`Page ${pageNumber}`);

      const cards = await page.$$(constants.JOB_CONTAINER);
      if (pageNumber === 1 && cards.length === 0) {
        // Seek's class names change without notice. Without this it looks like there are no jobs.
        throw new Error("Seek has results but no job cards matched. Check JOB_CONTAINER in utils/constants.js.");
      }

      const jobs = [];
      for (const card of cards) {
        const job = await extractJob(card);
        if (job) jobs.push(job);
      }

      // Save after every page, so a failure later on doesn't lose the earlier pages.
      await insertJobs(jobs);
    }
  } finally {
    await browser.close();
  }
}

export function parsePageCount(summary) {
  // The heading reads like "1,234 jobs", and parseInt would stop at the comma.
  const jobCount = Number(summary.match(/\d[\d,]*/)?.[0].replaceAll(",", "") ?? 0);
  return Math.ceil(jobCount / JOBS_PER_PAGE);
}

// Seek adds tracking details after the address, which would make the same ad look new every time.
export function cleanJobUrl(url) {
  if (!url || !URL.canParse(url)) return url ?? "";
  const { origin, pathname } = new URL(url);
  return origin + pathname;
}

// Ads often leave out fields such as company or salary, so a missing one is just blank.
async function readText(card, selector) {
  const element = await card.$(selector);
  if (!element) return "";
  return element.evaluate((el) => el.textContent);
}

export async function extractJob(card) {
  const titleLink = await card.$(constants.JOB_TITLE);
  if (!titleLink) return null;

  const details = await readText(card, constants.JOB_DETAILS);

  return {
    title: await titleLink.evaluate((el) => el.textContent),
    url: cleanJobUrl(await titleLink.evaluate((el) => el.href)),
    company: await readText(card, constants.JOB_COMPANY),
    details,
    category: await readText(card, constants.JOB_CATEGORY),
    location: await readText(card, constants.JOB_LOCATION),
    listingDate: await readText(card, constants.JOB_LISTING_DATE),
    salary: await readText(card, constants.JOB_SALARY),
    dateCrawled: new Date(),
    keywords: matchKeywords(details),
  };
}

export function findNewJobs(jobs, savedUrls) {
  const seen = new Set(savedUrls.map(cleanJobUrl));
  return jobs.filter((job) => {
    if (seen.has(job.url)) return false;
    seen.add(job.url);
    return true;
  });
}

export async function insertJobs(jobs) {
  const newJobs = findNewJobs(jobs, await Job.distinct("url"));
  await Job.insertMany(newJobs);
  console.log(`Saved ${newJobs.length} new jobs out of ${jobs.length}`);
}

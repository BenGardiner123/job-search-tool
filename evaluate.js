import { Job } from "./models/job.js";
import { TARGET_KEYWORDS } from "./utils/constants.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_AD_AGE_IN_DAYS = 30; // Seek takes ads down after 30 days

export function buildJobQuery() {
  return {
    title: {
      $regex: "(Junior|Graduate|React|Javascript|Vue|\\.NET)",
      $options: "i", // case insensitive
    },
    keywords: { $in: TARGET_KEYWORDS },
    emailedAt: null, // also matches older records that don't have this field
  };
}

export function isStillListed(job, now = new Date()) {
  // Seek shows "5d ago", but also "3h ago" and "20m ago", which both mean today.
  const daysWhenScraped = Number(job.listingDate?.match(/(\d+)\s*d/)?.[1] ?? 0);
  const daysSinceScraped = Math.floor((now - job.dateCrawled) / DAY_IN_MS);
  return daysWhenScraped + daysSinceScraped <= MAX_AD_AGE_IN_DAYS;
}

export function isJuniorTitle(title) {
  return !/senior|lead|manager/i.test(title);
}

export const evaluate = async () => {
  const jobs = await Job.find(buildJobQuery());
  const matches = jobs.filter(
    (job) => isStillListed(job) && isJuniorTitle(job.title)
  );
  console.log(`${matches.length} of ${jobs.length} saved jobs are worth reviewing`);
  return matches;
};

import puppeteer from "puppeteer";

// Returns null when the ad can't be read, so one bad page doesn't stop the other reviews.
export default async function getSingleJobDetails(url) {
  const browser = await puppeteer.launch({
    headless: false,
    args: ["--no-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.goto(url);
    await new Promise((r) => setTimeout(r, 2000));

    return await page.$eval(
      'div[data-automation="jobAdDetails"]',
      (el) => el.textContent
    );
  } catch (error) {
    console.log("Error retrieving job details:", error);
    return null;
  } finally {
    await browser.close();
  }
}

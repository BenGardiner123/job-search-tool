import mongoose from "mongoose";
import dotenv from "dotenv";
import { RetrievalQAChain } from "@langchain/classic/chains";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { evaluate } from "./evaluate.js";
import getSingleJobDetails from "./getSingleJobDetails.js";
import { Job } from "./models/job.js";
import { loadResumeText } from "./resume.js";
import runJobScrape from "./scrape.js";
import { createTransporter, sendEmail } from "./email.js";

dotenv.config({ quiet: true });

async function createResumeChain() {
  // Always name the model. Library defaults get shut down, and then every request fails.
  const model = new ChatOpenAI({
    model: process.env.OPENAI_MODEL || "gpt-6-luna",
  });

  // Split the resume into chunks so the chain can look up the parts that relate to each job.
  const textSplitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000 });
  const splitDocs = await textSplitter.createDocuments(
    await loadResumeText("docs")
  );

  const vectorStore = await MemoryVectorStore.fromDocuments(
    splitDocs,
    new OpenAIEmbeddings({ model: "text-embedding-3-small" })
  );

  return RetrievalQAChain.fromLLM(model, vectorStore.asRetriever());
}

// ==> remember to change the name from Migel to your name otherwise it will look weird
function buildQuestion(jobDetails) {
  return `${jobDetails} is a job that Migel could apply for. 
    Act like you a recruiter or HR manager and read each job description step by step. 
    When matching up requirements with experience treat SQL Server and SQL as the same thing as well as .NET and .NET Core but mention if you are doing this so i can see. 
    If the job is not suitable for Migel then say so in your recommendations.
    then then tell me if Migel should apply for the job or not and give examples like this:

    // below is the example of style of answer i want to see
    "Migel should apply for this job because he has the required experience with React and Node. Although he does not fit all the experience requirements he has the required experience with React and Node. So it may be worth a try
    He has not used Ionic before but he has used Typescript so he should be able to pick it up quickly."
    // end of example
    `;
}

async function reviewJobs() {
  const jobs = await evaluate();
  if (jobs.length === 0) {
    console.log("No new jobs to review. Run `npm run scrape` to look for more.");
    return;
  }

  // Check the email settings first, so a missing password doesn't waste paid AI requests.
  const transporter = createTransporter();
  const chain = await createResumeChain();
  const jobHrFeedbackResults = [];

  for (const job of jobs) {
    // The short description from the search page is better than nothing if the full ad won't load.
    const jobDetails = (await getSingleJobDetails(job.url)) ?? job.details;
    const { text } = await chain.invoke({ query: buildQuestion(jobDetails) });
    jobHrFeedbackResults.push({ id: job.id, jobHrFeedback: text });
  }

  await sendEmail(jobs, jobHrFeedbackResults, transporter);
  await Job.updateMany(
    { _id: { $in: jobs.map((job) => job._id) } },
    { emailedAt: new Date() }
  );
}

try {
  if (!process.env.MONGO_URI) {
    throw new Error("Add MONGO_URI to your .env file");
  }
  await mongoose.connect(process.env.MONGO_URI);

  if (process.argv[2] === "scrape") {
    await runJobScrape();
  } else {
    await reviewJobs();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  // An open connection keeps Node running after the work is finished.
  await mongoose.disconnect();
}

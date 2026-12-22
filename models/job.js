import mongoose from "mongoose";

let jobSchema = new mongoose.Schema({
  title: String,
  company: String,
  details: String,
  category: String,
  location: String,
  listingDate: String,
  dateCrawled: Date,
  salary: String,
  url: String,
  keywords: {
    type: [String],
    default: [],
  },
  // Set once the job has gone out in an email, so the next run doesn't send it again.
  emailedAt: Date,
});

export const Job = mongoose.model("Job", jobSchema);

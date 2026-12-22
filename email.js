import nodemailer from "nodemailer";

// Job ads are written by strangers, so their text must not be able to add markup to our email.
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function createTransporter(env = process.env) {
  const missing = ["EMAIL_USER", "EMAIL_PASS"].filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Add these to your .env file: ${missing.join(", ")}`);
  }

  return nodemailer.createTransport({
    host: env.EMAIL_HOST || "smtp.office365.com",
    port: 587,
    secure: false,
    auth: { user: env.EMAIL_USER, pass: env.EMAIL_PASS },
  });
}

export function buildEmailHtml(jobs, jobHrFeedbackResults) {
  const feedbackById = new Map(
    jobHrFeedbackResults.map((result) => [result.id, result.jobHrFeedback])
  );

  return `<html>
  <head>
    <style>
      .job-card {
        border: 1px solid #ccc;
        padding: 10px;
        margin-bottom: 20px;
      }
      
      .job-title {
        color: #333;
        margin-bottom: 10px;
      }
      
      .job-details {
        margin-bottom: 10px;
      }
      
      .job-link {
        color: blue;
        text-decoration: underline;
      }
      
      .job-keywords {
        margin-top: 10px;
      }
    </style>
  </head>
  <body>
    ${jobs
      .map(
        (job) => `
          <div class="job-card">
            <h2 class="job-title">${escapeHtml(job.title)}</h2>
            <p><strong>Company:</strong> ${escapeHtml(job.company)}</p>
            <p><strong>Location:</strong> ${escapeHtml(job.location)}</p>
            <p class="job-details"><strong>Job Description:</strong></p>
            <p>${escapeHtml(job.details)}</p>
            <p class="job-details"><strong>Your HR Helper Feedback:</strong></p>
            <p>"${escapeHtml(feedbackById.get(job.id.toString()))}"</p>
            <p><strong>Link:</strong> <a class="job-link" href="${escapeHtml(
              job.url
            )}">${escapeHtml(job.url)}</a></p>
            <p class="job-keywords"><strong>Keywords:</strong> ${escapeHtml(
              job.keywords.join(", ")
            )}</p>
          </div>
        `
      )
      .join("")}
  </body>
</html>`;
}

// Errors are left to reach the caller, which must not mark jobs as emailed if the send failed.
export const sendEmail = async (
  jobs,
  jobHrFeedbackResults,
  transporter = createTransporter()
) => {
  const info = await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_TO || process.env.EMAIL_USER,
    subject: "New Job Opportunities",
    html: buildEmailHtml(jobs, jobHrFeedbackResults),
  });
  console.log("Email sent:", info.messageId);
};

export default sendEmail;

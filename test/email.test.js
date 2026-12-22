import test from "node:test";
import assert from "node:assert/strict";
import { buildEmailHtml, createTransporter, sendEmail } from "../email.js";

const job = {
  id: "1",
  title: "Dev <script>alert(1)</script>",
  company: "Smith & Co",
  location: "Remote",
  details: "Work",
  url: 'https://x.test/job/1"onclick="x',
  keywords: ["react"],
};
const feedback = [{ id: "1", jobHrFeedback: "Apply <now>" }];

test("ad text and feedback cannot add markup to the email", () => {
  const html = buildEmailHtml([job], feedback);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("Smith &amp; Co"));
  assert.ok(html.includes("Apply &lt;now&gt;"));
  assert.ok(!html.includes('"onclick="'));
});

test("a failed send is reported to the caller", async () => {
  const transporter = { sendMail: async () => { throw new Error("no login"); } };
  await assert.rejects(sendEmail([job], feedback, transporter), /no login/);
});

test("missing email settings are named", () => {
  assert.throws(() => createTransporter({}), /EMAIL_USER, EMAIL_PASS/);
});

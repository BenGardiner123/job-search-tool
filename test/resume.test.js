import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadResumeText } from "../resume.js";

function smallPdf(text) {
  const stream = `BT /F1 24 Tf 50 100 Td (${text}) Tj ET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
    `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj${body}endobj\n`;
    return String(offset).padStart(10, "0");
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${o} 00000 n \n`).join("")}`;
  return `${pdf}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
}

test("reads text and PDF resumes and ignores other files", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "resume-"));
  t.after(() => rm(dir, { recursive: true }));
  await writeFile(path.join(dir, "a.txt"), "Knows React");
  await writeFile(path.join(dir, "b.pdf"), smallPdf("Knows Node"));
  await writeFile(path.join(dir, "c.png"), "not a resume");
  const texts = await loadResumeText(dir);
  assert.equal(texts.length, 2);
  assert.match(texts[0], /Knows React/);
  assert.match(texts[1], /Knows Node/);
});

test("an empty folder gives a clear error", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "resume-"));
  t.after(() => rm(dir, { recursive: true }));
  await assert.rejects(loadResumeText(dir), /No resume found/);
});

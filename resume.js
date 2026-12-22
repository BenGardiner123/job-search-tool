import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

async function readPdf(file) {
  const parser = new PDFParse({ data: await readFile(file) });
  try {
    return (await parser.getText()).text;
  } finally {
    await parser.destroy();
  }
}

const readers = {
  ".txt": (file) => readFile(file, "utf8"),
  ".pdf": readPdf,
  ".docx": async (file) => (await mammoth.extractRawText({ path: file })).value,
};

export async function loadResumeText(directory) {
  const files = (await readdir(directory))
    .filter((name) => path.extname(name).toLowerCase() in readers)
    .sort();

  if (files.length === 0) {
    throw new Error(`No resume found in ${directory}. Add a .txt, .pdf or .docx file.`);
  }

  return Promise.all(
    files.map((name) =>
      readers[path.extname(name).toLowerCase()](path.join(directory, name))
    )
  );
}

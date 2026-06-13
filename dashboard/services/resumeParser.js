const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

async function parseResume(filePath, originalName) {
  const ext = path.extname(originalName || filePath).toLowerCase();
  const buffer = fs.readFileSync(filePath);

  switch (ext) {
    case '.pdf':
      return parsePdf(buffer);
    case '.docx':
      return parseDocx(buffer);
    case '.doc':
      throw new Error('.doc files are not supported. Please convert to .docx or .pdf');
    default:
      throw new Error(`Unsupported file format: ${ext}. Please upload a PDF or DOCX file.`);
  }
}

async function parsePdf(buffer) {
  try {
    const data = await pdfParse(buffer);
    return data.text;
  } catch (err) {
    throw new Error(`Failed to parse PDF: ${err.message}`);
  }
}

async function parseDocx(buffer) {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (err) {
    throw new Error(`Failed to parse DOCX: ${err.message}`);
  }
}

module.exports = { parseResume };

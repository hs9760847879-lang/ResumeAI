const puppeteer = require('puppeteer');

const SECTION_HEADERS = [
  'PROFESSIONAL SUMMARY', 'SUMMARY', 'SKILLS', 'CORE COMPETENCIES',
  'EXPERIENCE', 'WORK EXPERIENCE', 'PROFESSIONAL EXPERIENCE',
  'EDUCATION', 'CERTIFICATIONS', 'PROJECTS', 'PUBLICATIONS',
  'LANGUAGES', 'AWARDS', 'HONORS', 'LEADERSHIP', 'VOLUNTEER',
  'ADDITIONAL INFORMATION', 'TECHNICAL SKILLS', 'REFERENCES'
];

function isSectionHeader(line) {
  return SECTION_HEADERS.includes(line.toUpperCase().trim());
}

function isBullet(line) {
  return /^[\s]*[-•*]\s/.test(line);
}

function isPipeSeparated(line) {
  return line.includes(' | ');
}

function buildHtml(resumeText) {
  const safeText = resumeText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const rawLines = safeText.split('\n');
  let nameRendered = false;
  let inBulletList = false;
  let lastWasSpacer = false;

  function closeBullets() {
    if (inBulletList) { htmlParts.push('</ul>'); inBulletList = false; }
  }

  function addSpacer() {
    if (!lastWasSpacer) { htmlParts.push('<div class="spacer"></div>'); lastWasSpacer = true; }
  }

  const htmlParts = [];

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    const stripped = trimmed.replace(/\s+/g, ' ');

    if (!stripped) {
      closeBullets();
      addSpacer();
      continue;
    }

    lastWasSpacer = false;

    if (isSectionHeader(stripped)) {
      closeBullets();
      htmlParts.push('<h2>' + stripped + '</h2>');
      continue;
    }

    if (isBullet(stripped)) {
      const text = stripped.replace(/^[\s]*[-•*]\s+?/, '');
      if (!inBulletList) { htmlParts.push('<ul>'); inBulletList = true; }
      htmlParts.push('<li>' + text + '</li>');
      continue;
    }

    closeBullets();

    if (!nameRendered && /^[A-Z][A-Za-z'.\-]+ [A-Z][A-Za-z'.\-]+$/.test(stripped) && stripped.split(' ').length <= 4 && !stripped.includes('|') && !isSectionHeader(stripped)) {
      htmlParts.push('<div class="name">' + stripped + '</div>');
      nameRendered = true;
      continue;
    }

    if (isPipeSeparated(stripped)) {
      const parts = stripped.split('|').map(s => s.trim()).filter(Boolean);
      if (parts.length >= 2 && parts.length <= 5 && !stripped.includes('SKILLS')) {
        htmlParts.push('<div class="contact-line">' + parts.join(' | ') + '</div>');
        continue;
      }
      htmlParts.push('<div class="pipe-line">' + stripped + '</div>');
      continue;
    }

    if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s/.test(stripped) || /^\d{1,2}\/\d{4}/.test(stripped)) {
      htmlParts.push('<div class="date-line">' + stripped + '</div>');
      continue;
    }

    htmlParts.push('<p>' + stripped + '</p>');
  }

  closeBullets();

  const bodyHtml = htmlParts.join('\n');

  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>'
    + '@page{margin:0;size:letter}'
    + '*{margin:0;padding:0;box-sizing:border-box}'
    + 'body{font-family:Calibri,Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.15;color:#000;padding:0.75in;max-width:8.5in;margin:0 auto}'
    + '.name{font-size:16pt;font-weight:700;margin-bottom:3pt;letter-spacing:0.3px}'
    + '.contact-line{font-size:10pt;color:#333;margin-bottom:8pt;line-height:1.3}'
    + '.pipe-line{margin-bottom:2pt;font-size:10.5pt}'
    + '.date-line{font-size:10pt;color:#444;margin-bottom:3pt;font-style:italic}'
    + 'h2{font-size:11pt;font-weight:700;text-transform:uppercase;border-bottom:1.5px solid #000;padding-bottom:1pt;margin-top:10pt;margin-bottom:5pt;letter-spacing:0.5px}'
    + 'h2:first-of-type{margin-top:0}'
    + 'p{margin-bottom:2pt;font-size:11pt}'
    + 'ul{list-style:none;padding-left:0;margin:3pt 0 3pt 0}'
    + 'li{margin-bottom:1.5pt;padding-left:12pt;text-indent:-12pt;font-size:10.5pt;line-height:1.2}'
    + 'li:before{content:"\\2022 ";font-size:10pt}'
    + '.spacer{height:6pt}'
    + '</style></head><body>' + bodyHtml + '</body></html>';
}

async function generatePdf(resumeText, fileName = 'optimized-resume.pdf') {
  const html = buildHtml(resumeText);

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.emulateMediaType('print');

    const pdfBuffer = await page.pdf({
      format: 'Letter',
      margin: { top: '0in', bottom: '0in', left: '0in', right: '0in' },
      printBackground: true,
      preferCSSPageSize: true
    });

    return { buffer: pdfBuffer, fileName, contentType: 'application/pdf' };
  } finally {
    await browser.close();
  }
}

module.exports = { generatePdf };

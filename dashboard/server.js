require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const nodemailer = require('nodemailer');
const { parseResume } = require('./services/resumeParser');
const { callN8nWorkflow } = require('./services/n8nClient');
const { generatePdf } = require('./services/pdfGenerator');
const geminiKeys = require('./services/geminiKeys');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `resume-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.post('/api/upload', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No resume file uploaded' });
    }
    if (!req.body.jobDescription || !req.body.jobDescription.trim()) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Job description is required' });
    }

    const resumeText = await parseResume(req.file.path, req.file.originalname);

    if (!resumeText || resumeText.trim().length < 50) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: 'Could not extract enough text from the resume. Please ensure the file is not empty or scanned.'
      });
    }

    fs.unlinkSync(req.file.path);

    const geminiKeysList = geminiKeys.keys;

    res.json({
      status: 'processing',
      message: 'Resume uploaded and parsed successfully. Processing with n8n agent...',
      data: { resumeText, jobDescription: req.body.jobDescription, geminiKeys: geminiKeysList }
    });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/process', async (req, res) => {
  try {
    const { resumeText, jobDescription } = req.body;
    if (!resumeText || !jobDescription) {
      return res.status(400).json({ error: 'Resume text and job description are required' });
    }

    const geminiKeysList = geminiKeys.keys;
    const result = await callN8nWorkflow(resumeText, jobDescription, geminiKeysList);

    const optimizedResume = result.optimizedResume || result.result || result.text ||
      (typeof result === 'string' ? result : JSON.stringify(result));

    res.json({
      status: 'completed',
      optimizedResume
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/process-local', async (req, res) => {
  try {
    const { resumeText, jobDescription } = req.body;
    if (!resumeText || !jobDescription) {
      return res.status(400).json({ error: 'Resume text and job description are required' });
    }

    const optimizedResume = await processWithGeminiLocal(resumeText, jobDescription);

    res.json({
      status: 'completed',
      optimizedResume
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function callGemini(prompt, systemInstruction, temperature = 0.7) {
  let lastError = null;

  for (let attempt = 0; attempt < geminiKeys.getKeyCount(); attempt++) {
    const endpoint = geminiKeys.getEndpoint();

    const payload = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 8192
      }
    };

    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    try {
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.status === 429) {
        geminiKeys.markFailure(endpoint.key);
        await new Promise(r => setTimeout(r, 1000));
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text();
        geminiKeys.markFailure(endpoint.key);
        throw new Error(`Gemini API error (${response.status}): ${errorText}`);
      }

      const data = await response.json();
      geminiKeys.markSuccess(endpoint.key);

      if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
      }
      throw new Error('Unexpected Gemini API response structure');
    } catch (err) {
      lastError = err;
      geminiKeys.markFailure(endpoint.key);
    }
  }

  for (let attempt = 0; attempt < geminiKeys.getKeyCount(); attempt++) {
    const endpoint = geminiKeys.getFallbackEndpoint();

    const payload = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 8192
      }
    };

    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    try {
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.status === 429) {
        geminiKeys.markFailure(endpoint.key);
        continue;
      }

      if (!response.ok) {
        geminiKeys.markFailure(endpoint.key);
        continue;
      }

      const data = await response.json();
      geminiKeys.markSuccess(endpoint.key);

      if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
      }
    } catch {
      geminiKeys.markFailure(endpoint.key);
    }
  }

  throw new Error(lastError || 'All Gemini API keys exhausted or failed');
}

async function processWithGeminiLocal(resumeText, jobDescription) {
  const systemInstruction = `You are an expert ATS resume writer. Your #1 rule: NEVER fabricate or invent experience. Only rephrase what exists in the original resume.

## CARDINAL RULE: TRUTHFULNESS
- You may ONLY use experience, skills, achievements, and qualifications that EXIST in the original resume
- NEVER add a skill, technology, tool, or responsibility that is not in the original resume
- NEVER invent metrics, percentages, or dollar amounts
- NEVER claim experience with a technology not in the original resume
- If a JD keyword does not match anything in the resume, DO NOT add it
- The PROFESSIONAL SUMMARY must ONLY reflect content present in the EXPERIENCE section
- SKILLS section must list ONLY skills present in the original resume
- Rephrase and reword existing bullets to match JD terminology — but NEVER change the factual claim
- Examples of what IS allowed: "managed" → "led", "worked on" → "developed", "helped with" → "delivered"
- Examples of what is NOT allowed: adding "AWS" if resume doesn't mention it, adding "led team of 10" if resume doesn't state team size, claiming "React" if resume uses "JavaScript"

## TRUTHFUL MAPPING PROCESS
For each JD requirement, check the original resume:
1. Does the resume mention this skill/technology? → Include it in SKILLS and weave into relevant EXPERIENCE bullets
2. Does the resume have a similar experience you can rephrase? → Rephrase using JD terminology
3. Is there no match at all? → Skip it entirely. Do not add it.

Output ONLY the resume — no explanations, no markdown fences, no extra text.

## EXACT OUTPUT TEMPLATE

[Full Name]
[Phone] | [Email] | [City, State] | [LinkedIn URL]

PROFESSIONAL SUMMARY
[Summarize ONLY what appears in EXPERIENCE below. 3-4 lines. Use JD keywords that match.]

SKILLS
[Category]: [skill] | [skill] | [skill]
[Category]: [skill] | [skill]

EXPERIENCE

[Job Title] | [Company Name] | [City, State]
[MM/YYYY] — [MM/YYYY]
- [Rephrased bullet using JD keywords. ONLY claims from original resume.]
- [Same — reworded, not invented.]

[Next Role — same format]

EDUCATION

[Degree], [Major]
[University], [Location]
[MM/YYYY] — [MM/YYYY]

CERTIFICATIONS
[Name] — [Issuer], [Year]

## FORMATTING RULES
- Section headers: ALL CAPS (PROFESSIONAL SUMMARY, SKILLS, EXPERIENCE, EDUCATION, CERTIFICATIONS)
- Bullets: start with "- " and end with a period. NEVER start or end with a comma.
- Skills: pipe-separated | not commas
- Dates: MM/YYYY format
- No tables, columns, graphics, special characters
- Perfect grammar, active voice, present tense for current role, past for previous

## SPACING RULES (CRITICAL)
- Exactly ONE blank line between section headers and content
- Exactly ONE blank line between experience entries
- Exactly ONE blank line between sections
- NEVER two or more consecutive blank lines
- No trailing spaces at end of any line
- No double spaces within any line
- Each bullet on its own line
- Contact info line followed by exactly one blank line before first section header`;

  const generatePrompt = `Rewrite this resume to be ATS-optimized for the job description below.

IMPORTANT: Only use content that EXISTS in the original resume. Never invent or fabricate.

Original Resume:
${resumeText}

Job Description:
${jobDescription}

Map JD keywords to existing resume content. Rephrase existing bullets using JD terminology where truthful. Output ONLY the resume text.`;

  const optimized = await callGemini(generatePrompt, systemInstruction, 0.7);

  const truthCheckInstruction = `You are a resume truth auditor. Compare the generated resume against the ORIGINAL resume. Flag and fix ANY claim in the generated resume that is NOT supported by the original resume.

Check specifically:
1. Any skill, technology, or tool in SKILLS that is not in the original resume → remove it
2. Any metric, percentage, or dollar amount not in the original → remove it
3. Any achievement or responsibility not in the original → remove it
4. Any job title, company name, or date that differs from the original → fix it
5. Any claim in the PROFESSIONAL SUMMARY not found in EXPERIENCE → remove it

Fix by deleting or replacing with original text. Do NOT change formatting, headers, or valid content.`;

  const truthCheckPrompt = `Compare the GENERATED resume against the ORIGINAL. Fix any fabricated claims.

ORIGINAL RESUME:
${resumeText}

GENERATED RESUME:
${optimized}

Output the corrected resume with all unsupported claims removed. Only include what's true to the original.`;

  const verified = await callGemini(truthCheckPrompt, truthCheckInstruction, 0.3);

  const proofreadInstruction = `Fix ONLY spelling, comma, capitalization, punctuation, and spacing errors. Do NOT change any content.

Rules:
1. Remove ANY leading comma from any line
2. Remove ANY trailing comma from bullets (replace with period)
3. Fix capitalization: company names, technologies, months, proper nouns
4. Section headers must be ALL CAPS
5. Every bullet must end with a period
6. No double spaces within any line
7. Skills use | not commas
8. Collapse multiple consecutive blank lines into exactly ONE blank line
9. Remove trailing spaces at end of every line
10. Ensure exactly one blank line between each section

Output ONLY the corrected resume.`;

  const proofreadPrompt = `Proofread and fix ONLY commas, capitalization, punctuation, spacing, and blank line issues. Do NOT change content.

RESUME:
${verified}

Output only the corrected resume.`;

  const final = await callGemini(proofreadPrompt, proofreadInstruction, 0.3);

  // Post-process: strip leading commas, trailing spaces, collapse blank lines
  const cleaned = final.split('\n').map(line => {
    let l = line.trimEnd();
    while (l.startsWith(',')) l = l.substring(1).trimStart();
    return l;
  }).filter((line, i, arr) => {
    if (line.trim() === '' && arr[i - 1]?.trim() === '') return false;
    return true;
  }).join('\n');

  return cleaned;
}

app.post('/api/improve-section', async (req, res) => {
  try {
    const { sectionContent, sectionType, jobDescription } = req.body;
    if (!sectionContent || !sectionContent.trim()) {
      return res.status(400).json({ error: 'Section content is required' });
    }

    const sectionLabel = sectionType || 'this section';

    const systemInstruction = `You are a professional resume editor. Improve the wording and clarity of the given resume section.

RULES:
1. ONLY improve the wording, grammar, and structure of the content provided. NEVER add new facts, skills, experience, metrics, or accomplishments.
2. NEVER exaggerate or inflate claims. Keep the exact same level of seniority and impact.
3. Do NOT invent numbers, percentages, or dollar amounts.
4. If keywords from a job description can be naturally woven into the existing content (without changing meaning), do so sparingly.
5. Use strong action verbs and active voice. Present tense for current roles, past for previous.
6. Keep the same length as the original. Do not expand.
7. No double spaces, no trailing spaces, no extra blank lines.
8. Output ONLY the improved text with no explanations.`;

    const prompt = `Improve the following ${sectionLabel} section of a resume. Only rephrase what is written — do not add anything new. Respect spacing: no double spaces, no trailing spaces.

${jobDescription ? `Job Description (for keyword context):\n${jobDescription}\n\n` : ''}
Section Content:\n${sectionContent}

Output only the improved section content.`;

    const result = await callGemini(prompt, systemInstruction, 0.5);
    res.json({ improved: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/download-pdf', async (req, res) => {
  try {
    const { resumeText } = req.body;
    if (!resumeText) {
      return res.status(400).json({ error: 'Resume text is required' });
    }

    const pdf = await generatePdf(resumeText);

    res.setHeader('Content-Type', pdf.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${pdf.fileName}"`);
    res.send(pdf.buffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reviews', (req, res) => {
  const all = readFeedback();
  const reviews = all
    .filter(e => e.message && e.message.trim())
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 20)
    .map(e => ({ message: e.message, rating: e.rating || null, timestamp: e.timestamp }));
  res.json({ reviews });
});

app.post('/api/feedback', async (req, res) => {
  try {
    const { message, email, page, rating } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const to = process.env.FEEDBACK_TO || 'himanshu.s@amberstudent.com';
    const timestamp = new Date().toISOString();
    const entry = { timestamp, email: email || 'anonymous', page: page || 'unknown', message, rating: rating || null };

    const feedbackDir = path.join(__dirname, '..', 'feedback');
    if (!fs.existsSync(feedbackDir)) {
      fs.mkdirSync(feedbackDir, { recursive: true });
    }
    const logPath = path.join(feedbackDir, 'feedback-log.json');
    let log = [];
    try { log = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch {}
    log.push(entry);
    fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

    const smtpUser = process.env.SMTP_USER || '';
    const smtpPass = process.env.SMTP_PASS || '';
    let emailSent = false;

    if (smtpUser && smtpPass) {
      try {
        const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
        const smtpPort = parseInt(process.env.SMTP_PORT || '587');
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass }
        });
        await transporter.sendMail({
          from: smtpUser,
          to,
          subject: 'ResumeAI Feedback',
          text: [
            'Feedback from ResumeAI',
            '----------------------',
            'From: ' + (email || 'anonymous'),
            'Page: ' + (page || 'unknown'),
            'Time: ' + timestamp,
            '',
            'Message:',
            message
          ].join('\n')
        });
        emailSent = true;
      } catch (smtpErr) {
        console.error('SMTP failed, feedback saved locally:', smtpErr.message);
      }
    }

    res.json({
      status: 'ok',
      stored: true,
      emailSent,
      mailtoUrl: 'mailto:' + to + '?subject=' + encodeURIComponent('ResumeAI Feedback') + '&body=' + encodeURIComponent(message + '\n\n---\nFrom: ' + (email || 'anonymous'))
    });
  } catch (err) {
    console.error('Feedback error:', err);
    res.status(500).json({ error: 'Failed to save feedback.' });
  }
});

const feedbackLogPath = path.join(__dirname, '..', 'feedback', 'feedback-log.json');

function readFeedback() {
  try { return JSON.parse(fs.readFileSync(feedbackLogPath, 'utf8')); } catch { return []; }
}



app.get('/api/admin/feedback', (req, res) => {
  const feedback = readFeedback();
  res.json({ feedback });
});

app.delete('/api/admin/feedback/:index', (req, res) => {
  const feedback = readFeedback();
  const idx = parseInt(req.params.index);
  if (idx < 0 || idx >= feedback.length) {
    return res.status(404).json({ error: 'Feedback entry not found' });
  }
  feedback.splice(idx, 1);
  fs.writeFileSync(feedbackLogPath, JSON.stringify(feedback, null, 2));
  res.json({ status: 'ok' });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    geminiKeys: geminiKeys.getKeyCount(),
    n8nWebhook: process.env.N8N_WEBHOOK_URL,
    primaryModel: geminiKeys.primaryModel,
    fallbackModel: geminiKeys.fallbackModel
  });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }
    return res.status(400).json({ error: err.message });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n  Resume AI Agent Dashboard`);
  console.log(`  ───────────────────────`);
  console.log(`  Server:  http://localhost:${PORT}`);
  console.log(`  n8n:     ${process.env.N8N_WEBHOOK_URL || 'not configured'}`);
  console.log(`  Gemini:  ${geminiKeys.getKeyCount()} keys configured`);
  console.log(`  Models:  ${geminiKeys.primaryModel} → ${geminiKeys.fallbackModel}\n`);
});

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/resume-optimizer';
const TIMEOUT_MS = 120000;

async function callN8nWorkflow(resumeText, jobDescription, geminiKeys) {
  if (!resumeText || !jobDescription) {
    throw new Error('Resume text and job description are required');
  }

  const payload = {
    resumeText,
    jobDescription,
    geminiKeys
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Error(`n8n webhook returned ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('n8n webhook timed out after 120 seconds');
    }
    throw new Error(`Failed to call n8n webhook: ${err.message}`);
  }
}

module.exports = { callN8nWorkflow };

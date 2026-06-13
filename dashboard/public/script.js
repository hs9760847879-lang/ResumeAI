(() => {

  // DOM refs
  const heroSection = document.getElementById('heroSection');
  const heroUpload = document.getElementById('heroUpload');
  const heroScratch = document.getElementById('heroScratch');
  const stepsSection = document.getElementById('stepsSection');
  const stepsScratch = document.getElementById('stepsScratch');
  const stepItems = document.querySelectorAll('.step-item');
  const connectors = document.querySelectorAll('.step-connector');
  const uploadSection = document.getElementById('uploadSection');
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const browseBtn = document.getElementById('browseBtn');
  const filePreview = document.getElementById('filePreview');
  const fileName = document.getElementById('fileName');
  const fileSize = document.getElementById('fileSize');
  const fileRemove = document.getElementById('fileRemove');
  const jdSection = document.getElementById('jdSection');
  const jobDescription = document.getElementById('jobDescription');
  const charCount = document.getElementById('charCount');
  const optimizeBtn = document.getElementById('optimizeBtn');
  const processingSection = document.getElementById('processingSection');
  const processingStep = document.getElementById('processingStep');
  const processingSub = document.getElementById('processingSub');
  const progressFill = document.getElementById('progressFill');
  const resultSection = document.getElementById('resultSection');
  const resumePreview = document.getElementById('resumePreview');
  const originalPreview = document.getElementById('originalPreview');
  const tabs = document.querySelectorAll('.tab');
  const downloadBtn = document.getElementById('downloadBtn');
  const resetBtn = document.getElementById('resetBtn');
  const toast = document.getElementById('toast');

  // Scratch flow refs
  const templateSection = document.getElementById('templateSection');
  const templateGrid = document.getElementById('templateGrid');
  const templateNextBtn = document.getElementById('templateNextBtn');
  const editorSection = document.getElementById('editorSection');
  const editorContainer = document.getElementById('editorContainer');
  const scratchJd = document.getElementById('scratchJd');
  const scratchDownloadBtn = document.getElementById('scratchDownloadBtn');
  const scratchResetBtn = document.getElementById('scratchResetBtn');

  // State
  let uploadedFile = null;
  let parsedText = '';
  let optimizedText = '';
  let currentStep = 0;
  let selectedTemplateId = null;
  let editorSections = {}; // { key: content }

  // --- helpers ---
  function showToast(msg, type) {
    toast.textContent = msg;
    toast.className = 'toast ' + (type || '') + ' show';
    setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function setStep(which, step) {
    const items = which.querySelectorAll('.step-item');
    const conns = which.querySelectorAll('.step-connector');
    items.forEach((el, i) => {
      el.classList.toggle('active', i + 1 === step);
      el.classList.toggle('completed', i + 1 < step);
    });
    conns.forEach((el, i) => el.classList.toggle('done', i < step - 1));
  }

  // --- hero actions ---
  heroUpload.addEventListener('click', () => {
    heroSection.style.display = 'none';
    stepsSection.style.display = 'block';
    uploadSection.style.display = 'block';
    setStep(stepsSection, 1);
    uploadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  heroScratch.addEventListener('click', () => {
    heroSection.style.display = 'none';
    stepsScratch.style.display = 'block';
    templateSection.style.display = 'block';
    setStep(stepsScratch, 1);
    renderTemplates();
    templateSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // --- FILE UPLOAD (existing flow) ---
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => { e.preventDefault(); dropZone.classList.remove('dragover'); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
  browseBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
  fileRemove.addEventListener('click', e => { e.stopPropagation(); removeFile(); });

  function handleFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) { showToast('Only PDF and DOCX files accepted', 'error'); return; }
    if (file.size > 10*1024*1024) { showToast('File exceeds 10MB limit', 'error'); return; }
    uploadedFile = file;
    fileName.textContent = file.name;
    fileSize.textContent = (file.size / 1024 / 1024).toFixed(1) + ' MB';
    filePreview.style.display = 'flex';
    showToast('Resume uploaded', 'success');
    setStep(stepsSection, 2);
    setTimeout(() => { uploadSection.style.display = 'none'; jdSection.style.display = 'block'; jdSection.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 400);
  }

  function removeFile() { uploadedFile = null; fileInput.value = ''; filePreview.style.display = 'none'; fileName.textContent = ''; fileSize.textContent = ''; }

  jobDescription.addEventListener('input', () => {
    const len = jobDescription.value.length;
    charCount.textContent = len + ' characters';
    optimizeBtn.disabled = len < 50;
  });

  optimizeBtn.addEventListener('click', startProcessing);

  async function startProcessing() {
    const jd = jobDescription.value.trim();
    if (!jd || jd.length < 50) { showToast('Enter a complete job description', 'error'); return; }
    setStep(stepsSection, 3);
    jdSection.style.display = 'none';
    processingSection.style.display = 'block';
    processingSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    processingStep.textContent = 'Extracting text from your resume...';
    progressFill.style.animation = 'none'; void progressFill.offsetWidth; progressFill.style.animation = 'progressAnim 40s ease-in-out forwards';
    try {
      const fd = new FormData(); fd.append('resume', uploadedFile); fd.append('jobDescription', jd);
      processingStep.textContent = 'Uploading and parsing...';
      const uRes = await fetch('/api/upload', { method: 'POST', body: fd });
      const uDat = await uRes.json();
      if (!uRes.ok) throw new Error(uDat.error || 'Upload failed');
      parsedText = uDat.data.resumeText;
      processingStep.textContent = 'AI is optimizing your resume...';
      processingSub.textContent = 'Using Gemini 2.5 Flash with key rotation';
      const pRes = await fetch('/api/process-local', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resumeText: parsedText, jobDescription: jd }) });
      const pDat = await pRes.json();
      if (!pRes.ok) throw new Error(pDat.error || 'Processing failed');
      optimizedText = pDat.optimizedResume;
      showResult();
    } catch (err) { showToast(err.message, 'error'); processingSection.style.display = 'none'; jdSection.style.display = 'block'; setStep(stepsSection, 2); }
  }

  function showResult() {
    processingSection.style.display = 'none';
    resultSection.style.display = 'block';
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setStep(stepsSection, 4);
    resumePreview.innerHTML = formatResumeText(optimizedText);
    originalPreview.innerHTML = formatResumeText(parsedText);
    showToast('Resume optimized!', 'success');
  }

  // --- TEMPLATES ---
  function renderTemplates() {
    templateGrid.innerHTML = '';
    RESUME_TEMPLATES.forEach(t => {
      const card = document.createElement('div');
      card.className = 'template-card';
      card.dataset.id = t.id;
      card.innerHTML = '<h3>' + t.name + '</h3><p>' + t.desc + '</p><span class="template-badge">' + t.sections.length + ' sections</span>';
      card.addEventListener('click', () => selectTemplate(t.id));
      templateGrid.appendChild(card);
    });
  }

  function selectTemplate(id) {
    selectedTemplateId = id;
    document.querySelectorAll('.template-card').forEach(c => c.classList.toggle('selected', c.dataset.id === id));
    templateNextBtn.disabled = false;
  }

  templateNextBtn.addEventListener('click', () => {
    if (!selectedTemplateId) return;
    const tpl = RESUME_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (!tpl) return;
    // init editor sections
    editorSections = {};
    tpl.sections.forEach(s => { editorSections[s.key] = ''; });
    templateSection.style.display = 'none';
    editorSection.style.display = 'block';
    setStep(stepsScratch, 2);
    renderEditor(tpl);
    editorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderEditor(tpl) {
    editorContainer.innerHTML = '';
    tpl.sections.forEach(s => {
      const sec = document.createElement('div');
      sec.className = 'editor-section';
      sec.dataset.key = s.key;
      sec.innerHTML =
        '<div class="editor-section-header"><h3>' + s.label + '</h3><button class="btn-improve" data-key="' + s.key + '"><span class="spinner-sm"></span> Improve with AI</button></div>' +
        '<textarea placeholder="' + s.placeholder.replace(/"/g, '&quot;') + '" data-key="' + s.key + '">' + (editorSections[s.key] || '') + '</textarea>' +
        '<div class="improve-diff" data-key="' + s.key + '"><div class="diff-label">AI Suggestion</div><div class="diff-content"></div></div>';
      editorContainer.appendChild(sec);
    });

    // textarea change
    editorContainer.querySelectorAll('textarea').forEach(ta => {
      ta.addEventListener('input', () => { editorSections[ta.dataset.key] = ta.value; });
    });

    // improve buttons
    editorContainer.querySelectorAll('.btn-improve').forEach(btn => {
      btn.addEventListener('click', async () => {
        const key = btn.dataset.key;
        const ta = editorContainer.querySelector('textarea[data-key="' + key + '"]');
        const diff = editorContainer.querySelector('.improve-diff[data-key="' + key + '"]');
        const content = ta.value.trim();
        if (!content) { showToast('Write some content first', 'error'); return; }
        btn.disabled = true;
        btn.querySelector('.spinner-sm').style.display = 'inline-block';
        btn.querySelector('.spinner-sm').nextSibling?.remove();
        try {
          const jd = scratchJd.value.trim();
          const res = await fetch('/api/improve-section', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sectionContent: content, sectionType: key, jobDescription: jd || undefined })
          });
          const dat = await res.json();
          if (!res.ok) throw new Error(dat.error || 'Failed');
          const improved = dat.improved;
          // show suggestion
          diff.querySelector('.diff-content').textContent = improved;
          diff.classList.add('show');
          // replace content
          ta.value = improved;
          editorSections[key] = improved;
          showToast('Section improved!', 'success');
        } catch (err) { showToast(err.message, 'error'); }
        finally { btn.disabled = false; btn.querySelector('.spinner-sm').style.display = 'none'; }
      });
    });
  }

  // --- SCRATCH DOWNLOAD ---
  scratchDownloadBtn.addEventListener('click', async () => {
    const tpl = RESUME_TEMPLATES.find(t => t.id === selectedTemplateId);
    if (!tpl) { showToast('No template selected', 'error'); return; }

    const lines = [];
    if (editorSections['contact']) { lines.push(editorSections['contact'].trim()); lines.push(''); }
    tpl.sections.forEach(s => {
      if (s.key === 'contact') return;
      const content = (editorSections[s.key] || '').trim();
      if (!content) return;
      const header = s.key === 'summary' ? 'PROFESSIONAL SUMMARY' :
                     s.key === 'skills' ? 'SKILLS' :
                     s.key === 'experience' ? 'EXPERIENCE' :
                     s.key === 'education' ? 'EDUCATION' :
                     s.key === 'projects' ? 'PROJECTS' :
                     s.key === 'certifications' ? 'CERTIFICATIONS' : s.label.toUpperCase();
      lines.push(header); lines.push(''); lines.push(content); lines.push('');
    });

    const resumeText = lines.join('\n').replace(/\n{3,}/g, '\n\n');

    try {
      scratchDownloadBtn.disabled = true;
      scratchDownloadBtn.innerHTML = '<span class="spinner"></span> Generating...';
      const res = await fetch('/api/download-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText })
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'PDF failed'); }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'my-ats-resume.pdf';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('PDF downloaded!', 'success');
      triggerReviewPrompt();
    } catch (err) { showToast(err.message, 'error'); }
    finally {
      scratchDownloadBtn.disabled = false;
      scratchDownloadBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download ATS PDF';
    }
  });

  // back to templates
  scratchResetBtn.addEventListener('click', () => {
    editorSection.style.display = 'none';
    templateSection.style.display = 'block';
    setStep(stepsScratch, 1);
    templateSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // --- TABS (upload result) ---
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      document.getElementById('tab' + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1)).classList.add('active');
    });
  });

  // --- DOWNLOAD (upload flow) ---
  downloadBtn.addEventListener('click', async () => {
    try {
      downloadBtn.disabled = true;
      downloadBtn.innerHTML = '<span class="spinner"></span> Generating...';
      const res = await fetch('/api/download-pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resumeText: optimizedText }) });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'PDF failed'); }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'optimized-resume.pdf';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('PDF downloaded!', 'success');
      triggerReviewPrompt();
    } catch (err) { showToast(err.message, 'error'); }
    finally {
      downloadBtn.disabled = false;
      downloadBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download ATS PDF';
    }
  });

  // --- RESET (upload flow) ---
  resetBtn.addEventListener('click', () => {
    uploadedFile = null; parsedText = ''; optimizedText = '';
    fileInput.value = ''; jobDescription.value = ''; charCount.textContent = '0 characters';
    optimizeBtn.disabled = true; filePreview.style.display = 'none';
    fileName.textContent = ''; fileSize.textContent = '';
    resultSection.style.display = 'none'; jdSection.style.display = 'none'; uploadSection.style.display = 'none';
    stepsSection.style.display = 'none';
    heroSection.style.display = 'block';
    heroSection.scrollIntoView({ behavior: 'smooth' });
  });

  // --- FORMAT RESUME TEXT (shared) ---
  function formatResumeText(text) {
    const SECTION_HEADERS = [
      'PROFESSIONAL SUMMARY','SUMMARY','SKILLS','CORE COMPETENCIES',
      'EXPERIENCE','WORK EXPERIENCE','PROFESSIONAL EXPERIENCE',
      'EDUCATION','CERTIFICATIONS','PROJECTS','PUBLICATIONS',
      'LANGUAGES','AWARDS','HONORS','LEADERSHIP','VOLUNTEER',
      'ADDITIONAL INFORMATION','TECHNICAL SKILLS','REFERENCES'
    ];
    const lines = text.split('\n');
    let html = '';
    let inBullets = false;
    for (const raw of lines) {
      const trimmed = raw.trim();
      const stripped = trimmed.replace(/\s+/g, ' ');
      if (!stripped) {
        if (inBullets) { html += '</ul>'; inBullets = false; }
        html += '<div class="preview-spacer"></div>';
        continue;
      }
      if (SECTION_HEADERS.includes(stripped.toUpperCase())) {
        if (inBullets) { html += '</ul>'; inBullets = false; }
        html += '<div class="preview-header">' + stripped + '</div>';
        continue;
      }
      if (/^[\s]*[-•*]\s/.test(stripped)) {
        const text = stripped.replace(/^[\s]*[-•*]\s+?/, '');
        if (!inBullets) { html += '<ul class="preview-bullets">'; inBullets = true; }
        html += '<li>' + text + '</li>';
        continue;
      }
      if (inBullets) { html += '</ul>'; inBullets = false; }
      if (/^[A-Z][A-Za-z'.\-]+ [A-Z][A-Za-z'.\-]+$/.test(stripped) && stripped.split(' ').length <= 4 && !stripped.includes('|') && !SECTION_HEADERS.includes(stripped.toUpperCase())) {
        html += '<div class="preview-name">' + stripped + '</div>';
        continue;
      }
      if (stripped.includes(' | ') && stripped.split('|').length <= 5) {
        const parts = stripped.split('|').map(s => s.trim()).filter(Boolean);
        if (parts.length >= 2) { html += '<div class="preview-contact">' + parts.join(' &nbsp;|&nbsp; ') + '</div>'; continue; }
      }
      if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s/.test(stripped) || /^\d{1,2}\/\d{4}/.test(stripped)) {
        html += '<div class="preview-date">' + stripped + '</div>'; continue;
      }
      html += '<div class="preview-text">' + stripped + '</div>';
    }
    if (inBullets) html += '</ul>';
    return html;
  }

  // --- FEEDBACK ---
  const feedbackBtn = document.getElementById('feedbackBtn');
  const feedbackModal = document.getElementById('feedbackModal');
  const feedbackClose = document.getElementById('feedbackClose');
  const feedbackCancel = document.getElementById('feedbackCancel');
  const feedbackSubmit = document.getElementById('feedbackSubmit');
  const feedbackEmail = document.getElementById('feedbackEmail');
  const feedbackMessage = document.getElementById('feedbackMessage');

  function openFeedback() { feedbackModal.classList.add('show'); }
  function closeFeedback() { feedbackModal.classList.remove('show'); }

  feedbackBtn.addEventListener('click', openFeedback);
  feedbackClose.addEventListener('click', closeFeedback);
  feedbackCancel.addEventListener('click', closeFeedback);
  feedbackModal.addEventListener('click', e => { if (e.target === feedbackModal) closeFeedback(); });

  feedbackSubmit.addEventListener('click', async () => {
    const msg = feedbackMessage.value.trim();
    if (!msg) { showToast('Please write a message', 'error'); return; }
    feedbackSubmit.disabled = true;
    feedbackSubmit.textContent = 'Sending...';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, email: feedbackEmail.value.trim(), page: window.location.href })
      });
      const dat = await res.json();
      if (!res.ok) throw new Error(dat.error || 'Failed');
      // Open mailto as fallback so feedback actually reaches the inbox
      if (dat.mailtoUrl) {
        window.open(dat.mailtoUrl, '_blank');
      }
      showToast('Feedback saved! Thank you.', 'success');
      closeFeedback();
      feedbackMessage.value = '';
      feedbackEmail.value = '';
    } catch (err) { showToast(err.message, 'error'); }
    finally { feedbackSubmit.disabled = false; feedbackSubmit.textContent = 'Send Feedback'; }
  });

  // --- REVIEW PROMPT ---
  const reviewPromptModal = document.getElementById('reviewPromptModal');
  const reviewPromptClose = document.getElementById('reviewPromptClose');
  const reviewPromptSkip = document.getElementById('reviewPromptSkip');
  const reviewPromptSubmit = document.getElementById('reviewPromptSubmit');
  const reviewPromptMessage = document.getElementById('reviewPromptMessage');
  const starRatingEl = document.getElementById('starRating');
  const stars = starRatingEl.querySelectorAll('.star');
  let selectedRating = 0;

  function initStarRating() {
    stars.forEach(s => {
      s.addEventListener('click', () => {
        selectedRating = parseInt(s.dataset.value);
        stars.forEach(st => {
          st.textContent = parseInt(st.dataset.value) <= selectedRating ? '\u2605' : '\u2606';
          st.classList.toggle('active', parseInt(st.dataset.value) <= selectedRating);
        });
      });
      s.addEventListener('mouseenter', () => {
        const val = parseInt(s.dataset.value);
        stars.forEach(st => {
          st.textContent = parseInt(st.dataset.value) <= val ? '\u2605' : '\u2606';
        });
      });
      s.addEventListener('mouseleave', () => {
        stars.forEach(st => {
          st.textContent = parseInt(st.dataset.value) <= selectedRating ? '\u2605' : '\u2606';
        });
      });
    });
  }
  initStarRating();

  function openReviewPrompt() { reviewPromptModal.classList.add('show'); }
  function closeReviewPrompt() {
    reviewPromptModal.classList.remove('show');
    selectedRating = 0;
    stars.forEach(s => { s.textContent = '\u2606'; s.classList.remove('active'); });
    reviewPromptMessage.value = '';
  }

  reviewPromptClose.addEventListener('click', closeReviewPrompt);
  reviewPromptSkip.addEventListener('click', closeReviewPrompt);
  reviewPromptModal.addEventListener('click', e => { if (e.target === reviewPromptModal) closeReviewPrompt(); });

  reviewPromptSubmit.addEventListener('click', async () => {
    const msg = reviewPromptMessage.value.trim() || (selectedRating ? 'Rated ' + selectedRating + '/5' : '');
    if (!msg && !selectedRating) { showToast('Select a rating or write a message', 'error'); return; }
    reviewPromptSubmit.disabled = true;
    reviewPromptSubmit.textContent = 'Submitting...';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, rating: selectedRating || null, page: window.location.href })
      });
      const dat = await res.json();
      if (!res.ok) throw new Error(dat.error || 'Failed');
      showToast('Thanks for your feedback!', 'success');
      closeReviewPrompt();
      setTimeout(loadReviews, 500);
      if (dat.mailtoUrl) { window.open(dat.mailtoUrl, '_blank'); }
    } catch (err) { showToast(err.message, 'error'); }
    finally { reviewPromptSubmit.disabled = false; reviewPromptSubmit.textContent = 'Submit'; }
  });

  function triggerReviewPrompt() {
    setTimeout(() => openReviewPrompt(), 800);
  }

  // --- REVIEWS SECTION ---
  const reviewsSection = document.getElementById('reviewsSection');
  const reviewsGrid = document.getElementById('reviewsGrid');

  async function loadReviews() {
    try {
      const res = await fetch('/api/reviews');
      const dat = await res.json();
      if (!res.ok) return;
      const reviews = dat.reviews || [];
      if (reviews.length === 0) { reviewsSection.style.display = 'none'; return; }
      reviewsGrid.innerHTML = '';
      reviews.forEach(r => {
        const card = document.createElement('div');
        card.className = 'review-card';
        const starsHtml = r.rating
          ? '<div class="review-stars">' + '\u2605'.repeat(r.rating) + '\u2606'.repeat(5 - r.rating) + '</div>'
          : '';
        const date = new Date(r.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        card.innerHTML =
          starsHtml +
          '<p class="review-text">' + esc(r.message) + '</p>' +
          '<span class="review-date">' + date + '</span>';
        reviewsGrid.appendChild(card);
      });
      reviewsSection.style.display = 'block';
    } catch { reviewsSection.style.display = 'none'; }
  }

  function esc(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // --- INITIAL ---
  setStep(stepsSection, 0);
  setStep(stepsScratch, 0);

  loadReviews();

})();

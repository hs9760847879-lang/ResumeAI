const RESUME_TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic Chronological',
    desc: 'The standard ATS-safe layout. Best for most professionals.',
    sections: [
      { key: 'contact', label: 'Contact Info', placeholder: 'Full Name\nPhone | Email | City, State | LinkedIn' },
      { key: 'summary', label: 'Professional Summary', placeholder: 'Write 3-4 sentences summarizing your experience, top skills, and career focus. Tailor this to the job you want.' },
      { key: 'skills', label: 'Skills', placeholder: 'Technical: Python | JavaScript | SQL | AWS\nSoft Skills: Leadership | Communication | Problem-Solving' },
      { key: 'experience', label: 'Experience', placeholder: 'Job Title | Company Name | Location\nMM/YYYY — MM/YYYY\n- Led development of X using Y, achieving Z result.\n- Managed team of N people delivering Q outcome.' },
      { key: 'education', label: 'Education', placeholder: 'Degree Name, Major\nUniversity Name, City, State\nMM/YYYY — MM/YYYY' },
      { key: 'certifications', label: 'Certifications', placeholder: 'Certification Name — Issuing Organization, Year' }
    ]
  },
  {
    id: 'skills-first',
    name: 'Skills-First',
    desc: 'Highlights technical skills prominently. Ideal for tech roles and career changers.',
    sections: [
      { key: 'contact', label: 'Contact Info', placeholder: 'Full Name\nPhone | Email | City, State | LinkedIn' },
      { key: 'summary', label: 'Professional Summary', placeholder: 'Write 3-4 sentences summarizing your experience, top skills, and career focus.' },
      { key: 'skills', label: 'Technical Skills', placeholder: 'Languages: Python | JavaScript | TypeScript\nFrameworks: React | Node.js | Django\nTools: Docker | AWS | Kubernetes | Git' },
      { key: 'experience', label: 'Experience', placeholder: 'Job Title | Company Name | Location\nMM/YYYY — MM/YYYY\n- Developed X using Y, achieving Z.\n- Implemented Q resulting in R% improvement.' },
      { key: 'education', label: 'Education', placeholder: 'Degree Name, Major\nUniversity Name, City, State\nMM/YYYY — MM/YYYY' },
      { key: 'certifications', label: 'Certifications', placeholder: 'Certification Name — Issuing Organization, Year' }
    ]
  },
  {
    id: 'entry-level',
    name: 'Entry-Level / Graduate',
    desc: 'Education-first layout. Great for students, interns, and early career.',
    sections: [
      { key: 'contact', label: 'Contact Info', placeholder: 'Full Name\nPhone | Email | City, State | LinkedIn' },
      { key: 'education', label: 'Education', placeholder: 'Degree Name, Major\nUniversity Name, City, State\nMM/YYYY — MM/YYYY\nGPA: X.X (if 3.5+)' },
      { key: 'skills', label: 'Skills', placeholder: 'Technical: Python | Excel | SQL\nLanguages: English (Fluent) | Spanish (Intermediate)' },
      { key: 'experience', label: 'Experience / Internships', placeholder: 'Job Title | Company Name | Location\nMM/YYYY — MM/YYYY\n- Assisted with X, contributing to Y.\n- Developed Z using tools like Q.' },
      { key: 'projects', label: 'Projects', placeholder: 'Project Name\nMM/YYYY — MM/YYYY\n- Built X using Y that achieved Z.\n- Technologies: React, Node.js, PostgreSQL.' },
      { key: 'certifications', label: 'Certifications', placeholder: 'Certification Name — Issuing Organization, Year' }
    ]
  },
  {
    id: 'executive',
    name: 'Executive / Senior',
    desc: 'Emphasizes leadership impact and strategic achievements. For senior roles.',
    sections: [
      { key: 'contact', label: 'Contact Info', placeholder: 'Full Name\nPhone | Email | City, State | LinkedIn' },
      { key: 'summary', label: 'Executive Summary', placeholder: 'Write 4-5 sentences covering years of experience, leadership scope, industries, key transformations led, and strategic impact.' },
      { key: 'experience', label: 'Executive Experience', placeholder: 'Job Title | Company Name | Location\nMM/YYYY — MM/YYYY\n- Led organization-wide X initiative, driving Y% revenue growth.\n- Managed budget of $Z, overseeing N teams across Q regions.' },
      { key: 'education', label: 'Education', placeholder: 'Degree Name, Major\nUniversity Name, City, State\nMM/YYYY — MM/YYYY' },
      { key: 'skills', label: 'Core Competencies', placeholder: 'Leadership: Strategic Planning | Team Building | Change Management\nTechnical: Budgeting | P&L | M&A | Digital Transformation' },
      { key: 'certifications', label: 'Certifications & Publications', placeholder: 'Certification Name — Issuing Organization, Year\nPublication: "Title", Journal Name, Year' }
    ]
  }
];

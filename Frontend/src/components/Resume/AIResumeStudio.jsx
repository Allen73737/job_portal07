import { useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { FiCopy, FiPrinter, FiUpload } from 'react-icons/fi';
import { Field, PageHeader, Score, Spinner } from '../ui';

const TABS = [['builder', 'Build a resume'], ['ats', 'Check against a job'], ['coverletter', 'Cover letter']];

const UploadButton = ({ busy, onChange }) => (
  <label className={`btn btn-quiet cursor-pointer focus-within:outline-2 focus-within:outline-ink ${busy ? 'pointer-events-none opacity-55' : ''}`}>
    {busy ? <Spinner /> : <FiUpload aria-hidden="true" />} {busy ? 'Reading file' : 'Upload PDF or DOCX'}
    <input type="file" accept=".pdf,.docx" onChange={onChange} disabled={busy} className="sr-only" />
  </label>
);

const Placeholder = ({ children }) => <p className="grid min-h-60 place-items-center rounded-xl border border-dashed border-line p-8 text-center text-soft">{children}</p>;

export default function AIResumeStudio() {
  const [activeTab, setActiveTab] = useState('builder');

  // --- Builder State ---
  const [isParsing, setIsParsing] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  
  // Form State
  const [personal, setPersonal] = useState({ name: '', email: '', phone: '', location: '' });
  const [education, setEducation] = useState('');
  const [experience, setExperience] = useState('');
  const [skills, setSkills] = useState('');
  const [projects, setProjects] = useState('');

  // Generated Resume
  const [generatedMarkdown, setGeneratedMarkdown] = useState('');
  const printRef = useRef(null);

  // --- ATS State ---
  const [atsResumeText, setAtsResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [atsResult, setAtsResult] = useState(null);
  
  // Improver State
  const [isImproving, setIsImproving] = useState(false);
  const [improvementResult, setImprovementResult] = useState(null);

  // --- Cover Letter State ---
  const [clJobTitle, setClJobTitle] = useState('');
  const [clCompany, setClCompany] = useState('');
  const [clJobDesc, setClJobDesc] = useState('');
  const [clResumeText, setClResumeText] = useState('');
  const [isGeneratingCl, setIsGeneratingCl] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');

  // --- Handlers ---

  const handleFileUpload = async (e, target) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setIsParsing(true);
    const formData = new FormData();
    formData.append('resume', file);

    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/resume-parse`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const { parsed, rawText } = res.data;
      toast.success('Resume read');

      if (target === 'builder') {
        // Auto-fill form
        if (parsed.personal) setPersonal((prev) => ({ ...prev, ...parsed.personal }));
        if (parsed.education) setEducation(JSON.stringify(parsed.education, null, 2));
        if (parsed.experience) setExperience(JSON.stringify(parsed.experience, null, 2));
        if (parsed.projects) setProjects(JSON.stringify(parsed.projects, null, 2));
        if (parsed.skills) setSkills(parsed.skills.join(', '));
      } else if (target === 'ats') {
        setAtsResumeText(rawText);
      }
      
      // Auto-fill Cover Letter too
      setClResumeText(rawText);
      
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || "That file couldn't be read. Try another PDF or DOCX.");
    } finally {
      setIsParsing(false);
      e.target.value = null; // reset input
    }
  };

  const handleBuildResume = async () => {
    setIsBuilding(true);
    try {
      const resumeData = { personal, education, experience, projects, skills };
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/resume-build`, { resumeData });
      setGeneratedMarkdown(res.data.markdown);
      toast.success('Resume ready');
    } catch {
      toast.error("The resume wasn't generated. Please try again.");
    } finally {
      setIsBuilding(false);
    }
  };

  const handleDownloadPDF = () => {
    const element = printRef.current;
    if (!element) return;
    
    const clone = element.cloneNode(true);
    clone.id = 'print-clone';
    
    const style = document.createElement('style');
    style.innerHTML = `
      @media screen {
        #print-clone { display: none; }
      }
      @media print {
        #root { display: none !important; }
        body, html { background: white !important; height: auto !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
        #print-clone { display: block !important; position: relative; width: 100%; margin: 0; padding: 0; }
        @page { margin: 0.5in; }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(clone);
    
    window.print();
    
    setTimeout(() => {
      document.body.removeChild(clone);
      document.head.removeChild(style);
    }, 100);
  };

  const handleATSAnalyze = async () => {
    if (!atsResumeText || !jobDescription) return toast.error("Add your resume and the job description first.");
    setIsAnalyzing(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/ats-analyze`, {
        resumeText: atsResumeText, jobDescription
      });
      setAtsResult(res.data);
    } catch {
      toast.error("The check didn't finish. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImproveResume = async () => {
    if (!atsResumeText) return toast.error("Add your resume text first.");
    setIsImproving(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/resume-improve`, {
        resumeText: atsResumeText
      });
      setImprovementResult(res.data);
    } catch {
      toast.error("We couldn't suggest changes just now. Please try again.");
    } finally {
      setIsImproving(false);
    }
  };

  const handleGenerateCL = async () => {
    if (!clResumeText || !clJobTitle || !clCompany || !clJobDesc) return toast.error("Fill in every field first.");
    setIsGeneratingCl(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/ai/cover-letter`, {
        resumeText: clResumeText, jobTitle: clJobTitle, company: clCompany, jobDescription: clJobDesc
      });
      setCoverLetter(res.data.coverLetter);
    } catch {
      toast.error("The cover letter wasn't written. Please try again.");
    } finally {
      setIsGeneratingCl(false);
    }
  };

  const bindPersonal = (key) => ({ value: personal[key] || '', onChange: (e) => setPersonal({ ...personal, [key]: e.target.value }) });

  return (
    <div className="page">
      <PageHeader title="Resume studio" sub="Build a resume, check it against a job description, and write a matching cover letter." />

      <div role="tablist" aria-label="Resume tools" className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)} className={`min-h-12 shrink-0 border-b-3 px-3 font-semibold transition-colors sm:px-4 ${activeTab === id ? 'border-mark text-ink' : 'border-transparent text-soft hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
          <form onSubmit={(e) => { e.preventDefault(); handleBuildResume(); }} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">Your details</h2>
              <UploadButton busy={isParsing} onChange={(e) => handleFileUpload(e, 'builder')} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" autoComplete="name" {...bindPersonal('name')} />
              <Field label="Email" type="email" autoComplete="email" {...bindPersonal('email')} />
              <Field label="Phone" type="tel" autoComplete="tel" {...bindPersonal('phone')} />
              <Field label="Location" {...bindPersonal('location')} />
            </div>
            <Field label="Experience" as="textarea" rows={6} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Role, company, dates, and what you did" />
            <Field label="Education" as="textarea" rows={3} value={education} onChange={(e) => setEducation(e.target.value)} />
            <Field label="Projects" as="textarea" rows={3} value={projects} onChange={(e) => setProjects(e.target.value)} />
            <Field label="Skills" as="textarea" rows={2} hint="Separate skills with commas." value={skills} onChange={(e) => setSkills(e.target.value)} />
            <button disabled={isBuilding} className="btn btn-primary w-full">{isBuilding && <Spinner />} {isBuilding ? 'Building resume' : 'Build resume'}</button>
          </form>

          <section className="lg:sticky lg:top-20">
            <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">Preview</h2>
              {generatedMarkdown && <button onClick={handleDownloadPDF} className="btn btn-mark"><FiPrinter aria-hidden="true" /> Save as PDF</button>}
            </div>
            {generatedMarkdown ? (
              <div className="overflow-y-auto rounded-xl border border-line bg-white p-6 sm:p-8 lg:max-h-[calc(100dvh-11rem)]">
                <div ref={printRef} className="prose prose-sm max-w-none text-[#16181a]"><ReactMarkdown>{generatedMarkdown}</ReactMarkdown></div>
              </div>
            ) : <Placeholder>Your resume appears here once it&apos;s built.</Placeholder>}
          </section>
        </div>
      )}

      {activeTab === 'ats' && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Field label="Your resume" as="textarea" rows={11} value={atsResumeText} onChange={(e) => setAtsResumeText(e.target.value)} placeholder="Paste your resume, or upload a file below" />
            <Field label="Job description" as="textarea" rows={11} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Paste the description of the job you want" />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={handleATSAnalyze} disabled={isAnalyzing} className="btn btn-primary">{isAnalyzing && <Spinner />} Check the match</button>
            <button onClick={handleImproveResume} disabled={isImproving} className="btn btn-quiet">{isImproving && <Spinner />} Suggest better wording</button>
            <UploadButton busy={isParsing} onChange={(e) => handleFileUpload(e, 'ats')} />
          </div>

          <div aria-live="polite">
            {atsResult && (
              <section className="card mt-10 grid gap-8 p-6 md:grid-cols-[auto_1fr_1.4fr]">
                <div>
                  <h2 className="text-lg">Match</h2>
                  <div className="mt-2"><Score value={atsResult.matchScore} /></div>
                </div>
                <div>
                  <h2 className="text-lg">Missing keywords</h2>
                  <p className="mt-3 flex flex-wrap gap-1.5">{atsResult.missingKeywords?.length ? atsResult.missingKeywords.map((kw) => <span key={kw} className="tag">{kw}</span>) : 'None found'}</p>
                </div>
                <div>
                  <h2 className="text-lg">What to change</h2>
                  <ul className="mt-2 list-disc space-y-2 pl-5">{atsResult.improvementSuggestions?.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
              </section>
            )}
            {improvementResult && (
              <section className="mt-10">
                <h2 className="text-2xl">Suggested wording</h2>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {improvementResult.suggestions?.map((s, i) => (
                    <li key={i} className="grid gap-2 py-5 md:grid-cols-2 md:gap-8">
                      <p className="text-soft"><del>{s.original}</del></p>
                      <div><p className="font-semibold">{s.improved}</p><p className="mt-1.5 text-sm text-soft">{s.reason}</p></div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}

      {activeTab === 'coverletter' && (
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
          <form onSubmit={(e) => { e.preventDefault(); handleGenerateCL(); }} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Job title" value={clJobTitle} onChange={(e) => setClJobTitle(e.target.value)} />
              <Field label="Company" value={clCompany} onChange={(e) => setClCompany(e.target.value)} />
            </div>
            <Field label="Job description" as="textarea" rows={6} value={clJobDesc} onChange={(e) => setClJobDesc(e.target.value)} />
            <Field label="Your resume" as="textarea" rows={6} value={clResumeText} onChange={(e) => setClResumeText(e.target.value)} placeholder="Paste your resume, or upload a file" />
            <div className="flex flex-wrap gap-2">
              <button disabled={isGeneratingCl} className="btn btn-primary">{isGeneratingCl && <Spinner />} Write cover letter</button>
              <UploadButton busy={isParsing} onChange={(e) => handleFileUpload(e, 'coverletter')} />
            </div>
          </form>
          {coverLetter ? (
            <section className="card p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-xl">Your cover letter</h2>
                <button onClick={() => navigator.clipboard.writeText(coverLetter).then(() => toast.success('Copied'))} className="btn btn-quiet"><FiCopy aria-hidden="true" /> Copy</button>
              </div>
              <p className="max-w-[70ch] whitespace-pre-wrap leading-relaxed">{coverLetter}</p>
            </section>
          ) : <Placeholder>Your cover letter appears here.</Placeholder>}
        </div>
      )}
    </div>
  );
}

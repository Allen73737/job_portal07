import { useEffect, useMemo, useRef, useState } from 'react';
import { FiDownload, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { ErrorNote, Modal, Working } from '../ui';

const isDocx = (b) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

function DocxView({ bytes }) {
  const ref = useRef(null);
  const [state, setState] = useState('loading');
  useEffect(() => {
    let live = true;
    // Loaded only when someone opens a Word file.
    import('docx-preview')
      .then((docx) => live && docx.renderAsync(bytes, ref.current, null, { className: 'docx', inWrapper: true, breakPages: true, experimental: true }))
      .then(() => live && setState('ready'))
      .catch((err) => { console.error('DOCX preview error:', err); if (live) setState('failed'); });
    return () => { live = false; };
  }, [bytes]);
  return (
    <>
      {state === 'loading' && <Working>Opening document</Working>}
      {state === 'failed' && <ErrorNote>This Word file can&apos;t be previewed.</ErrorNote>}
      <div ref={ref} className="overflow-x-auto" />
    </>
  );
}

function PdfView({ bytes, title }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const next = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [bytes]);
  return url && (
    <div className="flex h-full min-h-[65dvh] flex-col gap-3">
      <iframe src={url} title={title} className="w-full flex-1 rounded-lg border border-line bg-white" />
      <a href={url} target="_blank" rel="noopener noreferrer" className="link self-start text-sm">Open in a new tab</a>
    </div>
  );
}

export default function ResumeModal({ open, onClose, resumeData, resumeFileName, onDownload }) {
  const [full, setFull] = useState(false);
  const bytes = useMemo(() => {
    if (!open || !resumeData) return null;
    return resumeData instanceof Uint8Array ? resumeData : new Uint8Array(resumeData.data || resumeData);
  }, [open, resumeData]);

  return (
    <Modal open={open && !!bytes} onClose={onClose} title={resumeFileName || 'Resume'} size={full ? 'full' : 'lg'} actions={<>
      {onDownload && <button onClick={onDownload} className="btn-icon" aria-label="Download resume"><FiDownload size={18} /></button>}
      <button onClick={() => setFull(!full)} className="btn-icon max-sm:hidden" aria-label={full ? 'Exit full screen' : 'Full screen'}>{full ? <FiMinimize2 size={18} /> : <FiMaximize2 size={18} />}</button>
    </>}>
      {bytes && (isDocx(bytes) ? <DocxView bytes={bytes} /> : <PdfView bytes={bytes} title={resumeFileName || 'Resume'} />)}
    </Modal>
  );
}

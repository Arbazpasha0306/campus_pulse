import { useEffect, useState } from 'react';
import { FileText, UploadCloud } from 'lucide-react';
import { extractPagesFromFile } from '../../utils/pdfExtractor';
import Button from '../Button';
import Modal from '../Modal';

const CATEGORY_OPTIONS = [
  { value: 'academic_rules', label: 'Academic Rules' },
  { value: 'fees', label: 'Fees & Finance' },
  { value: 'hostel', label: 'Hostel & Mess' },
  { value: 'exam_policy', label: 'Exam Policy' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'placement_policy', label: 'Placement Policy' },
  { value: 'other', label: 'Other Circular' },
];

export default function DocumentUploadModal({
  isOpen,
  onClose,
  departments = [],
  onSubmit,
}) {
  const [inputMode, setInputMode] = useState('file'); // 'file' | 'paste'
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('academic_rules');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('active');
  const [rawText, setRawText] = useState('');

  const [extracted, setExtracted] = useState(null); // { fileName, pages, totalPages }
  const [extractProgress, setExtractProgress] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setTitle('');
      setCategory('academic_rules');
      setAcademicYear('2026-27');
      setDepartmentId('');
      setStatus('active');
      setRawText('');
      setExtracted(null);
      setExtractProgress(null);
      setExtracting(false);
      setInputMode('file');
    }
  }, [isOpen]);

  const handleFileChange = async (file) => {
    if (!file) return;
    setError('');
    setExtracting(true);
    setExtractProgress({ currentPage: 0, totalPages: 1 });
    try {
      const result = await extractPagesFromFile(file, (prog) => setExtractProgress(prog));
      if (!result.pages || result.pages.length === 0) {
        setError('No readable text found in this document (scanned image PDFs need OCR first).');
        setExtracted(null);
      } else {
        setExtracted(result);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.(pdf|txt|md)$/i, '').replace(/[_-]+/g, ' '));
        }
      }
    } catch (err) {
      setError(err?.message || 'Failed to read document');
      setExtracted(null);
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      title: title.trim(),
      category,
      academic_year: academicYear.trim() || '2026-27',
      department_id: departmentId || null,
      status,
    };

    if (inputMode === 'file') {
      if (!extracted?.pages?.length) {
        setError('Upload and extract a .pdf, .txt, or .md file first (or switch to Paste Text).');
        return;
      }
      payload.file_name = extracted.fileName;
      payload.pages = extracted.pages;
    } else {
      if (!rawText.trim()) {
        setError('Paste policy text before indexing.');
        return;
      }
      payload.rawText = rawText.trim();
    }

    setSaving(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const detailMsg =
        details && typeof details === 'object' ? Object.values(details).join(', ') : '';
      setError(detailMsg || err?.response?.data?.error?.message || 'Failed to upload document');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload & Index Policy Document"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setInputMode('file')}
            className={`flex-1 rounded-lg py-2 transition ${
              inputMode === 'file'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload PDF / TXT / MD
          </button>
          <button
            type="button"
            onClick={() => setInputMode('paste')}
            className={`flex-1 rounded-lg py-2 transition ${
              inputMode === 'paste'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paste Policy Text
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {inputMode === 'file' ? (
          <label
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-blue-400 hover:bg-blue-50/30"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              className="hidden"
            />
            <UploadCloud className="mb-2 h-8 w-8 text-blue-600" />
            {extracting ? (
              <p className="text-xs font-semibold text-blue-700">
                Extracting page {extractProgress?.currentPage || 1} of{' '}
                {extractProgress?.totalPages || 1}...
              </p>
            ) : extracted ? (
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <FileText className="h-4 w-4" />
                  {extracted.fileName}
                </p>
                <p className="text-[11px] text-slate-600">
                  Extracted {extracted.pages.length} readable page(s) of {extracted.totalPages}
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-slate-800">
                  Drop a PDF / TXT / MD circular here or click to browse
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  PDF pages are extracted securely in your browser with page-level citations
                </p>
              </>
            )}
          </label>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Policy / Circular Content *
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste official college circular, handbook section, or exam rule text..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Document Title *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Examination Rules & Revaluation Policy 2026-27"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Academic Year *
            </label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026-27"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Department Scope
            </label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="">Campus-wide (All Branches)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="active">Active (Indexed for Q&amp;A)</option>
              <option value="archived">Archived (Excluded from Q&amp;A)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving || extracting}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || extracting}>
            {saving ? 'Indexing...' : 'Index Document'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

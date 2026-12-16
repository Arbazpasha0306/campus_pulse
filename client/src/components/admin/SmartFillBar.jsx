import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, UploadCloud } from 'lucide-react';
import adminService from '../../services/adminService';
import { extractPagesFromFile } from '../../utils/pdfExtractor';
import Button from '../Button';

export default function SmartFillBar({ preferredModuleType, onExtracted }) {
  const [expanded, setExpanded] = useState(false);
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setInfo('Extracting text from document...');
    try {
      const result = await extractPagesFromFile(file);
      const joined = (result.pages || []).map((p) => p.text).join('\n\n');
      if (!joined) {
        setError('No readable text found in file.');
        setInfo('');
      } else {
        setRawText(joined);
        setInfo(`Loaded ${result.pages.length} page(s) from ${result.fileName}. Click Auto-Fill.`);
      }
    } catch (err) {
      setError(err?.message || 'Failed to read file');
      setInfo('');
    }
  };

  const handleParse = async () => {
    if (rawText.trim().length < 20) {
      setError('Paste at least 20 characters of circular text first.');
      return;
    }
    setParsing(true);
    setError('');
    setInfo('');
    try {
      const parsed = await adminService.parseNotice({
        rawText: rawText.trim(),
        preferredModuleType,
      });
      onExtracted?.(parsed);
      setInfo(
        `Auto-filled via ${parsed.mode === 'gemini' ? 'Gemini AI' : 'Local Parser'}${
          parsed.warnings?.length ? ` (${parsed.warnings.join('; ')})` : ''
        }. Review fields below before submitting.`
      );
      setExpanded(false);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to parse circular');
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-left text-xs font-bold text-blue-800"
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" />
          Smart Fill from Circular / PDF
        </span>
        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {info && !expanded && (
        <p className="mt-1.5 text-[11px] font-medium text-emerald-700">{info}</p>
      )}

      {expanded && (
        <div className="mt-3 space-y-2.5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs text-blue-700">
              {info}
            </div>
          )}

          <textarea
            rows={3}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste messy circular / WhatsApp / email notice text here..."
            className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
              Load .pdf / .txt
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={(e) => handleFile(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <Button type="button" size="sm" onClick={handleParse} disabled={parsing}>
              {parsing ? 'Extracting...' : 'Auto-Fill Form'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

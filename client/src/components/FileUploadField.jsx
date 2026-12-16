import { useRef, useState } from 'react';
import { Paperclip, Trash2, UploadCloud } from 'lucide-react';
import { filesApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatBytes, getErrorMessage } from '../utils/format';

export default function FileUploadField({
  label = 'File Attachment',
  category = 'attachment',
  accept = 'image/*,.pdf,.doc,.docx,.txt',
  value = null,
  fileMeta = null,
  isPublic = false,
  onChange,
}) {
  const [uploading, setUploading] = useState(false);
  const [meta, setMeta] = useState(fileMeta);
  const inputRef = useRef(null);
  const toast = useToast();

  const handleSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const res = await filesApi.upload(file, category, isPublic);
      setMeta(res.file);
      onChange(res.file.id, res.file);
      toast.success('File uploaded to R2 storage');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload file'));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleClear = () => {
    setMeta(null);
    onChange(null, null);
  };

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleSelect}
        className="hidden"
      />

      {value ? (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/50 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Paperclip className="h-4 w-4 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">
                {meta?.original_name || `Uploaded file (${value.slice(0, 8)}...)`}
              </p>
              {meta?.size_bytes && (
                <p className="text-xs text-slate-500">{formatBytes(meta.size_bytes)}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-rose-600"
            title="Remove file"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-700 disabled:opacity-60"
        >
          <UploadCloud className="h-4 w-4" />
          {uploading ? 'Uploading to Cloudflare R2...' : 'Choose file to upload (max 10 MB)'}
        </button>
      )}
    </div>
  );
}

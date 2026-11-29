'use client';

import { useRef, useState } from 'react';
import { MAX_PDF_SIZE_BYTES } from '@/lib/constants';

interface CvUploadZoneProps {
  /** Seçilen PDF dosyası */
  file: File | null;
  /** Dosya seçildiğinde veya kaldırıldığında tetiklenir */
  onFileChange: (file: File | null) => void;
  /** Analiz çalışırken etkileşimi devre dışı bırakır */
  disabled?: boolean;
}

/** Bayt değerini okunabilir KB/MB metnine çevirir */
function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Sürükle-bırak ve dosya seçici destekli PDF CV yükleme alanı */
export function CvUploadZone({ file, onFileChange, disabled }: CvUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);

  /** İstemci tarafı PDF uzantı ve 5 MB boyut ön kontrolü */
  function handleCandidateFile(candidate: File | null | undefined) {
    if (!candidate) return;

    const isPdf =
      candidate.type === 'application/pdf' ||
      candidate.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      setWarning('Yalnızca .pdf uzantılı dosyalar yüklenebilir.');
      return;
    }

    if (candidate.size === 0) {
      setWarning('Seçilen PDF dosyası boş görünüyor.');
      return;
    }

    if (candidate.size > MAX_PDF_SIZE_BYTES) {
      setWarning('PDF dosyası 5 MB sınırını aşıyor.');
      return;
    }

    setWarning(null);
    onFileChange(candidate);
  }

  function clearFile() {
    setWarning(null);
    onFileChange(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          CV Dosyası (PDF)
        </label>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          Maksimum 5 MB
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        disabled={disabled}
        onChange={(event) => {
          handleCandidateFile(event.target.files?.[0]);
          event.target.value = '';
        }}
        className="sr-only"
        aria-label="PDF CV dosyası seç"
      />

      {file ? (
        <div className="flex min-h-[140px] flex-col justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 sm:min-h-[188px] dark:border-indigo-500/30 dark:bg-indigo-950/20">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {file.name}
              </p>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {formatFileSize(file.size)} · Analiz için hazır
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-indigo-200/70 pt-3 dark:border-indigo-500/20">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="min-h-[36px] text-xs font-medium text-indigo-700 hover:text-indigo-800 disabled:opacity-50 dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              Farklı PDF seç
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={clearFile}
              className="min-h-[36px] rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Kaldır
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!disabled) {
              handleCandidateFile(event.dataTransfer.files?.[0]);
            }
          }}
          className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[188px] sm:p-6 ${
            dragging
              ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
              : 'border-zinc-300 bg-zinc-50/70 hover:border-indigo-400 hover:bg-zinc-100/70 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-indigo-500/60 dark:hover:bg-zinc-900'
          }`}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
            <svg
              className="h-5 w-5 text-indigo-600 dark:text-indigo-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            PDF dosyanızı buraya sürükleyin veya seçin
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Metin tabanlı özgeçmişler (taranmış görsel hariç)
          </p>
        </button>
      )}

      {warning && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {warning}
        </p>
      )}
    </div>
  );
}

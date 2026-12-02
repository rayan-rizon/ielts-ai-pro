import { FileCheck2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export default function VerifiedImportButton({ disabled, onFile }) {
  return (
    <label
      className={cn(
        'inline-flex h-8 cursor-pointer items-center rounded-md border border-[#e4e2f0] dark:border-white/[0.07] px-3 text-xs font-medium transition-colors hover:bg-[#5a63df]/[0.06] focus-within:ring-2 focus-within:ring-[#5a63df]',
        disabled && 'pointer-events-none opacity-50'
      )}
    >
      <input
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Import verified test (JSON)"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
      <FileCheck2 className="h-3.5 w-3.5 mr-1.5" />
      Import verified test
    </label>
  );
}

import { ArrowLeft, Eye, Loader2, Save, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MUTED } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import VerifiedImportButton from './VerifiedImportButton';

const PRIMARY = 'bg-[#5a63df] hover:bg-[#4d56cb] text-white shadow-none';
const ROW = 'flex flex-wrap items-center justify-between gap-2';

// Review step: back to the source, student preview, or save as an inactive draft.
export function ReviewFooter({ busy, incomplete, validationError, onBack, onPreview, onSave }) {
  const saving = busy === 'saving';
  return (
    <>
      <div className={ROW}>
        <span className={cn(MUTED, 'text-[11px]')}>
          Saved drafts need publishing in Test Management.
        </span>
      </div>
      <div className={ROW}>
        <Button variant="ghost" size="sm" disabled={!!busy} onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
          Back to source
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!!busy || !!validationError}
            onClick={onPreview}
          >
            <Eye className="w-3.5 h-3.5 mr-1.5" />
            Student preview
          </Button>
          <Button
            size="sm"
            disabled={!!busy || incomplete || !!validationError}
            onClick={onSave}
            className={PRIMARY}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5 mr-1.5" />
            )}
            Save inactive draft
          </Button>
        </div>
      </div>
    </>
  );
}

// Source step: import a verified bundle, or generate from pasted material.
export function SourceFooter({ ready, busy, locked, onImport, onGenerate }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-medium">
          {ready
            ? 'All material ready to review'
            : 'Add passages and questions · answer key is optional'}
        </p>
        <p className={cn(MUTED, 'text-[10px] mt-0.5')}>
          AI explanations included · review before saving
        </p>
      </div>
      <div className="flex items-center gap-2">
        <VerifiedImportButton disabled={locked} onFile={onImport} />
        <Button size="sm" disabled={locked} onClick={onGenerate} className={PRIMARY}>
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
          )}
          <span aria-label="Generate test and explanations">
            {busy ? 'Generating…' : 'Generate test and explanations'}
          </span>
        </Button>
      </div>
    </div>
  );
}

import React from 'react';
import { Building2, ImageUp } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED } from '@/features/dashboard/components/primitives';
import InstitutionBrand from '../InstitutionBrand';

const BUTTON =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#5a63df] focus-visible:outline-none';

function LogoTile({ url }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#e4e2f0] bg-white p-2 dark:border-white/10">
      {url ? (
        <img src={url} alt="" className="max-h-full max-w-full object-contain" />
      ) : (
        <Building2 className="h-6 w-6 text-[#5a63df]" aria-hidden="true" />
      )}
    </span>
  );
}

export function LogoEditor({ institution, form }) {
  const { logoUrl, hasLogo, file, error, locked, pickLogo, removeLogo } = form;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <LogoTile url={logoUrl} />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <label
              className={cn(
                BUTTON,
                'border-[#5a63df] bg-[#5a63df] text-white hover:bg-[#4d55c7]',
                locked && 'pointer-events-none opacity-60'
              )}
            >
              <ImageUp className="h-4 w-4" aria-hidden="true" />
              {hasLogo ? 'Replace logo' : 'Upload logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Institution logo"
                disabled={locked}
                onChange={pickLogo}
                className="sr-only"
              />
            </label>
            {hasLogo && (
              <button
                type="button"
                disabled={locked}
                onClick={removeLogo}
                className={cn(
                  BUTTON,
                  'border-[#e4e2f0] bg-white text-slate-700 hover:border-[rgb(var(--signal-fault)/0.4)] hover:text-[rgb(var(--signal-fault))] disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200'
                )}
              >
                Remove logo
              </button>
            )}
          </div>
          <p className={cn(MUTED, 'text-xs wrap-anywhere')}>
            {file ? file.name : 'PNG, JPG or WebP, up to 2 MB.'}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs text-[rgb(var(--signal-fault))]">
          {error}
        </p>
      )}
      <div>
        <p className="mb-2 text-xs font-semibold text-muted-foreground">How students see it</p>
        <div className="max-w-64 rounded-xl border border-[#e4e2f0] bg-[#f7f7fb] p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
          <InstitutionBrand
            variant="sidebar"
            institution={{ name: institution.name, logo_url: logoUrl }}
          />
        </div>
      </div>
    </div>
  );
}

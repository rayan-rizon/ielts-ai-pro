import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, PANEL } from '@/features/dashboard/components/primitives';
import { LogoEditor } from '../settings/LogoEditor';
import { ReadOnlyRow, SettingsField, SettingsSection } from '../settings/SettingsParts';
import { useSettingsForm } from '../settings/useSettingsForm';

function DetailsFields({ institution }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SettingsField
        id="settings-name"
        label="Institution name"
        name="name"
        required
        defaultValue={institution.name}
        className="sm:col-span-2"
      />
      <SettingsField
        id="settings-email"
        label="Contact email"
        name="contact_email"
        type="email"
        defaultValue={institution.contact_email || ''}
      />
      <SettingsField
        id="settings-phone"
        label="Contact phone"
        optional
        name="contact_phone"
        type="tel"
        defaultValue={institution.contact_phone || ''}
      />
    </div>
  );
}

function SaveBar({ form }) {
  const { dirty, saving, error, locked, discard } = form;
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#eceafa] bg-[#fafafd] px-5 py-3.5 sm:px-6 dark:border-white/[0.07] dark:bg-white/[0.02]">
      <p className={cn(MUTED, 'me-auto text-xs')}>
        {dirty ? 'You have unsaved changes.' : 'All changes saved.'}
      </p>
      {dirty && (
        <button
          type="button"
          disabled={locked}
          onClick={discard}
          className="h-9 rounded-lg px-3 text-[13px] font-semibold text-slate-600 transition-colors hover:bg-[#f1f0fa] hover:text-foreground disabled:opacity-50 dark:text-slate-300 dark:hover:bg-white/5"
        >
          Discard
        </button>
      )}
      <button
        type="submit"
        disabled={!dirty || locked || Boolean(error)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#5a63df] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#4d55c7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  );
}

export function SettingsTab({ institution, act, busy }) {
  const form = useSettingsForm({ institution, act, busy });
  return (
    <form
      key={institution.updated_at}
      onSubmit={form.submit}
      onChange={form.markDirty}
      className={cn(PANEL, 'overflow-hidden')}
    >
      <fieldset
        disabled={form.locked}
        className="divide-y divide-[#eceafa] dark:divide-white/[0.07]"
      >
        <SettingsSection
          id="settings-details"
          title="Institution details"
          note="Shown to your students and on your receipts."
        >
          <DetailsFields institution={institution} />
        </SettingsSection>
        <SettingsSection
          id="settings-logo"
          title="Logo"
          note="Appears in your students' sidebar, next to IELTS AI Pro."
        >
          <LogoEditor institution={institution} form={form} />
        </SettingsSection>
        <SettingsSection
          id="settings-account"
          title="Account"
          note="To change these, email support@ieltsai.pro."
        >
          <dl className="max-w-lg divide-y divide-[#eceafa] dark:divide-white/[0.07]">
            <ReadOnlyRow label="Owner">{institution.owner_email}</ReadOnlyRow>
            <ReadOnlyRow label="Billing currency" mono>
              {institution.currency}
            </ReadOnlyRow>
          </dl>
        </SettingsSection>
      </fieldset>
      <SaveBar form={form} />
    </form>
  );
}

export default SettingsTab;

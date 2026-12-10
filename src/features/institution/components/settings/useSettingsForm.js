import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  removeInstitutionLogo,
  uploadInstitutionLogo,
  validateInstitutionLogo,
} from '../../services/branding';

function useObjectUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

const chosenLogo = (institution, uploaded, removed) =>
  uploaded || (removed ? '' : institution.logo_url || '');

async function dropLogo(institution, url) {
  if (url) await removeInstitutionLogo(institution.id, url);
}

// Uploads a new logo, saves the details, and cleans up whichever logo file is no longer used.
async function saveDetails({ institution, act, fields, file, removed }) {
  const uploaded = file ? await uploadInstitutionLogo(institution.id, file) : undefined;
  const logo = chosenLogo(institution, uploaded, removed);
  let result;
  try {
    result = await act('update', { ...fields, logo_url: logo });
  } catch (err) {
    result = null;
    toast.error(err.message);
  }
  if (result === null) {
    await dropLogo(institution, uploaded);
    return false;
  }
  if (institution.logo_url !== logo) await dropLogo(institution, institution.logo_url);
  return true;
}

async function trySave(args) {
  try {
    return await saveDetails(args);
  } catch (err) {
    toast.error(err.message);
    return false;
  }
}

// Draft state for the settings form: the picked logo, removal, unsaved edits and saving.
export function useSettingsForm({ institution, act, busy }) {
  const [file, setFile] = useState(null);
  const [removed, setRemoved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const preview = useObjectUrl(file);

  const reset = () => {
    setFile(null);
    setRemoved(false);
    setError('');
    setDirty(false);
  };

  const pickLogo = (e) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected) return;
    try {
      validateInstitutionLogo(selected);
      setFile(selected);
      setRemoved(false);
      setError('');
      setDirty(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeLogo = () => {
    setFile(null);
    setRemoved(true);
    setError('');
    setDirty(true);
  };

  const canSave = !(busy || saving || error);
  const submit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    const saved = await trySave({ institution, act, fields, file, removed });
    setSaving(false);
    if (saved) reset();
  };

  const discard = (e) => {
    e.currentTarget.form?.reset();
    reset();
  };

  const logoUrl = preview || (removed ? '' : institution.logo_url || '');
  const hasLogo = Boolean(file || (!removed && institution.logo_url));
  return {
    file,
    logoUrl,
    hasLogo,
    dirty,
    saving,
    error,
    locked: busy || saving,
    markDirty: () => setDirty(true),
    pickLogo,
    removeLogo,
    submit,
    discard,
  };
}

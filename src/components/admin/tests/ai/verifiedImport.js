import { readVerifiedBundle } from '../../../../../supabase/functions/_shared/verifiedMockBundle';

export const VERIFIED_MODEL_LABEL = 'Verified bundle · no model call';

// A bundle from the ielts-mock-author gate is already verified, blind-solved and reviewed.
// Open it with the same validators the model path uses (they only fill empty defaults).
export function openVerifiedBundle({ text, testType, input, validateDraft, validateInput }) {
  const { draft, input: fields } = readVerifiedBundle(text, { testType });
  const nextInput = { ...input, ...fields, images: [] };
  return { input: nextInput, draft: validateDraft(draft, validateInput(nextInput)) };
}

// File-input handler: open the bundle, then hand the result (or the reason it was refused) back.
export function verifiedImporter({
  testType,
  input,
  validateDraft,
  validateInput,
  onOpen,
  onError,
}) {
  return (file) =>
    file
      .text()
      .then((text) => openVerifiedBundle({ text, testType, input, validateDraft, validateInput }))
      .then(onOpen, (err) => onError(err.message));
}

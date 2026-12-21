export type SubmissionKind = 'note' | 'song';

export interface SubmissionFormValues {
  message: string;
  songTitle: string;
  artist: string;
  link: string;
  website: string;
}

export interface SubmissionPayload {
  kind: SubmissionKind;
  message: string;
  songTitle: string;
  artist: string;
  link: string;
  website: string;
}

export interface SubmissionFieldErrors {
  message?: string;
  songTitle?: string;
  artist?: string;
  link?: string;
}

export interface SubmissionResponse {
  ok: boolean;
  delivered?: boolean;
  error?: string;
}

export const SUBMISSION_LIMITS = {
  noteMin: 2,
  noteMax: 280,
  songTitleMax: 120,
  artistMax: 100,
  linkMax: 240,
  songMessageMax: 200,
} as const;

export const INITIAL_FORM_VALUES: SubmissionFormValues = {
  message: '',
  songTitle: '',
  artist: '',
  link: '',
  website: '',
};

export function isValidHttpsLink(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function validateSubmission(
  kind: SubmissionKind,
  values: SubmissionFormValues,
): SubmissionFieldErrors {
  const errors: SubmissionFieldErrors = {};

  if (kind === 'note') {
    const msg = values.message.trim();
    if (msg.length === 0) {
      errors.message = 'write a note before sending';
    } else if (msg.length < SUBMISSION_LIMITS.noteMin) {
      errors.message = `note must be at least ${SUBMISSION_LIMITS.noteMin} characters`;
    } else if (msg.length > SUBMISSION_LIMITS.noteMax) {
      errors.message = `note must be ${SUBMISSION_LIMITS.noteMax} characters or fewer`;
    }
    return errors;
  }

  const title = values.songTitle.trim();
  if (title.length === 0) {
    errors.songTitle = 'song title is required';
  } else if (title.length > SUBMISSION_LIMITS.songTitleMax) {
    errors.songTitle = `song title must be ${SUBMISSION_LIMITS.songTitleMax} characters or fewer`;
  }

  const artist = values.artist.trim();
  if (artist.length === 0) {
    errors.artist = 'artist is required';
  } else if (artist.length > SUBMISSION_LIMITS.artistMax) {
    errors.artist = `artist must be ${SUBMISSION_LIMITS.artistMax} characters or fewer`;
  }

  const link = values.link.trim();
  if (link.length > 0) {
    if (link.length > SUBMISSION_LIMITS.linkMax) {
      errors.link = `link must be ${SUBMISSION_LIMITS.linkMax} characters or fewer`;
    } else if (!isValidHttpsLink(link)) {
      errors.link = 'link must start with https://';
    }
  }

  const message = values.message.trim();
  if (message.length > SUBMISSION_LIMITS.songMessageMax) {
    errors.message = `message must be ${SUBMISSION_LIMITS.songMessageMax} characters or fewer`;
  }

  return errors;
}

export function buildSubmissionPayload(
  kind: SubmissionKind,
  values: SubmissionFormValues,
): SubmissionPayload {
  if (kind === 'note') {
    return {
      kind: 'note',
      message: values.message.trim(),
      songTitle: '',
      artist: '',
      link: '',
      website: values.website.trim(),
    };
  }
  return {
    kind: 'song',
    message: values.message.trim(),
    songTitle: values.songTitle.trim(),
    artist: values.artist.trim(),
    link: values.link.trim(),
    website: values.website.trim(),
  };
}

export type SubmitOutcome =
  | { status: 'sent'; message: string }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

export async function postSubmission(
  apiUrl: string,
  payload: SubmissionPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<SubmitOutcome> {
  if (payload.website.length > 0) {
    return { status: 'sent', message: 'sent anonymously to Discord' };
  }

  let response: Response;
  try {
    response = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return { status: 'error', message: 'could not send, try again' };
  }

  let data: SubmissionResponse | null = null;
  try {
    data = (await response.json()) as SubmissionResponse;
  } catch {
    data = null;
  }

  if (!response.ok || !data || data.ok === false) {
    const serverError =
      data && typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error.trim()
        : 'could not send, try again';
    return { status: 'error', message: serverError };
  }

  if (data.delivered === false) {
    return { status: 'unavailable', message: 'notes are unavailable right now' };
  }

  return { status: 'sent', message: 'sent anonymously to Discord' };
}

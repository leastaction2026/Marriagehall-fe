const TOKEN_KEY = 'utsav_crm_token';
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(buildApiUrl(path), { ...options, headers });
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let errBody: { error?: string; message?: string; details?: unknown } = {};
    if (contentType.includes('application/json')) {
      errBody = await res.json().catch(() => ({}));
    }
    throw new ApiError(
      errBody.error || errBody.message || `Request failed (${res.status})`,
      res.status,
      errBody.details
    );
  }

  if (contentType.includes('application/json')) {
    return res.json() as Promise<T>;
  }
  return res.text() as unknown as Promise<T>;
}

export function buildAuthDownloadUrl(path: string): string {
  const url = buildApiUrl(path);
  const token = getStoredToken();
  const sep = url.includes('?') ? '&' : '?';
  return token ? `${url}${sep}token=${encodeURIComponent(token)}` : url;
}

export async function uploadImageFile(
  file: File
): Promise<{ url: string; publicId: string }> {
  const token = getStoredToken();
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(buildApiUrl('/api/uploads/image'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || 'Image upload failed', res.status);
  }
  return data;
}

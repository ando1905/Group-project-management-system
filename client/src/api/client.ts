const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'gpms_jwt_token';
const PROJECT_ID_KEY = 'gpms_active_project_id';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredProjectId(): string | null {
  return localStorage.getItem(PROJECT_ID_KEY);
}

export function setStoredProjectId(projectId: string | null): void {
  if (projectId) {
    localStorage.setItem(PROJECT_ID_KEY, projectId);
  } else {
    localStorage.removeItem(PROJECT_ID_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const projectId = getStoredProjectId();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (projectId && !headers.has('X-Project-Id')) {
    headers.set('X-Project-Id', projectId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setStoredToken(null);
    setStoredProjectId(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('gpms:unauthorized'));
    }
  }

  if (!res.ok) {
    let code = 'API_ERROR';
    let message = `Lỗi máy chủ (HTTP ${res.status})`;
    try {
      const data = (await res.json()) as {
        error?: { code?: string; message?: string };
      };
      if (data.error?.code) code = data.error.code;
      if (data.error?.message) message = data.error.message;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(res.status, code, message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/markdown;charset=utf-8'
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

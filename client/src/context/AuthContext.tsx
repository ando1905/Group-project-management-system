import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../api/client';
import type { ProjectConfig, UserSummary } from '../types';

interface AuthContextValue {
  user: UserSummary | null;
  users: UserSummary[];
  project: ProjectConfig | null;
  enableDemoMode: boolean;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    jobTitle?: string;
  }) => Promise<void>;
  loginDemoUser: (userId: string) => Promise<void>;
  logout: () => void;
  refreshProject: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [project, setProject] = useState<ProjectConfig | null>(null);
  const [enableDemoMode, setEnableDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadWorkspaceData = useCallback(async () => {
    const [meRes, usersRes, projRes] = await Promise.all([
      apiFetch<{ user: UserSummary }>('/api/auth/me'),
      apiFetch<UserSummary[]>('/api/users'),
      apiFetch<ProjectConfig>('/api/project'),
    ]);
    setUser(meRes.user);
    setUsers(usersRes);
    setProject(projRes);
  }, []);

  useEffect(() => {
    apiFetch<{ enableDemoMode: boolean }>('/api/auth/config')
      .then((cfg) => setEnableDemoMode(cfg.enableDemoMode))
      .catch(() => setEnableDemoMode(false));

    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    loadWorkspaceData()
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [loadWorkspaceData]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      setStoredToken(res.token);
      await loadWorkspaceData();
    },
    [loadWorkspaceData]
  );

  const registerWithEmail = useCallback(
    async (input: { name: string; email: string; password: string; jobTitle?: string }) => {
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(input),
        }
      );
      setStoredToken(res.token);
      await loadWorkspaceData();
    },
    [loadWorkspaceData]
  );

  const loginDemoUser = useCallback(
    async (userId: string) => {
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/demo-login',
        {
          method: 'POST',
          body: JSON.stringify({ userId }),
        }
      );
      setStoredToken(res.token);
      await loadWorkspaceData();
    },
    [loadWorkspaceData]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setProject(null);
  }, []);

  const refreshProject = useCallback(async () => {
    const projRes = await apiFetch<ProjectConfig>('/api/project');
    setProject(projRes);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        project,
        enableDemoMode,
        loading,
        loginWithEmail,
        registerWithEmail,
        loginDemoUser,
        logout,
        refreshProject,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

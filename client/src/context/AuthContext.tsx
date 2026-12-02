import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  apiFetch,
  getStoredProjectId,
  getStoredToken,
  setStoredProjectId,
  setStoredToken,
} from '../api/client';
import type { ProjectConfig, ProjectListItem, UserSummary } from '../types';

export const PENDING_JOIN_KEY = 'gpms_pending_join_code';

interface AuthContextValue {
  user: UserSummary | null;
  users: UserSummary[];
  project: ProjectConfig | null;
  projects: ProjectListItem[];
  enableDemoMode: boolean;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    jobTitle?: string;
  }) => Promise<boolean>;
  loginDemoUser: (userId: string) => Promise<void>;
  selectProject: (projectId: string) => Promise<void>;
  refreshProjects: () => Promise<ProjectListItem[]>;
  refreshProject: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearActiveProject: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [project, setProject] = useState<ProjectConfig | null>(null);
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [enableDemoMode, setEnableDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadProjectContext = useCallback(async (projectId: string) => {
    setStoredProjectId(projectId);
    const [meRes, usersRes, projRes] = await Promise.all([
      apiFetch<{ user: UserSummary }>('/api/auth/me'),
      apiFetch<UserSummary[]>('/api/users'),
      apiFetch<ProjectConfig>('/api/project'),
    ]);
    setUser(meRes.user);
    setUsers(usersRes);
    setProject(projRes);
  }, []);

  const refreshProjects = useCallback(async () => {
    // Call /api/projects without relying on X-Project-Id
    const list = await apiFetch<ProjectListItem[]>('/api/projects');
    setProjects(list);
    return list;
  }, []);

  const hydrateAfterAuth = useCallback(
    async (preferAutoSelectFirst = false): Promise<boolean> => {
      // Clear stale project header before loading user + project list
      const storedProjId = getStoredProjectId();
      setStoredProjectId(null);

      const meRes = await apiFetch<{ user: UserSummary }>('/api/auth/me');
      setUser(meRes.user);

      // Check if user came from /join/:code
      const pendingCode = sessionStorage.getItem(PENDING_JOIN_KEY);
      if (pendingCode) {
        sessionStorage.removeItem(PENDING_JOIN_KEY);
        try {
          const joined = await apiFetch<{ project: ProjectConfig }>('/api/projects/join', {
            method: 'POST',
            body: JSON.stringify({ inviteCodeOrLink: pendingCode }),
          });
          await refreshProjects();
          await loadProjectContext(joined.project.id);
          return true; // auto-joined -> navigate to /dashboard
        } catch {
          // fall through to projects hub
        }
      }

      const list = await refreshProjects();
      if (storedProjId && list.some((p) => p.id === storedProjId)) {
        await loadProjectContext(storedProjId);
        return false;
      }

      if (preferAutoSelectFirst && list.length > 0) {
        await loadProjectContext(list[0].id);
        return true;
      }

      setProject(null);
      setUsers([]);
      return false;
    },
    [loadProjectContext, refreshProjects]
  );

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setProject(null);
      setProjects([]);
      setUsers([]);
    };
    window.addEventListener('gpms:unauthorized', onUnauthorized);
    return () => window.removeEventListener('gpms:unauthorized', onUnauthorized);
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

    hydrateAfterAuth(false)
      .catch(() => {
        setStoredToken(null);
        setStoredProjectId(null);
        setUser(null);
        setProject(null);
      })
      .finally(() => setLoading(false));
  }, [hydrateAfterAuth]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      setStoredProjectId(null);
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      setStoredToken(res.token);
      return hydrateAfterAuth(false);
    },
    [hydrateAfterAuth]
  );

  const registerWithEmail = useCallback(
    async (input: { name: string; email: string; password: string; jobTitle?: string }) => {
      setStoredProjectId(null);
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(input),
        }
      );
      setStoredToken(res.token);
      return hydrateAfterAuth(false);
    },
    [hydrateAfterAuth]
  );

  const loginDemoUser = useCallback(
    async (userId: string) => {
      setStoredProjectId(null);
      const res = await apiFetch<{ token: string; user: UserSummary }>(
        '/api/auth/demo-login',
        {
          method: 'POST',
          body: JSON.stringify({ userId }),
        }
      );
      setStoredToken(res.token);
      await hydrateAfterAuth(true);
    },
    [hydrateAfterAuth]
  );

  const selectProject = useCallback(
    async (projectId: string) => {
      await loadProjectContext(projectId);
      await refreshProjects();
    },
    [loadProjectContext, refreshProjects]
  );

  const refreshProject = useCallback(async () => {
    const projRes = await apiFetch<ProjectConfig>('/api/project');
    setProject(projRes);
    await refreshProjects();
  }, [refreshProjects]);

  const refreshUser = useCallback(async () => {
    const meRes = await apiFetch<{ user: UserSummary }>('/api/auth/me');
    setUser(meRes.user);
    if (getStoredProjectId()) {
      const usersRes = await apiFetch<UserSummary[]>('/api/users');
      setUsers(usersRes);
    }
  }, []);

  const clearActiveProject = useCallback(() => {
    setStoredProjectId(null);
    setProject(null);
    setUsers([]);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setStoredProjectId(null);
    setUser(null);
    setProject(null);
    setProjects([]);
    setUsers([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        project,
        projects,
        enableDemoMode,
        loading,
        loginWithEmail,
        registerWithEmail,
        loginDemoUser,
        selectProject,
        refreshProjects,
        refreshProject,
        refreshUser,
        clearActiveProject,
        logout,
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

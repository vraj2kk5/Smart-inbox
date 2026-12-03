import React, { createContext, useContext } from 'react';
import { Navigate } from 'react-router-dom';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'agent';
  avatarUrl?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** SIMULATED: In production, the main platform provides auth & bearer/cookie session. */
  isSimulatedAuth: boolean;
}

const SIMULATED_USER: AuthUser = {
  id: 'agent-1',
  name: 'Alex Morgan',
  email: 'alex.morgan@brandstudio.demo',
  role: 'admin',
};

const AuthContext = createContext<AuthContextValue>({
  user: SIMULATED_USER,
  isAuthenticated: true,
  isSimulatedAuth: true,
});

/**
 * SIMULATED Auth Provider.
 * The main platform owns authentication; this wrapper allows Module 6
 * to run standalone in mock/dev mode. Frontend route guards are a usability
 * layer only — authorization is always enforced by the backend.
 */
export function MockAuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: SIMULATED_USER,
        isAuthenticated: true,
        isSimulatedAuth: true,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

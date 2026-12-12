import { createContext, useContext } from 'react';

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AuthValue {
  /** False when the app was built without a Supabase project: guest mode only. */
  enabled: boolean;
  /** False until a saved session (or a sign-in redirect) has been checked. */
  ready: boolean;
  user: AuthUser | null;
  /** A problem from the last sign-in redirect, such as an expired link. */
  error?: string;
  signInWithEmail(email: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
}

export const guestOnly: AuthValue = {
  enabled: false,
  ready: true,
  user: null,
  signInWithEmail: () => Promise.reject(new Error('Sign-in is not set up.')),
  signInWithGoogle: () => Promise.reject(new Error('Sign-in is not set up.')),
  signOut: () => Promise.resolve(),
};

export const AuthContext = createContext<AuthValue>(guestOnly);

export const useAuth = () => useContext(AuthContext);

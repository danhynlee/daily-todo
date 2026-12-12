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
  /** Whether "Continue with Google" is offered. */
  google: boolean;
  /** True after arriving from a password-reset link, until a new password is saved. */
  recovering: boolean;
  signInWithPassword(email: string, password: string): Promise<void>;
  /** Creates an account. Resolves to whether it still needs confirming by email. */
  signUp(email: string, password: string): Promise<{ confirmEmail: boolean }>;
  /** Emails a one-time sign-in link. */
  signInWithEmail(email: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  /** Emails a link that signs the user in to choose a new password. */
  sendPasswordReset(email: string): Promise<void>;
  /** Sets or changes the signed-in user's password. */
  setPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
}

const notSetUp = () => Promise.reject(new Error('Sign-in is not set up.'));

export const guestOnly: AuthValue = {
  enabled: false,
  ready: true,
  user: null,
  google: false,
  recovering: false,
  signInWithPassword: notSetUp,
  signUp: notSetUp,
  signInWithEmail: notSetUp,
  signInWithGoogle: notSetUp,
  sendPasswordReset: notSetUp,
  setPassword: notSetUp,
  signOut: () => Promise.resolve(),
};

export const AuthContext = createContext<AuthValue>(guestOnly);

export const useAuth = () => useContext(AuthContext);

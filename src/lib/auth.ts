import { useEffect, useState } from 'preact/hooks';
import { api } from './api';
import type { AuthInfo } from './types';

let state: AuthInfo & { ready: boolean } = { email: null, admin: false, ready: false };
const listeners = new Set<() => void>();
let started = false;

function start() {
  if (started) return;
  started = true;
  api.auth.init((info) => {
    state = { ...info, ready: true };
    listeners.forEach((l) => l());
  });
}

export function useAuth() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    start();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}

export const signIn = (email: string, password: string) => api.auth.signIn(email, password);
export const signOut = () => api.auth.signOut();

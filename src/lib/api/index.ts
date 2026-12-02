import { createDemoApi } from './demo';
import { createSupabaseApi } from './supabase';
import type { Api } from './types';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** Sans variables Supabase, l'application tourne en mode démo (données locales). */
export const api: Api = url && key ? createSupabaseApi(url, key) : createDemoApi();
export const isDemo = api.demo;

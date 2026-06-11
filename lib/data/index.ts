import type { DataStore } from './types';
import { LocalStore } from './local';
import { SupabaseStore } from './supabase';

let store: DataStore | null = null;

/** Client-side singleton. Supabase when configured, local demo store otherwise. */
export function getStore(): DataStore {
  if (store) return store;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  store = url && key ? new SupabaseStore(url, key) : new LocalStore();
  return store;
}

export type { DataStore };

import { createClient } from '@supabase/supabase-js'

// Publishable (anon) values are safe to ship in a browser bundle; access is
// governed by row-level security. Built-in defaults keep the app working after a
// fresh clone; override with a .env file if you point it at another project.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://mjipwxsnzbgcwhhvztyr.supabase.co'
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  'sb_publishable_6q_b9eegZ13tubvbF0W6sA_cBrMK_kr'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export const PHOTO_BUCKET = 'equipment-photos'

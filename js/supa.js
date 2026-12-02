// supabase-js 2.119.0 est servi par le site (web/vendor, <script> classique chargé avant les modules) : aucun script tiers.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const { createClient } = globalThis.supabase;

// Une session par côté sur la même origine : l'admin (et son aperçu index.html?apercu=N) ne se mélange jamais avec elle.
const adminSide = /\/admin(\.html)?$/.test(location.pathname) || new URLSearchParams(location.search).has('apercu');

/** Client Supabase partagé ; la session reste dans le navigateur (elle ne retape pas son code). */
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, storageKey: adminSide ? 'avent-admin' : 'avent-elle' },
});

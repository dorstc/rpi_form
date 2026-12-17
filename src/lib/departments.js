import { isSupabaseConfigured, supabase } from './supabase';

export const FALLBACK_DEPARTMENTS = [
  'Botany',
  'Chemistry',
  'Commerce',
  'Computer Science',
  'Economics',
  'Electronics',
  'English',
  'History',
  'Malayalam',
  'Mathematics',
  'Physics',
  'Physical Education',
  'Political Science',
  'Psychology',
  'Social Work',
  'Statistics',
  'Visual Communication',
  'Zoology',
];

function buildFallbackRows() {
  return FALLBACK_DEPARTMENTS.map((name, idx) => ({
    id: `fallback-${idx + 1}`,
    name,
    is_active: true,
  }));
}

/**
 * Fetch departments directly from Supabase `departments` table.
 * Falls back to FALLBACK_DEPARTMENTS only when Supabase env placeholders are active.
 */
export async function fetchDepartments({ includeInactive = false } = {}) {
  if (!supabase || !isSupabaseConfigured) {
    return { departments: buildFallbackRows(), configured: false };
  }

  let query = supabase
    .from('departments')
    .select('id, name, is_active')
    .order('name', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch departments: ${error.message}`);
  }

  return { departments: data || [], configured: true };
}

/**
 * Add a new department to `departments` table.
 */
export async function addDepartment(name) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const trimmed = String(name || '').trim();
  if (!trimmed) {
    throw new Error('Department name cannot be empty.');
  }

  const { data, error } = await supabase
    .from('departments')
    .insert({ name: trimmed, is_active: true })
    .select('id, name, is_active')
    .single();

  if (error) {
    throw new Error(`Failed to add department: ${error.message}`);
  }

  return data;
}

/**
 * Rename an existing department by id.
 */
export async function renameDepartment(id, nextName) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const trimmed = String(nextName || '').trim();
  if (!trimmed) {
    throw new Error('Department name cannot be empty.');
  }

  const { data, error } = await supabase
    .from('departments')
    .update({ name: trimmed })
    .eq('id', id)
    .select('id, name, is_active')
    .single();

  if (error) {
    throw new Error(`Failed to rename department: ${error.message}`);
  }

  return data;
}

/**
 * Toggle `is_active` for a department by id.
 */
export async function toggleDepartmentActive(id, isActive) {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Supabase is not configured in .env.');
  }

  const { data, error } = await supabase
    .from('departments')
    .update({ is_active: Boolean(isActive) })
    .eq('id', id)
    .select('id, name, is_active')
    .single();

  if (error) {
    throw new Error(`Failed to update department status: ${error.message}`);
  }

  return data;
}

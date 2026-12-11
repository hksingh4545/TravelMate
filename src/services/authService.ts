import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { updateProfileFields, type ProfileFields } from '@/services/profileService';

export type UserProfile = {
  id: string;
  full_name: string;
  avatar_path: string | null;
  bio: string | null;
  home_city: string | null;
  created_at: string;
};

const profileColumns = 'id, full_name, avatar_path, bio, home_city, created_at';

export async function registerWithEmail(
  email: string,
  password: string,
  fullName: string,
): Promise<{ user: SupabaseUser; session: Session | null }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: fullName.trim() },
    },
  });

  if (error) throw error;
  if (!data.user) throw new Error('Registration did not return a user.');

  return { user: data.user, session: data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw error;
  if (!data.session) throw new Error('Sign-in succeeded without an authenticated session.');

  return data.session;
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function synchronizeProfile(user: SupabaseUser): Promise<UserProfile> {
  const metadataName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '';

  const { error: ensureError } = await supabase.rpc('ensure_my_profile', {
    p_full_name: metadataName || null,
  });
  if (ensureError) throw ensureError;

  const { data, error } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function updateUserProfile(fields: ProfileFields): Promise<UserProfile> {
  return updateProfileFields(fields);
}

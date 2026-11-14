import type { Session, User as SupabaseUser } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

export type UserProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

const profileColumns = 'id, full_name, avatar_url, created_at';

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
  const metadataAvatar =
    typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null;

  const { data: existingProfile, error: readError } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', user.id)
    .maybeSingle();

  if (readError) throw readError;

  if (existingProfile) {
    const updates: { full_name?: string; avatar_url?: string | null } = {};
    if (!existingProfile.full_name && metadataName) updates.full_name = metadataName;
    if (!existingProfile.avatar_url && metadataAvatar) updates.avatar_url = metadataAvatar;

    if (Object.keys(updates).length === 0) return existingProfile;

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select(profileColumns)
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: metadataName || null,
        avatar_url: metadataAvatar,
      },
      { onConflict: 'id' },
    )
    .select(profileColumns)
    .single();

  if (error) throw error;
  return data;
}

export async function updateUserProfile(fullName: string): Promise<UserProfile> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error('You must be signed in to update your profile.');

  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', authData.user.id)
    .select(profileColumns)
    .single();

  if (error) throw error;
  return data;
}

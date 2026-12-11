import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  registerWithEmail,
  signInWithEmail,
  signOutUser,
  synchronizeProfile,
  updateUserProfile,
  UserProfile,
} from '@/services/authService';
import { supabase } from '@/lib/supabase';
import {
  deleteProfilePhoto,
  uploadProfilePhoto,
  type ProfileFields,
  type ProfilePhotoResult,
} from '@/services/profileService';
import type { ProcessedProfileImage } from '@/utils/profile-image';

type AuthContextValue = {
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  profileError: string | null;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (fields: ProfileFields) => Promise<void>;
  saveProfilePhoto: (image: ProcessedProfileImage) => Promise<ProfilePhotoResult>;
  deletePhoto: () => Promise<ProfilePhotoResult>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected authentication error occurred.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const profileRequestId = useRef(0);
  const activeUserId = useRef<string | null>(null);

  const applySession = useCallback(async (nextSession: Session | null) => {
    const requestId = ++profileRequestId.current;
    const nextUserId = nextSession?.user.id ?? null;
    if (activeUserId.current !== nextUserId) {
      activeUserId.current = nextUserId;
      setProfile(null);
    }
    setSession(nextSession);
    setProfileError(null);

    if (!nextSession) {
      setProfile(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const nextProfile = await synchronizeProfile(nextSession.user);
      if (requestId === profileRequestId.current) setProfile(nextProfile);
    } catch (error) {
      if (requestId === profileRequestId.current) {
        setProfile(null);
        setProfileError(getErrorMessage(error));
      }
    } finally {
      if (requestId === profileRequestId.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let authEventReceived = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      authEventReceived = true;
      setTimeout(() => {
        if (active) void applySession(nextSession);
      }, 0);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (active && !authEventReceived) void applySession(data.session);
      })
      .catch((error: unknown) => {
        if (!active || authEventReceived) return;
        setProfileError(getErrorMessage(error));
        setIsLoading(false);
      });

    return () => {
      active = false;
      profileRequestId.current += 1;
      subscription.unsubscribe();
    };
  }, [applySession]);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const result = await registerWithEmail(email, password, fullName);
    if (!result.session) return false;

    await applySession(result.session);
    return true;
  }, [applySession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const nextSession = await signInWithEmail(email, password);
    await applySession(nextSession);
  }, [applySession]);

  const signOut = useCallback(async () => {
    await signOutUser();
    profileRequestId.current += 1;
    activeUserId.current = null;
    setSession(null);
    setProfile(null);
    setProfileError(null);
    setIsLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      setProfileError(getErrorMessage(error));
      return;
    }
    if (!data.user) {
      setProfileError('You must be signed in to refresh your profile.');
      return;
    }

    const requestId = profileRequestId.current;
    try {
      const updatedProfile = await synchronizeProfile(data.user);
      if (requestId === profileRequestId.current && activeUserId.current === data.user.id) {
        setProfile(updatedProfile);
        setProfileError(null);
      }
    } catch (error) {
      if (requestId === profileRequestId.current && activeUserId.current === data.user.id) {
        setProfileError(getErrorMessage(error));
      }
    }
  }, []);

  const updateProfile = useCallback(async (fields: ProfileFields) => {
    const updatedProfile = await updateUserProfile(fields);
    if (activeUserId.current === updatedProfile.id) setProfile(updatedProfile);
  }, []);

  const saveProfilePhoto = useCallback(async (image: ProcessedProfileImage) => {
    const result = await uploadProfilePhoto(image);
    if (activeUserId.current === result.profile.id) setProfile(result.profile);
    return result;
  }, []);

  const deletePhoto = useCallback(async () => {
    const result = await deleteProfilePhoto();
    if (activeUserId.current === result.profile.id) setProfile(result.profile);
    return result;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      isLoading,
      profileError,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      updateProfile,
      saveProfilePhoto,
      deletePhoto,
    }),
    [
      deletePhoto,
      isLoading,
      profile,
      profileError,
      refreshProfile,
      saveProfilePhoto,
      session,
      signIn,
      signOut,
      signUp,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

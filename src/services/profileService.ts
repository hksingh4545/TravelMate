import * as Crypto from 'expo-crypto';

import type { UserProfile } from '@/services/authService';
import { supabase } from '@/lib/supabase';
import type { ProcessedProfileImage } from '@/utils/profile-image';

const PROFILE_PHOTO_BUCKET = 'profile-photos';
const SIGNED_URL_SECONDS = 300;
const PROFILE_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/avatar\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$/i;

export type ProfileFields = {
  fullName: string;
  bio: string;
  homeCity: string;
};

export type TripStats = {
  tripsCreated: number;
  tripsJoined: number;
  completedTrips: number;
};

export type ProfilePhotoResult = {
  profile: UserProfile;
  cleanupWarning: string | null;
};

type TripStatsRpcRow = {
  trips_created: number | string;
  trips_joined: number | string;
  completed_trips: number | string;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected profile error occurred.';
}

function isCount(value: unknown): value is number | string {
  return typeof value === 'number' || typeof value === 'string';
}

function isTripStatsRpcRow(value: unknown): value is TripStatsRpcRow {
  return (
    typeof value === 'object' &&
    value !== null &&
    'trips_created' in value &&
    isCount(value.trips_created) &&
    'trips_joined' in value &&
    isCount(value.trips_joined) &&
    'completed_trips' in value &&
    isCount(value.completed_trips)
  );
}

function trimToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function characterCount(value: string): number {
  return Array.from(value).length;
}

async function getAuthenticatedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('You must be signed in to access your profile.');
  return data.user.id;
}

async function getOwnProfile(): Promise<UserProfile> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_path, bio, home_city, created_at')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
}

async function updateOwnAvatarPath(avatarPath: string | null): Promise<UserProfile> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('profiles')
    .update({ avatar_path: avatarPath })
    .eq('id', userId)
    .select('id, full_name, avatar_path, bio, home_city, created_at')
    .single();

  if (error) throw error;
  return data;
}

async function removeObject(path: string): Promise<void> {
  const { error } = await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove([path]);
  if (error) throw error;
}

async function removeUploadedObjectAfterFailure(path: string, cause: unknown): Promise<never> {
  try {
    await removeObject(path);
  } catch (cleanupError) {
    throw new Error(
      `The profile photo could not be saved (${getErrorMessage(cause)}), and the uploaded file could not be removed (${getErrorMessage(cleanupError)}).`,
    );
  }
  throw cause;
}

export async function updateProfileFields(fields: ProfileFields): Promise<UserProfile> {
  const fullName = fields.fullName.trim();
  const bio = trimToNull(fields.bio);
  const homeCity = trimToNull(fields.homeCity);

  if (!fullName) throw new Error('Name cannot be empty.');
  if (bio && characterCount(bio) > 160) throw new Error('Bio cannot exceed 160 characters.');
  if (homeCity && characterCount(homeCity) > 100) {
    throw new Error('Home city cannot exceed 100 characters.');
  }

  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: fullName, bio, home_city: homeCity })
    .eq('id', userId)
    .select('id, full_name, avatar_path, bio, home_city, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function uploadProfilePhoto(image: ProcessedProfileImage): Promise<ProfilePhotoResult> {
  const profile = await getOwnProfile();
  const extension = image.extension;
  const path = `${profile.id}/avatar/${Crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .upload(path, image.bytes, {
      cacheControl: String(SIGNED_URL_SECONDS),
      contentType: image.contentType,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  let updatedProfile: UserProfile;
  try {
    updatedProfile = await updateOwnAvatarPath(path);
  } catch (error) {
    return removeUploadedObjectAfterFailure(path, error);
  }

  let cleanupWarning: string | null = null;
  if (profile.avatar_path) {
    try {
      await removeObject(profile.avatar_path);
    } catch (error) {
      cleanupWarning = `Your new photo is saved, but the previous photo could not be removed: ${getErrorMessage(error)}`;
    }
  }

  return { profile: updatedProfile, cleanupWarning };
}

export async function deleteProfilePhoto(): Promise<ProfilePhotoResult> {
  const profile = await getOwnProfile();
  if (!profile.avatar_path) return { profile, cleanupWarning: null };

  const updatedProfile = await updateOwnAvatarPath(null);
  let cleanupWarning: string | null = null;
  try {
    await removeObject(profile.avatar_path);
  } catch (error) {
    cleanupWarning = `Your profile photo was removed, but the stored file could not be deleted: ${getErrorMessage(error)}`;
  }

  return { profile: updatedProfile, cleanupWarning };
}

export async function createProfilePhotoSignedUrl(path: string): Promise<string> {
  if (!PROFILE_PATH_PATTERN.test(path)) throw new Error('Invalid profile photo path.');

  const { data, error } = await supabase.storage
    .from(PROFILE_PHOTO_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);

  if (error) throw error;
  return data.signedUrl;
}

export async function getMyTripStats(): Promise<TripStats> {
  const { data, error } = await supabase.rpc('get_my_trip_stats').single();
  if (error) throw error;
  if (!isTripStatsRpcRow(data)) throw new Error('Trip statistics returned an invalid response.');

  const [tripsCreated, tripsJoined, completedTrips] = [
    Number(data.trips_created),
    Number(data.trips_joined),
    Number(data.completed_trips),
  ];
  const stats = [tripsCreated, tripsJoined, completedTrips];
  if (stats.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new Error('Trip statistics returned invalid values.');
  }

  return {
    tripsCreated,
    tripsJoined,
    completedTrips,
  };
}

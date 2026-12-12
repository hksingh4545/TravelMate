import { supabase } from "@/lib/supabase";
import { getAuthenticatedUserId } from "@/services/dataService";

export type PlaceInput = {
  tripId: string | null;
  name: string;
  category?: string;
  location: string;
  externalPlaceId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string;
  imageUrl?: string | null;
  isSaved?: boolean;
  isVisited?: boolean;
  isFavorite?: boolean;
};

export type TravelPlace = {
  id: string;
  userId: string;
  tripId: string | null;
  name: string;
  externalPlaceId: string | null;
  category: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  description: string;
  imageUrl: string | null;
  isSaved: boolean;
  isVisited: boolean;
  isFavorite: boolean;
  createdAt: string;
};

type PlaceRow = {
  id: string;
  user_id: string;
  trip_id: string | null;
  name: string;
  external_place_id: string | null;
  category: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  description: string;
  image_url: string | null;
  is_saved: boolean;
  is_visited: boolean;
  is_favorite: boolean;
  created_at: string;
};

function mapPlace(row: PlaceRow): TravelPlace {
  return {
    id: row.id,
    userId: row.user_id,
    tripId: row.trip_id,
    name: row.name,
    externalPlaceId: row.external_place_id,
    category: row.category,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    description: row.description,
    imageUrl: row.image_url,
    isSaved: row.is_saved,
    isVisited: row.is_visited,
    isFavorite: row.is_favorite,
    createdAt: row.created_at,
  };
}

function toPlaceRow(input: Partial<PlaceInput>) {
  return {
    ...(input.tripId !== undefined && { trip_id: input.tripId }),
    ...(input.name !== undefined && { name: input.name.trim() }),
    ...(input.externalPlaceId !== undefined && {
      external_place_id: input.externalPlaceId,
    }),
    ...(input.category !== undefined && {
      category: input.category.trim().toUpperCase(),
    }),
    ...(input.location !== undefined && { location: input.location.trim() }),
    ...(input.latitude !== undefined && { latitude: input.latitude }),
    ...(input.longitude !== undefined && { longitude: input.longitude }),
    ...(input.description !== undefined && {
      description: input.description.trim(),
    }),
    ...(input.imageUrl !== undefined && { image_url: input.imageUrl }),
    ...(input.isSaved !== undefined && { is_saved: input.isSaved }),
    ...(input.isVisited !== undefined && { is_visited: input.isVisited }),
    ...(input.isFavorite !== undefined && { is_favorite: input.isFavorite }),
  };
}

const placeColumns =
  "id, user_id, trip_id, name, category, location, latitude, longitude, description, external_place_id, image_url, is_saved, is_visited, is_favorite, created_at";

export async function fetchPlaces(): Promise<TravelPlace[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .select(placeColumns)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data as PlaceRow[]).map(mapPlace);
}

export async function fetchSavedPlaces(): Promise<TravelPlace[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .select(placeColumns)
    .eq("user_id", userId)
    .is("trip_id", null)
    .eq("is_saved", true)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data as PlaceRow[]).map(mapPlace);
}

export async function fetchPlacesForTrip(
  tripId: string,
): Promise<TravelPlace[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .select(placeColumns)
    .eq("user_id", userId)
    .eq("trip_id", tripId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data as PlaceRow[]).map(mapPlace);
}

export async function savePlace(input: PlaceInput): Promise<TravelPlace> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .insert({
      ...toPlaceRow(input),
      user_id: userId,
    })
    .select(placeColumns)
    .single();

  if (error) throw error;
  return mapPlace(data as PlaceRow);
}

export async function updatePlace(
  placeId: string,
  input: Partial<PlaceInput>,
): Promise<TravelPlace> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .update(toPlaceRow(input))
    .eq("id", placeId)
    .eq("user_id", userId)
    .select(placeColumns)
    .single();

  if (error) throw error;
  return mapPlace(data as PlaceRow);
}

export async function deletePlace(placeId: string): Promise<void> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("places")
    .delete()
    .eq("id", placeId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data)
    throw new Error(
      "Place was not found or you do not have permission to delete it.",
    );
}

export async function togglePlaceState(
  placeId: string,
  key: "is_saved" | "is_visited" | "is_favorite",
): Promise<TravelPlace> {
  const userId = await getAuthenticatedUserId();
  const { data: current, error: readError } = await supabase
    .from("places")
    .select(placeColumns)
    .eq("id", placeId)
    .eq("user_id", userId)
    .single();

  if (readError) throw readError;
  const row = current as PlaceRow;
  const { data, error } = await supabase
    .from("places")
    .update({ [key]: !row[key] })
    .eq("id", placeId)
    .eq("user_id", userId)
    .select(placeColumns)
    .single();

  if (error) throw error;
  return mapPlace(data as PlaceRow);
}

export async function toggleSavedDestination(input: {
  externalPlaceId: string;
  name: string;
  location: string;
  description: string;
  category: string;
  imageUrl?: string | null;
}): Promise<TravelPlace | null> {
  const userId = await getAuthenticatedUserId();
  const { data: existingById, error: idError } = await supabase
    .from("places")
    .select(placeColumns)
    .eq("user_id", userId)
    .is("trip_id", null)
    .eq("external_place_id", input.externalPlaceId)
    .order("created_at", { ascending: true });

  if (idError) throw idError;
  let existing = (existingById as PlaceRow[])[0];

  if (!existing) {
    const { data: existingByName, error: nameError } = await supabase
      .from("places")
      .select(placeColumns)
      .eq("user_id", userId)
      .is("trip_id", null)
      .ilike("name", input.name)
      .order("created_at", { ascending: true });
    if (nameError) throw nameError;
    existing = (existingByName as PlaceRow[])[0];
  }

  if (existing) {
    if (existing.is_saved) {
      await deletePlace(existing.id);
      return null;
    }
    return updatePlace(existing.id, {
      isSaved: true,
      externalPlaceId: input.externalPlaceId,
      imageUrl: input.imageUrl,
    });
  }

  return savePlace({
    tripId: null,
    name: input.name,
    externalPlaceId: input.externalPlaceId,
    location: input.location,
    description: input.description,
    category: input.category,
    imageUrl: input.imageUrl,
    isSaved: true,
  });
}

import { supabase } from "@/lib/supabase";
import { getAuthenticatedUserId } from "@/services/dataService";
import { Trip, TripRole, TripStatus } from "@/data/travelData";

export type TripInput = Omit<
  Trip,
  "id" | "status" | "membershipRole" | "memberCount"
>;

type TripRow = {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  country: string | null;
  start_date: string | null;
  end_date: string | null;
  travelers: number;
  estimated_budget: number | string;
  currency: string;
  cover_image_url: string | null;
  description: string;
  created_at: string;
};

type TripMembershipRow = {
  trip_id: string;
  role: TripRole;
};

const tripColumns =
  "id, user_id, title, destination, country, start_date, end_date, travelers, estimated_budget, currency, cover_image_url, description, created_at";

function todayAsDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function getTripStatus(
  startDate: string | null,
  endDate: string | null,
): TripStatus {
  if (!startDate || !endDate) return "UPCOMING";
  const today = todayAsDate();
  if (today < startDate) return "UPCOMING";
  if (today > endDate) return "PAST";
  return "ONGOING";
}

function mapTrip(
  row: TripRow,
  membershipRole?: TripRole,
  memberCount?: number,
): Trip {
  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    country: row.country,
    startDate: row.start_date ?? "",
    endDate: row.end_date ?? "",
    travelers: row.travelers,
    ...(memberCount !== undefined ? { memberCount } : {}),
    estimatedBudget: Number(row.estimated_budget),
    currency: row.currency,
    coverImageUrl: row.cover_image_url,
    description: row.description,
    status: getTripStatus(row.start_date, row.end_date),
    ...(membershipRole ? { membershipRole } : {}),
  };
}

function toTripRow(input: Partial<TripInput>) {
  return {
    ...(input.title !== undefined && { title: input.title.trim() }),
    ...(input.destination !== undefined && {
      destination: input.destination.trim(),
    }),
    ...(input.country !== undefined && {
      country: input.country?.trim() || null,
    }),
    ...(input.startDate !== undefined && {
      start_date: input.startDate || null,
    }),
    ...(input.endDate !== undefined && { end_date: input.endDate || null }),
    ...(input.travelers !== undefined && { travelers: input.travelers }),
    ...(input.estimatedBudget !== undefined && {
      estimated_budget: input.estimatedBudget,
    }),
    ...(input.currency !== undefined && { currency: input.currency }),
    ...(input.coverImageUrl !== undefined && {
      cover_image_url: input.coverImageUrl,
    }),
    ...(input.description !== undefined && {
      description: input.description.trim(),
    }),
  };
}

export async function fetchTrips(): Promise<Trip[]> {
  const userId = await getAuthenticatedUserId();
  const { data: memberships, error: membershipError } = await supabase
    .from("trip_members")
    .select("trip_id, role")
    .eq("user_id", userId)
    .eq("status", "active");

  if (membershipError) throw membershipError;
  const membershipRows = memberships as TripMembershipRow[];
  if (membershipRows.length === 0) return [];

  const { data, error } = await supabase
    .from("trips")
    .select(tripColumns)
    .in(
      "id",
      membershipRows.map((membership) => membership.trip_id),
    )
    .neq("status", "archived")
    .order("start_date", { ascending: true, nullsFirst: false });

  if (error) throw error;

  const membershipRoles = new Map<string, TripRole>();
  for (const { trip_id, role } of membershipRows) {
    membershipRoles.set(trip_id, role);
  }
  const rows = data as TripRow[];
  const { data: activeMemberships, error: activeMembershipsError } =
    await supabase
      .from("trip_members")
      .select("trip_id")
      .in(
        "trip_id",
        rows.map((row) => row.id),
      )
      .eq("status", "active");

  if (activeMembershipsError) throw activeMembershipsError;

  const memberCounts = new Map<string, number>();
  for (const membership of activeMemberships ?? []) {
    const tripId = membership.trip_id as string;
    memberCounts.set(tripId, (memberCounts.get(tripId) ?? 0) + 1);
  }
  return rows.map((row) =>
    mapTrip(row, membershipRoles.get(row.id), memberCounts.get(row.id) ?? 0),
  );
}

export async function fetchTripById(tripId: string): Promise<Trip> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("trips")
    .select(tripColumns)
    .eq("id", tripId)
    .neq("status", "archived")
    .single();

  if (error) throw error;

  const { data: memberships, error: membershipError } = await supabase
    .from("trip_members")
    .select("user_id, role")
    .eq("trip_id", tripId)
    .eq("status", "active");

  if (membershipError) throw membershipError;
  const activeMemberships = memberships as (TripMembershipRow & {
    user_id: string;
  })[];
  const currentMembership = activeMemberships.find(
    (membership) => membership.user_id === userId,
  );
  if (!currentMembership)
    throw new Error("Trip membership was not found or is no longer active.");
  return mapTrip(
    data as TripRow,
    currentMembership.role,
    activeMemberships.length,
  );
}

export async function createTrip(input: TripInput): Promise<Trip> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .rpc("create_trip", {
      p_title: input.title.trim(),
      p_destination: input.destination.trim(),
      p_country: input.country?.trim() || null,
      p_start_date: input.startDate || null,
      p_end_date: input.endDate || null,
      p_travelers: input.travelers ?? 1,
      p_estimated_budget: input.estimatedBudget ?? 0,
      p_currency: input.currency ?? "INR",
      p_description: input.description?.trim() ?? "",
    })
    .single();

  if (error) throw error;
  return mapTrip(data as TripRow, undefined, 1);
}

export async function updateTrip(
  tripId: string,
  input: Partial<TripInput>,
): Promise<Trip> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("trips")
    .update(toTripRow(input))
    .eq("id", tripId)
    .eq("user_id", userId)
    .select(tripColumns)
    .single();

  if (error) throw error;
  return mapTrip(data as TripRow);
}

export async function deleteTrip(tripId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc("archive_trip", {
    p_trip_id: tripId,
  });
  if (error) throw error;
}

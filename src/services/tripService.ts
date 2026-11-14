import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';
import { Trip, TripStatus } from '@/data/travelData';

export type TripInput = Omit<Trip, 'id' | 'status'>;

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
  description: string;
  created_at: string;
};

function todayAsDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getTripStatus(startDate: string | null, endDate: string | null): TripStatus {
  if (!startDate || !endDate) return 'UPCOMING';
  const today = todayAsDate();
  if (today < startDate) return 'UPCOMING';
  if (today > endDate) return 'PAST';
  return 'ONGOING';
}

function mapTrip(row: TripRow): Trip {
  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    country: row.country,
    startDate: row.start_date ?? '',
    endDate: row.end_date ?? '',
    travelers: row.travelers,
    estimatedBudget: Number(row.estimated_budget),
    currency: 'INR',
    description: row.description,
    status: getTripStatus(row.start_date, row.end_date),
  };
}

function toTripRow(input: Partial<TripInput>) {
  return {
    ...(input.title !== undefined && { title: input.title.trim() }),
    ...(input.destination !== undefined && { destination: input.destination.trim() }),
    ...(input.country !== undefined && { country: input.country?.trim() || null }),
    ...(input.startDate !== undefined && { start_date: input.startDate || null }),
    ...(input.endDate !== undefined && { end_date: input.endDate || null }),
    ...(input.travelers !== undefined && { travelers: input.travelers }),
    ...(input.estimatedBudget !== undefined && { estimated_budget: input.estimatedBudget }),
    ...(input.currency !== undefined && { currency: input.currency }),
    ...(input.description !== undefined && { description: input.description.trim() }),
  };
}

export async function fetchTrips(): Promise<Trip[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trips')
    .select('id, user_id, title, destination, country, start_date, end_date, travelers, estimated_budget, currency, description, created_at')
    .eq('user_id', userId)
    .order('start_date', { ascending: true, nullsFirst: false });

  if (error) throw error;
  return (data as TripRow[]).map(mapTrip);
}

export async function fetchTripById(tripId: string): Promise<Trip> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trips')
    .select('id, user_id, title, destination, country, start_date, end_date, travelers, estimated_budget, currency, description, created_at')
    .eq('id', tripId)
    .eq('user_id', userId)
    .single();

  if (error) throw error;
  return mapTrip(data as TripRow);
}

export async function createTrip(input: TripInput): Promise<Trip> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trips')
    .insert({ ...toTripRow(input), user_id: userId })
    .select('id, user_id, title, destination, country, start_date, end_date, travelers, estimated_budget, currency, description, created_at')
    .single();

  if (error) throw error;
  return mapTrip(data as TripRow);
}

export async function updateTrip(tripId: string, input: Partial<TripInput>): Promise<Trip> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trips')
    .update(toTripRow(input))
    .eq('id', tripId)
    .eq('user_id', userId)
    .select('id, user_id, title, destination, country, start_date, end_date, travelers, estimated_budget, currency, description, created_at')
    .single();

  if (error) throw error;
  return mapTrip(data as TripRow);
}

export async function deleteTrip(tripId: string): Promise<void> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trips')
    .delete()
    .eq('id', tripId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Trip was not found or you do not have permission to delete it.');
}

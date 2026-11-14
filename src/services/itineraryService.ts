import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';

export type ActivityInput = {
  title: string;
  description?: string;
  location?: string | null;
  startTime?: string | null;
  endTime?: string | null;
};

export type ItineraryActivity = {
  id: string;
  itineraryDayId: string;
  title: string;
  description: string;
  location: string | null;
  startTime: string | null;
  endTime: string | null;
  sortOrder: number;
};

export type ItineraryDay = {
  id: string;
  tripId: string;
  day: number;
  date: string;
  title: string;
  notes: string;
  activities: ItineraryActivity[];
};

export type ItineraryDayInput = {
  day: number;
  date: string;
  title: string;
  notes?: string;
};

type DayRow = {
  id: string;
  trip_id: string;
  day_number: number;
  date: string;
  title: string;
  notes: string;
};

type ActivityRow = {
  id: string;
  itinerary_day_id: string;
  title: string;
  description: string;
  location: string | null;
  start_time: string | null;
  end_time: string | null;
  sort_order: number;
};

function mapActivity(row: ActivityRow): ItineraryActivity {
  return {
    id: row.id,
    itineraryDayId: row.itinerary_day_id,
    title: row.title,
    description: row.description,
    location: row.location,
    startTime: row.start_time,
    endTime: row.end_time,
    sortOrder: row.sort_order,
  };
}

function mapDay(row: DayRow, activities: ItineraryActivity[] = []): ItineraryDay {
  return {
    id: row.id,
    tripId: row.trip_id,
    day: row.day_number,
    date: row.date,
    title: row.title,
    notes: row.notes,
    activities,
  };
}

export async function fetchItineraryDays(tripId: string): Promise<ItineraryDay[]> {
  await getAuthenticatedUserId();
  const { data: dayRows, error: dayError } = await supabase
    .from('itinerary_days')
    .select('id, trip_id, day_number, date, title, notes')
    .eq('trip_id', tripId)
    .order('day_number');

  if (dayError) throw dayError;
  const days = dayRows as DayRow[];
  if (days.length === 0) return [];

  const { data: activityRows, error: activityError } = await supabase
    .from('activities')
    .select('id, itinerary_day_id, title, description, location, start_time, end_time, sort_order')
    .in('itinerary_day_id', days.map((day) => day.id))
    .order('sort_order');

  if (activityError) throw activityError;
  const activitiesByDay = new Map<string, ItineraryActivity[]>();
  for (const row of activityRows as ActivityRow[]) {
    const items = activitiesByDay.get(row.itinerary_day_id) ?? [];
    items.push(mapActivity(row));
    activitiesByDay.set(row.itinerary_day_id, items);
  }
  return days.map((day) => mapDay(day, activitiesByDay.get(day.id) ?? []));
}

export async function createItineraryDay(tripId: string, input: ItineraryDayInput): Promise<ItineraryDay> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('itinerary_days')
    .insert({
      trip_id: tripId,
      day_number: input.day,
      date: input.date,
      title: input.title.trim(),
      notes: input.notes?.trim() ?? '',
    })
    .select('id, trip_id, day_number, date, title, notes')
    .single();

  if (error) throw error;
  return mapDay(data as DayRow);
}

export async function updateItineraryDay(
  dayId: string,
  input: Partial<Omit<ItineraryDayInput, 'day'>>,
): Promise<ItineraryDay> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('itinerary_days')
    .update({
      ...(input.date !== undefined && { date: input.date }),
      ...(input.title !== undefined && { title: input.title.trim() }),
      ...(input.notes !== undefined && { notes: input.notes.trim() }),
    })
    .eq('id', dayId)
    .select('id, trip_id, day_number, date, title, notes')
    .single();

  if (error) throw error;
  return mapDay(data as DayRow);
}

export async function deleteItineraryDay(dayId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase.from('itinerary_days').delete().eq('id', dayId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Itinerary day was not found or you do not have permission to delete it.');
}

export async function fetchActivitiesForDay(dayId: string): Promise<ItineraryActivity[]> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('activities')
    .select('id, itinerary_day_id, title, description, location, start_time, end_time, sort_order')
    .eq('itinerary_day_id', dayId)
    .order('sort_order');

  if (error) throw error;
  return (data as ActivityRow[]).map(mapActivity);
}

export async function createActivity(dayId: string, input: ActivityInput): Promise<ItineraryActivity> {
  await getAuthenticatedUserId();
  const { data: orderRows, error: orderError } = await supabase
    .from('activities')
    .select('sort_order')
    .eq('itinerary_day_id', dayId)
    .order('sort_order', { ascending: false })
    .limit(1);

  if (orderError) throw orderError;
  const sortOrder = orderRows?.[0]?.sort_order ?? -1;
  const { data, error } = await supabase
    .from('activities')
    .insert({
      itinerary_day_id: dayId,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      location: input.location?.trim() || null,
      start_time: input.startTime || null,
      end_time: input.endTime || null,
      sort_order: sortOrder + 1,
    })
    .select('id, itinerary_day_id, title, description, location, start_time, end_time, sort_order')
    .single();

  if (error) throw error;
  return mapActivity(data as ActivityRow);
}

export async function updateActivity(activityId: string, input: Partial<ActivityInput>): Promise<ItineraryActivity> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('activities')
    .update({
      ...(input.title !== undefined && { title: input.title.trim() }),
      ...(input.description !== undefined && { description: input.description.trim() }),
      ...(input.location !== undefined && { location: input.location?.trim() || null }),
      ...(input.startTime !== undefined && { start_time: input.startTime || null }),
      ...(input.endTime !== undefined && { end_time: input.endTime || null }),
    })
    .eq('id', activityId)
    .select('id, itinerary_day_id, title, description, location, start_time, end_time, sort_order')
    .single();

  if (error) throw error;
  return mapActivity(data as ActivityRow);
}

export async function deleteActivity(activityId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase.from('activities').delete().eq('id', activityId).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Activity was not found or you do not have permission to delete it.');
}

export async function reorderActivities(dayId: string, activityIds: string[]): Promise<void> {
  await getAuthenticatedUserId();
  await Promise.all(
    activityIds.map(async (activityId, sortOrder) => {
      const { data, error } = await supabase
        .from('activities')
        .update({ sort_order: sortOrder })
        .eq('id', activityId)
        .eq('itinerary_day_id', dayId)
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('Activity order could not be updated.');
    }),
  );
}

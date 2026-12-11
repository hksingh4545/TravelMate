import type { ActivityInput, ItineraryDayInput } from '@/services/itineraryService';
import type { ItineraryTemplateDay } from '@/services/destinationCatalogService';

export type ItineraryTemplateDayDraft = ItineraryDayInput & {
  activities: ActivityInput[];
};

function addDays(date: string, offset: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

export function getInclusiveDayCount(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function createTemplateItineraryDraft(
  templateDays: readonly ItineraryTemplateDay[],
  startDate: string,
): ItineraryTemplateDayDraft[] {
  return templateDays.map((templateDay) => ({
    day: templateDay.day_number,
    date: addDays(startDate, templateDay.day_number - 1),
    title: templateDay.day_title,
    notes: templateDay.day_description,
    activities: templateDay.stops.map((stop) => ({
      title: stop.place_name,
      description: [
        stop.description,
        stop.suggested_activity,
        stop.practical_notes,
      ].filter(Boolean).join('\n'),
      location: stop.place_name,
    })),
  }));
}

export async function copyTemplateItineraryToTrip(
  templateDays: readonly ItineraryTemplateDay[],
  startDate: string,
  addDay: (input: ItineraryDayInput) => Promise<{ id: string }>,
  addActivity: (dayId: string, input: ActivityInput) => Promise<unknown>,
): Promise<void> {
  const draftDays = createTemplateItineraryDraft(templateDays, startDate);
  for (const draft of draftDays) {
    const { activities, ...dayInput } = draft;
    const createdDay = await addDay(dayInput);
    for (const activity of activities) {
      await addActivity(createdDay.id, activity);
    }
  }
}

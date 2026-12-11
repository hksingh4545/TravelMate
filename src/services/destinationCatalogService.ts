import manali from "../../resources/places/manali.json";
import lehLadakh from "../../resources/places/leh-ladakh.json";
import alappuzha from "../../resources/places/alappuzha_result.json";
import auli from "../../resources/places/auli_result.json";
import bhubaneswar from "../../resources/places/bhubaneswar_result.json";
import bodhGaya from "../../resources/places/bodh-gaya_result.json";
import coorg from "../../resources/places/coorg_result.json";
import dalhousie from "../../resources/places/dalhousie_result.json";
import darjeeling from "../../resources/places/darjeeling_result.json";
import dharamshala from "../../resources/places/dharamshala_result.json";
import gangtok from "../../resources/places/gangtok_result.json";
import girNationalPark from "../../resources/places/gir-national-park_result.json";
import goa from "../../resources/places/goa_result.json";
import gokarna from "../../resources/places/gokarna_result.json";
import gulmarg from "../../resources/places/gulmarg_result.json";
import hampi from "../../resources/places/hampi_result.json";
import jaipur from "../../resources/places/jaipur_result.json";
import jaisalmer from "../../resources/places/jaisalmer_result.json";
import jodhpur from "../../resources/places/jodhpur_result.json";
import kanhaNationalPark from "../../resources/places/kanha-national-park_result.json";
import kaziranga from "../../resources/places/kaziranga_result.json";
import khajuraho from "../../resources/places/khajuraho_result.json";
import kochi from "../../resources/places/kochi_result.json";
import kodaikanal from "../../resources/places/kodaikanal_result.json";
import kohima from "../../resources/places/kohima_result.json";
import konark from "../../resources/places/konark_result.json";
import leh from "../../resources/places/leh_result.json";
import majuli from "../../resources/places/majuli_result.json";
import mountAbu from "../../resources/places/mount-abu_result.json";
import munnar from "../../resources/places/munnar_result.json";
import mussoorie from "../../resources/places/mussoorie_result.json";
import mysuru from "../../resources/places/mysuru_result.json";
import nainital from "../../resources/places/nainital_result.json";
import nalanda from "../../resources/places/nalanda_result.json";
import ooty from "../../resources/places/ooty_result.json";
import orchha from "../../resources/places/orchha_result.json";
import pachmarhi from "../../resources/places/pachmarhi_result.json";
import pahalgam from "../../resources/places/pahalgam_result.json";
import puducherry from "../../resources/places/puducherry_result.json";
import puri from "../../resources/places/puri_result.json";
import rajgir from "../../resources/places/rajgir_result.json";
import rannOfKutch from "../../resources/places/rann-of-kutch_result.json";
import rishikesh from "../../resources/places/rishikesh_result.json";
import shillong from "../../resources/places/shillong_result.json";
import shimla from "../../resources/places/shimla_result.json";
import sohra from "../../resources/places/sohra_result.json";
import spitiValley from "../../resources/places/spiti-valley_result.json";
import srinagar from "../../resources/places/srinagar_result.json";
import tawang from "../../resources/places/tawang_result.json";
import udaipur from "../../resources/places/udaipur_result.json";
import wayanad from "../../resources/places/wayanad_result.json";
import ziroValley from "../../resources/places/ziro-valley_result.json";

export type DestinationRecord = {
  destination_id: string;
  destination_slug: string;
  destination_name: string;
  state_or_ut: string | null;
  country: string;
  region: string;
  short_description?: string;
  description?: string;
  best_months: number[];
  recommended_days?: number | null;
  best_time_to_visit?: string;
  known_for: string[];
  travel_tips: string[];
  latitude: number | null;
  longitude: number | null;
  coordinate_verified: boolean;
};

export type CostTier = {
  accommodation: number;
  food: number;
  local_transport: number;
  activities_and_entry_fees: number;
  miscellaneous: number;
  total_per_person: number;
};

export type DestinationCostEstimate = {
  destination_id: string;
  destination_slug: string;
  currency: string;
  cost_basis: string;
  traveller_count: number;
  recommended_days: number;
  budget: CostTier;
  moderate: CostTier;
  premium: CostTier;
};

export type ItineraryStop = {
  stop_id: string;
  stop_order: number;
  place_name: string;
  place_type: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  coordinate_verified: boolean;
  estimated_visit_duration: string;
  travel_time_from_previous: string;
  travel_mode: string;
  suggested_activity: string;
  entry_fee: number | null;
  practical_notes: string;
};

export type ItineraryTemplateDay = {
  itinerary_day_id: string;
  itinerary_id: string;
  destination_id: string;
  destination_slug: string;
  day_number: number;
  day_title: string;
  day_description: string;
  stops: ItineraryStop[];
};

export type ItineraryTemplate = {
  itinerary_id: string;
  destination_id: string;
  destination_slug: string;
  template_name: string;
  duration_days: number;
  overview: string;
  route_summary: string;
  suitable_for: string[];
  difficulty_level: string;
};

export type DestinationSource = {
  source_id: string;
  destination_id: string;
  destination_slug: string;
  source_title: string;
  source_url: string;
  publisher: string;
  source_type: string;
  claims_supported: string[];
  accessed_date: string;
};

export type DestinationImageRecord = string | Record<string, unknown>;

export type DestinationCatalogEntry = {
  destination: DestinationRecord;
  cost_estimate: DestinationCostEstimate;
  itinerary_template: ItineraryTemplate;
  itinerary_days: ItineraryTemplateDay[];
  images: DestinationImageRecord[];
  sources: DestinationSource[];
};

export type DestinationSummary = {
  id: string;
  slug: string;
  name: string;
  location: string;
  stateOrUt?: string;
  country: string;
  description: string;
  category: string;
  knownFor?: string[];
  image?: string;
  imageUrl?: string;
  duration?: string;
};

export type DestinationSearchOptions = {
  query?: string;
  region?: string;
};

export interface DestinationCatalogRepository {
  list(): Promise<DestinationSummary[]>;
  search(options?: DestinationSearchOptions): Promise<DestinationSummary[]>;
  getById(id?: string | null): Promise<DestinationCatalogEntry | null>;
  getBySlug(slug?: string | null): Promise<DestinationCatalogEntry | null>;
  getCostEstimate(id?: string | null): Promise<DestinationCostEstimate | null>;
  getItineraryTemplate(id?: string | null): Promise<{
    template: ItineraryTemplate;
    days: ItineraryTemplateDay[];
  } | null>;
  getFeatured(): Promise<DestinationSummary | null>;
}

const requiredSections = [
  "destination",
  "cost_estimate",
  "itinerary_template",
  "itinerary_days",
  "images",
  "sources",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(path: string, expectation: string): never {
  throw new Error(
    `Invalid destination catalogue data at ${path}: expected ${expectation}.`,
  );
}

function recordAt(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) return fail(path, "an object");
  return value;
}

function stringAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim().length === 0)
    return fail(`${path}.${key}`, "a non-empty string");
  return value;
}

function textAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string {
  const value = record[key];
  if (value === undefined || value === null) return "";
  if (typeof value !== "string")
    return fail(`${path}.${key}`, "a string when provided");
  return value;
}

function numberAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    return fail(`${path}.${key}`, "a finite number");
  return value;
}

function optionalNumberAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value))
    return fail(`${path}.${key}`, "a finite number or null");
  return value;
}

function booleanAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): boolean {
  const value = record[key];
  if (typeof value !== "boolean") return fail(`${path}.${key}`, "a boolean");
  return value;
}

function stringArrayAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string[] {
  const value = record[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return fail(`${path}.${key}`, "an array of strings");
  }
  return value;
}

function optionalStringArrayAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string[] {
  if (record[key] === undefined || record[key] === null) return [];
  return stringArrayAt(record, key, path);
}

function optionalMonthArrayAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number[] {
  const value = record[key];
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value))
    return fail(`${path}.${key}`, "an array of month numbers when provided");
  return value.map((month, index) => {
    if (
      typeof month !== "number" ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {
      return fail(
        `${path}.${key}[${index}]`,
        "a month number from 1 through 12",
      );
    }
    return month;
  });
}

function optionalPositiveIntegerAt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    return fail(`${path}.${key}`, "a positive integer or null");
  }
  return value;
}

function parseCostTier(value: unknown, path: string): CostTier {
  const record = recordAt(value, path);
  return {
    accommodation: numberAt(record, "accommodation", path),
    food: numberAt(record, "food", path),
    local_transport: numberAt(record, "local_transport", path),
    activities_and_entry_fees: numberAt(
      record,
      "activities_and_entry_fees",
      path,
    ),
    miscellaneous: numberAt(record, "miscellaneous", path),
    total_per_person: numberAt(record, "total_per_person", path),
  };
}

function parseStop(value: unknown, path: string): ItineraryStop {
  const record = recordAt(value, path);
  return {
    stop_id: stringAt(record, "stop_id", path),
    stop_order: numberAt(record, "stop_order", path),
    place_name: stringAt(record, "place_name", path),
    place_type: stringAt(record, "place_type", path),
    description: textAt(record, "description", path),
    latitude: optionalNumberAt(record, "latitude", path),
    longitude: optionalNumberAt(record, "longitude", path),
    coordinate_verified:
      record.coordinate_verified === undefined
        ? false
        : booleanAt(record, "coordinate_verified", path),
    estimated_visit_duration: textAt(record, "estimated_visit_duration", path),
    travel_time_from_previous: textAt(
      record,
      "travel_time_from_previous",
      path,
    ),
    travel_mode: textAt(record, "travel_mode", path),
    suggested_activity: textAt(record, "suggested_activity", path),
    entry_fee: optionalNumberAt(record, "entry_fee", path),
    practical_notes: textAt(record, "practical_notes", path),
  };
}

function parseItineraryDay(value: unknown, path: string): ItineraryTemplateDay {
  const record = recordAt(value, path);
  const rawStops = record.stops;
  if (!Array.isArray(rawStops)) return fail(`${path}.stops`, "an array");
  return {
    itinerary_day_id: stringAt(record, "itinerary_day_id", path),
    itinerary_id: stringAt(record, "itinerary_id", path),
    destination_id: stringAt(record, "destination_id", path),
    destination_slug: stringAt(record, "destination_slug", path),
    day_number: numberAt(record, "day_number", path),
    day_title: stringAt(record, "day_title", path),
    day_description: textAt(record, "day_description", path),
    stops: rawStops.map((stop, index) =>
      parseStop(stop, `${path}.stops[${index}]`),
    ),
  };
}

function assertUnique(values: string[], path: string): void {
  if (new Set(values).size !== values.length) fail(path, "unique identifiers");
}

export function parseDestinationCatalogEntry(
  value: unknown,
  sourceName: string,
): DestinationCatalogEntry {
  const root = recordAt(value, sourceName);
  const actualSections = Object.keys(root).sort();
  const expectedSections = [...requiredSections].sort();
  if (
    actualSections.length !== expectedSections.length ||
    actualSections.some((section, index) => section !== expectedSections[index])
  ) {
    fail(sourceName, `the six sections ${requiredSections.join(", ")}`);
  }

  const destinationPath = `${sourceName}.destination`;
  const destination = recordAt(root.destination, destinationPath);
  const parsedDestination: DestinationRecord = {
    destination_id: stringAt(destination, "destination_id", destinationPath),
    destination_slug: stringAt(
      destination,
      "destination_slug",
      destinationPath,
    ),
    destination_name: stringAt(
      destination,
      "destination_name",
      destinationPath,
    ),
    state_or_ut:
      destination.state_or_ut === undefined || destination.state_or_ut === null
        ? null
        : stringAt(destination, "state_or_ut", destinationPath),
    country: stringAt(destination, "country", destinationPath),
    region: stringAt(destination, "region", destinationPath),
    short_description: textAt(
      destination,
      "short_description",
      destinationPath,
    ),
    description: textAt(destination, "description", destinationPath),
    best_months: optionalMonthArrayAt(
      destination,
      "best_months",
      destinationPath,
    ),
    recommended_days: optionalPositiveIntegerAt(
      destination,
      "recommended_days",
      destinationPath,
    ),
    best_time_to_visit: textAt(
      destination,
      "best_time_to_visit",
      destinationPath,
    ),
    known_for: optionalStringArrayAt(destination, "known_for", destinationPath),
    travel_tips: optionalStringArrayAt(
      destination,
      "travel_tips",
      destinationPath,
    ),
    latitude: optionalNumberAt(destination, "latitude", destinationPath),
    longitude: optionalNumberAt(destination, "longitude", destinationPath),
    coordinate_verified:
      destination.coordinate_verified === undefined
        ? false
        : booleanAt(destination, "coordinate_verified", destinationPath),
  };

  const costPath = `${sourceName}.cost_estimate`;
  const rawCost = recordAt(root.cost_estimate, costPath);
  const costEstimate: DestinationCostEstimate = {
    destination_id: stringAt(rawCost, "destination_id", costPath),
    destination_slug: stringAt(rawCost, "destination_slug", costPath),
    currency: stringAt(rawCost, "currency", costPath),
    cost_basis: stringAt(rawCost, "cost_basis", costPath),
    traveller_count: numberAt(rawCost, "traveller_count", costPath),
    recommended_days: numberAt(rawCost, "recommended_days", costPath),
    budget: parseCostTier(rawCost.budget, `${costPath}.budget`),
    moderate: parseCostTier(rawCost.moderate, `${costPath}.moderate`),
    premium: parseCostTier(rawCost.premium, `${costPath}.premium`),
  };
  for (const [tierName, tier] of Object.entries({
    budget: costEstimate.budget,
    moderate: costEstimate.moderate,
    premium: costEstimate.premium,
  })) {
    const categories = [
      tier.accommodation,
      tier.food,
      tier.local_transport,
      tier.activities_and_entry_fees,
      tier.miscellaneous,
    ];
    if (
      categories.some((amount) => amount < 0) ||
      categories.reduce((total, amount) => total + amount, 0) !==
        tier.total_per_person
    ) {
      fail(
        `${costPath}.${tierName}`,
        "non-negative costs that reconcile with total_per_person",
      );
    }
  }
  if (costEstimate.traveller_count < 1 || costEstimate.recommended_days < 1) {
    fail(costPath, "positive traveller and duration counts");
  }

  const templatePath = `${sourceName}.itinerary_template`;
  const rawTemplate = recordAt(root.itinerary_template, templatePath);
  const template: ItineraryTemplate = {
    itinerary_id: stringAt(rawTemplate, "itinerary_id", templatePath),
    destination_id: stringAt(rawTemplate, "destination_id", templatePath),
    destination_slug: stringAt(rawTemplate, "destination_slug", templatePath),
    template_name: stringAt(rawTemplate, "template_name", templatePath),
    duration_days: numberAt(rawTemplate, "duration_days", templatePath),
    overview: textAt(rawTemplate, "overview", templatePath),
    route_summary: textAt(rawTemplate, "route_summary", templatePath),
    suitable_for: stringArrayAt(rawTemplate, "suitable_for", templatePath),
    difficulty_level: textAt(rawTemplate, "difficulty_level", templatePath),
  };
  if (!Number.isInteger(template.duration_days) || template.duration_days < 1) {
    fail(`${templatePath}.duration_days`, "a positive integer");
  }

  if (!Array.isArray(root.itinerary_days))
    fail(`${sourceName}.itinerary_days`, "an array");
  const itineraryDays = root.itinerary_days.map((day, index) =>
    parseItineraryDay(day, `${sourceName}.itinerary_days[${index}]`),
  );
  const daysByNumber = [...itineraryDays].sort(
    (a, b) => a.day_number - b.day_number,
  );
  const dayIds = itineraryDays.map((day) => day.itinerary_day_id);
  const stopIds = itineraryDays.flatMap((day) =>
    day.stops.map((stop) => stop.stop_id),
  );
  assertUnique(dayIds, `${sourceName}.itinerary_days`);
  assertUnique(stopIds, `${sourceName}.itinerary_days.stops`);

  if (
    costEstimate.destination_id !== parsedDestination.destination_id ||
    template.destination_id !== parsedDestination.destination_id ||
    costEstimate.destination_slug !== parsedDestination.destination_slug ||
    template.destination_slug !== parsedDestination.destination_slug
  ) {
    fail(sourceName, "matching destination foreign keys");
  }
  if (itineraryDays.length !== template.duration_days) {
    fail(
      `${sourceName}.itinerary_days`,
      `exactly ${template.duration_days} template days`,
    );
  }
  itineraryDays.forEach((day, index) => {
    if (
      day.destination_id !== parsedDestination.destination_id ||
      day.destination_slug !== parsedDestination.destination_slug ||
      day.itinerary_id !== template.itinerary_id ||
      day.day_number !== index + 1
    ) {
      fail(
        `${sourceName}.itinerary_days[${index}]`,
        "matching itinerary and destination foreign keys and ordered day numbers",
      );
    }
    if (
      day.stops.length === 0 ||
      day.stops.some((stop, stopIndex) => stop.stop_order !== stopIndex + 1)
    ) {
      fail(
        `${sourceName}.itinerary_days[${index}].stops`,
        "a complete, ordered stop list",
      );
    }
  });
  if (daysByNumber.some((day, index) => day.day_number !== index + 1)) {
    fail(`${sourceName}.itinerary_days`, "consecutive day numbers");
  }

  if (!Array.isArray(root.images)) fail(`${sourceName}.images`, "an array");
  const images = root.images.map((image, index) => {
    if (typeof image === "string" || isRecord(image)) return image;
    return fail(`${sourceName}.images[${index}]`, "a string or image object");
  });

  if (!Array.isArray(root.sources)) fail(`${sourceName}.sources`, "an array");
  const sources: DestinationSource[] = root.sources.map((source, index) => {
    const path = `${sourceName}.sources[${index}]`;
    const record = recordAt(source, path);
    const sourceUrl =
      record.source_url === undefined
        ? stringAt(record, "url", path)
        : stringAt(record, "source_url", path);
    const claimsSupported =
      record.claims_supported === undefined
        ? [stringAt(record, "claim_supported", path)]
        : stringArrayAt(record, "claims_supported", path);
    const accessedDate =
      record.accessed_date === undefined
        ? stringAt(record, "verified_date", path)
        : stringAt(record, "accessed_date", path);
    const parsed: DestinationSource = {
      source_id: stringAt(record, "source_id", path),
      destination_id: stringAt(record, "destination_id", path),
      destination_slug: stringAt(record, "destination_slug", path),
      source_title: stringAt(record, "source_title", path),
      source_url: /^https?:\/\//i.test(sourceUrl)
        ? sourceUrl
        : `https://${sourceUrl}`,
      publisher:
        record.publisher === undefined
          ? stringAt(record, "source_title", path)
          : stringAt(record, "publisher", path),
      source_type: stringAt(record, "source_type", path),
      claims_supported: claimsSupported,
      accessed_date: accessedDate,
    };
    if (
      parsed.destination_id !== parsedDestination.destination_id ||
      parsed.destination_slug !== parsedDestination.destination_slug
    ) {
      fail(path, "matching destination foreign keys");
    }
    return parsed;
  });
  assertUnique(
    sources.map((source) => source.source_id),
    `${sourceName}.sources`,
  );

  return {
    destination: parsedDestination,
    cost_estimate: costEstimate,
    itinerary_template: template,
    itinerary_days: itineraryDays,
    images,
    sources,
  };
}

function toSummary(entry: DestinationCatalogEntry): DestinationSummary {
  const { destination } = entry;
  const location = [destination.state_or_ut, destination.country]
    .filter(Boolean)
    .join(", ");
  const image = entry.images
    .map((item) => {
      if (typeof item === "string") return item.trim();
      const localImagePath = item.local_image_path;
      if (typeof localImagePath === "string" && localImagePath.trim()) {
        return localImagePath.trim();
      }
      for (const key of ["url", "image_url", "src", "uri"]) {
        const value = item[key];
        if (typeof value === "string" && value.trim()) return value.trim();
      }
      return "";
    })
    .find(
      (value) =>
        /^https?:\/\//i.test(value) ||
        /^assets\/images\/places\//i.test(value),
    );
  const imageUrl = entry.images
    .map((item) => {
      if (typeof item === "string") return item.trim();
      for (const key of ["url", "image_url", "src", "uri"]) {
        const value = item[key];
        if (typeof value === "string" && value.trim()) return value.trim();
      }
      return "";
    })
    .find((value) => /^https?:\/\//i.test(value));
  return {
    id: destination.destination_id,
    slug: destination.destination_slug,
    name: destination.destination_name,
    location,
    ...(destination.state_or_ut
      ? { stateOrUt: destination.state_or_ut }
      : {}),
    country: destination.country,
    description: destination.short_description || destination.description || "",
    category: destination.region,
    knownFor: destination.known_for,
    ...(image ? { image } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(destination.recommended_days
      ? { duration: `${destination.recommended_days} days` }
      : {}),
  };
}

const bundledDestinationFiles: { name: string; value: unknown }[] = [
  { name: "manali.json", value: manali },
  { name: "leh-ladakh.json", value: lehLadakh },
  { name: "alappuzha_result.json", value: alappuzha },
  { name: "auli_result.json", value: auli },
  { name: "bhubaneswar_result.json", value: bhubaneswar },
  { name: "bodh-gaya_result.json", value: bodhGaya },
  { name: "coorg_result.json", value: coorg },
  { name: "dalhousie_result.json", value: dalhousie },
  { name: "darjeeling_result.json", value: darjeeling },
  { name: "dharamshala_result.json", value: dharamshala },
  { name: "gangtok_result.json", value: gangtok },
  { name: "gir-national-park_result.json", value: girNationalPark },
  { name: "goa_result.json", value: goa },
  { name: "gokarna_result.json", value: gokarna },
  { name: "gulmarg_result.json", value: gulmarg },
  { name: "hampi_result.json", value: hampi },
  { name: "jaipur_result.json", value: jaipur },
  { name: "jaisalmer_result.json", value: jaisalmer },
  { name: "jodhpur_result.json", value: jodhpur },
  { name: "kanha-national-park_result.json", value: kanhaNationalPark },
  { name: "kaziranga_result.json", value: kaziranga },
  { name: "khajuraho_result.json", value: khajuraho },
  { name: "kochi_result.json", value: kochi },
  { name: "kodaikanal_result.json", value: kodaikanal },
  { name: "kohima_result.json", value: kohima },
  { name: "konark_result.json", value: konark },
  { name: "leh_result.json", value: leh },
  { name: "majuli_result.json", value: majuli },
  { name: "mount-abu_result.json", value: mountAbu },
  { name: "munnar_result.json", value: munnar },
  { name: "mussoorie_result.json", value: mussoorie },
  { name: "mysuru_result.json", value: mysuru },
  { name: "nainital_result.json", value: nainital },
  { name: "nalanda_result.json", value: nalanda },
  { name: "ooty_result.json", value: ooty },
  { name: "orchha_result.json", value: orchha },
  { name: "pachmarhi_result.json", value: pachmarhi },
  { name: "pahalgam_result.json", value: pahalgam },
  { name: "puducherry_result.json", value: puducherry },
  { name: "puri_result.json", value: puri },
  { name: "rajgir_result.json", value: rajgir },
  { name: "rann-of-kutch_result.json", value: rannOfKutch },
  { name: "rishikesh_result.json", value: rishikesh },
  { name: "shillong_result.json", value: shillong },
  { name: "shimla_result.json", value: shimla },
  { name: "sohra_result.json", value: sohra },
  { name: "spiti-valley_result.json", value: spitiValley },
  { name: "srinagar_result.json", value: srinagar },
  { name: "tawang_result.json", value: tawang },
  { name: "udaipur_result.json", value: udaipur },
  { name: "wayanad_result.json", value: wayanad },
  { name: "ziro-valley_result.json", value: ziroValley },
];

class LocalDestinationCatalogRepository implements DestinationCatalogRepository {
  private parsedEntries: DestinationCatalogEntry[] | null = null;

  private getEntries(): DestinationCatalogEntry[] {
    if (this.parsedEntries) return this.parsedEntries;
    const entries = bundledDestinationFiles.map(({ name, value }) =>
      parseDestinationCatalogEntry(value, name),
    );
    assertUnique(
      entries.map((entry) => entry.destination.destination_id),
      "destination IDs",
    );
    assertUnique(
      entries.map((entry) => entry.destination.destination_slug),
      "destination slugs",
    );
    assertUnique(
      entries.map((entry) => entry.itinerary_template.itinerary_id),
      "itinerary IDs",
    );
    this.parsedEntries = entries;
    return entries;
  }

  async list(): Promise<DestinationSummary[]> {
    return this.getEntries()
      .map(toSummary)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async search(
    options: DestinationSearchOptions = {},
  ): Promise<DestinationSummary[]> {
    const query = options.query?.trim().toLocaleLowerCase() ?? "";
    const region = options.region?.trim().toLocaleLowerCase() ?? "";
    return this.getEntries()
      .filter(({ destination }) => {
        const matchesRegion =
          !region || destination.region.toLocaleLowerCase() === region;
        const searchableText = [
          destination.destination_name,
          destination.state_or_ut ?? "",
          destination.country,
          destination.region,
          destination.short_description ?? "",
          destination.description ?? "",
          ...destination.known_for,
          ...destination.travel_tips,
        ]
          .join(" ")
          .toLocaleLowerCase();
        return matchesRegion && (!query || searchableText.includes(query));
      })
      .map(toSummary)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getById(id?: string | null): Promise<DestinationCatalogEntry | null> {
    return (
      this.getEntries().find(
        (entry) => entry.destination.destination_id === id,
      ) ?? null
    );
  }

  async getBySlug(
    slug?: string | null,
  ): Promise<DestinationCatalogEntry | null> {
    return (
      this.getEntries().find(
        (entry) => entry.destination.destination_slug === slug,
      ) ?? null
    );
  }

  async getCostEstimate(
    id?: string | null,
  ): Promise<DestinationCostEstimate | null> {
    return (await this.getById(id))?.cost_estimate ?? null;
  }

  async getItineraryTemplate(id?: string | null): Promise<{
    template: ItineraryTemplate;
    days: ItineraryTemplateDay[];
  } | null> {
    const entry = await this.getById(id);
    return entry
      ? { template: entry.itinerary_template, days: entry.itinerary_days }
      : null;
  }

  async getFeatured(): Promise<DestinationSummary | null> {
    return (await this.list())[0] ?? null;
  }
}

export const destinationCatalog: DestinationCatalogRepository =
  new LocalDestinationCatalogRepository();

export function toDestinationSummary(
  entry: DestinationCatalogEntry,
): DestinationSummary {
  return toSummary(entry);
}

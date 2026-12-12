import type { SymbolViewProps } from "expo-symbols";

import type { DestinationSummary } from "@/services/destinationCatalogService";

export type PopularDestinationCategory = {
  label: string;
  query: string;
  keywords: string[];
  icon: SymbolViewProps["name"];
};

const popularCategoryDefinitions: PopularDestinationCategory[] = [
  {
    label: "Mountains",
    query: "mountain",
    keywords: ["mountain", "himalaya", "alpine", "pass"],
    icon: { ios: "mountain.2.fill", android: "landscape", web: "landscape" },
  },
  {
    label: "Beaches",
    query: "beach",
    keywords: ["beach", "coast", "shore", "island"],
    icon: { ios: "water.waves", android: "beach_access", web: "beach_access" },
  },
  {
    label: "Heritage",
    query: "heritage",
    keywords: ["heritage", "temple", "monastery", "fort", "palace", "culture"],
    icon: {
      ios: "building.columns.fill",
      android: "account_balance",
      web: "account_balance",
    },
  },
  {
    label: "Adventure",
    query: "adventure",
    keywords: ["adventure", "trek", "ski", "paraglid", "rafting", "climb"],
    icon: { ios: "figure.hiking", android: "hiking", web: "hiking" },
  },
  {
    label: "Lakes & rivers",
    query: "lake",
    keywords: ["lake", "river", "waterfall", "spring"],
    icon: { ios: "water.waves", android: "water", web: "water" },
  },
  {
    label: "Wildlife",
    query: "wildlife",
    keywords: ["wildlife", "safari", "national park", "sanctuary", "tiger", "bird"],
    icon: { ios: "pawprint.fill", android: "pets", web: "pets" },
  },
  {
    label: "Spiritual",
    query: "spiritual",
    keywords: ["spiritual", "temple", "ashram", "pilgrim", "meditation", "buddhist"],
    icon: { ios: "sparkles", android: "temple_buddhist", web: "temple_buddhist" },
  },
  {
    label: "Desert",
    query: "desert",
    keywords: ["desert", "dune", "rann", "arid", "sand"],
    icon: { ios: "sun.max.fill", android: "wb_sunny", web: "wb_sunny" },
  },
  {
    label: "Family",
    query: "family",
    keywords: ["family", "kids", "children", "zoo", "theme park"],
    icon: { ios: "figure.2.and.child.holdinghands", android: "family_restroom", web: "family_restroom" },
  },
  {
    label: "Waterfalls",
    query: "waterfall",
    keywords: ["waterfall", "falls", "cascade"],
    icon: { ios: "drop.fill", android: "waterfall_chart", web: "waterfall_chart" },
  },
];

function getSearchableText(destination: DestinationSummary): string {
  return [destination.description, ...(destination.knownFor ?? [])]
    .join(" ")
    .toLocaleLowerCase();
}

export function getAvailablePopularCategories(
  destinations: DestinationSummary[],
): PopularDestinationCategory[] {
  return popularCategoryDefinitions.filter((category) =>
    destinations.some((destination) =>
      matchesPopularCategory(destination, category),
    ),
  );
}

export function matchesPopularCategory(
  destination: DestinationSummary,
  category: PopularDestinationCategory,
): boolean {
  const searchableText = getSearchableText(destination);
  return category.keywords.some((keyword) => searchableText.includes(keyword));
}

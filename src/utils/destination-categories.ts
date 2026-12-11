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

export type TripStatus = 'UPCOMING' | 'ONGOING' | 'PAST';

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export type Trip = {
  id: string;
  destination: string;
  title: string;
  country: string | null;
  startDate: string;
  endDate: string;
  travelers: number;
  estimatedBudget: number;
  currency: 'INR';
  description: string;
  status: TripStatus;
};

export type ItineraryItem = {
  id: string;
  tripId: string;
  day: number;
  date: string;
  title: string;
  activities: string[];
};

export type PlaceItem = {
  id: string;
  tripId: string;
  name: string;
  location: string;
  saved?: boolean;
};

export type ExpenseItem = {
  id: string;
  tripId: string;
  category: 'Travel' | 'Food' | 'Sightseeing' | 'Stay' | 'Shopping' | 'Other';
  description: string;
  amount: number;
};

export type Destination = {
  id: string;
  name: string;
  location: string;
  description: string;
  image: string;
  rating: number;
  reviews: number;
  pricePerPerson: number;
  duration: string;
  category: string;
  included: string[];
};

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  tripId?: string;
};

export const dummyUser: User = {
  id: 'USER001',
  name: 'Hare Krishna Singh',
  email: 'harekrishna@gmail.com',
  phone: '+91 9876543210',
};

export const defaultTrip: Trip = {
  id: 'TRIP001',
  destination: 'Goa',
  title: 'Goa Getaway',
  country: 'India',
  startDate: '2026-12-15',
  endDate: '2026-12-20',
  travelers: 2,
  estimatedBudget: 25000,
  currency: 'INR',
  description: 'Enjoy beautiful beaches and explore Goa.',
  status: 'UPCOMING',
};

export const defaultItinerary: ItineraryItem[] = [
  {
    id: 'ACT001',
    tripId: 'TRIP001',
    day: 1,
    date: '2026-12-15',
    title: 'Arrival and Beaches',
    activities: ['Hotel check-in', 'Relax at Calangute Beach', 'Dinner at beach shack'],
  },
  {
    id: 'ACT002',
    tripId: 'TRIP001',
    day: 2,
    date: '2026-12-16',
    title: 'Sightseeing',
    activities: ['Visit Fort Aguada', 'Explore Baga Beach'],
  },
];

export const defaultPlaces: PlaceItem[] = [
  { id: 'PLACE001', tripId: 'TRIP001', name: 'Baga Beach', location: 'Goa', saved: true },
  { id: 'PLACE002', tripId: 'TRIP001', name: 'Fort Aguada', location: 'Goa', saved: true },
  { id: 'PLACE003', tripId: 'TRIP001', name: 'Dudhsagar Falls', location: 'Goa', saved: false },
];

export const defaultExpenses: ExpenseItem[] = [
  { id: 'EXP001', tripId: 'TRIP001', category: 'Travel', description: 'Train and local transport', amount: 5000 },
  { id: 'EXP002', tripId: 'TRIP001', category: 'Food', description: 'Food expenses', amount: 3500 },
  { id: 'EXP003', tripId: 'TRIP001', category: 'Sightseeing', description: 'Entry tickets', amount: 2000 },
];

export const destinations: Destination[] = [
  {
    id: 'DEST001',
    name: 'Goa',
    location: 'India',
    description: 'Coastal escapes with beaches and nightlife.',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    rating: 4.8,
    reviews: 1280,
    pricePerPerson: 2400,
    duration: '4 days / 3 nights',
    category: 'Beaches',
    included: ['Beach resort stay', 'Local transfers', 'Sightseeing guide'],
  },
  {
    id: 'DEST002',
    name: 'Bali',
    location: 'Indonesia',
    description: 'Temple gardens and tropical serenity.',
    image: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1200&q=80',
    rating: 4.9,
    reviews: 980,
    pricePerPerson: 3100,
    duration: '5 days / 4 nights',
    category: 'Nature',
    included: ['Villa stay', 'Airport pickup', 'Adventure tour'],
  },
  {
    id: 'DEST003',
    name: 'Paris',
    location: 'France',
    description: 'Historic streets and romantic views.',
    image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80',
    rating: 4.7,
    reviews: 1120,
    pricePerPerson: 4200,
    duration: '6 days / 5 nights',
    category: 'Culture',
    included: ['City tour', 'Hotel stay', 'Museum pass'],
  },
];

export const getDestinationById = (id: string) => destinations.find((item) => item.id === id) ?? destinations[0];

export const defaultNotifications: NotificationItem[] = [
  {
    id: 'NOT001',
    title: 'Trip reminder',
    message: 'Your Goa getaway starts in 5 days.',
    time: '2 hours ago',
    read: false,
    tripId: 'TRIP001',
  },
];

export const formatCurrency = (value: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

export const formatPrice = (value: number) => formatCurrency(value, 'INR');

export const formatDate = (dateString: string) =>
  new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(dateString));

export const formatDateRange = (startDate: string, endDate: string) => `${formatDate(startDate)} - ${formatDate(endDate)}`;

export const getStatusColor = (status: TripStatus) => {
  if (status === 'UPCOMING') return '#155EEF';
  if (status === 'ONGOING') return '#12B76A';
  return '#667085';
};

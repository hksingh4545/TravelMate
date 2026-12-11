export type TripStatus = 'UPCOMING' | 'ONGOING' | 'PAST';
export type TripRole = 'owner' | 'admin' | 'member';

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
  memberCount?: number;
  estimatedBudget: number;
  currency: string;
  coverImageUrl?: string | null;
  description: string;
  status: TripStatus;
  membershipRole?: TripRole;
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

export const formatExpenseCurrency = (value: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export const formatPrice = (value: number) => formatCurrency(value, 'INR');

export const formatDate = (dateString: string) =>
  new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(dateString));

export const formatDateRange = (startDate: string, endDate: string) => `${formatDate(startDate)} - ${formatDate(endDate)}`;

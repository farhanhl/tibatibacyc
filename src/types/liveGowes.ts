export interface LiveRider {
  id: string;
  name: string;
  lat: number;
  lng: number;
  accuracy?: number | null;
  speed?: number | null;
  heading?: number | null;
  color: string;
  joinedAt: string;
  updatedAt: number;
}

export interface LiveGowesDestination {
  isActive: boolean;
  name: string;
  address?: string;
  notes?: string;
  lat: number;
  lng: number;
  updatedAt?: string;
}

export type NavigationTarget =
  | { type: "rider"; riderId: string }
  | { type: "destination" }
  | null;

export interface NavigationRouteInfo {
  points: { lat: number; lng: number }[];
  distanceMeters: number;
  durationMinutes: number;
  isFallback: boolean;
}

export interface LiveGowesRadioPing {
  id: string;
  riderId: string;
  riderName: string;
  color: string;
  text: string;
  createdAt: number;
}

export interface GtaFeedItem {
  id: string;
  text: string;
  accentColor: string;
  createdAt: number;
}

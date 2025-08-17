import { type Landmark, type MapBounds } from "@shared/schema";

export async function fetchLandmarks(bounds: MapBounds): Promise<Landmark[]> {
  const params = new URLSearchParams({
    north: bounds.north.toString(),
    south: bounds.south.toString(),
    east: bounds.east.toString(),
    west: bounds.west.toString(),
  });

  const response = await fetch(`/api/landmarks?${params}`);
  if (!response.ok) {
    throw new Error("Failed to fetch landmarks");
  }
  
  return response.json();
}

export async function fetchScotlandLandmarks(): Promise<Landmark[]> {
  const response = await fetch("/api/landmarks/scotland");
  if (!response.ok) {
    throw new Error("Failed to fetch Scotland landmarks");
  }
  
  return response.json();
}

export async function searchLandmarks(query: string): Promise<Landmark[]> {
  const params = new URLSearchParams({ q: query });
  
  const response = await fetch(`/api/landmarks/search?${params}`);
  if (!response.ok) {
    throw new Error("Failed to search landmarks");
  }
  
  return response.json();
}

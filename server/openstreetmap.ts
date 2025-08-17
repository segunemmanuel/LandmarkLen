// Server-side OpenStreetMap/Nominatim API integration for monument discovery

export interface Monument {
  id: string;
  title: string;
  description: string;
  lat: number;
  lng: number;
  distance: number; // in kilometers
  type: string;
  address: string;
  importance: number;
  wikidata?: string;
  wikipedia?: string;
}

// Calculate distance between two coordinates using Haversine formula
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Geocode a postcode to get coordinates
export async function geocodePostcode(postcode: string): Promise<{ lat: number; lng: number; address: string } | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(postcode)}&countrycodes=gb&addressdetails=1&limit=1`,
      {
        headers: {
          'User-Agent': 'Landmarks Explorer App/1.0 (https://replit.com)'
        }
      }
    );
    
    if (!response.ok) {
      console.error('Geocoding response not ok:', response.status, response.statusText);
      return null;
    }
    
    const data = await response.json();
    
    if (!Array.isArray(data) || data.length === 0) {
      console.warn('No geocoding results found for postcode:', postcode);
      return null;
    }
    
    const result = data[0];
    if (!result.lat || !result.lon) {
      console.warn('Invalid geocoding result:', result);
      return null;
    }
    
    return {
      lat: parseFloat(result.lat),
      lng: parseFloat(result.lon),
      address: result.display_name || 'Unknown address'
    };
  } catch (error) {
    console.error('Error geocoding postcode:', error);
    return null;
  }
}

// Search for monuments and historical sites near coordinates using Overpass API
export async function searchMonumentsNearby(
  lat: number, 
  lng: number, 
  radiusKm: number = 10
): Promise<Monument[]> {
  try {
    // Create a comprehensive Overpass query for historical sites and monuments
    const overpassQuery = `
      [out:json][timeout:25];
      (
        node["historic"~"^(monument|memorial|castle|ruins|archaeological_site|building|manor|church|abbey|cathedral|fort)$"](around:${radiusKm * 1000},${lat},${lng});
        way["historic"~"^(monument|memorial|castle|ruins|archaeological_site|building|manor|church|abbey|cathedral|fort)$"](around:${radiusKm * 1000},${lat},${lng});
        relation["historic"~"^(monument|memorial|castle|ruins|archaeological_site|building|manor|church|abbey|cathedral|fort)$"](around:${radiusKm * 1000},${lat},${lng});
        node["tourism"="attraction"]["historic"](around:${radiusKm * 1000},${lat},${lng});
        way["tourism"="attraction"]["historic"](around:${radiusKm * 1000},${lat},${lng});
        node["amenity"="place_of_worship"](around:${radiusKm * 1000},${lat},${lng});
        way["amenity"="place_of_worship"](around:${radiusKm * 1000},${lat},${lng});
      );
      out center;
    `;

    const response = await fetch(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Landmarks Explorer App/1.0 (https://replit.com)'
        },
        body: `data=${encodeURIComponent(overpassQuery)}`
      }
    );

    if (!response.ok) {
      console.error('Overpass API response not ok:', response.status, response.statusText);
      return [];
    }

    const data = await response.json();
    
    if (!data.elements || !Array.isArray(data.elements)) {
      console.warn('No elements found in Overpass response');
      return [];
    }

    const monuments: Monument[] = [];
    
    for (const element of data.elements) {
      const elementLat = element.lat || element.center?.lat;
      const elementLng = element.lon || element.center?.lon;
      
      if (!elementLat || !elementLng || !element.tags) {
        continue;
      }

      // Skip elements without names unless they're significant
      if (!element.tags.name && !element.tags['name:en'] && element.tags.historic !== 'castle') {
        continue;
      }

      const distance = calculateDistance(lat, lng, elementLat, elementLng);
      
      // Skip very distant results
      if (distance > radiusKm) {
        continue;
      }

      const title = element.tags.name || 
                   element.tags['name:en'] || 
                   `${capitalizeFirst(element.tags.historic || element.tags.tourism || element.tags.amenity || 'Historic Site')}`;

      const monument: Monument = {
        id: `${element.type}_${element.id}`,
        title,
        description: formatDescription(element.tags),
        lat: elementLat,
        lng: elementLng,
        distance: Math.round(distance * 100) / 100,
        type: element.tags.historic || element.tags.tourism || element.tags.amenity || 'monument',
        address: formatAddress(element.tags),
        importance: calculateImportance(element.tags, distance),
        wikidata: element.tags.wikidata,
        wikipedia: element.tags.wikipedia
      };
      
      monuments.push(monument);
    }
    
    // Remove duplicates and sort by distance
    const uniqueMonuments = Array.from(
      new Map(monuments.map(m => [m.id, m])).values()
    );
    
    return uniqueMonuments
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 50); // Limit to 50 results
      
  } catch (error) {
    console.error('Error searching monuments:', error);
    return [];
  }
}

// Helper functions
function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).replace('_', ' ');
}

function formatDescription(tags: Record<string, string>): string {
  // Try to build a meaningful description from available tags
  const parts = [];
  
  if (tags.description) {
    parts.push(tags.description);
  } else {
    // Build description from available tags
    if (tags.historic) {
      parts.push(`Historic ${tags.historic.replace('_', ' ')}`);
    }
    if (tags.tourism) {
      parts.push(capitalizeFirst(tags.tourism));
    }
    if (tags.amenity === 'place_of_worship') {
      parts.push('Place of worship');
    }
    if (tags.religion) {
      parts.push(`(${capitalizeFirst(tags.religion)})`);
    }
    if (tags['start_date']) {
      parts.push(`Built: ${tags['start_date']}`);
    }
    if (tags.architect) {
      parts.push(`Architect: ${tags.architect}`);
    }
  }
  
  return parts.length > 0 ? parts.join('. ') : 'Historical landmark';
}

function formatAddress(tags: Record<string, string>): string {
  const parts = [];
  
  if (tags['addr:housename']) parts.push(tags['addr:housename']);
  if (tags['addr:housenumber']) parts.push(tags['addr:housenumber']);
  if (tags['addr:street']) parts.push(tags['addr:street']);
  if (tags['addr:city']) parts.push(tags['addr:city']);
  if (tags['addr:postcode']) parts.push(tags['addr:postcode']);
  
  return parts.length > 0 ? parts.join(', ') : 'Address not available';
}

function calculateImportance(tags: Record<string, string>, distance: number): number {
  let score = 1.0;
  
  // Boost score for well-known monuments
  if (tags.wikidata) score += 0.5;
  if (tags.wikipedia) score += 0.3;
  if (tags.heritage) score += 0.4;
  if (tags.historic === 'castle') score += 0.6;
  if (tags.historic === 'monument') score += 0.4;
  if (tags.tourism === 'attraction') score += 0.3;
  if (tags['unesco:inscription_date']) score += 0.8;
  if (tags.name) score += 0.2;
  
  // Reduce score based on distance (closer = higher score)
  score = score / (1 + distance * 0.1);
  
  return Math.round(score * 100) / 100;
}

// Search monuments by postcode
export async function searchMonumentsByPostcode(postcode: string): Promise<Monument[]> {
  const location = await geocodePostcode(postcode);
  
  if (!location) {
    throw new Error('Invalid postcode or location not found');
  }
  
  return searchMonumentsNearby(location.lat, location.lng, 15); // 15km radius
}
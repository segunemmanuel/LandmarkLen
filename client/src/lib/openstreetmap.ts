// OpenStreetMap/Nominatim API integration for monument discovery
export interface NominatimPlace {
  place_id: number;
  licence: string;
  osm_type: string;
  osm_id: number;
  boundingbox: string[];
  lat: string;
  lon: string;
  display_name: string;
  class: string;
  type: string;
  importance: number;
  icon?: string;
  extratags?: Record<string, string>;
}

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
    // Add User-Agent header as required by Nominatim
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(postcode)}&countrycodes=gb&addressdetails=1&limit=1`,
      {
        headers: {
          'User-Agent': 'Landmarks Explorer App'
        }
      }
    );
    
    if (!response.ok) {
      console.error('Geocoding response not ok:', response.status, response.statusText);
      throw new Error(`Geocoding failed with status ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Geocoding response:', data);
    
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

// Search for monuments and historical sites near coordinates
export async function searchMonumentsNearby(
  lat: number, 
  lng: number, 
  radiusKm: number = 10
): Promise<Monument[]> {
  try {
    // Search for various types of historical sites and monuments
    const queries = [
      'historic=monument',
      'historic=memorial',
      'historic=castle',
      'historic=ruins',
      'historic=archaeological_site',
      'tourism=attraction',
      'amenity=place_of_worship',
      'historic=building'
    ];

    const allMonuments: Monument[] = [];
    
    // Make multiple requests for different types of monuments
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://overpass-api.de/api/interpreter?data=[out:json][timeout:25];(node[${query}](around:${radiusKm * 1000},${lat},${lng});way[${query}](around:${radiusKm * 1000},${lat},${lng});relation[${query}](around:${radiusKm * 1000},${lat},${lng}););out center;`
        );
        
        if (response.ok) {
          const data = await response.json();
          
          if (data.elements) {
            for (const element of data.elements) {
              const elementLat = element.lat || element.center?.lat;
              const elementLng = element.lon || element.center?.lon;
              
              if (elementLat && elementLng && element.tags) {
                const distance = calculateDistance(lat, lng, elementLat, elementLng);
                
                const monument: Monument = {
                  id: `${element.type}_${element.id}`,
                  title: element.tags.name || element.tags['name:en'] || `${element.tags.historic || element.tags.tourism || 'Historic Site'}`,
                  description: element.tags.description || 
                              element.tags.tourism || 
                              element.tags.historic || 
                              element.tags.amenity || 
                              'Historical landmark',
                  lat: elementLat,
                  lng: elementLng,
                  distance: Math.round(distance * 100) / 100,
                  type: element.tags.historic || element.tags.tourism || element.tags.amenity || 'monument',
                  address: formatAddress(element.tags),
                  importance: calculateImportance(element.tags, distance),
                  wikidata: element.tags.wikidata,
                  wikipedia: element.tags.wikipedia
                };
                
                allMonuments.push(monument);
              }
            }
          }
        }
      } catch (error) {
        console.warn(`Error fetching ${query}:`, error);
      }
    }
    
    // Remove duplicates and sort by distance
    const uniqueMonuments = Array.from(
      new Map(allMonuments.map(m => [m.id, m])).values()
    );
    
    return uniqueMonuments
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 50); // Limit to 50 results
      
  } catch (error) {
    console.error('Error searching monuments:', error);
    return [];
  }
}

// Format address from OSM tags
function formatAddress(tags: Record<string, string>): string {
  const parts = [];
  
  if (tags['addr:housename']) parts.push(tags['addr:housename']);
  if (tags['addr:housenumber']) parts.push(tags['addr:housenumber']);
  if (tags['addr:street']) parts.push(tags['addr:street']);
  if (tags['addr:city']) parts.push(tags['addr:city']);
  if (tags['addr:postcode']) parts.push(tags['addr:postcode']);
  
  return parts.length > 0 ? parts.join(', ') : 'Address not available';
}

// Calculate importance score based on tags and distance
function calculateImportance(tags: Record<string, string>, distance: number): number {
  let score = 1.0;
  
  // Boost score for well-known monuments
  if (tags.wikidata) score += 0.5;
  if (tags.wikipedia) score += 0.3;
  if (tags.heritage) score += 0.4;
  if (tags.historic === 'castle') score += 0.6;
  if (tags.historic === 'monument') score += 0.4;
  if (tags.tourism === 'attraction') score += 0.3;
  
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
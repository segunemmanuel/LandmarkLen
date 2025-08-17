import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertLandmarkSchema, type WikipediaResponse, type WikipediaPage, type MapBounds } from "@shared/schema";
import { z } from "zod";

const WIKIPEDIA_API_BASE = "https://en.wikipedia.org/api/rest_v1";
const WIKIPEDIA_API_URL = "https://en.wikipedia.org/w/api.php";

async function fetchLandmarksFromWikipedia(bounds: MapBounds): Promise<WikipediaPage[]> {
  try {
    // Use Wikipedia's geosearch to find articles with coordinates in the bounds
    const geoSearchUrl = new URL(WIKIPEDIA_API_URL);
    geoSearchUrl.searchParams.set("action", "query");
    geoSearchUrl.searchParams.set("format", "json");
    geoSearchUrl.searchParams.set("list", "geosearch");
    geoSearchUrl.searchParams.set("gscoord", `${(bounds.north + bounds.south) / 2}|${(bounds.east + bounds.west) / 2}`);
    geoSearchUrl.searchParams.set("gsradius", "10000"); // 10km radius (max allowed)
    geoSearchUrl.searchParams.set("gslimit", "50");
    geoSearchUrl.searchParams.set("origin", "*");

    const geoResponse = await fetch(geoSearchUrl.toString());
    const geoData = await geoResponse.json();

    if (!geoData.query?.geosearch) {
      return [];
    }

    // Get page IDs from geosearch
    const pageIds = geoData.query.geosearch.map((item: any) => item.pageid).slice(0, 10);
    
    if (pageIds.length === 0) {
      return [];
    }

    // Fetch detailed page information
    const detailsUrl = new URL(WIKIPEDIA_API_URL);
    detailsUrl.searchParams.set("action", "query");
    detailsUrl.searchParams.set("format", "json");
    detailsUrl.searchParams.set("pageids", pageIds.join("|"));
    detailsUrl.searchParams.set("prop", "extracts|pageimages|coordinates|info");
    detailsUrl.searchParams.set("exintro", "1");
    detailsUrl.searchParams.set("explaintext", "1");
    detailsUrl.searchParams.set("exsectionformat", "plain");
    detailsUrl.searchParams.set("piprop", "thumbnail");
    detailsUrl.searchParams.set("pithumbsize", "300");
    detailsUrl.searchParams.set("inprop", "url");
    detailsUrl.searchParams.set("origin", "*");

    const detailsResponse = await fetch(detailsUrl.toString());
    const detailsData: WikipediaResponse = await detailsResponse.json();

    if (!detailsData.query?.pages) {
      return [];
    }

    return Object.values(detailsData.query.pages).filter(page => 
      page.coordinates && 
      page.coordinates.length > 0 &&
      page.extract &&
      page.extract.trim().length > 0
    );
  } catch (error) {
    console.error("Error fetching landmarks from Wikipedia:", error);
    return [];
  }
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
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

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Get landmarks specifically for Scotland
  app.get("/api/landmarks/scotland", async (req, res) => {
    try {
      // Fixed bounds for Scotland
      const scotlandBounds = {
        north: 60.861,   // Shetland Islands
        south: 54.634,   // Southern Scotland
        east: -0.728,    // Eastern Scotland  
        west: -8.648     // Western Scotland/Hebrides
      };

      // Check cached landmarks first
      const cachedLandmarks = await storage.getLandmarksByBounds(scotlandBounds);
      
      if (cachedLandmarks.length > 0) {
        return res.json(cachedLandmarks);
      }

      // Multiple search centers to cover Scotland better
      const searchCenters = [
        { lat: 55.9533, lon: -3.1883, name: "Edinburgh" },     // Edinburgh
        { lat: 55.8642, lon: -4.2518, name: "Glasgow" },       // Glasgow  
        { lat: 57.4778, lon: -4.2247, name: "Inverness" },     // Inverness
        { lat: 56.4907, lon: -4.2026, name: "Stirling" },      // Stirling
        { lat: 56.0720, lon: -3.1251, name: "St Andrews" },    // St Andrews
        { lat: 55.7781, lon: -3.3360, name: "Peebles" },       // Scottish Borders
        { lat: 57.0500, lon: -2.9000, name: "Aberdeen" },      // Aberdeen
      ];

      const allPages = new Map();
      const landmarks = [];

      // Search around each major Scottish location
      for (const center of searchCenters) {
        try {
          const centerBounds = {
            north: center.lat + 0.5,
            south: center.lat - 0.5,
            east: center.lon + 0.5,
            west: center.lon - 0.5
          };
          
          const pages = await fetchLandmarksFromWikipedia(centerBounds);
          pages.forEach(page => {
            if (!allPages.has(page.pageid)) {
              allPages.set(page.pageid, page);
            }
          });
        } catch (error) {
          console.error(`Error fetching landmarks for ${center.name}:`, error);
        }
      }

      const centerLat = (scotlandBounds.north + scotlandBounds.south) / 2;
      const centerLon = (scotlandBounds.east + scotlandBounds.west) / 2;

      for (const page of Array.from(allPages.values())) {
        if (!page.coordinates || page.coordinates.length === 0) continue;

        const coord = page.coordinates[0];
        
        // Check if we already have this landmark
        const existing = await storage.getLandmarkByPageId(page.pageid);
        if (existing) {
          landmarks.push(existing);
          continue;
        }

        const distance = calculateDistance(centerLat, centerLon, coord.lat, coord.lon);

        const landmarkData = {
          title: page.title,
          extract: page.extract || "No description available.",
          fullUrl: page.fullurl,
          thumbnailUrl: page.thumbnail?.source || null,
          latitude: coord.lat,
          longitude: coord.lon,
          distance: distance,
          pageId: page.pageid,
        };

        try {
          const landmark = await storage.createLandmark(landmarkData);
          landmarks.push(landmark);
        } catch (error) {
          console.error("Error saving landmark:", error);
        }
      }

      // Sort by distance
      landmarks.sort((a, b) => (a.distance || 0) - (b.distance || 0));

      res.json(landmarks);
    } catch (error) {
      console.error("Error fetching Scotland landmarks:", error);
      res.status(500).json({ message: "Failed to fetch Scotland landmarks" });
    }
  });

  // Get landmarks for map bounds
  app.get("/api/landmarks", async (req, res) => {
    try {
      const boundsSchema = z.object({
        north: z.string().transform(Number),
        south: z.string().transform(Number),
        east: z.string().transform(Number),
        west: z.string().transform(Number),
      });

      const bounds = boundsSchema.parse(req.query);
      
      // First check if we have cached landmarks for this area
      const cachedLandmarks = await storage.getLandmarksByBounds(bounds);
      
      if (cachedLandmarks.length > 0) {
        return res.json(cachedLandmarks);
      }

      // Fetch from Wikipedia if no cached data
      const wikipediaPages = await fetchLandmarksFromWikipedia(bounds);
      const landmarks = [];

      const centerLat = (bounds.north + bounds.south) / 2;
      const centerLon = (bounds.east + bounds.west) / 2;

      for (const page of wikipediaPages) {
        if (!page.coordinates || page.coordinates.length === 0) continue;

        const coord = page.coordinates[0];
        
        // Check if we already have this landmark
        const existing = await storage.getLandmarkByPageId(page.pageid);
        if (existing) {
          landmarks.push(existing);
          continue;
        }

        const distance = calculateDistance(centerLat, centerLon, coord.lat, coord.lon);

        const landmarkData = {
          title: page.title,
          extract: page.extract || "No description available.",
          fullUrl: page.fullurl,
          thumbnailUrl: page.thumbnail?.source || null,
          latitude: coord.lat,
          longitude: coord.lon,
          distance: distance,
          pageId: page.pageid,
        };

        try {
          const landmark = await storage.createLandmark(landmarkData);
          landmarks.push(landmark);
        } catch (error) {
          console.error("Error saving landmark:", error);
        }
      }

      // Sort by distance
      landmarks.sort((a, b) => (a.distance || 0) - (b.distance || 0));

      res.json(landmarks);
    } catch (error) {
      console.error("Error fetching landmarks:", error);
      res.status(500).json({ message: "Failed to fetch landmarks" });
    }
  });

  // Search landmarks
  app.get("/api/landmarks/search", async (req, res) => {
    try {
      const { q } = req.query;
      
      if (!q || typeof q !== "string") {
        return res.status(400).json({ message: "Search query is required" });
      }

      const landmarks = await storage.searchLandmarks(q);
      res.json(landmarks);
    } catch (error) {
      console.error("Error searching landmarks:", error);
      res.status(500).json({ message: "Failed to search landmarks" });
    }
  });

  // Monument endpoints for postcode-based searches
  app.get("/api/monuments/postcode/:postcode", async (req, res) => {
    try {
      const { postcode } = req.params;
      
      if (!postcode) {
        return res.status(400).json({ error: "Postcode is required" });
      }

      // Import the server-side OpenStreetMap search function
      const { searchMonumentsByPostcode } = await import("./openstreetmap.js");
      
      const monuments = await searchMonumentsByPostcode(postcode);
      
      // Store monuments in cache for future searches
      for (const monument of monuments) {
        await storage.createMonument({
          id: monument.id,
          title: monument.title,
          description: monument.description,
          latitude: monument.lat,
          longitude: monument.lng,
          distance: monument.distance,
          type: monument.type,
          address: monument.address,
          importance: monument.importance,
          wikidata: monument.wikidata,
          wikipedia: monument.wikipedia,
        });
      }
      
      res.json(monuments);
    } catch (error) {
      console.error("Error searching monuments by postcode:", error);
      res.status(500).json({ error: "Failed to search monuments by postcode" });
    }
  });

  app.get("/api/monuments/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      
      if (!query || query.length < 3) {
        return res.json([]);
      }

      const monuments = await storage.searchMonuments(query);
      res.json(monuments);
    } catch (error) {
      console.error("Error searching monuments:", error);
      res.status(500).json({ error: "Failed to search monuments" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

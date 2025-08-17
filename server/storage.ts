import { type Landmark, type Monument, type InsertLandmark, type InsertMonument } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getLandmarksByBounds(bounds: { north: number; south: number; east: number; west: number }): Promise<Landmark[]>;
  createLandmark(landmark: InsertLandmark): Promise<Landmark>;
  getLandmarkByPageId(pageId: number): Promise<Landmark | undefined>;
  searchLandmarks(query: string): Promise<Landmark[]>;
  clearLandmarks(): Promise<void>;
  
  // Monument methods
  getMonumentsByPostcode(postcode: string): Promise<Monument[]>;
  createMonument(monument: InsertMonument): Promise<Monument>;
  searchMonuments(query: string): Promise<Monument[]>;
  clearMonuments(): Promise<void>;
}

export class MemStorage implements IStorage {
  private landmarks: Map<string, Landmark>;
  private monuments: Map<string, Monument>;

  constructor() {
    this.landmarks = new Map();
    this.monuments = new Map();
  }

  async getLandmarksByBounds(bounds: { north: number; south: number; east: number; west: number }): Promise<Landmark[]> {
    return Array.from(this.landmarks.values()).filter(landmark => 
      landmark.latitude >= bounds.south &&
      landmark.latitude <= bounds.north &&
      landmark.longitude >= bounds.west &&
      landmark.longitude <= bounds.east
    );
  }

  async createLandmark(insertLandmark: InsertLandmark): Promise<Landmark> {
    const id = randomUUID();
    const landmark: Landmark = { 
      ...insertLandmark, 
      id,
      thumbnailUrl: insertLandmark.thumbnailUrl || null,
      distance: insertLandmark.distance || null
    };
    this.landmarks.set(id, landmark);
    return landmark;
  }

  async getLandmarkByPageId(pageId: number): Promise<Landmark | undefined> {
    return Array.from(this.landmarks.values()).find(
      landmark => landmark.pageId === pageId
    );
  }

  async searchLandmarks(query: string): Promise<Landmark[]> {
    const searchTerm = query.toLowerCase();
    return Array.from(this.landmarks.values()).filter(landmark =>
      landmark.title.toLowerCase().includes(searchTerm) ||
      landmark.extract.toLowerCase().includes(searchTerm)
    );
  }

  async clearLandmarks(): Promise<void> {
    this.landmarks.clear();
  }

  async getMonumentsByPostcode(postcode: string): Promise<Monument[]> {
    // This method will be called by the API route which handles the actual OSM fetching
    // For now, return monuments from cache
    return Array.from(this.monuments.values());
  }

  async createMonument(insertMonument: InsertMonument): Promise<Monument> {
    const monument: Monument = { 
      ...insertMonument,
      distance: insertMonument.distance || null,
      wikidata: insertMonument.wikidata || null,
      wikipedia: insertMonument.wikipedia || null
    };
    this.monuments.set(monument.id, monument);
    return monument;
  }

  async searchMonuments(query: string): Promise<Monument[]> {
    const searchTerm = query.toLowerCase();
    return Array.from(this.monuments.values()).filter(monument =>
      monument.title.toLowerCase().includes(searchTerm) ||
      monument.description.toLowerCase().includes(searchTerm) ||
      monument.address.toLowerCase().includes(searchTerm)
    );
  }

  async clearMonuments(): Promise<void> {
    this.monuments.clear();
  }
}

export const storage = new MemStorage();

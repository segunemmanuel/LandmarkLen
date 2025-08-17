import { sql } from "drizzle-orm";
import { pgTable, text, varchar, real, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const landmarks = pgTable("landmarks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  extract: text("extract").notNull(),
  fullUrl: text("full_url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  distance: real("distance"),
  pageId: integer("page_id").notNull().unique(),
});

// New monuments table for OpenStreetMap data
export const monuments = pgTable("monuments", {
  id: varchar("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  distance: real("distance"),
  type: text("type").notNull(),
  address: text("address").notNull(),
  importance: real("importance").notNull(),
  wikidata: text("wikidata"),
  wikipedia: text("wikipedia"),
});

export const insertLandmarkSchema = createInsertSchema(landmarks).omit({
  id: true,
});

export const insertMonumentSchema = createInsertSchema(monuments);

export type InsertLandmark = z.infer<typeof insertLandmarkSchema>;
export type Landmark = typeof landmarks.$inferSelect;
export type InsertMonument = z.infer<typeof insertMonumentSchema>;
export type Monument = typeof monuments.$inferSelect;

// Wikipedia API response types
export interface WikipediaPage {
  pageid: number;
  title: string;
  extract: string;
  fullurl: string;
  thumbnail?: {
    source: string;
  };
  coordinates?: Array<{
    lat: number;
    lon: number;
  }>;
}

export interface WikipediaResponse {
  query: {
    pages: Record<string, WikipediaPage>;
  };
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

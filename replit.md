# Landmarks Explorer Application

## Overview

This is a full-stack web application that displays interactive landmarks and monuments on a map using both Wikipedia's API and OpenStreetMap's free APIs. The application features a responsive design with a React frontend using Leaflet for maps, and an Express.js backend that integrates with Wikipedia's geosearch API and OpenStreetMap's Overpass API. Users can explore landmarks by navigating the map, search for monuments by postcode, and view detailed information including distances and historical details.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety and modern development patterns
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **UI Components**: Shadcn/ui component library built on Radix UI primitives for accessible, customizable components
- **Styling**: Tailwind CSS with CSS variables for theming and responsive design
- **Maps**: React Leaflet for interactive map functionality with custom markers and popups
- **Build Tool**: Vite for fast development and optimized production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **API Design**: RESTful endpoints for landmark retrieval and search functionality
- **Development**: Hot module replacement and development server integration with Vite

### Database Schema
- **Landmarks Table**: Stores Wikipedia landmark data with fields for title, description, coordinates, Wikipedia metadata, and unique page identifiers
- **Monuments Table**: Stores OpenStreetMap monument data with fields for title, description, coordinates, type, address, importance score, and optional Wikipedia/Wikidata links
- **ORM**: Drizzle ORM provides type-safe database queries and schema management
- **Migrations**: Database migrations managed through Drizzle Kit

### Data Storage Strategy
- **Primary Storage**: PostgreSQL database for persistent landmark data
- **Fallback Storage**: In-memory storage implementation for development and testing
- **Caching**: Client-side caching through React Query with 5-minute stale time for optimal performance

### API Integration
- **Wikipedia API**: Fetches landmark data using Wikipedia's geosearch and page detail APIs for general landmark discovery
- **OpenStreetMap APIs**: 
  - **Nominatim API**: Geocodes UK postcodes to coordinates for location-based searches
  - **Overpass API**: Retrieves detailed monument and historical site data including castles, memorials, historic buildings, and places of worship
- **Dual Search Modes**: Users can switch between Wikipedia landmarks (map-based) and OpenStreetMap monuments (postcode-based)
- **Distance Calculation**: Haversine formula implementation for accurate distance measurements between postcodes and monuments
- **Geospatial Queries**: Retrieves landmarks within specified map bounds and monuments within radius of postcodes
- **Data Processing**: Transforms both Wikipedia and OpenStreetMap responses into application-specific objects
- **Error Handling**: Comprehensive error handling for API failures, geocoding errors, and data validation

## External Dependencies

### Core Framework Dependencies
- **@neondatabase/serverless**: PostgreSQL database connectivity optimized for serverless environments
- **drizzle-orm**: Type-safe SQL query builder and ORM
- **express**: Web application framework for the backend API
- **react**: Frontend UI library
- **@tanstack/react-query**: Server state management and caching

### UI and Styling
- **@radix-ui/react-***: Accessible UI primitive components for dialogs, dropdowns, forms, and other interactive elements
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Utility for creating component variants
- **react-leaflet**: React components for Leaflet maps
- **leaflet**: Interactive map library

### Development Tools
- **vite**: Build tool and development server
- **typescript**: Static type checking
- **drizzle-kit**: Database migration and schema management tools
- **@replit/vite-plugin-runtime-error-modal**: Development error overlay
- **@replit/vite-plugin-cartographer**: Development debugging tools

### External API Services
- **Wikipedia APIs**: 
  - **Wikipedia REST API**: Provides structured access to Wikipedia content and metadata
  - **Wikipedia Geosearch API**: Enables location-based article discovery within specified geographic boundaries
  - **Wikipedia Page API**: Retrieves detailed article information including extracts, images, and coordinates
- **OpenStreetMap APIs**:
  - **Nominatim Geocoding API**: Converts UK postcodes to precise coordinates for monument searches
  - **Overpass API**: Queries OpenStreetMap database for historical sites, monuments, castles, memorials, and places of worship with comprehensive filtering and geographic search capabilities

## Recent Changes (August 2025)

### Major Feature Addition: Postcode-Based Monument Search
- **New Search Mode**: Added dedicated postcode search functionality alongside existing Wikipedia landmark discovery
- **OpenStreetMap Integration**: Implemented server-side integration with Nominatim and Overpass APIs for free, comprehensive monument data
- **Distance Calculation**: Added precise distance measurements showing how far each monument is from the searched postcode
- **Enhanced UI**: Created mode switcher allowing users to toggle between "Landmarks" (Wikipedia) and "Postcode Search" (OpenStreetMap) modes
- **Monument Types**: Supports discovery of castles, historic monuments, memorials, ruins, archaeological sites, historic buildings, and places of worship
- **Data Enrichment**: Monument results include type classification, address information, importance scoring, and links to Wikipedia/Wikidata when available
import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { LatLngBounds, DivIcon, LatLng, LatLngExpression } from "leaflet";
import { type Landmark, type MapBounds } from "@shared/schema";
import { ZoomIn, ZoomOut, Navigation, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import "leaflet/dist/leaflet.css";

// Custom marker icon
const createCustomIcon = (color: string = "#1976D2") => new DivIcon({
  className: 'custom-marker',
  html: `<div style="
    width: 20px; 
    height: 20px; 
    background: ${color}; 
    border: 3px solid white; 
    border-radius: 50%; 
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    transition: all 0.2s ease;
  "></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13]
});

interface InteractiveMapProps {
  landmarks: Landmark[];
  selectedLandmark: Landmark | null;
  onLandmarkSelect: (landmark: Landmark) => void;
  onBoundsChange: (bounds: MapBounds) => void;
  className?: string;
}

// Component to handle map events
function MapEventHandler({ onBoundsChange }: { onBoundsChange: (bounds: MapBounds) => void }) {
  const map = useMapEvents({
    moveend: () => {
      const bounds = map.getBounds();
      onBoundsChange({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest()
      });
    },
    zoomend: () => {
      const bounds = map.getBounds();
      onBoundsChange({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest()
      });
    }
  });

  return null;
}

// Component to handle programmatic map movements
function MapController({ selectedLandmark }: { selectedLandmark: Landmark | null }) {
  const map = useMap();

  useEffect(() => {
    if (selectedLandmark) {
      map.setView([selectedLandmark.latitude, selectedLandmark.longitude], 16, {
        animate: true,
        duration: 1
      });
    }
  }, [selectedLandmark, map]);

  return null;
}

export function InteractiveMap({ 
  landmarks, 
  selectedLandmark, 
  onLandmarkSelect, 
  onBoundsChange,
  className 
}: InteractiveMapProps) {
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const mapRef = useRef<any>(null);

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by this browser.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const location = new LatLng(latitude, longitude);
        setCurrentLocation(location);
        
        if (mapRef.current) {
          mapRef.current.setView(location, 14);
        }
        setIsLocating(false);
      },
      (error) => {
        console.error("Error getting location:", error);
        alert("Unable to get your location. Please try again.");
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  };

  const handleZoomIn = () => {
    if (mapRef.current) {
      mapRef.current.zoomIn();
    }
  };

  const handleZoomOut = () => {
    if (mapRef.current) {
      mapRef.current.zoomOut();
    }
  };

  return (
    <div className={`relative ${className}`}>
      <MapContainer
        center={[55.9533, -3.1883] as LatLngExpression} // Default to Edinburgh, Scotland
        zoom={10}
        style={{ height: "100%", width: "100%" }}
        ref={mapRef}
        data-testid="interactive-map"
      >
        <TileLayer
          attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        
        <MapEventHandler onBoundsChange={onBoundsChange} />
        <MapController selectedLandmark={selectedLandmark} />
        
        {/* Current location marker */}
        {currentLocation && (
          <Marker 
            position={currentLocation as LatLngExpression}
            icon={createCustomIcon("#22c55e")}
          >
            <Popup>
              <div className="p-2">
                <h4 className="font-medium text-gray-900">Your Location</h4>
                <p className="text-sm text-gray-600">You are here</p>
              </div>
            </Popup>
          </Marker>
        )}
        
        {/* Landmark markers */}
        {landmarks.map((landmark) => (
          <Marker
            key={landmark.id}
            position={[landmark.latitude, landmark.longitude] as LatLngExpression}
            icon={createCustomIcon(selectedLandmark?.id === landmark.id ? "#FF5722" : "#1976D2")}
            eventHandlers={{
              click: () => onLandmarkSelect(landmark)
            }}
            data-testid={`map-marker-${landmark.pageId}`}
          >
            <Popup>
              <div className="p-2 max-w-xs">
                <h4 className="font-medium text-gray-900 mb-1">{landmark.title}</h4>
                <p className="text-sm text-gray-600 mb-2">
                  {landmark.extract.length > 100 
                    ? `${landmark.extract.slice(0, 100)}...` 
                    : landmark.extract
                  }
                </p>
                <div className="flex items-center justify-between">
                  <button 
                    className="text-primary text-sm hover:underline"
                    onClick={() => onLandmarkSelect(landmark)}
                    data-testid={`popup-view-details-${landmark.pageId}`}
                  >
                    View Details
                  </button>
                  {landmark.fullUrl && (
                    <a
                      href={landmark.fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary text-sm hover:underline"
                      data-testid={`popup-wikipedia-link-${landmark.pageId}`}
                    >
                      Wikipedia
                    </a>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Map Controls */}
      <div className="absolute top-4 right-4 z-10 space-y-2">
        {/* Zoom Controls */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomIn}
            className="block w-10 h-10 hover:bg-gray-50 transition-colors border-b border-gray-200"
            data-testid="button-zoom-in"
          >
            <ZoomIn className="w-4 h-4 text-gray-700" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleZoomOut}
            className="block w-10 h-10 hover:bg-gray-50 transition-colors"
            data-testid="button-zoom-out"
          >
            <ZoomOut className="w-4 h-4 text-gray-700" />
          </Button>
        </div>

        {/* Location Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleGetCurrentLocation}
          disabled={isLocating}
          className="w-10 h-10 bg-white shadow-lg border border-gray-200 hover:bg-gray-50"
          data-testid="button-current-location"
        >
          <Navigation className={`w-4 h-4 text-gray-700 ${isLocating ? 'animate-spin' : ''}`} />
        </Button>

        {/* Layers Button */}
        <Button
          variant="outline"
          size="sm"
          className="w-10 h-10 bg-white shadow-lg border border-gray-200 hover:bg-gray-50"
          data-testid="button-toggle-layers"
        >
          <Layers className="w-4 h-4 text-gray-700" />
        </Button>
      </div>

      {/* Map Attribution */}
      <div className="absolute bottom-4 left-4 z-10 bg-white bg-opacity-90 px-2 py-1 rounded text-xs text-gray-600">
        © <a href="https://www.openstreetmap.org/copyright" className="text-primary hover:underline">OpenStreetMap</a> contributors
      </div>
    </div>
  );
}

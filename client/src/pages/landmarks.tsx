import { useState, useEffect } from "react";
import { type Landmark, type Monument, type MapBounds } from "@shared/schema";
import { LandmarksSidebar } from "@/components/sidebar/landmarks-sidebar";
import { PostcodeSearch } from "@/components/postcode-search";
import { InteractiveMap } from "@/components/map/interactive-map";
import { useQuery } from "@tanstack/react-query";
import { fetchLandmarks, fetchScotlandLandmarks } from "@/lib/wikipedia";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation, Search } from "lucide-react";

export default function LandmarksPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<Landmark | null>(null);
  const [selectedMonument, setSelectedMonument] = useState<Monument | null>(null);
  const [showScotlandLandmarks, setShowScotlandLandmarks] = useState(true);
  const [searchMode, setSearchMode] = useState<'landmarks' | 'monuments'>('landmarks');
  const [monuments, setMonuments] = useState<Monument[]>([]);
  const isMobile = useIsMobile();

  const { data: landmarks = [] } = useQuery({
    queryKey: ["/api/landmarks", mapBounds],
    queryFn: () => mapBounds ? fetchLandmarks(mapBounds) : Promise.resolve([]),
    enabled: !!mapBounds && !showScotlandLandmarks,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const { data: scotlandLandmarks = [] } = useQuery({
    queryKey: ["/api/landmarks/scotland"],
    queryFn: fetchScotlandLandmarks,
    enabled: showScotlandLandmarks,
    staleTime: 10 * 60 * 1000, // 10 minutes for Scotland landmarks
  });

  const handleBoundsChange = (bounds: MapBounds) => {
    setMapBounds(bounds);
  };

  const handleLandmarkSelect = (landmark: Landmark) => {
    setSelectedLandmark(landmark);
    setSelectedMonument(null); // Clear monument selection
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const handleMonumentSelect = (monument: Monument) => {
    setSelectedMonument(monument);
    setSelectedLandmark(null); // Clear landmark selection
    setMonuments(prev => {
      // Add the monument to the list if it's not already there
      const exists = prev.some(m => m.id === monument.id);
      return exists ? prev : [...prev, monument];
    });
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const handleToggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleModeSwitch = (mode: 'landmarks' | 'monuments') => {
    setSearchMode(mode);
    setSelectedLandmark(null);
    setSelectedMonument(null);
  };

  const currentLandmarks = showScotlandLandmarks ? scotlandLandmarks : landmarks;

  // Convert monuments to landmark format for map display
  const monumentsAsLandmarks: Landmark[] = monuments.map(monument => ({
    id: monument.id,
    title: monument.title,
    extract: monument.description,
    fullUrl: monument.wikipedia || `https://www.openstreetmap.org/search?query=${encodeURIComponent(monument.title)}`,
    thumbnailUrl: null,
    latitude: monument.latitude,
    longitude: monument.longitude,
    distance: monument.distance,
    pageId: 0, // Not applicable for monuments
  }));

  // Auto-open sidebar on desktop
  useEffect(() => {
    if (!isMobile) {
      setSidebarOpen(true);
    }
  }, [isMobile]);

  return (
    <div className="flex h-screen overflow-hidden" data-testid="landmarks-page">
      {/* Mode Switch Bar */}
      <div className="absolute top-4 left-4 z-50 flex gap-2">
        <Button
          variant={searchMode === 'landmarks' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleModeSwitch('landmarks')}
          className="shadow-lg"
          data-testid="button-landmarks-mode"
        >
          <MapPin className="w-4 h-4 mr-2" />
          Landmarks
        </Button>
        <Button
          variant={searchMode === 'monuments' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleModeSwitch('monuments')}
          className="shadow-lg"
          data-testid="button-monuments-mode"
        >
          <Search className="w-4 h-4 mr-2" />
          Postcode Search
        </Button>
      </div>

      {/* Sidebar Content Based on Mode */}
      {searchMode === 'landmarks' ? (
        <LandmarksSidebar
          isOpen={sidebarOpen}
          onToggle={handleToggleSidebar}
          mapBounds={mapBounds}
          selectedLandmark={selectedLandmark}
          onLandmarkSelect={handleLandmarkSelect}
          showScotlandMode={showScotlandLandmarks}
          onToggleScotlandMode={() => setShowScotlandLandmarks(!showScotlandLandmarks)}
          landmarks={currentLandmarks}
        />
      ) : (
        <div 
          className={`w-80 bg-white shadow-lg border-r border-gray-200 flex flex-col transition-transform duration-300 ease-in-out ${
            isMobile 
              ? `absolute z-30 h-full ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`
              : 'relative'
          }`}
        >
          {/* Mobile Header */}
          {isMobile && (
            <div className="md:hidden flex items-center justify-between p-4 bg-primary text-white">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleToggleSidebar}
                className="text-white hover:bg-primary-dark"
                data-testid="button-toggle-postcode-sidebar"
              >
                <Navigation className="w-5 h-5" />
              </Button>
              <h1 className="font-medium">Monument Search</h1>
              <div className="w-10"></div>
            </div>
          )}

          {/* Desktop Header */}
          {!isMobile && (
            <div className="hidden md:flex items-center justify-between p-4 bg-primary text-white">
              <h1 className="font-medium">Monument Search</h1>
            </div>
          )}

          {/* Postcode Search Content */}
          <div className="flex-1 overflow-y-auto p-4">
            <PostcodeSearch onMonumentSelect={handleMonumentSelect} />
          </div>
        </div>
      )}
      
      <div className="flex-1 relative">
        <InteractiveMap
          landmarks={searchMode === 'landmarks' ? currentLandmarks : monumentsAsLandmarks}
          selectedLandmark={searchMode === 'landmarks' ? selectedLandmark : (selectedMonument ? monumentsAsLandmarks.find(m => m.id === selectedMonument.id) || null : null)}
          onLandmarkSelect={(landmark) => {
            if (searchMode === 'landmarks') {
              handleLandmarkSelect(landmark);
            } else {
              // Find the corresponding monument
              const monument = monuments.find(m => m.id === landmark.id);
              if (monument) {
                handleMonumentSelect(monument);
              }
            }
          }}
          onBoundsChange={handleBoundsChange}
          className="w-full h-full"
        />
      </div>
    </div>
  );
}

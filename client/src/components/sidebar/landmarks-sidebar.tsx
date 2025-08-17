import { useState, useEffect } from "react";
import { Search, X, Menu, Loader2, AlertTriangle, Wifi } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { type Landmark, type MapBounds } from "@shared/schema";
import { fetchLandmarks, searchLandmarks } from "@/lib/wikipedia";
import { LandmarkCard } from "./landmark-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";

interface LandmarksSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  mapBounds: MapBounds | null;
  selectedLandmark: Landmark | null;
  onLandmarkSelect: (landmark: Landmark) => void;
  showScotlandMode?: boolean;
  onToggleScotlandMode?: () => void;
  landmarks?: Landmark[];
}

export function LandmarksSidebar({ 
  isOpen, 
  onToggle, 
  mapBounds, 
  selectedLandmark,
  onLandmarkSelect,
  showScotlandMode = false,
  onToggleScotlandMode,
  landmarks: providedLandmarks
}: LandmarksSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const isMobile = useIsMobile();

  const { 
    data: landmarks = [], 
    isLoading, 
    error,
    refetch 
  } = useQuery({
    queryKey: ["/api/landmarks", mapBounds],
    queryFn: () => mapBounds ? fetchLandmarks(mapBounds) : Promise.resolve([]),
    enabled: !!mapBounds && !showScotlandMode,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Use provided landmarks if available, otherwise use fetched landmarks
  const displayLandmarks = providedLandmarks || landmarks;

  const { 
    data: searchResults = [], 
    isLoading: isSearchLoading 
  } = useQuery({
    queryKey: ["/api/landmarks/search", searchQuery],
    queryFn: () => searchLandmarks(searchQuery),
    enabled: searchQuery.length > 2,
  });

  // Client-side search through current landmarks when searching
  const clientSearchResults = searchQuery.length > 2 
    ? displayLandmarks.filter(landmark =>
        landmark.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        landmark.extract.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  useEffect(() => {
    setIsSearching(searchQuery.length > 2);
  }, [searchQuery]);

  const displayedLandmarks = isSearching ? clientSearchResults : displayLandmarks;
  const showLoading = isLoading && !isSearching;

  return (
    <>
      {/* Mobile Header */}
      {isMobile && (
        <div className="md:hidden absolute top-0 left-0 right-0 z-20 bg-primary text-white p-4">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              className="text-white hover:bg-primary-dark"
              data-testid="button-toggle-sidebar"
            >
              <Menu className="w-5 h-5" />
            </Button>
            <h1 className="font-medium">
              {showScotlandMode ? "Scotland Landmarks" : "Local Landmarks"}
            </h1>
            <div className="w-10"></div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div 
        className={`w-80 bg-white shadow-lg border-r border-gray-200 flex flex-col transition-transform duration-300 ease-in-out ${
          isMobile 
            ? `absolute z-30 h-full ${isOpen ? 'translate-x-0' : '-translate-x-full'}`
            : 'relative'
        }`}
        data-testid="landmarks-sidebar"
      >
        {/* Sidebar Header */}
        <div className="p-6 border-b border-gray-200 bg-primary text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-medium">
                {showScotlandMode ? "Scotland Landmarks" : "Local Landmarks"}
              </h1>
              <p className="text-blue-100 text-sm mt-1">
                {showScotlandMode ? "Explore historic Scotland" : "Explore nearby attractions"}
              </p>
            </div>
            {isMobile && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggle}
                className="text-white hover:bg-primary-dark"
                data-testid="button-close-sidebar"
              >
                <X className="w-5 h-5" />
              </Button>
            )}
          </div>
          
          {/* Scotland Mode Toggle */}
          {onToggleScotlandMode && (
            <div className="mt-4 pt-4 border-t border-blue-400/30">
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleScotlandMode}
                className="text-white hover:bg-primary-dark w-full justify-start"
                data-testid="button-toggle-scotland-mode"
              >
                {showScotlandMode ? "🌍 Explore Other Areas" : "🏴󠁧󠁢󠁳󠁣󠁴󠁿 Discover Scotland"}
              </Button>
            </div>
          )}
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-gray-200">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search landmarks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-landmarks"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          </div>
        </div>

        {/* Landmarks List */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-4">
            
            {/* Loading State */}
            {showLoading && (
              <div className="flex items-center justify-center py-8" data-testid="loading-landmarks">
                <Loader2 className="animate-spin h-8 w-8 text-primary" />
                <span className="ml-3 text-gray-600">Loading landmarks...</span>
              </div>
            )}

            {/* Error State */}
            {error && !showLoading && (
              <div className="text-center py-8" data-testid="error-landmarks">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="text-red-600 w-6 h-6" />
                </div>
                <h3 className="font-medium text-gray-900 mb-2">Unable to load landmarks</h3>
                <p className="text-gray-500 text-sm mb-4">Please check your connection and try again</p>
                <Button onClick={() => refetch()} size="sm" data-testid="button-retry-landmarks">
                  <Wifi className="w-4 h-4 mr-2" />
                  Retry
                </Button>
              </div>
            )}

            {/* Empty State */}
            {!showLoading && !error && displayedLandmarks.length === 0 && mapBounds && (
              <div className="text-center py-8" data-testid="empty-landmarks">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="text-gray-400 w-6 h-6" />
                </div>
                <h3 className="font-medium text-gray-900 mb-2">
                  {isSearching ? "No landmarks found" : "No landmarks in this area"}
                </h3>
                <p className="text-gray-500 text-sm">
                  {isSearching 
                    ? "Try a different search term" 
                    : "Try zooming out or moving to a different location"
                  }
                </p>
              </div>
            )}

            {/* No Map Bounds */}
            {!mapBounds && !showLoading && (
              <div className="text-center py-8" data-testid="no-map-bounds">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="text-gray-400 w-6 h-6" />
                </div>
                <h3 className="font-medium text-gray-900 mb-2">Ready to explore</h3>
                <p className="text-gray-500 text-sm">Move around the map to discover landmarks</p>
              </div>
            )}

            {/* Landmarks Cards */}
            {!showLoading && !error && displayedLandmarks.map((landmark) => (
              <LandmarkCard
                key={landmark.id}
                landmark={landmark}
                onClick={() => onLandmarkSelect(landmark)}
                isSelected={selectedLandmark?.id === landmark.id}
              />
            ))}

          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <p className="text-xs text-gray-500 text-center">
            Data from <span className="font-medium">Wikipedia API</span>
          </p>
        </div>
      </div>

      {/* Mobile Overlay */}
      {isMobile && isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20"
          onClick={onToggle}
          data-testid="sidebar-overlay"
        />
      )}
    </>
  );
}

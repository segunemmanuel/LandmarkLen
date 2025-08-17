import { useState } from "react";
import { Search, MapPin, Navigation, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import type { Monument } from "@shared/schema";

interface PostcodeSearchProps {
  onMonumentSelect: (monument: Monument) => void;
}

export function PostcodeSearch({ onMonumentSelect }: PostcodeSearchProps) {
  const [postcode, setPostcode] = useState("");
  const [searchTriggered, setSearchTriggered] = useState(false);

  const { 
    data: monuments = [], 
    isLoading, 
    error,
    refetch 
  } = useQuery<Monument[]>({
    queryKey: ["/api/monuments/postcode", postcode],
    queryFn: async () => {
      const response = await fetch(`/api/monuments/postcode/${encodeURIComponent(postcode)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch monuments');
      }
      return response.json();
    },
    enabled: searchTriggered && postcode.length > 0,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const handleSearch = () => {
    if (postcode.trim()) {
      setSearchTriggered(true);
      refetch();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const formatDistance = (distance: number) => {
    if (distance < 1) {
      return `${Math.round(distance * 1000)}m`;
    }
    return `${distance.toFixed(1)}km`;
  };

  const getMonumentTypeColor = (type: string) => {
    const typeColors: Record<string, string> = {
      'castle': 'bg-purple-100 text-purple-800',
      'monument': 'bg-blue-100 text-blue-800',
      'memorial': 'bg-gray-100 text-gray-800',
      'ruins': 'bg-yellow-100 text-yellow-800',
      'archaeological_site': 'bg-green-100 text-green-800',
      'attraction': 'bg-pink-100 text-pink-800',
      'place_of_worship': 'bg-indigo-100 text-indigo-800',
      'building': 'bg-orange-100 text-orange-800',
    };
    return typeColors[type] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-4">
      {/* Search Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Find Monuments by Postcode
          </CardTitle>
          <CardDescription>
            Enter a UK postcode to discover historic monuments and landmarks nearby
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="Enter postcode (e.g., SW1A 1AA)"
              value={postcode}
              onChange={(e) => setPostcode(e.target.value.toUpperCase())}
              onKeyPress={handleKeyPress}
              className="flex-1"
              data-testid="input-postcode"
            />
            <Button 
              onClick={handleSearch}
              disabled={!postcode.trim() || isLoading}
              data-testid="button-search-monuments"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {isLoading ? 'Searching...' : 'Search'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error State */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <p className="text-red-600 text-sm">
              {error.message || 'Failed to search monuments. Please check the postcode and try again.'}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Results Section */}
      {searchTriggered && !isLoading && monuments.length === 0 && !error && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="pt-6">
            <p className="text-yellow-700 text-sm">
              No monuments found near this postcode. Try a different location or check the postcode format.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Monuments List */}
      {monuments.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Navigation className="w-5 h-5" />
            Found {monuments.length} monuments near {postcode}
          </h3>
          
          <div className="grid gap-3">
            {monuments.map((monument) => (
              <Card 
                key={monument.id} 
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => onMonumentSelect(monument)}
                data-testid={`card-monument-${monument.id}`}
              >
                <CardContent className="p-4">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 truncate">
                          {monument.title}
                        </h4>
                        <p className="text-sm text-gray-600 line-clamp-2 mt-1">
                          {monument.description}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2 flex-shrink-0">
                        <div className="flex items-center gap-1 text-sm text-gray-500">
                          <Clock className="w-3 h-3" />
                          {formatDistance(monument.distance || 0)}
                        </div>
                        <Badge 
                          variant="secondary" 
                          className={getMonumentTypeColor(monument.type)}
                        >
                          {monument.type.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>

                    {/* Address */}
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate">{monument.address}</span>
                    </div>

                    {/* Wikipedia/Wikidata links */}
                    {(monument.wikipedia || monument.wikidata) && (
                      <div className="flex gap-2">
                        {monument.wikipedia && (
                          <Badge variant="outline" className="text-xs">
                            Wikipedia
                          </Badge>
                        )}
                        {monument.wikidata && (
                          <Badge variant="outline" className="text-xs">
                            Wikidata
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
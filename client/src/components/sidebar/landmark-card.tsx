import { type Landmark } from "@shared/schema";
import { MapPin, ExternalLink } from "lucide-react";

interface LandmarkCardProps {
  landmark: Landmark;
  onClick: () => void;
  isSelected?: boolean;
}

const iconColors = [
  "bg-primary",
  "bg-accent", 
  "bg-green-600",
  "bg-purple-600",
  "bg-indigo-600",
  "bg-yellow-600",
  "bg-pink-600",
  "bg-cyan-600"
];

export function LandmarkCard({ landmark, onClick, isSelected = false }: LandmarkCardProps) {
  const iconColor = iconColors[Math.abs(landmark.pageId) % iconColors.length];
  
  return (
    <div 
      className={`bg-white rounded-lg border transition-all duration-200 cursor-pointer ${
        isSelected 
          ? 'border-primary shadow-md ring-2 ring-primary ring-opacity-20' 
          : 'border-gray-200 hover:shadow-md hover:border-gray-300'
      }`}
      onClick={onClick}
      data-testid={`landmark-card-${landmark.pageId}`}
    >
      <div className="p-4">
        <div className="flex items-start space-x-3">
          <div className={`w-12 h-12 ${iconColor} rounded-lg flex items-center justify-center flex-shrink-0`}>
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-gray-900 truncate" title={landmark.title}>
              {landmark.title}
            </h3>
            {landmark.distance && (
              <p className="text-sm text-gray-600 mt-1">
                {landmark.distance.toFixed(1)} km away
              </p>
            )}
            <p className="text-sm text-gray-500 mt-2 line-clamp-2">
              {landmark.extract}
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center text-xs text-gray-500">
            <MapPin className="w-3 h-3 mr-1" />
            <span>{landmark.latitude.toFixed(4)}, {landmark.longitude.toFixed(4)}</span>
          </div>
          <a
            href={landmark.fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 text-xs flex items-center"
            onClick={(e) => e.stopPropagation()}
            data-testid={`landmark-external-link-${landmark.pageId}`}
          >
            <ExternalLink className="w-3 h-3 mr-1" />
            Wikipedia
          </a>
        </div>
      </div>
    </div>
  );
}

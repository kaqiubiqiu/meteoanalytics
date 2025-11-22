import React, { useEffect, useRef } from 'react';

interface MapComponentProps {
  lat: number;
  lon: number;
  zoom?: number;
}

// We declare L globally because we loaded it via CDN in index.html
declare global {
  interface Window {
    L: any;
  }
}

const MapComponent: React.FC<MapComponentProps> = ({ lat, lon, zoom = 12 }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  useEffect(() => {
    if (mapContainerRef.current && !mapInstanceRef.current && window.L) {
      // Initialize Map
      mapInstanceRef.current = window.L.map(mapContainerRef.current).setView([lat, lon], zoom);

      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(mapInstanceRef.current);

      markerRef.current = window.L.marker([lat, lon]).addTo(mapInstanceRef.current);
    }
  }, []);

  // Update view when lat/lon changes
  useEffect(() => {
    if (mapInstanceRef.current && window.L) {
      mapInstanceRef.current.setView([lat, lon], zoom);
      
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lon]);
      } else {
        markerRef.current = window.L.marker([lat, lon]).addTo(mapInstanceRef.current);
      }
    }
  }, [lat, lon, zoom]);

  return (
    <div 
      ref={mapContainerRef} 
      className="w-full h-full rounded-xl z-0" // Ensure z-index allows interaction
      style={{ minHeight: '300px' }}
    />
  );
};

export default MapComponent;

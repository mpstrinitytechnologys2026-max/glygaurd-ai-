/// <reference types="google.maps" />
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import { Hospital } from '../types';

interface GoogleMapViewProps {
  apiKey: string;
  userCoords: { lat: number; lng: number } | null;
  hospitals: Hospital[];
  selectedHospital: Hospital | null;
  onSelectHospital: (hospital: Hospital | null) => void;
  onQuickDispatch?: (hospital: Hospital) => void;
  onOpenEditBeds?: (hospital: Hospital) => void;
  onRequestDirections?: (hospital: Hospital) => void;
  language?: 'en' | 'ta';
  className?: string;
}

// Controller to smoothly pan and fit map bounds
function MapCenterController({ 
  center, 
  target 
}: { 
  center: { lat: number; lng: number }; 
  target?: { lat: number; lng: number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (target && center) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(center);
      bounds.extend(target);
      map.fitBounds(bounds, { top: 70, right: 50, bottom: 50, left: 50 });
    } else if (center) {
      map.panTo(center);
    }
  }, [map, center, target]);

  return null;
}

// Subcomponent to toggle google.maps.TrafficLayer dynamically
function TrafficLayerControl({ enabled }: { enabled: boolean }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const trafficLayer = new google.maps.TrafficLayer();
    if (enabled) {
      trafficLayer.setMap(map);
    }
    return () => {
      trafficLayer.setMap(null);
    };
  }, [map, enabled]);

  return null;
}

// Live Driving Route Component connecting user location to selected emergency hospital
function LiveRouteDisplay({
  origin,
  destination,
  onRouteCalculated
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteCalculated?: (info: { distance: string; duration: string } | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastKeyRef = useRef<string>('');

  const originLat = origin?.lat;
  const originLng = origin?.lng;
  const destLat = destination?.lat;
  const destLng = destination?.lng;

  useEffect(() => {
    if (!map || originLat == null || originLng == null || destLat == null || destLng == null) return;

    const routeKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}`;
    if (lastKeyRef.current === routeKey) return;
    lastKeyRef.current = routeKey;

    // Clean up previous route
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    let isSubscribed = true;
    const originCoords = { lat: originLat, lng: originLng };
    const destCoords = { lat: destLat, lng: destLng };

    // Attempt modern Route.computeRoutes if library loaded
    if (routesLib && (routesLib as any).Route && (routesLib as any).Route.computeRoutes) {
      const request = {
        origin: { location: { latLng: originCoords } },
        destination: { location: { latLng: destCoords } },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport']
      };

      (routesLib as any).Route.computeRoutes(request)
        .then(({ routes }: { routes: any[] }) => {
          if (!isSubscribed) return;
          if (routes && routes.length > 0) {
            const primaryRoute = routes[0];
            const newPolylines = primaryRoute.createPolylines?.() || [];
            
            if (newPolylines.length > 0) {
              newPolylines.forEach((pl: google.maps.Polyline) => {
                pl.setOptions({
                  strokeColor: '#2563eb',
                  strokeOpacity: 0.9,
                  strokeWeight: 6
                });
                pl.setMap(map);
              });
              polylinesRef.current = newPolylines;
            } else {
              // Direct polyline from path coordinates
              const pathCoords = primaryRoute.path?.map((p: any) => ({
                lat: typeof p.lat === 'function' ? p.lat() : p.lat,
                lng: typeof p.lng === 'function' ? p.lng() : p.lng
              })) || [originCoords, destCoords];

              const polyline = new google.maps.Polyline({
                path: pathCoords,
                strokeColor: '#2563eb',
                strokeOpacity: 0.9,
                strokeWeight: 6,
                map
              });
              polylinesRef.current = [polyline];
            }

            const distKm = (primaryRoute.distanceMeters / 1000).toFixed(1);
            const durationMins = Math.round(primaryRoute.durationMillis / 60000);
            if (onRouteCalculated) {
              onRouteCalculated({
                distance: `${distKm} km`,
                duration: `${durationMins} mins`
              });
            }
            return;
          }
          throw new Error('No route returned');
        })
        .catch(() => {
          if (!isSubscribed) return;
          // Graceful fallback polyline between origin and destination
          const fallbackLine = new google.maps.Polyline({
            path: [originCoords, destCoords],
            strokeColor: '#3b82f6',
            strokeOpacity: 0.8,
            strokeWeight: 5,
            geodesic: true,
            map
          });
          polylinesRef.current = [fallbackLine];
        });
    } else {
      // Fallback geodesic line connecting user to hospital
      const fallbackLine = new google.maps.Polyline({
        path: [originCoords, destCoords],
        strokeColor: '#3b82f6',
        strokeOpacity: 0.8,
        strokeWeight: 5,
        geodesic: true,
        map
      });
      polylinesRef.current = [fallbackLine];
    }

    return () => {
      isSubscribed = false;
      polylinesRef.current.forEach(p => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, originLat, originLng, destLat, destLng, onRouteCalculated]);

  return null;
}

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  apiKey,
  userCoords,
  hospitals,
  selectedHospital,
  onSelectHospital,
  onQuickDispatch,
  onOpenEditBeds,
  onRequestDirections,
  language = 'en',
  className = 'h-full w-full'
}) => {
  const [trafficEnabled, setTrafficEnabled] = useState(true);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite' | 'hybrid'>('roadmap');
  const [liveRouteInfo, setLiveRouteInfo] = useState<{ distance: string; duration: string } | null>(null);

  const [activeCenter, setActiveCenter] = useState<{ lat: number; lng: number }>(() => {
    if (userCoords) return userCoords;
    if (hospitals.length > 0) return { lat: hospitals[0].lat, lng: hospitals[0].lng };
    return { lat: 13.0827, lng: 80.2707 }; // Chennai fallback
  });

  // Keep center updated when userCoords becomes available
  useEffect(() => {
    if (userCoords) {
      setActiveCenter(prev => {
        if (prev && prev.lat === userCoords.lat && prev.lng === userCoords.lng) return prev;
        return userCoords;
      });
    }
  }, [userCoords]);

  // Reset route info when selected hospital changes
  useEffect(() => {
    setLiveRouteInfo(null);
  }, [selectedHospital?.id]);

  const destinationCoords = selectedHospital ? { lat: selectedHospital.lat, lng: selectedHospital.lng } : null;

  const defaultCenter = useMemo(() => {
    if (userCoords) return userCoords;
    if (hospitals.length > 0) return { lat: hospitals[0].lat, lng: hospitals[0].lng };
    return { lat: 13.0827, lng: 80.2707 };
  }, [userCoords, hospitals]);

  const handleRecenterToGps = () => {
    if (userCoords) {
      setActiveCenter({ ...userCoords });
    }
  };

  const getNavigationUrl = (hosp: Hospital) => {
    if (userCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${hosp.lat},${hosp.lng}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${hosp.lat},${hosp.lng}&travelmode=driving`;
  };

  return (
    <div className={`relative rounded-3xl overflow-hidden shadow-inner border border-slate-200 ${className}`}>
      {/* Floating Map Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: GPS Indicator & Hospital Count Badge */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="bg-slate-900/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl shadow-lg border border-white/10 flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-[11px] font-black tracking-wide uppercase">
              {userCoords ? (language === 'ta' ? 'ஜிபிஎஸ் இயங்குகிறது' : 'Live GPS Active') : (language === 'ta' ? 'ஜிபிஎஸ் தேடுகிறது...' : 'Acquiring GPS...')}
            </span>
          </div>

          <div className="bg-white/90 backdrop-blur-md text-slate-800 px-3 py-1.5 rounded-xl shadow-lg border border-slate-200/80 text-[11px] font-bold hidden sm:flex items-center gap-1.5">
            <i className="fas fa-hospital text-red-500"></i>
            <span>{hospitals.length} {language === 'ta' ? 'மருத்துவமனைகள்' : 'Centers'}</span>
          </div>

          {/* Active Live Route ETA indicator */}
          {selectedHospital && (
            <div className="bg-blue-600 text-white px-3 py-1.5 rounded-xl shadow-lg border border-blue-400/30 text-[11px] font-black flex items-center gap-1.5 animate-in fade-in duration-200">
              <i className="fas fa-route text-amber-300"></i>
              <span>{liveRouteInfo?.duration || (selectedHospital.etaMinutes ? `~${selectedHospital.etaMinutes} mins` : 'Driving Route')}</span>
              {liveRouteInfo?.distance && <span className="opacity-80 font-normal">({liveRouteInfo.distance})</span>}
            </div>
          )}
        </div>

        {/* Right: Traffic & Layer Controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto ml-auto">
          {/* Traffic Toggle */}
          <button
            onClick={() => setTrafficEnabled(!trafficEnabled)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-md transition-all flex items-center gap-1.5 ${
              trafficEnabled
                ? 'bg-amber-500 text-white shadow-amber-200'
                : 'bg-white/90 backdrop-blur-md text-slate-700 hover:bg-white'
            }`}
            title="Toggle Live Google Maps Traffic"
          >
            <i className="fas fa-traffic-light"></i>
            <span>{language === 'ta' ? (trafficEnabled ? 'ட்ராஃபிக்: ஆன்' : 'ட்ராஃபிக்: ஆஃப்') : (trafficEnabled ? 'Traffic: ON' : 'Traffic: OFF')}</span>
          </button>

          {/* Map Type Toggle */}
          <button
            onClick={() => setMapType(prev => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))}
            className="bg-white/90 backdrop-blur-md hover:bg-white text-slate-700 px-2.5 py-1.5 rounded-xl text-[11px] font-bold shadow-md transition-all flex items-center gap-1 border border-slate-200"
            title="Toggle Satellite / Normal view"
          >
            <i className={`fas ${mapType === 'roadmap' ? 'fa-satellite' : 'fa-map'}`}></i>
            <span className="hidden sm:inline">{mapType === 'roadmap' ? 'Satellite' : 'Road'}</span>
          </button>

          {/* Recenter GPS Button */}
          {userCoords && (
            <button
              onClick={handleRecenterToGps}
              className="bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-md shadow-sky-200 transition-all flex items-center gap-1.5 active:scale-95"
              title="Recenter to my current location"
            >
              <i className="fas fa-crosshairs"></i>
              <span className="hidden xs:inline">{language === 'ta' ? 'என் இடம்' : 'My GPS'}</span>
            </button>
          )}
        </div>
      </div>

      <APIProvider apiKey={apiKey} libraries={['marker', 'routes', 'places']}>
        <Map
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={defaultCenter}
          defaultZoom={13}
          mapTypeId={mapType}
          gestureHandling="greedy"
          disableDefaultUI={false}
          className="w-full h-full min-h-[350px]"
        >
          {/* Synchronize Map Center and fit bounds if a hospital is selected */}
          <MapCenterController 
            center={activeCenter} 
            target={selectedHospital ? { lat: selectedHospital.lat, lng: selectedHospital.lng } : null} 
          />

          {/* Traffic Overlay */}
          <TrafficLayerControl enabled={trafficEnabled} />

          {/* Live Driving Route Overlay */}
          {userCoords && destinationCoords && (
            <LiveRouteDisplay
              origin={userCoords}
              destination={destinationCoords}
              onRouteCalculated={setLiveRouteInfo}
            />
          )}

          {/* User Live GPS Marker */}
          {userCoords && (
            <AdvancedMarker
              position={{ lat: userCoords.lat, lng: userCoords.lng }}
              title="Your Real-Time Location"
            >
              <div className="relative flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-9 w-9 rounded-full bg-sky-400 opacity-60"></span>
                <div className="relative w-6 h-6 rounded-full bg-sky-600 border-2 border-white shadow-xl flex items-center justify-center text-white">
                  <div className="w-2.5 h-2.5 bg-white rounded-full"></div>
                </div>
              </div>
            </AdvancedMarker>
          )}

          {/* Hospital Advanced Markers */}
          {hospitals.map(h => {
            const isSelected = selectedHospital?.id === h.id;
            const hasIcu = h.icuBedsAvailable > 0;

            return (
              <AdvancedMarker
                key={h.id}
                position={{ lat: h.lat, lng: h.lng }}
                title={h.name}
                onClick={() => onSelectHospital(h)}
              >
                <div
                  className={`relative flex flex-col items-center group cursor-pointer transition-transform duration-200 ${
                    isSelected ? 'scale-125 z-30' : 'hover:scale-110'
                  }`}
                >
                  {/* Bed Badge Tag */}
                  <div
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shadow-md border mb-1 flex items-center gap-1 ${
                      hasIcu
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : 'bg-red-600 text-white border-red-400'
                    }`}
                  >
                    <i className="fas fa-bed-pulse text-[8px]"></i>
                    <span>{h.icuBedsAvailable} ICU</span>
                  </div>

                  {/* Pin Base */}
                  <div
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-xl border-2 border-white transition-colors ${
                      isSelected
                        ? 'bg-red-600 text-white ring-4 ring-red-300'
                        : hasIcu
                        ? 'bg-slate-900 text-emerald-400 hover:bg-red-600 hover:text-white'
                        : 'bg-red-500 text-white'
                    }`}
                  >
                    <i className="fas fa-hospital text-sm"></i>
                  </div>
                  {/* Pin tail */}
                  <div
                    className={`w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] -mt-[1px] ${
                      isSelected
                        ? 'border-t-red-600'
                        : hasIcu
                        ? 'border-t-slate-900'
                        : 'border-t-red-500'
                    }`}
                  ></div>
                </div>
              </AdvancedMarker>
            );
          })}

          {/* Interactive InfoWindow for Selected Hospital */}
          {selectedHospital && (
            <InfoWindow
              position={{ lat: selectedHospital.lat, lng: selectedHospital.lng }}
              onCloseClick={() => onSelectHospital(null)}
              minWidth={280}
              maxWidth={340}
            >
              <div className="p-1 font-sans text-slate-800">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2 mb-2">
                  <div>
                    <span className="inline-block bg-red-100 text-red-700 text-[9px] font-black uppercase px-2 py-0.5 rounded-md mb-1">
                      24/7 Emergency ICU
                    </span>
                    <h4 className="font-black text-sm text-slate-900 leading-snug">
                      {selectedHospital.name}
                    </h4>
                    {selectedHospital.nameTa && language === 'ta' && (
                      <p className="text-[11px] font-bold text-red-800 mt-0.5">
                        {selectedHospital.nameTa}
                      </p>
                    )}
                  </div>
                </div>

                {/* Distance & ETA */}
                <div className="grid grid-cols-2 gap-2 mb-2 bg-slate-50 p-2 rounded-xl text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">
                      {language === 'ta' ? 'தூரம்' : 'Distance'}
                    </span>
                    <span className="font-black text-slate-800">
                      {liveRouteInfo?.distance || (selectedHospital.distanceKm !== undefined ? `${selectedHospital.distanceKm} km` : 'Near')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">
                      {language === 'ta' ? 'பயண நேரம்' : 'Estimated ETA'}
                    </span>
                    <span className="font-black text-emerald-600">
                      {liveRouteInfo?.duration || (selectedHospital.etaMinutes ? `~${selectedHospital.etaMinutes} mins` : 'Immediate')}
                    </span>
                  </div>
                </div>

                {/* Live Bed Count & Roster */}
                <div className="flex items-center justify-between text-xs bg-emerald-50 text-emerald-900 px-3 py-1.5 rounded-xl border border-emerald-100 mb-2">
                  <div className="flex items-center gap-1.5 font-bold">
                    <i className="fas fa-bed text-emerald-600"></i>
                    <span>ICU Beds: <strong>{selectedHospital.icuBedsAvailable}</strong></span>
                  </div>
                  <div className="font-bold text-slate-600">
                    Gen: <strong>{selectedHospital.generalBedsAvailable}</strong>
                  </div>
                </div>

                <div className="text-[11px] text-slate-600 mb-3 bg-indigo-50/50 p-2 rounded-xl border border-indigo-100">
                  <p className="font-bold text-indigo-900 flex items-center gap-1">
                    <i className="fas fa-user-doctor text-indigo-500"></i>
                    <span>{selectedHospital.onDutyDoctor}</span>
                  </p>
                  <p className="text-[10px] text-indigo-600 mt-0.5">{selectedHospital.onDutySpecialty}</p>
                </div>

                {/* 1-Tap Action Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                  <a
                    href={`tel:${selectedHospital.emergencyPhone}`}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-2 rounded-xl text-[11px] text-center flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
                  >
                    <i className="fas fa-phone-volume"></i>
                    <span>{language === 'ta' ? 'அவசர அழைப்பு' : 'Emergency Call'}</span>
                  </a>

                  {/* 1-Tap Google Maps Turn-by-Turn Navigation */}
                  <a
                    href={getNavigationUrl(selectedHospital)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (onRequestDirections) {
                        onRequestDirections(selectedHospital);
                      }
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-2 rounded-xl text-[11px] text-center flex items-center justify-center gap-1.5 shadow-md shadow-blue-200 active:scale-95 transition-all"
                    title="Open Google Maps with turn-by-turn navigation"
                  >
                    <i className="fas fa-diamond-turn-right text-amber-300"></i>
                    <span>{language === 'ta' ? 'Google Maps வழி' : 'Google Nav'}</span>
                  </a>

                  {onQuickDispatch && (
                    <button
                      onClick={() => onQuickDispatch(selectedHospital)}
                      className="col-span-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold py-2 px-3 rounded-xl text-[11px] flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
                    >
                      <i className="fas fa-truck-medical"></i>
                      <span>{language === 'ta' ? 'ஆட்டோ / ஆம்புலன்ஸ் வரவழை' : 'Dispatch Auto / Ambulance'}</span>
                    </button>
                  )}

                  {onOpenEditBeds && (
                    <button
                      onClick={() => onOpenEditBeds(selectedHospital)}
                      className="col-span-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 px-2 rounded-xl text-[10px] flex items-center justify-center gap-1 transition-all"
                    >
                      <i className="fas fa-pen-to-square text-slate-500"></i>
                      <span>{language === 'ta' ? 'படுக்கை நிலை மாற்று' : 'Update Realtime Bed Data'}</span>
                    </button>
                  )}
                </div>
              </div>
            </InfoWindow>
          )}
        </Map>
      </APIProvider>
    </div>
  );
};

export default GoogleMapView;

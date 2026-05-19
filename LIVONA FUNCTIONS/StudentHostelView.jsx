import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import NavBar from '../components/NavBar';
import { useAuth } from '../../../context/AuthContext';
import { supabase } from '../../../lib/supabaseClient';
import '../styles/style.css';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
    Wifi, Zap, Dumbbell, Waves, ShieldCheck, Car,
    Lock, Armchair, Gamepad2, BookOpen, Utensils, Sparkles,
    MapPin, Clock, Navigation, Play, X, ChevronLeft, ChevronRight
} from 'lucide-react';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

// Nile Uni coordinates
const NILE = { lng: 7.401616407973204, lat: 9.017927226846302 };

const amenityIconMap = {
    'wifi': Wifi,
    'free wifi': Wifi,
    'fast wifi': Wifi,
    'power': Zap,
    '24/7 power': Zap,
    'solar power': Zap,
    'electricity': Zap,
    'backup generator': Zap,
    'gym': Dumbbell,
    'gym access': Dumbbell,
    'laundry': Waves,
    'laundry service': Waves,
    'water': Waves,
    'swimming pool': Waves,
    'security': ShieldCheck,
    'parking': Car,
    'smart locks': Lock,
    'rooftop lounge': Armchair,
    'game room': Gamepad2,
    'study area': BookOpen,
    'cafeteria': Utensils,
    'kitchen': Utensils,
    'ac': Sparkles
};

const RideHailingDropdown = ({ location }) => {
    const [isOpen, setIsOpen] = React.useState(false);

    const handleUberClick = () => {
        const encodedLocation = encodeURIComponent(location);
        window.open(`https://m.uber.com/ul/?action=setPickup&dropoff[formatted_address]=${encodedLocation}`, '_blank');
        setIsOpen(false);
    };

    const handleBoltClick = () => {
        const encodedLocation = encodeURIComponent(location);
        window.open(`bolt://?destination_address=${encodedLocation}`, '_blank');
        setTimeout(() => { window.open(`https://bolt.eu/`, '_blank'); }, 500);
        setIsOpen(false);
    };

    return (
        <div className="ride-dropdown-container">
            <button
                className={`ride-dropdown-trigger ${isOpen ? 'active' : ''}`}
                onClick={() => setIsOpen(!isOpen)}
                onBlur={() => setTimeout(() => setIsOpen(false), 200)}
            >
                Ride there <span>🚗</span>
            </button>
            {isOpen && (
                <div className="ride-dropdown-menu">
                    <div className="ride-option" onClick={handleUberClick}>
                        <div className="ride-icon-circle uber-icon">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M0 7.97v4.958c0 1.867 1.302 3.101 3 3.101.826 0 1.562-.316 2.094-.87v.736H6.27V7.97H5.082v4.888c0 1.257-.85 2.106-1.947 2.106-1.11 0-1.946-.827-1.946-2.106V7.971H0zm7.44 0v7.925h1.13v-.725c.521.532 1.257.86 2.06.86a3.006 3.006 0 0 0 3.034-3.01 3.01 3.01 0 0 0-3.033-3.024 2.86 2.86 0 0 0-2.049.861V7.971H7.439zm9.869 2.038c-1.687 0-2.965 1.37-2.965 3 0 1.72 1.334 3.01 3.066 3.01 1.053 0 1.913-.463 2.49-1.233l-.826-.611c-.43.577-.996.847-1.664.847-.973 0-1.753-.7-1.912-1.64h4.697v-.373c0-1.72-1.222-3-2.886-3zm6.295.068c-.634 0-1.098.294-1.381.758v-.713h-1.131v5.774h1.142V12.61c0-.894.544-1.47 1.291-1.47H24v-1.065h-.396zm-6.319.928c.85 0 1.564.588 1.756 1.47H15.52c.203-.882.916-1.47 1.765-1.47zm-6.732.012c1.086 0 1.98.883 1.98 2.004a1.993 1.993 0 0 1-1.98 2.001A1.989 1.989 0 0 1 8.56 13.02a1.99 1.99 0 0 1 1.992-2.004z" />
                            </svg>
                        </div>
                        <div className="ride-text"><h4>Uber</h4><p>Prefilled location</p></div>
                    </div>
                    <div className="ride-option" onClick={handleBoltClick}>
                        <div className="ride-icon-circle bolt-icon">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12.95 0h-5.9c-.93 0-1.8.38-2.4.99L.54 6.1C.2 6.5.01 6.94 0 7.4c-.01.46.18.9.52 1.3l4.13 4.14c.6.61 1.46.99 2.39.99h3.76l-3.21 4.54c-.16.2-.24.44-.24.68 0 .26.09.52.26.7l.45.44c.46.46 1.2.46 1.66 0l9.31-9.3c.6-.6.98-1.46.98-2.39V2.41c0-1.02-.83-1.85-1.85-1.85h-4.06c-.8 0-1.57-.32-2.14-.88l-.45-.45C13.57.32 13.2.14 12.95 0z" />
                            </svg>
                        </div>
                        <div className="ride-text"><h4>Bolt</h4><p>Open app</p></div>
                    </div>
                </div>
            )}
        </div>
    );
};

//Virtual Tour View
const VirtualTourViewer = ({ tours }) => {
    const [activeTour, setActiveTour] = useState(null);
    const [activeIndex, setActiveIndex] = useState(0);

    if (!tours || tours.length === 0) return null;

    const openTour = (tour, index) => { setActiveTour(tour); setActiveIndex(index); };
    const closeTour = () => setActiveTour(null);

    const prevTour = () => {
        const newIndex = (activeIndex - 1 + tours.length) % tours.length;
        setActiveIndex(newIndex);
        setActiveTour(tours[newIndex]);
    };

    const nextTour = () => {
        const newIndex = (activeIndex + 1) % tours.length;
        setActiveIndex(newIndex);
        setActiveTour(tours[newIndex]);
    };

    const isVideo = (tour) => tour.tour_type === 'video';
    const isEmbed = (tour) => ['matterport', 'iframe'].includes(tour.tour_type);
    const is360Image = (tour) => tour.tour_type === '360_image';

    return (
        <div className="virtual-tour-section" style={{ marginTop: '28px' }}>
            <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Play size={18} color="#FF7E33" /> Virtual Tours
            </h3>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                {tours.map((tour, i) => (
                    <div
                        key={tour.id}
                        onClick={() => openTour(tour, i)}
                        style={{ position: 'relative', width: '120px', height: '80px', borderRadius: '10px', overflow: 'hidden', cursor: 'pointer', border: '2px solid #eee', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '6px', transition: 'border-color 0.2s' }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = '#FF7E33'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = '#eee'}
                    >
                        {isEmbed(tour) ? (
                            <>
                                <div style={{ fontSize: '1.8rem' }}>🏠</div>
                                <span style={{ fontSize: '10px', color: '#666', fontWeight: '600', textAlign: 'center', padding: '0 4px' }}>{tour.tour_title}</span>
                            </>
                        ) : isVideo(tour) ? (
                            <>
                                <div style={{ fontSize: '1.8rem' }}>🎬</div>
                                <span style={{ fontSize: '10px', color: '#666', fontWeight: '600', textAlign: 'center', padding: '0 4px' }}>{tour.tour_title}</span>
                            </>
                        ) : (
                            <img src={tour.file_path} alt={tour.tour_title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        )}
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Play size={20} color="#fff" fill="#fff" />
                        </div>
                    </div>
                ))}
            </div>

            {activeTour && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'rgba(0,0,0,0.5)' }}>
                        <span style={{ color: '#fff', fontWeight: '600', fontSize: '15px' }}>{activeTour.tour_title}</span>
                        <button onClick={closeTour} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}><X size={24} /></button>
                    </div>

                    <div style={{ width: '100%', maxWidth: '960px', height: '70vh', position: 'relative' }}>
                        {isEmbed(activeTour) && (
                            <iframe src={activeTour.tour_url} style={{ width: '100%', height: '100%', border: 'none', borderRadius: '12px' }} allowFullScreen title={activeTour.tour_title} />
                        )}
                        {isVideo(activeTour) && (
                            <video src={activeTour.file_path} controls autoPlay style={{ width: '100%', height: '100%', borderRadius: '12px', objectFit: 'contain' }} />
                        )}
                        {is360Image(activeTour) && (
                            <img src={activeTour.file_path} alt={activeTour.tour_title} style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '12px' }} />
                        )}
                    </div>

                    {tours.length > 1 && (
                        <>
                            <button onClick={prevTour} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                                <ChevronLeft size={24} />
                            </button>
                            <button onClick={nextTour} style={{ position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
                                <ChevronRight size={24} />
                            </button>
                            <div style={{ position: 'absolute', bottom: '20px', display: 'flex', gap: '8px' }}>
                                {tours.map((_, i) => (
                                    <div key={i} onClick={() => { setActiveIndex(i); setActiveTour(tours[i]); }} style={{ width: '8px', height: '8px', borderRadius: '50%', background: i === activeIndex ? '#FF7E33' : 'rgba(255,255,255,0.4)', cursor: 'pointer', transition: 'background 0.2s' }} />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

const HostelMap = ({ hostel }) => {
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const [routeMode, setRouteMode] = useState('driving');
    const [routeInfo, setRouteInfo] = useState({ driving: null, walking: null });
    const [loadingRoute, setLoadingRoute] = useState(true);

    const hostelLng = parseFloat(hostel.longitude);
    const hostelLat = parseFloat(hostel.latitude);
    const hasCoords = !isNaN(hostelLng) && !isNaN(hostelLat);

    const fetchRoutes = async (map) => {
        if (!hasCoords) return;
        setLoadingRoute(true);

        const fetchRoute = async (mode) => {
            const res = await fetch(
                `https://api.mapbox.com/directions/v5/mapbox/${mode}/${hostelLng},${hostelLat};${NILE.lng},${NILE.lat}?geometries=geojson&overview=full&access_token=${mapboxgl.accessToken}`
            );
            const data = await res.json();
            return data.routes?.[0] || null;
        };

        try {
            const [drivingRoute, walkingRoute] = await Promise.all([
                fetchRoute('driving'),
                fetchRoute('walking')
            ]);

            setRouteInfo({
                driving: drivingRoute ? {
                    distance: (drivingRoute.distance / 1000).toFixed(1),
                    duration: Math.round(drivingRoute.duration / 60),
                    geometry: drivingRoute.geometry
                } : null,
                walking: walkingRoute ? {
                    distance: (walkingRoute.distance / 1000).toFixed(1),
                    duration: Math.round(walkingRoute.duration / 60),
                    geometry: walkingRoute.geometry
                } : null
            });

            drawRoute(map, drivingRoute?.geometry, 'driving');
        } catch (err) {
            console.error("Route fetch error:", err);
        } finally {
            setLoadingRoute(false);
        }
    };

    const drawRoute = (map, geometry, mode) => {
        if (!map || !geometry) return;

        ['route-line', 'route-line-casing'].forEach(id => {
            if (map.getLayer(id)) map.removeLayer(id);
        });
        if (map.getSource('route')) map.removeSource('route');

        map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry } });

        map.addLayer({
            id: 'route-line-casing',
            type: 'line',
            source: 'route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': '#fff', 'line-width': 8, 'line-opacity': 0.8 }
        });

        map.addLayer({
            id: 'route-line',
            type: 'line',
            source: 'route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
                'line-color': mode === 'driving' ? '#FF7E33' : '#2D6A4F',
                'line-width': 5,
                'line-opacity': 0.95
            }
        });

        const coords = geometry.coordinates;
        const bounds = coords.reduce(
            (b, c) => b.extend(c),
            new mapboxgl.LngLatBounds(coords[0], coords[0])
        );
        map.fitBounds(bounds, { padding: { top: 60, bottom: 60, left: 40, right: 40 } });
    };

    const switchMode = (mode) => {
        setRouteMode(mode);
        if (mapRef.current && routeInfo[mode]?.geometry) {
            drawRoute(mapRef.current, routeInfo[mode].geometry, mode);
        }
    };

    useEffect(() => {
        if (!hasCoords || !mapContainerRef.current || mapRef.current) return;

        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: 'mapbox://styles/mapbox/streets-v12',
            center: [hostelLng, hostelLat],
            zoom: 13
        });

        map.addControl(new mapboxgl.NavigationControl(), 'top-right');

        map.on('load', () => {
            // Hostel marker is th orange one
            const hostelEl = document.createElement('div');
            hostelEl.innerHTML = `<div style="background:#FF7E33;width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>`;
            new mapboxgl.Marker({ element: hostelEl, anchor: 'bottom' })
                .setLngLat([hostelLng, hostelLat])
                .setPopup(new mapboxgl.Popup({ offset: 25 }).setHTML(`<strong>${hostel.name}</strong>`))
                .addTo(map);

            // Nile University marker is the green one
            const nileEl = document.createElement('div');
            nileEl.innerHTML = `<div style="background:#2D6A4F;width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>`;
            new mapboxgl.Marker({ element: nileEl, anchor: 'bottom' })
                .setLngLat([NILE.lng, NILE.lat])
                .setPopup(new mapboxgl.Popup({ offset: 25 }).setHTML(`<strong>Nile University</strong>`))
                .addTo(map);

            fetchRoutes(map);
        });

        mapRef.current = map;

        return () => {
            if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
        };
    }, [hostelLat, hostelLng]);

    if (!hasCoords) {
        return (
            <div style={{ background: '#f9f9f9', borderRadius: '12px', padding: '20px', textAlign: 'center', color: '#888', border: '1px solid #eee' }}>
                <MapPin size={24} style={{ marginBottom: '8px', opacity: 0.4 }} />
                <p style={{ fontSize: '14px' }}>Location not available for this hostel.</p>
            </div>
        );
    }

    const active = routeInfo[routeMode];

    return (
        <div>
            {/* Driving and Walking cards */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <div onClick={() => switchMode('driving')} style={{ flex: 1, minWidth: '140px', padding: '12px 16px', borderRadius: '12px', border: routeMode === 'driving' ? '2px solid #FF7E33' : '1px solid #eee', background: routeMode === 'driving' ? '#fff7f2' : '#fff', cursor: 'pointer', transition: 'all 0.2s' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '1.1rem' }}>🚗</span>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: routeMode === 'driving' ? '#FF7E33' : '#333' }}>Driving</span>
                    </div>
                    {loadingRoute ? (
                        <p style={{ fontSize: '12px', color: '#aaa' }}>Calculating…</p>
                    ) : routeInfo.driving ? (
                        <>
                            <p style={{ fontSize: '14px', fontWeight: '700', color: '#333', margin: 0 }}>{routeInfo.driving.duration} min</p>
                            <p style={{ fontSize: '12px', color: '#888', margin: 0 }}>{routeInfo.driving.distance} km away</p>
                        </>
                    ) : <p style={{ fontSize: '12px', color: '#aaa' }}>Unavailable</p>}
                </div>

                <div onClick={() => switchMode('walking')} style={{ flex: 1, minWidth: '140px', padding: '12px 16px', borderRadius: '12px', border: routeMode === 'walking' ? '2px solid #2D6A4F' : '1px solid #eee', background: routeMode === 'walking' ? '#f0faf5' : '#fff', cursor: 'pointer', transition: 'all 0.2s' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '1.1rem' }}>🚶</span>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: routeMode === 'walking' ? '#2D6A4F' : '#333' }}>Walking</span>
                    </div>
                    {loadingRoute ? (
                        <p style={{ fontSize: '12px', color: '#aaa' }}>Calculating…</p>
                    ) : routeInfo.walking ? (
                        <>
                            <p style={{ fontSize: '14px', fontWeight: '700', color: '#333', margin: 0 }}>{routeInfo.walking.duration} min</p>
                            <p style={{ fontSize: '12px', color: '#888', margin: 0 }}>{routeInfo.walking.distance} km away</p>
                        </>
                    ) : <p style={{ fontSize: '12px', color: '#aaa' }}>Unavailable</p>}
                </div>
            </div>

            <div style={{ display: 'flex', gap: '16px', marginBottom: '10px', fontSize: '12px', color: '#666' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#FF7E33', display: 'inline-block' }} /> {hostel.name}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#2D6A4F', display: 'inline-block' }} /> Nile University
                </span>
            </div>

            <div ref={mapContainerRef} style={{ width: '100%', height: '320px', borderRadius: '12px', border: '1px solid #eee', overflow: 'hidden' }} />

            {!loadingRoute && active && (
                <div style={{ marginTop: '10px', padding: '10px 14px', background: routeMode === 'driving' ? '#fff7f2' : '#f0faf5', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#333' }}>
                    <Clock size={15} color={routeMode === 'driving' ? '#FF7E33' : '#2D6A4F'} />
                    <span><strong>{active.duration} min</strong> {routeMode} · <strong>{active.distance} km</strong> from Nile University</span>
                </div>
            )}
        </div>
    );
};

function StudentHostelView() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const location = useLocation();
    const { selectedRoomType, selectedPrice } = location.state || {};
    const studentName = user?.firstName || "John Doe";

    const [hostel, setHostel] = useState(null);
    const [virtualTours, setVirtualTours] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchHostel = async () => {
            try {
                setLoading(true);

                // Fetch hostel and virtual tours 
                const [hostelRes, toursRes] = await Promise.all([
                    supabase.from('hostels').select('*').eq('id', id).single(),
                    supabase.from('hostel_virtual_tours').select('*').eq('hostel_id', id).order('is_primary', { ascending: false })
                ]);

                if (hostelRes.error) throw hostelRes.error;
                setHostel(hostelRes.data);
                setVirtualTours(toursRes.data || []);
            } catch (err) {
                console.error("Error fetching hostel:", err);
                setError(err);
            } finally {
                setLoading(false);
            }
        };

        if (id) fetchHostel();
    }, [id]);

    if (loading) {
        return (
            <div className="student-page-wrapper">
                <NavBar studentName={studentName} location={"Downtown Campus"} />
                <div className="container" style={{ textAlign: 'center', padding: '50px' }}>
                    <p>Loading hostel details...</p>
                </div>
            </div>
        );
    }

    if (!hostel) {
        return (
            <div className="student-page-wrapper">
                <NavBar studentName={studentName} location={"Downtown Campus"} />
                <div className="container">
                    <p>Hostel not found.</p>
                    <button className="back-button" onClick={() => navigate(-1)}>&larr; Back</button>
                </div>
            </div>
        );
    }

    return (
        <div className="student-page-wrapper">
            <NavBar studentName={studentName} location={"Downtown Campus"} />

            <main className="container hostel-view-container">
                <button className="back-button" onClick={() => navigate(-1)}>
                    <span>&larr;</span> Back
                </button>

                <div className='student-hostel-view'>
                    <div className="hostel-view-hero">
    <div
        className="hostel-image-large"
        style={{
            backgroundImage: `url(${hostel.image_url || '/default-hostel.png'})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
        }}
    />
</div>

                    <div className="hostel-details-grid">
                        <div className="hostel-main-info">
                            <div className="hostel-header-row">
                                <div className="hostel-title-area">
                                    <h2>{hostel.name}</h2>
                                    <div className="location-row-container">
                                        <p className="location-text">
                                            <span className="icon">📍</span> {hostel.address || hostel.location}
                                        </p>
                                        <RideHailingDropdown location={hostel.address || hostel.location} />
                                    </div>
                                </div>
                                <div className="hostel-price-tag">
                                    <p>N{selectedPrice || new Intl.NumberFormat().format(hostel.price)}<span>/{selectedRoomType ? 'Session' : 'Year'}</span></p>
                                    {selectedRoomType && <p style={{ fontSize: '13px', color: '#666', marginTop: '4px' }}>{selectedRoomType}</p>}
                                </div>
                            </div>

                            <div className='hostel-description-section'>
                                <h3>About this hostel</h3>
                                <p>{hostel.description}</p>
                            </div>

                            <div className='hostel-amenities-section'>
                                <h3>Amenities</h3>
                                <div className="amenities-tags-container">
                                    {hostel.amenities && hostel.amenities.length > 0 ? (
                                        hostel.amenities.map((amenity, index) => {
                                            const IconComponent = amenityIconMap[amenity.toLowerCase()] || Sparkles;
                                            return (
                                                <div key={index} className="amenity-item">
                                                    <div className="amenity-icon-box">
                                                        <IconComponent size={24} color="#2D6A4F" />
                                                    </div>
                                                    <span className="amenity-name">{amenity}</span>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <p>No amenities listed.</p>
                                    )}
                                </div>
                            </div>

                            {/* ── Virtual Tours ── */}
                            <VirtualTourViewer tours={virtualTours} />

                            {/* ── Map and Routing ── */}
                            <div style={{ marginTop: '28px' }}>
                                <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Navigation size={18} color="#FF7E33" /> Location & Distance from Nile University
                                </h3>
                                <HostelMap hostel={hostel} />
                            </div>

                            <div className="hostel-booking-row">
                                <div className="booking-price-info">
                                    <p className="label">{selectedRoomType ? `Total for ${selectedRoomType}` : "Total Starting from"}</p>
                                    <h3 className="price-amount">N{selectedPrice || new Intl.NumberFormat().format(hostel.price)}<span> /{selectedRoomType ? 'Session' : 'Year'}</span></h3>
                                </div>
                                <div className="booking-actions">
                                    <p className="availability-hint">
                                        {hostel.available_rooms > 0 ? `${hostel.available_rooms} left` : "Available"}
                                    </p>
                                    <button
                                        className='apply-now-button'
                                        onClick={() => navigate(`/student/hostels/${id}/apply`, {
                                            state: {
                                                hostel: {
                                                    ...hostel,
                                                    selectedRoomType,
                                                    selectedPrice
                                                }
                                            }
                                        })}
                                    >
                                        Apply Now
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default StudentHostelView;
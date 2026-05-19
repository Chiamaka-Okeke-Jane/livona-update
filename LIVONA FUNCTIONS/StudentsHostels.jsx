import React, { useState, useEffect } from 'react';
import './styles/style.css';
import NavBar from './components/NavBar';
import SearchBar from './components/SearchBar';
import HostelCard from './components/HostelCard';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import StudentGenderUpdatePopup from './components/StudentGenderUpdatePopup';

function parsePrice(p) {
    if (typeof p === 'number') return p;
    if (!p) return 0;
    return parseFloat(p.toString().replace(/[^0-9.]/g, '')) || 0;
}

function extractCoordinates(hostel) {
    const latCandidates = ['lat', 'latitude', 'lat_coordinate', 'lat_coord', 'Lat', 'Latitude'];
    const lonCandidates = ['lon', 'lng', 'longitude', 'lon_coordinate', 'lon_coord', 'Lon', 'Lng', 'Longitude'];

    let lat = null;
    let lon = null;

    for (const key of latCandidates) {
        if (hostel[key] !== undefined && hostel[key] !== null && hostel[key] !== '') {
            lat = parseFloat(hostel[key]);
            if (!isNaN(lat)) break;
            lat = null;
        }
    }

    for (const key of lonCandidates) {
        if (hostel[key] !== undefined && hostel[key] !== null && hostel[key] !== '') {
            lon = parseFloat(hostel[key]);
            if (!isNaN(lon)) break;
            lon = null;
        }
    }

    if ((lat === null || lon === null) && hostel.coordinates && typeof hostel.coordinates === 'object') {
        lat = parseFloat(hostel.coordinates.lat ?? hostel.coordinates.latitude) || null;
        lon = parseFloat(hostel.coordinates.lon ?? hostel.coordinates.lng ?? hostel.coordinates.longitude) || null;
    }

    if ((lat === null || lon === null) && typeof hostel.coordinates === 'string') {
        const parts = hostel.coordinates.split(',').map(s => parseFloat(s.trim()));
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
            lat = parts[0];
            lon = parts[1];
        }
    }

    if (lat !== null && (lat < -90 || lat > 90)) lat = null;
    if (lon !== null && (lon < -180 || lon > 180)) lon = null;

    return (lat !== null && lon !== null) ? { lat, lon } : null;
}

function StudentHostels() {
    const { user } = useAuth();
    const studentName = user?.firstName || "John Doe";
    const [searchQuery, setSearchQuery] = useState("");
    const [hostels, setHostels] = useState([]);
    const [loading, setLoading] = useState(true);
    const [favorites, setFavorites] = useState(new Set());

    const [priceRange, setPriceRange] = useState("");
    const [roomTypeFilter, setRoomTypeFilter] = useState("");
    const [distanceFilter, setDistanceFilter] = useState("");
    const [servicesFilter, setServicesFilter] = useState("");
    const [sortBy, setSortBy] = useState("");

    const [missingCoordCount, setMissingCoordCount] = useState(0);

    const campusCoordinates = {
        lat: 9.01804860363095,
        lng: 7.401716359518119
    };

    const calculateDistance = (lat1, lon1, lat2, lon2) => {
        const lat1num = parseFloat(lat1);
        const lon1num = parseFloat(lon1);
        const lat2num = parseFloat(lat2);
        const lon2num = parseFloat(lon2);

        if (isNaN(lat1num) || isNaN(lon1num) || isNaN(lat2num) || isNaN(lon2num)) {
            return null;
        }

        const R = 6371;
        const dLat = (lat2num - lat1num) * Math.PI / 180;
        const dLon = (lon2num - lon1num) * Math.PI / 180;
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1num * Math.PI / 180) * Math.cos(lat2num * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 100) / 100;
    };

    useEffect(() => {
        if (user) {
            checkFavorites();
        }
    }, [user]);

    const checkFavorites = async () => {
        try {
            const { data, error } = await supabase
                .from('favorites')
                .select('hostel_id, room_type, price')
                .eq('user_id', user.id)
                .not('hostel_id', 'is', null);

            if (error) throw error;

            const favSet = new Set(data.map(f => `hostel-${f.hostel_id}-${f.room_type || 'Standard'}-${f.price || '0'}`));
            setFavorites(favSet);
        } catch (error) {
            console.error("Error fetching favorites:", error);
        }
    };

    const toggleFavorite = async (hostelId, roomType = null, price = null) => {
        if (!user) {
            alert("Please login to favorite hostels");
            return;
        }

        const key = `hostel-${hostelId}-${roomType || 'Standard'}-${price || '0'}`;

        try {
            if (favorites.has(key)) {
                const { error } = await supabase
                    .from('favorites')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('hostel_id', hostelId)
                    .eq('room_type', roomType || 'Standard')
                    .eq('price', price || '0');

                if (error) throw error;

                setFavorites(prev => {
                    const newFavs = new Set(prev);
                    newFavs.delete(key);
                    return newFavs;
                });
            } else {
                const { error } = await supabase
                    .from('favorites')
                    .insert([{
                        user_id: user.id,
                        hostel_id: hostelId,
                        room_type: roomType || 'Standard',
                        price: price || '0'
                    }]);

                if (error) throw error;

                setFavorites(prev => {
                    const newFavs = new Set(prev);
                    newFavs.add(key);
                    return newFavs;
                });
            }
        } catch (error) {
            console.error("Error toggling favorite:", error);
        }
    };

    useEffect(() => {
        async function fetchHostelsAndRooms() {
            setLoading(true);
            try {
                const { data: hostelsData, error: hostelsError } = await supabase
                    .from('hostels')
                    .select('*')
                    .order('created_at', { ascending: false });

                if (hostelsError) throw hostelsError;

                if (hostelsData && hostelsData.length > 0) {
                    console.log("Sample hostel data:", hostelsData[0]);
                    console.log("Available columns:", Object.keys(hostelsData[0]));
                }

                const { data: roomsData, error: roomsError } = await supabase
                    .from('rooms')
                    .select('hostel_id, price, status, room_type, allowed_gender');

                if (roomsError) throw roomsError;

                const roomsByHostelAndPrice = {};

                roomsData?.forEach(room => {
                    const priceKey = parsePrice(room.price);
                    let roomTypeMapped = room.room_type || 'Standard';
                    if (roomTypeMapped.toLowerCase().includes('single')) roomTypeMapped = 'Single';
                    else if (roomTypeMapped.toLowerCase().includes('double')) roomTypeMapped = 'Double';
                    else if (roomTypeMapped.toLowerCase().includes('3') || roomTypeMapped.toLowerCase().includes('triple')) roomTypeMapped = '3 in a room';
                    else if (roomTypeMapped.toLowerCase().includes('4') || roomTypeMapped.toLowerCase().includes('quad')) roomTypeMapped = '4 in a room';

                    const allowedGender = (room.allowed_gender || 'both').toLowerCase().trim();
                    const uniqueKey = `${room.hostel_id}-${priceKey}-${roomTypeMapped}-${allowedGender}`;

                    if (!roomsByHostelAndPrice[uniqueKey]) {
                        roomsByHostelAndPrice[uniqueKey] = {
                            hostelId: room.hostel_id,
                            price: room.price,
                            parsedPrice: priceKey,
                            roomType: roomTypeMapped,
                            allowedGender: allowedGender,
                            vacantCount: 0,
                            totalCount: 0
                        };
                    }
                    roomsByHostelAndPrice[uniqueKey].totalCount++;
                    if (room.status === 'vacant') {
                        roomsByHostelAndPrice[uniqueKey].vacantCount++;
                    }
                });

                const variants = [];
                const studentGender = user?.gender?.toLowerCase()?.trim();
                let noCoordCount = 0;

                Object.values(roomsByHostelAndPrice).forEach(variant => {
                    const hostel = hostelsData?.find(h => h.id === variant.hostelId);
                    if (!hostel) return;

                    const ag = variant.allowedGender;
                    let isGenderMatch = true;
                    if (studentGender === 'male') {
                        isGenderMatch = ag === 'boys' || ag === 'both';
                    } else if (studentGender === 'female') {
                        isGenderMatch = ag === 'girls' || ag === 'both';
                    }

                    if (isGenderMatch) {
                        const coords = extractCoordinates(hostel);
                        let distanceFromCampus = null;

                        if (coords) {
                            distanceFromCampus = calculateDistance(
                                campusCoordinates.lat,
                                campusCoordinates.lng,
                                coords.lat,
                                coords.lon
                            );
                            console.log(`📍 ${hostel.name}: ${distanceFromCampus}km (lat:${coords.lat}, lon:${coords.lon})`);
                        } else {
                            noCoordCount++;
                            console.warn(`❌ ${hostel.name}: No valid coordinates found. Columns:`, Object.keys(hostel));
                        }

                        variants.push({
                            ...hostel,
                            uniqueKey: `${hostel.id}-${variant.roomType}-${variant.parsedPrice}-${variant.allowedGender}`,
                            displayPrice: variant.price,
                            parsedPrice: variant.parsedPrice,
                            roomType: variant.roomType,
                            allowedGender: variant.allowedGender,
                            available_rooms: variant.vacantCount,
                            distance: distanceFromCampus   // null if no coords
                        });
                    }
                });

                setHostels(variants);
                setMissingCoordCount(noCoordCount);
                console.log(`Hostels with coords: ${variants.filter(h => h.distance !== null).length}/${variants.length}`);
            } catch (err) {
                console.error("Error fetching hostels:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchHostelsAndRooms();
    }, [user]);

    const getFilteredAndSortedHostels = () => {
        let filtered = [...hostels];

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(hostel => {
                const priceString = hostel.displayPrice?.toString() || "";
                return (
                    hostel.name?.toLowerCase().includes(query) ||
                    hostel.type?.toLowerCase().includes(query) ||
                    hostel.location?.toLowerCase().includes(query) ||
                    hostel.address?.toLowerCase().includes(query) ||
                    hostel.description?.toLowerCase().includes(query) ||
                    (hostel.amenities && hostel.amenities.some(amenity => amenity.toLowerCase().includes(query))) ||
                    priceString.includes(query)
                );
            });
        }

        if (priceRange && priceRange !== "price") {
            const [min, max] = priceRange.split('-').map(Number);
            filtered = filtered.filter(hostel => {
                const price = hostel.parsedPrice || 0;
                return max ? price >= min && price <= max : price >= min;
            });
        }

        if (roomTypeFilter && roomTypeFilter !== "room-type") {
            filtered = filtered.filter(hostel => {
                const roomType = hostel.roomType?.toLowerCase() || '';
                if (roomTypeFilter === "single") return roomType === "single";
                if (roomTypeFilter === "double") return roomType === "double";
                if (roomTypeFilter === "3-in-room") return roomType.includes("3") || roomType.includes("triple");
                if (roomTypeFilter === "4-in-room") return roomType.includes("4") || roomType.includes("quad");
                return true;
            });
        }

        if (distanceFilter && distanceFilter !== "distance") {
            const maxDistance = parseFloat(distanceFilter);
            filtered = filtered.filter(hostel => {
                if (hostel.distance === null || hostel.distance === undefined || isNaN(hostel.distance)) {
                    return false; 
                }
                return hostel.distance <= maxDistance;
            });
        }

        if (servicesFilter && servicesFilter !== "services") {
            filtered = filtered.filter(hostel => {
                if (!hostel.amenities || !Array.isArray(hostel.amenities)) return false;
                return hostel.amenities.some(amenity =>
                    amenity.toLowerCase().includes(servicesFilter.toLowerCase())
                );
            });
        }

        if (sortBy && sortBy !== "sort-by") {
            if (sortBy === "price") {
                filtered.sort((a, b) => (a.parsedPrice || 0) - (b.parsedPrice || 0));
            } else if (sortBy === "rating") {
                filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
            } else if (sortBy === "distance") {
                filtered.sort((a, b) => {
                    if (a.distance === null || a.distance === undefined) return 1;
                    if (b.distance === null || b.distance === undefined) return -1;
                    return a.distance - b.distance;
                });
            }
        }

        return filtered;
    };

    const filteredHostels = getFilteredAndSortedHostels();
    const hostelsWithCoords = hostels.filter(h => h.distance !== null).length;

    return (
        <div className="student-page-wrapper">
            <NavBar
                studentName={studentName}
                location={"Downtown Campus"}
            />

            <div className="container search-sticky-container">
                <SearchBar value={searchQuery} onChange={setSearchQuery} />
            </div>

            <StudentGenderUpdatePopup
                user={user}
                onUpdate={() => window.location.reload()}
            />

            <main className="container">
                {!loading && hostels.length > 0 && hostelsWithCoords === 0 && (
                    <div style={{ background: '#fff3cd', color: '#856404', padding: '10px', marginBottom: '20px', borderRadius: '5px' }}>
                        ⚠️ No hostels have location coordinates in the database. Distance filter will not work until you add lat/lon coordinates to your hostels.
                    </div>
                )}

                {!loading && missingCoordCount > 0 && hostelsWithCoords > 0 && (
                    <div style={{ background: '#e8f4fd', color: '#0c5460', padding: '10px', marginBottom: '20px', borderRadius: '5px' }}>
                        ℹ️ {missingCoordCount} hostel{missingCoordCount > 1 ? 's are' : ' is'} missing coordinates and will be excluded from distance filtering. Check the browser console for details.
                    </div>
                )}

                <div id='filter-container'>
                    <select
                        id='price-range'
                        className="filter-select"
                        value={priceRange}
                        onChange={(e) => setPriceRange(e.target.value)}
                    >
                        <option value="price">Price Range</option>
                        <option value="0-100000">Below ₦100,000</option>
                        <option value="100000-200000">₦100,000 - ₦200,000</option>
                        <option value="200000-300000">₦200,000 - ₦300,000</option>
                        <option value="300000-400000">₦300,000 - ₦400,000</option>
                        <option value="400000-500000">₦400,000 - ₦500,000</option>
                        <option value="500000-9999999">₦500,000+</option>
                    </select>

                    <select
                        id='room-type'
                        className="filter-select"
                        value={roomTypeFilter}
                        onChange={(e) => setRoomTypeFilter(e.target.value)}
                    >
                        <option value="room-type">Room Type</option>
                        <option value="single">Single Room</option>
                        <option value="double">Double Room</option>
                        <option value="3-in-room">3 in a Room</option>
                        <option value="4-in-room">4 in a Room</option>
                    </select>

                    <select
                        id='distance'
                        className="filter-select"
                        value={distanceFilter}
                        onChange={(e) => setDistanceFilter(e.target.value)}
                    >
                        <option value="distance">Distance from Campus</option>
                        <option value="1">Within 1 km</option>
                        <option value="2">Within 2 km</option>
                        <option value="3">Within 3 km</option>
                        <option value="5">Within 5 km</option>
                        <option value="10">Within 10 km</option>
                    </select>

                    <select
                        id="services"
                        className="filter-select"
                        value={servicesFilter}
                        onChange={(e) => setServicesFilter(e.target.value)}
                    >
                        <option value="services">Amenities</option>
                        <option value="wifi">WiFi</option>
                        <option value="water">Water</option>
                        <option value="security">Security</option>
                        <option value="electricity">Electricity</option>
                        <option value="laundry">Laundry</option>
                        <option value="parking">Parking</option>
                        <option value="gym">Gym</option>
                        <option value="ac">Air Conditioning</option>
                    </select>
                </div>

                <hr className="divider" />

                <div id="sort-by-row">
                    <h5>Showing {filteredHostels.length} places</h5>
                    <select
                        id="sort-by"
                        className="sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                    >
                        <option value="sort-by">Sort By</option>
                        <option value="recommended">Recommended</option>
                        <option value="price">Price (Low to High)</option>
                        <option value="rating">Rating (Highest First)</option>
                        <option value="distance">Distance (Closest First)</option>
                    </select>
                </div>

                <div className="cards-grid">
                    {loading ? (
                        <p style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px' }}>Loading hostels...</p>
                    ) : filteredHostels.length > 0 ? (
                        filteredHostels.map((hostel) => (
                            <HostelCard
                                key={hostel.uniqueKey}
                                id={hostel.id}
                                hostelName={hostel.name}
                                hostelType={hostel.type}
                                hostelPrice={new Intl.NumberFormat().format(hostel.displayPrice)}
                                hostelImage={hostel.image_url}
                                availability={hostel.available_rooms > 0 ? `${hostel.available_rooms} left` : "0 left"}
                                amenities={hostel.amenities}
                                roomType={hostel.roomType}
                                distance={hostel.distance !== null ? `${hostel.distance.toFixed(1)}km from campus` : null}
                                isFavorite={favorites.has(`hostel-${hostel.id}-${hostel.roomType || 'Standard'}-${hostel.parsedPrice || '0'}`)}
                                onToggle={() => toggleFavorite(hostel.id, hostel.roomType, hostel.parsedPrice)}
                            />
                        ))
                    ) : (
                        <p style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px' }}>
                            {distanceFilter && distanceFilter !== "distance" && hostelsWithCoords === 0
                                ? "No hostels have location coordinates. Please add coordinates to hostels to use distance filter."
                                : "No hostels found matching your filters."}
                        </p>
                    )}
                </div>
            </main>
        </div>
    );
}

export default StudentHostels;
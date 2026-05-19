import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { MapPin, Upload, Link2, X, Eye, Star, Camera } from 'lucide-react';
import './hostelManager.css';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

function detectEmbedTourType(url) {
    if (!url) return 'iframe';
    const u = url.toLowerCase();
    if (u.includes('matterport.com')) return 'matterport';
    if (u.includes('youtube.com') || u.includes('youtu.be') || u.includes('vimeo.com')) return 'video';
    return 'iframe';
}

function detectFileTourType(file) {
    const mime = (file.type || '').toLowerCase();
    if (mime.startsWith('video/')) return 'video';
    return '360_image';
}

function tourMeta(type) {
    switch (type) {
        case 'matterport': return { icon: '🏠', label: 'Matterport' };
        case 'video':      return { icon: '🎬', label: 'Video' };
        case '360_image':  return { icon: '🌐', label: '360° Image' };
        case 'iframe':     return { icon: '🔗', label: 'Embed' };
        default:           return { icon: '🔗', label: type };
    }
}

function HostelManagerHostelInfo() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    const [hostelData, setHostelData] = useState({ id: null, name: '', address: '', rules: '' });

    // ── Cover photo ──
    const [coverPhotoUrl, setCoverPhotoUrl] = useState('');       // existing URL from DB
    const [coverPhotoFile, setCoverPhotoFile] = useState(null);   // newly picked file
    const [coverPhotoPreview, setCoverPhotoPreview] = useState(''); // local blob preview
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [photoMsg, setPhotoMsg] = useState('');
    const coverPhotoInputRef = useRef(null);

    // Map
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const geocodeTimerRef = useRef(null);
    const latRef = useRef(null);
    const lngRef = useRef(null);
    const [latitude, setLatitude] = useState(null);
    const [longitude, setLongitude] = useState(null);
    const [geocodeQuery, setGeocodeQuery] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);

    // Tours
    const [existingTours, setExistingTours] = useState([]);
    const [tourTab, setTourTab] = useState('upload');
    const [currentTourFile, setCurrentTourFile] = useState(null);
    const [tourEmbedUrl, setTourEmbedUrl] = useState('');
    const [tourTitle, setTourTitle] = useState('');
    const [showEmbedPreview, setShowEmbedPreview] = useState(false);
    const [isSubmittingTour, setIsSubmittingTour] = useState(false);
    const [deletingTourId, setDeletingTourId] = useState(null);
    const [tourError, setTourError] = useState('');
    const [tourSuccess, setTourSuccess] = useState('');

    // ── Fetch hostel + tours ──
    useEffect(() => {
        async function fetchAll() {
            if (!user) return;
            try {
                const { data, error } = await supabase
                    .from('hostels')
                    .select('id, name, address, rules, latitude, longitude, image_url')
                    .eq('manager_id', user.id)
                    .single();
                if (error) throw error;
                if (data) {
                    setHostelData({ id: data.id, name: data.name || '', address: data.address || '', rules: data.rules || '' });
                    latRef.current = data.latitude;
                    lngRef.current = data.longitude;
                    setLatitude(data.latitude);
                    setLongitude(data.longitude);
                    setGeocodeQuery(data.address || '');
                    if (data.image_url) setCoverPhotoUrl(data.image_url);

                    const { data: tours } = await supabase
                        .from('hostel_virtual_tours')
                        .select('*')
                        .eq('hostel_id', data.id)
                        .order('created_at', { ascending: false });
                    setExistingTours(tours || []);
                }
            } catch (err) {
                console.error('Error fetching hostel info:', err);
            } finally {
                setLoading(false);
            }
        }
        fetchAll();
    }, [user]);

    // ── Init map ──
    useEffect(() => {
        if (loading || mapRef.current || !mapContainerRef.current) return;
        const center = (latRef.current && lngRef.current)
            ? [lngRef.current, latRef.current]
            : [7.401616407973204, 9.017927226846302];

        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: 'mapbox://styles/mapbox/streets-v12',
            center,
            zoom: latRef.current ? 15 : 13,
        });
        map.addControl(new mapboxgl.NavigationControl(), 'top-right');
        map.addControl(new mapboxgl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: false }), 'top-right');
        if (latRef.current && lngRef.current) placeMarker(map, lngRef.current, latRef.current);
        map.on('click', (e) => { placeMarker(map, e.lngLat.lng, e.lngLat.lat); reverseGeocode(e.lngLat.lng, e.lngLat.lat); });
        mapRef.current = map;
        return () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } markerRef.current = null; };
    }, [loading]);

    const placeMarker = (map, lng, lat) => {
        if (markerRef.current) markerRef.current.remove();
        const marker = new mapboxgl.Marker({ color: '#FF7E33', draggable: true }).setLngLat([lng, lat]).addTo(map);
        marker.on('dragend', () => {
            const pos = marker.getLngLat();
            latRef.current = pos.lat; lngRef.current = pos.lng;
            setLatitude(pos.lat); setLongitude(pos.lng);
            reverseGeocode(pos.lng, pos.lat);
        });
        markerRef.current = marker;
        latRef.current = lat; lngRef.current = lng;
        setLatitude(lat); setLongitude(lng);
    };

    const reverseGeocode = async (lng, lat) => {
        try {
            const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${mapboxgl.accessToken}&types=address,place`);
            const data = await res.json();
            if (data.features?.length > 0) {
                const name = data.features[0].place_name;
                setHostelData(prev => ({ ...prev, address: name }));
                setGeocodeQuery(name);
            }
        } catch {}
    };

    const handleGeocodeInput = (val) => {
        setGeocodeQuery(val);
        setHostelData(prev => ({ ...prev, address: val }));
        clearTimeout(geocodeTimerRef.current);
        if (val.length < 3) { setSuggestions([]); setShowSuggestions(false); return; }
        geocodeTimerRef.current = setTimeout(async () => {
            try {
                const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(val)}.json?access_token=${mapboxgl.accessToken}&country=NG&limit=5&types=address,place,poi`);
                const data = await res.json();
                setSuggestions(data.features || []); setShowSuggestions(true);
            } catch {}
        }, 350);
    };

    const selectSuggestion = (feature) => {
        const [lng, lat] = feature.center;
        setHostelData(prev => ({ ...prev, address: feature.place_name }));
        setGeocodeQuery(feature.place_name);
        setSuggestions([]); setShowSuggestions(false);
        if (mapRef.current) { mapRef.current.flyTo({ center: [lng, lat], zoom: 16 }); placeMarker(mapRef.current, lng, lat); }
    };

    // ── Cover photo: pick file ──
    const handleCoverPhotoChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setCoverPhotoFile(file);
        setCoverPhotoPreview(URL.createObjectURL(file));
        setPhotoMsg('');
    };

    // ── Cover photo: upload to Supabase ──
    const handleUploadCoverPhoto = async () => {
        if (!coverPhotoFile || !hostelData.id) return;
        setUploadingPhoto(true);
        setPhotoMsg('');
        try {
            const ext = coverPhotoFile.name.split('.').pop();
            const filePath = `hostel-covers/${hostelData.id}.${ext}`;

            // Upload (upsert = overwrite old photo)
            const { error: uploadError } = await supabase.storage
                .from('hostel-assets')
                .upload(filePath, coverPhotoFile, { upsert: true });
            if (uploadError) throw uploadError;

            // Get public URL
            const { data: { publicUrl } } = supabase.storage
                .from('hostel-assets')
                .getPublicUrl(filePath);

            // Save URL to hostels table
            const { error: dbError } = await supabase
                .from('hostels')
                .update({ image_url: publicUrl })
                .eq('id', hostelData.id);
            if (dbError) throw dbError;

            setCoverPhotoUrl(publicUrl);
            setCoverPhotoFile(null);
            setPhotoMsg('✓ Cover photo updated successfully!');
        } catch (err) {
            setPhotoMsg('Failed to upload: ' + err.message);
        } finally {
            setUploadingPhoto(false);
        }
    };

    // ── Save hostel info ──
    const handleSave = async (e) => {
        e.preventDefault();
        if (isSubmitting || !hostelData.id) return;
        if (!latitude || !longitude) { setErrorMsg('Please pin your hostel location on the map.'); return; }
        setErrorMsg(''); setSuccessMsg(''); setIsSubmitting(true);
        try {
            const { error } = await supabase.from('hostels')
                .update({ name: hostelData.name, address: hostelData.address, rules: hostelData.rules, latitude, longitude })
                .eq('id', hostelData.id);
            if (error) throw error;
            setSuccessMsg('Hostel information updated successfully.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setErrorMsg('Failed to update: ' + err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    // ── Upload file tour ──
    const handleUploadTour = async () => {
        if (!currentTourFile) { setTourError('Please select a file first.'); return; }
        if (!hostelData.id) { setTourError('No hostel found.'); return; }
        setTourError(''); setTourSuccess(''); setIsSubmittingTour(true);
        const tourType = detectFileTourType(currentTourFile);
        try {
            const fileExt = currentTourFile.name.split('.').pop();
            const filePath = `virtual-tours/${hostelData.id}/${Date.now()}.${fileExt}`;
            const { error: uploadError } = await supabase.storage.from('hostel-assets').upload(filePath, currentTourFile, { upsert: false });
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('hostel-assets').getPublicUrl(filePath);
            const insertPayload = { hostel_id: hostelData.id, tour_title: currentTourFile.name, tour_type: tourType, tour_url: publicUrl, file_path: filePath, thumbnail_url: null, is_primary: existingTours.length === 0 };
            const { data, error: dbError } = await supabase.from('hostel_virtual_tours').insert([insertPayload]).select().single();
            if (dbError) throw dbError;
            setExistingTours(prev => [data, ...prev]);
            setCurrentTourFile(null);
            setTourSuccess('Tour uploaded successfully.');
        } catch (err) {
            setTourError(err.message || 'Failed to upload tour.');
        } finally {
            setIsSubmittingTour(false);
        }
    };

    // ── Add embed tour ──
    const handleAddEmbedTour = async () => {
        if (!tourEmbedUrl.trim()) { setTourError('Please enter an embed URL.'); return; }
        if (!hostelData.id) { setTourError('No hostel found.'); return; }
        setTourError(''); setTourSuccess(''); setIsSubmittingTour(true);
        const tourType = detectEmbedTourType(tourEmbedUrl);
        try {
            const insertPayload = { hostel_id: hostelData.id, tour_title: tourTitle.trim() || 'Virtual Tour', tour_type: tourType, tour_url: tourEmbedUrl.trim(), file_path: null, thumbnail_url: null, is_primary: existingTours.length === 0 };
            const { data, error } = await supabase.from('hostel_virtual_tours').insert([insertPayload]).select().single();
            if (error) throw error;
            setExistingTours(prev => [data, ...prev]);
            setTourEmbedUrl(''); setTourTitle(''); setShowEmbedPreview(false);
            setTourSuccess('Tour added successfully.');
        } catch (err) {
            setTourError(err.message || 'Failed to add tour.');
        } finally {
            setIsSubmittingTour(false);
        }
    };

    // ── Delete tour ──
    const handleDeleteTour = async (tour) => {
        if (!window.confirm('Remove this tour?')) return;
        setDeletingTourId(tour.id);
        try {
            if (tour.file_path) await supabase.storage.from('hostel-assets').remove([tour.file_path]);
            const { error } = await supabase.from('hostel_virtual_tours').delete().eq('id', tour.id);
            if (error) throw error;
            setExistingTours(prev => prev.filter(t => t.id !== tour.id));
        } catch (err) {
            setTourError(err.message || 'Failed to delete tour.');
        } finally {
            setDeletingTourId(null);
        }
    };

    // ── Set primary ──
    const handleSetPrimary = async (tourId) => {
        if (!hostelData.id) return;
        try {
            await supabase.from('hostel_virtual_tours').update({ is_primary: false }).eq('hostel_id', hostelData.id);
            await supabase.from('hostel_virtual_tours').update({ is_primary: true }).eq('id', tourId);
            setExistingTours(prev => prev.map(t => ({ ...t, is_primary: t.id === tourId })));
        } catch (err) {
            setTourError(err.message || 'Failed to update primary tour.');
        }
    };

    if (loading) return <div className="settings-sub-page-container"><p>Loading information...</p></div>;

    const btnOrange = {
        display: 'block', width: '100%', marginTop: '14px', padding: '13px',
        background: '#FF7E33', color: '#fff', border: 'none', borderRadius: '10px',
        fontWeight: '700', fontSize: '15px', cursor: 'pointer',
    };
    const btnDisabled = { ...btnOrange, background: '#ccc', cursor: 'not-allowed' };

    return (
        <div className="settings-sub-page-container">
            <div className="sub-page-header">
                <button className="back-btn" onClick={() => navigate('/hostel-manager/settings')}>←</button>
                <h2>Hostel Information</h2>
            </div>

            {successMsg && <div style={{ color: '#1a7a4a', background: '#edfaf3', border: '1px solid #b6efd4', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', marginBottom: '16px' }}>✓ {successMsg}</div>}
            {errorMsg   && <div style={{ color: '#c0392b', background: '#fff0ee', border: '1px solid #f5c6c2', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', marginBottom: '16px' }}>{errorMsg}</div>}

            {/* ── COVER PHOTO SECTION ── */}
            <div style={{ background: 'white', borderRadius: '20px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <Camera size={16} color="#FF7E33" />
                    <span style={{ fontSize: '15px', fontWeight: '700', color: '#1a1a1a' }}>Hostel Cover Photo</span>
                </div>
                <p style={{ fontSize: '12px', color: '#888', margin: '0 0 16px' }}>
                    This is the main photo students will see on your hostel card.
                </p>

                {/* Preview box */}
                <div
                    onClick={() => coverPhotoInputRef.current?.click()}
                    style={{
                        width: '100%', height: '200px', borderRadius: '14px',
                        border: '2px dashed #eee', overflow: 'hidden',
                        background: '#f8f9fa', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        position: 'relative', marginBottom: '14px',
                    }}
                >
                    {(coverPhotoPreview || coverPhotoUrl) ? (
                        <>
                            <img
                                src={coverPhotoPreview || coverPhotoUrl}
                                alt="Hostel cover"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            {/* Overlay hint */}
                            <div style={{
                                position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)',
                                display: 'flex', flexDirection: 'column', alignItems: 'center',
                                justifyContent: 'center', gap: '6px', opacity: 0,
                                transition: 'opacity 0.2s',
                            }}
                                onMouseEnter={e => e.currentTarget.style.opacity = 1}
                                onMouseLeave={e => e.currentTarget.style.opacity = 0}
                            >
                                <Camera size={24} color="white" />
                                <span style={{ color: 'white', fontSize: '13px', fontWeight: '600' }}>Change Photo</span>
                            </div>
                        </>
                    ) : (
                        <div style={{ textAlign: 'center', color: '#bbb' }}>
                            <Camera size={32} style={{ marginBottom: '8px' }} />
                            <p style={{ fontSize: '13px', fontWeight: '600', margin: '0 0 4px', color: '#aaa' }}>Click to upload a cover photo</p>
                            <p style={{ fontSize: '12px', margin: 0 }}>JPG, PNG or WEBP recommended</p>
                        </div>
                    )}
                </div>

                {/* Hidden file input */}
                <input
                    ref={coverPhotoInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleCoverPhotoChange}
                />

                {/* Show save button only when a new file is picked */}
                {coverPhotoFile && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', background: '#f9f9f9', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eee' }}>
                        <span style={{ fontSize: '13px', color: '#555', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            📷 {coverPhotoFile.name}
                        </span>
                        <button type="button" onClick={() => { setCoverPhotoFile(null); setCoverPhotoPreview(''); }}
                            style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', display: 'flex' }}>
                            <X size={15} />
                        </button>
                    </div>
                )}

                <button
                    type="button"
                    onClick={handleUploadCoverPhoto}
                    disabled={!coverPhotoFile || uploadingPhoto}
                    style={!coverPhotoFile || uploadingPhoto ? { ...btnDisabled, marginTop: 0 } : { ...btnOrange, marginTop: 0 }}
                >
                    {uploadingPhoto ? 'Uploading...' : 'Save Cover Photo'}
                </button>

                {photoMsg && (
                    <p style={{ marginTop: '10px', fontSize: '13px', color: photoMsg.startsWith('✓') ? '#1a7a4a' : '#c0392b' }}>
                        {photoMsg}
                    </p>
                )}
            </div>

            {/* ── MAIN FORM ── */}
            <form className="settings-form" onSubmit={handleSave}>
                <div className="form-group">
                    <label>Hostel Name</label>
                    <input type="text" value={hostelData.name} onChange={(e) => setHostelData({ ...hostelData, name: e.target.value })} required />
                </div>

                {/* Location */}
                <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} color="#FF7E33" /> Hostel Location
                    </label>
                    <p style={{ fontSize: '12px', color: '#888', margin: '2px 0 10px' }}>
                        Search your address or click the map to drop a pin. Drag to fine-tune.
                    </p>

                    <div style={{ position: 'relative', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '11px 14px', border: '1px solid #ddd', borderRadius: '8px', background: '#fff' }}>
                            <MapPin size={14} color="#FF7E33" style={{ flexShrink: 0 }} />
                            <input
                                type="text" placeholder="Search address or place name…"
                                value={geocodeQuery} onChange={(e) => handleGeocodeInput(e.target.value)}
                                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                autoComplete="off"
                                style={{ border: 'none', outline: 'none', flex: 1, fontSize: '14px', color: '#333', background: 'transparent', fontFamily: 'inherit' }}
                            />
                        </div>
                        {showSuggestions && suggestions.length > 0 && (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #ddd', borderRadius: '8px', zIndex: 1000, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', marginTop: '4px' }}>
                                {suggestions.map((f) => (
                                    <div key={f.id} onMouseDown={() => selectSuggestion(f)}
                                        style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f5f5f5', fontSize: '13px' }}
                                        onMouseEnter={e => e.currentTarget.style.background = '#fff7f2'}
                                        onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                                        <div style={{ fontWeight: '600', color: '#333' }}>{f.text}</div>
                                        <div style={{ color: '#888', fontSize: '12px', marginTop: '2px' }}>{f.place_name}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div ref={mapContainerRef} style={{ width: '100%', height: '280px', borderRadius: '12px', border: '1px solid #ddd', overflow: 'hidden', marginBottom: '10px' }} />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        {[['Latitude', latitude], ['Longitude', longitude]].map(([lbl, val]) => (
                            <div key={lbl}>
                                <label style={{ fontSize: '12px', color: '#888', display: 'block', marginBottom: '4px' }}>{lbl} <span style={{ color: '#bbb' }}>(auto)</span></label>
                                <input readOnly value={val ? Number(val).toFixed(7) : ''} placeholder="Pin the map"
                                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #ddd', background: '#f9f9f9', color: '#777', fontSize: '13px', boxSizing: 'border-box' }} />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="form-group">
                    <label>Full Address</label>
                    <textarea value={hostelData.address}
                        onChange={(e) => { setHostelData({ ...hostelData, address: e.target.value }); setGeocodeQuery(e.target.value); }}
                        rows="2" placeholder="Auto-filled from map, or type manually" required />
                </div>

                <div className="form-group">
                    <label>Hostel Rules & Policies</label>
                    <textarea value={hostelData.rules} onChange={(e) => setHostelData({ ...hostelData, rules: e.target.value })}
                        placeholder="E.g. 1. No Noise after 10 PM. 2. Keep common areas clean." rows="6" />
                </div>

                <button type="submit" className="save-settings-btn" disabled={isSubmitting}
                    style={{ opacity: isSubmitting ? 0.6 : 1, cursor: isSubmitting ? 'not-allowed' : 'pointer' }}>
                    {isSubmitting ? 'Updating...' : 'Update Details'}
                </button>
            </form>

            {/* ── VIRTUAL TOURS ── */}
            <div style={{ marginTop: '40px', borderTop: '2px solid #f0f0f0', paddingTop: '30px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#222', margin: '0 0 4px' }}>
                    Virtual Tours {existingTours.length > 0 && <span style={{ color: '#aaa', fontWeight: '400', fontSize: '14px' }}>({existingTours.length})</span>}
                </h3>
                <p style={{ fontSize: '13px', color: '#888', margin: '0 0 20px' }}>
                    Upload a video / 360° image, or paste a Matterport / YouTube embed link.
                </p>

                {existingTours.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '28px' }}>
                        {existingTours.map((tour) => {
                            const { icon, label } = tourMeta(tour.tour_type);
                            return (
                                <div key={tour.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '10px', border: tour.is_primary ? '1.5px solid #FF7E33' : '1px solid #eee', background: tour.is_primary ? '#fff7f2' : '#fafafa' }}>
                                    <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{icon}</span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '13px', fontWeight: '600', color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tour.tour_title || 'Untitled'}</div>
                                        <div style={{ fontSize: '11px', color: '#aaa', marginTop: '2px' }}>{label}</div>
                                    </div>
                                    {tour.is_primary
                                        ? <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '999px', background: '#FF7E33', color: '#fff', fontWeight: '700', flexShrink: 0 }}>PRIMARY</span>
                                        : <button type="button" onClick={() => handleSetPrimary(tour.id)} style={{ background: 'none', border: '1px solid #eee', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', color: '#888', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '3px' }}><Star size={10} /> Primary</button>
                                    }
                                    {tour.tour_url && (
                                        <a href={tour.tour_url} target="_blank" rel="noopener noreferrer" style={{ color: '#bbb', flexShrink: 0, display: 'flex' }} title="Preview"><Eye size={15} /></a>
                                    )}
                                    <button type="button" onClick={() => handleDeleteTour(tour)} disabled={deletingTourId === tour.id}
                                        style={{ background: 'none', border: 'none', color: deletingTourId === tour.id ? '#eee' : '#ccc', cursor: 'pointer', flexShrink: 0, display: 'flex', padding: 0 }}>
                                        <X size={15} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}

                <p style={{ fontSize: '13px', fontWeight: '600', color: '#555', marginBottom: '12px' }}>Add New Tour</p>

                <div style={{ display: 'flex', background: '#f3f3f3', borderRadius: '10px', padding: '4px', marginBottom: '18px' }}>
                    {[{ id: 'upload', label: 'Upload File', icon: <Upload size={13} /> }, { id: 'embed', label: 'Embed URL', icon: <Link2 size={13} /> }].map(t => (
                        <button key={t.id} type="button" onClick={() => { setTourTab(t.id); setTourError(''); setTourSuccess(''); }}
                            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '600', transition: 'all 0.2s', background: tourTab === t.id ? '#fff' : 'transparent', color: tourTab === t.id ? '#FF7E33' : '#888', boxShadow: tourTab === t.id ? '0 1px 4px rgba(0,0,0,0.1)' : 'none' }}>
                            {t.icon} {t.label}
                        </button>
                    ))}
                </div>

                {tourTab === 'upload' && (
                    <div>
                        <label htmlFor="tourFileInput"
                            style={{ display: 'block', border: '2px dashed #ddd', borderRadius: '12px', padding: '28px', textAlign: 'center', cursor: 'pointer', background: '#fafafa' }}
                            onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#FF7E33'; }}
                            onDragLeave={e => { e.currentTarget.style.borderColor = '#ddd'; }}
                            onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#ddd'; const f = e.dataTransfer.files[0]; if (f) setCurrentTourFile(f); }}>
                            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🎬</div>
                            <p style={{ fontWeight: '600', color: '#333', marginBottom: '4px', fontSize: '14px' }}>Click to upload or drag & drop</p>
                            <p style={{ fontSize: '12px', color: '#888' }}>MP4 / WebM → <strong>video</strong> &nbsp;·&nbsp; JPG / PNG → <strong>360° image</strong></p>
                            <input id="tourFileInput" type="file" accept="video/*,image/*" style={{ display: 'none' }}
                                onChange={(e) => { const f = e.target.files[0]; if (f) setCurrentTourFile(f); }} />
                        </label>

                        {currentTourFile && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', background: '#f9f9f9', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eee' }}>
                                <span>{currentTourFile.type.startsWith('video/') ? '🎬' : '🌐'}</span>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: '13px', fontWeight: '500', color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentTourFile.name}</div>
                                    <div style={{ fontSize: '12px', color: '#888' }}>
                                        {(currentTourFile.size / 1024 / 1024).toFixed(2)} MB · type: <strong>{detectFileTourType(currentTourFile)}</strong>
                                    </div>
                                </div>
                                <button type="button" onClick={() => setCurrentTourFile(null)} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', display: 'flex' }}><X size={15} /></button>
                            </div>
                        )}

                        <button type="button" onClick={handleUploadTour} disabled={!currentTourFile || isSubmittingTour}
                            style={!currentTourFile || isSubmittingTour ? btnDisabled : btnOrange}>
                            {isSubmittingTour ? 'Uploading…' : 'Upload Tour'}
                        </button>
                    </div>
                )}

                {tourTab === 'embed' && (
                    <div>
                        <div className="form-group" style={{ marginBottom: '12px' }}>
                            <label>Tour Title</label>
                            <input type="text" placeholder="E.g. Living Room Tour" value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} />
                        </div>

                        <div className="form-group">
                            <label>Embed URL <span style={{ color: '#bbb', fontWeight: '400', fontSize: '12px' }}>(Matterport, YouTube 360, or any iframe)</span></label>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <input type="url" placeholder="https://my.matterport.com/show/?m=abc123"
                                    value={tourEmbedUrl} onChange={(e) => { setTourEmbedUrl(e.target.value); setShowEmbedPreview(false); }}
                                    style={{ flex: 1 }} />
                                <button type="button" onClick={() => setShowEmbedPreview(true)}
                                    style={{ padding: '10px 14px', background: '#f3f3f3', color: '#FF7E33', border: '1px solid #eee', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontWeight: '600', whiteSpace: 'nowrap' }}>
                                    Preview
                                </button>
                            </div>
                            {tourEmbedUrl.trim() && (
                                <p style={{ fontSize: '12px', color: '#888', marginTop: '6px' }}>
                                    Detected type: <strong style={{ color: '#FF7E33' }}>{detectEmbedTourType(tourEmbedUrl)}</strong>
                                </p>
                            )}
                        </div>

                        {showEmbedPreview && tourEmbedUrl && (
                            <div style={{ marginTop: '10px', borderRadius: '10px', overflow: 'hidden', border: '1px solid #eee', height: '200px' }}>
                                <iframe src={tourEmbedUrl} style={{ width: '100%', height: '100%', border: 'none' }} allowFullScreen title="Tour preview" />
                            </div>
                        )}

                        <button type="button" onClick={handleAddEmbedTour} disabled={!tourEmbedUrl.trim() || isSubmittingTour}
                            style={!tourEmbedUrl.trim() || isSubmittingTour ? btnDisabled : btnOrange}>
                            {isSubmittingTour ? 'Saving…' : 'Add Tour'}
                        </button>
                    </div>
                )}

                {tourError   && <div style={{ color: '#c0392b', background: '#fff0ee', border: '1px solid #f5c6c2', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', marginTop: '12px' }}>{tourError}</div>}
                {tourSuccess && <div style={{ color: '#1a7a4a', background: '#edfaf3', border: '1px solid #b6efd4', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', marginTop: '12px' }}>✓ {tourSuccess}</div>}
            </div>
        </div>
    );
}

export default HostelManagerHostelInfo;
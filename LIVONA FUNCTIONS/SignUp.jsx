import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './auth.css';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
    Wifi,
    ShieldCheck,
    Droplets,
    Zap,
    Shirt,
    Dumbbell,
    Car,
    Wind,
    Eye,
    EyeOff,
    MapPin,
    Upload,
    Link2,
    X,
    Camera
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

function SignUp() {
    const [step, setStep] = useState(1);
    const [role, setRole] = useState('');
    const { signup, verifyOtp, saveHostelData, saveBankDetails, saveVirtualTours, resendSignupOtp } = useAuth();
    const navigate = useNavigate();

    const [error, setError] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otpToken, setOtpToken] = useState('');
    const [gender, setGender] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [resendCooldown, setResendCooldown] = useState(0);
    const [submitting, setSubmitting] = useState(false);

    const [hostelName, setHostelName] = useState('');
    const [hostelAddress, setHostelAddress] = useState('');
    const [hostelLatitude, setHostelLatitude] = useState(null);
    const [hostelLongitude, setHostelLongitude] = useState(null);
    const [hostelType, setHostelType] = useState('Single & Double');
    const [hostelPrice, setHostelPrice] = useState('');
    const [hostelGender] = useState('unisex');
    const [hostelDesc, setHostelDesc] = useState('');
    const [selectedAmenities, setSelectedAmenities] = useState([]);

    // ── Cover photo ──
    const [coverPhotoFile, setCoverPhotoFile] = useState(null);
    const [coverPhotoPreview, setCoverPhotoPreview] = useState('');
    const coverPhotoInputRef = useRef(null);

    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const geocodeTimerRef = useRef(null);
    const [geocodeQuery, setGeocodeQuery] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);

    const [tourTab, setTourTab] = useState('upload');
    const [tourEntries, setTourEntries] = useState([]);
    const [currentTourFile, setCurrentTourFile] = useState(null);
    const [tourEmbedUrl, setTourEmbedUrl] = useState('');
    const [tourTitle, setTourTitle] = useState('');
    const [showEmbedPreview, setShowEmbedPreview] = useState(false);

    const [acceptsPayments, setAcceptsPayments] = useState(false);
    const [bankName, setBankName] = useState('');
    const [accountNumber, setAccountNumber] = useState('');
    const [accountName, setAccountName] = useState('');

    const hostelIdRef = useRef(null);

    const amenitiesList = [
        { id: 'wifi', label: 'WiFi', icon: <Wifi size={18} /> },
        { id: 'security', label: 'Security', icon: <ShieldCheck size={18} /> },
        { id: 'water', label: 'Water', icon: <Droplets size={18} /> },
        { id: 'power', label: 'Electricity', icon: <Zap size={18} /> },
        { id: 'laundry', label: 'Laundry', icon: <Shirt size={18} /> },
        { id: 'gym', label: 'Gym', icon: <Dumbbell size={18} /> },
        { id: 'parking', label: 'Parking', icon: <Car size={18} /> },
        { id: 'ac', label: 'AC', icon: <Wind size={18} /> }
    ];

    const roles = [
        { id: 'student', label: 'Student', icon: '🎓' },
        { id: 'vendor', label: 'MealPlan Vendor', icon: '🍲' },
        { id: 'manager', label: 'Hostel Manager', icon: '🏨' }
    ];

    useEffect(() => {
        if (resendCooldown <= 0) return undefined;
        const timer = setInterval(() => {
            setResendCooldown(prev => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    useEffect(() => {
        if (step !== 4 || role !== 'manager') return;

        const timeout = setTimeout(() => {
            if (!mapContainerRef.current || mapRef.current) return;

            const NILE = { lng: 7.401616407973204, lat: 9.017927226846302 };
            const map = new mapboxgl.Map({
                container: mapContainerRef.current,
                style: 'mapbox://styles/mapbox/streets-v12',
                center: [NILE.lng, NILE.lat],
                zoom: 13
            });

            map.addControl(new mapboxgl.NavigationControl(), 'top-right');
            map.addControl(new mapboxgl.GeolocateControl({
                positionOptions: { enableHighAccuracy: true },
                trackUserLocation: false
            }), 'top-right');

            map.on('click', (e) => {
                placeMarker(map, e.lngLat.lng, e.lngLat.lat);
                reverseGeocode(e.lngLat.lng, e.lngLat.lat);
            });

            mapRef.current = map;
        }, 100);

        return () => {
            clearTimeout(timeout);
            if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
            markerRef.current = null;
        };
    }, [step, role]);

    const placeMarker = (map, lng, lat) => {
        if (markerRef.current) markerRef.current.remove();
        const marker = new mapboxgl.Marker({ color: '#FF7E33', draggable: true })
            .setLngLat([lng, lat]).addTo(map);
        marker.on('dragend', () => {
            const pos = marker.getLngLat();
            setHostelLatitude(pos.lat);
            setHostelLongitude(pos.lng);
            reverseGeocode(pos.lng, pos.lat);
        });
        markerRef.current = marker;
        setHostelLatitude(lat);
        setHostelLongitude(lng);
    };

    const reverseGeocode = async (lng, lat) => {
        try {
            const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${mapboxgl.accessToken}&types=address,place`);
            const data = await res.json();
            if (data.features?.length > 0) {
                setHostelAddress(data.features[0].place_name);
                setGeocodeQuery(data.features[0].place_name);
            }
        } catch {}
    };

    const handleGeocodeInput = (val) => {
        setGeocodeQuery(val);
        setHostelAddress(val);
        clearTimeout(geocodeTimerRef.current);
        if (val.length < 3) { setSuggestions([]); setShowSuggestions(false); return; }
        geocodeTimerRef.current = setTimeout(() => fetchSuggestions(val), 350);
    };

    const fetchSuggestions = async (q) => {
        try {
            const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${mapboxgl.accessToken}&country=NG&limit=5&types=address,place,poi`);
            const data = await res.json();
            setSuggestions(data.features || []);
            setShowSuggestions(true);
        } catch {}
    };

    const selectSuggestion = (feature) => {
        const [lng, lat] = feature.center;
        setHostelAddress(feature.place_name);
        setGeocodeQuery(feature.place_name);
        setSuggestions([]);
        setShowSuggestions(false);
        if (mapRef.current) {
            mapRef.current.flyTo({ center: [lng, lat], zoom: 16 });
            placeMarker(mapRef.current, lng, lat);
        }
    };

    // ── Cover photo handler ──
    const handleCoverPhotoChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setCoverPhotoFile(file);
        setCoverPhotoPreview(URL.createObjectURL(file));
    };

    const handleTourFile = (e) => { const f = e.target.files[0]; if (f) setCurrentTourFile(f); };

    const addTourEntry = () => {
        if (tourTab === 'upload') {
            if (!currentTourFile) { setError('Please select a file first.'); return; }
            setTourEntries(prev => [...prev, { type: 'file', label: currentTourFile.name, file: currentTourFile }]);
            setCurrentTourFile(null);
        } else {
            if (!tourEmbedUrl.trim()) { setError('Please enter an embed URL.'); return; }
            setTourEntries(prev => [...prev, { type: 'embed', label: tourTitle || 'Virtual Tour', url: tourEmbedUrl }]);
            setTourEmbedUrl(''); setTourTitle(''); setShowEmbedPreview(false);
        }
        setError('');
    };

    const removeTourEntry = (i) => setTourEntries(prev => prev.filter((_, idx) => idx !== i));

    const toggleAmenity = (amenity) => {
        setSelectedAmenities(prev =>
            prev.includes(amenity) ? prev.filter(a => a !== amenity) : [...prev, amenity]
        );
    };

    const handleRoleSelect = (selectedRole) => { setRole(selectedRole); setStep(2); };

    const handleNextStep = async () => {
        if (!fullName || !email || !password || !confirmPassword || (role === 'student' && !gender)) {
            setError(role === 'student' ? 'Please fill in all personal details including gender.' : 'Please fill in all personal details.');
            return;
        }
        if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
        if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
        const nileEmailRegex = /^2\d{7}@nileuniversity\.edu\.ng$/;
        if (role === 'student' && !nileEmailRegex.test(email.toLowerCase())) {
            setError('Please use your valid format: 2xxxxxxx@nileuniversity.edu.ng');
            return;
        }
        setError('');
        setSubmitting(true);
        const result = await signup({ fullName, email, password, role, gender });
        setSubmitting(false);

        if (result.success) {
            setStep(3);
            setResendCooldown(60);
            setSuccessMessage(`A verification code has been sent to ${email}.`);
        } else {
            setError(result.error || 'Signup failed. Please try again.');
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        setSuccessMessage('');
        setSubmitting(true);
        const result = await verifyOtp(email, otpToken);
        setSubmitting(false);

        if (result.success) {
            if (role === 'manager') {
                setStep(4);
            } else if (role === 'vendor') {
                navigate('/vendor/dashboard');
            } else {
                navigate('/student');
            }
        } else {
            setError(result.error || 'Invalid OTP. Please try again.');
        }
    };

    // ── Upload cover photo to Supabase after hostel is created ──
    const uploadCoverPhoto = async (hostelId) => {
        if (!coverPhotoFile || !hostelId) return;
        try {
            const ext = coverPhotoFile.name.split('.').pop();
            const filePath = `hostel-covers/${hostelId}.${ext}`;
            const { error: uploadError } = await supabase.storage
                .from('hostel-assets')
                .upload(filePath, coverPhotoFile, { upsert: true });
            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('hostel-assets')
                .getPublicUrl(filePath);

            await supabase
                .from('hostels')
                .update({ image_url: publicUrl })
                .eq('id', hostelId);
        } catch (err) {
            console.error('Cover photo upload failed:', err.message);
            // Non-blocking — don't prevent signup from continuing
        }
    };

    const handleHostelDetailsNext = async (e) => {
        e.preventDefault();
        if (!hostelName || !hostelAddress || !hostelPrice) {
            setError('Please fill in essential hostel details.');
            return;
        }
        if (!hostelLatitude || !hostelLongitude) {
            setError('Please pin your hostel location on the map.');
            return;
        }
        setError('');
        setSubmitting(true);
        const result = await saveHostelData({
            name: hostelName,
            address: hostelAddress,
            latitude: hostelLatitude,
            longitude: hostelLongitude,
            type: hostelType,
            gender_type: hostelGender,
            price: hostelPrice,
            description: hostelDesc,
            amenities: selectedAmenities,
            accepts_online_payment: false
        });

        if (result.success) {
            hostelIdRef.current = result.hostelId;
            // Upload cover photo in background (non-blocking)
            await uploadCoverPhoto(result.hostelId);
            setSubmitting(false);
            setStep(5);
        } else {
            setSubmitting(false);
            setError(result.error || 'Failed to save hostel. Please try again.');
        }
    };

    const handleVirtualTourNext = async () => {
        setError('');
        setSubmitting(true);
        if (tourEntries.length > 0) {
            await saveVirtualTours(hostelIdRef.current, tourEntries);
        }
        setSubmitting(false);
        setStep(6);
    };

    const handleSubmit = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        setError('');
        setSubmitting(true);
        if (acceptsPayments && hostelIdRef.current) {
            const result = await saveBankDetails(hostelIdRef.current, { bankName, accountNumber, accountName });
            if (!result.success) {
                setSubmitting(false);
                setError(result.error || 'Failed to save bank details.');
                return;
            }
        }
        setSubmitting(false);
        navigate('/hostel-manager/dashboard');
    };

    const handleResendOtp = async () => {
        if (resendCooldown > 0) return;
        setError('');
        setSuccessMessage('');
        const result = await resendSignupOtp(email);
        if (result.success) {
            setResendCooldown(60);
            setSuccessMessage(`A new verification code has been sent to ${email}.`);
            return;
        }
        setError(result.error || 'Unable to resend verification code.');
    };

    const handleChangeEmail = () => {
        setOtpToken('');
        setError('');
        setSuccessMessage('');
        setResendCooldown(0);
        setStep(2);
    };

    const managerSteps = [
        { n: 2, label: 'Account' },
        { n: 3, label: 'Verify' },
        { n: 4, label: 'Hostel' },
        { n: 5, label: 'Tour' },
        { n: 6, label: 'Payment' }
    ];

    return (
        <div className="login-container">
            <div className="login-card">
                <nav className="login-nav">
                    <span className="logo-icon">🏠</span> <span className="logo-text">Livona</span>
                </nav>

                {/* ── Progress bar for manager ── */}
                {role === 'manager' && [2, 3, 4, 5, 6].includes(step) && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
                        {managerSteps.map((s, i) => (
                            <div key={s.n} style={{ display: 'flex', alignItems: 'center' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                    <div style={{
                                        width: '30px', height: '30px', borderRadius: '50%',
                                        background: step >= s.n ? '#FF7E33' : '#eee',
                                        color: step >= s.n ? '#fff' : '#aaa',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '12px', fontWeight: '700',
                                        boxShadow: step === s.n ? '0 0 0 3px rgba(255,126,51,0.2)' : 'none',
                                        transition: 'all 0.3s'
                                    }}>
                                        {step > s.n ? '✓' : i + 1}
                                    </div>
                                    <span style={{ fontSize: '9px', color: step >= s.n ? '#FF7E33' : '#aaa', fontWeight: '600' }}>{s.label}</span>
                                </div>
                                {i < managerSteps.length - 1 && (
                                    <div style={{ width: '28px', height: '2px', marginBottom: '16px', background: step > s.n ? '#FF7E33' : '#eee', transition: 'background 0.3s' }} />
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* ── Role ── */}
                {step === 1 && (
                    <>
                        <h2 id="login-header">Choose Account Type</h2>
                        <p id="intro-login-paragragh">Select your role to get started with Livona.</p>
                        <div className="role-selection-container">
                            {roles.map((r) => (
                                <div
                                    key={r.id}
                                    className={`role-card ${role === r.id ? 'selected' : ''}`}
                                    onClick={() => handleRoleSelect(r.id)}
                                >
                                    <span className="role-icon">{r.icon}</span>
                                    <span>{r.label}</span>
                                    <span style={{ marginLeft: 'auto', color: '#ccc' }}>→</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* ── Personal Details ── */}
                {step === 2 && (
                    <>
                        <button className="back-button" onClick={() => setStep(1)} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '1.2em', fontWeight: 'bold' }}>&#10094;</span> Roles
                        </button>

                        <h2 id="login-header">Create Account</h2>
                        <p id="intro-login-paragragh">Personal details for <strong>{roles.find(r => r.id === role)?.label}</strong></p>

                        <div className="login-form">
                            <label htmlFor="fullname">Full Name</label>
                            <div className="input-group">
                                <input id="fullname" type="text" placeholder="John Doe" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                            </div>

                            <label htmlFor="email">Email</label>
                            <div className="input-group">
                                <input id="email" type="email" placeholder="manager@university.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
                            </div>

                            <label htmlFor="password">Password</label>
                            <div className="input-group" style={{ position: 'relative' }}>
                                <input id="password" type={showPassword ? "text" : "password"} placeholder="Min. 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ paddingRight: '45px' }} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#666', display: 'flex', alignItems: 'center', padding: '5px' }}>
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>

                            <label htmlFor="confirm-password">Confirm Password</label>
                            <div className="input-group" style={{ position: 'relative' }}>
                                <input id="confirm-password" type={showConfirmPassword ? "text" : "password"} placeholder="Re-enter password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={{ paddingRight: '45px' }} />
                                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#666', display: 'flex', alignItems: 'center', padding: '5px' }}>
                                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>

                            {role === 'student' && (
                                <div className="gender-selection-step" style={{ marginBottom: '20px' }}>
                                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '500', color: '#333' }}>Gender</label>
                                    <div style={{ display: 'flex', gap: '15px' }}>
                                        <button type="button" onClick={() => setGender('male')} className={`gender-btn ${gender === 'male' ? 'selected' : ''}`} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: gender === 'male' ? '2px solid #FF7E33' : '1px solid #ddd', background: gender === 'male' ? '#fff7f2' : 'white', color: gender === 'male' ? '#FF7E33' : '#666', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s ease' }}>
                                            Male
                                        </button>
                                        <button type="button" onClick={() => setGender('female')} className={`gender-btn ${gender === 'female' ? 'selected' : ''}`} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: gender === 'female' ? '2px solid #FF7E33' : '1px solid #ddd', background: gender === 'female' ? '#fff7f2' : 'white', color: gender === 'female' ? '#FF7E33' : '#666', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s ease' }}>
                                            Female
                                        </button>
                                    </div>
                                </div>
                            )}

                            {error && <div style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>{error}</div>}

                            {role === 'manager' ? (
                                <button type="button" id="login-button" onClick={handleNextStep} disabled={submitting}>
                                    {submitting ? 'Sending code…' : 'Next: Verify Email'}
                                </button>
                            ) : (
                                <button type="button" id="login-button" onClick={handleNextStep} disabled={submitting}>
                                    {submitting ? 'Signing up…' : 'Sign Up'}
                                </button>
                            )}
                        </div>
                    </>
                )}

                {/* ── OTP ── */}
                {step === 3 && (
                    <>
                        <button className="back-button" onClick={handleChangeEmail} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '1.2em', fontWeight: 'bold' }}>&#10094;</span> Change Email
                        </button>

                        <h2 id="login-header">Verify Your Email</h2>
                        <p id="intro-login-paragragh">Enter the OTP sent to <strong>{email}</strong> to complete signup.</p>

                        <form className="login-form" onSubmit={handleVerifyOtp}>
                            <label htmlFor="otp-token">Verification Code</label>
                            <div className="input-group">
                                <input
                                    id="otp-token"
                                    type="text"
                                    placeholder="Enter 6-digit code"
                                    value={otpToken}
                                    onChange={(e) => setOtpToken(e.target.value.replace(/\D/g, '').slice(0, 8))}
                                    maxLength={8}
                                    style={{ letterSpacing: '4px', fontSize: '20px', textAlign: 'center', fontWeight: '700' }}
                                    required
                                />
                            </div>

                            {error && <div style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>{error}</div>}
                            {successMessage && <div style={{ color: '#0c7a43', marginBottom: '10px', fontSize: '14px' }}>{successMessage}</div>}

                            <button type="submit" id="login-button" disabled={submitting}>
                                {submitting ? 'Verifying…' : role === 'manager' ? 'Verify & Continue to Hostel Setup' : 'Verify & Enter Livona'}
                            </button>
                        </form>

                        <button type="button" className="btn-block btn-grey" onClick={handleResendOtp} disabled={resendCooldown > 0} style={{ marginBottom: '1rem' }}>
                            {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                        </button>
                    </>
                )}

                {/* ── Hostel Info + Map ── */}
                {step === 4 && role === 'manager' && (
                    <>
                        <h2 id="login-header">Hostel Information</h2>
                        <p id="intro-login-paragragh">Setup your professional hostel profile.</p>

                        <form className="login-form" onSubmit={handleHostelDetailsNext}>

                            {/* ── COVER PHOTO ── */}
                            <div style={{ marginBottom: '20px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: '500', color: '#333', marginBottom: '6px' }}>
                                    <Camera size={15} color="#FF7E33" /> Hostel Cover Photo
                                    <span style={{ color: '#aaa', fontWeight: '400', fontSize: '12px' }}>(Optional)</span>
                                </label>
                                <p style={{ fontSize: '12px', color: '#888', margin: '0 0 10px' }}>
                                    This is the main photo students will see on your hostel card.
                                </p>
                                <div
                                    onClick={() => coverPhotoInputRef.current?.click()}
                                    style={{
                                        width: '100%', height: '160px', borderRadius: '12px',
                                        border: '2px dashed #ddd', overflow: 'hidden',
                                        background: '#fafafa', cursor: 'pointer',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        position: 'relative', marginBottom: '10px',
                                        transition: 'border-color 0.2s',
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.borderColor = '#FF7E33'}
                                    onMouseLeave={e => e.currentTarget.style.borderColor = coverPhotoPreview ? '#FF7E33' : '#ddd'}
                                >
                                    {coverPhotoPreview ? (
                                        <>
                                            <img
                                                src={coverPhotoPreview}
                                                alt="Cover preview"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                            <div style={{
                                                position: 'absolute', inset: 0,
                                                background: 'rgba(0,0,0,0.4)',
                                                display: 'flex', flexDirection: 'column',
                                                alignItems: 'center', justifyContent: 'center', gap: '6px'
                                            }}>
                                                <Camera size={22} color="white" />
                                                <span style={{ color: 'white', fontSize: '12px', fontWeight: '600' }}>Change Photo</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div style={{ textAlign: 'center', color: '#bbb' }}>
                                            <Camera size={28} style={{ marginBottom: '8px' }} />
                                            <p style={{ fontSize: '13px', fontWeight: '600', margin: '0 0 4px', color: '#aaa' }}>Click to upload a cover photo</p>
                                            <p style={{ fontSize: '11px', margin: 0 }}>JPG, PNG or WEBP recommended</p>
                                        </div>
                                    )}
                                </div>

                                <input
                                    ref={coverPhotoInputRef}
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={handleCoverPhotoChange}
                                />

                                {coverPhotoFile && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f9f9f9', padding: '8px 12px', borderRadius: '8px', border: '1px solid #eee' }}>
                                        <span style={{ fontSize: '13px', color: '#555', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            📷 {coverPhotoFile.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => { setCoverPhotoFile(null); setCoverPhotoPreview(''); }}
                                            style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', display: 'flex' }}
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* ── Hostel Name ── */}
                            <label htmlFor="hostelName">Hostel Name</label>
                            <div className="input-group">
                                <input id="hostelName" type="text" placeholder="E.g. Emerald Heights Hall" value={hostelName} onChange={(e) => setHostelName(e.target.value)} required />
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: '500', color: '#333', marginBottom: '6px' }}>
                                <MapPin size={15} color="#FF7E33" /> Hostel Location
                            </label>

                            <div style={{ position: 'relative', marginBottom: '10px' }}>
                                <div className="input-group" style={{ margin: 0 }}>
                                    <input
                                        type="text"
                                        placeholder="Search address or place name…"
                                        value={geocodeQuery}
                                        onChange={(e) => handleGeocodeInput(e.target.value)}
                                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                        autoComplete="off"
                                    />
                                </div>
                                {showSuggestions && suggestions.length > 0 && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #ddd', borderRadius: '8px', zIndex: 1000, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }}>
                                        {suggestions.map((f) => (
                                            <div key={f.id} onMouseDown={() => selectSuggestion(f)} style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f0f0f0', fontSize: '13px' }} onMouseEnter={e => e.currentTarget.style.background = '#fff7f2'} onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                                                <div style={{ fontWeight: '500', color: '#333' }}>{f.text}</div>
                                                <div style={{ color: '#888', fontSize: '12px', marginTop: '2px' }}>{f.place_name}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <p style={{ fontSize: '12px', color: '#888', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <MapPin size={12} color="#888" /> Click the map to drop a pin, or drag to adjust.
                            </p>

                            <div ref={mapContainerRef} style={{ width: '100%', height: '260px', borderRadius: '12px', border: '1px solid #ddd', marginBottom: '10px', overflow: 'hidden' }} />

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                                <div>
                                    <label style={{ fontSize: '12px', color: '#888' }}>Latitude (auto)</label>
                                    <div className="input-group" style={{ margin: 0 }}>
                                        <input type="text" value={hostelLatitude ? hostelLatitude.toFixed(7) : ''} placeholder="Pin the map" readOnly style={{ background: '#f9f9f9', color: '#555', fontSize: '13px' }} />
                                    </div>
                                </div>
                                <div>
                                    <label style={{ fontSize: '12px', color: '#888' }}>Longitude (auto)</label>
                                    <div className="input-group" style={{ margin: 0 }}>
                                        <input type="text" value={hostelLongitude ? hostelLongitude.toFixed(7) : ''} placeholder="Pin the map" readOnly style={{ background: '#f9f9f9', color: '#555', fontSize: '13px' }} />
                                    </div>
                                </div>
                            </div>

                            <label htmlFor="hostelAddress">Full Address</label>
                            <div className="input-group">
                                <input id="hostelAddress" type="text" placeholder="Auto-filled from map…" value={hostelAddress} onChange={(e) => setHostelAddress(e.target.value)} />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                <div>
                                    <label htmlFor="hostelType">Room Type</label>
                                    <div className="input-group">
                                        <select id="hostelType" value={hostelType} onChange={(e) => setHostelType(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', color: 'white' }}>
                                            <option value="Single & Double">Single & Double</option>
                                            <option value="Single Only">Single Only</option>
                                            <option value="Double Only">Double Only</option>
                                            <option value="Shared Hall">Shared Hall</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="hostelPrice">Base Price (₦)</label>
                                    <div className="input-group">
                                        <input id="hostelPrice" type="number" placeholder="150,000" value={hostelPrice} onChange={(e) => setHostelPrice(e.target.value)} required />
                                    </div>
                                </div>
                            </div>

                            <label htmlFor="hostelDesc">Short Description</label>
                            <div className="input-group">
                                <textarea id="hostelDesc" placeholder="Describe your hostel's best features..." value={hostelDesc} onChange={(e) => setHostelDesc(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', minHeight: '80px', color: 'white', fontFamily: 'inherit' }} />
                            </div>

                            <label style={{ marginTop: '20px', display: 'block' }}>Amenities (Featured in Student Card)</label>
                            <div className="amenities-selection" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px', background: '#f9f9f9', padding: '15px', borderRadius: '12px' }}>
                                {amenitiesList.map(item => (
                                    <div
                                        key={item.id}
                                        className={`amenity-item ${selectedAmenities.includes(item.id) ? 'selected' : ''}`}
                                        onClick={() => toggleAmenity(item.id)}
                                        style={{
                                            padding: '8px 12px',
                                            border: selectedAmenities.includes(item.id) ? '2px solid #FF7E33' : '1px solid #ddd',
                                            borderRadius: '8px',
                                            cursor: 'pointer',
                                            fontSize: '14px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            color: '#333',
                                            background: selectedAmenities.includes(item.id) ? '#fff7f2' : '#fff'
                                        }}
                                    >
                                        <span>{item.icon}</span>
                                        <span>{item.label}</span>
                                    </div>
                                ))}
                            </div>

                            {error && <div style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>{error}</div>}
                            <button type="submit" id="login-button" disabled={submitting}>
                                {submitting ? 'Saving…' : 'Next: Virtual Tour'}
                            </button>
                        </form>
                    </>
                )}

                {/* ── Virtual Tour ── */}
                {step === 5 && role === 'manager' && (
                    <>
                        <button className="back-button" onClick={() => setStep(4)} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '1.2em', fontWeight: 'bold' }}>&#10094;</span> Hostel
                        </button>

                        <h2 id="login-header">Virtual Tour</h2>
                        <p id="intro-login-paragragh">Let students explore your hostel remotely. <span style={{ color: '#aaa' }}>(Optional)</span></p>

                        <div className="login-form">
                            <div style={{ display: 'flex', background: '#f3f3f3', borderRadius: '10px', padding: '4px', marginBottom: '16px' }}>
                                {[{ id: 'upload', label: 'Upload File', icon: <Upload size={14} /> }, { id: 'embed', label: 'Embed URL', icon: <Link2 size={14} /> }].map(t => (
                                    <button key={t.id} type="button" onClick={() => { setTourTab(t.id); setError(''); }} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '600', transition: 'all 0.2s', background: tourTab === t.id ? '#fff' : 'transparent', color: tourTab === t.id ? '#FF7E33' : '#888', boxShadow: tourTab === t.id ? '0 1px 4px rgba(0,0,0,0.1)' : 'none' }}>
                                        {t.icon} {t.label}
                                    </button>
                                ))}
                            </div>

                            {tourTab === 'upload' && (
                                <div>
                                    <label htmlFor="tourFile" style={{ display: 'block', border: '2px dashed #ddd', borderRadius: '12px', padding: '28px', textAlign: 'center', cursor: 'pointer', background: '#fafafa' }}
                                        onDragOver={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#FF7E33'; }}
                                        onDragLeave={e => { e.currentTarget.style.borderColor = '#ddd'; }}
                                        onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = '#ddd'; const f = e.dataTransfer.files[0]; if (f) setCurrentTourFile(f); }}>
                                        <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🎬</div>
                                        <p style={{ fontWeight: '600', color: '#333', marginBottom: '4px' }}>Click to upload or drag & drop</p>
                                        <p style={{ fontSize: '12px', color: '#888' }}>MP4, WebM, JPG, PNG — 360° video or image</p>
                                        <input id="tourFile" type="file" accept="video/*,image/*" style={{ display: 'none' }} onChange={handleTourFile} />
                                    </label>
                                    {currentTourFile && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', background: '#f9f9f9', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eee' }}>
                                            <span style={{ fontSize: '1.4rem' }}>🎬</span>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '13px', fontWeight: '500', color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentTourFile.name}</div>
                                                <div style={{ fontSize: '12px', color: '#888' }}>{(currentTourFile.size / (1024 * 1024)).toFixed(2)} MB</div>
                                            </div>
                                            <button type="button" onClick={() => setCurrentTourFile(null)} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer' }}><X size={16} /></button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {tourTab === 'embed' && (
                                <div>
                                    <label style={{ color: '#333', fontSize: '14px', fontWeight: '500' }}>Tour Title</label>
                                    <div className="input-group">
                                        <input type="text" placeholder="E.g. Living Room Tour" value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} />
                                    </div>
                                    <label style={{ color: '#333', fontSize: '14px', fontWeight: '500' }}>Embed URL <span style={{ color: '#aaa', fontSize: '12px' }}>(Matterport, YouTube 360, etc.)</span></label>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <div className="input-group" style={{ flex: 1, margin: 0 }}>
                                            <input type="url" placeholder="https://my.matterport.com/show/?m=abc123" value={tourEmbedUrl} onChange={(e) => { setTourEmbedUrl(e.target.value); setShowEmbedPreview(false); }} />
                                        </div>
                                        <button type="button" onClick={() => setShowEmbedPreview(true)} style={{ padding: '0 14px', background: '#FF7E33', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap', fontWeight: '600' }}>Preview</button>
                                    </div>
                                    {showEmbedPreview && tourEmbedUrl && (
                                        <div style={{ marginTop: '10px', borderRadius: '10px', overflow: 'hidden', border: '1px solid #eee', height: '220px' }}>
                                            <iframe src={tourEmbedUrl} style={{ width: '100%', height: '100%', border: 'none' }} allowFullScreen title="Tour preview" />
                                        </div>
                                    )}
                                </div>
                            )}

                            <button type="button" onClick={addTourEntry} style={{ width: '100%', marginTop: '12px', padding: '11px', borderRadius: '8px', border: '1px dashed #FF7E33', background: 'transparent', color: '#FF7E33', fontWeight: '600', cursor: 'pointer', fontSize: '14px' }}>
                                + Add Tour
                            </button>

                            {tourEntries.length > 0 && (
                                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <label style={{ color: '#333', fontSize: '14px', fontWeight: '500' }}>Added Tours</label>
                                    {tourEntries.map((t, i) => (
                                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f9f9f9', padding: '10px 14px', borderRadius: '8px', border: '1px solid #eee' }}>
                                            <span>{t.type === 'file' ? '🎬' : '🔗'}</span>
                                            <span style={{ flex: 1, fontSize: '13px', fontWeight: '500', color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.label}</span>
                                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', background: '#fff7f2', color: '#FF7E33', fontWeight: '600' }}>{t.type === 'file' ? 'Upload' : 'Embed'}</span>
                                            <button type="button" onClick={() => removeTourEntry(i)} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer' }}><X size={15} /></button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {error && <div style={{ color: '#ff4444', marginTop: '10px', fontSize: '14px' }}>{error}</div>}

                            <button type="button" id="login-button" onClick={handleVirtualTourNext} disabled={submitting} style={{ marginTop: '20px' }}>
                                {submitting ? 'Saving…' : tourEntries.length > 0 ? 'Save Tours & Continue' : 'Skip for Now'}
                            </button>
                        </div>
                    </>
                )}

                {/* ── Payment ── */}
                {step === 6 && role === 'manager' && (
                    <>
                        <button className="back-button" onClick={() => setStep(5)} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '1.2em', fontWeight: 'bold' }}>&#10094;</span> Tour
                        </button>

                        <h2 id="login-header">Payment Preferences</h2>
                        <p id="intro-login-paragragh">How do you want to collect rent?</p>

                        <div className="login-form">
                            <div className="payment-preference-card" style={{ border: '1px solid #eee', borderRadius: '12px', padding: '20px', marginBottom: '25px', background: '#f9f9f9' }}>
                                <p style={{ fontWeight: '500', marginBottom: '15px', color: '#333' }}>
                                    Do you want to accept rent payments directly via the Livona App?
                                </p>
                                <div style={{ display: 'flex', gap: '15px' }}>
                                    <button type="button" onClick={() => setAcceptsPayments(true)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: acceptsPayments ? '2px solid #FF7E33' : '1px solid #ddd', background: acceptsPayments ? '#fff7f2' : 'white', color: acceptsPayments ? '#FF7E33' : '#666', fontWeight: '600', cursor: 'pointer' }}>
                                        Yes, Enable Payments
                                    </button>
                                    <button type="button" onClick={() => setAcceptsPayments(false)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: !acceptsPayments ? '2px solid #FF7E33' : '1px solid #ddd', background: !acceptsPayments ? '#fff7f2' : 'white', color: !acceptsPayments ? '#FF7E33' : '#666', fontWeight: '600', cursor: 'pointer' }}>
                                        No, I'll Handle It
                                    </button>
                                </div>
                            </div>

                            {acceptsPayments && (
                                <div className="bank-details-form animate-fade-in" style={{ animation: 'fadeIn 0.3s ease-in-out' }}>
                                    <h4 style={{ margin: '0 0 15px 0', color: '#333' }}>Bank Account Details</h4>
                                    <label htmlFor="bankName">Bank Name</label>
                                    <div className="input-group">
                                        <input id="bankName" type="text" placeholder="E.g. First Bank" value={bankName} onChange={(e) => setBankName(e.target.value)} required={acceptsPayments} />
                                    </div>
                                    <label htmlFor="accountNumber">Account Number</label>
                                    <div className="input-group">
                                        <input id="accountNumber" type="text" placeholder="E.g. 0123456789" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} required={acceptsPayments} />
                                    </div>
                                    <label htmlFor="accountName">Account Name</label>
                                    <div className="input-group">
                                        <input id="accountName" type="text" placeholder="E.g. Emerald Heights Ltd" value={accountName} onChange={(e) => setAccountName(e.target.value)} required={acceptsPayments} />
                                    </div>
                                </div>
                            )}

                            {error && <div style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>{error}</div>}

                            <button type="button" id="login-button" onClick={handleSubmit} disabled={submitting}>
                                {submitting ? 'Finishing…' : 'Complete Signup'}
                            </button>
                        </div>
                    </>
                )}

                <footer>
                    <p id="new-to-livona">Already have an account? <Link to="/login" id="sign-up-link">Login →</Link></p>
                </footer>
            </div>
        </div>
    );
}

export default SignUp;
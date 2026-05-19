import { createContext, useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const enrichUserWithProfile = async (sessionUser) => {
        if (!sessionUser) return null;

        console.log("Enriching user with profile:", sessionUser.id);
        try {
            const { data: profile, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', sessionUser.id)
                .single();

            if (error) {
                console.warn("Profile not found or inaccessible:", error.message);
                const role = sessionUser.user_metadata?.role || 'student';
                const gender = sessionUser.user_metadata?.gender || null;
                return { ...sessionUser, role, gender, firstName: 'User', fullName: 'New User' };
            }

            const names = profile.full_name?.split(' ') || [];
            const firstName = names[0] || '';
            const lastName = names.slice(1).join(' ') || '';
            const gender = profile.gender || sessionUser.user_metadata?.gender || null;
            return { ...sessionUser, ...profile, gender, firstName, lastName };
        } catch (err) {
            console.error("Error in enrichUserWithProfile:", err);
            return { ...sessionUser, role: 'student' };
        }
    };

    const createUserRecords = async ({ userId, fullName, role, gender }) => {
        const { error: profileError } = await supabase
            .from('profiles')
            .upsert(
                [{ id: userId, full_name: fullName, role, gender }],
                { onConflict: 'id', ignoreDuplicates: true }
            );

        if (profileError && profileError.code !== '23505') {
            throw profileError;
        }
    };

    const ensureProfileForSessionUser = async (sessionUser) => {
        if (!sessionUser) return;
        const metadata = sessionUser.user_metadata || {};

        try {
            await createUserRecords({
                userId: sessionUser.id,
                fullName: metadata.full_name || sessionUser.email || 'User',
                role: metadata.role || 'student',
                gender: metadata.gender || null,
            });
        } catch (error) {
            console.error("Error ensuring user records:", error.message || error);
        }
    };

    useEffect(() => {
        let isMounted = true;

        const safetyTimeout = setTimeout(() => {
            if (isMounted && loading) {
                console.warn("AuthProvider: Safety timeout reached. Forcing loading to false.");
                setLoading(false);
            }
        }, 6000);

        const initialize = async () => {
            console.log("AuthProvider: Initializing...");
            try {
                const { data: { session }, error } = await supabase.auth.getSession();

                if (error) {
                    console.error("Session fetch error:", error.message);
                }

                if (session && isMounted) {
                    console.log("Active session found:", session.user.email);
                    setUser({ ...session.user, role: 'loading profile...' });
                    enrichUserWithProfile(session.user).then(enriched => {
                        if (isMounted) setUser(enriched);
                    });
                }
            } catch (err) {
                console.error("Initialization crash:", err);
                console.error("Initialization error:", err);
                if (isMounted) setUser(null);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        initialize();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log("Auth State Changed:", event);
            if (session && isMounted) {
                ensureProfileForSessionUser(session.user).catch(e => console.error("ensureProfile err:", e));
                enrichUserWithProfile(session.user).then(enriched => {
                    console.log("onAuthStateChange enriched user role:", enriched?.role);
                    if (isMounted) setUser(enriched);
                });
            } else if (isMounted) {
                setUser(null);
            }
        });

        return () => {
            isMounted = false;
            clearTimeout(safetyTimeout);
            subscription.unsubscribe();
        };
    }, []);

    const signup = async (userData) => {
        const { email, password, fullName, role, gender } = userData;
        const normalizedEmail = email.toLowerCase().trim();

        console.log("Signing up user:", normalizedEmail);
        try {
            const { data, error } = await supabase.auth.signUp({
                email: normalizedEmail,
                password,
                options: {
                    data: {
                        full_name: fullName,
                        role,
                        gender: gender || null,
                    }
                }
            });

            if (error) {
                console.error("Signup error:", error);
                return { success: false, error: error.message };
            }

            if (data.user && !data.session) {
                return { success: true, requireOtp: true, email: normalizedEmail };
            }
            if (data.user && data.session) {
                await createUserRecords({ userId: data.user.id, fullName, role, gender: gender || null });
                return { success: true, requireOtp: false, email: normalizedEmail };
            }

            return { success: true, requireOtp: false, email: normalizedEmail };
        } catch (err) {
            console.error("Error signing up:", err);
            return { success: false, error: 'Failed to create account. Please try again.' };
        }
    };

    const verifyOtp = async (email, token) => {
        try {
            const normalizedEmail = email.toLowerCase().trim();
            console.log("Verifying OTP for:", normalizedEmail);

            const { data, error } = await supabase.auth.verifyOtp({
                email: normalizedEmail,
                token,
                type: 'signup'
            });

            if (error) {
                console.error("Verify OTP error:", error);
                return { success: false, error: error.message };
            }

            if (data.session && data.user) {
                try {
                    await createUserRecords({
                        userId: data.user.id,
                        fullName: data.user.user_metadata?.full_name || '',
                        role: data.user.user_metadata?.role || 'student',
                        gender: data.user.user_metadata?.gender || null,
                    });
                } catch (recordErr) {
                    console.warn("Profile already exists, skipping:", recordErr.message);
                }
                return { success: true };
            }
            return { success: true };

        } catch (err) {
            console.error('OTP verification error:', err);
            return { success: false, error: 'An unexpected error occurred' };
        }
    };

    const saveHostelData = async (hostel) => {
        try {
            const { data: { user: sessionUser } } = await supabase.auth.getUser();
            if (!sessionUser) return { success: false, error: 'Not authenticated.' };

            const { data: existing } = await supabase
                .from('hostels')
                .select('id')
                .eq('manager_id', sessionUser.id)
                .maybeSingle();

            if (existing) return { success: true, hostelId: existing.id };

            const { data: hostelData, error: hostelError } = await supabase
                .from('hostels')
                .insert([{
                    manager_id: sessionUser.id,
                    name: hostel.name,
                    address: hostel.address,
                    latitude: hostel.latitude ?? null,
                    longitude: hostel.longitude ?? null,
                    type: hostel.type || null,
                    gender_type: hostel.gender_type || 'unisex',
                    price: hostel.price || null,
                    description: hostel.description || '',
                    amenities: hostel.amenities || [],
                    image_url: '/livona-icon.png',
                    accepts_online_payment: hostel.accepts_online_payment || false
                }])
                .select()
                .single();

            if (hostelError) {
                console.error("Error creating hostel:", hostelError.message);
                return { success: false, error: hostelError.message };
            }

            return { success: true, hostelId: hostelData.id };
        } catch (err) {
            console.error("saveHostelData error:", err);
            return { success: false, error: 'Failed to save hostel.' };
        }
    };

    const saveBankDetails = async (hostelId, bankDetails) => {
        if (!hostelId || !bankDetails) return { success: true };
        try {
            const { error } = await supabase
                .from('hostel_bank_details')
                .insert([{
                    hostel_id: hostelId,
                    bank_name: bankDetails.bankName,
                    account_number: bankDetails.accountNumber,
                    account_name: bankDetails.accountName
                }]);
            if (error) {
                console.error("Bank details error:", error.message);
                return { success: false, error: error.message };
            }
            return { success: true };
        } catch (err) {
            console.error("saveBankDetails error:", err);
            return { success: false, error: 'Failed to save bank details.' };
        }
    };

    const saveVirtualTours = async (hostelId, tours) => {
        if (!hostelId || !tours || tours.length === 0) return { success: true };
        try {
            for (let i = 0; i < tours.length; i++) {
                const tour = tours[i];

                if (tour.type === 'file' && tour.file) {
                    const fileExt = tour.file.name.split('.').pop();
                    const filePath = `${hostelId}/${Date.now()}_${i}.${fileExt}`;

                    const { data: uploadData, error: uploadError } = await supabase.storage
                        .from('virtual-tours')
                        .upload(filePath, tour.file, { upsert: false });

                    if (uploadError) {
                        console.error("Tour file upload error:", uploadError.message);
                        continue;
                    }

                    const { data: urlData } = supabase.storage
                        .from('virtual-tours')
                        .getPublicUrl(uploadData.path);

                    const { error: insertError } = await supabase
                        .from('hostel_virtual_tours')
                        .insert([{
                            hostel_id: hostelId,
                            tour_title: tour.label || 'Virtual Tour',
                            tour_type: tour.file.type.startsWith('video') ? 'video' : '360_image',
                            file_path: urlData.publicUrl,
                            is_primary: i === 0
                        }]);

                    if (insertError) console.error("Tour insert error:", insertError.message);

                } else if (tour.type === 'embed' && tour.url) {
                    const isMatterport = tour.url.includes('matterport.com');

                    const { error: insertError } = await supabase
                        .from('hostel_virtual_tours')
                        .insert([{
                            hostel_id: hostelId,
                            tour_title: tour.label || 'Virtual Tour',
                            tour_type: isMatterport ? 'matterport' : 'iframe',
                            tour_url: tour.url,
                            is_primary: i === 0
                        }]);

                    if (insertError) console.error("Embed tour insert error:", insertError.message);
                }
            }
            return { success: true };
        } catch (err) {
            console.error("saveVirtualTours error:", err);
            return { success: false, error: 'Failed to save virtual tours.' };
        }
    };

    const resendSignupOtp = async (email) => {
        try {
            const normalizedEmail = email.toLowerCase().trim();
            console.log("Resending OTP for:", normalizedEmail);
            const { data, error } = await supabase.auth.resend({
                type: 'signup',
                email: normalizedEmail,
            });

            if (error) return { success: false, error: error.message };
            return { success: true };
        } catch (err) {
            console.error('Resend OTP error:', err);
            return { success: false, error: 'Unable to resend OTP right now' };
        }
    };

    const login = async (email, password) => {
        try {
            console.log("Attempting signInWithPassword...");
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                console.error("signInWithPassword failed:", error);
                return { success: false, error: error.message };
            }

            console.log("signInWithPassword success! User:", data.user.id);
            console.log("Ensuring profile...");

            ensureProfileForSessionUser(data.user).catch(e => console.error("ensureProfile err:", e));

            console.log("Enriching user profile...");
            let role = data.user?.user_metadata?.role || 'student';

            try {
                const profilePromise = supabase.from('profiles').select('*').eq('id', data.user.id).single();
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2000));

                const { data: profile, error: profileErr } = await Promise.race([profilePromise, timeoutPromise]);
                if (profile && !profileErr && profile.role) {
                    role = profile.role;
                }
            } catch (err) {
                console.warn("Profile fetch timed out or failed:", err);
            }

            const finalUser = { ...data.user, role };
            console.log("Login sequence finished. Role determined:", role);

            setUser(finalUser);
            return { success: true, user: finalUser };
        } catch (err) {
            console.error("Critical error in login function:", err);
            return { success: false, error: "Critical error during login." };
        }
    };

    const logout = async () => {
        await supabase.auth.signOut();
        setUser(null);
        navigate('/login');
    };

    const requestPasswordReset = async (email) => {
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
            });

            if (error) {
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (err) {
            console.error('Password reset request error:', err);
            return { success: false, error: 'An unexpected error occurred' };
        }
    };

    const resetPassword = async (newPassword) => {
        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) {
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (err) {
            console.error('Password reset error:', err);
            return { success: false, error: 'An unexpected error occurred' };
        }
    };

    const updateProfile = async (profileData) => {
        if (!user) return { success: false, error: "Not authenticated" };

        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    full_name: profileData.fullName,
                    gender: profileData.gender
                })
                .eq('id', user.id);

            if (error) throw error;

            const enriched = await enrichUserWithProfile(user);
            setUser(enriched);

            return { success: true };
        } catch (err) {
            console.error("Error updating profile:", err);
            return { success: false, error: err.message };
        }
    };

    return (
        <AuthContext.Provider value={{
            user,
            signup,
            verifyOtp,
            saveHostelData,
            saveBankDetails,
            saveVirtualTours,
            resendSignupOtp,
            login,
            logout,
            requestPasswordReset,
            resetPassword,
            updateProfile,
            loading
        }}>
            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '10px' }}>
                    <p>Connecting to Livona Services...</p>
                    <button onClick={() => setLoading(false)} style={{ fontSize: '12px', background: 'none', border: 'none', color: '#666', cursor: 'pointer', textDecoration: 'underline' }}>
                        Enter Offline Mode
                    </button>
                </div>
            ) : children}
        </AuthContext.Provider>
    );
};
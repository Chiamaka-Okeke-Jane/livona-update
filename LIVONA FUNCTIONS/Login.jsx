import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './auth.css';
import googleIcon from '../../assets/icons/google.svg';
import appleIcon from '../../assets/icons/apple.svg';

const Icons = {
    Mail: () => (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="2" y="4" width="20" height="16" rx="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 6L12 13L2 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ),
    Eye: () => (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ),
    EyeOff: () => (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M3 3L21 21M10.5 10.5C10.0353 10.9647 9.75 11.6022 9.75 12.3C9.75 13.7912 10.9588 15 12.45 15C13.1478 15 13.7853 14.7147 14.25 14.25M19.5 16.5C17.7 18.3 15 20 12 20C5 20 1 12 1 12C1 12 2.5 9.5 5 7.5M9 5.25C9.96 5.08 10.97 5 12 5C19 5 23 12 23 12C23 12 22.3 13.4 21 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ),
    Home: () => (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M3 10L12 3L21 10V20C21 21.1 20.1 22 19 22H5C3.9 22 3 21.1 3 20V10Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M9 22V12H15V22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 3V3.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    )
};

function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setStatus('Signing in with password...');

        try {
            const result = await login(email, password);

            if (result.success) {
                setStatus('Login success! Navigating...');
                console.log("Login result success. Navigating...");
                const destination = result.user.role === 'vendor' ? '/vendor/dashboard' :
                                    result.user.role === 'manager' ? '/hostel-manager/dashboard' :
                                    result.user.role === 'admin' ? '/admin/dashboard' :
                                    '/student';
                window.location.href = destination;
            } else {
                console.error("Login result failure:", result.error);
                setError(result.error || 'Invalid email or password');
                setStatus('');
                alert("Login Failed: " + (result.error || 'Invalid credentials'));
            }
        } catch (error) {
            console.error("Unhandled login error:", error);
            setError(error.message || 'An unexpected error occurred during login.');
            setStatus('');
        }
    };

    // Auto-redirect if already logged in
    const { user } = useAuth();
    useEffect(() => {
        if (user && user.role && user.role !== 'loading profile...') {
            if (user.role === 'vendor') {
                navigate('/vendor/dashboard');
            } else if (user.role === 'manager') {
                navigate('/hostel-manager/dashboard');
            } else if (user.role === 'admin') {
                navigate('/admin/dashboard');
            } else {
                navigate('/student');
            }
        }
    }, [user, navigate]);

    return (
        <div className="login-container">
            <div className="login-card">
                <nav className="login-nav">
                    <span className="logo-icon">
                        <Icons.Home />
                    </span>
                    <span className="logo-text">Livona</span>
                </nav>

                <h2 id="login-header">Welcome back!</h2>
                <p id="intro-login-paragragh">Login to find your perfect hostel & meal plan.</p>
                
                {/* <div style={{background: '#f8f9fa', padding: '10px', fontSize: '10px', wordBreak: 'break-all'}}>
                    <strong>DEBUG LOG:</strong><br/>
                    User: {user ? user.role : 'null'}<br/>
                    Success status: {status || 'none'}<br/>
                    Error: {error || 'none'}
                </div> */}

                <form className="login-form" onSubmit={handleSubmit}>
                    <label htmlFor="email-input" id="email-label">Email</label>
                    <div className="input-group">
                        <input
                            id="email-input"
                            type="email"
                            placeholder="student@university.edu"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                        <span className="input-icon">
                            <Icons.Mail />
                        </span>
                    </div>

                    <label htmlFor="password-input" id="password-label">Password</label>
                    <div className="input-group">
                        <input
                            type={showPassword ? "text" : "password"}
                            id="password-input"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                        <span
                            className="input-icon"
                            onClick={() => setShowPassword(!showPassword)}
                            style={{
                                cursor: 'pointer',
                                backgroundColor: showPassword ? 'rgba(255, 126, 51, 0.1)' : 'transparent',
                                borderRadius: '6px',
                                padding: '4px',
                                transition: 'background-color 0.2s ease',
                                pointerEvents: 'auto'
                            }}
                        >
                            {showPassword ? <Icons.EyeOff /> : <Icons.Eye />}
                        </span>
                    </div>

                    {status && <div style={{ color: '#00af00', marginBottom: '10px', fontSize: '14px', fontWeight: 'bold' }}>{status}</div>}
                    {error && <div style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>{error}</div>}

                    <div className="forgot-password-wrapper">
                        <Link to="/forgot-password" id="forgot-password">Forgot Password?</Link>
                    </div>

                    <button type="submit" id="login-button">Login →</button>

                    <div className="divider">
                        <span className="line"></span>
                        <p id="or-continue-with">Or continue with</p>
                        <span className="line"></span>
                    </div>

                    <div className="social-login">
                        <button type="button" className="social-btn" id="google">
                            <img src={googleIcon} alt="" /> Google
                        </button>
                        <button type="button" className="social-btn" id="apple">
                            <img src={appleIcon} alt="" /> Apple
                        </button>
                    </div>
                </form>
                <footer>
                    <p id="new-to-livona">New to Livona? <Link to="/signup" id="sign-up-link">Sign Up →</Link></p>
                </footer>
            </div>
        </div>
    )
}
export default Login
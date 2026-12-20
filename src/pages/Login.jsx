import { useEffect, useState } from "preact/hooks";
import { useLocation } from "preact-iso";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { loginWithGoogle, signUpWithEmail } from "../lib/auth";
import { useCurrentUser } from "../lib/currentUser";
import "../styles/Login.css";
import googleLogo from "../assets/google-logo.svg";

export default function Login() {
    const { user, role, loading: userLoading } = useCurrentUser();
    const { route } = useLocation();
    const [isSignUp, setIsSignUp] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (userLoading || !user) return;
        route(role === "admin" ? "/admin" : "/borrow");
    }, [user, role, userLoading, route]);

    const toggleMode = () => {
        setIsSignUp((prev) => !prev);
        setError("");
        setConfirmPassword("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (isSignUp) {
            if (password.length < 6) {
                setError("Password must be at least 6 characters.");
                return;
            }
            if (password !== confirmPassword) {
                setError("Passwords do not match.");
                return;
            }
        }

        setLoading(true);
        try {
            if (isSignUp) {
                await signUpWithEmail(email, password, name);
            } else {
                await signInWithEmailAndPassword(auth, email.trim(), password);
            }
        } catch (err) {
            if (isSignUp) {
                if (err?.code === "auth/email-already-in-use") {
                    setError("An account with this email already exists.");
                } else if (err?.code === "auth/invalid-email") {
                    setError("Please enter a valid email address.");
                } else if (err?.code === "auth/weak-password") {
                    setError("Password must be at least 6 characters.");
                } else {
                    setError("Could not create account. Please try again.");
                }
            } else {
                setError("Invalid email or password");
            }
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        setError("");
        setLoading(true);
        try {
            await loginWithGoogle();
        } catch (err) {
            setError("Google login failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
    <main class="login-page">
      <section class="login-card">
        <p class="eyebrow">LAB TRACK</p>
        <h1>{isSignUp ? "Create an account" : "Welcome back"}</h1>
        <p class="subtitle">
          {isSignUp
            ? "Sign up to borrow or manage inventory"
            : "Sign in to borrow or manage inventory"}
        </p>

        {error && <p class="error-msg" role="alert">{error}</p>}

        <form onSubmit={handleSubmit} class="login-form">
          {isSignUp && (
            <div class="field">
              <label for="name">Full Name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Enter your full name"
                value={name}
                onInput={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div class="field">
            <label for="email">Email</label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              placeholder="you@gmail.com"
              value={email}
              onInput={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div class="field">
            <label for="password">Password</label>
            <div class="password-wrapper">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                placeholder={isSignUp ? "Create a password (min. 6 characters)" : "Enter your password"}
                value={password}
                onInput={(e) => setPassword(e.target.value)}
                minLength={isSignUp ? 6 : undefined}
                required
              />
              <button
                type="button"
                class="toggle-pw"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {isSignUp && (
            <div class="field">
              <label for="confirm-password">Confirm Password</label>
              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onInput={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
          )}

          <button type="submit" class="btn-primary" disabled={loading}>
            {loading
              ? isSignUp ? "Creating account..." : "Signing in..."
              : isSignUp ? "Sign up" : "Log in"}
          </button>
        </form>

        <div class="divider"><span>or</span></div>

        <button type="button" class="btn-google" onClick={handleGoogleLogin} disabled={loading}>
            <img src={googleLogo} alt=" " class="google-logo" width="30" height="30"/>
            {isSignUp ? "Sign up with Google" : "Sign in with Google"}
        </button>

        <p class="auth-switch">
          {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
          <button type="button" class="auth-switch-btn" onClick={toggleMode} disabled={loading}>
            {isSignUp ? "Log in" : "Sign up"}
          </button>
        </p>
      </section>
    </main>
  );
}
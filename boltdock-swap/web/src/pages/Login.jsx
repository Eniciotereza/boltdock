import { useState } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from "firebase/auth";
import { auth } from "../firebase/config";

export default function Login() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Enter your email address above first, then click Forgot Password.");
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("Password reset link sent! Check your inbox (and spam folder).");
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="brand-badge">BOLTDOCK</div>
        <h1>{isRegistering ? "Create Driver Account" : "Sign In to Swap"}</h1>
        <p className="muted">
          Reserve a charged battery slot and unlock it at the station keypad.
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>
            Email
            <input
              type="email"
              required
              placeholder="rider@boltdock.app"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && <div className="error-banner">{error}</div>}
          {message && (
            <div
              style={{
                background: "rgba(34, 197, 94, 0.15)",
                border: "1px solid #22c55e",
                color: "#86efac",
                padding: "0.6rem 0.8rem",
                borderRadius: "8px",
                fontSize: "0.85rem",
              }}
            >
              {message}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading
              ? "Connecting..."
              : isRegistering
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        {!isRegistering && (
          <button
            type="button"
            className="btn-link"
            disabled={loading}
            onClick={handleForgotPassword}
          >
            Forgot password?
          </button>
        )}

        <button
          type="button"
          className="btn-link"
          onClick={() => {
            setIsRegistering(!isRegistering);
            setError("");
            setMessage("");
          }}
        >
          {isRegistering
            ? "Already have an account? Sign in"
            : "New rider? Create an account"}
        </button>
      </div>
    </div>
  );
}
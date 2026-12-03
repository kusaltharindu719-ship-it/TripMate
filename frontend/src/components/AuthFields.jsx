import { useState } from "react";
import Navbar from "./Navbar";
import "../styles/auth.css";

export function AuthLayout({ title, description, children }) {
  return <div className="auth-screen">
    <Navbar/>
    <main className="auth-layout">
      <aside className="auth-story">
        <div>
          <span className="auth-location">Central Highlands · Sri Lanka</span>
          <p className="auth-story-title">Your Sri Lanka journey starts here.</p>
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-card-pro">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
          {children}
        </div>
      </section>
    </main>
  </div>;
}

export function PasswordField({ name = "password", label = "Password", newPassword = false }) {
  const [visible, setVisible] = useState(false);
  return <div className="auth-password">
    <label htmlFor={name}>{label}</label>
    <div className="auth-password-input">
      <input id={name} name={name} type={visible ? "text" : "password"}
        autoComplete={newPassword ? "new-password" : "current-password"}
        minLength={newPassword ? 8 : undefined} maxLength={newPassword ? 72 : 256}
        required/>
      <button type="button" onClick={() => setVisible(!visible)} aria-controls={name}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}>
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  </div>;
}

export function AuthNotice({ message, error = false }) {
  return message && <div className={`alert alert-${error ? "error" : "info"}`} role={error ? "alert" : "status"}>
    {message}
  </div>;
}

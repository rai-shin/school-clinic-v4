"use client";

import { useState } from "react";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Orbitron } from "next/font/google";

const orbitron = Orbitron({ weight: ["400", "700"], subsets: ["latin"] });

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "error" | "success" | "info";
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  
  // Popup state
  const [popup, setPopup] = useState<PopupState>({
    show: false,
    title: "",
    message: "",
    type: "error"
  });

  const showPopup = (title: string, message: string, type: "error" | "success" | "info" = "error") => {
    setPopup({
      show: true,
      title,
      message,
      type
    });
  };

  const closePopup = () => {
    setPopup({
      show: false,
      title: "",
      message: "",
      type: "error"
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Basic validation
    if (!email.trim() || !password.trim()) {
      showPopup("Missing Information", "Please enter both email and password", "error");
      setLoading(false);
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
      window.location.href = "/dashboard";
    } catch (err: any) {
      let errorTitle = "Login Failed";
      let errorMessage = "An error occurred during login.";
      
      // Firebase error handling
      switch (err.code) {
        case 'auth/invalid-email':
          errorMessage = "Invalid email address format.";
          break;
        case 'auth/user-disabled':
          errorMessage = "This account has been disabled.";
          break;
        case 'auth/user-not-found':
          errorMessage = "No account found with this email.";
          break;
        case 'auth/wrong-password':
          errorMessage = "Incorrect password. Please try again.";
          break;
        case 'auth/too-many-requests':
          errorMessage = "Too many failed attempts. Please try again later.";
          break;
        case 'auth/network-request-failed':
          errorMessage = "Network error. Please check your connection.";
          break;
        default:
          errorMessage = err.message || "An unexpected error occurred.";
      }
      
      showPopup(errorTitle, errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail.trim()) {
      showPopup("Email Required", "Please enter your email address", "error");
      return;
    }
    
    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(resetEmail)) {
      showPopup("Invalid Email", "Please enter a valid email address", "error");
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      showPopup(
        "Reset Email Sent", 
        "Password reset instructions have been sent to your email. Please check your inbox.",
        "success"
      );
      setShowForgotModal(false);
      setResetEmail("");
    } catch (err: any) {
      let errorTitle = "Reset Failed";
      let errorMessage = "Failed to send reset email.";
      
      switch (err.code) {
        case 'auth/invalid-email':
          errorMessage = "Invalid email address format.";
          break;
        case 'auth/user-not-found':
          errorMessage = "No account found with this email.";
          break;
        case 'auth/too-many-requests':
          errorMessage = "Too many reset attempts. Please try again later.";
          break;
        default:
          errorMessage = err.message || "An unexpected error occurred.";
      }
      
      showPopup(errorTitle, errorMessage, "error");
    } finally {
      setResetLoading(false);
    }
  };

  // Get styles based on popup type
  const getPopupStyles = () => {
    switch (popup.type) {
      case "error":
        return {
          bg: "#fee",
          border: "#f56565",
          title: "#c53030",
          message: "#742a2a",
          iconBg: "#fed7d7",
          iconColor: "#c53030",
          buttonBg: "#c53030",
          buttonHover: "#9b2c2c"
        };
      case "success":
        return {
          bg: "#f0fff4",
          border: "#68d391",
          title: "#276749",
          message: "#2f855a",
          iconBg: "#c6f6d5",
          iconColor: "#276749",
          buttonBg: "#38a169",
          buttonHover: "#2f855a"
        };
      case "info":
        return {
          bg: "#ebf8ff",
          border: "#63b3ed",
          title: "#2c5282",
          message: "#2b6cb0",
          iconBg: "#bee3f8",
          iconColor: "#2c5282",
          buttonBg: "#3182ce",
          buttonHover: "#2c5282"
        };
    }
  };

  const popupStyles = getPopupStyles();

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 md:p-6"
      style={{
        background: "#1f4a69ff",
      }}
    >
      {/* Main Panel */}
      <div className="w-full max-w-4xl h-auto md:h-[480px] rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row bg-white">
        {/* Left Side - Brand */}
        <div 
          className="w-full md:w-1/2 h-48 md:h-auto flex items-center justify-center order-1 md:order-none" 
          style={{ background: "#2ca3fa21" }}
        >
          <h1 className={`${orbitron.className} text-5xl sm:text-6xl md:text-7xl font-bold`} style={{ color: "#034c81" }}>
            Categora
          </h1>
        </div>

        {/* Right Side - Login */}
        <div className="w-full md:w-1/2 p-6 sm:p-8 md:p-10 flex items-center justify-center order-2 md:order-none">
          <div className="w-full max-w-sm">
            <h1
              className="text-3xl sm:text-4xl font-bold mb-6 text-center"
              style={{ color: "#034c81" }}
            >
              Login
            </h1>

            <form className="flex flex-col gap-4" onSubmit={handleLogin}>
              <input
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                style={{
                  borderColor: "#034c81",
                  background: "#ffffff",
                  color: "#000000ff",
                  caretColor: "#034c81",
                }}
                required
              />
              <input
                placeholder="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                style={{
                  borderColor: "#034c81",
                  background: "#ffffff",
                  color: "#000000ff",
                  caretColor: "#034c81",
                }}
                required
              />

              <div className="text-left">
                <button
                  type="button"
                  className="text-sm hover:underline"
                  onClick={() => setShowForgotModal(true)}
                  style={{ color: "#2ca3fa" }}
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="p-3 rounded-lg transition font-semibold mx-auto block hover:opacity-90 disabled:opacity-70 w-full sm:w-48"
                style={{
                  background: "#034c81",
                  color: "#ffffff",
                }}
              >
                {loading ? "Logging in..." : "Login"}
              </button>
            </form>

            <p className="mt-4 sm:mt-6 text-sm text-center" style={{ color: "#034c81" }}>
              Don't have an Account?{" "}
              <a href="/auth/register" className="hover:underline" style={{ color: "#2ca3fa" }}>
                Register
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50 p-4">
          <div
            className="p-6 rounded-2xl shadow-xl w-full max-w-sm transform transition-all scale-95 animate-fade-in"
            style={{ background: "#ffffff", border: "2px solid #034c81" }}
          >
            <h2 className="text-xl font-bold mb-4" style={{ color: "#034c81" }}>
              Reset Password
            </h2>
            <p className="text-sm mb-4" style={{ color: "#034c81" }}>
              Enter your email to receive a password reset link.
            </p>

            <input
              type="email"
              placeholder="Email address"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className="p-3 rounded-lg w-full mb-4 focus:outline-none focus:ring-2 transition border text-sm sm:text-base"
              style={{ borderColor: "#034c81", color: "#034c81" }}
            />

            <div className="flex flex-col sm:flex-row justify-end gap-3">
              <button
                className="px-4 py-2 rounded-lg transition border text-sm sm:text-base"
                style={{ borderColor: "#034c81", color: "#034c81" }}
                onClick={() => setShowForgotModal(false)}
              >
                Cancel
              </button>

              <button
                className="px-4 py-2 rounded-lg transition text-sm sm:text-base"
                style={{
                  background: "#2ca3fa",
                  color: "#ffffff",
                }}
                onClick={handlePasswordReset}
                disabled={resetLoading}
              >
                {resetLoading ? "Sending..." : "Send Reset Email"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error/Success Popup Modal */}
      {popup.show && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-[60] p-4">
          <div
            className="p-6 rounded-2xl shadow-xl w-full max-w-sm transform transition-all scale-95 animate-fade-in"
            style={{ 
              background: popupStyles.bg, 
              border: `2px solid ${popupStyles.border}`,
            }}
          >
            {/* Icon based on type */}
            <div className="flex justify-center mb-4">
              <div 
                className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ background: popupStyles.iconBg }}
              >
                {popup.type === "error" && (
                  <svg className="w-6 h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
                {popup.type === "success" && (
                  <svg className="w-6 h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {popup.type === "info" && (
                  <svg className="w-6 h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
            </div>

            <h2 
              className="text-xl font-bold mb-2 text-center"
              style={{ color: popupStyles.title }}
            >
              {popup.title}
            </h2>
            
            <p 
              className="text-sm mb-6 text-center"
              style={{ color: popupStyles.message }}
            >
              {popup.message}
            </p>

            <div className="flex justify-center">
              <button
                className="px-6 py-2 rounded-lg transition text-white font-medium hover:opacity-90 text-sm sm:text-base"
                style={{ 
                  background: popupStyles.buttonBg,
                }}
                onClick={closePopup}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
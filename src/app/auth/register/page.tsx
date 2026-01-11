"use client";

import { useState } from "react";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { Orbitron } from "next/font/google";

const orbitron = Orbitron({ weight: ["400", "700"], subsets: ["latin"] });

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "error" | "success" | "info";
}

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    contact: "",
    dutyStart: "",
    dutyEnd: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!form.name.trim()) {
      showPopup("Missing Information", "Please enter your name", "error");
      return;
    }
    
    if (!form.email.trim()) {
      showPopup("Missing Information", "Please enter your email", "error");
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      showPopup("Invalid Email", "Please enter a valid email address", "error");
      return;
    }
    
    if (!form.contact.trim() || form.contact.length !== 11) {
      showPopup("Invalid Contact", "Please enter a valid 11-digit contact number", "error");
      return;
    }
    
    if (!form.dutyStart || !form.dutyEnd) {
      showPopup("Missing Information", "Please select both duty start and end times", "error");
      return;
    }
    
    if (!form.password.trim()) {
      showPopup("Missing Information", "Please enter a password", "error");
      return;
    }
    
    if (form.password.length < 6) {
      showPopup("Weak Password", "Password must be at least 6 characters long", "error");
      return;
    }

    setLoading(true);

    try {
      const userCred = await createUserWithEmailAndPassword(
        auth,
        form.email,
        form.password
      );

      await setDoc(doc(db, "users", userCred.user.uid), {
        name: form.name,
        email: form.email,
        contact: form.contact,
        duty: `${form.dutyStart} - ${form.dutyEnd}`,
        createdAt: new Date(),
      });

      showPopup("Success!", "Account created successfully!", "success");
      
      // Redirect after a short delay to let user see success message
      setTimeout(() => {
        window.location.href = "/auth/login";
      }, 1500);
      
    } catch (err: any) {
      let errorTitle = "Registration Failed";
      let errorMessage = "An error occurred during registration.";
      
      // Firebase error handling
      switch (err.code) {
        case 'auth/email-already-in-use':
          errorMessage = "This email is already registered. Please use a different email or login.";
          break;
        case 'auth/invalid-email':
          errorMessage = "Invalid email address format.";
          break;
        case 'auth/operation-not-allowed':
          errorMessage = "Email/password registration is not enabled.";
          break;
        case 'auth/weak-password':
          errorMessage = "Password is too weak. Please use a stronger password.";
          break;
        case 'auth/too-many-requests':
          errorMessage = "Too many registration attempts. Please try again later.";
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
        background: "#14364eff", // SAME AS LOGIN
      }}
    >
      {/* Main Panel */}
      <div className="w-full max-w-4xl h-auto md:h-[550px] rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row bg-white">
        {/* Left Side - Brand */}
        <div
          className="w-full md:w-1/2 h-48 md:h-auto flex items-center justify-center order-1 md:order-none"
          style={{ background: "#2ca3fa22" }} // SAME LOGIN LEFT PANEL
        >
          <h1
            className={`${orbitron.className} text-5xl sm:text-6xl md:text-7xl font-bold`}
            style={{ color: "#034c81" }}
          >
            Categora
          </h1>
        </div>

        {/* Right Side */}
        <div className="w-full md:w-1/2 p-4 sm:p-6 md:p-8 flex items-center justify-center order-2 md:order-none">
          <div className="w-full max-w-sm">
            <h1
              className="text-3xl sm:text-4xl font-bold mb-4 sm:mb-6 text-center"
              style={{ color: "#034c81" }}
            >
              Register
            </h1>

            <form className="flex flex-col gap-3 sm:gap-4" onSubmit={handleSubmit}>
              {/* INPUT */}
              <input
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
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
                placeholder="Email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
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
                placeholder="Contact Number (11 digits)"
                type="tel"
                value={form.contact}
                onChange={(e) => {
                    // Only allow digits and limit to 11
                    const value = e.target.value.replace(/\D/g, '').slice(0, 11);
                    setForm({ ...form, contact: value });
                }}
                maxLength={11}
                pattern="\d{11}"
                title="Please enter exactly 11 digits (numbers only)"
                className="p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                style={{
                    borderColor: form.contact.length === 11 ? "#10b981" : "#034c81",
                    background: "#ffffff",
                    color: "#000000ff",
                    caretColor: "#034c81",
                }}
                required
              />
              

              {/* Duty Hours */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-2 items-stretch sm:items-center">
                <div className="flex-1">
                  <label className="text-sm block mb-1" style={{ color: "#034c81" }}>
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={form.dutyStart}
                    onChange={(e) =>
                      setForm({ ...form, dutyStart: e.target.value })
                    }
                    className="p-3 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                    style={{
                      borderColor: form.dutyStart ? "#10b981" : "#034c81",
                      background: "#ffffff",
                      color: "#000000ff",
                    }}
                    required
                  />
                </div>

                <div className="flex-1">
                  <label className="text-sm block mb-1" style={{ color: "#034c81" }}>
                    End Time
                  </label>
                  <input
                    type="time"
                    value={form.dutyEnd}
                    onChange={(e) =>
                      setForm({ ...form, dutyEnd: e.target.value })
                    }
                    className="p-3 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                    style={{
                      borderColor: form.dutyEnd ? "#10b981" : "#034c81",
                      background: "#ffffff",
                      color: "#000000ff",
                    }}
                    required
                  />
                </div>
              </div>

              <input
                placeholder="Password (minimum 6 characters)"
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm({ ...form, password: e.target.value })
                }
                className="p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition border text-sm sm:text-base"
                style={{
                  borderColor: form.password.length >= 6 ? "#10b981" : "#034c81",
                  background: "#ffffff",
                  color: "#000000ff",
                  caretColor: "#034c81",
                }}
                required
              />
              

              {/* BUTTON */}
              <button
                type="submit"
                disabled={loading}
                className="p-3 rounded-lg transition font-semibold mx-auto block hover:opacity-90 disabled:opacity-70 mt-2 w-full sm:w-48 text-sm sm:text-base"
                style={{
                  background: "#034c81",
                  color: "#ffffff",
                }}
              >
                {loading ? "Registering..." : "Register"}
              </button>
            </form>

            <p className="mt-4 text-sm text-center" style={{ color: "#034c81" }}>
              Already have an Account?{" "}
              <a href="/auth/login" className="hover:underline" style={{ color: "#2ca3fa" }}>
                Login
              </a>
            </p>
          </div>
        </div>
      </div>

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
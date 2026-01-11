"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { auth, db, storage } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { LogOut, Home, Clock, BarChart2, Settings as SettingsIcon, CheckCircle, XCircle, AlertCircle, Menu, ChevronLeft } from "lucide-react";

/** User Profile Type */
type UserProfile = {
  name: string;
  email: string;
  contact: string;
  duty: string;
  avatarUrl?: string; // profile picture URL
};

/** Popup State Type */
type PopupState = {
  show: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "info";
};

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile>({
    name: "",
    email: "",
    contact: "",
    duty: "",
    avatarUrl: "",
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [popup, setPopup] = useState<PopupState>({
    show: false,
    title: "",
    message: "",
    type: "success"
  });

  /** Sidebar Panels */
  const sidebarPanels = [
    { name: "Home", icon: <Home className="w-5 h-5" />, href: "/dashboard" },
    { name: "History", icon: <Clock className="w-5 h-5" />, href: "/dashboard/history" },
    { name: "Analytics", icon: <BarChart2 className="w-5 h-5" />, href: "/dashboard/analytics" },
    { name: "Settings", icon: <SettingsIcon className="w-5 h-5" />, href: "/dashboard/settings" },
  ];

  /** Show Popup Function */
  const showPopup = (title: string, message: string, type: "success" | "error" | "info" = "info") => {
    setPopup({
      show: true,
      title,
      message,
      type
    });
    
    // Auto-hide after 3 seconds for success/info, 5 seconds for errors
    const timeout = type === "error" ? 5000 : 3000;
    setTimeout(() => {
      closePopup();
    }, timeout);
  };

  /** Close Popup Function */
  const closePopup = () => {
    setPopup({
      show: false,
      title: "",
      message: "",
      type: "success"
    });
  };

  /** Get Popup Styles Based on Type */
  const getPopupStyles = () => {
    if (popup.type === "error") {
      return {
        bg: "#fee",
        border: "#f56565",
        title: "#c53030",
        message: "#742a2a",
        iconBg: "#fed7d7",
        iconColor: "#c53030",
        buttonBg: "#c53030",
        buttonHover: "#9b2c2c",
        icon: <XCircle className="w-6 h-6" />
      };
    } else if (popup.type === "success") {
      return {
        bg: "#f0fff4",
        border: "#68d391",
        title: "#276749",
        message: "#2f855a",
        iconBg: "#c6f6d5",
        iconColor: "#276749",
        buttonBg: "#38a169",
        buttonHover: "#2f855a",
        icon: <CheckCircle className="w-6 h-6" />
      };
    } else {
      return {
        bg: "#ebf8ff",
        border: "#63b3ed",
        title: "#2c5282",
        message: "#2b6cb0",
        iconBg: "#bee3f8",
        iconColor: "#2c5282",
        buttonBg: "#3182ce",
        buttonHover: "#2c5282",
        icon: <AlertCircle className="w-6 h-6" />
      };
    }
  };

  const popupStyles = getPopupStyles();

  /** Sync Dark Mode */
  useEffect(() => {
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));

    const syncTheme = () => {
      const stored = localStorage.getItem("darkMode");
      if (stored) setDarkMode(JSON.parse(stored));
    };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  // Close mobile sidebar when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (mobileSidebarOpen && !target.closest('aside') && !target.closest('.mobile-menu-button')) {
        setMobileSidebarOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [mobileSidebarOpen]);

  /** Fetch user profile */
  useEffect(() => {
    const fetchProfile = async () => {
      if (!auth.currentUser) return;
      const docRef = doc(db, "users", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        setProfile({
          name: data.name ?? "",
          email: data.email ?? "",
          contact: data.contact ?? "",
          duty: data.duty ?? "",
          avatarUrl: data.avatarUrl ?? "",
        });
      }
    };

    fetchProfile();
  }, []);

  /** Input Handler */
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setProfile({ ...profile, [name]: value });
  };

  /** Save Profile */
  const handleSave = async () => {
    if (!auth.currentUser) return;
    try {
      const userRef = doc(db, "users", auth.currentUser.uid);
      await updateDoc(userRef, {
        name: profile.name,
        contact: profile.contact,
        duty: profile.duty,
        avatarUrl: profile.avatarUrl || "",
      });
      showPopup("Success", "Profile saved successfully!", "success");
    } catch (err) {
      console.error(err);
      showPopup("Error", "Failed to save profile.", "error");
    }
  };

  /** Avatar Upload Handler */
  const handleAvatarUpload = async (file: File) => {
    if (!auth.currentUser) return;
    setUploading(true);
    try {
      const storageRef = ref(storage, `avatars/${auth.currentUser.uid}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setProfile((prev) => ({ ...prev, avatarUrl: url }));

      // Update Firestore immediately
      const userRef = doc(db, "users", auth.currentUser.uid);
      await updateDoc(userRef, { avatarUrl: url });
      showPopup("Success", "Avatar updated successfully!", "success");
    } catch (err) {
      console.error(err);
      showPopup("Error", "Failed to upload avatar.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    await auth.signOut();
    showPopup("Success", "Logged out successfully. Redirecting...", "success");
    setTimeout(() => {
      window.location.href = "/";
    }, 1500);
  };

  /** Dynamic input classes */
  const inputClass = (readonly = false) =>
    `w-full px-4 py-3 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm md:text-base ${
      darkMode
        ? readonly
          ? "bg-gray-700 text-gray-200 border-gray-600 cursor-not-allowed"
          : "bg-gray-700 text-white border-gray-600 hover:border-gray-500"
        : readonly
        ? "bg-gray-100 text-gray-700 border-gray-300 cursor-not-allowed"
        : "bg-white text-black border-gray-300 hover:border-gray-400"
    }`;

  return (
    <div className={`flex min-h-screen ${darkMode ? "bg-gray-900 text-white" : "bg-gray-100 text-black"}`}>
      {/* Popup Component */}
      {popup.show && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 p-4">
          <div
            className="p-4 md:p-6 rounded-2xl shadow-xl w-full max-w-sm transform scale-95 animate-fade-in"
            style={{ 
              background: popupStyles.bg, 
              border: `2px solid ${popupStyles.border}`,
            }}
          >
            <div className="flex items-center mb-4">
              <div 
                className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center mr-3 flex-shrink-0"
                style={{ background: popupStyles.iconBg }}
              >
                <div style={{ color: popupStyles.iconColor }}>
                  {popupStyles.icon}
                </div>
              </div>
              <div>
                <h2 
                  className="text-lg md:text-xl font-bold"
                  style={{ color: popupStyles.title }}
                >
                  {popup.title}
                </h2>
              </div>
            </div>
            
            <p 
              className="text-sm mb-6 pl-0 md:pl-15"
              style={{ color: popupStyles.message }}
            >
              {popup.message}
            </p>

            <div className="flex justify-end">
              <button
                className="px-6 py-2 rounded-lg text-white font-medium hover:opacity-90 transition-opacity text-sm md:text-base"
                style={{ background: popupStyles.buttonBg }}
                onClick={closePopup}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Menu Button */}
      <button
        className="mobile-menu-button fixed top-4 left-4 z-40 md:hidden p-2 rounded-lg bg-gray-800 text-white"
        onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
      >
        {mobileSidebarOpen ? <ChevronLeft className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-screen transition-all duration-300 overflow-hidden z-30
          ${mobileSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full'}
          md:translate-x-0 md:w-16
          ${darkMode ? "bg-gray-800 text-white" : "bg-gray-800 text-white"}
          md:hover:w-48
          group
        `}
        onMouseEnter={() => setSidebarOpen(true)}
        onMouseLeave={() => setSidebarOpen(false)}
      >
        <div className="flex flex-col h-full justify-between pt-16 md:pt-0">
          <div className="flex flex-col mt-4 space-y-2 px-2">
            {sidebarPanels.map((panel) => (
              <Link
                key={panel.name}
                href={panel.href}
                onClick={() => setMobileSidebarOpen(false)}
                className="flex items-center gap-3 p-3 rounded justify-start transition hover:bg-gray-700"
              >
                <div className="flex justify-center w-6">{panel.icon}</div>
                <span className="font-semibold whitespace-nowrap overflow-hidden">
                  {mobileSidebarOpen || sidebarOpen ? panel.name : ''}
                </span>
              </Link>
            ))}
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-3 p-3 mb-4 mx-2 rounded justify-start hover:bg-red-600 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-semibold whitespace-nowrap overflow-hidden">
              {mobileSidebarOpen || sidebarOpen ? 'Logout' : ''}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-16 p-4 md:p-6 overflow-auto">
        <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4 md:mb-6 mt-10 md:mt-0">Settings</h1>

        <div className={`${darkMode ? "bg-gray-800" : "bg-white"} w-full rounded-xl shadow p-4 md:p-6 lg:p-8 max-w-4xl mx-auto`}>
          {/* Avatar + Name */}
          <div className="flex flex-col items-center mb-6 md:mb-8">
            <label htmlFor="avatarUpload" className="cursor-pointer">
              <div
                className={`${
                  darkMode ? "bg-gray-700" : "bg-gray-100"
                } w-20 h-20 md:w-24 md:h-24 rounded-full mb-3 md:mb-4 flex items-center justify-center overflow-hidden border-2 border-dashed ${darkMode ? "border-gray-600" : "border-gray-300"}`}
              >
                {profile.avatarUrl ? (
                  <img 
                    src={profile.avatarUrl} 
                    alt="Avatar" 
                    className="w-full h-full object-cover rounded-full" 
                  />
                ) : (
                  <span className="text-gray-400 text-2xl md:text-3xl">+</span>
                )}
              </div>
            </label>
            <input
              type="file"
              id="avatarUpload"
              className="hidden"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAvatarUpload(file);
              }}
            />
            {uploading && <p className="text-sm text-gray-400 mb-2">Uploading...</p>}
            <p className="text-xs md:text-sm text-gray-500 mb-2 text-center">
              Click to upload profile picture
            </p>
            <h2 className="text-lg md:text-xl font-bold">{profile.name || "User"}</h2>
          </div>

          {/* Inputs Card */}
          <div
            className={`${
              darkMode ? "bg-gray-700 border-gray-600" : "bg-white border-gray-300"
            } border rounded-xl p-4 md:p-6 shadow space-y-4 max-w-md mx-auto`}
          >
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                name="name"
                placeholder="Enter your name"
                value={profile.name}
                onChange={handleChange}
                className={inputClass()}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                name="email"
                placeholder="Email"
                value={profile.email}
                readOnly
                className={inputClass(true)}
              />
              <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Contact Number</label>
              <input
                name="contact"
                placeholder="Enter contact number"
                value={profile.contact}
                onChange={handleChange}
                className={inputClass()}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Clinic Hours / Duty</label>
              <input
                name="duty"
                placeholder="e.g., 9:00 AM - 5:00 PM"
                value={profile.duty}
                onChange={handleChange}
                className={inputClass()}
              />
            </div>

            <button
              onClick={handleSave}
              className="w-full md:w-auto min-w-[200px] py-3 px-6 text-base md:text-lg bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center justify-center mx-auto mt-4"
            >
              Save Changes
            </button>
          </div>
        </div>
      </main>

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
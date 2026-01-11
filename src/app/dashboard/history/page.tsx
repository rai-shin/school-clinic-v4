"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { LogOut, Home, Clock, BarChart2, Settings, Trash2, AlertTriangle, X, Menu, ChevronLeft } from "lucide-react";
import { db, auth } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, deleteDoc, doc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import dayjs from "dayjs";

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "info";
}

export default function HistoryPage() {
  const sidebarPanels = [
    { name: "Home", icon: <Home className="w-5 h-5" />, href: "/dashboard" },
    { name: "History", icon: <Clock className="w-5 h-5" />, href: "/dashboard/history" },
    { name: "Analytics", icon: <BarChart2 className="w-5 h-5" />, href: "/dashboard/analytics" },
    { name: "Settings", icon: <Settings className="w-5 h-5" />, href: "/dashboard/settings" },
  ];

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<string | null>(null);
  
  // EXACT SAME POPUP STATE AS PATIENT PAGE
  const [popup, setPopup] = useState<PopupState>({
    show: false,
    title: "",
    message: "",
    type: "success"
  });

  useEffect(() => {
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));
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

  useEffect(() => {
    const q = query(collection(db, "history"), orderBy("timestamp", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setHistory(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      window.location.href = "/";
    } catch (err) {
      console.error(err);
    }
  };

  // EXACT SAME POPUP FUNCTIONS AS PATIENT PAGE
  const showPopup = (title: string, message: string, type: "success" | "error" | "info" = "info") => {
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
      type: "success"
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, "history", deleteTarget));
      setDeleteTarget(null);
      showPopup("Success!", "History item deleted successfully!", "success");
    } catch (err) {
      console.error(err);
      showPopup("Error", "Failed to delete history item. Please try again.", "error");
    }
  };

  const handleDeleteGroup = async () => {
    if (!deleteGroupTarget) return;
    const groupItems = history.filter((item) => {
      const dateStr = item.timestamp?.toDate
        ? dayjs(item.timestamp.toDate()).format("YYYY-MM-DD")
        : "Unknown";
      return dateStr === deleteGroupTarget;
    });

    const itemCount = groupItems.length;

    try {
      await Promise.all(groupItems.map((item) => deleteDoc(doc(db, "history", item.id))));
      setDeleteGroupTarget(null);
      showPopup("Success!", `Successfully deleted ${itemCount} ${itemCount === 1 ? 'item' : 'items'}!`, "success");
    } catch (err) {
      console.error(err);
      showPopup("Error", "Failed to delete history items. Please try again.", "error");
    }
  };

  const groupByDay = (items: any[]) => {
    const groups: { [key: string]: any[] } = {};
    items.forEach((item) => {
      const dateStr = item.timestamp?.toDate
        ? dayjs(item.timestamp.toDate()).format("YYYY-MM-DD")
        : "Unknown";
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(item);
    });
    return groups;
  };

  const groupedHistory = groupByDay(history);

  const formatDayLabel = (dateStr: string) => {
    if (dateStr === "Unknown") return "Unknown";
    const today = dayjs().format("YYYY-MM-DD");
    const yesterday = dayjs().subtract(1, "day").format("YYYY-MM-DD");
    const formattedDate = dayjs(dateStr).format("MMMM D, YYYY");
    const dayOfWeek = dayjs(dateStr).format("dddd");
    if (dateStr === today) return `Today — ${dayOfWeek}, ${formattedDate}`;
    if (dateStr === yesterday) return `Yesterday — ${dayOfWeek}, ${formattedDate}`;
    return `${formattedDate} — ${dayOfWeek}`;
  };

  const formatTime = (timestamp: any) => {
    if (!timestamp?.toDate) return "Unknown time";
    return dayjs(timestamp.toDate()).format("hh:mm A");
  };

  // EXACT SAME STYLE FUNCTION AS PATIENT PAGE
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
    <div className={darkMode ? "flex min-h-screen bg-gray-900 text-white" : "flex min-h-screen bg-gray-100 text-black"}>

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
          fixed top-0 left-0 h-screen bg-gray-800 text-white transition-all duration-300 overflow-hidden z-30
          ${mobileSidebarOpen ? 'translate-x-0 w-64' : '-translate-x-full'}
          md:translate-x-0 md:w-16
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
      <main className="flex-1 md:ml-16 p-4 md:p-6 flex flex-col min-h-screen">
        <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4 md:mb-6 mt-10 md:mt-0">History</h1>

        <div
          className={`p-3 md:p-4 rounded-lg shadow border flex-1 overflow-y-auto ${
            darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-300"
          }`}
        >
          {Object.keys(groupedHistory).length === 0 && (
            <p className="text-gray-400 text-center py-8">No history yet</p>
          )}

          {Object.keys(groupedHistory).map((dateStr) => (
            <div key={dateStr} className="mb-6 last:mb-0">
              {/* Group Header with Delete Icon */}
              <div className="flex justify-between items-center mb-3 p-2">
                <h2 className="text-lg md:text-xl font-semibold truncate">
                  {formatDayLabel(dateStr)}
                </h2>
                <button
                  onClick={() => setDeleteGroupTarget(dateStr)}
                  className={`text-red-500 hover:text-red-700 p-2 rounded transition-colors ${
                    darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'
                  }`}
                  title="Delete all history in this group"
                >
                  <Trash2 className="w-4 h-4 md:w-5 md:h-5" />
                </button>
              </div>
              <ul className="space-y-2">
                {groupedHistory[dateStr].map((entry) => (
                  <li
                    key={entry.id}
                    className={`flex justify-between items-center p-3 rounded transition-colors ${
                      darkMode ? "bg-gray-700 hover:bg-gray-600" : "bg-gray-100 hover:bg-gray-200"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{entry.action}</p>
                      <p className="text-xs md:text-sm text-gray-400">{formatTime(entry.timestamp)}</p>
                    </div>
                    <button
                      onClick={() => setDeleteTarget(entry.id)}
                      className={`text-red-500 hover:text-red-700 p-2 rounded ml-2 transition-colors ${
                        darkMode ? 'hover:bg-gray-600' : 'hover:bg-gray-300'
                      }`}
                      aria-label="Delete this entry"
                    >
                      <Trash2 className="w-4 h-4 md:w-5 md:h-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>

      {/* Single Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className={`rounded-xl md:rounded-2xl shadow-2xl w-full max-w-md transform transition-all ${
            darkMode 
              ? "bg-gray-800 text-white" 
              : "bg-white text-gray-900"
          }`}>
            {/* Modal Header */}
            <div className={`p-4 md:p-6 rounded-t-xl md:rounded-t-2xl ${
              darkMode ? "bg-gray-900" : "bg-red-50"
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-full ${
                    darkMode ? "bg-red-900/30 text-red-400" : "bg-red-100 text-red-600"
                  }`}>
                    <AlertTriangle className="w-5 h-5 md:w-6 md:h-6" />
                  </div>
                  <h3 className="text-lg md:text-xl font-bold">Delete History Item</h3>
                </div>
                <button
                  onClick={() => setDeleteTarget(null)}
                  className={`p-2 rounded-full hover:bg-opacity-20 ${
                    darkMode ? "hover:bg-white" : "hover:bg-gray-200"
                  }`}
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 md:p-6">
              <p className="text-base md:text-lg mb-1">Are you sure you want to delete this history entry?</p>
              <p className={`mb-6 ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
                This action cannot be undone.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className={`flex-1 py-3 px-4 rounded-lg md:rounded-xl font-medium border transition-all ${
                    darkMode
                      ? "border-gray-700 hover:bg-gray-700"
                      : "border-gray-300 hover:bg-gray-100"
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 py-3 px-4 rounded-lg md:rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-all"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Group Delete Modal */}
      {deleteGroupTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className={`rounded-xl md:rounded-2xl shadow-2xl w-full max-w-md transform transition-all ${
            darkMode 
              ? "bg-gray-800 text-white" 
              : "bg-white text-gray-900"
          }`}>
            {/* Modal Header */}
            <div className={`p-4 md:p-6 rounded-t-xl md:rounded-t-2xl ${
              darkMode ? "bg-gray-900" : "bg-red-50"
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-full ${
                    darkMode ? "bg-red-900/30 text-red-400" : "bg-red-100 text-red-600"
                  }`}>
                    <AlertTriangle className="w-5 h-5 md:w-6 md:h-6" />
                  </div>
                  <h3 className="text-lg md:text-xl font-bold">Clear All History</h3>
                </div>
                <button
                  onClick={() => setDeleteGroupTarget(null)}
                  className={`p-2 rounded-full hover:bg-opacity-20 ${
                    darkMode ? "hover:bg-white" : "hover:bg-gray-200"
                  }`}
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 md:p-6">
              <div className="mb-4">
                <p className="text-base md:text-lg font-semibold mb-1">
                  Delete history for {formatDayLabel(deleteGroupTarget)}?
                </p>
                <p className={`mb-2 ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
                  This will permanently delete <span className="font-bold">
                    {groupedHistory[deleteGroupTarget]?.length || 0} entries
                  </span>.
                </p>
                <p className={`text-xs md:text-sm ${darkMode ? "text-red-400" : "text-red-600"}`}>
                  ⚠️ This action cannot be undone.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setDeleteGroupTarget(null)}
                  className={`flex-1 py-3 px-4 rounded-lg md:rounded-xl font-medium border transition-all ${
                    darkMode
                      ? "border-gray-700 hover:bg-gray-700"
                      : "border-gray-300 hover:bg-gray-100"
                  }`}
                >
                  Keep History
                </button>
                <button
                  onClick={handleDeleteGroup}
                  className="flex-1 py-3 px-4 rounded-lg md:rounded-xl font-medium bg-red-600 text-white hover:bg-red-700 transition-all"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXACT SAME POPUP COMPONENT AS PATIENT PAGE */}
      {popup.show && (
        <div className="fixed inset-0 flex items-center justify-center z-[60] bg-black/50 p-4">
          <div
            className="p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xl w-full max-w-sm transform transition-all scale-95 animate-fade-in"
            style={{ 
              background: popupStyles.bg, 
              border: `2px solid ${popupStyles.border}`,
            }}
          >
            {/* Icon based on type */}
            <div className="flex justify-center mb-4">
              <div 
                className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center"
                style={{ background: popupStyles.iconBg }}
              >
                {popup.type === "error" && (
                  <svg className="w-5 h-5 md:w-6 md:h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
                {popup.type === "success" && (
                  <svg className="w-5 h-5 md:w-6 md:h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {popup.type === "info" && (
                  <svg className="w-5 h-5 md:w-6 md:h-6" style={{ color: popupStyles.iconColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
            </div>

            <h2 
              className="text-lg md:text-xl font-bold mb-2 text-center"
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
                className="px-6 py-2 rounded-lg transition text-white font-medium hover:opacity-90 text-sm md:text-base"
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

      {/* EXACT SAME ANIMATION STYLE AS PATIENT PAGE */}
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
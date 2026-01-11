"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Sun, Moon, Search, LogOut, Plus, Eye, Upload, X, AlertTriangle, Menu, ChevronLeft } from "lucide-react";
import { Home, Clock, BarChart2, Settings } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { doc, getDoc, collection, getDocs, query, where } from "firebase/firestore";

export default function Dashboard() {
  const sidebarPanels = [
    { name: "Home", icon: <Home className="w-5 h-5" />, href: "/dashboard" },
    { name: "History", icon: <Clock className="w-5 h-5" />, href: "/dashboard/history" },
    { name: "Analytics", icon: <BarChart2 className="w-5 h-5" />, href: "/dashboard/analytics" },
    { name: "Settings", icon: <Settings className="w-5 h-5" />, href: "/dashboard/settings" },
  ];

  const mainPanels = [
    { name: "Add Patient", icon: <Plus className="w-5 h-5" />, href: "/dashboard/add-patient" },
    { name: "View Patient List", icon: <Eye className="w-5 h-5" />, href: "/dashboard/patients" },
    { name: "Upload Clinic Files", icon: <Upload className="w-5 h-5" />, href: "/dashboard/upload-docs" },
  ];

  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [patientResults, setPatientResults] = useState<any[]>([]);
  const [fileResults, setFileResults] = useState<any[]>([]);
  const [userName, setUserName] = useState("User");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [analyticsData, setAnalyticsData] = useState({
    totalPatients: 0,
    filesUploaded: 0,
    recentPatients: [] as any[],
    dailyPatients: 0,
    dailyFiles: 0,
    weeklyPatients: 0,
    weeklyFiles: 0,
    monthlyPatients: 0,
    monthlyFiles: 0,
  });

  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Load theme
  useEffect(() => {
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));
  }, []);

  // Fetch user name
  useEffect(() => {
    const fetchUserName = async () => {
      if (!auth.currentUser) return;
      const docRef = doc(db, "users", auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserName(data.name);
      }
    };
    fetchUserName();
  }, []);

  // Fetch analytics
  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const patientsSnap = await getDocs(collection(db, "patients"));
        const filesSnap = await getDocs(collection(db, "files"));

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        let dailyPatients = 0,
          weeklyPatients = 0,
          monthlyPatients = 0;

        let dailyFiles = 0,
          weeklyFiles = 0,
          monthlyFiles = 0;

        // --- PATIENTS TIME-BASED ANALYTICS ---
        patientsSnap.forEach((docSnap) => {
          const data = docSnap.data() as { createdAt?: any };
          const ts = data.createdAt?.toDate?.() ?? null;

          if (!ts) return;

          if (ts >= todayStart) dailyPatients++;
          if (ts >= weekStart) weeklyPatients++;
          if (ts >= monthStart) monthlyPatients++;
        });

        // --- FILES TIME-BASED ANALYTICS ---
        filesSnap.forEach((docSnap) => {
          const data = docSnap.data() as { createdAt?: any };
          const ts = data.createdAt?.toDate?.() ?? null;

          if (!ts) return;

          if (ts >= todayStart) dailyFiles++;
          if (ts >= weekStart) weeklyFiles++;
          if (ts >= monthStart) monthlyFiles++;
        });

        // --- RECENT PATIENTS LIST ---
        const recentPatients = patientsSnap.docs
          .map((doc) => {
            const data = doc.data() as { name?: string; createdAt?: any };
            return { id: doc.id, ...data };
          })
          .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
          .slice(0, 5);

        setAnalyticsData({
          totalPatients: patientsSnap.size,
          filesUploaded: filesSnap.size,
          recentPatients,
          dailyPatients,
          dailyFiles,
          weeklyPatients,
          weeklyFiles,
          monthlyPatients,
          monthlyFiles,
        });
      } catch (error) {
        console.error("Error fetching analytics:", error);
      }
    };

    fetchAnalytics();
  }, []);

  const toggleDark = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem("darkMode", JSON.stringify(newMode));
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      window.location.href = "/";
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const handleLogoutConfirmation = async () => {
    setLogoutModalOpen(false);
    await handleLogout();
  };

  const handleGlobalSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const patientsRef = collection(db, "patients");
      const patientQuery = query(
        patientsRef,
        where("name", ">=", searchQuery),
        where("name", "<=", searchQuery + "\uf8ff")
      );
      const patientSnap = await getDocs(patientQuery);
      const patients = patientSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

      const filesRef = collection(db, "clinicFiles");
      const fileQuery = query(
        filesRef,
        where("filename", ">=", searchQuery),
        where("filename", "<=", searchQuery + "\uf8ff")
      );
      const fileSnap = await getDocs(fileQuery);
      const files = fileSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

      setPatientResults(patients);
      setFileResults(files);
      setSearchModalOpen(true);
    } catch (error) {
      console.error("Search error:", error);
      setPatientResults([]);
      setFileResults([]);
    }
  };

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

  return (
    <div className={darkMode ? "flex min-h-screen bg-gray-900 text-white" : "flex min-h-screen bg-gray-100 text-black"}>
      {/* Logout Confirmation Modal */}
      {logoutModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-[100] bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl shadow-2xl transform scale-95 animate-fade-in bg-white dark:bg-gray-800">
            <div className="p-6">
              <div className="flex items-center justify-center mb-4">
                <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
                </div>
              </div>

              <h2 className="text-xl font-bold text-center mb-2 text-gray-900 dark:text-white">
                Confirm Logout
              </h2>
              
              <p className="text-gray-600 dark:text-gray-300 text-center mb-6">
                Are you sure you want to logout? You will need to sign in again to access the dashboard.
              </p>

              <div className="flex flex-col sm:flex-row justify-center gap-4">
                <button
                  onClick={() => setLogoutModalOpen(false)}
                  className="px-6 py-2.5 rounded-lg font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogoutConfirmation}
                  className="px-6 py-2.5 rounded-lg font-medium bg-red-600 hover:bg-red-700 text-white transition-colors"
                >
                  Logout
                </button>
              </div>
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
                className={`flex items-center gap-3 p-3 rounded transition w-full justify-start hover:bg-gray-700`}
              >
                <div className="flex justify-center w-6">{panel.icon}</div>
                <span className="font-semibold whitespace-nowrap overflow-hidden">
                  {mobileSidebarOpen || sidebarOpen ? panel.name : ''}
                </span>
              </Link>
            ))}
          </div>
          <button
            onClick={() => setLogoutModalOpen(true)}
            className={`flex items-center gap-3 p-3 mb-4 mx-2 rounded transition w-full justify-start hover:bg-red-600`}
          >
            <LogOut className="w-5 h-5" />
            <span className="font-semibold whitespace-nowrap overflow-hidden">
              {mobileSidebarOpen || sidebarOpen ? 'Logout' : ''}
            </span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 md:ml-16 p-4 md:p-6 overflow-auto w-full">
        <div className="flex flex-col gap-4 md:gap-6 mb-6">
          {/* Header with greeting and search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="md:ml-6">
              <h1 className="text-3xl sm:text-4xl md:text-6xl font-extrabold mt-10 md:mt-0">Hi, {userName}!</h1>
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="relative flex-1 md:flex-none min-w-0">
                <input
                  type="text"
                  placeholder="Search patients or files..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGlobalSearch()}
                  className={`placeholder:italic placeholder:text-gray-400 block w-full border rounded-md py-2 pl-10 pr-4 md:pr-16 shadow-sm focus:outline-none text-sm md:text-base ${
                    darkMode ? "border-gray-600 bg-gray-800 text-white" : "border-gray-300 bg-white text-black"
                  }`}
                />
                <span className="absolute inset-y-0 left-3 flex items-center">
                  <Search className="w-4 h-4 md:w-5 md:h-5 text-gray-400" />
                </span>
                <button
                  onClick={handleGlobalSearch}
                  className={`absolute right-1 top-1/2 -translate-y-1/2 px-3 py-1 rounded text-xs md:text-sm transition 
                    ${darkMode 
                      ? "bg-gray-700 text-white hover:bg-gray-600 hover:text-white" 
                      : "bg-[#034c8180] text-black hover:bg-[#034c8180] hover:text-white"
                    } hidden md:block`}
                >
                  Search
                </button>
              </div>
              <button 
                onClick={toggleDark} 
                className={`p-2 rounded flex-shrink-0 ${darkMode ? "bg-gray-700" : "bg-gray-200"}`}
              >
                {darkMode ? <Sun className="w-5 h-5 text-yellow-400" /> : <Moon className="w-5 h-5 text-gray-800" />}
              </button>
            </div>
          </div>

          {/* Main Action Panels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mb-6">
            {mainPanels.map((panel) => (
              <Link
                key={panel.name}
                href={panel.href}
                className={`flex items-center gap-4 md:gap-6 p-4 md:p-8 rounded-xl shadow-lg hover:scale-[1.02] transition-transform duration-200 ${
                  darkMode ? "bg-gray-700 text-white hover:bg-gray-600" : "bg-blue-100 text-black hover:bg-[#034c8180] hover:text-white"
                }`}
              >
                <div className="text-3xl md:text-4xl">{panel.icon}</div>
                <span className="text-lg md:text-xl font-semibold">{panel.name}</span>
              </Link>
            ))}
          </div>

          {/* Analytics Section */}
          <div className="mt-4">
            <h2 className={`text-2xl md:text-3xl font-bold mb-3 md:mb-4 ${darkMode ? "text-white" : "text-black"}`}>
              Analytics
            </h2>
            
            <div className="flex flex-col lg:flex-row gap-4 md:gap-6">
              {/* Left Analytics Panel */}
              <div
                className={`flex-1 border rounded-lg p-4 flex flex-col gap-4 ${
                  darkMode ? "bg-gray-800 border-gray-700 text-white" : "bg-blue-50 border-[#034c81] text-black"
                }`}
              >
                <div className="grid grid-cols-2 gap-4">
                  <div
                    className={`p-4 border rounded-lg text-center ${
                      darkMode ? "bg-gray-700 border-gray-600" : "bg-white border-[#034c81]"
                    }`}
                  >
                    <h3 className="font-bold text-base md:text-lg">Total Patients</h3>
                    <p className="text-xl md:text-2xl">{analyticsData.totalPatients}</p>
                  </div>
                  <div
                    className={`p-4 border rounded-lg text-center ${
                      darkMode ? "bg-gray-700 border-gray-600" : "bg-white border-[#034c81]"
                    }`}
                  >
                    <h3 className="font-bold text-base md:text-lg">Files Uploaded</h3>
                    <p className="text-xl md:text-2xl">{analyticsData.filesUploaded}</p>
                  </div>
                </div>
                
                <div
                  className={`p-4 border rounded-lg flex-1 ${
                    darkMode ? "bg-gray-700 border-gray-600" : "bg-white border-[#034c81]"
                  }`}
                >
                  <h3 className="font-bold text-base md:text-lg mb-2">Recent Patients</h3>
                  <ul className="space-y-1 max-h-32 md:max-h-40 overflow-y-auto pr-2">
                    {analyticsData.recentPatients.map((p) => (
                      <li key={p.id} className="truncate">{p.name}</li>
                    ))}
                    {analyticsData.recentPatients.length === 0 && <li>No recent patients</li>}
                  </ul>
                </div>
              </div>

              {/* Right Analytics Panel */}
              <div
                className={`flex-1 border rounded-lg p-4 ${
                  darkMode ? "bg-gray-800 border-gray-700 text-white" : "bg-blue-50 border-[#034c81] text-black"
                }`}
              >
                <div
                  className={`border rounded-lg p-4 ${
                    darkMode ? "bg-gray-700 border-gray-600 text-white" : "bg-white border-[#034c81] text-black"
                  }`}
                >
                  <h3 className="font-bold text-base md:text-lg mb-4">Time-based Analytics</h3>
                  <div className="space-y-4 md:space-y-6">
                    <div>
                      <h4 className="font-semibold text-sm md:text-base">Daily</h4>
                      <p className="text-sm md:text-base">New Patients: {analyticsData.dailyPatients ?? 0}</p>
                      <p className="text-sm md:text-base">Files Uploaded: {analyticsData.dailyFiles ?? 0}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm md:text-base">Weekly</h4>
                      <p className="text-sm md:text-base">New Patients: {analyticsData.weeklyPatients ?? 0}</p>
                      <p className="text-sm md:text-base">Files Uploaded: {analyticsData.weeklyFiles ?? 0}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm md:text-base">Monthly</h4>
                      <p className="text-sm md:text-base">New Patients: {analyticsData.monthlyPatients ?? 0}</p>
                      <p className="text-sm md:text-base">Files Uploaded: {analyticsData.monthlyFiles ?? 0}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Search Results Modal */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div
            className={`w-full max-w-2xl p-4 md:p-6 rounded-xl max-h-[80vh] overflow-y-auto ${
              darkMode ? "bg-gray-800 text-white" : "bg-white text-black"
            }`}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl md:text-2xl font-bold">Search Results</h2>
              <button 
                onClick={() => setSearchModalOpen(false)}
                className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
              >
                <X className="w-5 h-5 md:w-6 md:h-6" />
              </button>
            </div>

            {patientResults.length === 0 && fileResults.length === 0 && (
              <p>No results found for "{searchQuery}".</p>
            )}

            {patientResults.length > 0 && (
              <div className="mb-4 md:mb-6">
                <h3 className="font-bold text-base md:text-lg mb-2">Patients</h3>
                <ul className="space-y-1">
                  {patientResults.map((p) => (
                    <li key={p.id} className="truncate">{p.name}</li>
                  ))}
                </ul>
              </div>
            )}

            {fileResults.length > 0 && (
              <div>
                <h3 className="font-bold text-base md:text-lg mb-2">Files</h3>
                <ul className="space-y-1">
                  {fileResults.map((f) => (
                    <li key={f.id} className="truncate">{f.filename}</li>
                  ))}
                </ul>
              </div>
            )}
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
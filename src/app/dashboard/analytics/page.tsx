"use client";

import { useEffect, useState } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, query, orderBy, getDocs } from "firebase/firestore";
import Link from "next/link";
import { LogOut, Home, Clock, BarChart2, Settings, Menu, ChevronLeft } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

interface Visit {
  date: string;
  patientId: string;
}

export default function AnalyticsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [dailyData, setDailyData] = useState<{ date: string; count: number }[]>([]);
  const [weeklyData, setWeeklyData] = useState<{ week: string; count: number }[]>([]);
  const [monthlyData, setMonthlyData] = useState<{ month: string; count: number }[]>([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [loading, setLoading] = useState(true);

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

  const sidebarPanels = [
    { name: "Home", href: "/dashboard", icon: <Home className="w-5 h-5" /> },
    { name: "History", href: "/dashboard/history", icon: <Clock className="w-5 h-5" /> },
    { name: "Analytics", href: "/dashboard/analytics", icon: <BarChart2 className="w-5 h-5" /> },
    { name: "Settings", href: "/dashboard/settings", icon: <Settings className="w-5 h-5" /> },
  ];

  const handleLogout = async () => {
    await auth.signOut();
    window.location.href = "/";
  };

  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }

      try {
        const q = query(collection(db, "patients"), orderBy("timestamp", "desc"));
        const snapshot = await getDocs(q);

        const data: Visit[] = snapshot.docs.map((doc) => {
          const d = doc.data();
          return {
            date: d.timestamp?.toDate().toLocaleDateString() || "Unknown",
            patientId: doc.id,
          };
        });

        setVisits(data);
        setTotalPatients(data.length);

        const dayMap: Record<string, number> = {};
        data.forEach((v) => (dayMap[v.date] = (dayMap[v.date] || 0) + 1));
        setDailyData(Object.entries(dayMap).map(([date, count]) => ({ date, count })));

        const weekMap: Record<string, number> = {};
        data.forEach((v) => {
          const dt = new Date(v.date);
          const week = `${getWeekNumber(dt)}-${dt.getFullYear()}`;
          weekMap[week] = (weekMap[week] || 0) + 1;
        });
        setWeeklyData(Object.entries(weekMap).map(([week, count]) => ({ week, count })));

        const monthMap: Record<string, number> = {};
        data.forEach((v) => {
          const dt = new Date(v.date);
          const month = `${dt.getMonth() + 1}-${dt.getFullYear()}`;
          monthMap[month] = (monthMap[month] || 0) + 1;
        });
        setMonthlyData(Object.entries(monthMap).map(([month, count]) => ({ month, count })));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  const getWeekNumber = (d: Date) => {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  };

  return (
    <div className={`flex min-h-screen ${darkMode ? "bg-gray-900 text-white" : "bg-gray-100 text-black"}`}>

      {/* Mobile Menu Button */}
      <button
        className="mobile-menu-button fixed top-4 left-4 z-40 md:hidden p-2 rounded-lg bg-gray-800 text-white"
        onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
      >
        {mobileSidebarOpen ? <ChevronLeft className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* SIDEBAR */}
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

      {/* MAIN CONTENT */}
      <main className="flex-1 md:ml-16 p-4 md:p-6 lg:p-8 transition-all duration-300 overflow-auto">
        <div className="mb-4 md:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mt-10 md:mt-0">Analytics</h1>
            <div className={`text-center sm:text-right ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
              <p className="text-base md:text-lg font-semibold">
                Total Patients: <span className="font-bold">{totalPatients}</span>
              </p>
            </div>
          </div>

          {loading ? (
            <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-6 rounded-lg shadow text-center`}>
              <p className={`${darkMode ? "text-gray-300" : "text-gray-600"}`}>Loading analytics...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              {/* DAILY VISITS */}
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow h-[300px] md:h-[350px] flex flex-col`}>
                <h2 className={`${darkMode ? "text-gray-200" : "text-gray-800"} text-lg md:text-xl font-semibold mb-3 md:mb-4`}>
                  Daily Visits
                </h2>
                <div className="flex-1 min-h-0">
                  {dailyData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dailyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
                        <XAxis 
                          dataKey="date" 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <YAxis 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: darkMode ? '#1f2937' : '#ffffff',
                            borderColor: darkMode ? '#374151' : '#e5e7eb',
                            color: darkMode ? '#f9fafb' : '#111827'
                          }}
                        />
                        <Bar 
                          dataKey="count" 
                          fill={darkMode ? "#818cf8" : "#4f46e5"} 
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <p className={`${darkMode ? "text-gray-400" : "text-gray-500"}`}>No daily data available</p>
                    </div>
                  )}
                </div>
              </div>

              {/* WEEKLY VISITS */}
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow h-[300px] md:h-[350px] flex flex-col`}>
                <h2 className={`${darkMode ? "text-gray-200" : "text-gray-800"} text-lg md:text-xl font-semibold mb-3 md:mb-4`}>
                  Weekly Visits
                </h2>
                <div className="flex-1 min-h-0">
                  {weeklyData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
                        <XAxis 
                          dataKey="week" 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <YAxis 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: darkMode ? '#1f2937' : '#ffffff',
                            borderColor: darkMode ? '#374151' : '#e5e7eb',
                            color: darkMode ? '#f9fafb' : '#111827'
                          }}
                        />
                        <Bar 
                          dataKey="count" 
                          fill={darkMode ? "#fb7185" : "#f43f5e"} 
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <p className={`${darkMode ? "text-gray-400" : "text-gray-500"}`}>No weekly data available</p>
                    </div>
                  )}
                </div>
              </div>

              {/* MONTHLY VISITS */}
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow h-[300px] md:h-[400px] lg:col-span-2 flex flex-col`}>
                <h2 className={`${darkMode ? "text-gray-200" : "text-gray-800"} text-lg md:text-xl font-semibold mb-3 md:mb-4`}>
                  Monthly Visits
                </h2>
                <div className="flex-1 min-h-0">
                  {monthlyData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
                        <XAxis 
                          dataKey="month" 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <YAxis 
                          stroke={darkMode ? "#d1d5db" : "#4b5563"} 
                          fontSize={12}
                          tick={{ fill: darkMode ? '#d1d5db' : '#4b5563' }}
                        />
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: darkMode ? '#1f2937' : '#ffffff',
                            borderColor: darkMode ? '#374151' : '#e5e7eb',
                            color: darkMode ? '#f9fafb' : '#111827'
                          }}
                        />
                        <Bar 
                          dataKey="count" 
                          fill={darkMode ? "#34d399" : "#10b981"} 
                          radius={[2, 2, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <p className={`${darkMode ? "text-gray-400" : "text-gray-500"}`}>No monthly data available</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Data Summary Cards */}
          {!loading && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-4 md:mt-6">
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow`}>
                <h3 className={`${darkMode ? "text-gray-300" : "text-gray-600"} text-sm md:text-base font-medium mb-1`}>
                  Total Patients
                </h3>
                <p className={`text-xl md:text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  {totalPatients}
                </p>
              </div>
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow`}>
                <h3 className={`${darkMode ? "text-gray-300" : "text-gray-600"} text-sm md:text-base font-medium mb-1`}>
                  Days Tracked
                </h3>
                <p className={`text-xl md:text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  {dailyData.length}
                </p>
              </div>
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow`}>
                <h3 className={`${darkMode ? "text-gray-300" : "text-gray-600"} text-sm md:text-base font-medium mb-1`}>
                  Weeks Tracked
                </h3>
                <p className={`text-xl md:text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  {weeklyData.length}
                </p>
              </div>
              <div className={`${darkMode ? "bg-gray-800" : "bg-white"} p-3 md:p-4 rounded-lg shadow`}>
                <h3 className={`${darkMode ? "text-gray-300" : "text-gray-600"} text-sm md:text-base font-medium mb-1`}>
                  Months Tracked
                </h3>
                <p className={`text-xl md:text-2xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
                  {monthlyData.length}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
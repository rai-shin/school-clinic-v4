"use client";

import { useState, useEffect } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import Tesseract from "tesseract.js";
import { ArrowLeft, Upload, Scan } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AddPatientScan() {
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState({
    name: "",
    department: "",
    year: "",
    bloc: "",
    gender: "",
  });

  const [loadingScan, setLoadingScan] = useState(false);
  const [loadingSave, setLoadingSave] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Load dark mode from localStorage (no toggle here)
  useEffect(() => {
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));
  }, []);

  // Styles
  const inputClass = `border px-4 py-3 rounded w-full focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition text-sm md:text-base ${
    darkMode ? "bg-gray-800 text-white border-gray-600 placeholder-gray-400" : "bg-white text-black border-gray-300 placeholder-gray-500"
  }`;

  const panelClass = `${darkMode ? "bg-gray-800" : "bg-white"} p-4 md:p-6 rounded-xl md:rounded-2xl shadow w-full max-w-6xl`;
  
  const primaryButtonClass = `px-4 py-3 md:py-4 rounded-lg font-semibold transition w-full flex items-center justify-center gap-2 text-sm md:text-base ${
    darkMode
      ? "bg-gray-700 text-white hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-400"
      : "bg-blue-100 text-black hover:bg-[#034c8180] hover:text-white disabled:bg-gray-200 disabled:text-gray-400"
  }`;

  const saveButtonClass = `mt-4 md:mt-6 py-3 md:py-4 text-base md:text-lg font-semibold rounded-lg transition w-full max-w-xs md:max-w-sm mx-auto ${
    darkMode
      ? "bg-gray-700 text-white hover:bg-gray-600 disabled:bg-gray-800"
      : "bg-blue-100 text-black hover:bg-[#034c8180] hover:text-white disabled:bg-gray-200"
  }`;

  // OCR Scan
  const handleScan = async () => {
    if (!file) {
      setScanError("Please select a file first.");
      return;
    }

    setLoadingScan(true);
    setScanError(null);
    
    try {
      const { data } = await Tesseract.recognize(file, "eng");

      // Format extracted data
      const lines = data.text
        .split("\n")
        .map((line) => {
          const i = line.indexOf(":");
          return i !== -1 ? line.slice(i + 1).trim() : line.trim();
        })
        .filter((l) => l.length > 0);

      setTranscript({
        name: lines[0] || "",
        department: lines[1] || "",
        year: lines[2] || "",
        bloc: lines[3] || "",
        gender: lines[4] || "",
      });
    } catch (err) {
      console.error(err);
      setScanError("Error during OCR scan. Please try again.");
    } finally {
      setLoadingScan(false);
    }
  };

  // Save Patient
  const handleSave = async () => {
    if (!auth.currentUser) {
      setScanError("You must be logged in to save.");
      return;
    }

    setLoadingSave(true);
    setScanError(null);
    
    try {
      const patientRef = await addDoc(collection(db, "patients"), {
        ...transcript,
        createdAt: serverTimestamp(),
        createdBy: auth.currentUser.uid,
      });

      await addDoc(collection(db, "history"), {
        action: `Added patient via scan: ${file?.name || "Unknown file"}`,
        timestamp: serverTimestamp(),
        patientId: patientRef.id,
        adminId: auth.currentUser.uid,
      });

      setShowModal(true);
    } catch (err) {
      console.error(err);
      setScanError("Error saving patient. Please try again.");
    } finally {
      setLoadingSave(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 md:p-6 ${
        darkMode ? "bg-gray-900 text-white" : "bg-[#14364eff] text-[#034c81]"
      }`}
    >
      <div className={panelClass}>
        {/* HEADER */}
        <div className="flex items-center gap-3 mb-4 md:mb-6">
          <Link href="/dashboard" className="flex-shrink-0">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6 cursor-pointer hover:text-gray-400 transition-colors" />
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold">Add Patient via Scan/OCR</h1>
        </div>

        {/* Error Message */}
        {scanError && (
          <div className={`mb-4 md:mb-6 p-3 md:p-4 rounded-lg text-center ${
            darkMode ? "bg-red-900/30 text-red-400 border border-red-700" : "bg-red-100 text-red-600 border border-red-300"
          }`}>
            <p className="text-sm md:text-base">{scanError}</p>
          </div>
        )}

        {/* TWO-PANEL LAYOUT */}
        <div className="flex flex-col lg:flex-row gap-6 md:gap-8 justify-center items-start">
          {/* LEFT SIDE - UPLOAD & PREVIEW */}
          <div className="flex flex-col gap-4 w-full lg:flex-1 max-w-md lg:max-w-none mx-auto">
            <input
              type="file"
              id="fileInput"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const selectedFile = e.target.files?.[0] || null;
                setFile(selectedFile);
                setScanError(null);
                if (selectedFile) {
                  // Reset transcript when new file is selected
                  setTranscript({
                    name: "",
                    department: "",
                    year: "",
                    bloc: "",
                    gender: "",
                  });
                }
              }}
              className="hidden"
            />

            <div className="flex flex-col sm:flex-row gap-3 md:gap-4 w-full">
              {/* Upload Button */}
              <button
                onClick={() => document.getElementById("fileInput")?.click()}
                className={primaryButtonClass}
              >
                <Upload className="w-4 h-4 md:w-5 md:h-5" />
                {file ? `Selected: ${file.name.length > 20 ? file.name.substring(0, 20) + "..." : file.name}` : "Upload File"}
              </button>

              {/* Scan Button */}
              <button
                disabled={!file || loadingScan}
                onClick={handleScan}
                className={primaryButtonClass}
              >
                <Scan className="w-4 h-4 md:w-5 md:h-5" />
                {loadingScan ? "Scanning..." : "Scan"}
              </button>
            </div>

            {/* File Info */}
            {file && (
              <div className={`p-3 md:p-4 rounded-lg ${
                darkMode ? "bg-gray-700/50" : "bg-gray-50"
              }`}>
                <p className="text-sm md:text-base font-medium mb-1">Selected File:</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{file.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Size: {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            )}

            {/* Preview Section */}
            <div>
              <h3 className="font-semibold text-gray-500 dark:text-gray-400 mb-2 md:mb-3 text-sm md:text-base">
                Preview:
              </h3>
              {file ? (
                <div className="border rounded-xl md:rounded-2xl shadow overflow-hidden">
                  <img
                    src={URL.createObjectURL(file)}
                    className="w-full max-h-48 md:max-h-64 object-contain bg-gray-100 dark:bg-gray-900"
                    alt="Uploaded file preview"
                  />
                </div>
              ) : (
                <div className={`h-32 md:h-48 rounded-xl md:rounded-2xl border-2 border-dashed flex items-center justify-center ${
                  darkMode ? "border-gray-700 bg-gray-900/50" : "border-gray-300 bg-gray-50"
                }`}>
                  <p className="text-gray-500 dark:text-gray-400 text-sm md:text-base">
                    No file selected
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SIDE - TRANSCRIPT */}
          <div className="flex flex-col gap-3 md:gap-4 w-full lg:flex-1 max-w-md lg:max-w-none mx-auto">
            <h3 className="font-semibold text-gray-500 dark:text-gray-400 mb-1 text-sm md:text-base">
              Extracted Information:
            </h3>
            
            <div className="space-y-3 md:space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Patient Name</label>
                <input 
                  value={transcript.name} 
                  readOnly 
                  placeholder="Patient Name" 
                  className={inputClass} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Department</label>
                <input 
                  value={transcript.department} 
                  readOnly 
                  placeholder="Department" 
                  className={inputClass} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Year</label>
                <input 
                  value={transcript.year} 
                  readOnly 
                  placeholder="Year" 
                  className={inputClass} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Bloc</label>
                <input 
                  value={transcript.bloc} 
                  readOnly 
                  placeholder="Bloc" 
                  className={inputClass} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Gender</label>
                <input 
                  value={transcript.gender} 
                  readOnly 
                  placeholder="Gender" 
                  className={inputClass} 
                />
              </div>
            </div>

            <button
              disabled={!transcript.name || loadingSave}
              onClick={handleSave}
              className={saveButtonClass}
            >
              {loadingSave ? "Saving..." : "Save Patient"}
            </button>
          </div>
        </div>
      </div>

      {/* CONFIRMATION MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div
            className={`${
              darkMode ? "bg-gray-800 text-white" : "bg-white text-gray-900"
            } p-4 md:p-6 rounded-xl md:rounded-2xl shadow max-w-sm w-full text-center`}
          >
            <h2 className="text-lg md:text-xl font-bold mb-3 md:mb-4">Patient Added Successfully!</h2>
            <p className="text-sm md:text-base mb-4 md:mb-6">Do you want to view the Patient List?</p>
            
            <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
              <button
                onClick={() => {
                  setShowModal(false);
                  router.push("/dashboard");
                }}
                className={`flex-1 py-2.5 md:py-3 rounded-lg font-medium transition ${
                  darkMode
                    ? "bg-gray-700 hover:bg-gray-600 text-white"
                    : "bg-gray-200 hover:bg-gray-300 text-gray-900"
                }`}
              >
                No, go to Dashboard
              </button>
              <button
                onClick={() => {
                  setShowModal(false);
                  router.push("/dashboard/patients");
                }}
                className={`flex-1 py-2.5 md:py-3 rounded-lg font-medium transition ${
                  darkMode
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "bg-[#034c81] hover:bg-[#2ca3fa] text-white"
                }`}
              >
                Yes, View Patients
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
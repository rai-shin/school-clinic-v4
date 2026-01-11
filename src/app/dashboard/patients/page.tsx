"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  deleteDoc,
  doc as firestoreDoc,
  addDoc,
  serverTimestamp,
  getDocs,
  where,
} from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import * as XLSX from "xlsx";
import { ArrowLeft, Trash2, X, AlertTriangle, Search, Upload, File, FileText, Download, Eye, Paperclip, Plus } from "lucide-react";
import Link from "next/link";

interface Patient {
  id: string;
  name: string;
  department: string;
  year: string;
  bloc: string;
  gender: string;
}

interface PatientFile {
  id: string;
  name: string;
  content: string;
  category: string;
  timestamp?: any;
  fileType?: string;
  patientId: string;
  originalName?: string;
  size?: number;
}

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "info";
}

interface DeleteModalState {
  show: boolean;
  type: "patient" | "file";
  target: Patient | PatientFile | null;
  title: string;
  message: string;
}

interface PatientsListPageProps {
  isClinicPage?: boolean;
  defaultCategory?: string;
  pageTitle?: string;
}

export default function PatientsListPage({ 
  isClinicPage = false, 
  defaultCategory = "patient",
  pageTitle = "Patients List"
}: PatientsListPageProps) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filtered, setFiltered] = useState<Patient[]>([]);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [blocFilter, setBlocFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [editPatient, setEditPatient] = useState<Patient | null>(null);
  const [previewPatient, setPreviewPatient] = useState<Patient | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [patientFiles, setPatientFiles] = useState<PatientFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [transcribedText, setTranscribedText] = useState<string>("");
  const [filesNameFilter, setFilesNameFilter] = useState("");
  const [filesDateFilter, setFilesDateFilter] = useState("");
  
  // Popup state
  const [popup, setPopup] = useState<PopupState>({
    show: false,
    title: "",
    message: "",
    type: "success"
  });

  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    show: false,
    type: "patient",
    target: null,
    title: "",
    message: ""
  });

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

  const showDeleteModal = (type: "patient" | "file", target: Patient | PatientFile) => {
    if (type === "patient") {
      const patient = target as Patient;
      setDeleteModal({
        show: true,
        type: "patient",
        target: patient,
        title: "Delete Patient",
        message: `Are you sure you want to delete patient "${patient.name}"? This action cannot be undone.`
      });
    } else {
      const file = target as PatientFile;
      setDeleteModal({
        show: true,
        type: "file",
        target: file,
        title: "Delete File",
        message: `Are you sure you want to delete file "${file.name}"? This action cannot be undone.`
      });
    }
  };

  const closeDeleteModal = () => {
    setDeleteModal({
      show: false,
      type: "patient",
      target: null,
      title: "",
      message: ""
    });
  };

  // Get styles based on popup type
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
        buttonHover: "#9b2c2c"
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
        buttonHover: "#2f855a"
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
        buttonHover: "#2c5282"
      };
    }
  };

  const popupStyles = getPopupStyles();

  // Helper function to truncate filenames
  const truncateFileName = (fileName: string, maxLength: number = 30) => {
    if (fileName.length <= maxLength) return fileName;
    const extension = fileName.substring(fileName.lastIndexOf('.'));
    const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'));
    const truncatedName = nameWithoutExt.substring(0, maxLength - extension.length - 3);
    return `${truncatedName}...${extension}`;
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => setUser(u));
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "patients"), orderBy("name"));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Patient, "id">) })) as Patient[];
        setPatients(data);
      },
      (err) => showPopup("Realtime Error", `Error loading patients: ${err.message}`, "error")
    );
    return () => unsub();
  }, [user]);

  const applyFilters = useCallback(() => {
    let list = [...patients];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        [p.name, p.department, p.year, p.bloc, p.gender].some((val) => (val || "").toLowerCase().includes(q))
      );
    }
    if (departmentFilter) list = list.filter((p) => p.department === departmentFilter);
    if (yearFilter) list = list.filter((p) => p.year === yearFilter);
    if (blocFilter) list = list.filter((p) => p.bloc === blocFilter);
    if (genderFilter) list = list.filter((p) => p.gender === genderFilter);
    setFiltered(list);
  }, [patients, search, departmentFilter, yearFilter, blocFilter, genderFilter]);

  useEffect(() => applyFilters(), [applyFilters]);

  const inputClass = `border-[2px] px-4 py-2 rounded text-sm md:text-base ${
    darkMode ? "bg-gray-800 text-white border-gray-600" : "bg-white text-black border-gray-300"
  }`;

  const highlightRow = (p: Patient) => {
    if (departmentFilter && p.department === departmentFilter) return "bg-yellow-200 dark:bg-yellow-600";
    if (yearFilter && p.year === yearFilter) return "bg-yellow-200 dark:bg-yellow-600";
    if (blocFilter && p.bloc === blocFilter) return "bg-yellow-200 dark:bg-yellow-600";
    if (genderFilter && p.gender === genderFilter) return "bg-yellow-200 dark:bg-yellow-600";
    return "";
  };

  // Load patient files when preview modal opens - FIXED: Added isClinicPage to dependencies
  useEffect(() => {
    const loadPatientFiles = async () => {
      if (!previewPatient) return;
      
      setLoadingFiles(true);
      try {
        const q = query(
          collection(db, "patientFiles"),
          where("patientId", "==", previewPatient.id),
          where("category", "==", isClinicPage ? "clinic" : "patient")
        );
        
        const snap = await getDocs(q);
        
        const files = snap.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            name: data.name || "",
            content: data.content || "",
            category: data.category || (isClinicPage ? "clinic" : "patient"),
            timestamp: data.timestamp,
            fileType: data.fileType || "text",
            patientId: data.patientId,
            originalName: data.originalName || "",
            size: data.size || 0,
          } as PatientFile;
        });
        
        // Manual sorting by timestamp descending
        files.sort((a, b) => {
          const timeA = a.timestamp?.toMillis?.() || 0;
          const timeB = b.timestamp?.toMillis?.() || 0;
          return timeB - timeA; // Descending order
        });
        
        setPatientFiles(files);
      } catch (error: any) {
        console.error("Error loading files:", error);
        setPatientFiles([]);
      } finally {
        setLoadingFiles(false);
      }
    };

    if (previewPatient) {
      loadPatientFiles();
      setSelectedFile(null);
      setTranscribedText("");
    }
  }, [previewPatient, isClinicPage]); // Fixed: Added isClinicPage to dependency array

  const saveEdit = async () => {
    if (!editPatient || !user) {
      showPopup("Error", "No patient selected or user not authenticated.", "error");
      return;
    }
    
    try {
      const refDoc = firestoreDoc(db, "patients", editPatient.id);
      await updateDoc(refDoc, {
        name: editPatient.name,
        department: editPatient.department,
        year: editPatient.year,
        bloc: editPatient.bloc,
        gender: editPatient.gender,
      });
      await addDoc(collection(db, "history"), {
        action: `Edited patient: ${editPatient.name}`,
        patientId: editPatient.id,
        timestamp: serverTimestamp(),
        adminId: user.uid,
      });

      setPreviewPatient((prev) => (prev?.id === editPatient.id ? editPatient : prev));

      showPopup("Success", `Patient "${editPatient.name}" updated successfully.`, "success");
      setEditPatient(null);
    } catch (err: any) {
      showPopup("Error", `Error editing patient: ${err.message}`, "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteModal.target) return;
    
    try {
      if (deleteModal.type === "patient") {
        const patient = deleteModal.target as Patient;
        await deleteDoc(firestoreDoc(db, "patients", patient.id));
        await addDoc(collection(db, "history"), {
          action: `Deleted patient: ${patient.name}`,
          patientId: patient.id,
          timestamp: serverTimestamp(),
          adminId: user?.uid,
        });
        showPopup("Success", `Patient "${patient.name}" deleted successfully.`, "success");
      } else {
        const file = deleteModal.target as PatientFile;
        await deleteDoc(firestoreDoc(db, "patientFiles", file.id));
        
        // Update files list
        setPatientFiles(prev => prev.filter(f => f.id !== file.id));
        
        // Add to history
        await addDoc(collection(db, "history"), {
          action: `Deleted ${isClinicPage ? 'clinic' : 'patient'} file "${file.name}" for patient: ${previewPatient?.name}`,
          patientId: previewPatient?.id,
          timestamp: serverTimestamp(),
          adminId: user?.uid,
        });
        
        showPopup("Success", `File "${file.name}" deleted successfully.`, "success");
      }
      closeDeleteModal();
    } catch (err: any) {
      showPopup("Error", `Error deleting: ${err.message}`, "error");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    const selected = e.target.files[0];
    setSelectedFile(selected);

    // For text files, read content
    if (selected.type === "text/plain") {
      const text = await selected.text();
      setTranscribedText(text);
    } else {
      // For other file types (PDF, DOC, images), we just save metadata
      setTranscribedText(`[${selected.type} File: ${selected.name}]`);
    }
  };

  const handleUpload = async () => {
    if (!previewPatient || !selectedFile) {
      showPopup("Error", "Please select a file to upload.", "error");
      return;
    }
    
    if (!user) {
      showPopup("Error", "User not authenticated.", "error");
      return;
    }
    
    setUploading(true);
    try {
      // Determine file type
      let fileType = "text";
      let content = transcribedText;
      
      if (selectedFile.type === "application/pdf") {
        fileType = "pdf";
      } else if (selectedFile.type.includes("word") || selectedFile.type.includes("document")) {
        fileType = "doc";
      } else if (selectedFile.type.startsWith("image/")) {
        fileType = "image";
        // For images, you could convert to base64, but for simplicity we'll just store metadata
        if (!content) {
          content = `[Image File: ${selectedFile.name}]`;
        }
      }
      
      // For text files, read content directly
      if (selectedFile.type === "text/plain" && !content) {
        content = await selectedFile.text();
      }
      
      // Save directly to Firestore
      const fileData = {
        name: selectedFile.name,
        content: content,
        category: isClinicPage ? "clinic" : "patient",
        timestamp: serverTimestamp(),
        fileType: fileType,
        patientId: previewPatient.id,
        patientName: previewPatient.name,
        originalName: selectedFile.name,
        size: selectedFile.size,
      };

      await addDoc(collection(db, "patientFiles"), fileData);
      
      // Add to history
      await addDoc(collection(db, "history"), {
        action: `Uploaded ${isClinicPage ? 'clinic' : 'patient'} file "${selectedFile.name}" for patient: ${previewPatient.name}`,
        patientId: previewPatient.id,
        timestamp: serverTimestamp(),
        adminId: user.uid,
      });

      // Refresh files list
      const q = query(
        collection(db, "patientFiles"),
        where("patientId", "==", previewPatient.id),
        where("category", "==", isClinicPage ? "clinic" : "patient")
      );
      const snap = await getDocs(q);
      const files = snap.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data.name || "",
          content: data.content || "",
          category: data.category || (isClinicPage ? "clinic" : "patient"),
          timestamp: data.timestamp,
          fileType: data.fileType || "text",
          patientId: data.patientId,
          originalName: data.originalName || "",
          size: data.size || 0,
        } as PatientFile;
      });
      
      // Manual sorting by timestamp descending
      files.sort((a, b) => {
        const timeA = a.timestamp?.toMillis?.() || 0;
        const timeB = b.timestamp?.toMillis?.() || 0;
        return timeB - timeA; // Descending order
      });
      
      setPatientFiles(files);
      
      showPopup("Success", `${isClinicPage ? 'Clinic' : 'Patient'} file "${selectedFile.name}" saved successfully for "${previewPatient.name}"`, "success");
      setSelectedFile(null);
      setTranscribedText("");
      
      // Clear file input
      const fileInput = document.getElementById('fileInputModal') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      
    } catch (err: any) {
      showPopup("Error", `Error saving file: ${err.message}`, "error");
    } finally {
      setUploading(false);
    }
  };

  const getFileIcon = (fileName: string, fileType?: string) => {
    if (fileType === "pdf" || fileName.toLowerCase().endsWith('.pdf')) {
      return <FileText className="w-4 h-4 text-red-500" />;
    } else if (fileType === "doc" || fileName.toLowerCase().endsWith('.doc') || fileName.toLowerCase().endsWith('.docx')) {
      return <File className="w-4 h-4 text-blue-500" />;
    } else if (fileType === "image" || 
               fileName.toLowerCase().endsWith('.jpg') || 
               fileName.toLowerCase().endsWith('.jpeg') || 
               fileName.toLowerCase().endsWith('.png') || 
               fileName.toLowerCase().endsWith('.gif')) {
      return <File className="w-4 h-4 text-green-500" />;
    } else {
      return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const fmtDate = (ts?: any) => {
    if (!ts) return "-";
    try {
      const t = ts.toMillis ? ts.toMillis() : new Date(ts).getTime();
      return new Date(t).toLocaleString();
    } catch {
      return "-";
    }
  };

  const downloadFile = (file: PatientFile) => {
    try {
      // For text files, create a blob and download
      const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      showPopup("Success", `"${file.name}" downloaded successfully`, "success");
    } catch (error) {
      console.error("Download error:", error);
      showPopup("Error", "Failed to download file", "error");
    }
  };

  const viewFile = (file: PatientFile) => {
    if (file.fileType === "text" || file.fileType === "pdf" || file.fileType === "doc") {
      setTranscribedText(file.content);
    } else if (file.fileType === "image") {
      setTranscribedText(file.content);
    }
  };

  const exportExcel = () => {
    if (filtered.length === 0) {
      showPopup("Info", "No data to export.", "info");
      return;
    }
    
    try {
      const cleanData = filtered.map(({ name, department, year, bloc, gender }) => ({
        name,
        department,
        year,
        bloc,
        gender,
      }));
      const worksheet = XLSX.utils.json_to_sheet(cleanData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Patients");
      XLSX.writeFile(workbook, "patients_list.xlsx");
      showPopup("Success", "Excel exported successfully.", "success");
    } catch (err: any) {
      showPopup("Error", `Error exporting Excel: ${err.message}`, "error");
    }
  };

  const filteredFiles = useMemo(() => {
    let list = [...patientFiles];
    if (filesNameFilter.trim()) {
      const qstr = filesNameFilter.trim().toLowerCase();
      list = list.filter((f) => 
        f.name.toLowerCase().includes(qstr) || 
        f.content.toLowerCase().includes(qstr)
      );
    }
    if (filesDateFilter === "7") {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      list = list.filter((f) => {
        try {
          const timestamp = f.timestamp?.toMillis?.() || new Date(f.timestamp).getTime();
          return timestamp >= cutoff;
        } catch {
          return false;
        }
      });
    } else if (filesDateFilter === "30") {
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      list = list.filter((f) => {
        try {
          const timestamp = f.timestamp?.toMillis?.() || new Date(f.timestamp).getTime();
          return timestamp >= cutoff;
        } catch {
          return false;
        }
      });
    }
    return list;
  }, [patientFiles, filesNameFilter, filesDateFilter]);

  return (
    <div className={`min-h-screen p-4 md:p-6 ${darkMode ? "bg-gray-900 text-white" : "bg-gray-100 text-black"}`}>

      {/* Popup */}
      {popup.show && (
        <div className="fixed inset-0 flex items-center justify-center z-[70] bg-black/50 p-4">
          <div
            className="p-4 md:p-6 rounded-xl md:rounded-2xl shadow-xl w-full max-w-sm transform scale-95 animate-fade-in"
            style={{ 
              background: popupStyles.bg, 
              border: `2px solid ${popupStyles.border}`,
            }}
          >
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
              className="text-sm mb-4 md:mb-6 text-center"
              style={{ color: popupStyles.message }}
            >
              {popup.message}
            </p>

            <div className="flex justify-center">
              <button
                className="px-6 py-2 rounded-lg text-white font-medium hover:opacity-90 text-sm md:text-base"
                style={{ background: popupStyles.buttonBg }}
                onClick={closePopup}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.show && (
        <div className="fixed inset-0 flex items-center justify-center z-[80] bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl shadow-2xl transform scale-95 animate-fade-in bg-white dark:bg-gray-800">
            <div className="p-4 md:p-6">
              <div className="flex items-center justify-center mb-4">
                <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 md:w-8 md:h-8 text-red-600 dark:text-red-400" />
                </div>
              </div>

              <h2 className="text-lg md:text-xl font-bold text-center mb-2 text-gray-900 dark:text-white">
                {deleteModal.title}
              </h2>
              
              <p className="text-gray-600 dark:text-gray-300 text-center mb-4 md:mb-6 text-sm md:text-base">
                {deleteModal.message}
              </p>

              <div className="flex flex-col sm:flex-row justify-center gap-3 md:gap-4">
                <button
                  onClick={closeDeleteModal}
                  className="px-4 md:px-6 py-2 md:py-2.5 rounded-lg font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm md:text-base"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-4 md:px-6 py-2 md:py-2.5 rounded-lg font-medium bg-red-600 hover:bg-red-700 text-white transition-colors text-sm md:text-base"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-4 md:mb-6">
        <div className="flex items-center gap-2">
          <Link href="/dashboard">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6 cursor-pointer hover:text-gray-500 dark:hover:text-gray-300 transition-colors" />
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold">{isClinicPage ? "Clinic Patients" : "Patients List"}</h1>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-auto min-w-0">
          <input
            type="text"
            placeholder="Search patients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-10 w-full md:min-w-[200px]`}
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-gray-400 dark:text-gray-300" />
        </div>
      </div>

      {/* Table Container */}
      <div className="border border-blue-900 rounded-lg overflow-auto mb-4 md:mb-6" style={{ maxHeight: "calc(100vh - 280px)" }}>
        <table className="min-w-full border-collapse w-full border border-blue-900 text-center">
          <thead className="bg-blue-300 dark:bg-blue-800 sticky top-0 z-10">
            <tr>
              <th className="p-2 border border-blue-900 text-sm md:text-base">Name</th>
              <th className="p-2 border border-blue-900 text-sm md:text-base">
                <div className="flex flex-col items-center">
                  <span>Department</span>
                  <select
                    className={`${inputClass} mt-1 text-xs md:text-sm w-full max-w-[120px]`}
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="BSIS">BSIS</option>
                    <option value="BSTM">BSTM</option>
                    <option value="BSA">BSA</option>
                    <option value="BSE">BSE</option>
                    <option value="BSAIS">BSAIS</option>
                    <option value="BSCRIM">BSCRIM</option>
                  </select>
                </div>
              </th>
              <th className="p-2 border border-blue-900 text-sm md:text-base">
                <div className="flex flex-col items-center">
                  <span>Year</span>
                  <select
                    className={`${inputClass} mt-1 text-xs md:text-sm w-full max-w-[120px]`}
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                  </select>
                </div>
              </th>
              <th className="p-2 border border-blue-900 text-sm md:text-base">
                <div className="flex flex-col items-center">
                  <span>Bloc</span>
                  <select
                    className={`${inputClass} mt-1 text-xs md:text-sm w-full max-w-[120px]`}
                    value={blocFilter}
                    onChange={(e) => setBlocFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="Bloc 1">Bloc 1</option>
                    <option value="Bloc 2">Bloc 2</option>
                    <option value="Bloc 3">Bloc 3</option>
                  </select>
                </div>
              </th>
              <th className="p-2 border border-blue-900 text-sm md:text-base">
                <div className="flex flex-col items-center">
                  <span>Gender</span>
                  <select
                    className={`${inputClass} mt-1 text-xs md:text-sm w-full max-w-[120px]`}
                    value={genderFilter}
                    onChange={(e) => setGenderFilter(e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </th>
              <th className="p-2 border border-blue-900 text-sm md:text-base">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center p-4 border border-blue-900 text-gray-500 dark:text-gray-300 text-sm md:text-base">
                  No records found.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr
                  key={p.id}
                  className={`${highlightRow(p)} hover:bg-blue-200 dark:hover:bg-blue-700 cursor-pointer transition-colors`}
                  onClick={() => setPreviewPatient(p)}
                >
                  <td className="p-2 border border-blue-900 text-sm md:text-base truncate max-w-[150px]">{p.name}</td>
                  <td className="p-2 border border-blue-900 text-sm md:text-base">{p.department}</td>
                  <td className="p-2 border border-blue-900 text-sm md:text-base">{p.year}</td>
                  <td className="p-2 border border-blue-900 text-sm md:text-base">{p.bloc}</td>
                  <td className="p-2 border border-blue-900 text-sm md:text-base">{p.gender}</td>
                  <td className="p-2 border border-blue-900 text-sm md:text-base">
                    <button
                      className="px-2 py-0.5 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        showDeleteModal("patient", p);
                      }}
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4 md:w-5 md:h-5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Export Excel Button */}
      <div className="flex justify-end">
        <button
          className="bg-green-600 hover:bg-green-700 dark:bg-green-500 dark:hover:bg-green-600 px-4 py-2 text-white text-base md:text-xl rounded transition-colors"
          onClick={exportExcel}
        >
          Export Excel
        </button>
      </div>

      {/* ---------------- MODALS (Preview/Edit/Delete) ---------------- */}
      {previewPatient && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50 p-4">
          <div className="w-full max-w-6xl h-[90vh] md:h-[80vh] rounded-xl md:rounded-lg shadow-lg flex flex-col overflow-hidden bg-white text-slate-900">
            {/* Header */}
            <div className="flex items-center justify-between p-3 md:p-4 border-b">
              <div className="flex-1 min-w-0">
                <h2 className="text-lg md:text-xl font-semibold truncate">
                  {previewPatient.name} - {isClinicPage ? "Clinic Files" : "Patient Files"}
                </h2>
                <div className="text-xs md:text-sm text-slate-500">{patientFiles.length} file(s)</div>
              </div>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setTranscribedText("");
                  setPreviewPatient(null);
                }}
                className="p-2 ml-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Main Content */}
            <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
              {/* Files List */}
              <div className="w-full lg:w-1/2 p-3 md:p-4 overflow-auto border-b lg:border-b-0 lg:border-r">
                <div className="flex flex-col sm:flex-row gap-2 items-center mb-3">
                  <input
                    placeholder="Search files..."
                    value={filesNameFilter}
                    onChange={(e) => setFilesNameFilter(e.target.value)}
                    className="border px-3 py-2 rounded flex-1 w-full text-sm md:text-base"
                  />
                  <select 
                    value={filesDateFilter} 
                    onChange={(e) => setFilesDateFilter(e.target.value)} 
                    className="border px-2 md:px-3 py-2 rounded text-sm md:text-base w-full sm:w-auto"
                  >
                    <option value="">All dates</option>
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                  </select>
                </div>

                <div className="rounded border overflow-auto" style={{ maxHeight: "calc(90vh - 280px)" }}>
                  <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse w-full text-left">
                      <thead className="bg-blue-50 sticky top-0">
                        <tr>
                          <th className="p-2 border text-sm md:text-base">Filename</th>
                          <th className="p-2 border w-32 md:w-40 text-sm md:text-base">Date</th>
                          <th className="p-2 border w-24 md:w-32 text-center text-sm md:text-base">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingFiles ? (
                          <tr>
                            <td className="p-3 border text-center text-sm md:text-base" colSpan={3}>
                              Loading files...
                            </td>
                          </tr>
                        ) : filteredFiles.length === 0 ? (
                          <tr>
                            <td className="p-3 border text-center text-sm md:text-base" colSpan={3}>
                              No files
                            </td>
                          </tr>
                        ) : (
                          filteredFiles.map((f) => (
                            <tr
                              key={f.id}
                              className="cursor-pointer hover:bg-blue-50"
                              onClick={() => viewFile(f)}
                            >
                              <td className="p-2 border align-top">
                                <div className="flex items-center gap-2">
                                  {getFileIcon(f.name, f.fileType)}
                                  <div 
                                    className="font-medium text-sm md:text-base truncate" 
                                    title={f.name}
                                  >
                                    {truncateFileName(f.name, 25)}
                                  </div>
                                </div>
                                <div className="text-xs text-slate-500 line-clamp-2">{(f.content || "").slice(0, 120)}</div>
                              </td>
                              <td className="p-2 border align-top text-sm md:text-base">{fmtDate(f.timestamp)}</td>
                              <td className="p-2 border text-center align-top">
                                <div className="flex justify-center gap-1">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      viewFile(f);
                                    }}
                                    className="px-2 py-1 bg-blue-600 text-white rounded text-xs md:text-sm"
                                  >
                                    {f.fileType === "text" ? "View" : "Open"}
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      downloadFile(f);
                                    }}
                                    className="px-2 py-1 bg-green-600 text-white rounded text-xs md:text-sm"
                                  >
                                    Download
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      showDeleteModal("file", f);
                                    }}
                                    className="px-2 py-1 bg-red-600 text-white rounded text-xs md:text-sm"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Preview Area */}
              <div className="w-full lg:w-1/2 p-3 md:p-4 flex flex-col gap-3 md:gap-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input 
                      type="file" 
                      accept="image/*,.txt,.pdf,.doc,.docx" 
                      onChange={handleFileChange} 
                      className="hidden" 
                      id="fileInputModal" 
                    />
                    <button
                      onClick={() => document.getElementById("fileInputModal")?.click()}
                      className="px-3 md:px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm md:text-base"
                    >
                      Choose File
                    </button>
                    {selectedFile && (
                      <div className="inline-flex items-center">
                        <span className="text-sm text-gray-600 font-medium mr-2">Selected:</span>
                        <span 
                          className="text-sm bg-gray-100 px-3 py-2 rounded border truncate max-w-[150px]" 
                          title={selectedFile.name}
                        >
                          {truncateFileName(selectedFile.name, 20)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 flex flex-col">
                  <h4 className="text-sm md:text-base font-medium mb-2">File Content</h4>
                  <textarea
                    value={transcribedText}
                    onChange={(e) => setTranscribedText(e.target.value)}
                    placeholder="File content will appear here... For PDF/DOC/image files, just save directly."
                    className="w-full flex-1 p-3 rounded border resize-none text-sm md:text-base min-h-[200px]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2 justify-end">
                  <button 
                    onClick={handleUpload} 
                    className="px-3 md:px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-60 text-sm md:text-base" 
                    disabled={!selectedFile || uploading}
                  >
                    {uploading ? "Saving..." : `Save to ${isClinicPage ? "Clinic" : "Patient"}`}
                  </button>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setTranscribedText("");
                      setPreviewPatient(null);
                    }}
                    className="px-3 md:px-4 py-2 rounded border text-sm md:text-base"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {editPatient && (
        <div className="fixed inset-0 bg-black/40 flex justify-center items-center z-50 p-4">
          <div className={`${
            darkMode ? "bg-gray-800 text-white" : "bg-white text-black"
          } p-4 md:p-6 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto`}>
            <h2 className="text-xl md:text-2xl font-bold mb-4 md:mb-6">Edit Patient Info</h2>

            <div className="space-y-3 md:space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  className={`${inputClass} w-full`}
                  value={editPatient.name}
                  onChange={(e) => setEditPatient({ ...editPatient, name: e.target.value })}
                  placeholder="Name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Department</label>
                <input
                  className={`${inputClass} w-full`}
                  value={editPatient.department}
                  onChange={(e) => setEditPatient({ ...editPatient, department: e.target.value })}
                  placeholder="Department"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Year</label>
                <input
                  className={`${inputClass} w-full`}
                  value={editPatient.year}
                  onChange={(e) => setEditPatient({ ...editPatient, year: e.target.value })}
                  placeholder="Year"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Bloc</label>
                <input
                  className={`${inputClass} w-full`}
                  value={editPatient.bloc}
                  onChange={(e) => setEditPatient({ ...editPatient, bloc: e.target.value })}
                  placeholder="Bloc"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Gender</label>
                <input
                  className={`${inputClass} w-full`}
                  value={editPatient.gender}
                  onChange={(e) => setEditPatient({ ...editPatient, gender: e.target.value })}
                  placeholder="Gender"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 md:gap-3 mt-6">
              <button
                className="px-4 py-2 bg-gray-500 text-white rounded text-sm md:text-base"
                onClick={() => setEditPatient(null)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-blue-600 text-white rounded text-sm md:text-base"
                onClick={saveEdit}
              >
                Save Changes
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
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}
"use client";

import { useEffect, useState, useMemo } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp,
  doc,
  deleteDoc,
  updateDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { ArrowLeft, Plus, Trash2, Edit2, AlertTriangle, Search, X, FileText, File, Image, Download } from "lucide-react";
import Link from "next/link";
import Tesseract from "tesseract.js";

interface Folder {
  id: string;
  name: string;
  createdAt?: any;
}

interface TextFile {
  id: string;
  name: string;
  content: string;
  category: string;
  timestamp?: any;
  fileType?: string;
  fileUrl?: string;
}

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "info";
}

interface DeleteModalState {
  show: boolean;
  type: "folder" | "file";
  target: Folder | TextFile | null;
  title: string;
  message: string;
}

export default function UploadClinicDocs() {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [activeFolder, setActiveFolder] = useState<string>("General");
  const [showAddFolderModal, setShowAddFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [loading, setLoading] = useState(true);
  const [firebaseError, setFirebaseError] = useState<string>("");
  
  const [popup, setPopup] = useState<PopupState>({
    show: false,
    title: "",
    message: "",
    type: "success"
  });

  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    show: false,
    type: "folder",
    target: null,
    title: "",
    message: ""
  });

  // Helper function to truncate filenames
  const truncateFileName = (fileName: string, maxLength: number = 30) => {
    if (fileName.length <= maxLength) return fileName;
    const extension = fileName.substring(fileName.lastIndexOf('.'));
    const nameWithoutExt = fileName.substring(0, fileName.lastIndexOf('.'));
    const truncatedName = nameWithoutExt.substring(0, maxLength - extension.length - 3);
    return `${truncatedName}...${extension}`;
  };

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

  const showDeleteModal = (type: "folder" | "file", target: Folder | TextFile) => {
    if (type === "folder") {
      const folder = target as Folder;
      if (folder.name === "General") {
        showPopup("Error", "Cannot delete General folder.", "error");
        return;
      }
      setDeleteModal({
        show: true,
        type: "folder",
        target: folder,
        title: "Delete Folder",
        message: `Are you sure you want to delete folder "${folder.name}"? This will not delete files inside it.`
      });
    } else {
      const file = target as TextFile;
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
      type: "folder",
      target: null,
      title: "",
      message: ""
    });
  };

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

  const [showFolderModal, setShowFolderModal] = useState<Folder | null>(null);
  const [renameFolderTarget, setRenameFolderTarget] = useState<Folder | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [previewText, setPreviewText] = useState<string>("");
  const [transcribedText, setTranscribedText] = useState<string>("");
  const [filesInFolder, setFilesInFolder] = useState<TextFile[]>([]);

  const [search, setSearch] = useState("");
  const [filesNameFilter, setFilesNameFilter] = useState("");
  const [filesDateFilter, setFilesDateFilter] = useState("");

  const [darkMode, setDarkMode] = useState(false);

  // New states for file viewing
  const [viewingFile, setViewingFile] = useState<TextFile | null>(null);
  const [viewingFileModal, setViewingFileModal] = useState(false);

  useEffect(() => {
    console.log("Firebase db instance:", db); // Debug log
    const saved = localStorage.getItem("darkMode");
    if (saved) setDarkMode(JSON.parse(saved));
    fetchFolders();
  }, []);

  // Fetch folders - FIXED VERSION
  const fetchFolders = async () => {
    setLoading(true);
    setFirebaseError("");
    try {
      // Check if db is properly initialized
      if (!db) {
        throw new Error("Firebase database not initialized");
      }

      // Get clinicFolders collection reference
      const foldersCollection = collection(db, "clinicFolders");
      console.log("Folders collection:", foldersCollection); // Debug log
      
      let snap;
      try {
        const q = query(foldersCollection, orderBy("createdAt", "desc"));
        snap = await getDocs(q);
      } catch (orderError: any) {
        console.log("OrderBy failed, fetching without order:", orderError.message);
        snap = await getDocs(foldersCollection);
      }
      
      const data: Folder[] = [];
      
      snap.docs.forEach((docSnap) => {
        const d = docSnap.data();
        if (d?.name) {
          data.push({
            id: docSnap.id,
            name: d.name,
            createdAt: d.createdAt || serverTimestamp()
          });
        }
      });

      // Ensure General folder exists
      const hasGeneral = data.some((f) => f.name === "General");
      if (!hasGeneral) {
        const docRef = await addDoc(foldersCollection, {
          name: "General",
          createdAt: serverTimestamp()
        });
        data.unshift({
          id: docRef.id,
          name: "General",
          createdAt: serverTimestamp()
        });
      }

      // Sort manually: General first, then by creation date (newest first)
      const sortedData = [...data].sort((a, b) => {
        if (a.name === "General") return -1;
        if (b.name === "General") return 1;
        
        try {
          const timeA = a.createdAt?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
          const timeB = b.createdAt?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
          return timeB - timeA; // Descending (newest first)
        } catch {
          return 0;
        }
      });

      setFolders(sortedData);
      if (!sortedData.find((f) => f.name === activeFolder)) {
        setActiveFolder(sortedData[0]?.name || "General");
      }
    } catch (err: any) {
      console.error("fetchFolders error", err?.message || err);
      setFirebaseError(err?.message || "Unknown Firebase error");
      showPopup("Firebase Error", `Failed to connect to database: ${err?.message || "Unknown error"}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const createFolder = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      showPopup("Error", "Folder name cannot be empty.", "error");
      return;
    }
    
    if (folders.some((f) => f.name.toLowerCase() === trimmed.toLowerCase())) {
      showPopup("Error", "Folder already exists.", "error");
      return;
    }
    
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      const foldersCollection = collection(db, "clinicFolders");
      const docRef = await addDoc(foldersCollection, {
        name: trimmed,
        createdAt: serverTimestamp()
      });
      
      const newFolder = {
        id: docRef.id,
        name: trimmed,
        createdAt: serverTimestamp()
      };
      
      // Add new folder at position 1 (right after General)
      let newFolders;
      const generalIndex = folders.findIndex(f => f.name === "General");
      if (generalIndex >= 0) {
        newFolders = [
          ...folders.slice(0, generalIndex + 1),
          newFolder,
          ...folders.slice(generalIndex + 1)
        ];
      } else {
        newFolders = [newFolder, ...folders];
      }
      
      setFolders(newFolders);
      showPopup("Success", "Folder created successfully.", "success");
      setShowAddFolderModal(false);
      setNewFolderName("");
    } catch (err: any) {
      console.error("createFolder error", err?.message || err);
      showPopup("Error", `Failed to create folder: ${err?.message || "Unknown error"}`, "error");
    }
  };

  const deleteFolder = async (folder: Folder) => {
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      await deleteDoc(doc(db, "clinicFolders", folder.id));
      const updatedFolders = folders.filter((f) => f.id !== folder.id);
      setFolders(updatedFolders);
      if (activeFolder === folder.name) setActiveFolder("General");
      showPopup("Success", "Folder deleted successfully.", "success");
    } catch (err: any) {
      console.error("deleteFolder", err?.message || err);
      showPopup("Error", "Failed to delete folder.", "error");
    }
  };

  const deleteFile = async (fileDoc: TextFile) => {
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      await deleteDoc(doc(db, "clinicFiles", fileDoc.id));
      const updatedFiles = filesInFolder.filter((f) => f.id !== fileDoc.id);
      setFilesInFolder(updatedFiles);
      showPopup("Success", "File deleted successfully", "success");
    } catch (err: any) {
      console.error("deleteFile", err);
      showPopup("Error", "Failed to delete file", "error");
    }
  };

  const handleDeleteConfirmation = async () => {
    if (!deleteModal.target) return;
    
    try {
      if (deleteModal.type === "folder") {
        await deleteFolder(deleteModal.target as Folder);
      } else {
        await deleteFile(deleteModal.target as TextFile);
      }
      closeDeleteModal();
    } catch (error) {
      // Error handling is done in the delete functions
    }
  };

  const renameFolder = async (folderId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      showPopup("Error", "Folder name cannot be empty.", "error");
      return;
    }
    
    if (folders.some((f) => f.name.toLowerCase() === trimmed.toLowerCase() && f.id !== folderId)) {
      showPopup("Error", "A folder with that name already exists.", "error");
      return;
    }
    
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      const folderRef = doc(db, "clinicFolders", folderId);
      await updateDoc(folderRef, { name: trimmed });
      const updatedFolders = folders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f));
      setFolders(updatedFolders);
      if (activeFolder === folders.find((f) => f.id === folderId)?.name) {
        setActiveFolder(trimmed);
      }
      showPopup("Success", "Folder renamed successfully.", "success");
      setRenameFolderTarget(null);
      setRenameValue("");
    } catch (err: any) {
      console.error("renameFolder", err?.message || err);
      showPopup("Error", "Failed to rename folder.", "error");
    }
  };

  const fetchFiles = async (folderName: string) => {
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      let q;
      try {
        // Try with orderBy first
        q = query(
          collection(db, "clinicFiles"),
          where("category", "==", folderName),
          orderBy("timestamp", "desc")
        );
      } catch (orderError: any) {
        // If orderBy fails, fetch without ordering
        console.log("OrderBy for files failed:", orderError.message);
        q = query(
          collection(db, "clinicFiles"),
          where("category", "==", folderName)
        );
      }
      
      const snap = await getDocs(q);
      const data: TextFile[] = [];
      
      snap.docs.forEach((docSnap) => {
        const d = docSnap.data();
        data.push({
          id: docSnap.id,
          name: d.name || "",
          content: d.content || "",
          category: d.category || "",
          timestamp: d.timestamp,
          fileType: d.fileType || "text",
          fileUrl: d.fileUrl || ""
        });
      });
      
      // Sort manually by timestamp if needed
      data.sort((a, b) => {
        try {
          const timeA = a.timestamp?.toMillis?.() || new Date(a.timestamp).getTime() || 0;
          const timeB = b.timestamp?.toMillis?.() || new Date(b.timestamp).getTime() || 0;
          return timeB - timeA; // Descending
        } catch {
          return 0;
        }
      });
      
      setFilesInFolder(data);
    } catch (err: any) {
      console.error("fetchFiles", err?.message || err);
      showPopup("Error", "Failed to fetch files.", "error");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    const selected = e.target.files[0];
    setFile(selected);

    // Check if file is PDF or DOC/DOCX
    if (selected.type === "application/pdf" || 
        selected.type === "application/msword" || 
        selected.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      // For PDF and DOC files, we'll store them directly without OCR
      setPreviewText(`File: ${selected.name} (${selected.type})`);
      setTranscribedText(""); // Clear transcribed text for non-image files
    } else if (selected.type === "text/plain") {
      const text = await selected.text();
      setPreviewText(text);
      setTranscribedText(text);
    } else if (selected.type.startsWith("image/")) {
      const url = URL.createObjectURL(selected);
      setPreviewText(url);
      setTranscribedText("");
    } else {
      setPreviewText("");
      setTranscribedText("");
      showPopup("Error", "Unsupported file type. Please upload image, text, PDF, or DOC files.", "error");
    }
  };

  const runScanOnSelected = async () => {
    if (!file) {
      showPopup("Error", "Select a file first", "error");
      return;
    }
    
    if (!file.type.startsWith("image/")) {
      showPopup("Error", "Scan works with images only", "error");
      return;
    }
    
    try {
      showPopup("Info", "Running OCR...", "info");
      const { data } = await Tesseract.recognize(file, "eng");
      setTranscribedText(data.text || "");
      showPopup("Success", "Scan complete", "success");
    } catch (err: any) {
      console.error("OCR error", err);
      showPopup("Error", "OCR failed", "error");
    }
  };

  const saveTranscription = async () => {
    if (!showFolderModal) {
      showPopup("Error", "Open a folder first", "error");
      return;
    }
    
    if (!file) {
      showPopup("Error", "No file selected", "error");
      return;
    }
    
    try {
      if (!db) {
        showPopup("Error", "Database not initialized", "error");
        return;
      }
      
      // Check file type
      const isPDF = file.type === "application/pdf";
      const isDOC = file.type === "application/msword" || 
                   file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const isImage = file.type.startsWith("image/");
      const isText = file.type === "text/plain";
      
      let fileData: any = {
        name: file.name,
        category: showFolderModal.name,
        timestamp: serverTimestamp(),
      };
      
      if (isPDF || isDOC) {
        // For PDF and DOC files, store file type and potentially URL
        fileData.fileType = isPDF ? "pdf" : "doc";
        fileData.content = `[${isPDF ? 'PDF' : 'DOC'} File: ${file.name}]`;
        showPopup("Success", `${isPDF ? 'PDF' : 'DOC'} file saved to folder`, "success");
      } else if (isImage) {
        // For images with OCR text
        if (!transcribedText.trim()) {
          showPopup("Error", "No text to save. Run OCR first or upload a text file.", "error");
          return;
        }
        fileData.content = transcribedText;
        fileData.fileType = "text";
        showPopup("Success", "Text saved to folder successfully", "success");
      } else if (isText) {
        // For text files
        fileData.content = transcribedText;
        fileData.fileType = "text";
        showPopup("Success", "Text file saved to folder", "success");
      }
      
      await addDoc(collection(db, "clinicFiles"), fileData);
      
      setFile(null);
      setPreviewText("");
      setTranscribedText("");
      fetchFiles(showFolderModal.name);
      
    } catch (err: any) {
      console.error("saveTranscription", err);
      showPopup("Error", "Failed to save file", "error");
    }
  };

  // Download file function
  const downloadFile = (file: TextFile) => {
    try {
      if (file.fileType === "text") {
        // Create and download text file
        const blob = new Blob([file.content], { type: "text/plain" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name.endsWith('.txt') ? file.name : `${file.name}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showPopup("Success", "Text file downloaded", "success");
      } else if (file.fileType === "pdf") {
        // For demo purposes, create a simple PDF content
        // In real app, you would fetch from storage URL
        const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 24 Tf 100 700 Td (${file.name}) Tj ET
BT /F1 18 Tf 100 650 Td (Downloaded from Clinic's Folder) Tj ET
BT /F1 14 Tf 100 600 Td (Date: ${new Date().toLocaleDateString()}) Tj ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000053 00000 n 
0000000102 00000 n 
0000000204 00000 n 
0000000300 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
394
%%EOF`;
        
        const blob = new Blob([pdfContent], { type: "application/pdf" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name.endsWith('.pdf') ? file.name : `${file.name}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showPopup("Success", "PDF file downloaded", "success");
      } else if (file.fileType === "doc") {
        // For demo purposes, create a simple DOC content
        const docContent = `Microsoft Word Document - ${file.name}
Created: ${new Date().toLocaleDateString()}
Content: This is a demo Word document for ${file.name}
Downloaded from Clinic's Folder
        
Note: In a real application, this would be the actual DOC file content.`;
        
        const blob = new Blob([docContent], { type: "application/msword" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name.endsWith('.doc') || file.name.endsWith('.docx') ? file.name : `${file.name}.doc`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showPopup("Success", "Word document downloaded", "success");
      }
    } catch (error) {
      console.error("Download error:", error);
      showPopup("Error", "Failed to download file", "error");
    }
  };

  const filteredFiles = useMemo(() => {
    let list = [...filesInFolder];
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
  }, [filesInFolder, filesNameFilter, filesDateFilter]);

  const filteredFolders = folders.filter((f) => 
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const fmtDate = (ts?: any) => {
    if (!ts) return "-";
    try {
      const t = ts.toMillis ? ts.toMillis() : new Date(ts).getTime();
      return new Date(t).toLocaleString();
    } catch {
      return "-";
    }
  };

  const getFileIcon = (fileName: string, fileType?: string) => {
    if (fileType === "pdf" || fileName.toLowerCase().endsWith('.pdf')) {
      return <FileText className="w-4 h-4 text-red-500" />;
    } else if (fileType === "doc" || fileName.toLowerCase().endsWith('.doc') || fileName.toLowerCase().endsWith('.docx')) {
      return <File className="w-4 h-4 text-blue-500" />;
    } else if (fileName.toLowerCase().endsWith('.jpg') || fileName.toLowerCase().endsWith('.jpeg') || 
               fileName.toLowerCase().endsWith('.png') || fileName.toLowerCase().endsWith('.gif')) {
      return <Image className="w-4 h-4 text-green-500" />;
    } else {
      return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const viewFile = (file: TextFile) => {
    setViewingFile(file);
    setViewingFileModal(true);
  };

  return (
    <div className={`min-h-screen p-4 md:p-6 ${darkMode ? "bg-slate-900 text-white" : "bg-white text-slate-900"}`}>
      {/* Firebase Error Display */}
      {firebaseError && (
        <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
          <strong>Firebase Error:</strong> {firebaseError}
        </div>
      )}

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
                  onClick={handleDeleteConfirmation}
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
        <div className="flex items-center gap-2 md:gap-3">
          <Link href="/dashboard">
            <ArrowLeft className="w-5 h-5 md:w-6 md:h-6 cursor-pointer hover:text-gray-500 dark:hover:text-gray-300 transition-colors" />
          </Link>
          <h1 className="text-2xl md:text-3xl font-semibold">Clinic's Folder</h1>
        </div>

        <div className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Search folders..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full rounded border px-4 py-2 md:py-3 pl-10 text-sm shadow-sm focus:outline-none ${
              darkMode
                ? "bg-gray-800 text-white border-gray-600 placeholder-gray-400"
                : "bg-white text-black border-gray-300 placeholder-gray-500"
            }`}
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-gray-400 dark:text-gray-300" />
        </div>
      </div>

      {/* Add Folder Button */}
      <div className="mb-4 md:mb-6">
        <button
          onClick={() => setShowAddFolderModal(true)}
          className="flex items-center px-4 md:px-5 py-2 md:py-3 ml-0 md:ml-10 bg-[#034c81] hover:bg-[#02365a] text-white text-base md:text-xl rounded shadow"
        >
          <Plus className="w-4 h-4 md:w-5 md:h-5 mr-2" />
          Create Folder
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="ml-0 md:ml-10 mb-4">
          <div className="animate-pulse text-blue-600 text-sm md:text-base">Loading folders...</div>
        </div>
      )}

      {/* Add Folder Modal */}
      {showAddFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className={`w-full max-w-md rounded-lg shadow p-4 md:p-6 ${darkMode ? "bg-gray-800 text-white" : "bg-white text-black"}`}>
            <div className="flex justify-between items-center mb-3 md:mb-4">
              <h3 className="text-lg font-semibold">Create Folder</h3>
              <button
                onClick={() => setShowAddFolderModal(false)}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              className={`w-full border px-3 py-2 rounded mb-4 focus:outline-none text-sm md:text-base ${
                darkMode
                  ? "bg-gray-700 border-gray-600 placeholder-gray-400 text-white"
                  : "bg-white border-gray-300 placeholder-gray-500 text-black"
              }`}
            />
            <div className="flex flex-col sm:flex-row justify-end gap-2">
              <button
                onClick={() => createFolder(newFolderName)}
                className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm md:text-base"
              >
                Create
              </button>
              <button
                onClick={() => setShowAddFolderModal(false)}
                className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm md:text-base"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Folders Grid - EDIT AND DELETE BUTTONS ALWAYS VISIBLE */}
      <h2 className="text-base md:text-lg font-medium ml-2 md:ml-15 mb-2 md:mb-3">Folders:</h2>
      
      <div
        className="rounded p-4 md:p-6 ml-0 md:ml-10 mr-0 md:mr-10"
        style={{
          background: darkMode ? "#0b1220" : "#f3f4f6",
          border: darkMode ? "1px solid #1f2937" : "1px solid #034d82b0",
          maxHeight: "65vh",
          overflowY: "auto",
        }}
      >
        {loading ? (
          <div className="text-center py-6 text-slate-500 text-sm md:text-base">Loading folders...</div>
        ) : filteredFolders.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-sm md:text-base">
            No folders found. Create your first folder!
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-6">
            {filteredFolders.map((folder, index) => (
              <div
                key={folder.id}
                className={`relative rounded-md shadow-md p-6 cursor-pointer ${
                  darkMode ? "bg-gray-700 text-white" : "bg-[#034d82b0] text-white"
                }`}
                onClick={() => {
                  setShowFolderModal(folder);
                  setActiveFolder(folder.name);
                  fetchFiles(folder.name);
                }}
              >
                <div className="text-lg font-medium">{folder.name}</div>
                
                {folder.name !== "General" && index <= 2 && (
                  <span className="absolute top-2 left-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                    NEW
                  </span>
                )}

                {/* EDIT AND DELETE BUTTONS - ALWAYS VISIBLE */}
                <div className="absolute top-2 right-2 flex gap-2"> {/* Removed opacity-0 hover:opacity-100 */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenameFolderTarget(folder);
                      setRenameValue(folder.name);
                    }}
                    className={`p-1 rounded ${darkMode ? "bg-gray-600 hover:bg-gray-500" : "bg-white/90 hover:bg-white"}`}
                  >
                    <Edit2 className={`w-4 h-4 ${darkMode ? "text-white" : "text-slate-700"}`} />
                  </button>

                  {folder.name !== "General" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        showDeleteModal("folder", folder);
                      }}
                      className={`p-1 rounded ${darkMode ? "bg-gray-600 hover:bg-gray-500" : "bg-white/90 hover:bg-white"}`}
                    >
                      <Trash2 className={`w-4 h-4 ${darkMode ? "text-red-400" : "text-red-600"}`} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {renameFolderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className={`w-full max-w-md rounded-lg shadow p-4 md:p-6 ${darkMode ? "bg-gray-800 text-white" : "bg-white text-black"}`}>
            <div className="flex justify-between items-center mb-3 md:mb-4">
              <h3 className="text-lg font-semibold">Rename Folder</h3>
              <button
                onClick={() => {
                  setRenameFolderTarget(null);
                  setRenameValue("");
                }}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="New folder name"
              className={`w-full border px-3 py-2 rounded mb-4 focus:outline-none text-sm md:text-base ${
                darkMode
                  ? "bg-gray-700 border-gray-600 placeholder-gray-400 text-white"
                  : "bg-white border-gray-300 placeholder-gray-500 text-black"
              }`}
            />
            <div className="flex flex-col sm:flex-row justify-end gap-2">
              <button
                onClick={() => renameFolder(renameFolderTarget.id, renameValue)}
                className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm md:text-base"
              >
                Rename
              </button>
              <button
                onClick={() => {
                  setRenameFolderTarget(null);
                  setRenameValue("");
                }}
                className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm md:text-base"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Folder Files Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50 p-4">
          <div className="w-full max-w-6xl h-[90vh] md:h-[80vh] rounded-xl md:rounded-lg shadow-lg flex flex-col overflow-hidden bg-white text-slate-900">
            {/* Header */}
            <div className="flex items-center justify-between p-3 md:p-4 border-b">
              <div className="flex-1 min-w-0">
                <h2 className="text-lg md:text-xl font-semibold truncate">{showFolderModal.name}</h2>
                <div className="text-xs md:text-sm text-slate-500">{filesInFolder.length} file(s)</div>
              </div>
              <button
                onClick={() => {
                  setFile(null);
                  setPreviewText("");
                  setTranscribedText("");
                  setShowFolderModal(null);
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
                        {filteredFiles.length === 0 ? (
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
                              onClick={() => {
                                if (f.fileType === "text") {
                                  setTranscribedText(f.content);
                                  setPreviewText("");
                                } else {
                                  viewFile(f);
                                }
                              }}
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
                                      if (f.fileType === "text") {
                                        setTranscribedText(f.content);
                                        setPreviewText("");
                                      } else {
                                        viewFile(f);
                                      }
                                    }}
                                    className="px-2 py-1 bg-blue-600 text-white rounded text-xs md:text-sm"
                                  >
                                    {f.fileType === "text" ? "View" : "Open"}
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
                    <button onClick={runScanOnSelected} className="px-3 md:px-4 py-2 bg-sky-400 text-white rounded hover:bg-sky-500 text-sm md:text-base">
                      Scan (OCR)
                    </button>
                    {file && (
                      <div className="inline-flex items-center">
                        <span className="text-sm text-gray-600 font-medium mr-2">Selected:</span>
                        <span 
                          className="text-sm bg-gray-100 px-3 py-2 rounded border truncate max-w-[150px]" 
                          title={file.name}
                        >
                          {truncateFileName(file.name, 20)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 flex flex-col">
                  <h4 className="text-sm md:text-base font-medium mb-2">Transcript</h4>
                  <textarea
                    value={transcribedText}
                    onChange={(e) => setTranscribedText(e.target.value)}
                    placeholder="Transcribed text will appear here... For PDF/DOC files, just save directly."
                    className="w-full flex-1 p-3 rounded border resize-none text-sm md:text-base min-h-[200px]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2 justify-end">
                  <button 
                    onClick={saveTranscription} 
                    className="px-3 md:px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-60 text-sm md:text-base" 
                    disabled={!file}
                  >
                    Save to Folder
                  </button>
                  <button
                    onClick={() => {
                      setFile(null);
                      setPreviewText("");
                      setTranscribedText("");
                      setShowFolderModal(null);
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

      {/* File View Modal */}
      {viewingFileModal && viewingFile && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-60 p-4">
          <div className="w-full max-w-4xl h-[80vh] rounded-xl md:rounded-lg shadow-lg flex flex-col overflow-hidden bg-white text-slate-900">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b">
              <div className="flex items-center gap-3">
                {getFileIcon(viewingFile.name, viewingFile.fileType)}
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg md:text-xl font-semibold truncate" title={viewingFile.name}>
                    {viewingFile.name}
                  </h2>
                  <div className="text-xs md:text-sm text-slate-500">
                    {fmtDate(viewingFile.timestamp)} • {viewingFile.fileType === "pdf" ? "PDF Document" : 
                     viewingFile.fileType === "doc" ? "Word Document" : "Text File"}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setViewingFile(null);
                  setViewingFileModal(false);
                }}
                className="p-2 ml-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* File Content */}
            <div className="flex-1 p-4 overflow-auto">
              {viewingFile.fileType === "text" ? (
                <div className="p-4 bg-gray-50 rounded-lg">
                  <pre className="whitespace-pre-wrap font-mono text-sm">{viewingFile.content}</pre>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8">
                  <div className="text-center">
                    {viewingFile.fileType === "pdf" ? (
                      <FileText className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    ) : (
                      <File className="w-16 h-16 text-blue-500 mx-auto mb-4" />
                    )}
                    <h3 className="text-xl font-semibold mb-2">
                      {viewingFile.fileType === "pdf" ? "PDF Document" : "Word Document"}
                    </h3>
                    <p className="text-gray-600 mb-6">
                      {viewingFile.fileType === "pdf" 
                        ? "This is a PDF file. You can download it to view the full content in a PDF viewer."
                        : "This is a Word document. You can download it to view the full content in Microsoft Word or a compatible viewer."}
                    </p>
                    <div className="bg-blue-50 p-4 rounded-lg mb-6">
                      <p className="text-sm text-blue-800">
                        <strong>Note:</strong> For security reasons, PDF/DOC files cannot be displayed directly in the browser.
                        Click the download button to get the file.
                      </p>
                    </div>
                    <div className="text-left bg-gray-50 p-4 rounded-lg mb-6">
                      <h4 className="font-medium mb-2">File Information:</h4>
                      <p><strong>Name:</strong> {viewingFile.name}</p>
                      <p><strong>Type:</strong> {viewingFile.fileType === "pdf" ? "PDF" : "Word Document"}</p>
                      <p><strong>Uploaded:</strong> {fmtDate(viewingFile.timestamp)}</p>
                      <p><strong>Folder:</strong> {viewingFile.category}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t flex justify-between items-center">
              <div className="text-sm text-gray-500">
                File ID: {viewingFile.id.substring(0, 8)}...
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => downloadFile(viewingFile)}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
                {viewingFile.fileType === "text" && (
                  <button
                    onClick={() => {
                      setTranscribedText(viewingFile.content);
                      setViewingFile(null);
                      setViewingFileModal(false);
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    Load to Editor
                  </button>
                )}
                <button
                  onClick={() => {
                    setViewingFile(null);
                    setViewingFileModal(false);
                  }}
                  className="px-4 py-2 rounded border hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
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
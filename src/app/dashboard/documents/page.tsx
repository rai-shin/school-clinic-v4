"use client";

import { useState, useEffect } from "react";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Document {
  id: string;
  name: string;
  url: string;
  uploadedBy: string;
  uploadedAt: any;
  ocrText: string;
}

export default function DocumentsStorage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [filteredDocs, setFilteredDocs] = useState<Document[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("darkMode");
    if (stored) setDarkMode(JSON.parse(stored));
  }, []);

  useEffect(() => {
    const fetchDocuments = async () => {
      const q = query(collection(db, "clinic_docs"), orderBy("uploadedAt", "desc"));
      const snapshot = await getDocs(q);
      const docs: Document[] = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Document));
      setDocuments(docs);
      setFilteredDocs(docs);
    };
    fetchDocuments();
  }, []);

  // Filter documents by search term
  useEffect(() => {
    const term = searchTerm.toLowerCase();
    const filtered = documents.filter(
      (doc) =>
        doc.name.toLowerCase().includes(term) || doc.ocrText?.toLowerCase().includes(term)
    );
    setFilteredDocs(filtered);
  }, [searchTerm, documents]);

  return (
    <div className={darkMode ? "min-h-screen p-6 bg-gray-900 text-white" : "min-h-screen p-6 bg-gray-100 text-black"}>
      <h1 className="text-2xl font-bold mb-4">All Clinic Documents</h1>

      {/* Search bar */}
      <input
        type="text"
        placeholder="Search by file name or OCR text..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="w-full mb-6 p-3 rounded border border-gray-400 dark:border-gray-600 text-black dark:text-white bg-white dark:bg-gray-800"
      />

      {filteredDocs.length === 0 && <p>No documents found.</p>}

      {filteredDocs.map((doc) => (
        <div
          key={doc.id}
          className={darkMode ? "mb-4 p-4 rounded shadow bg-gray-800" : "mb-4 p-4 rounded shadow bg-white"}
        >
          <h2 className="font-bold text-lg">{doc.name}</h2>
          <p className="text-sm mb-1">Uploaded By: {doc.uploadedBy}</p>
          <p className="text-sm mb-2">
            Uploaded At: {doc.uploadedAt?.toDate ? doc.uploadedAt.toDate().toLocaleString() : "-"}
          </p>

          <a
            href={doc.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 underline mb-2 inline-block"
          >
            Download File
          </a>

          <div className="mt-2 p-2 bg-gray-200 dark:bg-gray-700 rounded max-h-64 overflow-auto whitespace-pre-wrap">
            {doc.ocrText || "(No OCR text)"}
          </div>

          {doc.url &&
            (doc.name.endsWith(".png") || doc.name.endsWith(".jpg") || doc.name.endsWith(".jpeg")) && (
              <img src={doc.url} className="mt-2 max-h-64 rounded shadow" alt={doc.name} />
            )}
        </div>
      ))}
    </div>
  );
}

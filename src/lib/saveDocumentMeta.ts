// src/lib/saveDocumentMeta.ts
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db, auth } from "./firebase";

/**
 * Save uploaded document metadata to Firestore
 * @param url - Firebase Storage URL of the uploaded file
 * @param fileName - Name of the uploaded file
 * @param ocrText - Extracted text from OCR (optional)
 */
export async function saveDocumentMeta(
  url: string,
  fileName: string,
  ocrText: string = ""
) {
  if (!auth.currentUser) throw new Error("Not logged in");

  await addDoc(collection(db, "clinic_docs"), {
    url,
    name: fileName,
    ocrText, // store OCR result
    uploadedBy: auth.currentUser.uid,
    uploadedAt: serverTimestamp(),
  });
}

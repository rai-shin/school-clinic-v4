// src/lib/uploadFile.ts
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "./firebase";

/**
 * Upload a file to Firebase Storage and return its public URL
 */
export async function uploadFile(file: File): Promise<string | null> {
  try {
    const storageRef = ref(storage, `clinic_docs/${Date.now()}_${file.name}`);
    await uploadBytes(storageRef, file);
    const url = await getDownloadURL(storageRef);
    return url;
  } catch (err) {
    console.error("Upload error:", err);
    return null;
  }
}

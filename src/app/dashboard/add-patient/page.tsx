"use client";

import { useState, useEffect } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface PopupState {
  show: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "info";
}

export default function AddPatient() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    department: "",
    year: "",
    bloc: "",
    gender: "",
  });

  const [loading, setLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [showModal, setShowModal] = useState(false);
  
  // Popup state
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

  // Format department input
  const formatDepartment = (input: string): string => {
    const dept = input.trim().toUpperCase();
    
    // Map common variations to standardized format
    if (dept.includes("BSIS") || dept.includes("INFORMATION") || dept.includes("INFO")) {
      return "BSIS";
    } else if (dept.includes("BSCRIM") || dept.includes("CRIMINOLOGY") || dept.includes("CRIM")) {
      return "BSCRIM";
    } else if (dept.includes("BSE") || dept.includes("EDUCATION") || dept.includes("EDUC")) {
      return "BSE";
    } else if (dept.includes("BSA") || dept.includes("ACCOUNTANCY") || dept.includes("ACCOUNTING") || dept.includes("ACCOUNT")) {
      return "BSA";
    } else if (dept.includes("BSAIS") || dept.includes("ACCOUNTING INFORMATION") || dept.includes("AIS")) {
      return "BSAIS";
    } else if (dept.includes("BSTM") || dept.includes("TOURISM") || dept.includes("HOSPITALITY") || dept.includes("TOUR")) {
      return "BSTM";
    }
    
    // If exact match to allowed values, return as is
    const allowedDepartments = ["BSIS", "BSCRIM", "BSE", "BSA", "BSAIS", "BSTM"];
    if (allowedDepartments.includes(dept)) {
      return dept;
    }
    
    // Return original if no match
    return input;
  };

  // Format year input
  const formatYear = (input: string): string => {
    const year = input.trim().toLowerCase();
    
    // Map variations to standardized format
    if (year.includes("1") || year.includes("first") || year.includes("1st")) {
      return "1st Year";
    } else if (year.includes("2") || year.includes("second") || year.includes("2nd")) {
      return "2nd Year";
    } else if (year.includes("3") || year.includes("third") || year.includes("3rd")) {
      return "3rd Year";
    } else if (year.includes("4") || year.includes("fourth") || year.includes("4th")) {
      return "4th Year";
    }
    
    // If exact match, return as is
    const allowedYears = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
    if (allowedYears.includes(input)) {
      return input;
    }
    
    // Return original if no match
    return input;
  };

  // Format bloc input
  const formatBloc = (input: string): string => {
    const bloc = input.trim().toLowerCase();
    
    // Extract number from input
    const numberMatch = bloc.match(/\d+/);
    if (numberMatch) {
      const num = numberMatch[0];
      if (["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].includes(num)) {
        return `Bloc ${num}`;
      }
    }
    
    // Check for word variations
    if (bloc.includes("one") || bloc.includes("first")) {
      return "Bloc 1";
    } else if (bloc.includes("two") || bloc.includes("second")) {
      return "Bloc 2";
    } else if (bloc.includes("three") || bloc.includes("third")) {
      return "Bloc 3";
    } else if (bloc.includes("four") || bloc.includes("fourth")) {
      return "Bloc 4";
    } else if (bloc.includes("five") || bloc.includes("fifth")) {
      return "Bloc 5";
    } else if (bloc.includes("six") || bloc.includes("sixth")) {
      return "Bloc 6";
    } else if (bloc.includes("seven") || bloc.includes("seventh")) {
      return "Bloc 7";
    } else if (bloc.includes("eight") || bloc.includes("eighth")) {
      return "Bloc 8";
    } else if (bloc.includes("nine") || bloc.includes("ninth")) {
      return "Bloc 9";
    } else if (bloc.includes("ten") || bloc.includes("tenth")) {
      return "Bloc 10";
    }
    
    // If already in correct format, return as is
    if (input.startsWith("Bloc ")) {
      return input;
    }
    
    // Return original if no match
    return input;
  };

  const handleDepartmentChange = (value: string) => {
    const formatted = formatDepartment(value);
    setForm({ ...form, department: formatted });
  };

  const handleYearChange = (value: string) => {
    const formatted = formatYear(value);
    setForm({ ...form, year: formatted });
  };

  const handleBlocChange = (value: string) => {
    const formatted = formatBloc(value);
    setForm({ ...form, bloc: formatted });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Apply final formatting before submission
    const formattedForm = {
      ...form,
      department: formatDepartment(form.department),
      year: formatYear(form.year),
      bloc: formatBloc(form.bloc)
    };
    
    setForm(formattedForm);
    
    // Validation
    if (!formattedForm.name.trim()) {
      showPopup("Missing Information", "Please enter patient name", "error");
      return;
    }
    
    if (!formattedForm.department.trim()) {
      showPopup("Missing Information", "Please enter department", "error");
      return;
    }
    
    // Validate department format
    const allowedDepartments = ["BSIS", "BSCRIM", "BSE", "BSA", "BSAIS", "BSTM"];
    if (!allowedDepartments.includes(formattedForm.department)) {
      showPopup(
        "Invalid Department", 
        "Please enter a valid department: BSIS, BSCRIM, BSE, BSA, BSAIS, or BSTM", 
        "error"
      );
      return;
    }
    
    if (!formattedForm.year.trim()) {
      showPopup("Missing Information", "Please enter year", "error");
      return;
    }
    
    // Validate year format
    const allowedYears = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
    if (!allowedYears.includes(formattedForm.year)) {
      showPopup(
        "Invalid Year", 
        "Please enter a valid year: 1st Year, 2nd Year, 3rd Year, or 4th Year", 
        "error"
      );
      return;
    }
    
    if (!formattedForm.bloc.trim()) {
      showPopup("Missing Information", "Please enter bloc", "error");
      return;
    }
    
    // Validate bloc format
    if (!formattedForm.bloc.startsWith("Bloc ")) {
      showPopup(
        "Invalid Bloc", 
        "Please enter a valid bloc: Bloc 1, Bloc 2, Bloc 3, etc.", 
        "error"
      );
      return;
    }
    
    if (!formattedForm.gender.trim()) {
      showPopup("Missing Information", "Please select gender", "error");
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      showPopup("Authentication Required", "You must be logged in to add a patient.", "error");
      return;
    }

    setLoading(true);
    try {
      const patientRef = await addDoc(collection(db, "patients"), {
        ...formattedForm,
        createdAt: serverTimestamp(),
        timestamp: serverTimestamp(),
        createdBy: currentUser.uid,
      });

      await addDoc(collection(db, "history"), {
        action: `Added patient: ${formattedForm.name}`,
        patientId: patientRef.id,
        timestamp: serverTimestamp(),
        adminId: currentUser.uid,
      });

      // Show success popup
      showPopup("Success!", "Patient added successfully!", "success");
      
      // Reset form
      setForm({ name: "", department: "", year: "", bloc: "", gender: "" });
      
      // Show navigation modal after a short delay
      setTimeout(() => {
        setShowModal(true);
      }, 1000);
      
    } catch (err: any) {
      console.error(err);
      let errorTitle = "Error";
      let errorMessage = "Failed to add patient. Please try again.";
      
      if (err.code === 'permission-denied') {
        errorMessage = "You don't have permission to add patients.";
      } else if (err.code === 'unavailable') {
        errorMessage = "Network error. Please check your connection.";
      }
      
      showPopup(errorTitle, errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  // Get styles based on popup type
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

  const inputClass = `border px-4 py-3 rounded w-full focus:outline-none focus:ring-2 focus:ring-[#2ca3fa] transition text-sm md:text-base ${
    darkMode
      ? "bg-gray-800 text-white border-[#034c81] placeholder-gray-400"
      : "bg-white text-[#000000ff] border-[#034c81] placeholder-gray-400"
  }`;

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 md:p-6 ${
        darkMode ? "bg-gray-900 text-white" : "bg-[#14364eff] text-[#034c81]"
      }`}
    >
      <div
        className={`p-4 md:p-6 rounded-xl md:rounded-2xl shadow-lg w-full max-w-md ${
          darkMode ? "bg-gray-800" : "bg-blue-50 md:bg-blue-100"
        }`}
      >
        <div className="flex items-center gap-2 mb-4 md:mb-6">
          <Link href="/dashboard">
            <ArrowLeft
              className={`w-5 h-5 cursor-pointer transition ${
                darkMode ? "text-white hover:text-gray-300" : "text-[#034c81] hover:text-[#2ca3fa]"
              }`}
            />
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold">Add Patient</h1>
        </div>

        <form className="flex flex-col gap-3 md:gap-4" onSubmit={handleSubmit}>
          <input
            placeholder="Patient Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputClass}
            required
          />
          
          <input
            placeholder="Department"
            value={form.department}
            onChange={(e) => handleDepartmentChange(e.target.value)}
            className={inputClass}
            required
          />
          
          <input
            placeholder="Year"
            value={form.year}
            onChange={(e) => handleYearChange(e.target.value)}
            className={inputClass}
            required
          />
          
          <input
            placeholder="Bloc"
            value={form.bloc}
            onChange={(e) => handleBlocChange(e.target.value)}
            className={inputClass}
            required
          />
          
          <select
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
            className={inputClass}
            required
          >
            <option value="" disabled>
              Select Gender
            </option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>

          <div className="flex flex-col items-center mt-2 md:mt-4">
            <span
              className={`text-sm mb-1 ${
                darkMode ? "text-gray-400" : "text-[#034c81]"
              }`}
            >
              or
            </span>

            <Link
              href="/dashboard/add-patient-ocr"
              className={`text-base md:text-lg font-bold transition hover:underline ${
                darkMode ? "text-gray-400 hover:text-yellow-500" : "text-[#2ca3fa] hover:text-[#034c81]"
              }`}
            >
              Scan / OCR
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`text-lg md:text-xl px-4 py-3 md:py-4 rounded-lg transition font-semibold w-full max-w-xs md:max-w-sm mt-4 md:mt-6 mx-auto block ${
              darkMode
                ? "bg-gray-700 text-white hover:bg-gray-600 disabled:bg-gray-800" 
                : "bg-blue-200 md:bg-blue-300 text-black hover:bg-[#034c81] hover:text-white disabled:bg-blue-200"
            } ${loading ? "opacity-70 cursor-not-allowed" : ""}`}
          >
            {loading ? "Saving..." : "Save Patient"}
          </button>
        </form>
      </div>

      {/* Success/Error Popup */}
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
              className="text-sm mb-4 md:mb-6 text-center"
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

      {/* Navigation Modal */}
      {showModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 p-4">
          <div
            className={`p-4 md:p-6 rounded-xl shadow w-full max-w-sm text-center ${
              darkMode ? "bg-gray-700 text-white" : "bg-white text-[#034c81]"
            }`}
          >
            <h2 className="text-lg md:text-xl font-bold mb-4">Do you want to view the Patient list?</h2>
            <div className="flex flex-col sm:flex-row justify-end gap-3 sm:gap-4">
              <button
                onClick={() => {
                  setShowModal(false);
                  router.push("/dashboard");
                }}
                style={{ background: "#034c81", color: "#ffffff" }}
                className="px-4 py-2 rounded-lg hover:opacity-90 transition text-sm md:text-base"
              >
                No, go to Dashboard
              </button>
              <button
                onClick={() => {
                  setShowModal(false);
                  router.push("/dashboard/patients");
                }}
                style={{ background: "#2ca3fa", color: "#ffffff" }}
                className="px-4 py-2 rounded-lg hover:opacity-90 transition text-sm md:text-base"
              >
                Yes, view Patients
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
      `}</style>
    </div>
  );
}
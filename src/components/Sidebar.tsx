"use client";

import Link from "next/link";

export default function Sidebar() {
  return (
    <aside className="w-64 bg-white border-r h-screen p-4 flex flex-col">
      <h2 className="text-xl font-bold mb-6">Dashboard</h2>
      <nav className="flex flex-col gap-2">
        <Link href="/dashboard" className="hover:text-blue-500">
          Home
        </Link>
        <Link href="/dashboard/add-patient" className="hover:text-blue-500">
          Add Patient
        </Link>
        <Link href="/dashboard/patients" className="hover:text-blue-500">
          Patients
        </Link>
        <Link href="/dashboard/upload-docs" className="hover:text-blue-500">
          Upload Docs
        </Link>
        <Link href="/dashboard/history" className="hover:text-blue-500">
          History
        </Link>
        <Link href="/dashboard/analytics" className="hover:text-blue-500">
          Analytics
        </Link>
        <Link href="/dashboard/settings" className="hover:text-blue-500">
          Settings
        </Link>
      </nav>
    </aside>
  );
}

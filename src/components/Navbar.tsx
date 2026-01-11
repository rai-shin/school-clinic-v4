"use client";

import DarkModeToggle from "./DarkModeToggle";

export default function Navbar() {
  return (
    <header className="bg-white border-b p-4 flex justify-between items-center">
      <h1 className="text-xl font-bold">School Clinic Dashboard</h1>
      <div className="flex items-center gap-4">
        <DarkModeToggle />
      </div>
    </header>
  );
}

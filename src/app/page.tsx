import { redirect } from "next/navigation";

export default function Home() {
  // Redirect landing page to login
  redirect("/auth/login");
}

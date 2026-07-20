"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getUserInfo, logout } from "../app/api";

export default function Navbar() {
  const pathname = usePathname();
  const [role, setRole] = useState("participant");

  useEffect(() => {
    const user = getUserInfo();
    if (user && user.role) {
      setRole(user.role);
    }
  }, []);

  return (
    <nav className="bottom-nav">
      <Link href="/dashboard" className={`nav-item ${pathname === "/dashboard" ? "active" : ""}`}>
        <span className="nav-icon">👤</span>
        <span>Passaporte</span>
      </Link>
      
      <Link href="/schedule" className={`nav-item ${pathname === "/schedule" ? "active" : ""}`}>
        <span className="nav-icon">📅</span>
        <span>Programação</span>
      </Link>
      
      <Link href="/leaderboard" className={`nav-item ${pathname === "/leaderboard" ? "active" : ""}`}>
        <span className="nav-icon">🏆</span>
        <span>Ranking</span>
      </Link>

      {(role === "admin" || role === "staff") && (
        <Link href="/admin" className={`nav-item ${pathname === "/admin" ? "active" : ""}`}>
          <span className="nav-icon">⚙️</span>
          <span>Admin</span>
        </Link>
      )}

      <button onClick={logout} className="nav-item" style={{ background: "none", border: "none", cursor: "pointer" }}>
        <span className="nav-icon">🚪</span>
        <span>Sair</span>
      </button>
    </nav>
  );
}

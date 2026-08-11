"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, getUserInfo, getAuthToken } from "../api";
import Navbar from "../../components/Navbar";

export default function Leaderboard() {
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [projectorMode, setProjectorMode] = useState(false);

  const fetchLeaderboard = async () => {
    try {
      const data = await apiRequest("/leaderboard");
      setLeaderboard(data);
    } catch (err) {
      console.error("Failed to load leaderboard", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!getAuthToken()) {
      router.push("/");
      return;
    }
    
    setCurrentUser(getUserInfo());
    fetchLeaderboard();
    
    // Auto-update rankings every 15 seconds
    const interval = setInterval(fetchLeaderboard, 15000);
    return () => clearInterval(interval);
  }, []);

  const getRankBadge = (rank) => {
    switch (rank) {
      case 1: return "🥇";
      case 2: return "🥈";
      case 3: return "🥉";
      default: return `#${rank}`;
    }
  };

  if (projectorMode) {
    return (
      <div style={{
        background: "#030712",
        minHeight: "100vh",
        color: "#fff",
        padding: "40px 20px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center"
      }}>
        {/* Projector Header */}
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <p style={{ fontSize: "1.2rem", color: "var(--color-primary)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
            Hub de Inovação Amazoom
          </p>
          <h1 style={{ fontSize: "3.5rem", fontWeight: 800, margin: "10px 0" }} className="gradient-text">
            LEADERBOARD AO VIVO
          </h1>
          <p style={{ fontSize: "1.2rem", color: "var(--color-text-muted)" }}>
            INOVA EXPOFEIRA AMAPÁ 2026
          </p>
        </div>

        {/* Action button to exit */}
        <button 
          onClick={() => setProjectorMode(false)}
          className="btn-secondary"
          style={{ position: "fixed", top: "20px", right: "20px", padding: "10px 16px", zIndex: 10 }}
        >
          ❌ Sair da Projeção
        </button>

        {/* Main projection grid */}
        <div style={{ width: "100%", maxWidth: "900px", display: "flex", flexDirection: "column", gap: "16px" }}>
          {leaderboard.length === 0 ? (
            <p style={{ fontSize: "1.5rem", color: "var(--color-text-muted)", textAlign: "center" }}>Nenhum participante pontuou ainda. Comecem a escanear!</p>
          ) : (
            leaderboard.slice(0, 10).map((user, idx) => {
              const rank = idx + 1;
              return (
                <div 
                  key={user.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "20px 30px",
                    borderRadius: "16px",
                    background: rank === 1 ? "rgba(245, 158, 11, 0.08)" : "rgba(255,255,255,0.03)",
                    border: rank === 1 ? "2px solid #fbbf24" : "1px solid rgba(255,255,255,0.08)",
                    boxShadow: rank === 1 ? "0 0 30px rgba(245, 158, 11, 0.15)" : "none",
                  }}
                >
                  <span style={{ fontSize: "2rem", fontWeight: 800, width: "70px", color: rank <= 3 ? "auto" : "var(--color-text-muted)" }}>
                    {getRankBadge(rank)}
                  </span>
                  
                  <div style={{ flex: 1, textAlign: "left" }}>
                    <p style={{ fontSize: "1.6rem", fontWeight: 700 }}>{user.name}</p>
                    <span style={{ 
                      fontSize: "0.9rem", 
                      fontWeight: 700, 
                      textTransform: "uppercase",
                      color: user.level === "Maker" ? "#a78bfa" : user.level === "Conectado" ? "#22d3ee" : user.level === "Explorador" ? "#34d399" : "#9ca3af"
                    }}>
                      🛡️ {user.level || "Iniciante"}
                    </span>
                  </div>

                  <span style={{ fontSize: "2.2rem", fontWeight: 800, color: "var(--color-primary)" }}>
                    {user.points} <span style={{ fontSize: "1.2rem", color: "var(--color-text-muted)", fontWeight: 500 }}>pts</span>
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div style={{ marginTop: "60px", textAlign: "center" }}>
          <p style={{ fontSize: "1.1rem", color: "var(--color-text-muted)" }}>
            Escaneie o QR Code no final das atividades para subir no ranking!
          </p>
          <p style={{ fontSize: "1rem", fontWeight: 600, color: "#fff", marginTop: "10px" }}>
            Os 3 primeiros colocados na Batalha de Pitch ganham troféu e prêmios em dinheiro (R$ 600, R$ 400, R$ 200)!
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="app-container fade-in">
      
      {/* Event Logo Header */}
      <div style={{ textAlign: "center", margin: "16px 0 24px 0" }}>
        <img src="/logo-inova-expofeira.png" alt="Inova Expofeira Logo" style={{ maxHeight: "60px", width: "auto", display: "inline-block" }} />
      </div>

      {/* Header */}
      <header className="app-header" style={{ marginBottom: "20px" }}>
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: 600 }}>INOVA EXPOFEIRA 2026</p>
          <h2 style={{ fontSize: "1.4rem" }} className="gradient-text">Ranking Geral</h2>
        </div>
        
        <button 
          onClick={() => setProjectorMode(true)}
          className="btn-secondary"
          style={{ padding: "8px 12px", fontSize: "0.8rem" }}
        >
          🖥️ Modo Telão
        </button>
      </header>

      {/* Intro info */}
      <div className="glass-card" style={{ marginBottom: "20px", padding: "14px 18px", textAlign: "center" }}>
        <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
          O ranking atualiza em tempo real. Os participantes com melhor classificação disputarão a final no <strong>Pitch Day de Ideias</strong> em 12/08!
        </p>
      </div>

      {/* Leaderboard list */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "40px" }}>
          <p className="gradient-text" style={{ fontWeight: 600 }}>Carregando Ranking...</p>
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="glass-card" style={{ textAlign: "center", padding: "40px" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
            Nenhum participante pontuou ainda. Seja o primeiro a acumular pontos!
          </p>
        </div>
      ) : (
        <div className="leaderboard-list">
          {leaderboard.map((user, idx) => {
            const rank = idx + 1;
            const isMe = currentUser && currentUser.id === user.id;
            
            return (
              <div 
                key={user.id} 
                className={`leaderboard-item ${rank <= 3 ? "top-3" : ""} ${isMe ? "me" : ""}`}
              >
                {/* Symmetrical indicator for Rank */}
                <div className={`leaderboard-rank rank-${rank}`}>
                  {getRankBadge(rank)}
                </div>
                
                {/* User details */}
                <div className="leaderboard-info" style={{ textAlign: "left" }}>
                  <p className="leaderboard-name">
                    {user.name} {isMe && <span style={{ color: "var(--color-primary)", fontSize: "0.8rem", fontWeight: 700 }}>(Você)</span>}
                  </p>
                  <p className="leaderboard-level">🛡️ Nível: {user.level || "Iniciante"}</p>
                </div>
                
                {/* Score */}
                <div className="leaderboard-points">
                  {user.points} <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 500 }}>pts</span>
                </div>
              </div>
            );
          })}
            </div>
          )}
      </div>

      {/* Bottom Nav */}
      <Navbar />
    </>
  );
}

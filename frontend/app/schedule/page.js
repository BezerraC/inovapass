"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, getAuthToken } from "../api";
import Navbar from "../../components/Navbar";

export default function Schedule() {
  const router = useRouter();
  const [activities, setActivities] = useState([]);
  const [selectedDay, setSelectedDay] = useState("10/08");
  const [loading, setLoading] = useState(true);

  const fetchActivities = async () => {
    try {
      const data = await apiRequest("/activities");
      setActivities(data);
    } catch (err) {
      console.error("Failed to load activities", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!getAuthToken()) {
      router.push("/");
      return;
    }
    fetchActivities();
  }, []);

  const days = [
    { key: "10/08", label: "Seg, 10/08" },
    { key: "11/08", label: "Ter, 11/08" },
    { key: "12/08", label: "Qua, 12/08" }
  ];

  const filteredActivities = activities.filter(act => act.day === selectedDay);

  const getActivityTypeBadgeStyle = (type) => {
    switch (type) {
      case "talk": return { color: "#06b6d4", background: "rgba(6, 182, 212, 0.1)", border: "1px solid rgba(6, 182, 212, 0.2)" };
      case "oficina": return { color: "#10b981", background: "rgba(16, 185, 129, 0.1)", border: "1px solid rgba(16, 185, 129, 0.2)" };
      case "workshop": return { color: "#a78bfa", background: "rgba(167, 139, 250, 0.1)", border: "1px solid rgba(167, 139, 250, 0.2)" };
      case "mentoria": return { color: "#fbbf24", background: "rgba(245, 158, 11, 0.1)", border: "1px solid rgba(245, 158, 11, 0.2)" };
      case "pitch": return { color: "#ef4444", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)" };
      default: return { color: "#9ca3af", background: "rgba(156, 163, 175, 0.1)", border: "1px solid rgba(156, 163, 175, 0.2)" };
    }
  };

  const translateType = (type) => {
    switch (type) {
      case "talk": return "Talk";
      case "oficina": return "Oficina";
      case "workshop": return "Workshop";
      case "mentoria": return "Mentoria";
      case "pitch": return "Pitch Day";
      default: return "Evento";
    }
  };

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
          <h2 style={{ fontSize: "1.4rem" }} className="gradient-text">Programação Oficial</h2>
        </div>
      </header>

      {/* Days Tabs Bar */}
      <div className="schedule-days">
        {days.map(day => (
          <div
            key={day.key}
            className={`day-tab ${selectedDay === day.key ? "active" : ""}`}
            onClick={() => setSelectedDay(day.key)}
          >
            {day.label}
          </div>
        ))}
      </div>

      {/* Activities list */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "40px" }}>
          <p className="gradient-text" style={{ fontWeight: 600 }}>Carregando Atividades...</p>
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="glass-card" style={{ textAlign: "center", padding: "40px" }}>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
            Não há atividades programadas para este dia.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {filteredActivities.map((act) => {
            const badgeStyle = getActivityTypeBadgeStyle(act.type);
            return (
              <div key={act.id} className="glass-card" style={{ padding: "18px", borderLeft: act.checked_in ? "4px solid var(--color-primary)" : "1px solid var(--border-light)" }}>
                
                {/* Meta Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <span style={{ 
                      fontSize: "0.7rem", 
                      fontWeight: 700, 
                      textTransform: "uppercase", 
                      padding: "2px 8px", 
                      borderRadius: "6px",
                      ...badgeStyle
                    }}>
                      {translateType(act.type)}
                    </span>
                    <span style={{ 
                      fontSize: "0.7rem", 
                      fontWeight: 600, 
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "var(--color-text-muted)",
                      padding: "2px 8px", 
                      borderRadius: "6px"
                    }}>
                      {act.room}
                    </span>
                  </div>
                  
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-accent)" }}>
                    {act.points} Pontos
                  </span>
                </div>

                {/* Title */}
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "8px", textAlign: "left" }}>
                  {act.title}
                </h3>

                {/* Facilitator & Details */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                  <div style={{ textAlign: "left" }}>
                    {act.presenter && <p>Facilitador: <strong>{act.presenter}</strong></p>}
                    <p>Horário: <strong>{act.schedule}</strong></p>
                  </div>
                  
                  {act.vagas && (
                    <div style={{ textAlign: "right" }}>
                      <p>Vagas: <strong>{act.vagas}</strong></p>
                    </div>
                  )}
                </div>

                {/* Checked-in status */}
                {act.checked_in && (
                  <div style={{ 
                    marginTop: "12px", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "6px", 
                    color: "var(--color-primary)", 
                    fontSize: "0.8rem", 
                    fontWeight: 700 
                  }}>
                    <span>✅ Presença Confirmada (+{act.points} pts)</span>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

      {/* Info notice about scanning */}
      <div style={{ marginTop: "24px", textAlign: "center", padding: "10px 20px" }}>
        <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
          No final de cada atividade, o palestrante exibirá um QR Code no telão. Escaneie-o usando o botão "Escanear" no Dashboard para acumular os pontos correspondentes.
        </p>
      </div>
      </div>

      {/* Bottom Nav */}
      <Navbar />
    </>
  );
}

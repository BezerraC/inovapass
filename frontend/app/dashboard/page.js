"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { apiRequest, getUserInfo, setUserInfo, getAuthToken } from "../api";
import Navbar from "../../components/Navbar";
import ScannerModal from "../../components/ScannerModal";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [bonusCode, setBonusCode] = useState("");
  const [bonusStatus, setBonusStatus] = useState({ success: null, msg: "" });
  const [scans, setScans] = useState([]);
  const [scanningStatus, setScanningStatus] = useState({ active: false, success: null, msg: "" });

  const [desafioAnswer, setDesafioAnswer] = useState("");
  const [desafioSubmitted, setDesafioSubmitted] = useState(false);
  const [desafioData, setDesafioData] = useState(null);
  const [desafioLoading, setDesafioLoading] = useState(false);
  const [desafioStatus, setDesafioStatus] = useState({ success: null, msg: "" });

  // 1. Fetch user data and recent scans
  const fetchUserData = async () => {
    try {
      const userData = await apiRequest("/auth/me");
      setUser(userData);
      setUserInfo(userData); // Update local storage

      const activities = await apiRequest("/activities");
      const completed = activities.filter(a => a.checked_in);
      setScans(completed);

      // Load challenge data
      try {
        const dData = await apiRequest("/scan/desafio");
        if (dData) {
          setDesafioData(dData);
          setDesafioSubmitted(true);
          setDesafioAnswer(dData.answer);
        }
      } catch (dErr) {
        console.error("Failed to load challenge", dErr);
      }
    } catch (err) {
      console.error("Error fetching user data", err);
    }
  };

  useEffect(() => {
    if (!getAuthToken()) {
      router.push("/");
      return;
    }
    
    fetchUserData();
    
    // Auto-refresh every 30 seconds for dynamic points sync
    const interval = setInterval(fetchUserData, 30000);
    return () => clearInterval(interval);
  }, []);

  // 2. Generate networking QR code once user data is loaded
  useEffect(() => {
    if (user && user.id) {
      QRCode.toDataURL(`inova:user:${user.id}`, {
        color: {
          dark: "#ffffff",
          light: "#0f172a" // Deep slate to match theme
        },
        width: 200,
        margin: 1
      })
      .then(url => {
        setQrCodeUrl(url);
      })
      .catch(err => {
        console.error("Failed to generate QR Code", err);
      });
    }
  }, [user]);

  // 3. Handle QR Scan Success
  const handleScanSuccess = async (qrData) => {
    setShowScanner(false);
    setScanningStatus({ active: true, success: null, msg: "Verificando código..." });

    try {
      const result = await apiRequest("/scan", {
        method: "POST",
        body: JSON.stringify({ qr_data: qrData })
      });

      setScanningStatus({
        active: true,
        success: true,
        msg: result.message
      });

      // Reload user points and levels
      fetchUserData();
    } catch (err) {
      setScanningStatus({
        active: true,
        success: false,
        msg: err.message || "Falha ao escanear código."
      });
    }

    // Auto clear scan message after 5 seconds
    setTimeout(() => {
      setScanningStatus({ active: false, success: null, msg: "" });
    }, 6000);
  };

  // 4. Handle Text Bonus Code Claim
  const handleClaimBonus = async (e) => {
    e.preventDefault();
    if (!bonusCode.trim()) return;

    setBonusStatus({ success: null, msg: "Reivindicando..." });
    try {
      const result = await apiRequest("/scan/claim-code", {
        method: "POST",
        body: JSON.stringify({ code: bonusCode.trim() })
      });

      setBonusStatus({
        success: true,
        msg: result.message
      });
      setBonusCode("");
      fetchUserData();
    } catch (err) {
      setBonusStatus({
        success: false,
        msg: err.message || "Código inválido ou já resgatado."
      });
    }

    setTimeout(() => {
      setBonusStatus({ success: null, msg: "" });
    }, 5000);
  };

  // 5. Handle Desafio submission
  const handleSubmitDesafio = async (e) => {
    e.preventDefault();
    if (!desafioAnswer.trim()) return;
    
    setDesafioLoading(true);
    setDesafioStatus({ success: null, msg: "Enviando resposta..." });
    try {
      const result = await apiRequest("/scan/desafio", {
        method: "POST",
        body: JSON.stringify({ answer: desafioAnswer.trim() })
      });
      setDesafioData(result);
      setDesafioSubmitted(true);
      setDesafioStatus({ success: true, msg: "Desafio enviado com sucesso! +30 pontos adicionados." });
      fetchUserData(); // Reload user points
    } catch (err) {
      setDesafioStatus({ success: false, msg: err.message || "Erro ao enviar desafio." });
    } finally {
      setDesafioLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="app-container" style={{ justifyContent: "center", alignItems: "center" }}>
        <p className="gradient-text" style={{ fontSize: "1.2rem", fontWeight: 600 }}>Carregando Passaporte...</p>
      </div>
    );
  }

  // Calculate points to next level
  const points = user.points || 0;
  let nextLevelPoints = 50;
  let nextLevelName = "Explorador";
  let percent = (points / 150) * 100; // max scale is 150 (Maker)
  if (percent > 100) percent = 100;

  if (points >= 150) {
    nextLevelPoints = 200;
    nextLevelName = "Top 10";
  } else if (points >= 100) {
    nextLevelPoints = 150;
    nextLevelName = "Maker";
  } else if (points >= 50) {
    nextLevelPoints = 100;
    nextLevelName = "Conectado";
  }

  const getLevelBadgeClass = (level) => {
    switch (level?.toLowerCase()) {
      case "maker": return "badge-maker";
      case "conectado": return "badge-conectado";
      case "explorador": return "badge-explorador";
      case "admin": return "badge-admin";
      default: return "badge-iniciante";
    }
  };

  return (
    <div className="app-container fade-in">
      
      {/* Header Panel */}
      <header className="app-header">
        <div>
          <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: 600 }}>OLÁ, BEM-VINDO!</p>
          <h2 style={{ fontSize: "1.3rem" }}>{user.name.split(" ")[0]}</h2>
        </div>
        <span className={`badge-level ${getLevelBadgeClass(user.level)}`}>
          🛡️ {user.level || "Iniciante"}
        </span>
      </header>

      {/* Main Score & Action Card */}
      <div className="glass-panel" style={{ padding: "24px 20px", textAlign: "center", marginBottom: "20px" }}>
        <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: 600, letterSpacing: "0.05em" }}>
          PONTUAÇÃO ATUAL
        </p>
        
        <div className="score-circle-container">
          <div className="score-circle">
            <span className="score-value">{points}</span>
            <span className="score-label">Pontos</span>
          </div>
        </div>

        {/* Scan Status banner */}
        {scanningStatus.active && (
          <div style={{
            background: scanningStatus.success ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
            border: `1px solid ${scanningStatus.success ? "var(--color-success)" : "var(--color-danger)"}`,
            borderRadius: "10px",
            padding: "12px",
            fontSize: "0.85rem",
            marginBottom: "16px",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px"
          }}>
            {scanningStatus.success ? "🎉" : "⚠️"} {scanningStatus.msg}
          </div>
        )}

        <button onClick={() => setShowScanner(true)} className="btn-primary">
          📷 Escanear QR Code
        </button>
      </div>

      {/* Milestones / Levels Tracker */}
      <div className="glass-card" style={{ marginBottom: "20px" }}>
        <h4 style={{ fontSize: "0.95rem", marginBottom: "14px" }} className="gradient-text">
          Sua Jornada de Prêmios
        </h4>
        
        <div className="milestones-tracker">
          <div className="progress-bar-container">
            <div className="progress-bar-fill" style={{ width: `${percent}%` }}></div>
          </div>
          
          <div className="milestones-ticks">
            <div className="milestone-tick" style={{ left: "0%" }}>
              <div className="tick-dot reached"></div>
              <span className="tick-label reached">0</span>
            </div>
            <div className="milestone-tick" style={{ left: "33.3%" }}>
              <div className={`tick-dot ${points >= 50 ? "reached" : ""}`}></div>
              <span className={`tick-label ${points >= 50 ? "reached" : ""}`}>50pt (Expl.)</span>
            </div>
            <div className="milestone-tick" style={{ left: "66.6%" }}>
              <div className={`tick-dot ${points >= 100 ? "reached" : ""}`}></div>
              <span className={`tick-label ${points >= 100 ? "reached" : ""}`}>100pt (Con.)</span>
            </div>
            <div className="milestone-tick" style={{ left: "100%" }}>
              <div className={`tick-dot ${points >= 150 ? "reached" : ""}`}></div>
              <span className={`tick-label ${points >= 150 ? "reached" : ""}`}>150pt (Maker)</span>
            </div>
          </div>
        </div>

        {points < 150 ? (
          <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", marginTop: "12px", textAlign: "center" }}>
            Faltam <strong>{nextLevelPoints - points} pontos</strong> para você atingir o nível <strong>{nextLevelName}</strong>!
          </p>
        ) : (
          <p style={{ fontSize: "0.8rem", color: "var(--color-accent)", marginTop: "12px", textAlign: "center", fontWeight: 700 }}>
            🚀 Nível Máximo atingido! Você está elegível para o Pitch Day!
          </p>
        )}
      </div>

      {/* Personal QR Code for Networking */}
      <div className="glass-card" style={{ textAlign: "center", marginBottom: "20px" }}>
        <h4 style={{ fontSize: "0.95rem", marginBottom: "6px" }} className="gradient-text">QR Code de Networking</h4>
        <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
          Deixe outro participante escanear seu código para que ambos ganhem +5 pontos!
        </p>
        
        <div style={{
          background: "#0f172a",
          padding: "16px",
          borderRadius: "16px",
          display: "inline-block",
          border: "1px solid var(--border-light)"
        }}>
          {qrCodeUrl ? (
            <img src={qrCodeUrl} alt="Networking QR Code" style={{ display: "block", borderRadius: "8px", width: "160px", height: "160px" }} />
          ) : (
            <div style={{ width: "160px", height: "160px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>Gerando código...</span>
            </div>
          )}
        </div>
      </div>

      {/* Claim Code Form */}
      <div className="glass-card" style={{ marginBottom: "20px" }}>
        <h4 style={{ fontSize: "0.95rem", marginBottom: "12px" }} className="gradient-text">Inserir Código Bônus</h4>
        <form onSubmit={handleClaimBonus} style={{ display: "flex", gap: "10px" }}>
          <input
            type="text"
            className="form-input"
            placeholder="Ex: INOVA30"
            value={bonusCode}
            onChange={(e) => setBonusCode(e.target.value)}
            style={{ flex: 1, padding: "10px 14px" }}
          />
          <button type="submit" className="btn-secondary" style={{ whiteSpace: "nowrap" }}>
            Resgatar
          </button>
        </form>
        {bonusStatus.msg && (
          <p style={{
            fontSize: "0.8rem",
            marginTop: "8px",
            color: bonusStatus.success ? "var(--color-success)" : "var(--color-danger)",
            textAlign: "center"
          }}>
            {bonusStatus.msg}
          </p>
        )}
      </div>

      {/* Desafio Especial Card */}
      <div className="glass-card" style={{ marginBottom: "20px" }}>
        <h4 style={{ fontSize: "1rem", marginBottom: "8px" }} className="gradient-text">🚀 Desafio Especial</h4>
        <p style={{ fontSize: "0.85rem", color: "#fff", fontWeight: 700, marginBottom: "8px" }}>
          "Transforme sua ideia em oportunidade!"
        </p>
        <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "16px", lineHeight: "1.4" }}>
          Responda ao desafio rápido abaixo e ganhe <strong>+30 pontos</strong>! As respostas mais criativas poderão receber +30 pontos de bônus extra pela coordenação.
        </p>
        
        <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--color-text-main)", marginBottom: "12px", textAlign: "left", lineHeight: "1.4" }}>
          Qual ideia, conhecimento ou conexão você leva do Inova Expofeira para transformar em ação?
        </p>
        
        {desafioSubmitted ? (
          <div style={{ textAlign: "left", background: "rgba(255,255,255,0.02)", padding: "14px", borderRadius: "10px", border: "1px solid var(--border-light)" }}>
            <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "6px" }}>Sua resposta:</p>
            <p style={{ fontSize: "0.85rem", fontStyle: "italic", color: "var(--color-text-main)", lineHeight: "1.4" }}>"{desafioAnswer}"</p>
            <div style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--color-primary)", background: "rgba(16,185,129,0.1)", padding: "4px 8px", borderRadius: "6px", border: "1px solid rgba(16,185,129,0.2)" }}>
                ✅ Desafio Concluído (+30 pts)
              </span>
              {desafioData?.extra_points_awarded ? (
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#fbbf24", background: "rgba(245,158,11,0.1)", padding: "4px 8px", borderRadius: "6px", border: "1px solid rgba(245,158,11,0.2)" }}>
                  ⭐ Resposta Criativa (+30 pts Bônus!)
                </span>
              ) : (
                <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", padding: "4px 8px", borderRadius: "6px", border: "1px solid var(--border-light)" }}>
                  ⏳ Aguardando avaliação de bônus criativo
                </span>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitDesafio}>
            <textarea
              className="form-input"
              rows="4"
              placeholder="Digite sua resposta aqui (mínimo 10 caracteres)..."
              value={desafioAnswer}
              onChange={(e) => setDesafioAnswer(e.target.value)}
              style={{ width: "100%", background: "#1f2937", border: "1px solid var(--border-light)", resize: "none", padding: "12px", borderRadius: "10px", fontSize: "0.85rem", color: "#fff", marginBottom: "12px" }}
              required
            />
            {desafioStatus.msg && (
              <p style={{
                fontSize: "0.8rem",
                marginBottom: "12px",
                color: desafioStatus.success === true ? "var(--color-success)" : desafioStatus.success === false ? "var(--color-danger)" : "#fbbf24",
                textAlign: "center"
              }}>
                {desafioStatus.msg}
              </p>
            )}
            <button type="submit" className="btn-primary" disabled={desafioLoading || desafioAnswer.trim().length < 10}>
              {desafioLoading ? "Enviando..." : "Enviar Resposta do Desafio"}
            </button>
          </form>
        )}
      </div>

      {/* Completed Activities List */}
      <div className="glass-card" style={{ marginBottom: "20px" }}>
        <h4 style={{ fontSize: "0.95rem", marginBottom: "12px" }} className="gradient-text">Atividades Completadas ({scans.length})</h4>
        {scans.length === 0 ? (
          <p style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", textAlign: "center", padding: "10px" }}>
            Você ainda não realizou check-in em nenhuma atividade. Vá em "Programação" para ver a matriz de eventos!
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {scans.map((scan) => (
              <div key={scan.id} style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "10px 14px",
                borderRadius: "8px",
                background: "rgba(255,255,255,0.02)",
                border: "1px solid var(--border-light)"
              }}>
                <div style={{ textAlign: "left" }}>
                  <p style={{ fontSize: "0.85rem", fontWeight: 600 }}>{scan.title}</p>
                  <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{scan.day} • {scan.schedule}</p>
                </div>
                <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--color-primary)" }}>
                  +{scan.points} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scanner overlay */}
      {showScanner && (
        <ScannerModal
          onClose={() => setShowScanner(false)}
          onScanSuccess={handleScanSuccess}
        />
      )}

      {/* Bottom Nav */}
      <Navbar />

    </div>
  );
}

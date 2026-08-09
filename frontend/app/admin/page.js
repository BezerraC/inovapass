"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { apiRequest, getUserInfo, getAuthToken } from "../api";
import Navbar from "../../components/Navbar";
import ScannerModal from "../../components/ScannerModal";

export default function AdminDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [activities, setActivities] = useState([]);
  const [users, setUsers] = useState([]);
  const [desafios, setDesafios] = useState([]);
  const [loading, setLoading] = useState(true);

  // Forms states
  const [selectedActivity, setSelectedActivity] = useState("");
  const [qrExpiry, setQrExpiry] = useState(5);
  const [generatedQrData, setGeneratedQrData] = useState("");
  const [generatedQrUrl, setGeneratedQrUrl] = useState("");
  const [generatedActivityTitle, setGeneratedActivityTitle] = useState("");

  const [creditEmail, setCreditEmail] = useState("");
  const [creditPoints, setCreditPoints] = useState(5);
  const [creditReason, setCreditReason] = useState("");
  const [creditStatus, setCreditStatus] = useState({ success: null, msg: "" });

  const [bonusCode, setBonusCode] = useState("");
  const [bonusPoints, setBonusPoints] = useState(10);
  const [bonusMaxUses, setBonusMaxUses] = useState(50);
  const [bonusHours, setBonusHours] = useState(24);
  const [bonusStatus, setBonusStatus] = useState({ success: null, msg: "" });

  const [showScanner, setShowScanner] = useState(false);
  const [activeTab, setActiveTab] = useState("qr"); // qr, credit, milestones, bonus, desafios
  const [qrProjectorMode, setQrProjectorMode] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState(0);

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${remainingSecs.toString().padStart(2, "0")}`;
  };

  const fetchData = async () => {
    try {
      const activitiesData = await apiRequest("/activities");
      setActivities(activitiesData);
      if (activitiesData.length > 0) {
        setSelectedActivity(activitiesData[0].id);
      }

      const usersData = await apiRequest("/admin/users");
      setUsers(usersData);

      try {
        const desafiosData = await apiRequest("/admin/desafios");
        setDesafios(desafiosData);
      } catch (desafiosErr) {
        console.error("Failed to fetch desafios list", desafiosErr);
      }
    } catch (err) {
      console.error("Failed to load admin dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!getAuthToken()) {
      router.push("/");
      return;
    }

    const user = getUserInfo();
    if (!user || (user.role !== "admin" && user.role !== "staff")) {
      router.push("/dashboard");
      return;
    }

    setCurrentUser(user);
    fetchData();
  }, []);

  useEffect(() => {
    let timer;
    if (qrProjectorMode && countdownSeconds > 0) {
      timer = setInterval(() => {
        setCountdownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [qrProjectorMode, countdownSeconds]);

  // 1. Generate activity check-in QR Code
  const handleGenerateQR = async () => {
    if (!selectedActivity) return;
    try {
      const data = await apiRequest(`/activities/${selectedActivity}/qrcode?expires_in_minutes=${qrExpiry}`);
      setGeneratedQrData(data.qr_data);
      setGeneratedActivityTitle(data.activity_title);
      
      // Calculate countdown seconds
      const expiresAt = new Date(data.expires_at);
      const now = new Date();
      const diffMs = expiresAt.getTime() - now.getTime();
      const diffSecs = Math.max(0, Math.floor(diffMs / 1000));
      setCountdownSeconds(diffSecs);
      
      // Generate visual QR image
      const url = await QRCode.toDataURL(data.qr_data, {
        width: 400,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff"
        }
      });
      setGeneratedQrUrl(url);
    } catch (err) {
      alert("Erro ao gerar QR Code: " + err.message);
    }
  };

  // 2. Submit Manual Points Credit
  const handleManualCredit = async (e) => {
    e.preventDefault();
    if (!creditEmail.trim() || !creditReason.trim()) return;

    setCreditStatus({ success: null, msg: "Enviando..." });
    try {
      const result = await apiRequest("/admin/credit-points", {
        method: "POST",
        body: JSON.stringify({
          email: creditEmail.trim(),
          points: creditPoints,
          reason: creditReason.trim()
        })
      });

      setCreditStatus({
        success: true,
        msg: result.message
      });
      setCreditEmail("");
      setCreditReason("");
      fetchData(); // Reload users list
    } catch (err) {
      setCreditStatus({
        success: false,
        msg: err.message || "Erro ao atribuir pontos."
      });
    }

    setTimeout(() => {
      setCreditStatus({ success: null, msg: "" });
    }, 5000);
  };

  // 3. Scan user code to autofill credit email
  const handleScanUserSuccess = async (qrData) => {
    setShowScanner(false);
    if (qrData.startsWith("inova:user:")) {
      const userId = qrData.replace("inova:user:", "", 1);
      // Find user name/email by scanning through local users list
      const targetUser = users.find(u => u.id === userId);
      if (targetUser) {
        setCreditEmail(targetUser.email);
        setCreditStatus({ success: true, msg: `Participante identificado: ${targetUser.name}` });
      } else {
        // If not loaded, we can fetch all again
        setCreditStatus({ success: false, msg: "Participante não localizado na base local. Digite o e-mail." });
      }
    } else {
      setCreditStatus({ success: false, msg: "QR Code inválido. Escaneie o QR Code pessoal do participante." });
    }
  };

  // 4. Create custom bonus code
  const handleCreateBonus = async (e) => {
    e.preventDefault();
    if (!bonusCode.trim()) return;

    setBonusStatus({ success: null, msg: "Criando..." });
    try {
      const result = await apiRequest(`/admin/bonus-codes?code=${bonusCode.trim()}&points=${bonusPoints}&expires_in_hours=${bonusHours}&max_uses=${bonusMaxUses}`, {
        method: "POST"
      });

      setBonusStatus({
        success: true,
        msg: `Código '${result.code}' criado com sucesso!`
      });
      setBonusCode("");
    } catch (err) {
      setBonusStatus({
        success: false,
        msg: err.message || "Erro ao criar código bônus."
      });
    }

    setTimeout(() => {
      setBonusStatus({ success: null, msg: "" });
    }, 5000);
  };

  // 5. Redeem Milestone Coffee/Camiseta/Adesivo rewards
  const handleRedeemReward = async (email, pointsRequired) => {
    if (!confirm(`Confirmar entrega de prêmio para o marco de ${pointsRequired} pontos?`)) return;
    
    try {
      await apiRequest("/admin/redeem-milestone", {
        method: "POST",
        body: JSON.stringify({ email, points_required: pointsRequired })
      });
      
      alert("Prêmio entregue com sucesso!");
      fetchData(); // Reload users list
    } catch (err) {
      alert("Erro ao resgatar prêmio: " + err.message);
    }
  };

  // 6. Award creative points for Desafio Especial
  const handleAwardCreativeBonus = async (desafioId) => {
    if (!confirm("Confirmar concessão de +30 pontos de bônus por resposta criativa para este participante?")) return;
    try {
      await apiRequest(`/admin/desafios/${desafioId}/creative-bonus`, {
        method: "POST"
      });
      alert("Pontos de criatividade concedidos com sucesso!");
      fetchData(); // Reload challenges and users list
    } catch (err) {
      alert("Erro ao conceder bônus: " + err.message);
    }
  };

  if (loading) {
    return (
      <div className="app-container" style={{ justifyContent: "center", alignItems: "center" }}>
        <p className="gradient-text" style={{ fontSize: "1.2rem", fontWeight: 600 }}>Carregando Painel Administrativo...</p>
      </div>
    );
  }

  if (qrProjectorMode && generatedQrUrl) {
    const currentAct = activities.find(a => a.id === selectedActivity);
    const pointsText = currentAct ? `+${currentAct.points} Pontos` : "";
    const presenterText = currentAct?.presenter ? `${currentAct.presenter}` : "";
    const roomText = currentAct?.room ? `${currentAct.room}` : "";

    return (
      <div style={{
        background: "#030712",
        minHeight: "100vh",
        color: "#fff",
        padding: "40px 20px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center"
      }} className="fade-in">
        
        <button 
          onClick={() => setQrProjectorMode(false)}
          className="btn-secondary"
          style={{ position: "fixed", top: "20px", right: "20px", padding: "10px 16px", zIndex: 100 }}
        >
          ❌ Sair da Projeção
        </button>

        <div className="glass-panel" style={{
          padding: "40px 30px",
          maxWidth: "600px",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          boxShadow: "0 0 50px rgba(16, 185, 129, 0.15)",
          border: "2px solid rgba(16, 185, 129, 0.3)"
        }}>
          <p style={{ fontSize: "1.1rem", color: "var(--color-primary)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>
            Presença Oficial • Inova Expofeira 2026
          </p>
          
          <h1 style={{ fontSize: "2.2rem", fontWeight: 800, margin: "10px 0 16px 0", lineHeight: 1.2 }} className="gradient-text">
            {generatedActivityTitle}
          </h1>

          <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginBottom: "32px", flexWrap: "wrap" }}>
            {presenterText && (
              <span style={{ fontSize: "0.95rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", padding: "6px 14px", borderRadius: "8px", border: "1px solid var(--border-light)" }}>
                👤 Facilitador: {presenterText}
              </span>
            )}
            {roomText && (
              <span style={{ fontSize: "0.95rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", padding: "6px 14px", borderRadius: "8px", border: "1px solid var(--border-light)" }}>
                📍 Local: {roomText}
              </span>
            )}
            {pointsText && (
              <span style={{ fontSize: "0.95rem", color: "#fbbf24", background: "rgba(245, 158, 11, 0.1)", border: "1px solid rgba(245, 158, 11, 0.2)", padding: "6px 14px", borderRadius: "8px", fontWeight: 700 }}>
                ⭐ {pointsText}
              </span>
            )}
          </div>

          <div style={{
            background: "#fff",
            padding: "24px",
            borderRadius: "24px",
            boxShadow: "0 10px 40px rgba(0, 0, 0, 0.6)",
            marginBottom: "32px",
            display: "inline-block",
            border: "4px solid var(--color-primary)"
          }}>
            <img 
              src={generatedQrUrl} 
              alt="Scan check-in" 
              style={{ display: "block", width: "320px", height: "320px", borderRadius: "12px" }} 
            />
          </div>

          {countdownSeconds > 0 ? (
            <div>
              <p style={{ fontSize: "1.1rem", color: "var(--color-text-muted)", marginBottom: "8px" }}>
                Abra seu <strong>Passaporte da Inovação</strong> e escaneie o código!
              </p>
              <h2 style={{ fontSize: "2.4rem", fontWeight: 800, color: "var(--color-danger)" }}>
                ⏳ Expira em: {formatTime(countdownSeconds)}
              </h2>
            </div>
          ) : (
            <div>
              <h2 style={{ fontSize: "2.2rem", fontWeight: 800, color: "var(--color-danger)" }}>
                ⏰ CÓDIGO EXPIRADO!
              </h2>
              <p style={{ fontSize: "1.1rem", color: "var(--color-text-muted)", marginTop: "8px" }}>
                Gere um novo código para restabelecer a presença.
              </p>
            </div>
          )}

        </div>
      </div>
    );
  }

  return (
    <div className="app-container fade-in" style={{ paddingBottom: "110px" }}>
      
      {/* Header */}
      <header className="app-header" style={{ marginBottom: "16px" }}>
        <div>
          <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 600 }}>COORDENAÇÃO DE EVENTO</p>
          <h2 style={{ fontSize: "1.3rem" }} className="gradient-text">Painel de Controle</h2>
        </div>
      </header>

      {/* Admin Tab Selectors */}
      <div className="schedule-days" style={{ marginBottom: "16px", padding: "2px", borderRadius: "10px" }}>
        <div className={`day-tab ${activeTab === "qr" ? "active" : ""}`} onClick={() => setActiveTab("qr")} style={{ padding: "8px 4px", fontSize: "0.75rem" }}>
          QR Presença
        </div>
        <div className={`day-tab ${activeTab === "credit" ? "active" : ""}`} onClick={() => setActiveTab("credit")} style={{ padding: "8px 4px", fontSize: "0.75rem" }}>
          Atribuir Pts
        </div>
        <div className={`day-tab ${activeTab === "milestones" ? "active" : ""}`} onClick={() => setActiveTab("milestones")} style={{ padding: "8px 4px", fontSize: "0.75rem" }}>
          Prêmios
        </div>
        <div className={`day-tab ${activeTab === "bonus" ? "active" : ""}`} onClick={() => setActiveTab("bonus")} style={{ padding: "8px 4px", fontSize: "0.75rem" }}>
          Cód Bônus
        </div>
        <div className={`day-tab ${activeTab === "desafios" ? "active" : ""}`} onClick={() => setActiveTab("desafios")} style={{ padding: "8px 4px", fontSize: "0.75rem" }}>
          Desafios
        </div>
      </div>

      {/* TAB 1: QR Presence Generator */}
      {activeTab === "qr" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <h3 className="gradient-text" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>Gerador de Presença</h3>
          
          <div className="form-group">
            <label className="form-label">Selecionar Atividade</label>
            <select 
              className="form-input"
              value={selectedActivity}
              onChange={(e) => setSelectedActivity(e.target.value)}
              style={{ background: "#1f2937", border: "1px solid var(--border-light)" }}
            >
              {activities.map(act => (
                <option key={act.id} value={act.id}>
                  [{act.day}] {act.title} ({act.points} pts)
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Expiração do QR Code (Minutos)</label>
            <input 
              type="number" 
              className="form-input" 
              value={qrExpiry}
              onChange={(e) => setQrExpiry(parseInt(e.target.value) || 5)}
              min="1"
              max="120"
            />
          </div>

          <button onClick={handleGenerateQR} className="btn-primary" style={{ marginBottom: "20px" }}>
            ⚡ Gerar Token QR Code
          </button>

          {generatedQrUrl && (
            <div style={{
              background: "#fff",
              padding: "16px",
              borderRadius: "16px",
              textAlign: "center",
              margin: "0 auto",
              maxWidth: "240px",
              boxShadow: "0 0 20px rgba(16, 185, 129, 0.2)"
            }}>
              <p style={{ color: "#000", fontSize: "0.8rem", fontWeight: 700, marginBottom: "8px" }}>
                {generatedActivityTitle}
              </p>
              <img src={generatedQrUrl} alt="Check-in QR" style={{ width: "100%", height: "auto", display: "block" }} />
              <p style={{ color: "#ef4444", fontSize: "0.7rem", fontWeight: 700, marginTop: "8px", marginBottom: "8px" }}>
                Expira em {qrExpiry} min.
              </p>
              <button 
                onClick={() => setQrProjectorMode(true)}
                className="btn-primary"
                style={{ marginTop: "8px", padding: "8px 12px", fontSize: "0.8rem", width: "100%" }}
              >
                🖥️ Modo Projetor
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Manual Credit */}
      {activeTab === "credit" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <h3 className="gradient-text" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>Atribuição Manual de Pontos</h3>
          
          <button 
            type="button" 
            onClick={() => setShowScanner(true)}
            className="btn-secondary"
            style={{ width: "100%", marginBottom: "16px", background: "rgba(16, 185, 129, 0.1)", borderColor: "var(--color-primary)" }}
          >
            📷 Escanear QR do Participante
          </button>

          <form onSubmit={handleManualCredit}>
            <div className="form-group">
              <label className="form-label">E-mail do Participante</label>
              <input
                type="email"
                className="form-input"
                placeholder="participante@exemplo.com"
                value={creditEmail}
                onChange={(e) => setCreditEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Pontos a Creditar</label>
              <select
                className="form-input"
                value={creditPoints}
                onChange={(e) => setCreditPoints(parseInt(e.target.value))}
              >
                <option value="5">5 pontos (Pergunta / Talk)</option>
                <option value="10">10 pontos (Oficina / Conexão extra)</option>
                <option value="20">20 pontos (Desafio extra)</option>
                <option value="30">30 pontos (Pitch extra / Kahoot)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Motivo do Crédito</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ex: Fez pergunta relevante no Talk de IA"
                value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)}
                required
              />
            </div>

            {creditStatus.msg && (
              <p style={{
                fontSize: "0.85rem",
                color: creditStatus.success ? "var(--color-success)" : "var(--color-danger)",
                textAlign: "center",
                marginBottom: "12px",
                padding: "8px",
                background: "rgba(255,255,255,0.02)",
                borderRadius: "6px"
              }}>
                {creditStatus.msg}
              </p>
            )}

            <button type="submit" className="btn-primary">
              💾 Confirmar Pontos
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Milestone Reward Claiming */}
      {activeTab === "milestones" && (
        <div className="glass-panel" style={{ padding: "16px", overflowX: "auto" }}>
          <h3 className="gradient-text" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>Entrega de Prêmios Físicos</h3>
          
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {users.filter(u => u.role === "participant").map(user => {
              const pts = user.points || 0;
              const redeemed = user.redeemed_milestones || [];
              
              return (
                <div key={user.id} style={{
                  padding: "12px",
                  borderRadius: "10px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border-light)"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <div style={{ textAlign: "left" }}>
                      <p style={{ fontSize: "0.9rem", fontWeight: 700 }}>{user.name}</p>
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{user.email}</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontSize: "0.95rem", fontWeight: 800, color: "var(--color-primary)" }}>{pts} pts</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {/* Milestone 50 */}
                    {pts >= 50 ? (
                      redeemed.includes(50) ? (
                        <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "4px 8px", borderRadius: "6px" }}>
                          ✅ Adesivo Entregue
                        </span>
                      ) : (
                        <button onClick={() => handleRedeemReward(user.email, 50)} className="btn-secondary" style={{ fontSize: "0.7rem", padding: "4px 8px", borderRadius: "6px", borderColor: "var(--color-primary)", color: "var(--color-primary)" }}>
                          🎁 Entregar Adesivo
                        </button>
                      )
                    ) : (
                      <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.15)", background: "rgba(0,0,0,0.15)", padding: "4px 8px", borderRadius: "6px" }}>
                        🔒 Adesivo (50pt)
                      </span>
                    )}

                    {/* Milestone 100 */}
                    {pts >= 100 ? (
                      redeemed.includes(100) ? (
                        <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "4px 8px", borderRadius: "6px" }}>
                          ✅ Café Entregue
                        </span>
                      ) : (
                        <button onClick={() => handleRedeemReward(user.email, 100)} className="btn-secondary" style={{ fontSize: "0.7rem", padding: "4px 8px", borderRadius: "6px", borderColor: "var(--color-secondary)", color: "var(--color-secondary)" }}>
                          🎁 Entregar Café
                        </button>
                      )
                    ) : (
                      <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.15)", background: "rgba(0,0,0,0.15)", padding: "4px 8px", borderRadius: "6px" }}>
                        🔒 Café (100pt)
                      </span>
                    )}

                    {/* Milestone 150 */}
                    {pts >= 150 ? (
                      redeemed.includes(150) ? (
                        <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "4px 8px", borderRadius: "6px" }}>
                          ✅ Camiseta Entregue
                        </span>
                      ) : (
                        <button onClick={() => handleRedeemReward(user.email, 150)} className="btn-secondary" style={{ fontSize: "0.7rem", padding: "4px 8px", borderRadius: "6px", borderColor: "#a78bfa", color: "#a78bfa" }}>
                          🎁 Entregar Brinde/Camiseta
                        </button>
                      )
                    ) : (
                      <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.15)", background: "rgba(0,0,0,0.15)", padding: "4px 8px", borderRadius: "6px" }}>
                        🔒 Maker (150pt)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Create Bonus Code */}
      {activeTab === "bonus" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <h3 className="gradient-text" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>Gerar Código Bônus Extra</h3>
          <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
            Crie palavras-chave para resgatar pontos em desafios, quizzes ou dinâmicas surpresas (ex: INOVA30).
          </p>

          <form onSubmit={handleCreateBonus}>
            <div className="form-group">
              <label className="form-label">Palavra-Chave (Código)</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ex: DESAFIO20"
                value={bonusCode}
                onChange={(e) => setBonusCode(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Pontos Associados</label>
              <input
                type="number"
                className="form-input"
                value={bonusPoints}
                onChange={(e) => setBonusPoints(parseInt(e.target.value) || 10)}
                min="1"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Limite Máximo de Usos</label>
              <input
                type="number"
                className="form-input"
                value={bonusMaxUses}
                onChange={(e) => setBonusMaxUses(parseInt(e.target.value) || 50)}
                min="1"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Validade (Horas)</label>
              <input
                type="number"
                className="form-input"
                value={bonusHours}
                onChange={(e) => setBonusHours(parseInt(e.target.value) || 24)}
                min="1"
              />
            </div>

            {bonusStatus.msg && (
              <p style={{
                fontSize: "0.85rem",
                color: bonusStatus.success ? "var(--color-success)" : "var(--color-danger)",
                textAlign: "center",
                marginBottom: "12px"
              }}>
                {bonusStatus.msg}
              </p>
            )}

            <button type="submit" className="btn-primary">
              🆕 Criar Código Bônus
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: Desafios Especiais List */}
      {activeTab === "desafios" && (
        <div className="glass-panel" style={{ padding: "16px", overflowX: "auto" }}>
          <h3 className="gradient-text" style={{ fontSize: "1.1rem", marginBottom: "12px" }}>Respostas ao Desafio Especial</h3>
          <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
            Visualize as respostas dos participantes para o Desafio Especial e conceda os +30 pontos adicionais por criatividade.
          </p>
          
          {desafios.length === 0 ? (
            <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", textAlign: "center", padding: "20px" }}>
              Nenhuma resposta enviada por participantes ainda.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {desafios.map(desafio => (
                <div key={desafio.id} style={{
                  padding: "16px",
                  borderRadius: "10px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid var(--border-light)",
                  textAlign: "left"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px", flexWrap: "wrap", gap: "10px" }}>
                    <div>
                      <p style={{ fontSize: "0.9rem", fontWeight: 700 }}>{desafio.user_name}</p>
                      <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{desafio.user_email}</p>
                    </div>
                    <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)" }}>
                      Enviado em: {new Date(desafio.submitted_at).toLocaleString()}
                    </span>
                  </div>
                  
                  <div style={{
                    background: "rgba(0,0,0,0.15)",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255,255,255,0.02)",
                    fontSize: "0.85rem",
                    lineHeight: "1.4",
                    color: "var(--color-text-main)",
                    marginBottom: "12px",
                    whiteSpace: "pre-wrap"
                  }}>
                    "{desafio.answer}"
                  </div>
                  
                  <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
                    {desafio.extra_points_awarded ? (
                      <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#fbbf24", background: "rgba(245, 158, 11, 0.1)", border: "1px solid rgba(245, 158, 11, 0.2)", padding: "6px 12px", borderRadius: "6px" }}>
                        ⭐ Bônus Criativo Concedido (+30 pts)
                      </span>
                    ) : (
                      <button
                        onClick={() => handleAwardCreativeBonus(desafio.id)}
                        className="btn-primary"
                        style={{ padding: "6px 14px", fontSize: "0.75rem", width: "auto", background: "rgba(245, 158, 11, 0.2)", color: "#fbbf24", border: "1px solid rgba(245, 158, 11, 0.4)", borderRadius: "6px", cursor: "pointer" }}
                      >
                        🌟 Conceder +30 pts (Criatividade)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* User scan model to autofill manual credit email */}
      {showScanner && (
        <ScannerModal
          onClose={() => setShowScanner(false)}
          onScanSuccess={handleScanUserSuccess}
        />
      )}

      {/* Bottom Nav */}
      <Navbar />

    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, setAuthToken, setUserInfo, getAuthToken } from "./api";

export default function AuthPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("participant");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    // If already logged in, go straight to dashboard
    if (getAuthToken()) {
      router.push("/dashboard");
    }
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (isLogin) {
        const data = await apiRequest("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        
        setAuthToken(data.access_token);
        setUserInfo(data.user);
        setSuccessMsg("Login realizado com sucesso! Redirecionando...");
        setTimeout(() => {
          router.push("/dashboard");
        }, 1000);
      } else {
        const data = await apiRequest("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password, role }),
        });
        
        setAuthToken(data.access_token);
        setUserInfo(data.user);
        setSuccessMsg("Conta criada com sucesso! Redirecionando...");
        setTimeout(() => {
          router.push("/dashboard");
        }, 1000);
      }
    } catch (err) {
      setErrorMsg(err.message || "Ocorreu um erro ao processar a solicitação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container" style={{ justifyContent: "center", minHeight: "100vh" }}>
      <div className="glass-panel fade-in" style={{ padding: "32px 24px", textAlign: "center" }}>
        
        {/* Glowing App Header Logo */}
        <div style={{ marginBottom: "28px", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <img src="/logo-inova-expofeira.png" alt="Inova Expofeira Logo" style={{ maxHeight: "80px", width: "auto", display: "block", marginBottom: "12px" }} />
          <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", fontWeight: 600, letterSpacing: "0.05em" }}>
            PASSAPORTE DA INOVAÇÃO
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ textAlign: "left" }}>
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Nome Completo</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ex: João da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={!isLogin}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">E-mail</label>
            <input
              type="email"
              className="form-input"
              placeholder="seuemail@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Senha</label>
            <input
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {/* {!isLogin && (
            <div className="form-group">
              <label className="form-label">Tipo de Usuário (Para Testes)</label>
              <select
                className="form-input"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={{ background: "#1f2937", border: "1px solid var(--border-light)" }}
              >
                <option value="participant">Participante (Padrão)</option>
                <option value="staff">Staff (Monitor)</option>
                <option value="admin">Administrador (Coordenação)</option>
              </select>
            </div>
          )} */}

          {errorMsg && (
            <div style={{ 
              color: "var(--color-danger)", 
              fontSize: "0.85rem", 
              marginBottom: "16px",
              padding: "10px",
              background: "rgba(239, 68, 68, 0.1)",
              borderRadius: "8px",
              border: "1px solid rgba(239, 68, 68, 0.2)",
              textAlign: "center"
            }}>
              ⚠️ {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{ 
              color: "var(--color-success)", 
              fontSize: "0.85rem", 
              marginBottom: "16px",
              padding: "10px",
              background: "rgba(16, 185, 129, 0.1)",
              borderRadius: "8px",
              border: "1px solid rgba(16, 185, 129, 0.2)",
              textAlign: "center"
            }}>
              ✅ {successMsg}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: "8px" }}>
            {loading ? "Processando..." : isLogin ? "Entrar no Passaporte" : "Criar Meu Passaporte"}
          </button>
        </form>

        <div style={{ marginTop: "24px", fontSize: "0.9rem" }}>
          <p style={{ color: "var(--color-text-muted)" }}>
            {isLogin ? "Ainda não tem cadastro?" : "Já possui cadastro?"}{" "}
            <span
              onClick={() => {
                setIsLogin(!isLogin);
                setErrorMsg("");
                setSuccessMsg("");
              }}
              style={{ color: "var(--color-primary)", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
            >
              {isLogin ? "Cadastre-se aqui" : "Faça login"}
            </span>
          </p>
        </div>

        <div style={{ marginTop: "40px", borderTop: "1px solid var(--border-light)", paddingTop: "20px" }}>
          <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
            Realização:
          </p>
          <p style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-main)", marginTop: "4px" }}>
            Setec • Unifap Digital • IFAP • Sebrae • Hub de Inovação Amazoom • Casa Azul Ventures
          </p>
        </div>

      </div>
    </div>
  );
}

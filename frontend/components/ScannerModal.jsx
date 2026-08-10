"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

export default function ScannerModal({ onClose, onScanSuccess }) {
  const [errorMsg, setErrorMsg] = useState("");
  const [isInitializing, setIsInitializing] = useState(true);
  const html5QrcodeRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    const html5QrCode = new Html5Qrcode("reader");
    html5QrcodeRef.current = html5QrCode;

    const startScanner = async () => {
      try {
        const config = { 
          fps: 10, 
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.65;
            return { width: size, height: size };
          }
        };

        await html5QrCode.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            // Stop scanning and trigger success callback
            html5QrCode.stop()
              .then(() => {
                if (isMounted) {
                  onScanSuccess(decodedText);
                }
              })
              .catch((err) => {
                console.error("Error stopping scanner", err);
                if (isMounted) {
                  onScanSuccess(decodedText); // Proceed anyway
                }
              });
          },
          () => {
            // Ignored scan errors
          }
        );
        
        if (!isMounted) {
          // If unmounted during startup, stop immediately
          if (html5QrCode.isScanning) {
            await html5QrCode.stop();
          }
        } else {
          setIsInitializing(false);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Camera start error", err);
          setErrorMsg("Não foi possível acessar a câmera. Verifique as permissões de acesso.");
          setIsInitializing(false);
        }
      }
    };

    // Tiny delay to ensure DOM is ready
    const timer = setTimeout(() => {
      startScanner();
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      
      // Stop scanning in library
      if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch((err) => {
          console.error("Error stopping scanner on cleanup", err);
        });
      }

      // Foolproof failsafe for mobile browsers (iOS/Safari) to turn off the camera immediately
      const videoElements = document.querySelectorAll("video");
      videoElements.forEach(video => {
        if (video.srcObject) {
          const stream = video.srcObject;
          if (stream && typeof stream.getTracks === "function") {
            stream.getTracks().forEach(track => {
              track.stop();
            });
          }
          video.srcObject = null;
        }
      });
    };
  }, [onScanSuccess]);

  return (
    <div className="scanner-overlay fade-in">
      <div className="scanner-container">
        <div className="scanner-header">
          <h3 className="gradient-text">Escanear QR Code</h3>
          <button 
            onClick={onClose} 
            className="btn-secondary" 
            style={{ padding: "6px 12px", fontSize: "0.8rem", borderRadius: "8px" }}
          >
            Fechar
          </button>
        </div>
        
        <div className="scanner-view">
          <div id="reader" style={{ width: "100%", height: "100%", objectFit: "cover" }}></div>
          {isInitializing && (
            <div style={{
              position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "rgba(15, 23, 42, 0.9)", zIndex: 5
            }}>
              <p className="gradient-text" style={{ fontWeight: 600 }}>Iniciando Câmera...</p>
            </div>
          )}
          {errorMsg && (
            <div style={{
              position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              background: "rgba(15, 23, 42, 0.95)", zIndex: 10, padding: "20px", textAlign: "center"
            }}>
              <p style={{ color: "var(--color-danger)", marginBottom: "14px", fontWeight: 600 }}>{errorMsg}</p>
              <button onClick={onClose} className="btn-secondary">Voltar</button>
            </div>
          )}

          {/* Glowing scanner target frame overlay */}
          {!errorMsg && !isInitializing && (
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "65%",
              height: "65%",
              border: "2px solid var(--color-primary)",
              borderRadius: "16px",
              boxShadow: "0 0 20px rgba(16, 185, 129, 0.4), 0 0 0 1000px rgba(0, 0, 0, 0.5)",
              pointerEvents: "none",
              zIndex: 3
            }}>
              <div style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "2px",
                background: "var(--color-secondary)",
                boxShadow: "0 0 8px var(--color-secondary)",
                animation: "scan-animation 2s linear infinite"
              }}></div>
            </div>
          )}
        </div>
      </div>
      <style dangerouslySetInnerHTML={{ __html: `
        #reader video {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
        }
        @keyframes scan-animation {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
      `}} />
    </div>
  );
}

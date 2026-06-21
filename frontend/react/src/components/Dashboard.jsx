import { useCallback, useEffect, useRef, useState } from "react";

import StressCard from "./StressCard";
import HistoryTable from "./HistoryTable";

const TABS = [
  { key: "home", label: "Home" },
  { key: "detection", label: "Detection" },
  { key: "result", label: "Result" },
  { key: "history", label: "History" },
];

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("home");
  const [currentData, setCurrentData] = useState({
    emotion: "Neutral",
    confidence: 0,
    status: "Not Stressed",
    timeIn: "--:--",
    session: "0 min",
  });
  const [history, setHistory] = useState([]);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectionIntervalRef = useRef(null);

  const fetchLiveData = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/live`);
      const data = await response.json();

      setCurrentData({
        emotion: data.emotion || "Unknown",
        confidence: Number(data.confidence || 0),
        status:
          data.stress === "STRESSED" || data.stress === "Stressed"
            ? "Stressed"
            : "Not Stressed",
        timeIn: new Date().toLocaleTimeString(),
        session: "Live session",
      });
      setError("");
    } catch {
      setError("Unable to load live results right now.");
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/history`);
      const rows = await response.json();

      const mappedHistory = rows.map((row, index) => ({
        id: row.id || index,
        emotion: row.emotion || "Unknown",
        confidence: Number(row.confidence || 0),
        status:
          row.stress_status === "STRESSED" || row.stress_status === "Stressed"
            ? "Stressed"
            : "Not Stressed",
        timeIn: row.time_in || "--:--",
        session: row.date || "Unknown date",
      }));

      setHistory(mappedHistory);
    } catch {
      setError("Unable to load history right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadData = () => {
      void fetchLiveData();
      void fetchHistory();
    };

    loadData();
  }, [fetchHistory, fetchLiveData]);

  useEffect(() => {
    if (!isDetecting) {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
      return;
    }

    const refreshData = () => {
      void fetchLiveData();
    };

    refreshData();
    detectionIntervalRef.current = window.setInterval(refreshData, 2500);

    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [isDetecting, fetchLiveData]);

  useEffect(() => {
    if (activeTab !== "detection" || !isCameraOn) return;

    let cancelled = false;
    const videoElement = videoRef.current;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });

        if (!cancelled && videoElement) {
          streamRef.current = stream;
          videoElement.srcObject = stream;
        }
      } catch {
        setError("Camera access was denied. Please allow camera permission.");
        setIsCameraOn(false);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      const currentStream = streamRef.current;

      if (currentStream) {
        currentStream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoElement) {
        videoElement.srcObject = null;
      }
    };
  }, [activeTab, isCameraOn]);

  const handleStartDetection = async () => {
    setActiveTab("detection");
    setError("");

    try {
      const response = await fetch(`${API_URL}/start-detection`, {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to start detection");
      }

      setIsCameraOn(true);
      setIsDetecting(true);
      setError("");
    } catch {
      setError("The backend detector could not be started.");
    }
  };

  const handleStopDetection = async () => {
    try {
      await fetch(`${API_URL}/stop-detection`, {
        method: "POST",
      });
    } catch {
      // ignore stop errors and just update UI state
    } finally {
      setIsDetecting(false);
      setIsCameraOn(false);
    }
  };

  const handleViewResult = () => {
    setActiveTab("result");
  };

  return (
    <div style={styles.container}>
      <div style={styles.wrapper}>
        <div style={styles.header}>
          <div>
            <p style={styles.eyebrow}>AI Wellness Monitor</p>
            <h1 style={styles.title}>Stress Detection System</h1>
          </div>
          <button style={styles.primaryButton} onClick={handleStartDetection}>
            Start Detection
          </button>
        </div>

        <div style={styles.tabBar}>
          {TABS.map((tab) => (
            <button
              key={tab.key}
              style={
                activeTab === tab.key
                  ? { ...styles.tabButton, ...styles.tabButtonActive }
                  : styles.tabButton
              }
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && <p style={styles.error}>{error}</p>}

        {activeTab === "home" && (
          <section style={styles.homePanel}>
            <div>
              <p style={styles.kicker}>Welcome</p>
              <h2 style={styles.sectionTitle}>AI Stress Detection System</h2>
              <p style={styles.description}>
                This system detects facial expressions and estimates stress
                levels in real time to support early awareness and better
                wellbeing.
              </p>
              <button
                style={styles.primaryButton}
                onClick={handleStartDetection}
              >
                Start Detection
              </button>
            </div>
            <div style={styles.homeCard}>
              <p style={styles.homeCardLabel}>Current Mood</p>
              <h3>{currentData.emotion}</h3>
              <p>{currentData.confidence}% confidence</p>
              <span
                style={
                  currentData.status === "Stressed"
                    ? styles.badgeDanger
                    : styles.badgeSuccess
                }
              >
                {currentData.status}
              </span>
            </div>
          </section>
        )}

        {activeTab === "detection" && (
          <section style={styles.panel}>
            <div style={styles.cameraCard}>
              <div style={styles.cameraHeader}>
                <h2 style={styles.sectionTitle}>Live Camera</h2>
                <div>
                  <button
                    style={styles.secondaryButton}
                    onClick={
                      isDetecting ? handleStopDetection : handleStartDetection
                    }
                  >
                    {isDetecting ? "Stop Detection" : "Start Detecting"}
                  </button>
                  <button
                    style={styles.secondaryButton}
                    onClick={handleViewResult}
                  >
                    View Result
                  </button>
                </div>
              </div>
              <div style={styles.videoFrame}>
                {isCameraOn ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={styles.video}
                  />
                ) : (
                  <div style={styles.videoPlaceholder}>
                    <p>Camera is off</p>
                    <button
                      style={styles.primaryButton}
                      onClick={() => setIsCameraOn(true)}
                    >
                      Open Camera
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div style={styles.sidebarCard}>
              <StressCard data={currentData} />
            </div>
          </section>
        )}

        {activeTab === "result" && (
          <section style={styles.panel}>
            <div style={styles.resultCard}>
              <p style={styles.kicker}>Latest Result</p>
              <h2 style={styles.sectionTitle}>{currentData.emotion}</h2>
              <p style={styles.resultValue}>
                {currentData.confidence}% confidence
              </p>
              <p
                style={
                  currentData.status === "Stressed"
                    ? styles.resultStatusDanger
                    : styles.resultStatusSuccess
                }
              >
                {currentData.status}
              </p>
              <button
                style={styles.primaryButton}
                onClick={() => setActiveTab("history")}
              >
                See History
              </button>
            </div>
          </section>
        )}

        {activeTab === "history" && (
          <section style={styles.panel}>
            <div style={styles.historyCard}>
              <div style={styles.cameraHeader}>
                <h2 style={styles.sectionTitle}>Detection History</h2>
                <button
                  style={styles.secondaryButton}
                  onClick={() => setActiveTab("result")}
                >
                  View Result
                </button>
              </div>
              {loading ? (
                <p>Loading history...</p>
              ) : (
                <HistoryTable data={history} />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: "100vh",
    background: "linear-gradient(180deg, #f7f9fc 0%, #eef4ff 100%)",
    padding: "24px 16px",
    fontFamily: "Inter, Arial, sans-serif",
  },
  wrapper: {
    maxWidth: 1200,
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  eyebrow: {
    margin: 0,
    color: "#5b6bfa",
    fontSize: 14,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  title: {
    margin: 0,
    color: "#11214d",
    fontSize: "2rem",
  },
  primaryButton: {
    background: "#5b6bfa",
    color: "white",
    border: "none",
    borderRadius: 999,
    padding: "12px 18px",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    background: "white",
    color: "#11214d",
    border: "1px solid #d8defd",
    borderRadius: 999,
    padding: "10px 14px",
    fontWeight: 600,
    cursor: "pointer",
    marginLeft: 8,
  },
  tabBar: {
    display: "flex",
    gap: 8,
    background: "#eef2ff",
    padding: 6,
    borderRadius: 999,
    width: "fit-content",
    marginBottom: 18,
  },
  tabButton: {
    border: "none",
    background: "transparent",
    padding: "10px 16px",
    borderRadius: 999,
    fontWeight: 600,
    color: "#5a678e",
    cursor: "pointer",
  },
  tabButtonActive: {
    background: "white",
    color: "#11214d",
    boxShadow: "0 2px 8px rgba(17,33,77,0.1)",
  },
  error: {
    color: "#c0392b",
    background: "#fff5f5",
    padding: "10px 12px",
    borderRadius: 8,
    marginBottom: 12,
  },
  homePanel: {
    background: "white",
    borderRadius: 18,
    padding: "48px 32px",
    boxShadow: "0 10px 40px rgba(17,33,77,0.08)",
    display: "grid",
    gridTemplateColumns: "1.2fr 0.8fr",
    gap: 24,
    alignItems: "center",
  },
  kicker: {
    color: "#5b6bfa",
    fontWeight: 700,
    margin: 0,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  sectionTitle: {
    margin: "6px 0",
    color: "#11214d",
  },
  description: {
    color: "#4b5a7a",
    lineHeight: 1.6,
    maxWidth: 560,
  },
  homeCard: {
    background: "linear-gradient(135deg, #f8faff, #eef3ff)",
    borderRadius: 16,
    padding: 24,
    textAlign: "center",
  },
  homeCardLabel: {
    margin: 0,
    color: "#5b6bfa",
    fontWeight: 700,
  },
  badgeSuccess: {
    display: "inline-block",
    background: "#e8f8ef",
    color: "#1f7a4d",
    padding: "6px 10px",
    borderRadius: 999,
    fontWeight: 700,
  },
  badgeDanger: {
    display: "inline-block",
    background: "#ffe7e7",
    color: "#c0392b",
    padding: "6px 10px",
    borderRadius: 999,
    fontWeight: 700,
  },
  panel: {
    display: "grid",
    gridTemplateColumns: "1.5fr 0.9fr",
    gap: 18,
  },
  cameraCard: {
    background: "white",
    borderRadius: 18,
    padding: 18,
    boxShadow: "0 10px 40px rgba(17,33,77,0.08)",
  },
  cameraHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  videoFrame: {
    background: "#0f172a",
    borderRadius: 16,
    minHeight: 450,
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  video: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  videoPlaceholder: {
    textAlign: "center",
    color: "white",
  },
  sidebarCard: {
    background: "white",
    borderRadius: 18,
    padding: 18,
    boxShadow: "0 10px 40px rgba(17,33,77,0.08)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  resultCard: {
    background: "white",
    borderRadius: 18,
    padding: 32,
    boxShadow: "0 10px 40px rgba(17,33,77,0.08)",
    textAlign: "center",
  },
  resultValue: {
    fontSize: 28,
    fontWeight: 700,
    color: "#11214d",
    margin: "10px 0",
  },
  resultStatusDanger: {
    color: "#c0392b",
    fontWeight: 700,
    fontSize: 18,
  },
  resultStatusSuccess: {
    color: "#1f7a4d",
    fontWeight: 700,
    fontSize: 18,
  },
  historyCard: {
    background: "white",
    borderRadius: 18,
    padding: 18,
    boxShadow: "0 10px 40px rgba(17,33,77,0.08)",
  },
};

export default Dashboard;

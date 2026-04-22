import { useState, useEffect, useCallback } from "react";
import { io } from "socket.io-client";
import axios from "axios";
import PlaceOrder from "./components/PlaceOrder";
import OrderList from "./components/OrderList";
import KafkaInfo from "./components/KafkaInfo";

// Connect to the Order Consumer's socket (port 5001)
const socket = io("http://localhost:5001");

const TABS = ["🛒 Place Order", "📦 Live Orders", "⚡ How It Works"];

export default function App() {
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState(0);
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [eventLog, setEventLog] = useState([]);

  // ─── Toast helper ──────────────────────────────────────────────────────────
  const addToast = useCallback((message, type = "info") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const addEventLog = useCallback((event) => {
    setEventLog((prev) => [
      { ...event, id: Date.now() },
      ...prev.slice(0, 19), // keep last 20 events
    ]);
  }, []);

  // ─── Socket.io Listeners ───────────────────────────────────────────────────
  useEffect(() => {
    socket.on("connect", () => {
      setConnected(true);
      console.log("🔌 Connected to Socket.io");
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    // New order created by Order Consumer after reading from Kafka
    socket.on("order:new", (order) => {
      console.log("📦 New order received via socket:", order.orderId);
      setOrders((prev) => [order, ...prev]);
      addToast(`New order ${order.orderId} placed by ${order.customerName}!`, "success");
      addEventLog({
        type: "ORDER_PLACED",
        orderId: order.orderId,
        detail: `${order.customerName} placed an order · ₹${order.totalAmount}`,
      });
      // Auto-switch to live orders tab
      setActiveTab(1);
    });

    // Status update from Order Consumer
    socket.on("order:updated", ({ orderId, status, message, statusHistory }) => {
      console.log(`📡 Order ${orderId} updated to ${status}`);
      setOrders((prev) =>
        prev.map((o) =>
          o.orderId === orderId ? { ...o, status, statusHistory } : o
        )
      );
      addToast(`${orderId} → ${status}`, "info");
      addEventLog({
        type: "STATUS_UPDATE",
        orderId,
        detail: `Status → ${status}: ${message}`,
      });
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("order:new");
      socket.off("order:updated");
    };
  }, [addToast, addEventLog]);

  // ─── Load existing orders on mount ────────────────────────────────────────
  useEffect(() => {
    axios
      .get("/api/orders")
      .then((res) => setOrders(res.data.orders))
      .catch((err) => console.error("Failed to load orders:", err));
  }, []);

  // ─── Update order status ───────────────────────────────────────────────────
  const updateStatus = async (orderId, status) => {
    try {
      await axios.post(`/api/orders/${orderId}/status`, { status });
      addToast(`Status update sent to Kafka: ${status}`, "success");
    } catch (err) {
      addToast("Failed to update status", "error");
    }
  };

  return (
    <div style={styles.root}>
      {/* ── Header ── */}
      <header style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.logo}>
            <span style={styles.logoIcon}>⚡</span>
            <div>
              <div style={styles.logoText}>KafkaEats</div>
              <div style={styles.logoSub}>Real-Time Order Tracking</div>
            </div>
          </div>

          <div style={styles.headerRight}>
            {/* Kafka event log badge */}
            <div style={styles.eventBadge}>
              <span style={styles.eventCount}>{eventLog.length}</span>
              <span style={styles.eventLabel}>Kafka Events</span>
            </div>

            {/* Socket connection status */}
            <div style={styles.connectionStatus}>
              <span
                style={{
                  ...styles.dot,
                  background: connected ? "var(--green)" : "var(--red)",
                  boxShadow: connected ? "0 0 8px var(--green)" : "none",
                }}
              />
              <span style={styles.connectionText}>
                {connected ? "Live" : "Offline"}
              </span>
            </div>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div style={styles.tabs}>
          {TABS.map((tab, i) => (
            <button
              key={i}
              style={{ ...styles.tab, ...(activeTab === i ? styles.tabActive : {}) }}
              onClick={() => setActiveTab(i)}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      {/* ── Main content ── */}
      <main style={styles.main}>
        {activeTab === 0 && (
          <PlaceOrder onOrderPlaced={() => setActiveTab(1)} />
        )}
        {activeTab === 1 && (
          <OrderList orders={orders} onUpdateStatus={updateStatus} eventLog={eventLog} />
        )}
        {activeTab === 2 && <KafkaInfo />}
      </main>

      {/* ── Toast Notifications ── */}
      <div style={styles.toastContainer}>
        {toasts.map((toast) => (
          <div
            key={toast.id}
            style={{
              ...styles.toast,
              borderColor:
                toast.type === "success"
                  ? "var(--green)"
                  : toast.type === "error"
                  ? "var(--red)"
                  : "var(--accent)",
            }}
          >
            <span style={{ fontSize: 16 }}>
              {toast.type === "success" ? "✅" : toast.type === "error" ? "❌" : "📡"}
            </span>
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  root: {
    minHeight: "100vh",
    background: "var(--bg)",
  },
  header: {
    borderBottom: "1px solid var(--border)",
    background: "rgba(10,10,15,0.95)",
    backdropFilter: "blur(12px)",
    position: "sticky",
    top: 0,
    zIndex: 100,
  },
  headerInner: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "16px 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  logoIcon: {
    fontSize: 28,
    background: "var(--accent)",
    width: 44,
    height: 44,
    borderRadius: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontFamily: "var(--font-display)",
    fontSize: 20,
    fontWeight: 800,
    color: "var(--text)",
    letterSpacing: "-0.5px",
  },
  logoSub: {
    fontSize: 11,
    color: "var(--text-muted)",
    letterSpacing: "0.5px",
    textTransform: "uppercase",
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },
  eventBadge: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: "6px 12px",
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  eventCount: {
    fontFamily: "var(--font-display)",
    fontWeight: 700,
    color: "var(--accent)",
    fontSize: 16,
  },
  eventLabel: {
    fontSize: 11,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  },
  connectionStatus: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 14px",
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    display: "inline-block",
  },
  connectionText: {
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text-muted)",
  },
  tabs: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "0 24px",
    display: "flex",
    gap: 4,
  },
  tab: {
    background: "none",
    border: "none",
    borderBottom: "2px solid transparent",
    color: "var(--text-muted)",
    fontFamily: "var(--font-body)",
    fontSize: 14,
    fontWeight: 500,
    padding: "10px 16px",
    cursor: "pointer",
    transition: "all 0.15s",
    marginBottom: "-1px",
  },
  tabActive: {
    color: "var(--accent)",
    borderBottomColor: "var(--accent)",
  },
  main: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "32px 24px",
  },
  toastContainer: {
    position: "fixed",
    bottom: 24,
    right: 24,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    zIndex: 999,
    maxWidth: 360,
  },
  toast: {
    background: "var(--bg-card)",
    border: "1px solid",
    borderRadius: 10,
    padding: "12px 16px",
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text)",
    display: "flex",
    alignItems: "center",
    gap: 8,
    boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
    animation: "fadeUp 0.3s ease both",
  },
};

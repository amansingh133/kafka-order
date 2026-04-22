import { useState } from "react";
import axios from "axios";

const MENU_ITEMS = [
  { name: "Butter Chicken", price: 280, emoji: "🍛" },
  { name: "Paneer Tikka", price: 220, emoji: "🧆" },
  { name: "Biryani", price: 320, emoji: "🍚" },
  { name: "Dal Makhani", price: 180, emoji: "🫕" },
  { name: "Naan (2 pcs)", price: 60, emoji: "🫓" },
  { name: "Mango Lassi", price: 80, emoji: "🥤" },
];

export default function PlaceOrder({ onOrderPlaced }) {
  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    deliveryAddress: "",
  });
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState(null);

  const totalItems = Object.values(cart).reduce((a, b) => a + b, 0);
  const totalAmount = MENU_ITEMS.reduce(
    (sum, item) => sum + (cart[item.name] || 0) * item.price,
    0
  );

  const updateCart = (itemName, delta) => {
    setCart((prev) => {
      const current = prev[itemName] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const { [itemName]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemName]: next };
    });
  };

  const handleSubmit = async () => {
    if (!form.customerName || !form.customerEmail || !form.deliveryAddress) {
      setError("Please fill in all fields.");
      return;
    }
    if (totalItems === 0) {
      setError("Please add at least one item to your cart.");
      return;
    }

    const items = MENU_ITEMS.filter((i) => cart[i.name]).map((i) => ({
      name: i.name,
      quantity: cart[i.name],
      price: i.price,
    }));

    setLoading(true);
    setError(null);

    try {
      const res = await axios.post("/api/orders", { ...form, items });
      setSuccess(res.data.orderId);
      setCart({});
      setForm({ customerName: "", customerEmail: "", deliveryAddress: "" });
      setTimeout(onOrderPlaced, 1500);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to place order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.grid}>
      {/* ── Left: Menu ── */}
      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Menu</h2>
          <span style={styles.sectionBadge}>{MENU_ITEMS.length} items</span>
        </div>

        <div style={styles.menuGrid}>
          {MENU_ITEMS.map((item) => {
            const qty = cart[item.name] || 0;
            return (
              <div key={item.name} style={{ ...styles.menuCard, ...(qty > 0 ? styles.menuCardActive : {}) }}>
                <div style={styles.menuEmoji}>{item.emoji}</div>
                <div style={styles.menuName}>{item.name}</div>
                <div style={styles.menuPrice}>₹{item.price}</div>
                <div style={styles.menuControls}>
                  {qty === 0 ? (
                    <button style={styles.addBtn} onClick={() => updateCart(item.name, 1)}>
                      + Add
                    </button>
                  ) : (
                    <div style={styles.qtyControls}>
                      <button style={styles.qtyBtn} onClick={() => updateCart(item.name, -1)}>−</button>
                      <span style={styles.qtyNum}>{qty}</span>
                      <button style={styles.qtyBtn} onClick={() => updateCart(item.name, 1)}>+</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Right: Customer Details + Cart ── */}
      <div style={styles.sidebar}>
        {/* Customer form */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Your Details</h2>
          {["customerName", "customerEmail", "deliveryAddress"].map((field) => (
            <div key={field} style={styles.fieldGroup}>
              <label style={styles.label}>
                {field === "customerName" ? "Full Name" : field === "customerEmail" ? "Email" : "Delivery Address"}
              </label>
              <input
                style={styles.input}
                type={field === "customerEmail" ? "email" : "text"}
                placeholder={
                  field === "customerName" ? "Rahul Sharma"
                  : field === "customerEmail" ? "rahul@example.com"
                  : "123, MG Road, Bengaluru"
                }
                value={form[field]}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
              />
            </div>
          ))}
        </div>

        {/* Order summary */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Order Summary</h2>
          {totalItems === 0 ? (
            <p style={styles.emptyCart}>No items in cart yet</p>
          ) : (
            <>
              {MENU_ITEMS.filter((i) => cart[i.name]).map((item) => (
                <div key={item.name} style={styles.cartRow}>
                  <span>{item.emoji} {item.name} × {cart[item.name]}</span>
                  <span style={styles.cartRowPrice}>₹{item.price * cart[item.name]}</span>
                </div>
              ))}
              <div style={styles.totalRow}>
                <span>Total</span>
                <span style={styles.totalAmount}>₹{totalAmount}</span>
              </div>
            </>
          )}
        </div>

        {/* Kafka flow info */}
        <div style={styles.kafkaNote}>
          <div style={styles.kafkaNoteTitle}>⚡ What happens when you order?</div>
          <div style={styles.kafkaSteps}>
            <div style={styles.kafkaStep}><span style={styles.stepNum}>1</span> Express API produces event to Kafka topic</div>
            <div style={styles.kafkaStep}><span style={styles.stepNum}>2</span> Order Consumer reads & saves to MongoDB</div>
            <div style={styles.kafkaStep}><span style={styles.stepNum}>3</span> Notification Consumer sends email alert</div>
            <div style={styles.kafkaStep}><span style={styles.stepNum}>4</span> Socket.io pushes update to this UI</div>
          </div>
        </div>

        {error && <div style={styles.errorBox}>❌ {error}</div>}
        {success && (
          <div style={styles.successBox}>
            ✅ Order <strong>{success}</strong> placed! Redirecting to Live Orders...
          </div>
        )}

        <button
          style={{ ...styles.submitBtn, ...(loading ? styles.submitBtnDisabled : {}) }}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <span style={styles.spinner} />
          ) : (
            "🚀 Place Order via Kafka"
          )}
        </button>
      </div>
    </div>
  );
}

const styles = {
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 360px",
    gap: 24,
    alignItems: "start",
  },
  section: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    padding: 24,
    marginBottom: 16,
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },
  sectionTitle: {
    fontFamily: "var(--font-display)",
    fontSize: 18,
    fontWeight: 700,
    color: "var(--text)",
  },
  sectionBadge: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "2px 8px",
    fontSize: 11,
    color: "var(--text-muted)",
  },
  menuGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
    gap: 12,
  },
  menuCard: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: 16,
    textAlign: "center",
    transition: "border-color 0.2s, box-shadow 0.2s",
    cursor: "default",
  },
  menuCardActive: {
    borderColor: "var(--accent)",
    boxShadow: "0 0 0 1px var(--accent), 0 4px 16px var(--accent-glow)",
  },
  menuEmoji: { fontSize: 28, marginBottom: 8 },
  menuName: { fontSize: 13, fontWeight: 500, color: "var(--text)", marginBottom: 4 },
  menuPrice: { fontSize: 13, color: "var(--text-muted)", marginBottom: 12 },
  menuControls: { display: "flex", justifyContent: "center" },
  addBtn: {
    background: "var(--accent)",
    border: "none",
    borderRadius: 6,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    padding: "5px 14px",
    cursor: "pointer",
    fontFamily: "var(--font-body)",
  },
  qtyControls: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "var(--bg-card)",
    border: "1px solid var(--border-bright)",
    borderRadius: 6,
    padding: "2px 6px",
  },
  qtyBtn: {
    background: "none",
    border: "none",
    color: "var(--accent)",
    fontSize: 16,
    fontWeight: 700,
    cursor: "pointer",
    padding: "0 2px",
    lineHeight: 1,
  },
  qtyNum: { fontSize: 14, fontWeight: 600, color: "var(--text)", minWidth: 16, textAlign: "center" },
  sidebar: {},
  fieldGroup: { marginBottom: 14 },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 500,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    marginBottom: 6,
  },
  input: {
    width: "100%",
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--text)",
    fontFamily: "var(--font-body)",
    fontSize: 14,
    padding: "10px 12px",
    outline: "none",
    transition: "border-color 0.15s",
  },
  emptyCart: { color: "var(--text-dim)", fontSize: 13, textAlign: "center", padding: "12px 0" },
  cartRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13,
    color: "var(--text-muted)",
    padding: "4px 0",
    borderBottom: "1px solid var(--border)",
  },
  cartRowPrice: { color: "var(--text)", fontWeight: 500 },
  totalRow: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: 10,
    fontWeight: 600,
    fontSize: 15,
  },
  totalAmount: { color: "var(--accent)", fontFamily: "var(--font-display)", fontSize: 18 },
  kafkaNote: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: 16,
    marginBottom: 16,
  },
  kafkaNoteTitle: { fontSize: 12, fontWeight: 700, color: "var(--accent)", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.5px" },
  kafkaSteps: { display: "flex", flexDirection: "column", gap: 7 },
  kafkaStep: { display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: "var(--text-muted)" },
  stepNum: {
    background: "var(--accent)",
    color: "#fff",
    borderRadius: "50%",
    width: 18,
    height: 18,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 10,
    fontWeight: 700,
    flexShrink: 0,
    marginTop: 1,
  },
  errorBox: {
    background: "rgba(239,68,68,0.1)",
    border: "1px solid var(--red)",
    borderRadius: 8,
    padding: "10px 14px",
    fontSize: 13,
    color: "#fca5a5",
    marginBottom: 12,
  },
  successBox: {
    background: "var(--green-glow)",
    border: "1px solid var(--green)",
    borderRadius: 8,
    padding: "10px 14px",
    fontSize: 13,
    color: "#86efac",
    marginBottom: 12,
  },
  submitBtn: {
    width: "100%",
    background: "var(--accent)",
    border: "none",
    borderRadius: 10,
    color: "#fff",
    fontFamily: "var(--font-display)",
    fontSize: 15,
    fontWeight: 700,
    padding: "14px",
    cursor: "pointer",
    transition: "opacity 0.15s",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnDisabled: { opacity: 0.5, cursor: "not-allowed" },
  spinner: {
    width: 18,
    height: 18,
    border: "2px solid rgba(255,255,255,0.3)",
    borderTopColor: "#fff",
    borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
    display: "inline-block",
  },
};

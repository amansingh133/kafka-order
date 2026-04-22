import { useState } from "react";

const STATUS_CONFIG = {
  PLACED:           { label: "Placed",           emoji: "🛒", color: "#7c3aed", bg: "rgba(124,58,237,0.1)" },
  CONFIRMED:        { label: "Confirmed",         emoji: "✅", color: "#2563eb", bg: "rgba(37,99,235,0.1)" },
  PREPARING:        { label: "Preparing",         emoji: "👨‍🍳", color: "#d97706", bg: "rgba(217,119,6,0.1)"  },
  OUT_FOR_DELIVERY: { label: "Out for Delivery",  emoji: "🛵", color: "#0891b2", bg: "rgba(8,145,178,0.1)"  },
  DELIVERED:        { label: "Delivered",         emoji: "🎉", color: "#16a34a", bg: "rgba(22,163,74,0.1)"  },
  CANCELLED:        { label: "Cancelled",         emoji: "❌", color: "#dc2626", bg: "rgba(220,38,38,0.1)"  },
};

const NEXT_STATUS = {
  PLACED:           "CONFIRMED",
  CONFIRMED:        "PREPARING",
  PREPARING:        "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

export default function OrderList({ orders, onUpdateStatus, eventLog }) {
  const [expandedOrder, setExpandedOrder] = useState(null);

  if (orders.length === 0) {
    return (
      <div style={styles.empty}>
        <div style={styles.emptyIcon}>📦</div>
        <div style={styles.emptyTitle}>No orders yet</div>
        <div style={styles.emptyText}>Place an order from the first tab to see it appear here in real-time via Kafka</div>
      </div>
    );
  }

  return (
    <div style={styles.layout}>
      {/* ── Orders ── */}
      <div style={styles.ordersCol}>
        <div style={styles.colHeader}>
          <h2 style={styles.colTitle}>Live Orders</h2>
          <span style={styles.badge}>{orders.length}</span>
        </div>

        <div style={styles.ordersList}>
          {orders.map((order) => {
            const sc = STATUS_CONFIG[order.status] || STATUS_CONFIG.PLACED;
            const nextStatus = NEXT_STATUS[order.status];
            const isExpanded = expandedOrder === order.orderId;

            return (
              <div key={order.orderId} style={styles.orderCard}>
                {/* Card header */}
                <div style={styles.cardHeader} onClick={() => setExpandedOrder(isExpanded ? null : order.orderId)}>
                  <div style={styles.orderIdRow}>
                    <span style={styles.orderId}>{order.orderId}</span>
                    <span
                      style={{
                        ...styles.statusPill,
                        color: sc.color,
                        background: sc.bg,
                        borderColor: sc.color + "44",
                      }}
                    >
                      {sc.emoji} {sc.label}
                    </span>
                  </div>
                  <div style={styles.customerRow}>
                    <span style={styles.customerName}>{order.customerName}</span>
                    <span style={styles.amount}>₹{order.totalAmount}</span>
                  </div>
                  <div style={styles.metaRow}>
                    <span style={styles.meta}>{order.items?.length} items</span>
                    <span style={styles.meta}>{order.deliveryAddress}</span>
                    <span style={styles.expandHint}>{isExpanded ? "▲ collapse" : "▼ details"}</span>
                  </div>
                </div>

                {/* Expanded: status history + next action */}
                {isExpanded && (
                  <div style={styles.expandedBody}>
                    {/* Items */}
                    <div style={styles.expandSection}>
                      <div style={styles.expandTitle}>Items Ordered</div>
                      {order.items?.map((item, i) => (
                        <div key={i} style={styles.itemRow}>
                          <span>{item.name} × {item.quantity}</span>
                          <span style={{ color: "var(--text-muted)" }}>₹{item.price * item.quantity}</span>
                        </div>
                      ))}
                    </div>

                    {/* Status Timeline */}
                    <div style={styles.expandSection}>
                      <div style={styles.expandTitle}>Status Timeline</div>
                      <div style={styles.timeline}>
                        {(order.statusHistory || []).map((h, i) => {
                          const hsc = STATUS_CONFIG[h.status] || STATUS_CONFIG.PLACED;
                          return (
                            <div key={i} style={styles.timelineItem}>
                              <div style={{ ...styles.timelineDot, background: hsc.color }} />
                              <div>
                                <div style={{ ...styles.timelineStatus, color: hsc.color }}>
                                  {hsc.emoji} {hsc.label}
                                </div>
                                <div style={styles.timelineMsg}>{h.message}</div>
                                <div style={styles.timelineTime}>
                                  {new Date(h.timestamp).toLocaleTimeString()}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Advance Status Button */}
                    {nextStatus && (
                      <button
                        style={styles.advanceBtn}
                        onClick={() => onUpdateStatus(order.orderId, nextStatus)}
                      >
                        ⚡ Advance to {STATUS_CONFIG[nextStatus].emoji} {STATUS_CONFIG[nextStatus].label}
                        <span style={styles.advanceSub}> → Produces Kafka event</span>
                      </button>
                    )}
                    {order.status === "DELIVERED" && (
                      <div style={styles.deliveredMsg}>🎉 Order successfully delivered!</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Kafka Event Log ── */}
      <div style={styles.eventLogCol}>
        <div style={styles.colHeader}>
          <h2 style={styles.colTitle}>Kafka Event Log</h2>
          <div style={styles.liveDot}>
            <span style={styles.livePulse} />
            LIVE
          </div>
        </div>

        <div style={styles.eventLog}>
          {eventLog.length === 0 ? (
            <div style={styles.noEvents}>Waiting for Kafka events...</div>
          ) : (
            eventLog.map((event) => (
              <div key={event.id} style={styles.eventItem}>
                <div
                  style={{
                    ...styles.eventType,
                    color: event.type === "ORDER_PLACED" ? "var(--accent)" : "var(--blue)",
                  }}
                >
                  {event.type === "ORDER_PLACED" ? "📥 ORDER_PLACED" : "🔄 STATUS_UPDATE"}
                </div>
                <div style={styles.eventOrderId}>{event.orderId}</div>
                <div style={styles.eventDetail}>{event.detail}</div>
                <div style={styles.eventTime}>{new Date(event.id).toLocaleTimeString()}</div>
              </div>
            ))
          )}
        </div>

        {/* Architecture reminder */}
        <div style={styles.archBox}>
          <div style={styles.archTitle}>Architecture Flow</div>
          <div style={styles.archFlow}>
            <div style={styles.archNode}>React UI</div>
            <div style={styles.archArrow}>→</div>
            <div style={styles.archNode}>Express</div>
            <div style={styles.archArrow}>→</div>
            <div style={{ ...styles.archNode, ...styles.archNodeKafka }}>Kafka</div>
            <div style={styles.archArrow}>→</div>
            <div style={styles.archNode}>Consumers</div>
            <div style={styles.archArrow}>→</div>
            <div style={styles.archNode}>MongoDB</div>
          </div>
          <div style={styles.archFlow}>
            <div style={styles.archNodeSocket}>Socket.io pushes real-time updates back to React</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  layout: {
    display: "grid",
    gridTemplateColumns: "1fr 320px",
    gap: 24,
    alignItems: "start",
  },
  ordersCol: {},
  colHeader: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  colTitle: {
    fontFamily: "var(--font-display)",
    fontSize: 18,
    fontWeight: 700,
    color: "var(--text)",
  },
  badge: {
    background: "var(--accent)",
    color: "#fff",
    borderRadius: 20,
    padding: "1px 9px",
    fontSize: 12,
    fontWeight: 700,
  },
  liveDot: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 10,
    fontWeight: 700,
    color: "var(--green)",
    letterSpacing: "1px",
    position: "relative",
  },
  livePulse: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    background: "var(--green)",
    display: "inline-block",
    boxShadow: "0 0 6px var(--green)",
  },
  ordersList: { display: "flex", flexDirection: "column", gap: 12 },
  orderCard: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    overflow: "hidden",
    transition: "border-color 0.2s",
    animation: "fadeUp 0.3s ease both",
  },
  cardHeader: {
    padding: "16px 20px",
    cursor: "pointer",
  },
  orderIdRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  orderId: {
    fontFamily: "var(--font-display)",
    fontSize: 15,
    fontWeight: 700,
    color: "var(--text)",
    letterSpacing: "0.5px",
  },
  statusPill: {
    fontSize: 11,
    fontWeight: 600,
    padding: "3px 10px",
    borderRadius: 20,
    border: "1px solid",
    letterSpacing: "0.3px",
  },
  customerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  customerName: { fontSize: 14, fontWeight: 500, color: "var(--text)" },
  amount: {
    fontFamily: "var(--font-display)",
    fontSize: 15,
    fontWeight: 700,
    color: "var(--accent)",
  },
  metaRow: { display: "flex", gap: 16, alignItems: "center" },
  meta: { fontSize: 11, color: "var(--text-dim)" },
  expandHint: { fontSize: 10, color: "var(--text-dim)", marginLeft: "auto" },
  expandedBody: {
    borderTop: "1px solid var(--border)",
    padding: "16px 20px",
    background: "var(--bg-elevated)",
  },
  expandSection: { marginBottom: 16 },
  expandTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.8px",
    marginBottom: 8,
  },
  itemRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13,
    color: "var(--text)",
    padding: "3px 0",
  },
  timeline: { display: "flex", flexDirection: "column", gap: 10 },
  timelineItem: {
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
    animation: "slide-in 0.3s ease both",
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    marginTop: 5,
    flexShrink: 0,
  },
  timelineStatus: { fontSize: 12, fontWeight: 600, marginBottom: 1 },
  timelineMsg: { fontSize: 11, color: "var(--text-muted)" },
  timelineTime: { fontSize: 10, color: "var(--text-dim)" },
  advanceBtn: {
    width: "100%",
    background: "linear-gradient(135deg, var(--accent), #e05a28)",
    border: "none",
    borderRadius: 8,
    color: "#fff",
    fontFamily: "var(--font-body)",
    fontSize: 13,
    fontWeight: 600,
    padding: "10px 16px",
    cursor: "pointer",
    textAlign: "left",
  },
  advanceSub: { opacity: 0.7, fontSize: 11 },
  deliveredMsg: {
    textAlign: "center",
    color: "var(--green)",
    fontSize: 14,
    fontWeight: 600,
    padding: "8px",
  },
  empty: {
    textAlign: "center",
    padding: "80px 24px",
  },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 700, marginBottom: 8 },
  emptyText: { color: "var(--text-muted)", fontSize: 14, maxWidth: 320, margin: "0 auto" },
  eventLogCol: {},
  eventLog: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    overflow: "hidden",
    marginBottom: 16,
    maxHeight: 400,
    overflowY: "auto",
  },
  noEvents: {
    padding: 24,
    textAlign: "center",
    color: "var(--text-dim)",
    fontSize: 12,
  },
  eventItem: {
    padding: "12px 16px",
    borderBottom: "1px solid var(--border)",
    animation: "slideIn 0.2s ease both",
  },
  eventType: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.5px",
    marginBottom: 2,
  },
  eventOrderId: {
    fontFamily: "var(--font-display)",
    fontSize: 13,
    fontWeight: 700,
    color: "var(--text)",
    marginBottom: 2,
  },
  eventDetail: { fontSize: 11, color: "var(--text-muted)", marginBottom: 2 },
  eventTime: { fontSize: 10, color: "var(--text-dim)" },
  archBox: {
    background: "var(--bg-card)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: 16,
  },
  archTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.8px",
    marginBottom: 12,
  },
  archFlow: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: 8,
  },
  archNode: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 5,
    padding: "3px 8px",
    fontSize: 10,
    color: "var(--text-muted)",
  },
  archNodeKafka: {
    borderColor: "var(--accent)",
    color: "var(--accent)",
    fontWeight: 700,
  },
  archArrow: { color: "var(--text-dim)", fontSize: 10 },
  archNodeSocket: {
    fontSize: 10,
    color: "var(--blue)",
    fontStyle: "italic",
  },
};

import { useState } from "react";
import { ref, update } from "firebase/database";
import { db } from "../firebase/config";

const RESERVATION_MINUTES = 5;

export default function SlotCard({
  stationId,
  slotId,
  slot,
  currentUser,
  now,
}) {
  const [busy, setBusy] = useState(false);

  const isReservedByMe =
    slot.status === "RESERVED" && slot.reservedBy === currentUser.uid;
  const isReservedByOther =
    slot.status === "RESERVED" && slot.reservedBy !== currentUser.uid;

  const remainingMs = Math.max(0, (slot.expiresAt || 0) - now);
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  const formattedTimer = `${mins}:${String(secs).padStart(2, "0")}`;

  const handleReserve = async () => {
    setBusy(true);
    try {
      const otp = String(Math.floor(1000 + Math.random() * 9000));
      const expiresAt = Date.now() + RESERVATION_MINUTES * 60 * 1000;
      const slotRef = ref(db, `stations/${stationId}/slots/${slotId}`);

      await update(slotRef, {
        status: "RESERVED",
        otp,
        reservedBy: currentUser.uid,
        expiresAt,
      });
    } catch (err) {
      alert(`Reservation failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const slotRef = ref(db, `stations/${stationId}/slots/${slotId}`);
      await update(slotRef, {
        status: "READY",
        otp: null,
        reservedBy: null,
        expiresAt: 0,
      });
    } catch (err) {
      alert(`Cancel failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`slot-card status-${slot.status.toLowerCase()}`}>
      <div className="slot-header">
        <span className="slot-title">{slotId.replace("_", " ").toUpperCase()}</span>
        <span className={`pill pill-${slot.status.toLowerCase()}`}>
          {slot.status}
        </span>
      </div>

      <div className="soc-row">
        <span className="soc-value">{slot.soc ?? 0}%</span>
        <span className="muted">State of Charge</span>
      </div>

      <div className="soc-bar">
        <div
          className="soc-fill"
          style={{ width: `${Math.min(100, Math.max(0, slot.soc || 0))}%` }}
        />
      </div>

      {isReservedByMe && (
        <div className="otp-box">
          <div className="otp-label">KEYPAD OTP (PRESS # TO UNLOCK)</div>
          <div className="otp-code">{slot.otp}</div>
          <div className="otp-timer">
            {remainingMs > 0
              ? `Expires in ${formattedTimer}`
              : "Reservation expired"}
          </div>
        </div>
      )}

      {isReservedByOther && (
        <p className="muted small">Reserved by another rider</p>
      )}

      <div className="slot-actions">
        {slot.status === "READY" && (
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={handleReserve}
          >
            {busy ? "Reserving..." : "Reserve Battery"}
          </button>
        )}

        {isReservedByMe && (
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={handleCancel}
          >
            {busy ? "Canceling..." : "Cancel Reservation"}
          </button>
        )}
      </div>
    </div>
  );
}
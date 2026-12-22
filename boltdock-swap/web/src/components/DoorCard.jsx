import { useState } from "react";
import SlotCard from "./SlotCard";

export default function DoorCard({
  doorId,
  door,
  currentUid,
  nowMs,
  getChargeView,
  onReserve,
  onCancel,
  onTakeBattery,
  onInsertBattery,
  onTogglePinLock,
  onResetDoor,
}) {
  const [showPin, setShowPin] = useState(false);
  const [demoPinInput, setDemoPinInput] = useState("2580");

  const isOnline = Boolean(door.online && nowMs - (door.lastSeen || 0) < 45000);
  const doorLocked = door.lockMode === "LOCKED_PIN";
  const alarmActive = Boolean(door.alarmActive);

  const slotEntries = Object.entries(door.slots || {}).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const [firstEntry, secondEntry] = slotEntries;
  const firstId = firstEntry?.[0];
  const firstSlot = firstEntry?.[1];
  const secondId = secondEntry?.[0];
  const secondSlot = secondEntry?.[1];

  const isReturnTarget = (thisSlot, otherSlot) => {
    if (!thisSlot || !otherSlot) return false;
    return (
      !thisSlot.present &&
      (otherSlot.status === "RESERVED" || !otherSlot.present)
    );
  };

  const renderSlot = (slotId, slot, partnerSlot) => {
    if (!slotId || !slot) return null;
    const { pct, isCharging } = getChargeView(doorId, slotId, slot);
    return (
      <SlotCard
        key={slotId}
        slotId={slotId}
        slot={slot}
        displayPct={pct}
        isCharging={isCharging}
        isOwner={Boolean(currentUid && slot.reservedBy === currentUid)}
        isReturnTarget={isReturnTarget(slot, partnerSlot)}
        doorLocked={doorLocked}
        alarmActive={alarmActive}
        nowMs={nowMs}
        onReserve={(id) => onReserve(doorId, id)}
        onCancel={(id) => onCancel(doorId, id)}
      />
    );
  };

  return (
    <section
      className={`door-card ${alarmActive ? "door-alarm" : ""} ${
        doorLocked ? "door-locked" : ""
      }`}
    >
      <header className="door-header">
        <div>
          <h2>{door.label || doorId}</h2>
          <span className="controller-tag">{door.controller || "ESP32 Node"}</span>
        </div>
        <div className="door-status-badges">
          <span className={`online-badge ${isOnline ? "is-online" : "is-offline"}`}>
            <span className="status-dot" />
            {isOnline ? "ESP32 Online" : "Standby / Offline"}
          </span>
        </div>
      </header>

      {/* Anti-theft siren banner */}
      {alarmActive && (
        <div className="siren-banner" role="alert">
          <span className="siren-icon">!</span>
          <div>
            <strong>SIREN ACTIVE — Battery Missing!</strong>
            <p>
              Place your old battery into the empty bay
              {door.awaitingReturnSlot
                ? ` (${door.awaitingReturnSlot.replace("slot_", "Slot ")})`
                : ""}{" "}
              to silence the alarm and start charging.
            </p>
          </div>
        </div>
      )}

      {/* ESP32 Custom Keypad PIN Lock banner */}
      {doorLocked && (
        <div className="pin-lock-banner">
          <div>
            <strong>Locked via ESP32 Keypad PIN</strong>
            <p>Only this custom PIN can unlock the door right now.</p>
          </div>
          <div className="pin-pill-group">
            <span className="pin-pill">
              PIN: {showPin ? door.customPin || "SET" : "••••"}
            </span>
            {door.customPin && (
              <button
                type="button"
                className="btn-tiny"
                onClick={() => setShowPin((prev) => !prev)}
              >
                {showPin ? "Hide" : "Show"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Side-by-side paired slots */}
      <div className="door-slots-grid">
        {renderSlot(firstId, firstSlot, secondSlot)}
        <div className="swap-arrow" aria-hidden="true">
          <span>⇄</span>
          <small>Swap</small>
        </div>
        {renderSlot(secondId, secondSlot, firstSlot)}
      </div>

      {/* Collapsible bench simulator until ESP32 boards are flashed */}
      <details className="sim-drawer">
        <summary>Bench Test Controls (Simulate Switches &amp; Keypad)</summary>
        <div className="sim-controls">
          <div className="sim-btn-row">
            {slotEntries.map(([sId, sVal]) =>
              sVal.present ? (
                <button
                  key={`take-${sId}`}
                  type="button"
                  className="btn-sim btn-sim-take"
                  disabled={doorLocked}
                  onClick={() => onTakeBattery(doorId, sId)}
                >
                  Take {sId.replace("slot_", "Slot ")}
                </button>
              ) : (
                <button
                  key={`ins-${sId}`}
                  type="button"
                  className="btn-sim btn-sim-insert"
                  disabled={doorLocked}
                  onClick={() => onInsertBattery(doorId, sId)}
                >
                  Insert {sId.replace("slot_", "Slot ")}
                </button>
              )
            )}
          </div>

          <div className="sim-pin-row">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="4-digit PIN"
              value={demoPinInput}
              disabled={doorLocked}
              onChange={(e) => setDemoPinInput(e.target.value.replace(/\D/g, ""))}
            />
            <button
              type="button"
              className="btn-sim btn-sim-pin"
              onClick={() => onTogglePinLock(doorId, !doorLocked, demoPinInput)}
            >
              {doorLocked ? "Unlock Door PIN" : "Lock w/ Keypad PIN"}
            </button>
            <button
              type="button"
              className="btn-sim btn-sim-reset"
              onClick={() => onResetDoor(doorId, firstId, secondId)}
            >
              Reset Door
            </button>
          </div>
        </div>
      </details>
    </section>
  );
}
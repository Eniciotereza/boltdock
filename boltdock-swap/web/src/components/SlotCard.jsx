function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatSlotTitle(slotId) {
  return slotId.replace("slot_", "Slot ");
}

export default function SlotCard({
  slotId,
  slot,
  displayPct,
  isCharging,
  isOwner,
  isReturnTarget,
  doorLocked,
  alarmActive,
  nowMs,
  onReserve,
  onCancel,
}) {
  const hasBattery = Boolean(slot.present);
  const status = !hasBattery ? "EMPTY" : isCharging ? "CHARGING" : slot.status;
  const remainingMs =
    status === "RESERVED" && slot.expiresAt > 0
      ? Math.max(0, slot.expiresAt - nowMs)
      : 0;

  let fillClass = "fill-empty";
  if (status === "READY") fillClass = "fill-ready";
  else if (status === "CHARGING") fillClass = "fill-charging";
  else if (status === "RESERVED") fillClass = "fill-reserved";

  const clampedPct = hasBattery ? Math.min(100, Math.max(0, displayPct)) : 0;

  return (
    <div
      className={`slot-card status-${status.toLowerCase()} ${
        isReturnTarget ? "return-highlight" : ""
      }`}
    >
      <div className="slot-header">
        <span className="slot-title">{formatSlotTitle(slotId)}</span>
        <span className={`status-pill pill-${status.toLowerCase()}`}>
          {status === "CHARGING" ? "CHARGING" : status}
        </span>
      </div>

      {/* Visual vertical battery bay */}
      <div className="battery-bay">
        <div className={`battery-shell ${isCharging ? "is-charging" : ""}`}>
          <div className="battery-cap" />
          <div className="battery-body">
            {hasBattery ? (
              <>
                <div
                  className={`battery-fill ${fillClass}`}
                  style={{ height: `${clampedPct}%` }}
                />
                <div className="battery-segments" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="battery-readout">
                  {isCharging && <span className="bolt-icon">⚡</span>}
                  <strong>{clampedPct}%</strong>
                  <small>{isCharging ? "Sim Est." : status === "READY" ? "Capped 95%" : "Held"}</small>
                </div>
              </>
            ) : (
              <div className="battery-empty-label">
                <span>EMPTY</span>
                <small>
                  {isReturnTarget || alarmActive
                    ? "Drop battery here"
                    : "Return bay"}
                </small>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slot action area */}
      <div className="slot-actions">
        {status === "READY" && hasBattery && (
          <button
            type="button"
            className="btn-slot btn-reserve"
            disabled={doorLocked || alarmActive}
            onClick={() => onReserve(slotId)}
          >
            {doorLocked
              ? "Door PIN-Locked"
              : alarmActive
              ? "Resolve Siren First"
              : "Reserve Battery"}
          </button>
        )}

        {status === "CHARGING" && (
          <div className="slot-note note-charging">
            <span className="spinner-dot" />
            Charging up to 95%... ({clampedPct}%)
          </div>
        )}

        {status === "RESERVED" && isOwner && (
          <div className="otp-panel">
            <div className="otp-row">
              <span>Station OTP</span>
              <span className="otp-timer">{formatCountdown(remainingMs)}</span>
            </div>
            <div className="otp-code">{slot.otp || "----"}</div>
            <button
              type="button"
              className="btn-slot btn-cancel"
              onClick={() => onCancel(slotId)}
            >
              Cancel Reservation
            </button>
          </div>
        )}

        {status === "RESERVED" && !isOwner && (
          <div className="slot-note note-reserved">
            Reserved by another rider · {formatCountdown(remainingMs)}
          </div>
        )}

        {status === "EMPTY" && (
          <div
            className={`slot-note ${
              isReturnTarget || alarmActive ? "note-warning" : "note-empty"
            }`}
          >
            {isReturnTarget || alarmActive
              ? "Insert your battery here to silence/prevent the siren."
              : "Available to accept a returned battery."}
          </div>
        )}
      </div>
    </div>
  );
}
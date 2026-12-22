import { useEffect, useRef, useState } from "react";
import { ref, onValue, update, push, serverTimestamp } from "firebase/database";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import DoorCard from "../components/DoorCard";

const STATION_ID = "AR1";
const START_CHARGE_PCT = 20;
const TARGET_CHARGE_PCT = 95;
const CHARGE_DEMO_MS = 18000; // 18 seconds from 20% -> 95% (easy to demo live)
const RESERVE_DURATION_MS = 5 * 60 * 1000;

export default function Dashboard({ user }) {
  const [station, setStation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Fallback local start times if hardware marks CHARGING without chargeStartedAt
  const localChargeStartRef = useRef({});
  const completedChargeRef = useRef(new Set());
  const expiredClearedRef = useRef(new Set());

  useEffect(() => {
    const stationRef = ref(db, `stations/${STATION_ID}`);
    const unsubscribe = onValue(
      stationRef,
      (snapshot) => {
        setStation(snapshot.val());
        setLoading(false);
        setError("");
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // High-frequency tick so charging bars animate smoothly & timers count down
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, []);

  const getChargeView = (doorId, slotId, slot) => {
    if (!slot || !slot.present) return { pct: 0, isCharging: false };
    const key = `${doorId}/${slotId}`;

    if (slot.status !== "CHARGING") {
      delete localChargeStartRef.current[key];
      const fallback = slot.status === "READY" ? TARGET_CHARGE_PCT : 0;
      const pct =
        typeof slot.chargePct === "number" && slot.chargePct > 0
          ? Math.min(TARGET_CHARGE_PCT, slot.chargePct)
          : fallback;
      return { pct, isCharging: false };
    }

    let startMs = Number(slot.chargeStartedAt) || 0;
    if (startMs <= 0) {
      if (!localChargeStartRef.current[key]) {
        localChargeStartRef.current[key] = nowMs;
      }
      startMs = localChargeStartRef.current[key];
    }

    const elapsed = Math.max(0, nowMs - startMs);
    const progress = Math.min(1, elapsed / CHARGE_DEMO_MS);
    const pct = Math.round(
      START_CHARGE_PCT + progress * (TARGET_CHARGE_PCT - START_CHARGE_PCT)
    );

    return { pct, isCharging: pct < TARGET_CHARGE_PCT };
  };

  // Auto-finish charging at 95% and auto-release expired reservations
  useEffect(() => {
    const doors = station?.doors;
    if (!doors) return;

    Object.entries(doors).forEach(([doorId, door]) => {
      Object.entries(door.slots || {}).forEach(([slotId, slot]) => {
        const key = `${doorId}/${slotId}`;

        // 1. Stop charging at 95% and flip slot to READY
        if (slot.present && slot.status === "CHARGING") {
          const { pct } = getChargeView(doorId, slotId, slot);
          const cycleKey = `${key}:${slot.chargeStartedAt || "local"}`;
          if (pct >= TARGET_CHARGE_PCT && !completedChargeRef.current.has(cycleKey)) {
            completedChargeRef.current.add(cycleKey);
            update(ref(db, `stations/${STATION_ID}/doors/${doorId}/slots/${slotId}`), {
              status: "READY",
              chargePct: TARGET_CHARGE_PCT,
              chargeStartedAt: 0,
            }).catch((err) => {
              completedChargeRef.current.delete(cycleKey);
              setError(err.message);
            });
          }
        }

        // 2. Auto-release expired 5-minute reservation back to READY
        if (
          slot.present &&
          slot.status === "RESERVED" &&
          slot.expiresAt > 0 &&
          nowMs > slot.expiresAt
        ) {
          const expKey = `${key}:${slot.expiresAt}`;
          if (!expiredClearedRef.current.has(expKey)) {
            expiredClearedRef.current.add(expKey);
            update(ref(db, `stations/${STATION_ID}/doors/${doorId}/slots/${slotId}`), {
              status: "READY",
              otp: null,
              reservedBy: null,
              expiresAt: 0,
            }).catch((err) => {
              expiredClearedRef.current.delete(expKey);
              setError(err.message);
            });
          }
        }
      });
    });
  }, [nowMs, station]);

  const handleReserve = async (doorId, slotId) => {
    setError("");
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}/slots/${slotId}`), {
        status: "RESERVED",
        otp,
        reservedBy: user?.uid || auth.currentUser?.uid || "rider",
        expiresAt: Date.now() + RESERVE_DURATION_MS,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async (doorId, slotId) => {
    setError("");
    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}/slots/${slotId}`), {
        status: "READY",
        otp: null,
        reservedBy: null,
        expiresAt: 0,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTakeBattery = async (doorId, slotId) => {
    setError("");
    const door = station?.doors?.[doorId];
    if (!door) return;
    const partnerEntry = Object.entries(door.slots || {}).find(([id]) => id !== slotId);
    const partnerId = partnerEntry?.[0] || null;
    const partnerHasBattery = Boolean(partnerEntry?.[1]?.present);

    const updates = {
      [`slots/${slotId}/present`]: false,
      [`slots/${slotId}/status`]: "EMPTY",
      [`slots/${slotId}/chargePct`]: 0,
      [`slots/${slotId}/chargeStartedAt`]: 0,
      [`slots/${slotId}/otp`]: null,
      [`slots/${slotId}/reservedBy`]: null,
      [`slots/${slotId}/expiresAt`]: 0,
    };

    // Anti-theft rule: siren fires if partner bay is still empty
    if (!partnerHasBattery) {
      updates.alarmActive = true;
      updates.awaitingReturnSlot = partnerId;
    } else {
      updates.alarmActive = false;
      updates.awaitingReturnSlot = null;
    }

    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}`), updates);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleInsertBattery = async (doorId, slotId) => {
    setError("");
    const door = station?.doors?.[doorId];
    if (!door) return;
    const partnerEntry = Object.entries(door.slots || {}).find(([id]) => id !== slotId);
    const partnerEmpty = partnerEntry ? !partnerEntry[1]?.present : false;
    const now = Date.now();

    const updates = {
      [`slots/${slotId}/present`]: true,
      [`slots/${slotId}/status`]: "CHARGING",
      [`slots/${slotId}/chargePct`]: START_CHARGE_PCT,
      [`slots/${slotId}/chargeStartedAt`]: now,
      [`slots/${slotId}/otp`]: null,
      [`slots/${slotId}/reservedBy`]: null,
      [`slots/${slotId}/expiresAt`]: 0,
      alarmActive: false,
      awaitingReturnSlot: null,
    };

    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}`), updates);
      if (partnerEmpty) {
        await push(ref(db, "swap_logs"), {
          stationId: STATION_ID,
          doorId,
          returnedSlot: slotId,
          takenSlot: partnerEntry?.[0] || "unknown",
          uid: user?.uid || auth.currentUser?.uid || "rider",
          timestamp: serverTimestamp(),
        });
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTogglePinLock = async (doorId, shouldLock, rawPin) => {
    setError("");
    const cleanPin = (rawPin || "").trim();
    if (shouldLock && cleanPin.length < 4) {
      setError("Enter at least a 4-digit keypad PIN to simulate locking.");
      return;
    }
    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}`), {
        lockMode: shouldLock ? "LOCKED_PIN" : "IDLE",
        customPin: shouldLock ? cleanPin : null,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetDoor = async (doorId, firstId, secondId) => {
    setError("");
    if (!firstId || !secondId) return;
    try {
      await update(ref(db, `stations/${STATION_ID}/doors/${doorId}`), {
        lockMode: "IDLE",
        customPin: null,
        alarmActive: false,
        awaitingReturnSlot: null,
        [`slots/${firstId}`]: {
          present: true,
          status: "READY",
          chargePct: TARGET_CHARGE_PCT,
          chargeStartedAt: 0,
          otp: null,
          reservedBy: null,
          expiresAt: 0,
        },
        [`slots/${secondId}`]: {
          present: false,
          status: "EMPTY",
          chargePct: 0,
          chargeStartedAt: 0,
          otp: null,
          reservedBy: null,
          expiresAt: 0,
        },
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const doorEntries = Object.entries(station?.doors || {}).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const currentUid = user?.uid || auth.currentUser?.uid || "";
  const activeEmail = user?.email || auth.currentUser?.email || "";

  return (
    <div className="dash-shell">
      <header className="dash-topbar">
        <div className="brand-group">
          <div className="brand-badge">BOLTDOCK</div>
          <div>
            <h1>{station?.name || "BoltDock Prototype Station"} · {STATION_ID}</h1>
            <p className="muted">
              2-Door Dual-ESP32 Network · 4 Battery Bays · Live Swap &amp; Siren Monitor
            </p>
          </div>
        </div>
        <div className="user-bar">
          {activeEmail && <span className="user-email">{activeEmail}</span>}
          <button
            type="button"
            className="btn-signout"
            onClick={() => signOut(auth)}
          >
            Sign Out
          </button>
        </div>
      </header>

      {error && <div className="error-banner top-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Connecting to BoltDock RTDB...</div>
      ) : doorEntries.length === 0 ? (
        <div className="empty-state">
          <h2>AR1 Door Data Not Found</h2>
          <p>
            Import the updated <code>seed-data.json</code> into Firebase Realtime
            Database (<strong>stations / AR1 / doors / door_1 &amp; door_2</strong>)
            to view all 4 slots.
          </p>
        </div>
      ) : (
        <main className="doors-grid">
          {doorEntries.map(([doorId, door]) => (
            <DoorCard
              key={doorId}
              doorId={doorId}
              door={door}
              currentUid={currentUid}
              nowMs={nowMs}
              getChargeView={getChargeView}
              onReserve={handleReserve}
              onCancel={handleCancel}
              onTakeBattery={handleTakeBattery}
              onInsertBattery={handleInsertBattery}
              onTogglePinLock={handleTogglePinLock}
              onResetDoor={handleResetDoor}
            />
          ))}
        </main>
      )}
    </div>
  );
}
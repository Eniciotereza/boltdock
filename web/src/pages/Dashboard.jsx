import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase/config";
import StationCard from "../components/StationCard";

export default function Dashboard({ currentUser }) {
  const [stations, setStations] = useState({});
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const stationsRef = ref(db, "stations");
    const unsubscribe = onValue(stationsRef, (snapshot) => {
      setStations(snapshot.val() || {});
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const stationEntries = Object.entries(stations).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="topbar-left">
          <span className="brand-badge">BOLTDOCK</span>
          <span className="muted">Live Swap Network</span>
        </div>

        <div className="topbar-right">
          <span className="user-email">{currentUser.email}</span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => signOut(auth)}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="stations-container">
        {loading ? (
          <p className="muted">Syncing stations...</p>
        ) : stationEntries.length === 0 ? (
          <p className="muted">
            No stations found. Import seed-data.json into Realtime Database.
          </p>
        ) : (
          stationEntries.map(([stationId, stationData]) => (
            <StationCard
              key={stationId}
              stationId={stationId}
              station={stationData}
              currentUser={currentUser}
              now={now}
            />
          ))
        )}
      </main>
    </div>
  );
}
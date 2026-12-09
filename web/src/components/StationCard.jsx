import SlotCard from "./SlotCard";

export default function StationCard({ stationId, station, currentUser, now }) {
  const isOnline =
    Boolean(station.online) &&
    (!station.lastSeen || now - station.lastSeen < 45000);

  const slotEntries = Object.entries(station.slots || {}).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  return (
    <section className="station-card">
      <div className="station-header">
        <div>
          <span className="station-code">{stationId}</span>
          <h2>{station.name || stationId}</h2>
        </div>

        <div className={`presence ${isOnline ? "online" : "offline"}`}>
          <span className="dot" />
          {isOnline ? "Online" : "Offline"}
        </div>
      </div>

      <div className="slots-grid">
        {slotEntries.map(([slotId, slotData]) => (
          <SlotCard
            key={slotId}
            stationId={stationId}
            slotId={slotId}
            slot={slotData}
            currentUser={currentUser}
            now={now}
          />
        ))}
      </div>
    </section>
  );
}
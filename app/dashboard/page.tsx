import { StatsWidget } from "@/components/StatsWidget";

export default function DashboardPage() {
  return (
    <div className="wrap">
      <div className="kicker">Practice Portal</div>
      <h1>Dashboard</h1>
      <StatsWidget />
      <p style={{ color: "var(--muted)" }}>
        (Demo dashboard. The interesting part is the security teardown — see the
        home page.)
      </p>
    </div>
  );
}

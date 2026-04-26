import { NavLink } from "react-router-dom";

const nav = [
  { section: "Overview", items: [{ to: "/dashboard", label: "Dashboard" }, { to: "/zones", label: "Zone Analysis" }] },
  {
    section: "Modelling",
    items: [
      { to: "/yield-modelling", label: "Yield Modelling" },
      { to: "/insurance-performance", label: "Insurance Performance" },
      { to: "/arimax-forecasts", label: "ARIMAX Forecasts" }
    ]
  },
  {
    section: "Data",
    items: [
      { to: "/farmer-survey", label: "Farmer Survey" },
      { to: "/data-upload", label: "Data Upload" },
      { to: "/policy-simulator", label: "Policy Simulator" },
      { to: "/reports", label: "Reports" }
    ]
  }
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sb-logo">
        <div className="sb-title">Climate Risk & Insurance</div>
        <div className="sb-sub">Research Platform · HIT</div>
      </div>
      <div className="sb-nav">
        {nav.map((group) => (
          <div key={group.section}>
            <div className="nav-section">{group.section}</div>
            {group.items.map((item) => (
              <NavLink key={item.to} className={({ isActive }) => `ni ${isActive ? "a" : ""}`} to={item.to}>
                <span className="ni-icon">o</span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
      <div className="sb-foot">
        <div style={{ fontSize: 10, color: "#fff", fontWeight: 500 }}>Chiwandanbebvu R.N.</div>
        <div className="sb-user">H220099X · Researcher</div>
      </div>
    </aside>
  );
}

import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../auth.js";
import { numberFmt } from "../utils/format.js";
import { ActivityChart, DonutChart, QueueChart } from "./HomeCharts.jsx";
import "./pages.css";
import "./Home.css";

const moneyFmt = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 0,
});

const EMPTY = {
  users: 0,
  chatters: 0,
  pendingWithdrawals: 0,
  openReports: 0,
  liveStreams: 0,
  newInquiries: 0,
  unreadMail: 0,
  onlineUsers: 0,
  vipUsers: 0,
  suspendedUsers: 0,
  pendingVerifications: 0,
  pendingContent: 0,
  pendingHolds: 0,
  pendingPayments: 0,
  successfulPayments: 0,
  pendingWithdrawalCoins: 0,
  revenue: 0,
  currency: "KES",
  gifts: 0,
  calls: 0,
  charts: {
    community: [],
    revenueMix: [],
    payments: [],
    queues: [],
    activity: [],
  },
};

const KPIS = [
  { key: "users", label: "Active users", hint: "App members", to: "/users?role=user" },
  { key: "chatters", label: "Active chatters", hint: "Creators and hosts", to: "/users?role=chatter" },
  { key: "revenue", label: "Revenue", hint: "Successful payments", to: "/payments", money: true },
  { key: "pendingWithdrawals", label: "Pending payouts", hint: "Needs review", to: "/withdrawals?status=pending" },
  { key: "openReports", label: "Open reports", hint: "Safety queue", to: "/reports?status=open" },
  { key: "pendingVerifications", label: "Pending KYC", hint: "Age, identity, chatter", to: "/verifications" },
  { key: "newInquiries", label: "New inquiries", hint: "Public site", to: "/inquiries?status=new" },
  { key: "unreadMail", label: "Unread mail", hint: "Main inbox", to: "/inbox?status=unread" },
];

const GLANCE = [
  { key: "onlineUsers", label: "Online now", to: "/users" },
  { key: "vipUsers", label: "VIP members", to: "/vip" },
  { key: "liveStreams", label: "Live now", to: "/live-streams" },
  { key: "pendingContent", label: "Flagged content", to: "/content-moderation" },
  { key: "pendingHolds", label: "Earning holds", to: "/earning-holds" },
  { key: "pendingPayments", label: "Pending payments", to: "/payments" },
  { key: "gifts", label: "Gifts sent", to: "/gifts" },
  { key: "calls", label: "Calls this week", to: "/hosts" },
];

const SHORTCUTS = [
  {
    title: "Money",
    links: [
      ["/coins", "Coin packages"],
      ["/vip", "VIP plans"],
      ["/gifts", "Gifts"],
      ["/earnings", "Earnings split"],
      ["/earning-holds", "Holds"],
      ["/ledger", "Ledger"],
      ["/payments", "Payments"],
      ["/withdrawals", "Withdrawals"],
    ],
  },
  {
    title: "Safety and reach",
    links: [
      ["/verifications", "Verifications"],
      ["/content-moderation", "Content"],
      ["/reports", "Reports"],
      ["/live-streams", "Live streams"],
      ["/hosts", "Hosts"],
      ["/notifications", "Notifications"],
      ["/inquiries", "Inquiries"],
      ["/inbox", "Inbox"],
      ["/policies", "Policies"],
      ["/users", "Users"],
    ],
  },
];

export default function Home() {
  const { user, token } = useOutletContext();
  const firstName = (user?.name || user?.full_name || "there").split(" ")[0];
  const [stats, setStats] = useState(EMPTY);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    api("/api/admin/dashboard", { token })
      .then((data) => {
        if (cancelled) return;
        setStats({
          ...EMPTY,
          ...(data || {}),
          charts: { ...EMPTY.charts, ...(data?.charts || {}) },
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const loading = status === "loading";

  return (
    <section className="page home">
      <header className="home__head">
        <div>
          <h1 className="page__title">
            Welcome back, <em>{firstName}</em>
          </h1>
        </div>
      </header>

      {status === "error" && (
        <p className="home__error">Couldn’t load dashboard stats. Other pages still work.</p>
      )}

      <div className="home-kpis">
        {KPIS.map((item) => (
          <Link key={item.key} to={item.to} className="home-kpi">
            <span className="home-kpi__label">{item.label}</span>
            <strong className="home-kpi__value">
              {loading
                ? "…"
                : item.money
                  ? moneyFmt.format(Number(stats[item.key] || 0))
                  : numberFmt.format(Number(stats[item.key] || 0))}
            </strong>
            <span className="home-kpi__hint">{item.hint}</span>
          </Link>
        ))}
      </div>

      <div className="home-glance">
        {GLANCE.map((item) => (
          <Link key={item.key} to={item.to} className="home-glance__item">
            <span>{item.label}</span>
            <strong>{loading ? "…" : numberFmt.format(Number(stats[item.key] || 0))}</strong>
          </Link>
        ))}
      </div>

      <div className="home-charts">
        <section className="home-card">
          <header>
            <h2>Community</h2>
            <p>Active members, chatters, and suspended accounts.</p>
          </header>
          <DonutChart slices={stats.charts.community} />
        </section>

        <section className="home-card home-card--wide">
          <header>
            <h2>Last 7 days</h2>
            <p>Signups, successful payments, and public inquiries.</p>
          </header>
          <ActivityChart rows={stats.charts.activity} />
        </section>

        <section className="home-card">
          <header>
            <h2>Revenue mix</h2>
            <p>Successful payments by coin purchases and VIP plans.</p>
          </header>
          <DonutChart slices={stats.charts.revenueMix} formatValue={(value) => moneyFmt.format(value)} />
        </section>

        <section className="home-card home-card--wide">
          <header>
            <h2>Queues</h2>
            <p>Items waiting for an admin decision.</p>
          </header>
          <QueueChart rows={stats.charts.queues} />
        </section>
      </div>

      <div className="home-shortcuts">
        {SHORTCUTS.map((group) => (
          <section key={group.title} className="home-card">
            <header>
              <h2>{group.title}</h2>
            </header>
            <div className="home-shortcuts__links">
              {group.links.map(([to, label]) => (
                <Link key={to} to={to}>
                  {label}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

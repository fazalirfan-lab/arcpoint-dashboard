import React, { useState, useEffect } from "react";

// --- CONFIG ---
const GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyAI1QMQ2wqohdxmOmFNNCLYRTHY69IjqO3u5rk2zprCogYDorsxJ-Fsdw3tTmcoF8N2g/exec";
const labLocations = ["Santa Ana", "Santa Fe Springs"];
const clientCategoryMap = {
  EScreen: "Toxicology",
  "LA CADA": "Toxicology",
  Quality: "Toxicology",
  "Friendly Hills": "Toxicology",
  "Walk-In": "Toxicology",
  Formfox: "Toxicology",
  "HK Trans / Logistics": "Toxicology",
  "JA Salazar": "Toxicology",
  Sprinklers: "Toxicology",
  Staffmark: "Toxicology",
  ISMG: "Toxicology",
  NECA: "Toxicology",
  ASAP: "Toxicology",
  Ameristaff: "Toxicology",
  DNA: "DNA",
  Fieldprint: "Fieldprint",
  Printscan: "Printscan",
  "Blood Draw / Clinical": "Blood Work",
  Onsite: "Onsite",
  Covid: "Covid",
  "Other (Custom)": "Toxicology",
};
const clientList = Object.keys(clientCategoryMap).sort();

export default function ARCpointApp() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-slate-900">
      <nav className="bg-[#003265] border-b-4 border-[#009CDE] px-6 py-4 flex items-center justify-between shadow-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#003265] font-black text-xl shadow-sm">
            A
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">
            ARCpoint <span className="text-[#009CDE]">Labs</span>
          </h1>
        </div>
        <div className="flex gap-2 bg-[#002244] p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`px-4 py-2 rounded-md font-bold transition ${
              activeTab === "dashboard"
                ? "bg-[#009CDE] text-white shadow-sm"
                : "text-gray-300 hover:text-white"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab("entry")}
            className={`px-4 py-2 rounded-md font-bold transition ${
              activeTab === "entry"
                ? "bg-[#009CDE] text-white shadow-sm"
                : "text-gray-300 hover:text-white"
            }`}
          >
            Daily Entry Form
          </button>
        </div>
      </nav>
      <div className="p-6">
        {activeTab === "dashboard" ? <DashboardView /> : <DailyEntryForm />}
      </div>
    </div>
  );
}

function DashboardView() {
  const [rawRows, setRawRows] = useState(null);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState("All Time");

  useEffect(() => {
    fetch(GOOGLE_SCRIPT_URL)
      .then((res) => res.json())
      .then((response) => {
        if (response.status === "success") {
          const rows = response.data;
          const monthSet = new Set();
          rows.forEach((row) => {
            if (row.Date) {
              const d = new Date(row.Date);
              if (!isNaN(d.getTime())) {
                const mm = String(d.getMonth() + 1).padStart(2, "0");
                const yyyy = d.getFullYear();
                monthSet.add(`${yyyy}-${mm}`);
              }
            }
          });
          const sortedMonths = Array.from(monthSet).sort().reverse();
          setAvailableMonths(
            sortedMonths.map((val) => {
              const [y, m] = val.split("-");
              return {
                value: val,
                label: new Date(y, parseInt(m) - 1, 1).toLocaleString(
                  "default",
                  { month: "long", year: "numeric" }
                ),
              };
            })
          );
          setRawRows(rows);
        }
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (rawRows) processData(rawRows, selectedMonth);
  }, [rawRows, selectedMonth]);

  const countWeekdays = (start, end) => {
    let count = 0,
      cur = new Date(start);
    while (cur <= end) {
      if (cur.getDay() !== 0 && cur.getDay() !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  };

  const processData = (rows, monthFilter) => {
    let totalRev = 0,
      labRev = 0,
      totalServ = 0;
    const catData = {};

    const filtered = rows.filter((row) => {
      if (monthFilter === "All Time") return true;
      const d = new Date(row.Date);
      return (
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` ===
        monthFilter
      );
    });

    let wDays = 0;
    if (monthFilter === "All Time" && filtered.length > 0) {
      const ts = filtered
        .map((r) => new Date(r.Date).getTime())
        .filter((t) => !isNaN(t));
      wDays = countWeekdays(
        new Date(Math.min(...ts)),
        new Date(Math.max(...ts))
      );
    } else if (monthFilter !== "All Time") {
      const [y, m] = monthFilter.split("-");
      wDays = countWeekdays(
        new Date(y, parseInt(m) - 1, 1),
        new Date(y, parseInt(m), 0)
      );
    }

    filtered.forEach((row) => {
      const amt = parseFloat(row.Amount) || 0,
        qty = parseInt(row.Quantity) || 0,
        cat = row.Category || "Unknown";
      totalRev += amt;
      totalServ += qty;
      if (cat.toLowerCase() !== "onsite") labRev += amt;
      if (!catData[cat]) catData[cat] = { amount: 0, services: 0 };
      catData[cat].amount += amt;
      catData[cat].services += qty;
    });

    const maxAmt = Math.max(...Object.values(catData).map((c) => c.amount), 1);
    setStats({
      totalRev,
      labRev,
      totalServ,
      atv: totalServ > 0 ? totalRev / totalServ : 0,
      dailyServ: wDays > 0 ? totalServ / wDays : 0,
      breakEven: wDays * (450 / 0.73),
      wDays,
      byCategory: Object.keys(catData)
        .map((name) => ({
          name,
          amount: catData[name].amount,
          services: catData[name].services,
          atv:
            catData[name].services > 0
              ? catData[name].amount / catData[name].services
              : 0,
          max: maxAmt,
        }))
        .sort((a, b) => b.amount - a.amount),
    });
  };

  // --- THE FIX: SAFETY GATE ---
  if (isLoading || !stats) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-[#009CDE] border-t-transparent rounded-full animate-spin mb-4"></div>
        <div className="text-[#003265] font-black uppercase tracking-widest text-sm">
          Synchronizing Lab Data...
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-5 rounded-xl border shadow-sm">
        <h2 className="text-xl font-black text-[#003265] uppercase tracking-tight">
          Lab Performance Dashboard
        </h2>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-4 py-2 border rounded-lg font-bold text-[#003265] outline-none ring-[#009CDE] focus:ring-2"
        >
          <option value="All Time">Full Timeline</option>
          {availableMonths.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total Revenue"
          val={`$${stats.totalRev.toLocaleString()}`}
          color="border-l-green-500"
        />
        <KPICard
          title="Total Services"
          val={stats.totalServ.toLocaleString()}
          sub={`(${stats.dailyServ.toFixed(1)} avg / day)`}
          color="border-l-[#009CDE]"
        />
        <KPICard
          title="Avg Transaction (ATV)"
          val={`$${stats.atv.toFixed(2)}`}
          sub="Revenue Per Test"
          color="border-l-orange-400"
        />
        <KPICard
          title="In-Lab Revenue"
          val={`$${stats.labRev.toLocaleString()}`}
          sub="Clinic Sales Only"
          color="border-l-purple-500"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ProgressBar
          label="Total Lab Break-Even"
          current={stats.totalRev}
          goal={stats.breakEven}
          color="bg-green-500"
        />
        <ProgressBar
          label="Core Clinic Profitability (In-Lab Only)"
          current={stats.labRev}
          goal={stats.breakEven}
          color="bg-[#003265]"
        />
      </div>

      <div className="bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-lg font-black text-[#003265] mb-6 border-b pb-2 uppercase tracking-tight">
          Service Mix Detail
        </h3>
        <div className="space-y-8">
          {stats.byCategory.map((cat) => (
            <div key={cat.name}>
              <div className="flex justify-between items-end mb-2">
                <div>
                  <div className="font-black text-slate-800">{cat.name}</div>
                  <div className="text-xs font-bold text-slate-400 uppercase">
                    {cat.services} Services • ${cat.atv.toFixed(2)} Avg
                  </div>
                </div>
                <div className="font-black text-[#003265]">
                  ${cat.amount.toLocaleString()}
                </div>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ${
                    cat.name === "Onsite" ? "bg-purple-500" : "bg-[#009CDE]"
                  }`}
                  style={{ width: `${(cat.amount / cat.max) * 100}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function KPICard({ title, val, sub, color }) {
  return (
    <div
      className={`bg-white p-5 rounded-xl border border-gray-200 border-l-4 shadow-sm ${color}`}
    >
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
        {title}
      </p>
      <p className="text-2xl font-black text-slate-800">{val}</p>
      {sub && <p className="text-xs font-bold text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

function ProgressBar({ label, current, goal, color }) {
  const pct = Math.min((current / goal) * 100, 100);
  const isMet = current >= goal;
  return (
    <div className="bg-white p-4 rounded-xl border shadow-sm">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-black text-[#003265] uppercase">
          {label}
        </span>
        {isMet ? (
          <span className="text-[10px] font-black bg-green-100 text-green-700 px-2 py-0.5 rounded">
            GOAL MET
          </span>
        ) : (
          <span className="text-[10px] font-bold text-slate-400">
            {pct.toFixed(0)}%
          </span>
        )}
      </div>
      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ${color}`}
          style={{ width: `${pct}%` }}
        ></div>
      </div>
    </div>
  );
}

function DailyEntryForm() {
  const [reportDate, setReportDate] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(labLocations[1]);
  const [entries, setEntries] = useState([
    { id: 1, clientName: "", category: "Toxicology", quantity: 1, amount: "" },
  ]);

  const handleAddRow = () => {
    const newId = entries.length > 0 ? entries[entries.length - 1].id + 1 : 1;
    setEntries([
      ...entries,
      {
        id: newId,
        clientName: "",
        category: "Toxicology",
        quantity: 1,
        amount: "",
      },
    ]);
  };

  const handleRemoveRow = (id) =>
    setEntries(entries.filter((e) => e.id !== id));

  const handleChangeRow = (id, field, value) => {
    setEntries(
      entries.map((e) => {
        if (e.id === id) {
          let updatedRow = { ...e, [field]: value };
          if (field === "clientName" && clientCategoryMap[value])
            updatedRow.category = clientCategoryMap[value];
          return updatedRow;
        }
        return e;
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.innerText = "Saving...";
    btn.disabled = true;

    try {
      await fetch(GOOGLE_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify({
          date: reportDate,
          location: selectedLocation,
          services: entries,
        }),
        mode: "no-cors",
      });
      alert(`Daily Data Recorded Successfully!`);
      setReportDate("");
      setEntries([
        {
          id: 1,
          clientName: "",
          category: "Toxicology",
          quantity: 1,
          amount: "",
        },
      ]);
    } catch (error) {
      alert("Error saving data.");
    } finally {
      btn.innerText = "Submit Daily Report";
      btn.disabled = false;
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-white rounded-xl shadow-lg border mt-10 p-8">
      <h2 className="text-2xl font-black text-[#003265] mb-6 uppercase tracking-tight">
        Log Daily Entries
      </h2>
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase mb-1">
              Lab Location
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-4 py-2 border rounded-md font-bold text-slate-700"
            >
              {labLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-black text-slate-400 uppercase mb-1">
              Date
            </label>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              required
              className="w-full px-4 py-2 border rounded-md"
            />
          </div>
        </div>

        <div className="space-y-4 mb-8">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col md:flex-row gap-3 items-center bg-slate-50 p-4 rounded-lg border"
            >
              <select
                value={entry.clientName}
                onChange={(e) =>
                  handleChangeRow(entry.id, "clientName", e.target.value)
                }
                required
                className="flex-1 px-3 py-2 border rounded bg-white font-semibold"
              >
                <option value="" disabled>
                  Select Client...
                </option>
                {clientList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="flex gap-3 w-full md:w-auto">
                <input
                  type="number"
                  min="1"
                  value={entry.quantity}
                  onChange={(e) =>
                    handleChangeRow(entry.id, "quantity", e.target.value)
                  }
                  placeholder="Qty"
                  className="w-20 px-3 py-2 border rounded font-bold"
                />
                <input
                  type="number"
                  step="0.01"
                  value={entry.amount}
                  onChange={(e) =>
                    handleChangeRow(entry.id, "amount", e.target.value)
                  }
                  placeholder="Amount $"
                  required
                  className="w-32 px-3 py-2 border rounded font-bold text-[#009CDE]"
                />
              </div>
              <button
                type="button"
                onClick={() => handleRemoveRow(entry.id)}
                className="text-red-400 hover:text-red-600 px-2 font-bold text-xl"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={handleAddRow}
            className="text-[#009CDE] font-black uppercase tracking-widest text-xs mt-2 hover:underline"
          >
            + Add Another Client
          </button>
        </div>

        <button
          type="submit"
          className="w-full bg-[#009CDE] text-white font-black py-4 rounded-lg shadow-md hover:bg-[#007dba] transition uppercase tracking-widest text-lg"
        >
          Submit Daily Report
        </button>
      </form>
    </div>
  );
}

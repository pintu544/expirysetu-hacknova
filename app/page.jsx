"use client";

import { useEffect, useMemo, useState } from "react";
import fixture from "../fixtures/batches.json";
import { addCalendarDays, allowedActions, daysUntilExpiry, expiryBucket, filterBatches, isReviewBatch, isValidQuantity, valueAtRisk } from "../lib/expiry.mjs";

const labels = {
  en: {
    dashboard: "Stock overview", batches: "Batch register", add: "Add batch", close: "Close form", language: "हिन्दी",
    synthetic: "SYNTHETIC DEMO DATA", syntheticNote: "Sample batches only · refresh resets your changes",
    heading: "Know what needs attention.", subheading: "A clear view of expiring stock, ready for your next counter task.",
    risk: "Value at risk · next 90 days", count: "Batches to review", expired: "Expired · quarantine", all: "All batches",
    queueTitle: "Action queue", queueHint: "Choose a safe next step for each batch.", search: "Search medicine, brand, or batch", searchLabel: "Search stock",
    filter: "Expiry window", reviewFilter: "Needs review", medicine: "Medicine", batch: "Batch no.", expiry: "Expiry date", remaining: "Qty left", value: "Value at risk", next: "Next action",
    quarantine: "Quarantine", quarantined: "Quarantined · demo", select: "Choose an action", record: "Record action", recorded: "Recorded for this session",
    return: "Request return", transfer: "Offer transfer", discount: "Permitted discount", noResults: "No batches match this view.",
    formTitle: "Add a stock batch", formNote: "Added batches stay in this browser session only.", name: "Medicine name", brand: "Brand / manufacturer", batchNo: "Batch number", expires: "Expiry date", quantity: "Quantity remaining", cost: "Purchase cost per unit (₹)", save: "Add to register", cancel: "Cancel", required: "Required", invalid: "Enter a valid date, a positive whole-number quantity, and a positive cost.",
    saved: "Batch added to this session.", today: "Expires today", day: "day", days: "days", later: "Over 90 days", d30: "Within 30 days", d60: "31–60 days", d90: "61–90 days", expiredLabel: "Expired", laterLabel: "Later",
    stock: "stock", demoAction: "Demo only · no distributor or pharmacy is contacted.", noAction: "Choose an action first.",
  },
  hi: {
    dashboard: "स्टॉक का सार", batches: "बैच सूची", add: "बैच जोड़ें", close: "फ़ॉर्म बंद करें", language: "English",
    synthetic: "सिंथेटिक डेमो डेटा", syntheticNote: "केवल नमूना बैच · रिफ़्रेश करने पर बदलाव हटेंगे",
    heading: "जानें, किस पर ध्यान देना है।", subheading: "समाप्ति के करीब स्टॉक और काउंटर पर अगला काम एक नज़र में।",
    risk: "जोखिम में मूल्य · अगले 90 दिन", count: "जाँचने वाले बैच", expired: "समाप्त · अलग रखें", all: "सभी बैच",
    queueTitle: "कार्रवाई सूची", queueHint: "हर बैच के लिए सुरक्षित अगला कदम चुनें।", search: "दवा, ब्रांड या बैच खोजें", searchLabel: "स्टॉक खोजें",
    filter: "समाप्ति अवधि", reviewFilter: "जाँच ज़रूरी", medicine: "दवा", batch: "बैच नंबर", expiry: "समाप्ति तिथि", remaining: "बाक़ी मात्रा", value: "जोखिम में मूल्य", next: "अगली कार्रवाई",
    quarantine: "अलग रखें", quarantined: "अलग रखा · डेमो", select: "कार्रवाई चुनें", record: "कार्रवाई दर्ज करें", recorded: "इस सत्र के लिए दर्ज",
    return: "वापसी का अनुरोध", transfer: "ट्रांसफ़र प्रस्ताव", discount: "अनुमत छूट", noResults: "इस दृश्य में कोई बैच नहीं मिला।",
    formTitle: "स्टॉक बैच जोड़ें", formNote: "जोड़े गए बैच केवल इसी ब्राउज़र सत्र में रहेंगे।", name: "दवा का नाम", brand: "ब्रांड / निर्माता", batchNo: "बैच नंबर", expires: "समाप्ति तिथि", quantity: "बाक़ी मात्रा", cost: "प्रति इकाई खरीद मूल्य (₹)", save: "सूची में जोड़ें", cancel: "रद्द करें", required: "ज़रूरी", invalid: "सही तिथि, शून्य से अधिक पूर्णांक मात्रा और सकारात्मक मूल्य दर्ज करें।",
    saved: "बैच इस सत्र में जोड़ा गया।", today: "आज समाप्त", day: "दिन", days: "दिन", later: "90 दिन से आगे", d30: "30 दिन के भीतर", d60: "31–60 दिन", d90: "61–90 दिन", expiredLabel: "समाप्त", laterLabel: "बाद में",
    stock: "स्टॉक", demoAction: "केवल डेमो · किसी वितरक या फ़ार्मेसी से संपर्क नहीं होता।", noAction: "पहले कार्रवाई चुनें।",
  },
};

const bucketOptions = ["all", "review", "expired", "days30", "days60", "days90", "later"];
const initialReferenceDate = fixture.contract.referenceDate;
function seededBatches(referenceDate) {
  return fixture.batches.map(({ expiryOffsetDays, ...batch }) => ({
    ...batch,
    expiryDate: addCalendarDays(referenceDate, expiryOffsetDays),
  }));
}
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function bucketLabel(bucket, t) {
  return ({ expired: t.expiredLabel, days30: t.d30, days60: t.d60, days90: t.d90, later: t.laterLabel })[bucket];
}

function statusText(batch, t, today) {
  const bucket = expiryBucket(batch, today);
  const days = Math.abs(daysUntilExpiry(batch.expiryDate, today));
  if (bucket === "expired") return `${t.expiredLabel} · ${days} ${t.days}`;
  if (days === 0) return t.today;
  return `${days} ${days === 1 ? t.day : t.days}`;
}

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (name === "plus") return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
  if (name === "search") return <svg {...common}><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.3 4.3" /></svg>;
  if (name === "leaf") return <svg {...common}><path d="M20.5 3.5C11 3 4.2 6.4 4.2 13a6.2 6.2 0 0 0 6.2 6.2c6.5 0 9.9-6.8 10.1-15.7Z" /><path d="M3 21c3.4-5 6.8-7.7 12.3-10.3" /></svg>;
  if (name === "chevron") return <svg {...common}><path d="m7 10 5 5 5-5" /></svg>;
  return <svg {...common}><path d="M5 12.5 9.2 17 19 7" /></svg>;
}

function BatchForm({ t, onSave, onClose, today }) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const quantity = Number(data.get("quantity"));
    const unitCost = Number(data.get("unitCost"));
    const expiryDate = String(data.get("expiryDate"));
    let daysToExpiry;
    try { daysToExpiry = daysUntilExpiry(expiryDate, today); } catch { daysToExpiry = null; }
    if (!String(data.get("medicine")).trim() || !String(data.get("batch")).trim() || daysToExpiry === null || daysToExpiry < 0 || !isValidQuantity(quantity) || !Number.isFinite(unitCost) || unitCost <= 0) {
      setError(t.invalid);
      return;
    }
    onSave({
      id: `LOCAL-${Date.now()}`,
      medicine: String(data.get("medicine")).trim(),
      brand: String(data.get("brand")).trim() || "—",
      batch: String(data.get("batch")).trim(),
      expiryDate,
      quantity,
      unitCost,
    });
    setError("");
    setSaved(true);
    event.currentTarget.reset();
  }
  return <section className="form-panel" aria-labelledby="form-title">
    <div className="form-heading"><div><h2 id="form-title">{t.formTitle}</h2><p>{t.formNote}</p></div><button className="icon-button" type="button" aria-label={t.close} onClick={onClose}>×</button></div>
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <label className="field"><span>{t.name} <b aria-hidden="true">*</b></span><input name="medicine" required autoComplete="off" /></label>
        <label className="field"><span>{t.brand}</span><input name="brand" autoComplete="organization" /></label>
        <label className="field"><span>{t.batchNo} <b aria-hidden="true">*</b></span><input name="batch" required autoComplete="off" /></label>
        <label className="field"><span>{t.expires} <b aria-hidden="true">*</b></span><input name="expiryDate" type="date" min={today} required /></label>
        <label className="field"><span>{t.quantity} <b aria-hidden="true">*</b></span><input name="quantity" type="number" min="1" step="1" inputMode="numeric" required /></label>
        <label className="field"><span>{t.cost} <b aria-hidden="true">*</b></span><input name="unitCost" type="number" min="0.01" step="0.01" inputMode="decimal" required /></label>
      </div>
      <p className="form-feedback" role="status" aria-live="polite">{error || (saved ? t.saved : "")}</p>
      <div className="form-actions"><button className="button button-primary" type="submit">{t.save}</button><button className="button button-text" type="button" onClick={onClose}>{t.cancel}</button></div>
    </form>
  </section>;
}

function BatchRow({ batch, t, action, onAction, lang, today }) {
  const bucket = expiryBucket(batch, today);
  const actions = allowedActions(batch, today);
  const [selected, setSelected] = useState("");
  const isQuarantined = action === "quarantine";
  const displayCost = daysUntilExpiry(batch.expiryDate, today) <= 90
    ? money.format(batch.quantity * batch.unitCost)
    : "—";
  return <>
    <tr className={`batch-row bucket-${bucket}`}>
      <td className="medicine-cell" data-label={t.medicine}><strong>{batch.medicine}</strong><span>{batch.brand}</span></td>
      <td data-label={t.batch}>{batch.batch}</td>
      <td data-label={t.expiry}><span className={`expiry-tag ${bucket}`}><span className="status-shape" aria-hidden="true" />{bucketLabel(bucket, t)}</span><small>{new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${batch.expiryDate}T00:00:00Z`))} · {statusText(batch, t, today)}</small></td>
      <td data-label={t.remaining} className="numeric">{batch.quantity}</td>
      <td data-label={t.value} className="numeric">{displayCost}</td>
      <td data-label={t.next} className="action-cell">
        {actions.length === 1 ? <button type="button" className={`button ${isQuarantined ? "button-done" : "button-quarantine"}`} onClick={() => onAction(batch.id, "quarantine")} disabled={isQuarantined}>{isQuarantined ? t.quarantined : t.quarantine}</button> : action ? <span className="action-recorded"><Icon name="check" size={16} />{t.recorded}</span> : <div className="action-controls"><select aria-label={`${t.select}: ${batch.medicine}`} value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">{t.select}</option>{actions.map((item) => <option key={item} value={item}>{t[item]}</option>)}</select><button type="button" className="button button-small" disabled={!selected} onClick={() => onAction(batch.id, selected)}>{t.record}</button></div>}
      </td>
    </tr>
    {action && actions.length > 1 && <tr className="action-detail"><td colSpan="6"><span>{t[action]}</span><span>{t.demoAction}</span></td></tr>}
    {action === "quarantine" && <tr className="action-detail"><td colSpan="6"><span>{t.demoAction}</span></td></tr>}
  </>;
}

export default function Dashboard() {
  const [lang, setLang] = useState("en");
  const [today, setToday] = useState(initialReferenceDate);
  const [batches, setBatches] = useState(() => seededBatches(initialReferenceDate));
  const [query, setQuery] = useState("");
  const [bucket, setBucket] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [actions, setActions] = useState({});
  const [notice, setNotice] = useState("");
  const t = labels[lang];
  useEffect(() => {
    const referenceDate = new Date().toISOString().slice(0, 10);
    setToday(referenceDate);
    setBatches(seededBatches(referenceDate));
  }, []);
  useEffect(() => { document.documentElement.lang = lang === "hi" ? "hi" : "en"; }, [lang]);
  const filtered = useMemo(() => filterBatches(batches, { referenceDate: today, bucket, query }), [batches, bucket, query]);
  const totalRisk = valueAtRisk(batches, today);
  const urgentCount = batches.filter((item) => isReviewBatch(item, today)).length;
  const expiredCount = batches.filter((item) => expiryBucket(item, today) === "expired").length;
  const countFor = (key) => key === "all"
    ? batches.length
    : key === "review"
      ? urgentCount
      : batches.filter((item) => expiryBucket(item, today) === key).length;

  function addBatch(batch) {
    setBatches((current) => [batch, ...current]);
    setNotice(t.saved);
    setBucket("all");
    setQuery("");
  }
  function recordAction(id, action) {
    setActions((current) => ({ ...current, [id]: action }));
  }

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#top" aria-label="ExpirySetu home"><span className="brand-mark"><Icon name="leaf" size={21} /></span><span>ExpirySetu</span></a>
      <nav className="top-nav" aria-label={t.dashboard}><a className="nav-current" href="#overview">{t.dashboard}</a><a href="#batch-register">{t.batches}</a></nav>
      <div className="top-actions"><span className="demo-chip"><span />{t.synthetic}</span><button type="button" className="language-button" onClick={() => setLang((current) => current === "en" ? "hi" : "en")} lang={lang === "en" ? "hi" : "en"}>{t.language}</button></div>
    </header>
    <div id="top" className="page-wrap">
      <section id="overview" className="intro-row">
        <div className="intro-copy"><h1>{t.heading}</h1><p>{t.subheading}</p><p className="fixture-note"><span className="note-mark">i</span>{t.syntheticNote}</p></div>
        <button className="button button-primary add-button" onClick={() => { setShowForm((value) => !value); setNotice(""); }} type="button"><Icon name={showForm ? "check" : "plus"} size={18} />{showForm ? t.close : t.add}</button>
      </section>

      <section className="summary-strip" aria-label={t.dashboard}>
        <article className="summary-main"><span>{t.risk}</span><strong>{money.format(totalRisk)}</strong><small>{t.syntheticNote}</small></article>
        <button className={`summary-stat ${bucket === "all" ? "selected" : ""}`} onClick={() => setBucket("all")} type="button"><span>{t.all}</span><strong>{countFor("all").toString().padStart(2, "0")}</strong></button>
        <button className={`summary-stat ${bucket === "review" ? "selected" : ""}`} onClick={() => setBucket("review")} type="button"><span>{t.count}</span><strong>{countFor("review").toString().padStart(2, "0")}</strong></button>
        <button className={`summary-stat summary-alert ${bucket === "expired" ? "selected" : ""}`} onClick={() => setBucket("expired")} type="button"><span>{t.expired}</span><strong>{expiredCount.toString().padStart(2, "0")}</strong></button>
      </section>

      {showForm && <BatchForm key={lang} t={t} today={today} onSave={addBatch} onClose={() => setShowForm(false)} />}
      {notice && <p className="notice" role="status"><Icon name="check" size={17} />{notice}</p>}

      <section className="queue-section" id="batch-register" aria-labelledby="queue-title">
        <div className="section-heading"><div><h2 id="queue-title">{t.queueTitle}</h2><p>{t.queueHint}</p></div><span className="results-count">{filtered.length} {t.stock}</span></div>
        <search className="filter-bar" aria-label={t.searchLabel}>
          <label className="search-field"><Icon name="search" size={19} /><span className="sr-only">{t.searchLabel}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} /></label>
          <label className="filter-select"><span>{t.filter}</span><select value={bucket} onChange={(event) => setBucket(event.target.value)}>{bucketOptions.map((item) => <option value={item} key={item}>{item === "all" ? t.all : item === "review" ? t.reviewFilter : bucketLabel(item, t)}</option>)}</select><Icon name="chevron" size={16} /></label>
        </search>
        <div className="table-shell">
          <table>
            <caption className="sr-only">{t.queueTitle} — {t.syntheticNote}</caption>
            <thead><tr><th scope="col">{t.medicine}</th><th scope="col">{t.batch}</th><th scope="col">{t.expiry}</th><th scope="col" className="numeric">{t.remaining}</th><th scope="col" className="numeric">{t.value}</th><th scope="col">{t.next}</th></tr></thead>
            <tbody>{filtered.map((batch) => <BatchRow key={batch.id} batch={batch} t={t} lang={lang} today={today} action={actions[batch.id]} onAction={recordAction} />)}</tbody>
          </table>
          {filtered.length === 0 && <div className="empty-state"><span aria-hidden="true">—</span><p>{t.noResults}</p></div>}
        </div>
        <p className="table-footnote"><span className="footnote-dot" />{t.demoAction}</p>
      </section>
      <footer><span>ExpirySetu</span><span>Prototype · {t.syntheticNote}</span></footer>
    </div>
  </main>;
}

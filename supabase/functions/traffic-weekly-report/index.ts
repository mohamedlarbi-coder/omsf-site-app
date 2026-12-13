// MINERVIUM Traffic – weekly heavy truck report.
// POST { key, week_start: "YYYY-MM-DD", days: [{ date, mb, tpss, yard, issues }], test?: boolean }
// Builds the email (MINERVIUM Safety template) + a PDF report (minerviumlabs.com style) and sends it
// with Resend to the addresses stored in truck_settings.weekly_report_to. Callers cannot choose recipients.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "https://esm.sh/pdf-lib@1.17.1";

const APP = "https://omsf-site-app.vercel.app";
const SENDER = "MINERVIUM Traffic <traffic@minerviumlabs.com>";
const TRACKER = "https://traffic.minerviumlabs.com";
const EMB_A = "M4 6 16 14 24 10 32 14 44 6 39 32 24 44 9 32Z";
const EMB_B = "m11 18 9 5 4 10 4-10 9-5M11 18l2 11 7-6m17-5-2 11-7-6M20 23l4-5 4 5";

type Day = { date: string; mb: number; tpss: number; yard: number; issues: number };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const d0 = (s: string) => new Date(s + "T12:00:00Z");
const dayName = (s: string) => d0(s).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).replace(",", ",");
const trips = (n: number) => `${n} ${n === 1 ? "trip" : "trips"}`;
const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

function periodText(days: Day[]) {
  const f = (s: string) => d0(s).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
  const y = d0(days[days.length - 1].date).getUTCFullYear();
  return `${f(days[0].date)} to ${f(days[days.length - 1].date)}, ${y}`;
}

/* ---------------- email (MINERVIUM Safety template) ---------------- */
function emailHtml(days: Day[], T: Record<string, number>, site: number, period: string) {
  const kpi = [["Site total", site], ["Maintenance Building", T.mb], ["TPSS / MOW", T.tpss], ["Yard", T.yard]]
    .map(([k, v]) => `<td align="center" style="padding:10px 4px;"><div style="font-size:26px;font-weight:800;color:#117F81;">${v}</div><div style="font-size:12px;color:#5C6870;">${k}</div></td>`).join("");
  const th = 'style="padding:8px 6px;font-size:12px;font-weight:700;color:#5C6870;text-align:center;border-bottom:2px solid #18C9CB;"';
  const td = "padding:7px 6px;text-align:center;border-bottom:1px solid #E3E8EB;font-size:14px;";
  const rows = days.map((d) => `<tr><td style="padding:7px 6px 7px 0;border-bottom:1px solid #E3E8EB;font-size:14px;white-space:nowrap;">${dayName(d.date)}</td><td style="${td}">${d.mb}</td><td style="${td}">${d.tpss}</td><td style="${td}">${d.yard}</td><td style="${td}font-weight:700;">${d.mb + d.tpss + d.yard}</td></tr>`).join("")
    + `<tr><td style="padding:8px 6px 8px 0;font-size:14px;font-weight:800;">Week total</td>` + [T.mb, T.tpss, T.yard, site].map((x) => `<td style="padding:8px 6px;text-align:center;font-size:14px;font-weight:800;">${x}</td>`).join("") + "</tr>";
  const lines = (k: "mb" | "tpss") => days.map((d) => `${dayName(d.date)} – ${trips(d[k])}`).join("<br>");
  const issues = T.issues > 0
    ? `<tr><td style="background:#FDECEC;border-bottom:1px solid #F5C2C2;padding:12px 28px;font-size:14px;color:#B42318;font-weight:700;">${T.issues} issue${T.issues === 1 ? "" : "s"} at the gate logged this week – see the tracker for details.</td></tr>` : "";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#EEF2F4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F4;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
<tr><td align="center" style="background:#08131D;padding:22px 16px 16px;"><img src="${APP}/branding/email/lockup.png" width="170" alt="MINERVIUM" style="display:block;border:0;height:auto;max-width:170px;"></td></tr>
<tr><td style="height:3px;background:#18C9CB;line-height:3px;font-size:3px;">&nbsp;</td></tr>
<tr><td style="background:#E6F7F7;border-bottom:1px solid #B7E4E5;padding:14px 28px;"><div style="font-size:12px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:#117F81;">Weekly heavy truck report</div><div style="font-size:15px;color:#0d1b26;margin-top:3px;">${esc(period)}</div></td></tr>
${issues}
<tr><td style="padding:26px 28px 6px;color:#0d1b26;font-size:15px;line-height:1.6;">
<p style="margin:0 0 12px;">Hello,</p>
<p style="margin:0 0 18px;">Here are the heavy truck trips logged at the OMSF site this week, per day and area, for the Monthly Works Report for Traffic Management. One trip = one heavy truck arriving at the area (suppliers and third-party haulers included). Days with no trucks show 0. The full report is attached as a PDF.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#F4F7F8;border-radius:10px;margin:0 0 18px;"><tr>${kpi}</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">
<tr><td style="padding:8px 6px 8px 0;font-size:12px;font-weight:700;color:#5C6870;border-bottom:2px solid #18C9CB;">Day</td><td ${th}>Maintenance Building</td><td ${th}>TPSS / MOW</td><td ${th}>Yard</td><td ${th}>Total</td></tr>
${rows}</table>
<p style="margin:22px 0 4px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#18A7A9;">Ready to paste – Maintenance Building</p>
<p style="margin:0 0 8px;padding:10px 14px;background:#F4F7F8;border-left:3px solid #18C9CB;border-radius:6px;font-size:14px;">${lines("mb")}</p>
<p style="margin:14px 0 4px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#18A7A9;">Ready to paste – TPSS / MOW</p>
<p style="margin:0 0 8px;padding:10px 14px;background:#F4F7F8;border-left:3px solid #18C9CB;border-radius:6px;font-size:14px;">${lines("tpss")}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto 8px;"><tr><td align="center" style="background:#18C9CB;border-radius:10px;"><a href="${TRACKER}" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:800;color:#06222A;text-decoration:none;">Open the live tracker</a></td></tr></table>
<p style="margin:0 0 18px;text-align:center;color:#73828B;font-size:12.5px;">Every truck, ticket photo and issue at the gate is in the tracker.</p>
<p style="margin:10px 0 4px;color:#73828B;font-size:12.5px;">This is an automated weekly report generated by MINERVIUM Traffic. Sent every Friday at 9:00 PM.</p>
</td></tr>
<tr><td style="padding:10px 28px 26px;"><table role="presentation" cellpadding="0" cellspacing="0" style="border-top:1px solid #E3E8EB;width:100%;"><tr>
<td style="padding-top:16px;width:64px;vertical-align:middle;"><img src="${APP}/branding/email/emblem.png" width="52" alt="" style="display:block;border:0;height:auto;"></td>
<td style="padding-top:16px;vertical-align:middle;font-size:13px;line-height:1.5;color:#0d1b26;"><b style="font-size:14px;">MINERVIUM Traffic</b><br>Ontario Line RSSOM &middot; OMSF<br><span style="color:#18A7A9;font-weight:600;">Plan &bull; Approve &bull; Log &bull; Report</span><br><span style="color:#73828B;font-size:12px;">Created by Mohamed Jabri</span></td>
</tr></table></td></tr>
</table></td></tr></table></body></html>`;
}

function emailText(days: Day[], T: Record<string, number>, site: number, period: string) {
  return [
    `OMSF weekly heavy truck report – ${period}`, "",
    `Site total: ${site} · Maintenance Building: ${T.mb} · TPSS / MOW: ${T.tpss} · Yard: ${T.yard} · Issues at gate: ${T.issues}`, "",
    "Maintenance Building", ...days.map((d) => `${dayName(d.date)} – ${trips(d.mb)}`), "",
    "TPSS / MOW", ...days.map((d) => `${dayName(d.date)} – ${trips(d.tpss)}`), "",
    `Live tracker: ${TRACKER}`, "", "Full report attached (PDF).", "", "MINERVIUM Traffic · Created by Mohamed Jabri",
  ].join("\n");
}

/* ---------------- PDF (minerviumlabs.com style) ---------------- */
async function reportPdf(days: Day[], T: Record<string, number>, site: number, period: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`OMSF Weekly Heavy Truck Report – ${period}`);
  pdf.setAuthor("Mohamed Jabri – MINERVIUM Labs");
  const page = pdf.addPage([612, 792]);
  const H = await pdf.embedFont(StandardFonts.Helvetica);
  const B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const C = { cream: hex("#f6f5ef"), ink: hex("#203934"), text: hex("#263a37"), muted: hex("#63716c"), green: hex("#376b5b"), sage: hex("#dce9df"), pale: hex("#edf2ec"), line: hex("#e0e5df"), lab: hex("#648175"), ei: hex("#778780"), white: rgb(1, 1, 1) };
  const L = 43, W = 526, top = (y: number) => 792 - y; // y measured from top
  const text = (s: string, x: number, y: number, size: number, font = H, color = C.text) => page.drawText(s, { x, y: top(y), size, font, color });
  const spaced = (s: string, x: number, y: number, size: number, sp: number, font = B, color = C.green) => { for (const ch of s) { text(ch, x, y, size, font, color); x += font.widthOfTextAtSize(ch, size) + sp; } };
  const centered = (s: string, cx: number, y: number, size: number, font = H, color = C.text) => text(s, cx - font.widthOfTextAtSize(s, size) / 2, y, size, font, color);
  const rrect = (x: number, y: number, w: number, h: number, r: number, o: { fill?: ReturnType<typeof rgb>; stroke?: ReturnType<typeof rgb>; bw?: number }) =>
    page.drawSvgPath(`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`, { x, y: top(y), color: o.fill, borderColor: o.stroke, borderWidth: o.bw ?? 0 });
  const emblem = (x: number, y: number, size: number, color: ReturnType<typeof rgb>, bw: number) => {
    const scale = size / 48;
    for (const p of [EMB_A, EMB_B]) page.drawSvgPath(p, { x, y: top(y), scale, borderColor: color, borderWidth: bw, borderLineCap: 1 as never });
  };

  page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: C.cream });
  // header
  emblem(L, 40, 30, C.green, 2.4);
  text("minervium", L + 38, 58, 19, B, C.ink);
  text("lab.", L + 38 + B.widthOfTextAtSize("minervium", 19), 58, 19, H, C.lab);
  spaced("ENGINEERING INTELLIGENCE", L + 39, 68, 5.4, 1.5, B, C.ei);
  const tag = "04 / TRAFFIC", tw = 80;
  rrect(L + W - tw, 44, tw, 20, 10, { stroke: C.green, bw: 0.9 });
  spaced(tag, L + W - tw + 12, 57.5, 7, 1.1, B, C.green);
  page.drawLine({ start: { x: L, y: top(82) }, end: { x: L + W, y: top(82) }, thickness: 0.8, color: C.line });
  // hero
  const heroTop = 96, heroH = 126;
  try {
    const img = await pdf.embedJpg(await (await fetch(`${APP}/branding/email/traffic-banner.jpg`)).arrayBuffer());
    page.drawImage(img, { x: L, y: top(heroTop + heroH), width: W, height: heroH });
    page.drawRectangle({ x: L, y: top(heroTop + heroH), width: W, height: heroH, color: C.ink, opacity: 0.6 });
  } catch { page.drawRectangle({ x: L, y: top(heroTop + heroH), width: W, height: heroH, color: C.ink }); }
  text("Weekly Heavy Truck Report", L + 20, heroTop + heroH - 36, 23, B, C.white);
  text(`Ontario Line RSSOM · OMSF   |   ${period}`, L + 20, heroTop + heroH - 17, 9.5, H, C.sage);
  // KPIs
  const ky = 238, kh = 56, gap = 8, kw = (W - gap * 4) / 5;
  const kpis: [string, number][] = [["Site total trips", site], ["Maintenance Building", T.mb], ["TPSS / MOW", T.tpss], ["Yard (all 3 areas)", T.yard], ["Issues at gate", T.issues]];
  kpis.forEach(([label, v], i) => {
    const x = L + i * (kw + gap), dark = i === 0;
    rrect(x, ky, kw, kh, 9, { fill: dark ? C.ink : C.white, stroke: dark ? C.ink : C.line, bw: 0.8 });
    text(String(v), x + 11, ky + 27, 21, B, dark ? C.white : (i === 4 && v > 0 ? hex("#b42318") : C.green));
    text(label, x + 11, ky + 45, 7.3, H, dark ? C.sage : C.muted);
  });
  // table
  spaced("TRIPS PER DAY AND AREA", L, 318, 8.5, 1.2);
  const cols = [176, 100, 72, 55, 55, 68]; const heads = ["Day", "Maintenance Building", "TPSS / MOW", "Yard", "Total", "Issues at gate"];
  const ty = 326, rh = 21, nrows = days.length + 2;
  rrect(L, ty, W, rh * nrows, 9, { fill: C.white, stroke: C.line, bw: 0.8 });
  page.drawRectangle({ x: L + 0.5, y: top(ty + rh), width: W - 1, height: rh - 9, color: C.sage });
  rrect(L + 0.5, ty + 0.5, W - 1, rh - 0.5, 8.5, { fill: C.sage });
  page.drawRectangle({ x: L + 0.5, y: top(ty + rh), width: W - 1, height: rh - 9, color: C.sage });
  const cx: number[] = []; let acc = L; for (const w of cols) { cx.push(acc + w / 2); acc += w; }
  heads.forEach((h, i) => i === 0 ? text(h, L + 12, ty + 14, 7.8, B, C.ink) : centered(h, cx[i], ty + 14, 7.8, B, C.ink));
  const rowsData: (string | number)[][] = days.map((d) => [dayName(d.date), d.mb, d.tpss, d.yard, d.mb + d.tpss + d.yard, d.issues]);
  rowsData.push(["Week total", T.mb, T.tpss, T.yard, site, T.issues]);
  rowsData.forEach((r, ri) => {
    const y = ty + rh * (ri + 1), last = ri === rowsData.length - 1;
    if (last) page.drawRectangle({ x: L + 0.5, y: top(y + rh) + 6, width: W - 1, height: rh - 6, color: C.pale });
    if (last) rrect(L + 0.5, y, W - 1, rh - 0.5, 8.5, { fill: C.pale });
    if (last) page.drawRectangle({ x: L + 0.5, y: top(y + rh - 10), width: W - 1, height: 10, color: C.pale });
    page.drawLine({ start: { x: L, y: top(y) }, end: { x: L + W, y: top(y) }, thickness: 0.6, color: C.line });
    r.forEach((v, i) => {
      const f = last || i === 4 ? B : H, col = last || i === 4 ? C.ink : (i === 5 && Number(v) > 0 ? hex("#b42318") : C.text);
      i === 0 ? text(String(v), L + 12, y + 14, 9, f, col) : centered(String(v), cx[i], y + 14, 9, f, col);
    });
  });
  // monthly-report lines
  const my = ty + rh * nrows + 26;
  spaced("FOR THE MONTHLY WORKS REPORT", L, my, 8.5, 1.2);
  const bw = (W - 10) / 2, bh = 18 + days.length * 12.5 + 8;
  (["mb", "tpss"] as const).forEach((k, i) => {
    const x = L + i * (bw + 10);
    rrect(x, my + 8, bw, bh, 8, { fill: C.white, stroke: C.line, bw: 0.8 });
    page.drawRectangle({ x, y: top(my + 8 + bh) + 4, width: 2.5, height: bh - 8, color: C.green });
    text(k === "mb" ? "Maintenance Building" : "TPSS / MOW", x + 13, my + 24, 9, B, C.ink);
    days.forEach((d, j) => text(`${dayName(d.date)} – ${trips(d[k])}`, x + 13, my + 38 + j * 12.5, 8.5, H, C.text));
  });
  const ny = my + 8 + bh + 18;
  text("One trip = one heavy truck arriving at the area (in and out = 1), suppliers and third-party haulers included. Days with no trucks are", L, ny, 7.6, H, C.muted);
  text("reported as 0. Source: OMSF Site Traffic & Delivery Tracker – traffic.minerviumlabs.com", L, ny + 11, 7.6, H, C.muted);
  // footer
  page.drawLine({ start: { x: L, y: 42 }, end: { x: L + W, y: 42 }, thickness: 0.8, color: C.line });
  emblem(L, 753, 12, C.green, 1.6);
  text("Powered by MINERVIUM Labs · Created by Mohamed Jabri", L + 17, 762, 7.6, H, C.muted);
  const gen = new Date().toLocaleString("en-US", { timeZone: "America/Toronto", weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  const gt = `Generated ${gen}`; text(gt, L + W - H.widthOfTextAtSize(gt, 7.6), 762, 7.6, H, C.muted);
  return await pdf.save();
}

function b64(bytes: Uint8Array) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body: { key?: string; days?: Day[]; test?: boolean; preview?: boolean };
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows } = await sb.from("truck_settings").select("key,value").in("key", ["weekly_report_key", "weekly_report_to"]);
  const cfg = Object.fromEntries((rows || []).map((r: { key: string; value: string }) => [r.key, r.value]));
  if (!cfg.weekly_report_key || body.key !== cfg.weekly_report_key) return json({ error: "unauthorized" }, 401);
  const days = (body.days || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d?.date))).slice(0, 7)
    .map((d) => ({ date: d.date, mb: n(d.mb), tpss: n(d.tpss), yard: n(d.yard), issues: n(d.issues) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length !== 7) return json({ error: "need 7 days" }, 400);
  const T = { mb: 0, tpss: 0, yard: 0, issues: 0 } as Record<string, number>;
  for (const d of days) { T.mb += d.mb; T.tpss += d.tpss; T.yard += d.yard; T.issues += d.issues; }
  const site = T.mb + T.tpss + T.yard;
  const period = periodText(days);
  const pdfBytes = await reportPdf(days, T, site, period);
  const fname = `OMSF Weekly Truck Report ${days[0].date} to ${days[6].date}.pdf`;
  if (body.preview) return new Response(pdfBytes, { headers: { "Content-Type": "application/pdf" } });
  const to = String(cfg.weekly_report_to || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!to.length) return json({ error: "no recipients set" }, 400);
  const subject = `${body.test ? "[TEST] " : ""}OMSF heavy truck trips – week of ${period}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: SENDER, to, subject, html: emailHtml(days, T, site, period), text: emailText(days, T, site, period), attachments: [{ filename: fname, content: b64(pdfBytes) }] }),
  });
  const out = await res.text();
  return json({ ok: res.ok, recipients: to.length, resend: out.slice(0, 300) }, res.ok ? 200 : 502);
});

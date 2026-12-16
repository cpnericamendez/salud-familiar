// ─────────────────────────────────────────────────────────────
//  Feed iCalendar de turnos (suscripción única por integrante)
//  Vercel Serverless Function → /api/calendario?token=...
//  Lee los turnos de Firestore (mismo SDK y config que la app) y
//  los devuelve como calendario .ics.
//  NOTA: el token solo da oscuridad a la URL; la privacidad real
//  depende de cerrar las reglas de Firestore (tarea pendiente).
// ─────────────────────────────────────────────────────────────

import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDpcg9XgtU2jdHVljydsnaTVeF_Oh9P0zU",
  authDomain: "salud-familiar-e0d33.firebaseapp.com",
  projectId: "salud-familiar-e0d33",
  storageBucket: "salud-familiar-e0d33.firebasestorage.app",
  messagingSenderId: "731200048577",
  appId: "1:731200048577:web:5276eea4cdbc45bf097340",
};

// El token vive solo en la variable de entorno CALENDAR_TOKEN de Vercel,
// nunca en el código, para no exponerlo en el repositorio.
const TOKEN = process.env.CALENDAR_TOKEN || "";

// ── Helpers de formato iCalendar ──
function esc(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
function compactDate(d) { return String(d || "").replace(/-/g, ""); }
function utcStamp() { return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }

function eventLines(a, memberName, alarmHour = 8) {
  const day = compactDate(a.date);
  const title = `${a.title || "Turno"}${memberName ? ` (${memberName})` : ""}`;
  const desc = [a.specialist, a.notes].filter(Boolean).join(" — ");
  const lines = ["BEGIN:VEVENT", `UID:${a.id}@salud-familiar`, `DTSTAMP:${utcStamp()}`];
  if (a.time) {
    const [h, m] = String(a.time).split(":");
    const hh = String(h).padStart(2, "0");
    const mm = String(m || "00").padStart(2, "0");
    const endHh = String(Math.min(parseInt(h, 10) + 1, 23)).padStart(2, "0");
    lines.push(`DTSTART:${day}T${hh}${mm}00`, `DTEND:${day}T${endHh}${mm}00`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${day}`);
  }
  lines.push(`SUMMARY:${esc(title)}`);
  if (desc) lines.push(`DESCRIPTION:${esc(desc)}`);
  if (a.location) lines.push(`LOCATION:${esc(a.location)}`);
  lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`,
    `TRIGGER;VALUE=DATE-TIME:${day}T${String(alarmHour).padStart(2, "0")}0000`, "END:VALARM", "END:VEVENT");
  return lines;
}

// Construye el .ics a partir de los datos ya decodificados de la app
// ({ appointments, members }). Incluye solo turnos con fecha >= today.
export function buildFeedICS(data, today) {
  const appts = Array.isArray(data && data.appointments) ? data.appointments : [];
  const members = Array.isArray(data && data.members) ? data.members : [];
  const nameById = {};
  members.forEach(m => { if (m && m.id != null) nameById[m.id] = m.name; });

  let lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//salud-familiar//feed//ES",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Salud Familiar"];
  appts
    .filter(a => a && a.date && a.date >= today)
    .forEach(a => { lines = lines.concat(eventLines(a, nameById[a.memberId])); });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

function todayAR() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

export default async function handler(req, res) {
  if (!TOKEN) {
    res.status(503).send("Feed no configurado: falta la variable de entorno CALENDAR_TOKEN");
    return;
  }
  const token = (req.query && req.query.token) || "";
  if (token !== TOKEN) {
    res.status(403).send("Forbidden");
    return;
  }
  try {
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const snap = await getDoc(doc(db, "familyData", "shared"));
    const data = snap.exists() ? snap.data() : {};
    const ics = buildFeedICS(data, todayAR());
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=1800");
    res.status(200).send(ics);
  } catch (e) {
    res.status(500).send("Error generando el calendario");
  }
}

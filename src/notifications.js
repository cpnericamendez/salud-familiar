// ─────────────────────────────────────────────────────────────
//  Avisos de agenda, sonido y exportación a calendario (.ics)
// ─────────────────────────────────────────────────────────────

// Escapa los caracteres especiales del formato iCalendar.
function esc(s) {
  return String(s || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// "YYYY-MM-DD" -> "YYYYMMDD"
function compactDate(d) {
  return String(d || "").replace(/-/g, "");
}

// Fecha/hora UTC compacta con Z, para DTSTAMP.
function utcStamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Arma un archivo iCalendar (.ics) para un turno, con una alarma a la
 * mañana del día del turno. Usa horas "flotantes" (hora local del
 * teléfono) en DTSTART/DTEND/TRIGGER para evitar corrimientos por UTC.
 *
 * @returns {string} texto iCalendar completo (líneas separadas por CRLF)
 */
export function buildICS({ uid, title, description = "", location = "", date, time = "", alarmHour = 8 }) {
  const day = compactDate(date);
  const alarm = `${String(alarmHour).padStart(2, "0")}0000`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//salud-familiar//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}@salud-familiar`,
    `DTSTAMP:${utcStamp()}`,
  ];

  if (time) {
    const [h, m] = time.split(":");
    const hh = String(h).padStart(2, "0");
    const mm = String(m || "00").padStart(2, "0");
    const endHh = String(Math.min(parseInt(h, 10) + 1, 23)).padStart(2, "0");
    lines.push(`DTSTART:${day}T${hh}${mm}00`);
    lines.push(`DTEND:${day}T${endHh}${mm}00`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${day}`);
  }

  lines.push(`SUMMARY:${esc(title)}`);
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  if (location) lines.push(`LOCATION:${esc(location)}`);

  lines.push(
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(title)}`,
    `TRIGGER;VALUE=DATE-TIME:${day}T${alarm}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  );

  return lines.join("\r\n") + "\r\n";
}

// ─────────────────────────────────────────────────────────────
//  Agenda del día y disparo "una vez por día"
// ─────────────────────────────────────────────────────────────

// true si todavía no se mostró el aviso en el día `today` ("YYYY-MM-DD").
export function isNewDay(lastShown, today) {
  return lastShown !== today;
}

// Separa los turnos de hoy y mañana a partir del campo `date` exacto.
export function upcomingAppointments(appointments, today, tomorrow) {
  const list = appointments || [];
  return {
    hoy: list.filter(a => a.date === today),
    manana: list.filter(a => a.date === tomorrow),
  };
}

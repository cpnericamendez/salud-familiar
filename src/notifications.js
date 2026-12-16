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

// ─────────────────────────────────────────────────────────────
//  Helpers de navegador: sonido, vibración y descarga
//  (todos tolerantes a navegadores sin soporte: no lanzan)
// ─────────────────────────────────────────────────────────────

let _audioCtx = null;

// Crea o reanuda el contexto de audio. Debe llamarse desde un gesto del
// usuario (el toque del PIN), porque los navegadores bloquean el audio
// hasta que hay una interacción.
export function primeAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!_audioCtx) _audioCtx = new AC();
    if (_audioCtx.state === "suspended") _audioCtx.resume();
  } catch (_) { /* sin audio: seguimos */ }
}

// Reproduce un bip corto y vibra el teléfono, si se puede.
export function playTone() {
  try {
    if (_audioCtx && _audioCtx.state !== "closed") {
      if (_audioCtx.state === "suspended") _audioCtx.resume();
      const osc = _audioCtx.createOscillator();
      const gain = _audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      const t = _audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(_audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    }
  } catch (_) { /* sin audio: seguimos */ }
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (_) { /* sin vibración */ }
}

// Dispara la descarga de un archivo .ics en el navegador.
export function downloadICS(filename, icsString) {
  try {
    const blob = new Blob([icsString], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (_) { /* sin descarga: seguimos */ }
}

import { describe, it, expect } from "vitest";
import { buildFeedICS } from "./calendario.js";

const data = {
  members: [{ id: 3, name: "Lucía" }],
  appointments: [
    { id: 100, memberId: 3, title: "Pediatría", date: "2026-12-20", time: "09:00", specialist: "Dra. Pérez", location: "", notes: "" },
    { id: 99, memberId: 3, title: "Control viejo", date: "2026-01-01", time: "" },
  ],
};

describe("buildFeedICS", () => {
  it("incluye turnos futuros con nombre del integrante y alarma", () => {
    const ics = buildFeedICS(data, "2026-12-16");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Pediatría (Lucía)");
    expect(ics).toContain("DTSTART:20261220T090000");
    expect(ics).toContain("TRIGGER;VALUE=DATE-TIME:20261220T080000");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("excluye turnos pasados", () => {
    const ics = buildFeedICS(data, "2026-12-16");
    expect(ics).not.toContain("Control viejo");
  });
  it("datos vacíos devuelven un calendario válido sin eventos", () => {
    const ics = buildFeedICS({}, "2026-12-16");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
});

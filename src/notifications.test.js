import { describe, it, expect } from "vitest";
import { buildICS } from "./notifications.js";

describe("buildICS", () => {
  it("evento con hora: DTSTART local flotante y alarma a las 08:00 del día", () => {
    const ics = buildICS({ uid: "1", title: "Pediatría", description: "", location: "", date: "2026-12-21", time: "09:00" });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261221T090000");
    expect(ics).toContain("DTEND:20261221T100000");
    expect(ics).toContain("TRIGGER;VALUE=DATE-TIME:20261221T080000");
    expect(ics).toContain("SUMMARY:Pediatría");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("sin hora: evento de día completo con alarma a las 08:00", () => {
    const ics = buildICS({ uid: "2", title: "Control", description: "", location: "", date: "2026-12-31", time: "" });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("TRIGGER;VALUE=DATE-TIME:20261231T080000");
  });
  it("escapa coma, punto y coma y salto de línea en los textos", () => {
    const ics = buildICS({ uid: "3", title: "Dr. A; B, C", description: "linea1\nlinea2", location: "", date: "2026-01-05", time: "" });
    expect(ics).toContain("SUMMARY:Dr. A\\; B\\, C");
    expect(ics).toContain("DESCRIPTION:linea1\\nlinea2");
  });
  it("usa CRLF entre líneas", () => {
    const ics = buildICS({ uid: "4", title: "X", description: "", location: "", date: "2026-01-05", time: "" });
    expect(ics).toContain("\r\n");
  });
});

// The calendar link (supabase/functions/calendar/ics.js). Run: node --test tests/calendar.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { calendar, starredEvents } from "../supabase/functions/calendar/ics.js";
const E = (o) => ({ id: "a1", title: "Show", start: "2027-01-10", time: "8 PM", venue: "Hall", city: "Santa Ana", ...o });
const cal = (o) => calendar([E(o)], "https://theshowshack.com/");

test("only starred, dated shows; a merged show keeps its star; picks use p:", () => {
  const evs = [E({}), E({ id: "b", aka: ["old"] }), E({ id: "c" }), E({ id: "d", added: true }), E({ id: "w", recurrence: "weekly" }), E({ id: "n", start: null })];
  assert.deepEqual(starredEvents(evs, ["e:a1", "e:old", "p:d", "e:w", "e:n"]).map((e) => e.id), ["a1", "b", "d"]);
});
test("LA time, winter and summer", () => {
  assert.match(cal({}), /DTSTART:20270111T040000Z\r\nDTEND:20270111T070000Z/);
  assert.match(cal({ start: "2027-07-10" }), /DTSTART:20270711T030000Z/);
});
test("1 AM belongs to the night before; a range starts at its start", () => {
  assert.match(cal({ time: "1 AM" }), /DTSTART:20270111T090000Z/);
  assert.match(cal({ time: "6–8 PM" }), /DTSTART:20270111T020000Z/);
});
test("no time = all day, festivals keep their span", () => {
  assert.match(cal({ time: null }), /DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270111/);
  assert.match(cal({ time: null, kind: "festival", end: "2027-01-12" }), /DTEND;VALUE=DATE:20270113/);
});
test("special characters are escaped, long lines folded, nothing can add its own lines", () => {
  const c = cal({ title: "A, B; C\nATTENDEE:x " + "🎸é".repeat(40) });
  assert.match(c, /SUMMARY:A\\, B\\; C\\nATTENDEE/);
  assert.ok(c.split("\r\n").every((l) => Buffer.byteLength(l) <= 75 && !l.startsWith("ATTENDEE")));
});
test("cancelled shows say so; no shows is still a valid calendar", () => {
  assert.match(cal({ status: "cancelled" }), /STATUS:CANCELLED\r\nSUMMARY:CANCELLED: Show/);
  assert.match(calendar([], "https://x/"), /^BEGIN:VCALENDAR[\s\S]*END:VCALENDAR\r\n$/);
});

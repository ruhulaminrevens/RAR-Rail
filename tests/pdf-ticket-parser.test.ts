import { describe, expect, it } from 'vitest';
import { parseBrTicketText } from '../shared/pdf-ticket-parser';

describe('Client-Side Bangladesh Railway PDF e-Ticket Parser', () => {
  it('parses a standard Shohoz/BR e-ticket PDF text with hyphenated coach-seat codes', () => {
    const samplePdfText = `
      BANGLADESH RAILWAY E-TICKET
      PNR Number: 67A9B2C1
      Train Name & Number: SILKCITY EXPRESS (753)
      From Station: Dhaka
      To Station: Rajshahi
      Journey Date & Time: 05-Jan-2027 14:30
      Class: SNIGDHA
      Seat(s): CHA-12, CHA-13, CHA-14, CHA-15
      Total Fare: BDT 2,140.00
    `;

    const parsed = parseBrTicketText(samplePdfText);
    expect(parsed.confidence).toBe('high');
    expect(parsed.trainNumber).toBe('753');
    expect(parsed.fromStationId).toBe('dhaka');
    expect(parsed.toStationId).toBe('rajshahi');
    expect(parsed.journeyDate).toBe('2027-01-05');
    expect(parsed.departureTime).toBe('14:30');
    expect(parsed.classCode).toBe('SNIGDHA');
    expect(parsed.coach).toBe('CHA');
    expect(parsed.seats).toBe('12, 13, 14, 15');
    expect(parsed.passengerCount).toBe(4);
    expect(parsed.pnr).toBe('67A9B2C1');
    expect(parsed.fareBdt).toBe(2140);
  });

  it('parses separate Coach / Seats labels and PM times cleanly', () => {
    const altText = `
      Bangladesh Railway
      Train No: 705
      From: Dhaka
      To: Santahar
      Date of Journey: 2027-01-12 08:15 PM
      Class: Shovan Chair
      Coach: KA
      Seats: 21, 22
      PNR: ZX889911
      Total Amount: ৳690
    `;
    const parsed = parseBrTicketText(altText);
    expect(parsed.trainNumber).toBe('705');
    expect(parsed.fromStationId).toBe('dhaka');
    expect(parsed.toStationId).toBe('santahar');
    expect(parsed.journeyDate).toBe('2027-01-12');
    expect(parsed.departureTime).toBe('20:15');
    expect(parsed.classCode).toBe('S_CHAIR');
    expect(parsed.coach).toBe('KA');
    expect(parsed.passengerCount).toBe(2);
    expect(parsed.fareBdt).toBe(690);
  });

  it('returns low confidence and helpful warnings on unrecognized text', () => {
    const parsed = parseBrTicketText('Random unrelated receipt 12345');
    expect(parsed.confidence).toBe('low');
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });
});

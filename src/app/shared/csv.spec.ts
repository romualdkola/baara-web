import { csvDay, toCsv } from './csv';

describe('toCsv', () => {
  it('sépare par des points-virgules, met tout entre guillemets et commence par la marque UTF-8', () => {
    const csv = toCsv(['Nom', 'Missions'], [['Awa', 3]]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual(['"Nom";"Missions"', '"Awa";"3"']);
  });

  it('double les guillemets, vide les valeurs absentes et traduit les booléens', () => {
    const csv = toCsv(['A', 'B', 'C', 'D'], [['dit "oui"', null, true, false]]);
    expect(csv.split('\r\n')[1]).toBe('"dit ""oui""";"";"Oui";"Non"');
  });
});

describe('csvDay', () => {
  it('garde le jour d’une date ISO', () => {
    expect(csvDay('2026-12-16T10:30:00Z')).toBe('2026-12-16');
    expect(csvDay(null)).toBe('');
  });
});

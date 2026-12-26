// instruments.js — ladenie nástrojov a výpočet hmatov v 1. polohe.
(function (global) {
  'use strict';

  // Struny zdola nahor (od najhrubšej). pc = pitch class prázdnej struny, midi = jej skutočná výška.
  const INSTRUMENTS = {
    husle: {
      id: 'husle',
      name: 'husle',
      // G – D – A – E
      strings: [
        { name: 'G', pc: 7, midi: 55 },
        { name: 'D', pc: 2, midi: 62 },
        { name: 'A', pc: 9, midi: 69 },
        { name: 'E', pc: 4, midi: 76 }
      ]
    },
    viola: {
      id: 'viola',
      name: 'viola',
      // C – G – D – A
      strings: [
        { name: 'C', pc: 0, midi: 48 },
        { name: 'G', pc: 7, midi: 55 },
        { name: 'D', pc: 2, midi: 62 },
        { name: 'A', pc: 9, midi: 69 }
      ]
    },
    kontrabas: {
      id: 'kontrabas',
      name: 'kontrabas',
      // E – A – D – G (zdola nahor), ladenie v kvartách
      strings: [
        { name: 'E', pc: 4, midi: 28 },
        { name: 'A', pc: 9, midi: 33 },
        { name: 'D', pc: 2, midi: 38 },
        { name: 'G', pc: 7, midi: 43 }
      ]
    }
  };

  // 1. poloha: poltónová vzdialenosť od prázdnej struny -> prst.
  // 0 = prázdna struna, 4 = malíček (alebo prázdna vyššia struna).
  const FINGER = [0, 1, 1, 2, 2, 3, 3, 4];
  const MAX_SEMITONE = 7;

  // Umiestni jeden tón (pitch class) na konkrétnu strunu v 1. polohe.
  // Vráti hmat alebo null, ak je tón mimo dosahu (> MAX_SEMITONE).
  function placeOn(instrumentId, stringIndex, notePc) {
    const inst = INSTRUMENTS[instrumentId];
    const str = inst.strings[stringIndex];
    if (!str) return null;
    const d = ((notePc - str.pc) % 12 + 12) % 12;
    if (d > MAX_SEMITONE) return null;
    return {
      stringIndex: stringIndex,
      stringName: str.name,
      semis: d,
      finger: FINGER[d],
      isOpen: d === 0,
      midi: str.midi + d,
      pc: notePc
    };
  }

  global.Instruments = {
    INSTRUMENTS: INSTRUMENTS,
    MAX_SEMITONE: MAX_SEMITONE,
    placeOn: placeOn
  };
})(window);

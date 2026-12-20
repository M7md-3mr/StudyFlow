(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.StudyFlowUnits = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const C_LIGHT = 299792458;

  // Case-sensitive canonical units (factor to base unit of category)
  const LINEAR_CATS = {
    length: {
      base: 'm',
      units: {
        nm: 1e-9, um: 1e-6, 'μm': 1e-6, mm: 1e-3, cm: 1e-2, m: 1, km: 1e3,
        in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344,
      },
    },
    mass: {
      base: 'kg',
      units: {
        ug: 1e-9, 'μg': 1e-9, mg: 1e-6, g: 1e-3, kg: 1, t: 1e3,
        oz: 0.028349523125, lb: 0.45359237,
      },
    },
    time: {
      base: 's',
      units: {
        ns: 1e-9, us: 1e-6, 'μs': 1e-6, ms: 1e-3, s: 1, min: 60, h: 3600, hr: 3600, d: 86400, day: 86400,
      },
    },
    speed: {
      base: 'm/s',
      units: {
        'm/s': 1, 'km/h': 1 / 3.6, 'kph': 1 / 3.6, 'mph': 0.44704, 'ft/s': 0.3048, 'kn': 0.5144444444,
      },
    },
    accel: {
      base: 'm/s^2',
      units: {
        'm/s^2': 1, 'm/s²': 1, 'g0': 9.80665, 'ft/s^2': 0.3048,
      },
    },
    force: {
      base: 'N',
      units: {
        mN: 1e-3, N: 1, kN: 1e3, MN: 1e6, dyn: 1e-5, lbf: 4.4482216152605, kgf: 9.80665,
      },
    },
    energy: {
      base: 'J',
      units: {
        meV: 1.602176634e-22, eV: 1.602176634e-19, keV: 1.602176634e-16, MeV: 1.602176634e-13,
        J: 1, kJ: 1e3, MJ: 1e6, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6,
      },
    },
    power: {
      base: 'W',
      units: {
        mW: 1e-3, W: 1, kW: 1e3, MW: 1e6, GW: 1e9, hp: 745.6998715822702,
      },
    },
    pressure: {
      base: 'Pa',
      units: {
        Pa: 1, hPa: 100, kPa: 1e3, MPa: 1e6, bar: 1e5, mbar: 100,
        atm: 101325, mmHg: 133.322387415, torr: 133.322368421, psi: 6894.757293168,
      },
    },
    angle: {
      base: 'rad',
      units: {
        rad: 1, deg: Math.PI / 180, '°': Math.PI / 180, grad: Math.PI / 200, rev: 2 * Math.PI,
      },
    },
    frequency: {
      base: 'Hz',
      units: {
        Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, THz: 1e12,
      },
    },
    voltage: {
      base: 'V',
      units: { uV: 1e-6, 'μV': 1e-6, mV: 1e-3, V: 1, kV: 1e3, MV: 1e6 },
    },
    current: {
      base: 'A',
      units: { uA: 1e-6, 'μA': 1e-6, mA: 1e-3, A: 1, kA: 1e3 },
    },
    resistance: {
      base: 'Ohm',
      units: { mOhm: 1e-3, Ohm: 1, ohm: 1, 'Ω': 1, kOhm: 1e3, 'kΩ': 1e3, MOhm: 1e6, 'MΩ': 1e6 },
    },
    data: {
      base: 'B',
      units: {
        bit: 0.125, B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4, PB: 1024 ** 5,
        KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4,
      },
    },
  };

  const UNIT_ALIASES = {
    '°C': 'C', 'degC': 'C', 'celsius': 'C', 'Celsius': 'C',
    '°F': 'F', 'degF': 'F', 'fahrenheit': 'F', 'Fahrenheit': 'F',
    'kelvin': 'K', 'Kelvin': 'K',
    'meters': 'm', 'meter': 'm', 'sec': 's', 'secs': 's', 'mins': 'min',
    'hours': 'h', 'hour': 'h', 'volts': 'V', 'amps': 'A', 'ohms': 'Ohm',
    'bytes': 'B', 'ev': 'eV', 'kev': 'keV', 'mev': 'MeV', 'kwh': 'kWh', 'kpa': 'kPa', 'mpa': 'MPa',
    'mmhg': 'mmHg', 'hz': 'Hz', 'khz': 'kHz', 'mhz': 'MHz', 'ghz': 'GHz',
  };

  function normUnit(u) {
    const t = String(u || '').trim();
    if (!t) return '';
    return UNIT_ALIASES[t] || t;
  }

  function findCategory(unit) {
    const u = normUnit(unit);
    if (u === 'C' || u === 'F' || u === 'K') return 'temperature';
    for (const [cat, def] of Object.entries(LINEAR_CATS)) {
      if (Object.prototype.hasOwnProperty.call(def.units, u)) return cat;
    }
    // Case-insensitive fallback if unambiguous
    const ul = u.toLowerCase();
    for (const [cat, def] of Object.entries(LINEAR_CATS)) {
      for (const k of Object.keys(def.units)) {
        if (k.toLowerCase() === ul && k !== 'm' && k !== 'M') return cat;
      }
    }
    return null;
  }

  function resolveUnitKey(cat, unit) {
    const u = normUnit(unit);
    if (cat === 'temperature') return u;
    const units = LINEAR_CATS[cat].units;
    if (Object.prototype.hasOwnProperty.call(units, u)) return u;
    const ul = u.toLowerCase();
    for (const k of Object.keys(units)) {
      if (k.toLowerCase() === ul) return k;
    }
    return u;
  }

  function convertTemp(val, from, to) {
    let k;
    if (from === 'K') k = val;
    else if (from === 'C') k = val + 273.15;
    else if (from === 'F') k = (val - 32) * (5 / 9) + 273.15;
    else throw new Error(`Unknown temperature unit: ${from}`);

    if (to === 'K') return k;
    if (to === 'C') return k - 273.15;
    if (to === 'F') return (k - 273.15) * (9 / 5) + 32;
    throw new Error(`Unknown temperature unit: ${to}`);
  }

  function formatSmart(n) {
    if (!Number.isFinite(n)) return String(n);
    if (n === 0) return '0';
    const a = Math.abs(n);
    if (a >= 1e-4 && a < 1e9) {
      return Number(n.toPrecision(10)).toString();
    }
    return n.toExponential(6).replace(/\.?0+e/, 'e');
  }

  function convert(value, fromRaw, toRaw) {
    const val = Number(value);
    if (!Number.isFinite(val)) throw new Error('Invalid conversion value');
    const fromCat = findCategory(fromRaw);
    const toCat = findCategory(toRaw);
    if (!fromCat || !toCat) throw new Error(`Unknown unit: ${!fromCat ? fromRaw : toRaw}`);

    const from = resolveUnitKey(fromCat, fromRaw);
    const to = resolveUnitKey(toCat, toRaw);

    if (fromCat === 'temperature' && toCat === 'temperature') {
      const out = convertTemp(val, from, to);
      const dispFrom = from === 'K' ? 'K' : `°${from}`;
      const dispTo = to === 'K' ? 'K' : `°${to}`;
      return { value: out, from: dispFrom, to: dispTo, formatted: `${formatSmart(out)} ${dispTo}`, category: 'temperature' };
    }

    // Wavelength <-> Frequency bridge (c = λ f)
    if ((fromCat === 'frequency' && toCat === 'length') || (fromCat === 'length' && toCat === 'frequency')) {
      const baseFrom = val * LINEAR_CATS[fromCat].units[from];
      if (baseFrom <= 0) throw new Error('Wavelength/frequency must be positive');
      const baseTo = C_LIGHT / baseFrom;
      const out = baseTo / LINEAR_CATS[toCat].units[to];
      return { value: out, from, to, formatted: `${formatSmart(out)} ${to}`, category: 'wave' };
    }

    if (fromCat !== toCat) {
      throw new Error(`Incompatible units: ${from} (${fromCat}) -> ${to} (${toCat})`);
    }
    const baseVal = val * LINEAR_CATS[fromCat].units[from];
    const out = baseVal / LINEAR_CATS[toCat].units[to];
    return { value: out, from, to, formatted: `${formatSmart(out)} ${to}`, category: fromCat };
  }

  function tryParseConversion(expr) {
    const m = String(expr || '').trim().match(/^([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*([°μΩa-zA-Z/^0-9²]+)\s+(?:to|in|->)\s+([°μΩa-zA-Z/^0-9²]+)$/i);
    if (!m) return null;
    try {
      return convert(Number(m[1]), m[2], m[3]);
    } catch (err) {
      return { error: err.message };
    }
  }

  const UNIT_CATEGORIES = [
    { id: 'length', label: 'Length', units: ['nm', 'mm', 'cm', 'm', 'km', 'in', 'ft', 'mi'] },
    { id: 'mass', label: 'Mass', units: ['mg', 'g', 'kg', 't', 'oz', 'lb'] },
    { id: 'time', label: 'Time', units: ['ns', 'ms', 's', 'min', 'h', 'd'] },
    { id: 'speed', label: 'Speed', units: ['m/s', 'km/h', 'mph', 'ft/s'] },
    { id: 'force', label: 'Force', units: ['mN', 'N', 'kN', 'lbf', 'kgf'] },
    { id: 'energy', label: 'Energy', units: ['eV', 'keV', 'MeV', 'J', 'kJ', 'cal', 'kcal', 'kWh'] },
    { id: 'power', label: 'Power', units: ['mW', 'W', 'kW', 'MW', 'hp'] },
    { id: 'pressure', label: 'Pressure', units: ['Pa', 'kPa', 'MPa', 'atm', 'bar', 'mmHg', 'psi'] },
    { id: 'temperature', label: 'Temp', units: ['C', 'F', 'K'] },
    { id: 'angle', label: 'Angle', units: ['deg', 'rad', 'grad', 'rev'] },
    { id: 'frequency', label: 'Freq/λ', units: ['Hz', 'kHz', 'MHz', 'GHz', 'nm', 'm'] },
    { id: 'voltage', label: 'Voltage', units: ['uV', 'mV', 'V', 'kV'] },
    { id: 'current', label: 'Current', units: ['uA', 'mA', 'A'] },
    { id: 'resistance', label: 'Resist.', units: ['Ohm', 'kOhm', 'MOhm'] },
    { id: 'data', label: 'Data', units: ['B', 'KB', 'MB', 'GB', 'TB'] },
  ];

  return { convert, tryParseConversion, UNIT_CATEGORIES, findCategory };
});

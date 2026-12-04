/* Kiraan waktu solat (algoritma astronomi standard), parameter gaya JAKIM */
(function (g) {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const sin = d => Math.sin(d * D2R), cos = d => Math.cos(d * D2R), tan = d => Math.tan(d * D2R);
  const asin = x => Math.asin(x) * R2D, acos = x => Math.acos(x) * R2D, atan2 = (y, x) => Math.atan2(y, x) * R2D;
  const acot = x => Math.atan(1 / x) * R2D;
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPos(jd) {
    const D = jd - 2451545.0;
    const gq = fix(357.529 + 0.98560028 * D, 360);
    const q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(gq) + 0.020 * sin(2 * gq), 360);
    const e = 23.439 - 0.00000036 * D;
    const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
  }

  /**
   * @param {Date} date  tarikh tempatan
   * @param {number} lat
   * @param {number} lng
   * @param {number} tz  zon waktu (jam), cth 8
   * @returns {{imsak,subuh,syuruk,dhuha,zohor,asar,maghrib,isyak}} masa dalam jam perpuluhan
   */
  /* Kaedah kiraan antarabangsa: f = sudut Subuh, i = sudut Isyak (atau iMin = minit selepas Maghrib), h = ihtiyati (minit) */
  const METHODS = {
    jakim:   { f: 20,   i: 18,   h: 2, n: 'JAKIM / MUIS / KEMENAG' },
    mwl:     { f: 18,   i: 17,   h: 0, n: 'Muslim World League' },
    isna:    { f: 15,   i: 15,   h: 0, n: 'ISNA (Amerika Utara)' },
    egypt:   { f: 19.5, i: 17.5, h: 0, n: 'Egyptian General Authority' },
    makkah:  { f: 18.5, iMin: 90, h: 0, n: 'Umm al-Qura (Makkah)' },
    karachi: { f: 18,   i: 18,   h: 0, n: 'Univ. Islamic Sciences, Karachi' },
    gulf:    { f: 19.5, iMin: 90, h: 0, n: 'Gulf Region' },
    turkey:  { f: 18,   i: 17,   h: 0, n: 'Diyanet (Turki)' }
  };
  /* Kaedah lazim ikut negara (kod ISO) */
  const BY_CC = { my: 'jakim', sg: 'jakim', bn: 'jakim', id: 'jakim', sa: 'makkah', ye: 'makkah', us: 'isna', ca: 'isna', mx: 'isna',
    eg: 'egypt', ly: 'egypt', sd: 'egypt', sy: 'egypt', lb: 'egypt', jo: 'egypt', iq: 'egypt', ma: 'egypt', dz: 'egypt', tn: 'egypt',
    pk: 'karachi', in: 'karachi', bd: 'karachi', af: 'karachi', lk: 'karachi', np: 'karachi',
    ae: 'gulf', qa: 'gulf', kw: 'gulf', om: 'gulf', bh: 'gulf', tr: 'turkey' };
  const methodFor = cc => BY_CC[(cc || '').toLowerCase()] || (cc ? 'mwl' : 'jakim');

  function compute(date, lat, lng, tz, method) {
    const M = METHODS[method] || METHODS.jakim;
    const cfg = { fajr: M.f, isha: M.i || 18, asr: 1, ihtiyati: M.h / 60 };
    const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / (15 * 24);
    const mid = t => fix(12 - sunPos(jd + t).eqt, 24);
    let polar = false;
    const angleTime = (angle, t, ccw) => {
      const decl = sunPos(jd + t).decl, noon = mid(t);
      const c = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
      if (c < -1 || c > 1) polar = true;
      const T = acos(Math.max(-1, Math.min(1, c))) / 15;
      return noon + (ccw ? -T : T);
    };
    const asrTime = (factor, t) => {
      const decl = sunPos(jd + t).decl;
      return angleTime(-acot(factor + tan(Math.abs(lat - decl))), t);
    };
    // dua lelaran untuk ketepatan
    let t = { f: 5, sr: 6, d: 12, a: 13, ss: 18, i: 18 };
    for (let k = 0; k < 2; k++) {
      const p = x => x / 24;
      t = {
        f: angleTime(cfg.fajr, p(t.f), true),
        sr: angleTime(0.833, p(t.sr), true),
        d: mid(p(t.d)),
        a: asrTime(cfg.asr, p(t.a)),
        ss: angleTime(0.833, p(t.ss)),
        i: angleTime(cfg.isha, p(t.i))
      };
    }
    // Latitud tinggi (cth musim panas Eropah utara): kaedah sudut/60 bahagian malam
    const night = 24 - (t.ss - t.sr);
    if (t.sr - t.f > night * M.f / 60 || isNaN(t.f)) t.f = t.sr - night * M.f / 60;
    if (M.iMin) t.i = t.ss + M.iMin / 60;
    else if (t.i - t.ss > night * cfg.isha / 60 || isNaN(t.i)) t.i = t.ss + night * cfg.isha / 60;
    const adj = tz - lng / 15, h = cfg.ihtiyati;
    const subuh = t.f + adj + h, syuruk = t.sr + adj - h;
    return {
      imsak: subuh - 10 / 60,
      subuh,
      syuruk,
      dhuha: syuruk + 28 / 60,
      zohor: t.d + adj + h,
      asar: t.a + adj + h,
      maghrib: t.ss + adj + h,
      isyak: t.i + adj + h
    };
  }

  function qibla(lat, lng) {
    const kLat = 21.4225, kLng = 39.8262;
    const y = sin(kLng - lng), x = cos(lat) * tan(kLat) - sin(lat) * cos(kLng - lng);
    return fix(atan2(y, x), 360);
  }
  function kaabaDistance(lat, lng) { return haversine(lat, lng, 21.4225, 39.8262); }
  function haversine(a1, o1, a2, o2) {
    const R = 6371.0088, dA = (a2 - a1) * D2R, dO = (o2 - o1) * D2R;
    const s = Math.sin(dA / 2) ** 2 + Math.cos(a1 * D2R) * Math.cos(a2 * D2R) * Math.sin(dO / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function bearing(a1, o1, a2, o2) {
    const y = sin(o2 - o1) * cos(a2), x = cos(a1) * sin(a2) - sin(a1) * cos(a2) * cos(o2 - o1);
    return fix(atan2(y, x), 360);
  }
  g.Prayer = { compute, METHODS, methodFor, qibla, haversine, bearing, kaabaDistance };
})(window);

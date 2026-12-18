/*
 * Calculs purs de Saisie IK : barème kilométrique, distance par défaut,
 * destinations connues. Aucun accès au DOM : testable avec `node --test`.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.IK = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Majoration appliquée au barème des véhicules 100 % électriques.
  const ELECTRIC_BONUS = 1.2;

  // Barème kilométrique fiscal 2026 (inchangé depuis 2023), véhicules thermiques.
  // Indemnité = d × a + b, par tranche de distance annuelle d.
  const BAREMES = {
    "5": [
      { upTo: 5000, a: 0.636, b: 0 },
      { upTo: 20000, a: 0.357, b: 1395 },
      { upTo: Infinity, a: 0.427, b: 0 },
    ],
    "7": [
      { upTo: 5000, a: 0.697, b: 0 },
      { upTo: 20000, a: 0.394, b: 1515 },
      { upTo: Infinity, a: 0.47, b: 0 },
    ],
  };

  /** Indemnité en euros, arrondie à l'euro, pour d km. cv = "5" ou "7". */
  function compensation(km, cv) {
    const tiers = BAREMES[cv];
    if (!tiers) throw new Error("Puissance fiscale inconnue : " + cv);
    if (!(km >= 0)) return 0;
    const t = tiers.find((x) => km <= x.upTo);
    return Math.round((km * t.a + t.b) * ELECTRIC_BONUS);
  }

  /** Taux de la première tranche (€/km), majoration électrique incluse. */
  function ratePerKm(cv) {
    return BAREMES[cv][0].a * ELECTRIC_BONUS;
  }

  /** Kilomètres facturés pour un déplacement (km = distance aller). */
  function tripKm(trip) {
    return trip.km * (trip.ar ? 2 : 1);
  }

  function totalKm(trips) {
    return trips.reduce((s, t) => s + tripKm(t), 0);
  }

  /** Total des kilomètres d'une année civile. */
  function yearKm(trips, year) {
    return totalKm(trips.filter((t) => t.date.slice(0, 4) === String(year)));
  }

  /** Clé de comparaison : sans accents, casse ni espaces superflus. */
  function norm(s) {
    return String(s)
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Distance aller proposée par défaut pour une destination.
   * 1. historique de la personne : valeur la plus fréquente, à égalité la plus récente ;
   * 2. à défaut, valeurs de départ (seeds) ;
   * 3. sinon null.
   * @returns {{km:number, source:"historique"|"depart", n:number}|null}
   */
  function suggestKm(history, dest, seeds) {
    const key = norm(dest);
    if (!key) return null;
    const hits = history
      .filter((t) => norm(t.dest) === key)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    if (hits.length) {
      const stat = new Map();
      hits.forEach((t, i) => {
        const s = stat.get(t.km) || { n: 0, last: -1 };
        s.n += 1;
        s.last = i;
        stat.set(t.km, s);
      });
      let best = null;
      for (const [km, s] of stat) {
        if (!best || s.n > best.n || (s.n === best.n && s.last > best.last)) {
          best = { km, n: s.n, last: s.last };
        }
      }
      return { km: best.km, source: "historique", n: hits.length };
    }
    const seed = (seeds || []).find((s) => norm(s.dest) === key);
    return seed ? { km: seed.km, source: "depart", n: 0 } : null;
  }

  /** Destinations connues (historique puis valeurs de départ), les plus utilisées d'abord. */
  function knownDestinations(history, seeds) {
    const map = new Map();
    const add = (dest, weight, date) => {
      const k = norm(dest);
      const e = map.get(k) || { dest, weight: 0, date: "" };
      e.weight += weight;
      if (date >= e.date) {
        e.dest = dest;
        e.date = date;
      }
      map.set(k, e);
    };
    (seeds || []).forEach((s) => add(s.dest, 0, ""));
    history.forEach((t) => add(t.dest, 1, t.date));
    return [...map.values()]
      .sort((a, b) => b.weight - a.weight || a.dest.localeCompare(b.dest, "fr"))
      .map((e) => e.dest);
  }

  return { ELECTRIC_BONUS, BAREMES, compensation, ratePerKm, tripKm, totalKm, yearKm, norm, suggestKm, knownDestinations };
});

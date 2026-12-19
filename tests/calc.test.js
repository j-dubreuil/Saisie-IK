"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const IK = require("../js/calc.js");

const trip = (id, date, dest, km, ar = true) => ({ id, date, dest, km, ar });

test("indemnité 5 CV électrique, première tranche", () => {
  assert.equal(IK.compensation(196, "5"), 150); // demande 2025
  assert.equal(IK.compensation(728, "5"), 556); // demande janvier-juin 2026
});

test("indemnité 7 CV et plus électrique", () => {
  assert.equal(IK.compensation(1000, "7"), 836);
});

test("tranches au-delà de 5 000 km", () => {
  assert.equal(IK.compensation(10000, "5"), Math.round((10000 * 0.357 + 1395) * 1.2));
  assert.equal(IK.compensation(25000, "7"), Math.round(25000 * 0.47 * 1.2));
});

test("taux au km majoré de 20 %", () => {
  assert.ok(Math.abs(IK.ratePerKm("5") - 0.7632) < 1e-9);
  assert.ok(Math.abs(IK.ratePerKm("7") - 0.8364) < 1e-9);
});

test("puissance inconnue refusée, distance négative ignorée", () => {
  assert.throws(() => IK.compensation(10, "9"));
  assert.equal(IK.compensation(-5, "5"), 0);
});

test("kilomètres : aller simple ou aller-retour", () => {
  assert.equal(IK.tripKm(trip(1, "2026-01-05", "A", 28, true)), 56);
  assert.equal(IK.tripKm(trip(2, "2026-01-05", "A", 28, false)), 28);
  assert.equal(IK.totalKm([trip(1, "2026-01-05", "A", 28), trip(2, "2026-01-06", "B", 10, false)]), 66);
});

test("kilomètres d'une année civile", () => {
  const t = [trip(1, "2025-12-31", "A", 10), trip(2, "2026-01-01", "A", 10)];
  assert.equal(IK.yearKm(t, 2026), 20);
});

test("normalisation : accents, casse, espaces", () => {
  assert.equal(IK.norm("  Quai  Célestins "), "quai celestins");
});

test("distance par défaut : valeur la plus fréquente de l'historique", () => {
  const h = [
    trip(1, "2026-01-05", "Quai Célestins", 28),
    trip(2, "2026-02-05", "quai celestins", 30),
    trip(3, "2026-03-05", "Quai Célestins", 28),
  ];
  assert.deepEqual(IK.suggestKm(h, "QUAI CÉLESTINS", []), { km: 28, source: "historique", n: 3 });
});

test("distance par défaut : à égalité, la plus récente", () => {
  const h = [trip(1, "2026-01-05", "Givors", 10), trip(2, "2026-02-05", "Givors", 12)];
  assert.equal(IK.suggestKm(h, "Givors", []).km, 12);
});

test("distance par défaut : l'historique prime sur les valeurs de départ", () => {
  const seeds = [{ dest: "Givors", km: 10 }];
  const h = [trip(1, "2026-01-05", "Givors", 11)];
  assert.equal(IK.suggestKm(h, "Givors", seeds).km, 11);
  assert.deepEqual(IK.suggestKm([], "Givors", seeds), { km: 10, source: "depart", n: 0 });
});

test("distance par défaut : destination inconnue ou vide", () => {
  assert.equal(IK.suggestKm([], "Paris", [{ dest: "Givors", km: 10 }]), null);
  assert.equal(IK.suggestKm([], "   ", []), null);
});

test("destinations connues : plus utilisées d'abord, sans doublon", () => {
  const h = [
    trip(1, "2026-01-05", "Givors", 10),
    trip(2, "2026-01-06", "Lyon Sud", 20),
    trip(3, "2026-01-07", "lyon sud", 20),
  ];
  assert.deepEqual(IK.knownDestinations(h, [{ dest: "Givors", km: 10 }, { dest: "Couzon", km: 42 }]), ["lyon sud", "Givors", "Couzon"]);
});

test("isValidDate : refuse les dates inexistantes ou hors plage", () => {
  assert.equal(IK.isValidDate("2026-02-28"), true);
  assert.equal(IK.isValidDate("2028-02-29"), true);   // bissextile
  assert.equal(IK.isValidDate("2026-02-29"), false);
  assert.equal(IK.isValidDate("2026-13-45"), false);
  assert.equal(IK.isValidDate("2026-04-31"), false);
  assert.equal(IK.isValidDate("1999-12-31"), false);
  assert.equal(IK.isValidDate("2101-01-01"), false);
  assert.equal(IK.isValidDate("26-01-01"), false);
  assert.equal(IK.isValidDate(null), false);
});

test("checkTripDate : vide, invalide, future, correcte", () => {
  assert.match(IK.checkTripDate("", "2026-12-19"), /Renseignez/);
  assert.match(IK.checkTripDate("2026-02-30", "2026-12-19"), /invalide/);
  assert.match(IK.checkTripDate("2026-12-20", "2026-12-19"), /postérieure/);
  assert.equal(IK.checkTripDate("2026-12-19", "2026-12-19"), null);
  assert.equal(IK.checkTripDate("2026-01-15", "2026-12-19"), null);
});

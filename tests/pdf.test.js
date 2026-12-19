"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const IKPdf = require("../js/pdf.js");

const jpeg = new Uint8Array(fs.readFileSync(path.join(__dirname, "..", "assets", "logo.jpg")));
const model = {
  name: "Ludovic VERRIER", cv: "5",
  rows: [["15/01/2026", "56", "Mornant → Lyon (A/R) – Quai Célestins"], ["23/04/2026", "58", "Faculté Rockefeller"]],
  totalKm: 114, amount: 87, sigDate: "19/12/2026",
  address: "CPTS des Coteaux Rhodaniens, 36 avenue des Arondières 69520 GRIGNY", title: "Demande IK test",
};

test("jpegInfo lit les dimensions du logo", () => {
  assert.deepEqual(IKPdf.jpegInfo(jpeg), { w: 180, h: 220, comps: 3 });
  assert.throws(() => IKPdf.jpegInfo(new Uint8Array([1, 2, 3])));
});

test("toBytes : WinAnsi (€, œ, tiret) et caractère inconnu", () => {
  assert.deepEqual(IKPdf.toBytes("é€œ–"), [233, 128, 156, 150]);
  assert.deepEqual(IKPdf.toBytes("→"), [63]);
});

test("textWidth : métriques Helvetica connues", () => {
  assert.equal(IKPdf.textWidth("A", "regular", 1000), 667);
  assert.equal(IKPdf.textWidth("A", "bold", 1000), 722);
});

test("layout : lignes bornées", () => {
  assert.equal(IKPdf.layout(14).rh, 23.25);
  assert.ok(IKPdf.layout(25).end <= 598 + 0.001);   // la hauteur de ligne diminue pour tenir
  assert.equal(IKPdf.layout(500).rh, 13);
});

test("rowFont : réduit le libellé trop long, garde la taille sinon", () => {
  const court = IKPdf.rowFont("Givors A/R", 23.25);
  assert.equal(court.labelSize, court.size);
  const long = IKPdf.rowFont("Salle Côté Saône - HCL - 3 Quai Célestins 69002 LYON - réunion plénière annuelle des professionnels A/R", 23.25);
  assert.ok(long.labelSize < long.size);
  assert.ok(IKPdf.textWidth("x".repeat(300), "regular", IKPdf.rowFont("x".repeat(300), 23.25).labelSize) <= 240.01);
});

test("build : PDF structurellement valide, xref exact", () => {
  const out = IKPdf.build(model, jpeg);
  const s = Buffer.from(out).toString("latin1");
  assert.ok(s.startsWith("%PDF-1.4"));
  assert.ok(s.trimEnd().endsWith("%%EOF"));
  const start = Number(/startxref\n(\d+)\n%%EOF/.exec(s)[1]);
  assert.ok(s.slice(start).startsWith("xref"));
  const entries = [...s.slice(start).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  assert.equal(entries.length, 8);
  entries.forEach((off, i) => assert.ok(s.slice(off).startsWith(`${i + 1} 0 obj`), `objet ${i + 1}`));
});

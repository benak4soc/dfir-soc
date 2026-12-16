import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import { kitScript } from "../../scripts/inline-kit.mjs";
import { NOTES, NOTES_CSS } from "./notes.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 900, HEIGHT = 400;

const BENCH = { x: -300, y: -66, w: 600, d: 130, r: 8 };
const BH = 12, FOOT = 5;
const RAIL_Y = 40;              // conveyor centre line
const RAIL_TOP = 4;
const ST = [-238, -142, -48, 44, 138, 232]; // station x centres
const TRAY_W = [80, 88, 88, 80, 86, 84];

const P = k.fitProjection(
  [...k.boxCorners(BENCH, -BH - FOOT, 0), [ST[1], -20, 70], [ST[4], -20, 60], [ST[5], -20, 64]],
  WIDTH, HEIGHT, { pad: 26, azimuth: 62 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (pts, style) => k.dotsSvg(pts, style);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const box = (plan, z, h, tone = "mid", steps = 4, bevel = 0.6, extra = {}) => S(k.slabOf(plan, z, h, P, steps, bevel), { tone, ...extra });
const screws = (plan, inset, z) => D(k.corners(plan, inset).map(([x, y]) => at([x, y, z])), { size: 0.45 });
// vent / rule lines across the front (+y) face of a box, edge to edge
const frontLines = (plan, zs, inset = 0) => zs.map((z) => k.segment([plan.x + inset, plan.y + plan.d, z], [plan.x + plan.w - inset, plan.y + plan.d, z], P)).join("");
const sideLines = (plan, zs) => zs.map((z) => k.segment([plan.x + plan.w, plan.y, z], [plan.x + plan.w, plan.y + plan.d, z], P)).join("");

function bench() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BENCH, -BH - FOOT, BH, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(BENCH, 22))) {
    out.push(S(k.cylinder(x, y, 7, -BH - FOOT, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -BH - FOOT + 1.6, FOOT - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(BENCH, -BH, BH, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(BENCH, 5), 0, P), { tone: "lo" }));
  const sc = k.corners(BENCH, 10);
  out.push(L(sc.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(sc.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // ruler strip along the front edge
  const strip = { x: -270, y: BENCH.y + BENCH.d - 13, w: 540, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 5, 5, strip.y + 0.8, 0.6, [1.8, 3.4], P);
  out.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
  // Docker-host label plate at back-left corner
  const plate = { x: -284, y: -60, w: 34, d: 12, r: 1 };
  out.push(S(k.slabOf(plate, 0, 0.8, P, 4), { tone: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(plate, 1.6), 0.8, P), { tone: "faint" }));
  [[22], [16], [19]].forEach(([len], i) => out.push(L(k.lineOnTop([plate.x + 5, plate.y + 3.6 + i * 2.4], [plate.x + 5 + len, plate.y + 3.6 + i * 2.4], 0.8, P), { tone: "lo", free: true })));
  return out.join("");
}

function trays() {
  // one tray per compose stack, each a shallow plate with corner screws
  return ST.map((x, i) => {
    const w = TRAY_W[i];
    const plan = { x: x - w / 2, y: -58, w, d: 82, r: 4 };
    return box(plan, 0, 2, "lo", 6, 0.5) + L(k.planOutline(k.insetPlan(plan, 3), 2, P, 6), { tone: "faint" }) + screws(plan, 4, 2);
  }).join("");
}

function conveyor() {
  const out = [];
  const rail = (y) => ({ x: -282, y, w: 564, d: 3, r: 1 });
  out.push(box(rail(RAIL_Y - 7), 2, 2, "mid", 3, 0.3));
  // rollers between the rails
  for (let x = -276; x <= 276; x += 12) out.push(S(k.cylinder(x, RAIL_Y, 1.6, 2, 1.4, P, 12), { tone: "lo", crease: "none" }));
  out.push(box(rail(RAIL_Y + 4), 2, 2, "mid", 3, 0.3));
  for (const x of [-288, 282]) {
    const stop = { x, y: RAIL_Y - 9, w: 6, d: 18, r: 1.2 };
    out.push(box(stop, 0, 7, "mid", 3, 0.5));
    out.push(D([at([x + 3, RAIL_Y - 5, 7]), at([x + 3, RAIL_Y + 5, 7])], { size: 0.45 }));
  }
  // short chutes from each station down to the conveyor
  ST.forEach((x) => out.push(box({ x: x - 5, y: 24, w: 10, d: 7, r: 1 }, 2, 1.2, "lo", 3, 0.3)));
  return out.join("");
}

// ---------- stations ----------
function source() {
  const x = ST[0], out = [];
  const tower = { x: x - 32, y: -40, w: 22, d: 36, r: 1.5 };
  out.push(box(tower, 2, 40, "mid", 4, 0.8));
  out.push(L(frontLines(tower, [10, 13, 16, 19]), { tone: "lo" }));
  out.push(D([at([tower.x + 5, tower.y + tower.d, 34]), at([tower.x + 9, tower.y + tower.d, 34])], { size: 0.5, tone: "hi" }));
  // Wazuh agent puck on top of the workstation
  out.push(S(k.cylinder(tower.x + 11, tower.y + 18, 6, 42, 4, P, 28, 0.4), { tone: "hi", crease: "lo" }));
  out.push(L(k.ring(tower.x + 11, tower.y + 18, 3.6, 46, P, 24), { tone: "lo" }));
  out.push(`<g data-part="agent-led" opacity="0.15">${S(k.cylinder(tower.x + 11, tower.y + 18, 1.6, 46, 1.2, P, 16), { tone: "hi", lit: true })}</g>`);
  // VPN gateway: low box with antennas and port LEDs
  const vpn = { x: x + 2, y: -30, w: 30, d: 22, r: 1.5 };
  out.push(box(vpn, 2, 9, "mid", 4, 0.6));
  out.push(D([0, 1, 2, 3, 4].map((i) => at([vpn.x + 6 + i * 4.5, vpn.y + vpn.d, 6])), { size: 0.5, tone: "hi" }));
  for (const ax of [vpn.x + 5, vpn.x + vpn.w - 5]) {
    out.push(S(k.cylinder(ax, vpn.y + 4, 1.6, 11, 2, P, 14), { tone: "lo" }));
    out.push(S(k.cylinder(ax, vpn.y + 4, 0.8, 13, 16, P, 10), { tone: "mid", crease: "none" }));
  }
  // syslog tape printer on the tray front
  const prn = { x: x + 2, y: 2, w: 22, d: 16, r: 2 };
  out.push(box(prn, 2, 8, "mid", 4, 0.6));
  out.push(L(k.lineOnTop([prn.x + 3, prn.y + 8], [prn.x + prn.w - 3, prn.y + 8], 10, P), { tone: "faint" }));
  out.push(box({ x: prn.x + 4, y: prn.y + prn.d - 0.4, w: 14, d: 8, r: 0.4 }, 6, 0.4, "hi", 2, 0, { flat: true }));
  return out.join("");
}

const DRUM = [ST[1] - 10, -20], DRUM_R = 14, DRUM_TOP = 58;
function wazuh() {
  const x = ST[1], out = [];
  // manager cabinet with the rule drum on top
  const cab = { x: x - 34, y: -44, w: 48, d: 44, r: 2 };
  out.push(box(cab, 2, 44, "mid", 4, 1));
  out.push(L(k.sideSeam(cab, 24, P, 4), { tone: "lo" }));
  out.push(L(frontLines(cab, [8, 10, 12, 14]), { tone: "lo" }));
  out.push(L(sideLines(cab, [32, 34, 36, 38]), { tone: "lo" }));
  out.push(screws(cab, 4, 46));
  out.push(S(k.cylinder(DRUM[0], DRUM[1], DRUM_R + 2, 46, 3, P, 48, 0.4), { tone: "mid" }));
  out.push(S(k.cylinder(DRUM[0], DRUM[1], DRUM_R, 49, DRUM_TOP - 49, P, 64, 0.6), { tone: "hi", crease: "lo" }));
  out.push(L(k.knurl(DRUM[0], DRUM[1], DRUM_R, 49.5, 53, 72, P, 0.3), { tone: "lo" }));
  out.push(L(k.sideArc(DRUM[0], DRUM[1], DRUM_R, 54.5, P, 40), { tone: "faint" }));
  out.push(L(k.ring(DRUM[0], DRUM[1], DRUM_R - 2, DRUM_TOP, P, 64), { tone: "lo" }));
  const t = k.radialTicks(DRUM[0], DRUM[1], DRUM_R - 2, 40, 5, DRUM_TOP, [1.1, 2.6], P);
  out.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
  out.push(L(k.ring(DRUM[0], DRUM[1], 1.6, DRUM_TOP, P, 16), { tone: "mid" }));
  // indexer: three disk shelves on posts at the back right
  const idx = { x: x + 14, y: -50, w: 24, d: 30, r: 1.5 };
  for (let i = 0; i < 3; i++) {
    out.push(box(idx, 2 + i * 9, 7, "mid", 4, 0.5));
    out.push(L(frontLines(idx, [2 + i * 9 + 3.5], 2), { tone: "lo" }));
    out.push(D([at([idx.x + idx.w - 3, idx.y + idx.d, 2 + i * 9 + 3.5])], { size: 0.5, tone: "hi" }));
  }
  // dashboard: a small screen panel on a stand at the front right
  const st = { x: x + 18, y: 8, w: 16, d: 8, r: 1 };
  out.push(box(st, 2, 2, "lo", 3, 0.3));
  out.push(S(k.cylinder(x + 26, 12, 1.4, 4, 8, P, 12), { tone: "mid", crease: "none" }));
  const scr = { x: x + 14, y: 10, w: 24, d: 4, r: 0.8 };
  out.push(box(scr, 12, 16, "mid", 3, 0.4));
  out.push(box({ x: scr.x + 1.6, y: scr.y + scr.d - 0.3, w: scr.w - 3.2, d: 0.3, r: 0 }, 13.6, 12.8, "hi", 1, 0, { flat: true }));
  // gate on the cabinet front that opens when a rule matches
  out.push(box({ x: x - 22, y: -0.2, w: 18, d: 1.4, r: 0.3 }, 20, 12, "lo", 2, 0));
  out.push(`<g data-part="gate" opacity="0.12">${box({ x: x - 20.5, y: 1.0, w: 15, d: 0.6, r: 0 }, 21.5, 9, "hi", 1, 0, { lit: true })}</g>`);
  return out.join("");
}
const needleAt = (turn) => {
  const a = turn * Math.PI * 2, [x, y] = DRUM;
  return k.lineOnTop([x - Math.sin(a) * 3, y + Math.cos(a) * 3], [x + Math.sin(a) * (DRUM_R - 3.5), y - Math.cos(a) * (DRUM_R - 3.5)], DRUM_TOP + 0.2, P);
};

const CELL = 7, GRID = [5, 4]; // stopped worker / app containers
function shuffle() {
  const x = ST[2], out = [];
  // switchboard: sloped-feel panel of jacks
  const sw = { x: x - 36, y: -48, w: 40, d: 40, r: 2 };
  out.push(box(sw, 2, 30, "mid", 4, 0.8));
  out.push(L(k.sideSeam(sw, 14, P, 4), { tone: "lo" }));
  const jacks = k.dotGrid(sw.x + 7, sw.y + 7, 6, 6, 5.2, 32, P);
  out.push(D(jacks, { size: 0.55, tone: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(sw, 3), 32, P, 4), { tone: "faint" }));
  out.push(`<g data-part="hook" opacity="0.15">${S(k.cylinder(sw.x + 7, sw.y + 7 + 5.2 * 5, 1.8, 32, 1.4, P, 14), { tone: "hi", lit: true })}</g>`);
  out.push(box({ x: sw.x + 4, y: sw.y + sw.d - 0.2, w: sw.w - 8, d: 0.8, r: 0.2 }, 6, 6, "lo", 2, 0));
  // worker rack: a shelf of small stopped containers that grows each run
  const shelf = { x: x + 8, y: -40, w: GRID[0] * CELL + 4, d: GRID[1] * CELL + 4, r: 1 };
  out.push(box(shelf, 2, 3, "lo", 3, 0.4));
  for (const [cx, cy] of [[shelf.x + 1.5, shelf.y + 1.5], [shelf.x + shelf.w - 1.5, shelf.y + 1.5], [shelf.x + shelf.w - 1.5, shelf.y + shelf.d - 1.5], [shelf.x + 1.5, shelf.y + shelf.d - 1.5]])
    out.push(S(k.cylinder(cx, cy, 1, 5, 9, P, 10), { tone: "mid", crease: "none" }));
  const cells = [];
  for (let r = 0; r < GRID[1]; r++) for (let c = 0; c < GRID[0]; c++) cells.push([shelf.x + 2 + c * CELL, shelf.y + 2 + r * CELL]);
  const sorted = cells.sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
  sorted.forEach(([cx, cy], i) => {
    const plan = { x: cx + 0.5, y: cy + 0.5, w: CELL - 1, d: CELL - 1, r: 0.6 };
    out.push(`<g data-cell="${i}">${box(plan, 5, 5.5, "lo", 2, 0.3)}</g>`);
  });
  out.push(`<g data-part="spawn" opacity="0">${box({ x: shelf.x + shelf.w / 2 - 4, y: shelf.y + shelf.d / 2 - 4, w: 8, d: 8, r: 0.6 }, 12, 6, "hi", 2, 0.3, { lit: true })}</g>`);
  return out.join("");
}

const RAM_TOP = 40;
function playbook() {
  const x = ST[3], out = [];
  const base = { x: x - 26, y: -34, w: 52, d: 46, r: 2 };
  out.push(box(base, 2, 8, "mid", 4, 0.8));
  out.push(L(frontLines(base, [5]), { tone: "lo" }));
  // anvil block where the alert is stamped
  out.push(box({ x: x - 10, y: -16, w: 20, d: 18, r: 1 }, 10, 4, "hi", 3, 0.4, { crease: "lo" }));
  const posts = [[x - 18, -26], [x + 18, -26]];
  for (const [px, py] of posts) {
    out.push(S(k.cylinder(px, py, 3.6, 10, 2, P, 20), { tone: "lo" }));
    out.push(S(k.cylinder(px, py, 2.4, 12, 40, P, 20), { tone: "mid", crease: "none" }));
  }
  // crosshead with spring pack
  const head = { x: x - 24, y: -31, w: 48, d: 10, r: 1.5 };
  out.push(box(head, 52, 8, "mid", 3, 0.6));
  out.push(screws(head, 3, 60));
  // port plate engraved 8088 on the base front
  const pp = { x: x + 6, y: base.y + base.d - 0.2, w: 16, d: 0.6, r: 0 };
  out.push(box(pp, 3, 4, "lo", 1, 0));
  out.push(k.faceTextSvg(k.sideMatrix([x + 14, base.y + base.d + 0.5], 4.1, P, "y"), "8088", { size: 2.6, tone: "hi", anchor: "middle" }));
  return out.join("");
}
function ram() {
  const x = ST[3], out = [];
  out.push(S(k.cylinder(x, -7, 2, 22, 30, P, 16), { tone: "mid", crease: "none" }));
  out.push(box({ x: x - 8, y: -15, w: 16, d: 16, r: 1 }, 16, 6, "hi", 3, 0.5, { lit: true }));
  return out.join("");
}

const DRAWER = { w: 10, d: 24, h: 9 };
function mispChest() {
  const x = ST[4], out = [];
  const chest = { x: x - 22, y: -46, w: 44, d: 40, r: 1.5 };
  out.push(box({ x: chest.x + 2, y: chest.y + 2, w: chest.w - 4, d: chest.d - 4, r: 1 }, 2, 4, "lo", 3, 0.4));
  out.push(box(chest, 6, 34, "mid", 4, 0.8));
  out.push(screws(chest, 3, 40));
  // drawer fronts: 3 columns x 3 rows on the +y face
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    if (r === 1 && c === 1) continue;
    const fx = chest.x + 3 + c * 13.2, fz = 8 + r * 10.6;
    out.push(box({ x: fx, y: chest.y + chest.d - 0.2, w: 11.6, d: 1.2, r: 0.3 }, fz, 9, "mid", 2, 0.2));
    out.push(D([at([fx + 5.8, chest.y + chest.d + 1, fz + 4.5])], { size: 0.5, tone: "hi" }));
  }
  // opening for the moving drawer
  out.push(box({ x: chest.x + 3 + 13.2, y: chest.y + chest.d - 0.2, w: 11.6, d: 0.3, r: 0 }, 18.6, 9, "lo", 1, 0, { flat: true }));
  // card index on top
  const top = { x: chest.x + 6, y: chest.y + 8, w: 32, d: 20, r: 1 };
  out.push(box(top, 40, 3, "lo", 3, 0.3));
  for (let i = 0; i < 6; i++) out.push(box({ x: top.x + 3 + i * 4.6, y: top.y + 3, w: 1, d: 14, r: 0.2 }, 43, 4 + (i % 3), "hi", 2, 0));
  return out.join("");
}
const DRAWER_X = ST[4] - 22 + 3 + 13.2, FRONT = -6;
function drawer(out) {
  const parts = [];
  if (out > 0.3) parts.push(k.solidSvg(k.slabOf({ x: DRAWER_X + 0.6, y: FRONT - 0.2, w: 10.4, d: out + 0.2, r: 0.3 }, 19, 7.6, P, 2, 0.2), { tone: "mid" }));
  parts.push(k.solidSvg(k.slabOf({ x: DRAWER_X, y: FRONT - 0.2 + out, w: 11.6, d: 1.2, r: 0.3 }, 18.6, 9, P, 2, 0.2), { tone: "hi", lit: true }));
  parts.push(k.dotsSvg([k.iso([DRAWER_X + 5.8, FRONT + out + 1, 23.1], P)], { size: 0.55, tone: "mid" }));
  return parts.join("");
}
const FOLDER = 2.2, TRAY_Z = 40;
function iris() {
  const x = ST[5], out = [];
  const cab = { x: x - 24, y: -46, w: 40, d: 40, r: 1.5 };
  out.push(box(cab, 2, 38, "mid", 4, 0.8));
  for (let i = 0; i < 3; i++) {
    const fz = 4 + i * 11.6;
    out.push(box({ x: cab.x + 3, y: cab.y + cab.d - 0.2, w: cab.w - 6, d: 1.2, r: 0.3 }, fz, 10.4, "mid", 2, 0.2));
    out.push(box({ x: cab.x + cab.w / 2 - 5, y: cab.y + cab.d + 0.8, w: 10, d: 1.4, r: 0.4 }, fz + 6, 1.4, "lo", 2, 0));
    out.push(box({ x: cab.x + cab.w / 2 - 4, y: cab.y + cab.d + 0.9, w: 8, d: 0.3, r: 0 }, fz + 2.2, 2.6, "lo", 1, 0, { flat: true }));
  }
  // in-tray on top where case folders stack
  const tray = { x: cab.x + 4, y: cab.y + 6, w: 32, d: 28, r: 1 };
  out.push(box(tray, TRAY_Z, 1.2, "lo", 3, 0.3));
  out.push(box({ x: tray.x, y: tray.y, w: 1.4, d: tray.d, r: 0.2 }, TRAY_Z + 1.2, 5, "mid", 2, 0));
  out.push(box({ x: tray.x, y: tray.y, w: tray.w, d: 1.4, r: 0.2 }, TRAY_Z + 1.2, 5, "mid", 2, 0));
  // report clipboard on the side
  const rep = { x: x + 20, y: -30, w: 12, d: 26, r: 1 };
  out.push(box(rep, 2, 4, "lo", 3, 0.3));
  [8, 6, 9, 7].forEach((len, i) => out.push(L(k.lineOnTop([rep.x + 2, rep.y + 5 + i * 4], [rep.x + 2 + len, rep.y + 5 + i * 4], 6, P), { tone: "mid", free: true })));
  return out.join("");
}
const TRAY = { x: ST[5] - 24 + 4, y: -46 + 6, w: 32, d: 28 };
function folders() {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const plan = { x: TRAY.x + 3 + (i % 2) * 0.8, y: TRAY.y + 3, w: 25, d: 22, r: 0.6 };
    out.push(`<g data-folder="${i}" opacity="0">${box(plan, TRAY_Z + 1.2 + i * FOLDER, FOLDER - 0.2, "hi", 2, 0.2, { crease: "lo" })}</g>`);
  }
  return out.join("");
}

function token() {
  const plan = { x: -6, y: RAIL_Y - 5, w: 12, d: 10, r: 1 };
  return box(plan, RAIL_TOP, 2.4, "hi", 3, 0.4, { lit: true }) +
    L(k.lineOnTop([plan.x + 2.5, RAIL_Y - 1.5], [plan.x + 9.5, RAIL_Y - 1.5], RAIL_TOP + 2.4, P), { tone: "lo", free: true }) +
    L(k.lineOnTop([plan.x + 2.5, RAIL_Y + 1.5], [plan.x + 7, RAIL_Y + 1.5], RAIL_TOP + 2.4, P), { tone: "lo", free: true });
}

// order: stations from back-left to front-right (they are spread along x)
const stations = [
  [ST[0], source()], [ST[1], wazuh() + `<path data-part="needle" class="iso-line" data-tone="lit" data-free="start" d="${needleAt(0)}" style="stroke-width:1.1"/>`],
  [ST[2], shuffle()], [ST[3], playbook() + `<g data-part="ram">${ram()}</g>`],
  [ST[4], mispChest() + `<g data-part="drawer">${drawer(0)}</g>`], [ST[5], iris() + folders()],
].sort((a, b) => k.depthOf([a[0], -20, 0], P) - k.depthOf([b[0], -20, 0], P)).map((s) => s[1]);

const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A long workbench standing for the Docker host. Six trays sit on it, one per compose stack: a workstation with a Wazuh agent and a VPN gateway, the Wazuh manager with its rule drum, indexer and dashboard, the Shuffle switchboard with its shelf of stopped worker containers, the dfir-soc playbook press on port 8088, the MISP card-catalogue chest and the DFIR-IRIS filing cabinet. An alert card rides a conveyor from tray to tray.",
  body: [bench(), trays(), conveyor(), ...stations, `<g data-part="token">${token()}</g>`],
});

const RULES = [
  { id: "100101", user: "alice", ioc: "198.51.100.20", hit: false, what: "impossible travel" },
  { id: "100202", user: "bob", ioc: "203.0.113.40", hit: false, what: "5 failures then success" },
  { id: "100301", user: "carol", ioc: "198.51.100.9", hit: false, what: "fail from one IP, success from another" },
  { id: "100401", user: "dave", ioc: "198.51.100.15", hit: false, what: "VPN new source" },
  { id: "100501", user: "eve", ioc: "203.0.113.10", hit: false, what: "login from unusual country" },
  { id: "100601", user: "bob", ioc: "EICAR sha256", hit: true, what: "EICAR executed" },
  { id: "100701", user: "bob", ioc: "EICAR sha256", hit: true, what: "EICAR written to disk" },
  { id: "100801", user: "bob", ioc: "EICAR sha256", hit: true, what: "EICAR in persistence path" },
];

const live = `
const P = ${JSON.stringify(P)};
const ST = ${JSON.stringify(ST)};
const RULES = ${JSON.stringify(RULES)};
const DRUM = ${JSON.stringify(DRUM)}, DRUM_R = ${DRUM_R}, DRUM_TOP = ${DRUM_TOP};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (s) => svg.querySelector(s);
const tok = $('[data-part="token"]'), needle = $('[data-part="needle"]'), ram = $('[data-part="ram"]'), drawer = $('[data-part="drawer"]');
const led = $('[data-part="agent-led"]'), gate = $('[data-part="gate"]'), hook = $('[data-part="hook"]'), spawn = $('[data-part="spawn"]');
const cells = [...svg.querySelectorAll("[data-cell]")], folders = [...svg.querySelectorAll("[data-folder]")];
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const DRAWER_X = ${DRAWER_X}, FRONT = ${FRONT};
const drawerAt = ${drawer.toString().replace(/k\./g, "")};
const needleAt = ${needleAt.toString().replace("k.lineOnTop", "lineOnTop")};
const TRAVEL = 0.9, DWELL = 1.5, START = -262, END_X = ST[5];
const RUN = ST.length * DWELL + ST.length * TRAVEL + 0.8;
const ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
const pulse = (u) => u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u);
function phase(t) {
  // returns { x, station, u } where u is progress through that station's dwell (or -1 while travelling)
  let from = START;
  for (let i = 0; i < ST.length; i++) {
    if (t < TRAVEL) return { x: from + (ST[i] - from) * ease(t / TRAVEL), station: i - 1, u: -1, to: i };
    t -= TRAVEL;
    if (t < DWELL) return { x: ST[i], station: i, u: t / DWELL };
    t -= DWELL; from = ST[i];
  }
  return { x: END_X, station: ST.length, u: Math.min(1, t / 0.8) };
}
let rule = 0, clock = 0, cases = 0, workers = 6, drum = 0, drumRate = 0, last = 0, frame = 0, visible = false, done = false;
for (let i = 0; i < cells.length; i++) cells[i].setAttribute("opacity", i < workers ? "1" : "0.18");
function text(p) {
  const r = RULES[rule];
  const s = p.station;
  if (s < 0) return "1 · agent ships a dfir-lab: line (" + r.what + ")";
  if (s === 0) return "1 · workstation / VPN log → Wazuh agent";
  if (s === 1) return "2 · Wazuh manager: decoder + rule " + r.id + " (level 10–13)";
  if (s === 2) return "3 · Shuffle webhook runs the workflow, spawns a worker";
  if (s === 3) return "4 · dfir-soc playbook POST :8088/v1/playbook";
  if (s === 4) return "5 · MISP restSearch " + r.ioc + " → " + (r.hit ? "hit: EICAR test file" : "no match");
  return "6 · DFIR-IRIS case DFIR-" + r.id + "-" + r.user;
}
function draw(dt) {
  const p = phase(clock);
  tok.setAttribute("transform", translateAlong(P, [p.x, 0, 0]));
  tok.setAttribute("opacity", p.station === ST.length ? String(1 - p.u) : clock < 0.3 ? String(clock / 0.3) : "1");
  led.setAttribute("opacity", String(0.15 + 0.85 * (p.station === 0 ? pulse(p.u) : 0)));
  // drum turns to this rule's slot (spring)
  const want = p.station >= 1 ? rule / RULES.length : drum;
  for (let i = 0; i < 4; i++) { drumRate += ((want - drum) * 60 - drumRate * 12) * dt / 4; drum += drumRate * dt / 4; }
  needle.setAttribute("d", needleAt(drum));
  gate.setAttribute("opacity", String(0.12 + 0.88 * (p.station === 1 ? ease((p.u - 0.45) / 0.2) * (1 - ease((p.u - 0.85) / 0.15)) : 0)));
  hook.setAttribute("opacity", String(0.15 + 0.85 * (p.station === 2 ? pulse(p.u) : 0)));
  const sp = p.station === 2 ? p.u : -1;
  spawn.setAttribute("opacity", String(sp < 0 ? 0 : ease(sp / 0.25) * (1 - ease((sp - 0.7) / 0.3))));
  spawn.setAttribute("transform", translateAlong(P, [0, 0, sp < 0 ? 0 : 6 * pulse(sp)]));
  if (p.station === 2 && p.u > 0.85 && !done) { done = true; workers = Math.min(cells.length, workers + 1); cells[workers - 1].setAttribute("opacity", "1"); }
  ram.setAttribute("transform", translateAlong(P, [0, 0, p.station === 3 ? -2 * pulse(Math.min(1, p.u * 1.6)) : 0]));
  const out = p.station === 4 ? 24 * ease(p.u / 0.35) * (1 - ease((p.u - 0.7) / 0.3)) : 0;
  if (Math.abs(out - (drawer._o || 0)) > 0.05 || (out === 0 && drawer._o)) { drawer.innerHTML = drawerAt(out); drawer._o = out; }
  if (p.station === 5 && p.u > 0.5 && folders[cases] && folders[cases].getAttribute("opacity") === "0") { folders[cases].setAttribute("opacity", "1"); }
  const t = text(p);
  if (readout.textContent !== t) readout.textContent = t;
}
function next() {
  clock = 0; done = false; rule = (rule + 1) % RULES.length;
  cases += 1;
  if (cases >= folders.length) { cases = 0; folders.forEach((f) => f.setAttribute("opacity", "0")); }
  if (workers >= cells.length) { workers = 6; cells.forEach((c, i) => c.setAttribute("opacity", i < workers ? "1" : "0.18")); }
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now; clock += dt;
  if (clock > RUN) next();
  draw(dt);
  frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
const jump = (to) => { rule = (to - 1 + RULES.length) % RULES.length; next(); cases = Math.max(0, cases - 1); if (still.matches) { clock = ST.length * (TRAVEL + DWELL) - DWELL * 0.4; draw(1); } run(); };
stage.addEventListener("click", () => jump(rule + 1));
stage.addEventListener("keydown", (ev) => {
  if (ev.key === "ArrowRight" || ev.key === "ArrowUp") { ev.preventDefault(); jump(rule + 1); }
  if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") { ev.preventDefault(); jump(rule - 1); }
});
if (still.matches) { clock = ST.length * (TRAVEL + DWELL) - DWELL * 0.4; draw(1); } else draw(1 / 60);
`;

const body = k.plateHtml({
  fig: "Fig 1",
  title: "DFIR SOC lab, end to end",
  hint: "Click or use arrow keys to send the next use case",
  readout: "1 · agent ships a dfir-lab: line (impossible travel)",
  keys: [
    { mark: "lit", label: "The alert card and whatever is acting on it right now" },
    { mark: "raised", label: "Trays, left to right: log sources · single-node (Wazuh) · shuffle · dfir-soc · misp-docker · iris-web" },
  ],
  caption: "The bench is the Docker host and each tray is one compose stack. A dfir-lab: log line from the workstation or VPN gateway reaches the Wazuh manager, whose decoder and rules 100101–100801 raise the alert; the shuffle integration forwards only those eight ids to the Shuffle webhook. Shuffle runs one workflow and posts the alert to the dfir-soc playbook on port 8088, which looks the IP or SHA-256 up in MISP and opens a DFIR-IRIS case and alert named DFIR-<rule>-<user>. Each Shuffle app run leaves a stopped worker container on the shelf. Nothing is blocked automatically: the case records a recommended action for the analyst.",
  body: `<div class="iso-stage" tabindex="0" role="button" aria-label="DFIR lab pipeline: click or press arrow keys to send the next use case">${svg}</div>`,
});
const name = theme === "light" ? "dfir-bench-light.html" : "dfir-bench.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "DFIR SOC lab architecture", theme, body: body + NOTES, script: kitScript() + live, width: 960 }).replace('</title>', '</title><meta name="claude:search" content="An interactive isometric figure of a DFIR SOC lab: a workbench with trays for log sources, Wazuh, Shuffle, a playbook webhook, MISP and DFIR-IRIS, with an alert card riding a conveyor between them. Click to send the next detection use case. Below it, a walkthrough of the alert flow and of each Docker compose stack."><style>' + NOTES_CSS + '</style>'));
console.log("wrote", name);


(() => {
  "use strict";

  /* 1. KONSTANTA & VALIDATOR 279 POLA ARITMETIKA (0-ERROR)
   *    1: +, 2: -, 3: ×, 4: ÷
   *    Ruang sampel: 81 (+) + 36 (-) + 81 (×) + 81 (÷) = 279 fakta unik. */
  const OP_SYMBOL = { 1: "+", 2: "-", 3: "×", 4: "÷" };
  const ACTIVE_RECALL_PROB = 0.1;
  const END_ENTER_COOLDOWN_MS = 500;

  function computeAnswer(a, op, b) {
    if (op === 1) return a + b;
    if (op === 2) return a - b;
    if (op === 3) return a * b;
    if (op === 4) return a / b;
    return NaN;
  }

  function isValidFact(a, op, b) {
    if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
    if (b < 1 || b > 9) return false;
    if (op === 1) return a >= 1 && a <= 9;
    if (op === 2) return a >= 2 && a <= 9 && a > b;
    if (op === 3) return a >= 1 && a <= 9;
    if (op === 4) {
      if (a < 1 || a > 81 || a % b !== 0) return false;
      const q = a / b;
      return q >= 1 && q <= 9;
    }
    return false;
  }

  function factKey(a, op, b) {
    return `${op}:${a}:${b}`;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /* 2. META-POLA TANDA (4 TINGKATAN DETERMINISTIK — JANGKAR STABIL BERJENJANG)*/
  function buildOperatorPlan(groupNumber, lastPatternId) {
    // Progresi berjenjang: Grup 1 -> Tier 1, Grup 2 -> Tier 2, Grup 3 -> Tier 3, Grup 4+ -> Tier 3/4 adaptif
    const tier = groupNumber <= 3 ? groupNumber : Math.random() < 0.65 ? 4 : 3;

    // Grup 1 memakai urutan kanonis [1,2,3,4] agar sinyal awal langsung tertangkap
    const p = groupNumber === 1 ? [1, 2, 3, 4] : shuffle([1, 2, 3, 4]);
    const [p1, p2, p3, p4] = p;

    const catalogs = {
      1: [
        {
          id: "t1_accum",
          label: "Akumulatif Linear",
          sections: [[p1], [p1, p2], [p1, p2, p3], [p1, p2, p3, p4]],
        },
        {
          id: "t1_block",
          label: "Alternasi Blok",
          sections: [
            [p4, p3],
            [p2, p1],
            [p4, p3],
            [p2, p1],
          ],
        },
      ],
      2: [
        {
          id: "t2_zigzag",
          label: "Zig-Zag Bertingkat",
          sections: [[p1], [p2, p1], [p1, p2, p3], [p4, p3, p2, p1]],
        },
        {
          id: "t2_cyclic",
          label: "Rotasi Siklik",
          sections: [
            [p1, p2, p3],
            [p2, p3, p4],
            [p3, p4, p1],
            [p4, p1, p2],
          ],
        },
      ],
      3: [
        {
          id: "t3_rev_prepend",
          label: "Reverse + Prepend",
          // Contoh kanonis: 1 -> 31 -> 413 -> 2314
          sections: [[p1], [p2, p1], [p3, p1, p2], [p4, p2, p1, p3]],
        },
        {
          id: "t3_drop_rotate",
          label: "Drop-First + Rotate-Left",
          // Contoh kanonis: 4321 -> 213 -> 31 -> 1
          sections: [[p4, p3, p2, p1], [p2, p1, p3], [p3, p1], [p1]],
        },
        {
          id: "t3_fib_pal",
          label: "Palindrom (Panjang Fibonacci 1-2-3-5)",
          sections: (() => {
            const half = [p1, p2, p4, p3, p4, p2];
            const stream = [
              ...half,
              half[4],
              half[3],
              half[2],
              half[1],
              half[0],
            ];
            return [
              stream.slice(0, 1),
              stream.slice(1, 3),
              stream.slice(3, 6),
              stream.slice(6, 11),
            ];
          })(),
        },
      ],
      4: [
        {
          id: "t4_interleaved",
          label: "Interleaved Ganda (Naik & Turun)",
          sections: (() => {
            const up = [p1, p2, p3, p4, p1, p2];
            const down = [p4, p3, p2, p1, p4, p3];
            const stream = [];
            for (let i = 0; i < 6; i++) {
              stream.push(up[i], down[i]);
            }
            return [
              stream.slice(0, 2),
              stream.slice(2, 5),
              stream.slice(5, 8),
              stream.slice(8, 12),
            ];
          })(),
        },
        {
          id: "t4_mirror_wave",
          label: "Gelombang Simetri",
          sections: [
            [p1, p2],
            [p2, p3, p2],
            [p3, p4, p3, p2],
            [p4, p1, p2, p1],
          ],
        },
      ],
    };

    const pool = catalogs[tier].filter((item) => item.id !== lastPatternId);
    const chosen = pool[randInt(0, pool.length - 1)] || catalogs[tier][0];

    return {
      tier,
      id: chosen.id,
      label: chosen.label,
      sections: chosen.sections,
    };
  }

  /* 3. GENERATOR DERET BILANGAN (LINEAR, FIBONACCI, ARITMETIKA TK.2, GEOMETRI)*/
  function maxBoundForOp(op) {
    return op === 4 ? 81 : 9;
  }

  function inBoundsForOps(seq, ops) {
    for (let i = 0; i < seq.length; i++) {
      const v = seq[i];
      if (!Number.isInteger(v) || v < 1 || v > maxBoundForOp(ops[i])) {
        return false;
      }
      if (ops[i] === 2 && v < 2) return false;
    }
    return true;
  }

  function genLinearCandidates(len, ops, allowExtendedFirst) {
    const out = [];
    const steps = [-4, -3, -2, -1, 1, 2, 3, 4, 0];
    const maxStart = allowExtendedFirst && ops[0] === 4 ? 36 : 9;

    for (const d of steps) {
      for (let s = 1; s <= maxStart; s++) {
        const seq = [];
        for (let i = 0; i < len; i++) seq.push(s + i * d);
        if (inBoundsForOps(seq, ops)) {
          const sign = d > 0 ? `+${d}` : `${d}`;
          out.push({
            seq,
            type: d === 0 ? "const" : "linear",
            label: d === 0 ? `Konstan (${s})` : `Linear (${sign})`,
            priority: d === 0 ? 1 : 4,
          });
        }
      }
    }
    return out;
  }

  function genLinearB(len) {
    const out = [];
    const steps = [-3, -2, -1, 1, 2, 3, 0];
    for (const d of steps) {
      for (let s = 1; s <= 9; s++) {
        const seq = [];
        let ok = true;
        for (let i = 0; i < len; i++) {
          const v = s + i * d;
          if (v < 1 || v > 9) {
            ok = false;
            break;
          }
          seq.push(v);
        }
        if (ok) {
          const sign = d > 0 ? `+${d}` : `${d}`;
          out.push({
            seq,
            type: d === 0 ? "const" : "linear",
            label: d === 0 ? `Konstan (${s})` : `Linear (${sign})`,
            priority: d === 0 ? 1 : 4,
          });
        }
      }
    }
    return out;
  }

  function genFibonacciCandidates(len, ops) {
    if (len < 3) return [];
    const out = [];

    // Fibonacci naik
    for (let u = 1; u <= 6; u++) {
      for (let v = 1; v <= 6; v++) {
        const seq = [u, v];
        for (let i = 2; i < len; i++) seq.push(seq[i - 1] + seq[i - 2]);
        if (inBoundsForOps(seq, ops)) {
          out.push({
            seq,
            type: "fibonacci",
            label: "Fibonacci Naik",
            priority: 7,
          });
        }
      }
    }

    // Fibonacci turun (dibalik)
    for (let u = 1; u <= 5; u++) {
      for (let v = 1; v <= 6; v++) {
        const asc = [u, v];
        for (let i = 2; i < len; i++) asc.push(asc[i - 1] + asc[i - 2]);
        const seq = asc.reverse();
        if (inBoundsForOps(seq, ops)) {
          out.push({
            seq,
            type: "fibonacci",
            label: "Fibonacci Turun",
            priority: 7,
          });
        }
      }
    }
    return out;
  }

  function genArith2Candidates(len, ops) {
    if (len < 3) return [];
    const out = [];
    const dds = [-2, -1, 1, 2];
    const maxStart = ops[0] === 4 ? 36 : 9;

    for (const dd of dds) {
      for (let d0 = -9; d0 <= 5; d0++) {
        for (let s = 1; s <= maxStart; s++) {
          const seq = [s];
          let cur = s;
          let diff = d0;
          for (let i = 1; i < len; i++) {
            cur += diff;
            seq.push(cur);
            diff += dd;
          }
          if (inBoundsForOps(seq, ops)) {
            out.push({
              seq,
              type: "arith2",
              label: `Aritmetika Tk.2 (Δ²=${dd > 0 ? "+" : ""}${dd})`,
              priority: 8,
            });
          }
        }
      }
    }
    return out;
  }

  function genGeomDiffCandidates(len, ops) {
    if (len < 3) return [];
    const out = [];

    // Selisih mengecil geometris (contoh: 25, 9, 5, 4 dengan selisih -16, -4, -1)
    const ratios = [2, 3, 4];
    for (const r of ratios) {
      for (const baseStep of [1, 2]) {
        const diffsDesc = [];
        for (let i = len - 2; i >= 0; i--) {
          diffsDesc.push(-(baseStep * Math.pow(r, i)));
        }
        for (let last = 1; last <= 7; last++) {
          const seq = new Array(len);
          seq[len - 1] = last;
          for (let i = len - 2; i >= 0; i--) {
            seq[i] = seq[i + 1] - diffsDesc[i];
          }
          if (inBoundsForOps(seq, ops)) {
            out.push({
              seq,
              type: "geom_diff",
              label: `Selisih Geometri (÷${r})`,
              priority: 9,
            });
          }
        }
      }
    }

    // Selisih membesar geometris (contoh: 1, 2, 4, 8 dengan selisih +1, +2, +4)
    for (const r of [2, 3]) {
      for (let start = 1; start <= 4; start++) {
        const seq = [start];
        let step = 1;
        for (let i = 1; i < len; i++) {
          seq.push(seq[i - 1] + step);
          step *= r;
        }
        if (inBoundsForOps(seq, ops)) {
          out.push({
            seq,
            type: "geom_diff",
            label: `Selisih Geometri (×${r})`,
            priority: 9,
          });
        }
      }
    }
    return out;
  }

  function genFallbackCyclicB(len) {
    const out = [];
    for (let u = 1; u <= 9; u++) {
      for (let v = 1; v <= 9; v++) {
        if (u === v) continue;
        const seq = [];
        for (let i = 0; i < len; i++) seq.push(i % 2 === 0 ? u : v);
        out.push({
          seq,
          type: "alt",
          label: `Alternasi (${u}, ${v})`,
          priority: 2,
        });
      }
    }
    return out;
  }

  function solvePairedSequences(ops, options) {
    const { allowAdvanced, seenFacts, seed } = options;
    const len = ops.length;

    let candA = genLinearCandidates(len, ops, true);
    if (allowAdvanced) {
      candA = candA.concat(
        genFibonacciCandidates(len, ops),
        genArith2Candidates(len, ops),
        genGeomDiffCandidates(len, ops)
      );
    }

    const candBPrimary = genLinearB(len);
    const candBFallback = genFallbackCyclicB(len);

    function findBest(listA, listB) {
      const scored = [];
      for (let i = 0; i < listA.length; i++) {
        const ca = listA[i];
        if (seed && ca.seq[seed.index] !== seed.a) continue;

        for (let j = 0; j < listB.length; j++) {
          const cb = listB[j];
          if (seed && cb.seq[seed.index] !== seed.b) continue;

          let allValid = true;
          let unseenBonus = 0;
          for (let k = 0; k < len; k++) {
            const a = ca.seq[k];
            const b = cb.seq[k];
            const op = ops[k];
            if (!isValidFact(a, op, b)) {
              allValid = false;
              break;
            }
            if (!seenFacts.has(factKey(a, op, b))) unseenBonus += 10;
          }

          if (allValid) {
            const score =
              unseenBonus +
              ca.priority * 2 +
              cb.priority +
              Math.random() * 4;
            scored.push({ ca, cb, score });
          }
        }
      }

      if (scored.length === 0) return null;
      scored.sort((x, y) => y.score - x.score);
      const topSlice = scored.slice(0, Math.min(8, scored.length));
      return topSlice[randInt(0, topSlice.length - 1)];
    }

    let best = findBest(candA, candBPrimary);
    if (!best) best = findBest(candA, candBFallback);
    return best;
  }

  function buildSafetyProblem(op, seenFacts) {
    const candidates = [];
    for (let b = 1; b <= 9; b++) {
      if (op === 4) {
        for (let q = 1; q <= 9; q++) {
          const a = q * b;
          candidates.push({ a, b, unseen: !seenFacts.has(factKey(a, op, b)) });
        }
      } else {
        for (let a = 1; a <= 9; a++) {
          if (isValidFact(a, op, b)) {
            candidates.push({ a, b, unseen: !seenFacts.has(factKey(a, op, b)) });
          }
        }
      }
    }
    const unseen = candidates.filter((c) => c.unseen);
    const pool = unseen.length > 0 ? unseen : candidates;
    return pool[randInt(0, pool.length - 1)];
  }

  /* 4. SEED-FIRST ACTIVE RECALL (1/10 PROBABILITAS)*/
  function deriveInverseCandidates(item) {
    const { a, op, b, ans } = item;
    const list = [];
    if (op === 4) {
      // d / b = q  ->  q * b = d  atau  b * q = d
      list.push({ a: ans, op: 3, b }, { a: b, op: 3, b: ans });
    } else if (op === 3) {
      // a * b = p  ->  p / b = a  atau  p / a = b
      list.push({ a: ans, op: 4, b }, { a: ans, op: 4, b: a });
    } else if (op === 1) {
      if (ans <= 9) {
        list.push({ a: ans, op: 2, b }, { a: ans, op: 2, b: a });
      } else {
        list.push({ a: b, op: 1, b: a });
      }
    } else if (op === 2) {
      list.push({ a: ans, op: 1, b }, { a: b, op: 1, b: ans });
    }
    return list.filter((c) => isValidFact(c.a, c.op, c.b));
  }

  function pickRecallSeed(ops, recentHistory) {
    if (recentHistory.length === 0 || Math.random() >= ACTIVE_RECALL_PROB) {
      return null;
    }
    const windowItems = shuffle(recentHistory.slice(-10));
    for (const prev of windowItems) {
      const inverses = shuffle(deriveInverseCandidates(prev));
      for (const inv of inverses) {
        const matchingIndices = [];
        for (let i = 0; i < ops.length; i++) {
          if (ops[i] === inv.op) matchingIndices.push(i);
        }
        if (matchingIndices.length > 0) {
          const idx = matchingIndices[randInt(0, matchingIndices.length - 1)];
          return {
            index: idx,
            a: inv.a,
            b: inv.b,
            originText: `${prev.a} ${OP_SYMBOL[prev.op]} ${prev.b} = ${prev.ans}`,
          };
        }
      }
    }
    return null;
  }

  /*5. GENERATOR GRUP & SECTION (4 KANAL PARALEL)*/
  function makeNumbering(len) {
    if (len === 1) {
      return { nums: [1], label: "Tunggal (1)" };
    }
    const step = [2, 3, 4][randInt(0, 2)];
    const start = randInt(1, 4);
    const nums = [];
    for (let i = 0; i < len; i++) nums.push(start + i * step);
    return { nums, label: `Aritmetika (+${step})` };
  }

  function assembleSectionRows(ops, seqA, seqB, numInfo, recallSeed, meta) {
    return ops.map((op, i) => {
      const a = seqA[i];
      const b = seqB[i];
      const ans = computeAnswer(a, op, b);
      const isRecall = Boolean(recallSeed && recallSeed.index === i);
      return {
        num: numInfo.nums[i],
        a,
        op,
        opSymbol: OP_SYMBOL[op],
        b,
        ans,
        ansStr: String(ans),
        isRecall,
        recallFrom: isRecall ? recallSeed.originText : null,
        meta,
      };
    });
  }

  function generateGroup(groupNumber, seenFacts, recentHistory, lastPatternId) {
    const opPlan = buildOperatorPlan(groupNumber, lastPatternId);
    const [ops1, ops2, ops3, ops4] = opPlan.sections;
    const sections = [];

    // Section 1 & 2: Pola Bilangan 1 berlanjut lintas Section 1 -> 2
    const combinedOps12 = ops1.concat(ops2);
    const solved12 = solvePairedSequences(combinedOps12, {
      allowAdvanced: false,
      seenFacts,
      seed: null,
    });

    const num1 = makeNumbering(ops1.length);
    const num2 = makeNumbering(ops2.length);

    if (solved12) {
      const a1 = solved12.ca.seq.slice(0, ops1.length);
      const b1 = solved12.cb.seq.slice(0, ops1.length);
      const a2 = solved12.ca.seq.slice(ops1.length);
      const b2 = solved12.cb.seq.slice(ops1.length);

      sections.push({
        sectionNumber: 1,
        metaText: `S1 · Bil.1 (Lanjut ke S2): ${solved12.ca.label} · Bil.2: ${solved12.cb.label} · No: ${num1.label}`,
        rows: assembleSectionRows(ops1, a1, b1, num1, null, solved12.ca.label),
      });
      sections.push({
        sectionNumber: 2,
        metaText: `S2 · Bil.1 (Lanjutan S1): ${solved12.ca.label} · Bil.2: ${solved12.cb.label} · No: ${num2.label}`,
        rows: assembleSectionRows(ops2, a2, b2, num2, null, solved12.ca.label),
      });
    } else {
      // Fallback aman per section jika gabungan panjang > 6 mengalami benturan ketat
      [
        { num: 1, ops: ops1, numInfo: num1 },
        { num: 2, ops: ops2, numInfo: num2 },
      ].forEach(({ num, ops, numInfo }) => {
        const solved = solvePairedSequences(ops, {
          allowAdvanced: false,
          seenFacts,
          seed: null,
        });
        const seqA = solved ? solved.ca.seq : ops.map((o) => buildSafetyProblem(o, seenFacts).a);
        const seqB = solved ? solved.cb.seq : ops.map((o, idx) => {
          const p = buildSafetyProblem(o, seenFacts);
          seqA[idx] = p.a;
          return p.b;
        });
        sections.push({
          sectionNumber: num,
          metaText: solved
            ? `S${num} · Bil.1: ${solved.ca.label} · Bil.2: ${solved.cb.label} · No: ${numInfo.label}`
            : `S${num} · Adaptif · No: ${numInfo.label}`,
          rows: assembleSectionRows(ops, seqA, seqB, numInfo, null, ""),
        });
      });
    }

    // Section 3: Pola Mandiri (+ peluang Seed-First Active Recall)
    const num3 = makeNumbering(ops3.length);
    const seed3 = pickRecallSeed(ops3, recentHistory);
    let solved3 = seed3
      ? solvePairedSequences(ops3, { allowAdvanced: false, seenFacts, seed: seed3 })
      : null;
    const usedSeed3 = Boolean(solved3);
    if (!solved3) {
      solved3 = solvePairedSequences(ops3, {
        allowAdvanced: false,
        seenFacts,
        seed: null,
      });
    }
    const seqA3 = solved3 ? solved3.ca.seq : [];
    const seqB3 = solved3 ? solved3.cb.seq : [];
    if (!solved3) {
      ops3.forEach((o) => {
        const p = buildSafetyProblem(o, seenFacts);
        seqA3.push(p.a);
        seqB3.push(p.b);
      });
    }
    sections.push({
      sectionNumber: 3,
      metaText: solved3
        ? `S3 · Bil.1: ${solved3.ca.label} · Bil.2: ${solved3.cb.label} · No: ${num3.label}`
        : `S3 · Adaptif · No: ${num3.label}`,
      rows: assembleSectionRows(
        ops3,
        seqA3,
        seqB3,
        num3,
        usedSeed3 ? seed3 : null,
        ""
      ),
    });

    // Section 4: Dual-Channel + Deret Tingkat Lanjut di Grup 3+ (+ peluang Seed-First Active Recall)
    const num4 = makeNumbering(ops4.length);
    const allowAdv4 = groupNumber >= 3;
    const seed4 = pickRecallSeed(ops4, recentHistory);
    let solved4 = seed4
      ? solvePairedSequences(ops4, {
          allowAdvanced: allowAdv4,
          seenFacts,
          seed: seed4,
        })
      : null;
    const usedSeed4 = Boolean(solved4);
    if (!solved4) {
      solved4 = solvePairedSequences(ops4, {
        allowAdvanced: allowAdv4,
        seenFacts,
        seed: null,
      });
    }
    const seqA4 = solved4 ? solved4.ca.seq : [];
    const seqB4 = solved4 ? solved4.cb.seq : [];
    if (!solved4) {
      ops4.forEach((o) => {
        const p = buildSafetyProblem(o, seenFacts);
        seqA4.push(p.a);
        seqB4.push(p.b);
      });
    }
    sections.push({
      sectionNumber: 4,
      metaText: solved4
        ? `S4 · Bil.1: ${solved4.ca.label} · Bil.2: ${solved4.cb.label} · No: ${num4.label}`
        : `S4 · Adaptif · No: ${num4.label}`,
      rows: assembleSectionRows(
        ops4,
        seqA4,
        seqB4,
        num4,
        usedSeed4 ? seed4 : null,
        ""
      ),
    });

    return {
      groupNumber,
      tier: opPlan.tier,
      patternId: opPlan.id,
      patternLabel: opPlan.label,
      operatorSignature: opPlan.sections
        .map((s) => s.join(""))
        .join(" / "),
      sections,
    };
  }

  /* 6. STATE PERMAINAN & REFERENSI DOM*/
  const el = {
    screens: {
      start: document.getElementById("screen-start"),
      time: document.getElementById("screen-time"),
      game: document.getElementById("screen-game"),
      end: document.getElementById("screen-end"),
    },
    progressFill: document.getElementById("progress-fill"),
    btnStart: document.getElementById("btn-start"),
    timeButtons: document.querySelectorAll(".btn-option[data-time]"),
    hudTime: document.getElementById("hud-time"),
    hudPoint: document.getElementById("hud-point"),
    equationList: document.getElementById("equation-list"),
    mobileInput: document.getElementById("mobile-input"),
    endPoint: document.getElementById("end-point"),
    endHighscore: document.getElementById("end-highscore"),
    endNewBadge: document.getElementById("end-new-badge"),
    btnOpenLog: document.getElementById("btn-open-log"),
    btnRestart: document.getElementById("btn-restart"),
    btnChangeTime: document.getElementById("btn-change-time"),
    modalConfirm: document.getElementById("modal-confirm"),
    btnResume: document.getElementById("btn-resume"),
    btnQuit: document.getElementById("btn-quit"),
    modalLog: document.getElementById("modal-log"),
    btnTogglePattern: document.getElementById("btn-toggle-pattern"),
    btnCloseLog: document.getElementById("btn-close-log"),
    logSummary: document.getElementById("log-summary"),
    chartHoverInfo: document.getElementById("chart-hover-info"),
    chartContainer: document.getElementById("chart-container"),
    logList: document.getElementById("log-list"),
  };

  const state = {
    phase: "start", // start | time | playing | paused | end
    durationSec: 60,
    totalMs: 60000,
    remainingMs: 60000,
    timerId: null,
    lastTickMs: 0,
    points: 0,
    groupNumber: 1,
    sectionIndex: 0,
    rowIndex: 0,
    currentGroup: null,
    currentInput: "",
    questionStartMs: 0,
    pauseStartedMs: 0,
    seenFacts: new Set(),
    recentHistory: [],
    lastPatternId: null,
    sessionLog: [], // array of { groupNumber, patternLabel, operatorSignature, sectionNumber, sectionMeta, items: [...] }
    endReadyAt: 0,
    revealPatterns: false,
  };

  function showScreen(name) {
    Object.entries(el.screens).forEach(([key, node]) => {
      node.classList.toggle("active", key === name);
    });
  }

  function getHighscoreKey(sec) {
    return `arithmetic_pattern_hs_${sec}`;
  }

  function loadHighscore(sec) {
    try {
      const val = parseInt(localStorage.getItem(getHighscoreKey(sec)), 10);
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  }

  function saveHighscore(sec, score) {
    try {
      localStorage.setItem(getHighscoreKey(sec), String(score));
    } catch {
      // Abaikan jika penyimpanan lokal dinonaktifkan browser
    }
  }

  /* 7. RENDER SOAL & ALUR PERMAINAN */
  function startNewSession(durationSec) {
    clearInterval(state.timerId);
    state.durationSec = durationSec;
    state.totalMs = durationSec * 1000;
    state.remainingMs = state.totalMs;
    state.points = 0;
    state.groupNumber = 1;
    state.sectionIndex = 0;
    state.rowIndex = 0;
    state.currentInput = "";
    state.seenFacts = new Set();
    state.recentHistory = [];
    state.lastPatternId = null;
    state.sessionLog = [];
    state.revealPatterns = false;

    document.body.classList.remove("dark-mode");
    el.modalConfirm.hidden = true;
    el.modalLog.hidden = true;
    el.btnTogglePattern.setAttribute("aria-pressed", "false");
    el.btnTogglePattern.textContent = "Tampilkan Pola";

    loadNextGroup();
    updateHud();
    showScreen("game");
    state.phase = "playing";
    state.questionStartMs = performance.now();
    state.lastTickMs = performance.now();

    el.progressFill.style.width = "100%";
    state.timerId = setInterval(tickTimer, 50);
  }

  function loadNextGroup() {
    // Transisi tema halus setiap pergantian grup (Grup 1 Light, Grup 2 Dark, dst.)
    const isDark = state.groupNumber % 2 === 0;
    document.body.classList.toggle("dark-mode", isDark);

    state.currentGroup = generateGroup(
      state.groupNumber,
      state.seenFacts,
      state.recentHistory,
      state.lastPatternId
    );
    state.lastPatternId = state.currentGroup.patternId;
    state.sectionIndex = 0;
    state.rowIndex = 0;
    state.currentInput = "";

    registerCurrentSectionInLog();
    renderSection();
  }

  function registerCurrentSectionInLog() {
    const sec = state.currentGroup.sections[state.sectionIndex];
    state.sessionLog.push({
      groupNumber: state.currentGroup.groupNumber,
      patternLabel: state.currentGroup.patternLabel,
      operatorSignature: state.currentGroup.operatorSignature,
      sectionNumber: sec.sectionNumber,
      sectionMeta: sec.metaText,
      items: [],
    });
  }

  function getActiveRow() {
    return state.currentGroup.sections[state.sectionIndex].rows[state.rowIndex];
  }

  function updateHud() {
    el.hudTime.textContent = String(Math.max(0, Math.ceil(state.remainingMs / 1000)));
    el.hudPoint.textContent = String(state.points);
    const pct = Math.max(0, (state.remainingMs / state.totalMs) * 100);
    el.progressFill.style.width = `${pct}%`;
  }

  function renderSection() {
    const sec = state.currentGroup.sections[state.sectionIndex];
    el.equationList.innerHTML = "";

    sec.rows.forEach((row, idx) => {
      const rowEl = document.createElement("div");
      rowEl.className = "eq-row";
      if (idx < state.rowIndex) rowEl.classList.add("solved");
      else if (idx === state.rowIndex) rowEl.classList.add("active");
      else rowEl.classList.add("upcoming");

      const numSpan = document.createElement("span");
      numSpan.className = "eq-num";
      numSpan.textContent = `${row.num}.`;

      const aSpan = document.createElement("span");
      aSpan.className = "eq-a";
      aSpan.textContent = String(row.a);

      const opSpan = document.createElement("span");
      opSpan.className = "eq-op";
      opSpan.textContent = row.opSymbol;

      const bSpan = document.createElement("span");
      bSpan.className = "eq-b";
      bSpan.textContent = String(row.b);

      const eqSpan = document.createElement("span");
      eqSpan.className = "eq-eq";
      eqSpan.textContent = "=";

      const ansSpan = document.createElement("span");
      ansSpan.className = "eq-ans";

      if (idx < state.rowIndex) {
        ansSpan.textContent = row.ansStr;
      } else if (idx === state.rowIndex) {
        ansSpan.textContent = state.currentInput;
        const caret = document.createElement("span");
        caret.className = "caret";
        caret.setAttribute("aria-hidden", "true");
        ansSpan.appendChild(caret);
      }

      rowEl.append(numSpan, aSpan, opSpan, bSpan, eqSpan, ansSpan);
      el.equationList.appendChild(rowEl);
    });
  }

  function updateActiveAnswerDisplay() {
    const activeAns = el.equationList.querySelector(".eq-row.active .eq-ans");
    if (!activeAns) return;
    activeAns.textContent = state.currentInput;
    const caret = document.createElement("span");
    caret.className = "caret";
    caret.setAttribute("aria-hidden", "true");
    activeAns.appendChild(caret);
  }

  function handleDigit(digit) {
    if (state.phase !== "playing") return;

    const row = getActiveRow();
    const candidate = state.currentInput + digit;

    if (candidate === row.ansStr) {
      // Jawaban benar -> catat waktu reaksi & auto-advance instan
      const now = performance.now();
      const rtMs = Math.max(10, Math.round(now - state.questionStartMs));

      state.points += 1;
      state.seenFacts.add(factKey(row.a, row.op, row.b));
      state.recentHistory.push({
        a: row.a,
        op: row.op,
        b: row.b,
        ans: row.ans,
      });

      const currentLogSection = state.sessionLog[state.sessionLog.length - 1];
      currentLogSection.items.push({
        ...row,
        solved: true,
        rtMs,
      });

      state.currentInput = "";
      state.questionStartMs = now;
      advancePosition();
      updateHud();
    } else if (row.ansStr.startsWith(candidate)) {
      // Awalan valid untuk jawaban 2 digit
      state.currentInput = candidate;
      updateActiveAnswerDisplay();
    } else {
      // Silent Auto-Clear: salah ketik langsung dibersihkan tanpa indikator/gangguan
      state.currentInput = "";
      updateActiveAnswerDisplay();
    }
  }

  function advancePosition() {
    const sec = state.currentGroup.sections[state.sectionIndex];
    if (state.rowIndex + 1 < sec.rows.length) {
      state.rowIndex += 1;
      renderSection();
      return;
    }

    if (state.sectionIndex + 1 < state.currentGroup.sections.length) {
      state.sectionIndex += 1;
      state.rowIndex = 0;
      registerCurrentSectionInLog();
      renderSection();
      return;
    }

    // Selesai 4 section -> masuk grup berikutnya + ganti tema
    state.groupNumber += 1;
    loadNextGroup();
  }

  function tickTimer() {
    if (state.phase !== "playing") return;
    const now = performance.now();
    const delta = now - state.lastTickMs;
    state.lastTickMs = now;
    state.remainingMs -= delta;

    if (state.remainingMs <= 0) {
      state.remainingMs = 0;
      updateHud();
      finishSession();
      return;
    }
    updateHud();
  }

  function pauseForConfirmation() {
    if (state.phase !== "playing") return;
    clearInterval(state.timerId);
    state.phase = "paused";
    state.pauseStartedMs = performance.now();
    el.modalConfirm.hidden = false;
  }

  function resumeFromConfirmation() {
    if (state.phase !== "paused") return;
    const pausedDuration = performance.now() - state.pauseStartedMs;
    state.questionStartMs += pausedDuration;
    state.lastTickMs = performance.now();
    state.phase = "playing";
    el.modalConfirm.hidden = true;
    state.timerId = setInterval(tickTimer, 50);
  }

  function quitToTimeSelect() {
    clearInterval(state.timerId);
    el.modalConfirm.hidden = true;
    el.progressFill.style.width = "0%";
    document.body.classList.remove("dark-mode");
    state.phase = "time";
    showScreen("time");
  }

  function finishSession() {
    clearInterval(state.timerId);
    state.phase = "end";
    state.endReadyAt = performance.now() + END_ENTER_COOLDOWN_MS;
    el.progressFill.style.width = "0%";

    // Catat soal aktif yang belum sempat terjawab saat waktu habis
    const activeRow = getActiveRow();
    if (activeRow) {
      const currentLogSection = state.sessionLog[state.sessionLog.length - 1];
      currentLogSection.items.push({
        ...activeRow,
        solved: false,
        rtMs: null,
      });
    }

    const prevBest = loadHighscore(state.durationSec);
    const isNewRecord = state.points > prevBest && state.points > 0;
    const best = isNewRecord ? state.points : prevBest;
    if (isNewRecord) saveHighscore(state.durationSec, best);

    el.endPoint.textContent = String(state.points);
    el.endHighscore.textContent = String(best);
    el.endNewBadge.hidden = !isNewRecord;

    showScreen("end");
  }

  /* 8. POST-GAME LOG & GRAFIK WAKTU REAKSI (VANILLA SVG) */
  function openLogModal() {
    renderLogContent();
    el.modalLog.hidden = false;
  }

  function closeLogModal() {
    el.modalLog.hidden = true;
  }

  function renderLogContent() {
    const solvedItems = [];
    let globalIdx = 0;

    state.sessionLog.forEach((secLog) => {
      secLog.items.forEach((item) => {
        if (item.solved) {
          globalIdx += 1;
          solvedItems.push({
            index: globalIdx,
            groupNumber: secLog.groupNumber,
            sectionNumber: secLog.sectionNumber,
            ...item,
          });
        }
      });
    });

    if (solvedItems.length > 0) {
      const avgSec =
        solvedItems.reduce((acc, it) => acc + it.rtMs, 0) /
        solvedItems.length /
        1000;
      const minSec =
        Math.min(...solvedItems.map((it) => it.rtMs)) / 1000;
      el.logSummary.textContent = `${solvedItems.length} soal · rata-rata ${avgSec.toFixed(2)}s · tercepat ${minSec.toFixed(2)}s · unik ${state.seenFacts.size}/279`;
    } else {
      el.logSummary.textContent = `0 soal terjawab`;
    }

    renderReactionChart(solvedItems);
    renderGroupedLogList();
  }

  function renderReactionChart(solvedItems) {
    el.chartContainer.innerHTML = "";
    el.chartHoverInfo.textContent =
      solvedItems.length > 0 ? "Arahkan kursor ke titik" : "—";

    if (solvedItems.length === 0) {
      el.chartContainer.innerHTML =
        '<div class="chart-empty">Belum ada data waktu reaksi.</div>';
      return;
    }

    const width = 600;
    const height = 136;
    const pad = { top: 14, right: 16, bottom: 22, left: 36 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const rts = solvedItems.map((it) => it.rtMs / 1000);
    const avg = rts.reduce((a, b) => a + b, 0) / rts.length;
    const maxVal = Math.max(...rts, avg * 1.2, 1.0);
    const yMax = Math.ceil(maxVal * 10) / 10;

    const xOf = (i) =>
      solvedItems.length === 1
        ? pad.left + plotW / 2
        : pad.left + (i / (solvedItems.length - 1)) * plotW;
    const yOf = (val) => pad.top + plotH - (val / yMax) * plotH;

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("class", "rt-svg");

    // Grid horizontal halus (0, tengah, maks)
    [0, yMax / 2, yMax].forEach((tick) => {
      const y = yOf(tick);
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", pad.left);
      line.setAttribute("x2", width - pad.right);
      line.setAttribute("y1", y);
      line.setAttribute("y2", y);
      line.setAttribute("stroke", "var(--border-subtle)");
      line.setAttribute("stroke-width", "1");
      svg.appendChild(line);

      const lbl = document.createElementNS(ns, "text");
      lbl.setAttribute("x", pad.left - 8);
      lbl.setAttribute("y", y + 3.5);
      lbl.setAttribute("text-anchor", "end");
      lbl.setAttribute("fill", "var(--text-muted)");
      lbl.setAttribute("font-family", "var(--font-mono)");
      lbl.setAttribute("font-size", "9.5");
      lbl.textContent = `${tick.toFixed(1)}s`;
      svg.appendChild(lbl);
    });

    // Garis vertikal putus-putus penanda pergantian Grup
    for (let i = 1; i < solvedItems.length; i++) {
      if (solvedItems[i].groupNumber !== solvedItems[i - 1].groupNumber) {
        const gx = (xOf(i - 1) + xOf(i)) / 2;
        const gLine = document.createElementNS(ns, "line");
        gLine.setAttribute("x1", gx);
        gLine.setAttribute("x2", gx);
        gLine.setAttribute("y1", pad.top);
        gLine.setAttribute("y2", pad.top + plotH);
        gLine.setAttribute("stroke", "var(--border)");
        gLine.setAttribute("stroke-dasharray", "3 3");
        svg.appendChild(gLine);

        const gLbl = document.createElementNS(ns, "text");
        gLbl.setAttribute("x", gx + 3);
        gLbl.setAttribute("y", pad.top + 9);
        gLbl.setAttribute("fill", "var(--text-muted)");
        gLbl.setAttribute("font-family", "var(--font-mono)");
        gLbl.setAttribute("font-size", "9");
        gLbl.textContent = `G${solvedItems[i].groupNumber}`;
        svg.appendChild(gLbl);
      }
    }

    // Garis rata-rata putus-putus
    const avgY = yOf(avg);
    const avgLine = document.createElementNS(ns, "line");
    avgLine.setAttribute("x1", pad.left);
    avgLine.setAttribute("x2", width - pad.right);
    avgLine.setAttribute("y1", avgY);
    avgLine.setAttribute("y2", avgY);
    avgLine.setAttribute("stroke", "var(--accent)");
    avgLine.setAttribute("stroke-opacity", "0.45");
    avgLine.setAttribute("stroke-dasharray", "4 4");
    svg.appendChild(avgLine);

    // Area & Polyline kurva waktu reaksi
    if (solvedItems.length > 1) {
      const points = solvedItems.map((it, i) => `${xOf(i)},${yOf(it.rtMs / 1000)}`);
      const areaPath = document.createElementNS(ns, "path");
      areaPath.setAttribute(
        "d",
        `M ${xOf(0)},${pad.top + plotH} L ${points.join(" L ")} L ${xOf(
          solvedItems.length - 1
        )},${pad.top + plotH} Z`
      );
      areaPath.setAttribute("fill", "var(--accent-soft)");
      svg.appendChild(areaPath);

      const polyline = document.createElementNS(ns, "polyline");
      polyline.setAttribute("points", points.join(" "));
      polyline.setAttribute("fill", "none");
      polyline.setAttribute("stroke", "var(--accent)");
      polyline.setAttribute("stroke-width", "1.8");
      polyline.setAttribute("stroke-linejoin", "round");
      svg.appendChild(polyline);
    }

    // Titik interaktif per soal
    solvedItems.forEach((it, i) => {
      const cx = xOf(i);
      const cy = yOf(it.rtMs / 1000);

      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", cx);
      dot.setAttribute("cy", cy);
      dot.setAttribute("r", solvedItems.length > 35 ? "2.6" : "3.5");
      dot.setAttribute("fill", "var(--accent)");
      dot.setAttribute("class", "rt-dot");

      dot.addEventListener("mouseenter", () => {
        dot.setAttribute("r", "5.5");
        el.chartHoverInfo.textContent = `#${it.index} · ${it.a} ${it.opSymbol} ${it.b} = ${it.ans} · ${(it.rtMs / 1000).toFixed(2)}s`;
      });
      dot.addEventListener("mouseleave", () => {
        dot.setAttribute("r", solvedItems.length > 35 ? "2.6" : "3.5");
      });

      svg.appendChild(dot);
    });

    el.chartContainer.appendChild(svg);
  }

  function renderGroupedLogList() {
    el.logList.innerHTML = "";

    // Kelompokkan section berdasarkan groupNumber
    const groupsMap = new Map();
    state.sessionLog.forEach((secLog) => {
      if (secLog.items.length === 0) return;
      if (!groupsMap.has(secLog.groupNumber)) {
        groupsMap.set(secLog.groupNumber, {
          groupNumber: secLog.groupNumber,
          patternLabel: secLog.patternLabel,
          operatorSignature: secLog.operatorSignature,
          sections: [],
        });
      }
      groupsMap.get(secLog.groupNumber).sections.push(secLog);
    });

    groupsMap.forEach((grp) => {
      const grpEl = document.createElement("div");
      grpEl.className = "log-group";

      if (state.revealPatterns) {
        const gMeta = document.createElement("div");
        gMeta.className = "log-group-meta";
        gMeta.textContent = `Grup ${grp.groupNumber} · Tanda: ${grp.patternLabel} [${grp.operatorSignature}]`;
        grpEl.appendChild(gMeta);
      }

      grp.sections.forEach((sec) => {
        const secEl = document.createElement("div");
        secEl.className = "log-section";

        if (state.revealPatterns) {
          const sMeta = document.createElement("div");
          sMeta.className = "log-section-meta";
          sMeta.textContent = sec.sectionMeta;
          secEl.appendChild(sMeta);
        }

        sec.items.forEach((it) => {
          const itemEl = document.createElement("div");
          itemEl.className = "log-item" + (it.solved ? "" : " unfinished");

          const eqGrid = document.createElement("div");
          eqGrid.className = "log-eq-grid";
          eqGrid.innerHTML = `
            <span class="l-num">${it.num}.</span>
            <span class="l-a">${it.a}</span>
            <span class="l-op">${it.opSymbol}</span>
            <span class="l-b">${it.b}</span>
            <span class="l-eq">=</span>
            <span class="l-ans">${it.solved ? it.ansStr : "—"}</span>
          `;

          const right = document.createElement("div");
          right.className = "log-right";

          if (state.revealPatterns && it.isRecall) {
            const tag = document.createElement("span");
            tag.className = "recall-tag";
            tag.textContent = `↺ ${it.recallFrom}`;
            right.appendChild(tag);
          }

          const rtSpan = document.createElement("span");
          rtSpan.textContent = it.solved
            ? `${(it.rtMs / 1000).toFixed(2)}s`
            : "waktu habis";
          right.appendChild(rtSpan);

          itemEl.append(eqGrid, right);
          secEl.appendChild(itemEl);
        });

        grpEl.appendChild(secEl);
      });

      el.logList.appendChild(grpEl);
    });
  }

  /* 9. EVENT LISTENERS (ZERO-MOUSE FLOW & MOBILE SUPPORT) */
  el.btnStart.addEventListener("click", () => {
    state.phase = "time";
    showScreen("time");
  });

  el.timeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sec = parseInt(btn.dataset.time, 10);
      startNewSession(sec);
    });
  });

  el.screens.game.addEventListener("click", () => {
    if (state.phase === "playing") {
      el.mobileInput.focus({ preventScroll: true });
    }
  });

  // Dukungan keyboard virtual ponsel tanpa duplikasi dengan keydown desktop
  el.mobileInput.addEventListener("input", () => {
    const val = el.mobileInput.value.replace(/\D/g, "");
    el.mobileInput.value = "";
    for (const ch of val) handleDigit(ch);
  });

  el.btnResume.addEventListener("click", resumeFromConfirmation);
  el.btnQuit.addEventListener("click", quitToTimeSelect);

  el.btnRestart.addEventListener("click", () => {
    startNewSession(state.durationSec);
  });

  el.btnChangeTime.addEventListener("click", () => {
    document.body.classList.remove("dark-mode");
    state.phase = "time";
    showScreen("time");
  });

  el.btnOpenLog.addEventListener("click", openLogModal);
  el.btnCloseLog.addEventListener("click", closeLogModal);

  el.modalLog.addEventListener("click", (e) => {
    if (e.target === el.modalLog) closeLogModal();
  });

  el.btnTogglePattern.addEventListener("click", () => {
    state.revealPatterns = !state.revealPatterns;
    el.btnTogglePattern.setAttribute(
      "aria-pressed",
      String(state.revealPatterns)
    );
    el.btnTogglePattern.textContent = state.revealPatterns
      ? "Sembunyikan Pola"
      : "Tampilkan Pola";
    renderGroupedLogList();
  });

  window.addEventListener("keydown", (e) => {
    // Tutup log atau lanjutkan jeda dengan Escape
    if (e.key === "Escape") {
      if (!el.modalLog.hidden) {
        closeLogModal();
        return;
      }
      if (state.phase === "paused") {
        resumeFromConfirmation();
        return;
      }
    }

    if (state.phase === "start" && e.key === "Enter") {
      e.preventDefault();
      state.phase = "time";
      showScreen("time");
      return;
    }

    if (state.phase === "playing") {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        pauseForConfirmation();
        return;
      }
    }

    if (state.phase === "end" && e.key === "Enter") {
      if (!el.modalLog.hidden) return;
      if (performance.now() < state.endReadyAt) return;
      e.preventDefault();
      startNewSession(state.durationSec);
    }
  });
})();

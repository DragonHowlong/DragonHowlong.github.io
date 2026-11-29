(() => {
  const GLYPH = {
    wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
    bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
  };

  function queenSvg() {
    return (
      '<svg viewBox="0 0 32 40" focusable="false" aria-hidden="true">' +
      '<circle cx="4" cy="8.2" r="2.15"/>' +
      '<circle cx="10" cy="5.6" r="2.15"/>' +
      '<circle cx="16" cy="4.2" r="2.35"/>' +
      '<circle cx="22" cy="5.6" r="2.15"/>' +
      '<circle cx="28" cy="8.2" r="2.15"/>' +
      '<path d="M4 8.2 L8 15 H24 L28 8.2 L22 5.6 L16 12 L10 5.6 Z"/>' +
      '<rect x="7" y="14.4" width="18" height="2.5" rx=".6"/>' +
      '<path d="M11.2 17 L8 27.6 H24 L20.8 17 Z"/>' +
      '<rect x="7" y="27.2" width="18" height="2.1" rx=".4"/>' +
      '<path d="M6.2 29.2 H25.8 L27.4 33.4 H4.6 Z"/>' +
      '<rect x="4" y="33" width="24" height="2.7" rx=".5"/>' +
      "</svg>"
    );
  }

  function pieceMarkup(p) {
    const pcls = p.c === "w" ? "piece piece-w" : "piece piece-b";
    if (p.t === "q") {
      return '<span class="' + pcls + ' piece-queen">' + queenSvg() + "</span>";
    }
    return '<span class="' + pcls + '">' + GLYPH[p.c + p.t] + "</span>";
  }
  const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const KNIGHT = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  const KING = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];

  function piece(t, c) { return { t, c }; }

  function startState() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
    for (let c = 0; c < 8; c++) {
      b[0][c] = piece(back[c], "b");
      b[1][c] = piece("p", "b");
      b[6][c] = piece("p", "w");
      b[7][c] = piece(back[c], "w");
    }
    return {
      board: b,
      turn: "w",
      castle: { w: { k: true, q: true }, b: { k: true, q: true } },
      ep: null,
      halfmove: 0,
      fullmove: 1,
    };
  }

  function cloneState(s) {
    return {
      board: s.board.map((row) => row.map((p) => (p ? { t: p.t, c: p.c } : null))),
      turn: s.turn,
      castle: {
        w: { k: s.castle.w.k, q: s.castle.w.q },
        b: { k: s.castle.b.k, q: s.castle.b.q },
      },
      ep: s.ep ? { r: s.ep.r, c: s.ep.c } : null,
      halfmove: s.halfmove,
      fullmove: s.fullmove,
    };
  }

  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

  function findKing(s, color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = s.board[r][c];
        if (p && p.t === "k" && p.c === color) return { r, c };
      }
    }
    return null;
  }

  function isAttacked(s, r, c, by) {
    const dir = by === "w" ? -1 : 1;
    for (const dc of [-1, 1]) {
      const rr = r + dir, cc = c + dc;
      if (inBounds(rr, cc)) {
        const p = s.board[rr][cc];
        if (p && p.c === by && p.t === "p") return true;
      }
    }
    for (const [dr, dc] of KNIGHT) {
      const rr = r + dr, cc = c + dc;
      if (!inBounds(rr, cc)) continue;
      const p = s.board[rr][cc];
      if (p && p.c === by && p.t === "n") return true;
    }
    for (const [dr, dc] of KING) {
      const rr = r + dr, cc = c + dc;
      if (!inBounds(rr, cc)) continue;
      const p = s.board[rr][cc];
      if (p && p.c === by && p.t === "k") return true;
    }
    const rays = [
      { t: ["b", "q"], d: [[-1,-1],[-1,1],[1,-1],[1,1]] },
      { t: ["r", "q"], d: [[-1,0],[1,0],[0,-1],[0,1]] },
    ];
    for (const ray of rays) {
      for (const [dr, dc] of ray.d) {
        let rr = r + dr, cc = c + dc;
        while (inBounds(rr, cc)) {
          const p = s.board[rr][cc];
          if (p) {
            if (p.c === by && ray.t.indexOf(p.t) >= 0) return true;
            break;
          }
          rr += dr; cc += dc;
        }
      }
    }
    return false;
  }

  function inCheck(s, color) {
    const k = findKing(s, color);
    if (!k) return true;
    return isAttacked(s, k.r, k.c, color === "w" ? "b" : "w");
  }

  function pushMove(list, fr, fc, tr, tc, extra) {
    list.push(Object.assign({ fr, fc, tr, tc, promo: null, castle: null, ep: false }, extra || {}));
  }

  function pseudoMoves(s, color) {
    const list = [];
    const fwd = color === "w" ? -1 : 1;
    const startR = color === "w" ? 6 : 1;
    const lastR = color === "w" ? 0 : 7;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = s.board[r][c];
        if (!p || p.c !== color) continue;
        if (p.t === "p") {
          const one = r + fwd;
          if (inBounds(one, c) && !s.board[one][c]) {
            if (one === lastR) {
              for (const pr of ["q", "r", "b", "n"]) pushMove(list, r, c, one, c, { promo: pr });
            } else {
              pushMove(list, r, c, one, c);
              const two = r + fwd * 2;
              if (r === startR && inBounds(two, c) && !s.board[two][c]) {
                pushMove(list, r, c, two, c);
              }
            }
          }
          for (const dc of [-1, 1]) {
            const cc = c + dc;
            if (!inBounds(one, cc)) continue;
            const t = s.board[one][cc];
            if (t && t.c !== color) {
              if (one === lastR) {
                for (const pr of ["q", "r", "b", "n"]) pushMove(list, r, c, one, cc, { promo: pr });
              } else pushMove(list, r, c, one, cc);
            } else if (s.ep && s.ep.r === one && s.ep.c === cc) {
              pushMove(list, r, c, one, cc, { ep: true });
            }
          }
        } else if (p.t === "n") {
          for (const [dr, dc] of KNIGHT) {
            const rr = r + dr, cc = c + dc;
            if (!inBounds(rr, cc)) continue;
            const t = s.board[rr][cc];
            if (!t || t.c !== color) pushMove(list, r, c, rr, cc);
          }
        } else if (p.t === "k") {
          for (const [dr, dc] of KING) {
            const rr = r + dr, cc = c + dc;
            if (!inBounds(rr, cc)) continue;
            const t = s.board[rr][cc];
            if (!t || t.c !== color) pushMove(list, r, c, rr, cc);
          }
        } else {
          const dirs = p.t === "b"
            ? [[-1,-1],[-1,1],[1,-1],[1,1]]
            : p.t === "r"
              ? [[-1,0],[1,0],[0,-1],[0,1]]
              : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
          for (const [dr, dc] of dirs) {
            let rr = r + dr, cc = c + dc;
            while (inBounds(rr, cc)) {
              const t = s.board[rr][cc];
              if (!t) pushMove(list, r, c, rr, cc);
              else {
                if (t.c !== color) pushMove(list, r, c, rr, cc);
                break;
              }
              rr += dr; cc += dc;
            }
          }
        }
      }
    }
    // castling
    const kr = color === "w" ? 7 : 0;
    const enemy = color === "w" ? "b" : "w";
    if (s.castle[color].k && !s.board[kr][5] && !s.board[kr][6]) {
      const rook = s.board[kr][7];
      if (rook && rook.t === "r" && rook.c === color &&
          !isAttacked(s, kr, 4, enemy) && !isAttacked(s, kr, 5, enemy) && !isAttacked(s, kr, 6, enemy)) {
        pushMove(list, kr, 4, kr, 6, { castle: "k" });
      }
    }
    if (s.castle[color].q && !s.board[kr][1] && !s.board[kr][2] && !s.board[kr][3]) {
      const rook = s.board[kr][0];
      if (rook && rook.t === "r" && rook.c === color &&
          !isAttacked(s, kr, 4, enemy) && !isAttacked(s, kr, 3, enemy) && !isAttacked(s, kr, 2, enemy)) {
        pushMove(list, kr, 4, kr, 2, { castle: "q" });
      }
    }
    return list;
  }

  function applyMove(s, m) {
    const next = cloneState(s);
    const p = next.board[m.fr][m.fc];
    const target = next.board[m.tr][m.tc];
    let captured = target;
    next.board[m.fr][m.fc] = null;
    if (m.ep) {
      const capR = p.c === "w" ? m.tr + 1 : m.tr - 1;
      captured = next.board[capR][m.tc];
      next.board[capR][m.tc] = null;
    }
    if (m.castle === "k") {
      next.board[m.tr][7] = null;
      next.board[m.tr][5] = piece("r", p.c);
    }
    if (m.castle === "q") {
      next.board[m.tr][0] = null;
      next.board[m.tr][3] = piece("r", p.c);
    }
    const placed = m.promo ? piece(m.promo, p.c) : p;
    next.board[m.tr][m.tc] = placed;
    if (p.t === "k") {
      next.castle[p.c].k = false;
      next.castle[p.c].q = false;
    }
    if (p.t === "r") {
      if (m.fr === (p.c === "w" ? 7 : 0) && m.fc === 0) next.castle[p.c].q = false;
      if (m.fr === (p.c === "w" ? 7 : 0) && m.fc === 7) next.castle[p.c].k = false;
    }
    if (target && target.t === "r") {
      const back = target.c === "w" ? 7 : 0;
      if (m.tr === back && m.tc === 0) next.castle[target.c].q = false;
      if (m.tr === back && m.tc === 7) next.castle[target.c].k = false;
    }
    if (p.t === "p" && Math.abs(m.tr - m.fr) === 2) {
      next.ep = { r: (m.fr + m.tr) / 2, c: m.fc };
    } else next.ep = null;
    next.halfmove = p.t === "p" || captured ? 0 : next.halfmove + 1;
    if (p.c === "b") next.fullmove += 1;
    next.turn = p.c === "w" ? "b" : "w";
    return next;
  }

  function legalMoves(s) {
    const color = s.turn;
    return pseudoMoves(s, color).filter((m) => !inCheck(applyMove(s, m), color));
  }

  const PST = {
    p: [
      0,0,0,0,0,0,0,0,
      50,50,50,50,50,50,50,50,
      10,10,20,30,30,20,10,10,
      5,5,10,25,25,10,5,5,
      0,0,0,20,20,0,0,0,
      5,-5,-10,0,0,-10,-5,5,
      5,10,10,-20,-20,10,10,5,
      0,0,0,0,0,0,0,0,
    ],
    n: [
      -50,-40,-30,-30,-30,-30,-40,-50,
      -40,-20,0,0,0,0,-20,-40,
      -30,0,10,15,15,10,0,-30,
      -30,5,15,20,20,15,5,-30,
      -30,0,15,20,20,15,0,-30,
      -30,5,10,15,15,10,5,-30,
      -40,-20,0,5,5,0,-20,-40,
      -50,-40,-30,-30,-30,-30,-40,-50,
    ],
    b: [
      -20,-10,-10,-10,-10,-10,-10,-20,
      -10,0,0,0,0,0,0,-10,
      -10,0,5,10,10,5,0,-10,
      -10,5,5,10,10,5,5,-10,
      -10,0,10,10,10,10,0,-10,
      -10,10,10,10,10,10,10,-10,
      -10,5,0,0,0,0,5,-10,
      -20,-10,-10,-10,-10,-10,-10,-20,
    ],
    r: [
      0,0,0,0,0,0,0,0,
      5,10,10,10,10,10,10,5,
      -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5,
      0,0,0,5,5,0,0,0,
    ],
    q: [
      -20,-10,-10,-5,-5,-10,-10,-20,
      -10,0,0,0,0,0,0,-10,
      -10,0,5,5,5,5,0,-10,
      -5,0,5,5,5,5,0,-5,
      0,0,5,5,5,5,0,-5,
      -10,5,5,5,5,5,0,-10,
      -10,0,5,0,0,0,0,-10,
      -20,-10,-10,-5,-5,-10,-10,-20,
    ],
    k: [
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20,
      -10,-20,-20,-20,-20,-20,-20,-10,
      20,20,0,0,0,0,20,20,
      20,30,10,0,0,10,30,20,
    ],
  };

  function pst(t, c, r, col) {
    const table = PST[t];
    if (!table) return 0;
    const idx = c === "w" ? r * 8 + col : (7 - r) * 8 + col;
    return table[idx];
  }

  function evaluate(s) {
    let score = 0;
    let whiteMen = 0, blackMen = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = s.board[r][c];
        if (!p) continue;
        if (p.c === "w") whiteMen += 1; else blackMen += 1;
        const v = VALUE[p.t] + pst(p.t, p.c, r, c);
        score += p.c === "w" ? v : -v;
      }
    }
    if (whiteMen <= 1 && blackMen <= 1) return 0;
    return score;
  }

  function statusOf(s) {
    const moves = legalMoves(s);
    const check = inCheck(s, s.turn);
    if (moves.length === 0) {
      if (check) return { end: true, kind: "mate", winner: s.turn === "w" ? "b" : "w", moves, check };
      return { end: true, kind: "stalemate", winner: null, moves, check };
    }
    if (s.halfmove >= 100) return { end: true, kind: "fifty", winner: null, moves, check };
    let whiteMat = 0, blackMat = 0, whiteMinor = 0, blackMinor = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = s.board[r][c];
        if (!p || p.t === "k") continue;
        if (p.t === "p" || p.t === "q" || p.t === "r") {
          if (p.c === "w") whiteMat += 2; else blackMat += 2;
        } else {
          if (p.c === "w") { whiteMat += 1; whiteMinor += 1; }
          else { blackMat += 1; blackMinor += 1; }
        }
      }
    }
    if (whiteMat === 0 && blackMat === 0) return { end: true, kind: "material", winner: null, moves, check };
    if ((whiteMat === 0 && blackMat === 1 && blackMinor === 1) || (blackMat === 0 && whiteMat === 1 && whiteMinor === 1)) {
      return { end: true, kind: "material", winner: null, moves, check };
    }
    return { end: false, kind: check ? "check" : "ok", winner: null, moves, check };
  }

  function search(s, depth, alpha, beta) {
    if (depth === 0) return evaluate(s);
    const st = statusOf(s);
    if (st.end) {
      if (st.kind === "mate") return st.winner === "w" ? 20000 + depth : -20000 - depth;
      return 0;
    }
    const maxing = s.turn === "w";
    let best = maxing ? -Infinity : Infinity;
    const moves = st.moves.slice().sort((a, b) => {
      const ca = s.board[a.tr][a.tc] ? 1 : 0;
      const cb = s.board[b.tr][b.tc] ? 1 : 0;
      return cb - ca;
    });
    for (const m of moves) {
      const val = search(applyMove(s, m), depth - 1, alpha, beta);
      if (maxing) {
        if (val > best) best = val;
        if (best > alpha) alpha = best;
      } else {
        if (val < best) best = val;
        if (best < beta) beta = best;
      }
      if (beta <= alpha) break;
    }
    return best;
  }

  function pickEngineMove(s) {
    const moves = legalMoves(s);
    if (moves.length === 0) return null;
    let best = [];
    let bestVal = s.turn === "w" ? -Infinity : Infinity;
    for (const m of moves) {
      const val = search(applyMove(s, m), 1, -Infinity, Infinity);
      if (best.length === 0) {
        best = [m];
        bestVal = val;
      } else if (s.turn === "w" ? val > bestVal + 8 : val < bestVal - 8) {
        best = [m];
        bestVal = val;
      } else if (Math.abs(val - bestVal) <= 8) {
        best.push(m);
      }
    }
    return best[Math.floor(Math.random() * best.length)];
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const els = { app: typeof document !== "undefined" ? document.getElementById("app") : null };
  let ui = null;

  function newGame() {
    ui = {
      view: "setup",
      mode: "duo",
      game: startState(),
      selected: null,
      promo: null,
      last: null,
      status: statusOf(startState()),
      endedBy: null,
    };
    render();
  }

  function sideName(c) { return c === "w" ? "白方" : "黑方"; }

  function statusText() {
    let line = "轮到" + sideName(ui.game.turn);
    if (ui.status.check) line += " 将军";
    return line;
  }

  function endTitle() {
    if (ui.endedBy === "resign") {
      return ui.game.turn === "w" ? "白方认输。黑方赢了。" : "黑方认输。白方赢了。";
    }
    const st = ui.status;
    if (st.kind === "mate") return "将死。" + sideName(st.winner) + "赢了。";
    return "和棋。";
  }

  function endComment() {
    if (ui.endedBy === "resign") return "这一盘结束了。";
    if (ui.status.kind === "mate") return "这一盘下完了。";
    return "这一盘和了。";
  }

  function playAgain() {
    const mode = ui.mode;
    ui.mode = mode;
    ui.game = startState();
    ui.selected = null;
    ui.promo = null;
    ui.last = null;
    ui.endedBy = null;
    ui.status = statusOf(ui.game);
    ui.view = "play";
    render();
  }

  function playMove(m) {
    ui.game = applyMove(ui.game, m);
    ui.last = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc };
    ui.selected = null;
    ui.promo = null;
    ui.status = statusOf(ui.game);
    render();
    if (!ui.status.end && ui.mode === "solo" && ui.game.turn === "b") {
      window.setTimeout(() => {
        const choice = pickEngineMove(ui.game);
        if (choice) playMove(choice);
      }, 280);
    }
  }

  function onSquare(r, c) {
    if (ui.status.end || ui.endedBy) return;
    if (ui.mode === "solo" && ui.game.turn === "b") return;
    if (ui.promo) return;
    const moves = ui.status.moves;
    if (ui.selected) {
      const options = moves.filter((m) => m.fr === ui.selected.r && m.fc === ui.selected.c && m.tr === r && m.tc === c);
      if (options.length > 1) {
        ui.promo = { r, c, options };
        render();
        return;
      }
      if (options.length === 1) {
        playMove(options[0]);
        return;
      }
    }
    const p = ui.game.board[r][c];
    if (p && p.c === ui.game.turn) {
      ui.selected = { r, c };
      render();
    } else if (ui.selected) {
      ui.selected = null;
      render();
    }
  }

  function renderSetup() {
    els.app.innerHTML =
      '<section id="setup">' +
      '<p class="lead">' +
      (ui.mode === "solo"
        ? "你执白。黑方由本地规则来走，不会连到网上。规则同样是标准的。"
        : "同一部手机轮流走。按国际象棋的标准规则，包括王车易位、吃过路兵和升变。") +
      "</p>" +
      '<div class="modes" role="group" aria-label="玩法">' +
      '<button type="button" class="mode-btn" data-mode="duo" aria-pressed="' + (ui.mode === "duo" ? "true" : "false") + '">两个人</button>' +
      '<button type="button" class="mode-btn" data-mode="solo" aria-pressed="' + (ui.mode === "solo" ? "true" : "false") + '">一个人</button>' +
      "</div>" +
      '<div class="center-actions"><button type="button" class="btn-primary" id="btn-start">开始</button></div>' +
      "</section>";
    els.app.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.mode = btn.getAttribute("data-mode");
        render();
      });
    });
    els.app.querySelector("#btn-start").addEventListener("click", () => {
      ui.game = startState();
      ui.selected = null;
      ui.promo = null;
      ui.last = null;
      ui.endedBy = null;
      ui.status = statusOf(ui.game);
      ui.view = "play";
      render();
    });
  }

  function squareKey(r, c) { return r + "-" + c; }

  function renderBoard() {
    const flip = ui.mode === "duo" && ui.game.turn === "b";
    const legal = {};
    if (ui.selected) {
      ui.status.moves.forEach((m) => {
        if (m.fr === ui.selected.r && m.fc === ui.selected.c) legal[squareKey(m.tr, m.tc)] = true;
      });
    }
    const rows = [];
    const orderR = [];
    for (let i = 0; i < 8; i++) orderR.push(flip ? 7 - i : i);
    for (const r of orderR) {
      for (let i = 0; i < 8; i++) {
        const c = flip ? 7 - i : i;
        const p = ui.game.board[r][c];
        const light = (r + c) % 2 === 1 ? "dark" : "light";
        let cls = "sq " + light;
        if (ui.selected && ui.selected.r === r && ui.selected.c === c) cls += " sel";
        if (ui.last && ((ui.last.fr === r && ui.last.fc === c) || (ui.last.tr === r && ui.last.tc === c))) cls += " last";
        if (legal[squareKey(r, c)]) cls += p ? " legal has-piece" : " legal";
        if (p && p.t === "k" && p.c === ui.game.turn && ui.status.check) cls += " check";
        const label = p ? ((p.c === "w" ? "白" : "黑") + (p.t === "q" ? "后" : p.t)) : "空格";
        rows.push(
          '<button type="button" class="' + cls + '" data-r="' + r + '" data-c="' + c + '" aria-label="' +
          label + '">' +
          (p ? pieceMarkup(p) : "") +
          "</button>"
        );
      }
    }
    const over = ui.status.end || ui.endedBy;
    let promo = "";
    if (ui.promo) {
      const labels = { q: "后", r: "车", b: "象", n: "马" };
      promo =
        '<div class="promo">' +
        '<p class="lead">兵走到底了，请选择升变。</p>' +
        ui.promo.options
          .map((m) => '<button type="button" class="btn-primary promo-btn" data-promo="' + m.promo + '">' + labels[m.promo] + "</button>")
          .join("") +
        "</div>";
    }
    let endCard = "";
    if (over) {
      endCard =
        '<div class="result-card" style="margin-top:18px">' +
        "<h2>" + escapeHtml(endTitle()) + "</h2>" +
        '<p class="comment">' + escapeHtml(endComment()) + "</p>" +
        '<div class="center-actions">' +
        '<button type="button" class="btn-text" id="btn-again">再来一局</button>' +
        '<a class="btn-text" href="index.html">回首页</a>' +
        "</div></div>";
    }
    els.app.innerHTML =
      '<section id="play">' +
      '<p class="status" id="chess-status">' + escapeHtml(over ? endTitle() : statusText()) + "</p>" +
      '<div class="chess-board" role="grid" aria-label="棋盘">' + rows.join("") + "</div>" +
      promo +
      (over
        ? endCard
        : '<div class="center-actions">' +
          '<button type="button" class="btn-text" id="btn-resign">认输</button>' +
          '<button type="button" class="btn-text" id="btn-again">再来一局</button>' +
          '<a class="btn-text" href="index.html">回首页</a>' +
          "</div>") +
      "</section>";
    els.app.querySelectorAll(".sq").forEach((btn) => {
      btn.addEventListener("click", () => onSquare(Number(btn.getAttribute("data-r")), Number(btn.getAttribute("data-c"))));
    });
    els.app.querySelectorAll("[data-promo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pr = btn.getAttribute("data-promo");
        const m = ui.promo.options.find((x) => x.promo === pr);
        if (m) playMove(m);
      });
    });
    const resign = els.app.querySelector("#btn-resign");
    if (resign) {
      resign.addEventListener("click", () => {
        ui.endedBy = "resign";
        render();
      });
    }
    const again = els.app.querySelector("#btn-again");
    if (again) again.addEventListener("click", playAgain);
  }

  function render() {
    if (ui.view === "setup") return renderSetup();
    return renderBoard();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      startState, legalMoves, applyMove, statusOf, inCheck, pickEngineMove, evaluate,
    };
  }
  if (els.app) newGame();
})();

/* One-suit Spider. Eight copies of each rank, ten columns.
   Build down. A face-up king-to-ace run leaves the table.
   No timer. Progress uses the existing solitaire book and campaign. */
(function () {
  'use strict';
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var board = document.getElementById('s-board');
  var status = document.getElementById('s-status');
  var score = document.getElementById('s-score');
  if (!board) return;

  var cols = [];
  var stock = [];
  var hist = [];
  var runs = 0;
  var won = false;
  var pick = null;

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }
  function freshDeck() {
    var d = [];
    for (var n = 0; n < 8; n++) {
      for (var r = 1; r <= 13; r++) d.push({ r: r, up: false, id: n + '-' + r + '-' + d.length });
    }
    return shuffle(d);
  }
  function snap() {
    hist.push(JSON.stringify({ cols: cols, stock: stock, runs: runs, won: won }));
    if (hist.length > 40) hist.shift();
  }
  function runFrom(col, index) {
    var pile = cols[col];
    if (index < 0 || index >= pile.length || !pile[index].up) return false;
    for (var i = index; i < pile.length - 1; i++) {
      if (!pile[i + 1].up || pile[i].r !== pile[i + 1].r + 1) return false;
    }
    return true;
  }
  function liftRuns() {
    cols.forEach(function (pile) {
      if (pile.length < 13) return;
      var tail = pile.slice(pile.length - 13);
      var ok = tail[0].r === 13 && tail.every(function (card, i) { return card.up && card.r === 13 - i; });
      if (!ok) return;
      pile.splice(pile.length - 13, 13);
      runs += 1;
      if (pile.length) pile[pile.length - 1].up = true;
    });
    if (runs >= 8 && !won) {
      won = true;
      if (window.PSBook) PSBook.win('spider', runs);
      if (window.PSClear) PSClear('spider', runs * 50);
    }
  }
  function paint(msg) {
    board.innerHTML = '';
    cols.forEach(function (pile, col) {
      var wrap = document.createElement('div');
      wrap.className = 'scol';
      if (!pile.length) {
        var empty = document.createElement('button');
        empty.type = 'button';
        empty.className = 'k-slot';
        empty.textContent = 'Empty';
        empty.setAttribute('aria-label', 'Empty column ' + (col + 1));
        empty.onclick = function () { dropOn(col); };
        wrap.appendChild(empty);
      }
      pile.forEach(function (card, index) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'k-slot' + (card.up ? '' : ' back');
        b.textContent = card.up ? RANKS[card.r - 1] : '';
        b.setAttribute('aria-label', card.up ? RANKS[card.r - 1] + ' of spades, column ' + (col + 1) : 'Face-down card, column ' + (col + 1));
        if (pick && pick.col === col && index >= pick.index) b.classList.add('picked');
        b.onclick = function () { tap(col, index); };
        wrap.appendChild(b);
      });
      board.appendChild(wrap);
    });
    if (score) score.textContent = 'Runs ' + runs + ' of 8';
    if (status) status.textContent = won ? 'Spider clear. You rose.' : (msg || '');
  }
  function tap(col, index) {
    if (won) return;
    if (pick && pick.col !== col) { dropOn(col); return; }
    if (!runFrom(col, index)) {
      paint('That run is blocked. Choose a face-up descending run.');
      return;
    }
    if (pick && pick.col === col && pick.index === index) { pick = null; paint('Unpicked.'); return; }
    pick = { col: col, index: index };
    paint('Run picked. Tap a column that is one rank higher, or an empty column.');
  }
  function dropOn(col) {
    if (!pick || won) return;
    var moving = cols[pick.col].slice(pick.index);
    var dest = cols[col];
    var head = moving[0].r;
    if (dest.length && dest[dest.length - 1].r !== head + 1) {
      paint('Place it on a card one rank higher, or on an empty column.');
      return;
    }
    snap();
    cols[pick.col] = cols[pick.col].slice(0, pick.index);
    if (cols[pick.col].length) cols[pick.col][cols[pick.col].length - 1].up = true;
    cols[col] = dest.concat(moving);
    pick = null;
    liftRuns();
    paint(won ? 'Spider clear. You rose.' : 'Moved.');
  }
  function dealStock() {
    if (won) return;
    if (cols.some(function (pile) { return !pile.length; })) {
      paint('Fill every empty column before dealing.');
      return;
    }
    if (stock.length < 10) { paint('No cards left to deal.'); return; }
    snap();
    cols.forEach(function (pile) {
      var card = stock.pop();
      card.up = true;
      pile.push(card);
    });
    pick = null;
    liftRuns();
    paint('Dealt one card to every column.');
  }
  function deal() {
    if (window.PSSolSession) PSSolSession();
    if (window.PSBook) PSBook.start('spider');
    var deck = freshDeck();
    cols = [];
    for (var c = 0; c < 10; c++) cols.push([]);
    var n = 0;
    for (var i = 0; i < 54; i++) {
      var card = deck[n++];
      card.up = false;
      cols[i % 10].push(card);
    }
    cols.forEach(function (pile) { if (pile.length) pile[pile.length - 1].up = true; });
    stock = deck.slice(n);
    hist = [];
    runs = 0;
    won = false;
    pick = null;
    paint('Build down in spades. A king-to-ace run leaves.');
  }
  function undo() {
    var raw = hist.pop();
    if (!raw) return;
    var o = JSON.parse(raw);
    cols = o.cols; stock = o.stock; runs = o.runs; won = o.won; pick = null;
    paint('Undone.');
  }
  var dealBtn = document.getElementById('s-deal');
  var undoBtn = document.getElementById('s-undo');
  var stockBtn = document.getElementById('s-stock');
  if (dealBtn) dealBtn.addEventListener('click', deal);
  if (undoBtn) undoBtn.addEventListener('click', undo);
  if (stockBtn) stockBtn.addEventListener('click', dealStock);
  window.PSSpider = { deal: deal, dealt: function () { return cols.length > 0 && cols.some(function (p) { return p.length; }); } };
})();

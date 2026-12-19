/* Pleading Sanity — shared level paths for the brain games.
   New saves use ps-campaign-v1-<id>. Existing keys (cosmicFocus, numberNebula,
   patternGalaxy, memoryOcean, rhythmResonance, ps-sol-wins, ps-poker-levels,
   ps-poker-bank, ps-sol-book) are left in place.
   Migration: if a puzzle already stored {lvl}, the first open copies that
   number into this key, capped at the campaign length, and never writes a
   lower lvl back. Solitaire wins and Night Table pot-levels are NOT copied
   across, because they were not world levels. */
(function (root) {
  'use strict';

  var CHARACTERS = {
    ollie: { id: 'ollie', name: 'Ollie the Owl', line: 'One step at a time.' },
    zara: { id: 'zara', name: 'Zara the Squirrel', line: 'Look closely. The next piece is there.' },
    bruno: { id: 'bruno', name: 'Bruno the Bulldog', line: 'Steady paws. No rush.' },
    blinky: { id: 'blinky', name: 'Blinky the Robot', line: 'Count it once, then trust it.' },
    max: { id: 'max', name: 'Max', line: 'Try the beat, then try it again.' },
    mia: { id: 'mia', name: 'Mia', line: 'The deep is quiet. Take your time.' },
    nova: { id: 'nova', name: 'Nova the Space Cat', line: 'The next star is enough.' },
    pip: { id: 'pip', name: 'Pip the Red Panda', line: 'A small win still counts.' }
  };

  function portrait(id) {
    return '/assets/games/characters/' + id + '-128.webp';
  }

  function guide(id) {
    var c = CHARACTERS[id] || CHARACTERS.ollie;
    return { id: c.id, name: c.name, line: c.line, portrait: portrait(c.id) };
  }

  function world(base) {
    var g = guide(base.guide);
    return {
      id: base.id,
      name: base.name,
      guide: g.id,
      guideName: g.name,
      line: base.line || g.line,
      portrait: g.portrait,
      art: base.art || '',
      accent: base.accent || '#e879f9',
      from: base.from || 0,
      to: base.to || 0
    };
  }

  function chunk(worlds, per, n) {
    var i = Math.min(worlds.length - 1, Math.max(0, Math.floor((n - 1) / per)));
    return worlds[i];
  }

  function take(list, count, shift) {
    var out = [];
    var i;
    for (i = 0; i < count; i += 1) out.push(list[(i + shift) % list.length]);
    return out;
  }

  var FOCUS_WORLDS = [
    world({ id: 'aurora', name: 'Aurora Still', guide: 'ollie', art: '/assets/games/worlds/aurora-lakes-v2.webp', accent: '#e879f9' }),
    world({ id: 'forest', name: 'Forest Paths', guide: 'zara', art: '/assets/games/worlds/forest-tavern-v2.webp', accent: '#a855f7' }),
    world({ id: 'ocean', name: 'Ocean Echo', guide: 'mia', accent: '#c084fc' }),
    world({ id: 'nebula', name: 'Nebula Drift', guide: 'nova', accent: '#e8eef7' }),
    world({ id: 'summit', name: 'Silver Summit', guide: 'blinky', accent: '#e879f9' })
  ];

  var NEBULA_WORLDS = [
    world({ id: 'count', name: 'Counting Stars', guide: 'blinky', accent: '#e879f9' }),
    world({ id: 'take', name: 'Gentle Takeaway', guide: 'ollie', accent: '#c084fc' }),
    world({ id: 'times', name: 'Times Tables', guide: 'mia', accent: '#a855f7' }),
    world({ id: 'hunt', name: 'Pattern Hunt', guide: 'zara', accent: '#e8eef7' }),
    world({ id: 'rules', name: 'Rule Lights', guide: 'nova', accent: '#e879f9' })
  ];

  var PATTERN_WORLDS = [
    world({ id: 'spiral', name: 'Spiral Arm', guide: 'zara', accent: '#e879f9' }),
    world({ id: 'ring', name: 'Ring World', guide: 'ollie', accent: '#c084fc' }),
    world({ id: 'cluster', name: 'Quiet Cluster', guide: 'pip', accent: '#a855f7' }),
    world({ id: 'field', name: 'Deep Field', guide: 'nova', accent: '#e8eef7' }),
    world({ id: 'edge', name: 'Galaxy Edge', guide: 'blinky', accent: '#e879f9' })
  ];

  var OCEAN_WORLDS = [
    world({ id: 'shallows', name: 'Shallows', guide: 'mia', accent: '#c084fc' }),
    world({ id: 'reef', name: 'Reef', guide: 'pip', accent: '#e879f9' }),
    world({ id: 'deep', name: 'Deep Water', guide: 'ollie', accent: '#c084fc' }),
    world({ id: 'abyss', name: 'Abyss', guide: 'bruno', accent: '#e8eef7' }),
    world({ id: 'trench', name: 'Trench', guide: 'nova', accent: '#a855f7' })
  ];

  var RHYTHM_WORLDS = [
    world({ id: 'waves', name: 'Calm Waves', guide: 'max', accent: '#c084fc' }),
    world({ id: 'harbour', name: 'Harbour Lights', guide: 'mia', accent: '#e879f9' }),
    world({ id: 'current', name: 'Night Current', guide: 'ollie', accent: '#e8eef7' }),
    world({ id: 'silver', name: 'Silver Beat', guide: 'blinky', accent: '#a855f7' }),
    world({ id: 'chime', name: 'Summit Chime', guide: 'nova', accent: '#e879f9' })
  ];

  var SHED_WORLDS = [
    world({ id: 'tavern', name: 'Tavern Table', guide: 'pip', art: '/assets/games/worlds/forest-tavern-v2.webp', accent: '#a855f7' }),
    world({ id: 'lakes', name: 'Lake Table', guide: 'ollie', art: '/assets/games/worlds/aurora-lakes-v2.webp', accent: '#e879f9' }),
    world({ id: 'nebula', name: 'Nebula Table', guide: 'zara', accent: '#c084fc' }),
    world({ id: 'summit', name: 'Summit Table', guide: 'blinky', accent: '#e8eef7' })
  ];

  var NIGHT_WORLDS = [
    world({ id: 'forest', name: 'Forest Table', guide: 'ollie', art: '/assets/games/worlds/forest-tavern-v2.webp', accent: '#a855f7' }),
    world({ id: 'ocean', name: 'Ocean Dome', guide: 'mia', accent: '#c084fc' }),
    world({ id: 'moon', name: 'Moon Base', guide: 'nova', accent: '#e8eef7' }),
    world({ id: 'asteroid', name: 'Asteroid Lounge', guide: 'blinky', accent: '#e879f9' }),
    world({ id: 'solar', name: 'Solar Empire', guide: 'bruno', accent: '#a855f7' })
  ];

  var CONNECT_WORLDS = [
    world({ id: 'lantern-sky', name: 'Lantern Sky', guide: 'nova', art: '/assets/games/worlds/aurora-lakes-v2.webp', accent: '#e879f9' }),
    world({ id: 'high-sky', name: 'High Sky', guide: 'ollie', accent: '#c084fc' })
  ];

  var TRUTH_WORLDS = [
    world({ id: 'everyday', name: 'Everyday Facts', guide: 'ollie', accent: '#e879f9' }),
    world({ id: 'money', name: 'Money Myths', guide: 'blinky', accent: '#a855f7' }),
    world({ id: 'internet', name: 'Internet Myths', guide: 'max', accent: '#c084fc' }),
    world({ id: 'food', name: 'Food Myths', guide: 'zara', accent: '#e879f9' }),
    world({ id: 'sleep', name: 'Sleep Myths', guide: 'mia', accent: '#e8eef7' }),
    world({ id: 'mind', name: 'Mind Myths', guide: 'bruno', accent: '#a855f7' })
  ];

  var SOL_WORLDS = [
    world({ id: 'aurora', name: 'Aurora Lakes', guide: 'ollie', art: '/assets/games/worlds/aurora-lakes-v2.webp', accent: '#e879f9', from: 1, to: 12 }),
    world({ id: 'woods', name: 'Whispering Woods', guide: 'zara', art: '/assets/games/worlds/forest-tavern-v2.webp', accent: '#a855f7', from: 13, to: 25 }),
    world({ id: 'shores', name: 'Crystal Shores', guide: 'mia', accent: '#c084fc', from: 26, to: 40 }),
    world({ id: 'starlight', name: 'Starlight Peaks', guide: 'bruno', accent: '#e8eef7', from: 41, to: 55 }),
    world({ id: 'sanctuary', name: 'Eternal Sanctuary', guide: 'nova', accent: '#e879f9', from: 56, to: 70 })
  ];

  var SOL_MODES = [
    { id: 'peaks', name: 'Three peaks' },
    { id: 'klondike', name: 'Klondike' },
    { id: 'freecell', name: 'FreeCell' },
    { id: 'pyramid', name: 'Pyramid' },
    { id: 'spider', name: 'Spider' }
  ];

  var OCEAN_POOLS = {
    shallows: [
      { id: 'shell', label: 'Shell' }, { id: 'pebble', label: 'Pebble' }, { id: 'tide', label: 'Tide' },
      { id: 'gull', label: 'Gull' }, { id: 'foam', label: 'Foam' }, { id: 'sand', label: 'Sand' },
      { id: 'cove', label: 'Cove' }, { id: 'kelp', label: 'Kelp' }
    ],
    reef: [
      { id: 'coral', label: 'Coral' }, { id: 'crab', label: 'Crab' }, { id: 'ray', label: 'Ray' },
      { id: 'anemone', label: 'Anemone' }, { id: 'urchin', label: 'Urchin' }, { id: 'reef', label: 'Reef' },
      { id: 'clam', label: 'Clam' }, { id: 'current', label: 'Current' }
    ],
    deep: [
      { id: 'whale', label: 'Whale' }, { id: 'squid', label: 'Squid' }, { id: 'lanternfish', label: 'Lanternfish' },
      { id: 'drift', label: 'Drift' }, { id: 'trench-light', label: 'Glow' }, { id: 'pearl', label: 'Pearl' },
      { id: 'anchor', label: 'Anchor' }, { id: 'bell', label: 'Bell' }, { id: 'map', label: 'Map' },
      { id: 'compass', label: 'Compass' }
    ],
    abyss: [
      { id: 'silence', label: 'Silence' }, { id: 'pressure', label: 'Depth' }, { id: 'vent', label: 'Vent' },
      { id: 'shadow', label: 'Shadow' }, { id: 'spark', label: 'Spark' }, { id: 'ridge', label: 'Ridge' },
      { id: 'basin', label: 'Basin' }, { id: 'echo', label: 'Echo' }, { id: 'night', label: 'Night' },
      { id: 'silver', label: 'Silver' }
    ],
    trench: [
      { id: 'ollie', label: 'Ollie', img: portrait('ollie') },
      { id: 'zara', label: 'Zara', img: portrait('zara') },
      { id: 'bruno', label: 'Bruno', img: portrait('bruno') },
      { id: 'blinky', label: 'Blinky', img: portrait('blinky') },
      { id: 'max', label: 'Max', img: portrait('max') },
      { id: 'mia', label: 'Mia', img: portrait('mia') },
      { id: 'nova', label: 'Nova', img: portrait('nova') },
      { id: 'pip', label: 'Pip', img: portrait('pip') },
      { id: 'shell', label: 'Shell' }, { id: 'tide', label: 'Tide' },
      { id: 'lantern', label: 'Lantern' }, { id: 'pearl', label: 'Pearl' }
    ]
  };

  var OCEAN_PAIRS = { shallows: 4, reef: 6, deep: 8, abyss: 10, trench: 12 };

  function K(cat, text, why) { return [cat, text, why]; }

  var TRUTH_PACKS = {
    everyday: [
      K('known', 'A calendar week has seven days.', 'Calendars agree on this. It is a checkable convention, not a personal view.'),
      K('known', 'The Earth orbits the Sun.', 'This is supported by observation and can be checked independently.'),
      K('experience', 'A walk outside clears my head more than sitting still does.', 'The word "my" makes this one person\'s report.'),
      K('experience', 'Writing a short list in the morning makes my day feel smaller.', 'That is how a habit feels to the person describing it.'),
      K('thought', 'Could a two-minute pause before a hard conversation change how it goes?', 'This is a question. It is not claiming the answer is already proved.'),
      K('thought', 'Maybe people listen better when a room is quiet first.', 'A hypothesis about attention. It could be tried, not assumed.'),
      K('belief', 'Everyone deserves a second chance.', 'A moral belief about how people should be treated.'),
      K('belief', 'Kindness is never wasted.', 'A value. One experiment cannot settle it.'),
      K('unknown', 'We do not know whether life exists anywhere else.', 'No confirmed discovery has settled this.'),
      K('unknown', 'We do not know what tomorrow\'s weather will do to one particular picnic.', 'A local future is not fully knowable in advance.')
    ],
    money: [
      K('known', 'A UK pound is divided into 100 pence.', 'This is the public definition of the currency.'),
      K('known', 'A receipt is a record of a payment that already happened.', 'It describes a past transaction. It is not a promise about the future.'),
      K('experience', 'Checking my balance before I spend makes me feel steadier.', 'One person\'s experience of looking, not a rule for every budget.'),
      K('experience', 'An unexpected bill knocked my confidence more than the amount itself.', 'That is a report of a feeling, not a fact about all bills.'),
      K('thought', 'Could a weekly money check-in make spending feel less sudden?', 'An idea worth trying. It is not proof that it works for everyone.'),
      K('thought', 'What if shops showed the full price before the last step of paying?', 'A design question, not a claim about what every shop already does.'),
      K('belief', 'People deserve clear information before they agree to pay.', 'A fairness value. The moral claim is separate from any one price.'),
      K('belief', 'Being short of money is not a measure of a person\'s worth.', 'A belief about dignity, not a sum you can calculate.'),
      K('unknown', 'We do not know how one household will feel about the same bill as another.', 'Feelings and circumstances differ, and they are not fully predictable.'),
      K('unknown', 'We do not know which unexpected cost will arrive for a particular person next year.', 'The future of one life is not a settled account.')
    ],
    internet: [
      K('known', 'A web address can be checked in the browser bar before you trust a page.', 'The address is visible information. Reading it is a check, not a guess.'),
      K('known', 'A screenshot can be edited, so a picture of a post is weaker evidence than the post itself.', 'Images can be changed. The original page is the stronger check.'),
      K('experience', 'I feel rushed when a page tells me an offer ends in the next minute.', 'That describes one person\'s feeling about a countdown.'),
      K('experience', 'Turning off notifications after dark helped me sleep.', 'A personal observation. Someone else may not notice a change.'),
      K('thought', 'Could slower feeds help people notice fewer, kinder posts?', 'An open idea about design. Evidence would be needed to know how much it helps.'),
      K('thought', 'What if a platform had to show where an answer came from before we trusted it?', 'A design thought, not a fact about every platform today.'),
      K('belief', 'People should be allowed to decide what is done with their own posts.', 'A value about consent and dignity.'),
      K('belief', 'Being popular online is not the same as being right.', 'A judgement about reputation and truth.'),
      K('unknown', 'We do not know how a stranger on the internet is actually feeling.', 'A profile cannot show a whole inner life.'),
      K('unknown', 'We do not know whether a brand-new account will turn out to be kind or careless.', 'Past public posts can inform a guess. They do not settle a person\'s future.')
    ],
    food: [
      K('known', 'Washing hands before preparing food reduces the chance of spreading germs.', 'This is standard food-hygiene guidance from public health bodies.'),
      K('known', 'Drinking water is part of ordinary daily life, and people\'s needs differ.', 'Water matters. The exact amount is not the same for every body, so this stays general.'),
      K('experience', 'Cooking a simple meal makes me feel more at home than ordering in.', 'One person\'s experience of cooking.'),
      K('experience', 'Eating late leaves me more restless than eating earlier.', 'A personal pattern. It is not a rule for every stomach.'),
      K('thought', 'Could planning three easy meals make a hard week feel lighter?', 'A practical idea to try, not a proved plan for everyone.'),
      K('thought', 'Maybe sharing a meal is as much about company as about the food.', 'A thought about connection. People will differ.'),
      K('belief', 'Nobody should be shamed for what they can afford to eat.', 'A moral stance about dignity.'),
      K('belief', 'Food can be care, not a test you pass or fail.', 'A value. It refuses to turn eating into a score.'),
      K('unknown', 'We do not know how a particular dish will taste to someone who has never tried it.', 'Taste is personal until that person tries it.'),
      K('unknown', 'We do not know every reason one person feels hungry and another does not at the same hour.', 'Bodies and days differ in ways a single rule cannot capture.')
    ],
    sleep: [
      K('known', 'Public health guidance often suggests around seven to nine hours of sleep for many adults, and the fitting amount varies.', 'This is widely published guidance, with the explicit limit that people differ.'),
      K('known', 'Caffeine can affect sleep, especially later in the day, and sensitivity varies.', 'Research supports an effect. It does not say every cup lands the same way.'),
      K('experience', 'A dimmer room helps me settle more than a bright screen does.', 'One person\'s evening. Yours may differ.'),
      K('experience', 'When I stopped scrolling in bed, mornings felt less heavy.', 'A personal before-and-after, not a promise for every phone.'),
      K('thought', 'Could a repeating bedtime, even a gentle one, make nights feel safer?', 'A hypothesis about routine. It is worth trying, not demanding.'),
      K('thought', 'What if rest counted even when sleep itself was patchy?', 'A kinder framing. It is an idea, not a measurement of anyone\'s health.'),
      K('belief', 'Rest is allowed. Tiredness is not a moral failure.', 'A value about being human.'),
      K('belief', 'No one owes the morning a perfect night.', 'A belief that refuses shame.'),
      K('unknown', 'We do not know exactly why one person dreams a particular dream on a particular night.', 'Dreams are studied. A single night\'s picture is not fully explained.'),
      K('unknown', 'We do not know how tonight will go for a person who is already doing their best.', 'A night cannot be scored in advance.')
    ],
    mind: [
      K('known', 'Feelings can change across a day without a person being broken.', 'Changeable mood is ordinary human experience, not a verdict.'),
      K('known', 'Asking for help is a real action, and it does not require having the perfect words.', 'This describes what asking is. It does not rank how brave someone is.'),
      K('experience', 'Naming what I feel, even roughly, makes it less loud.', 'One person\'s experience of naming. It may not land the same for you.'),
      K('experience', 'A quiet room with one trusted person feels safer to me than a crowded one.', 'A lived preference, not a rule about crowds.'),
      K('thought', 'Could a game teach careful thinking without feeling like a test?', 'The hope behind this house. Still a thought, not a proof.'),
      K('thought', 'Maybe noticing a thought is different from having to obey it.', 'An idea used in a lot of gentle practice. Here it stays a thought you can try.'),
      K('belief', 'Your worth is not measured by how productive you are.', 'A belief about human value.'),
      K('belief', 'Healing does not have to look the same for everyone.', 'A value about individual paths. This game does not score healing.'),
      K('unknown', 'We do not have a complete explanation for why subjective experience exists.', 'Consciousness is studied. A final account is not settled.'),
      K('unknown', 'We do not know every reason a person chooses one hope over another.', 'People can say why. A full account of every motive is not available.')
    ]
  };

  function focusLevel(n) {
    var w = chunk(FOCUS_WORLDS, 6, n);
    var within = (n - 1) % 6;
    var base = { aurora: 3, forest: 4, ocean: 6, nebula: 8, summit: 10 }[w.id];
    var len = Math.min(12, base + Math.floor(within / 2));
    var reverse = (w.id === 'nebula' || w.id === 'summit') && within >= 4;
    return {
      n: n, world: w, len: len, reverse: reverse,
      flash: Math.max(240, 520 - FOCUS_WORLDS.indexOf(w) * 50 - within * 10),
      gap: Math.max(240, 420 - FOCUS_WORLDS.indexOf(w) * 30),
      label: 'Sequence of ' + len + (reverse ? ', then play it backwards' : '')
    };
  }

  function nebulaLevel(n) {
    var w = chunk(NEBULA_WORLDS, 6, n);
    var within = (n - 1) % 6;
    var types = { count: 'add', take: 'subtract', times: 'multiply', hunt: 'pattern', rules: 'sequence' };
    return {
      n: n, world: w, type: types[w.id],
      span: 6 + within * 2 + NEBULA_WORLDS.indexOf(w),
      free: w.id === 'hunt' || w.id === 'rules',
      label: w.name + ' · one calm sum'
    };
  }

  function patternLevel(n) {
    var w = chunk(PATTERN_WORLDS, 6, n);
    var types = { spiral: 'repeat', ring: 'shift', cluster: 'grow', field: 'rotate', edge: 'fade' };
    var within = (n - 1) % 6;
    return {
      n: n, world: w, type: types[w.id], extra: within >= 3,
      label: w.name + ' · ' + types[w.id]
    };
  }

  function oceanLevel(n) {
    var w = chunk(OCEAN_WORLDS, 6, n);
    var within = (n - 1) % 6;
    var pool = OCEAN_POOLS[w.id];
    var count = OCEAN_PAIRS[w.id];
    return {
      n: n, world: w, pairs: count,
      cards: take(pool, count, within),
      label: w.name + ' · ' + count + ' pairs'
    };
  }

  function rhythmLevel(n) {
    var w = chunk(RHYTHM_WORLDS, 6, n);
    var within = (n - 1) % 6;
    var index = RHYTHM_WORLDS.indexOf(w);
    var pads = [4, 4, 5, 6, 8][index];
    var len = Math.min(8, [3, 4, 5, 6, 7][index] + Math.floor(within / 2));
    return {
      n: n, world: w, pads: pads, len: len,
      gap: Math.max(420, 720 - index * 50),
      label: w.name + ' · ' + len + ' notes'
    };
  }

  var SHED_TABLES = [
    { difficulty: 'easy', opponents: ['Pip', 'Max', 'Mia'], characters: ['pip', 'max', 'mia'] },
    { difficulty: 'fair', opponents: ['Ollie', 'Zara', 'Pip'], characters: ['ollie', 'zara', 'pip'] },
    { difficulty: 'fair', opponents: ['Zara', 'Bruno', 'Max'], characters: ['zara', 'bruno', 'max'] },
    { difficulty: 'sharp', opponents: ['Blinky', 'Bruno', 'Nova'], characters: ['blinky', 'bruno', 'nova'] }
  ];

  function shedLevel(n) {
    var w = chunk(SHED_WORLDS, 5, n);
    var table = SHED_TABLES[SHED_WORLDS.indexOf(w)];
    return {
      n: n, world: w, difficulty: table.difficulty,
      opponents: table.opponents.slice(),
      characters: table.characters.slice(),
      label: w.name + ' · ' + table.opponents.join(', ')
    };
  }

  var NIGHT_SEATS = [
    [{ id: 'ollie', style: 'sharp' }, { id: 'pip', style: 'easy' }, { id: 'mia', style: 'fair' }],
    [{ id: 'mia', style: 'fair' }, { id: 'zara', style: 'easy' }, { id: 'max', style: 'fair' }],
    [{ id: 'ollie', style: 'sharp' }, { id: 'nova', style: 'fair' }, { id: 'max', style: 'easy' }],
    [{ id: 'blinky', style: 'sharp' }, { id: 'bruno', style: 'fair' }, { id: 'zara', style: 'easy' }],
    [{ id: 'bruno', style: 'sharp' }, { id: 'blinky', style: 'sharp' }, { id: 'nova', style: 'fair' }]
  ];

  function nightLevel(n) {
    var w = NIGHT_WORLDS[Math.min(NIGHT_WORLDS.length, Math.max(1, n)) - 1];
    var seats = NIGHT_SEATS[NIGHT_WORLDS.indexOf(w)].map(function (s) {
      var g = guide(s.id);
      return { id: s.id, style: s.style, name: g.name.split(' ')[0] };
    });
    return {
      n: n, world: w, seats: seats,
      label: w.name + ' · ' + seats.map(function (s) { return s.name; }).join(', ') + ' · play chips'
    };
  }

  function connectLevel(n) {
    var w = n <= 6 ? CONNECT_WORLDS[0] : CONNECT_WORLDS[1];
    return { n: n, world: w, label: 'Constellation ' + n + ' of 12' };
  }

  function truthLevel(n) {
    var w = TRUTH_WORLDS[Math.min(TRUTH_WORLDS.length, Math.max(1, n)) - 1];
    var key = w.id;
    return {
      n: n, world: w, pack: key,
      statements: TRUTH_PACKS[key],
      label: w.name + ' · 10 statements · ' + w.guideName
    };
  }

  function solWorld(n) {
    var i;
    for (i = 0; i < SOL_WORLDS.length; i += 1) {
      if (n >= SOL_WORLDS[i].from && n <= SOL_WORLDS[i].to) return SOL_WORLDS[i];
    }
    return SOL_WORLDS[0];
  }

  function solLevel(n) {
    var w = solWorld(n);
    var mode = SOL_MODES[(n - 1) % SOL_MODES.length];
    return {
      n: n, world: w, mode: mode.id, modeName: mode.name,
      label: mode.name + ' · win the deal'
    };
  }

  var SCENE = {
    ocean: '/assets/games/worlds/ocean.svg',
    shores: '/assets/games/worlds/shores.svg',
    nebula: '/assets/games/worlds/nebula.svg',
    summit: '/assets/games/worlds/summit.svg',
    sanctuary: '/assets/games/worlds/summit.svg',
    moon: '/assets/games/worlds/moon.svg',
    starlight: '/assets/games/worlds/moon.svg',
    asteroid: '/assets/games/worlds/asteroid.svg',
    solar: '/assets/games/worlds/solar.svg',
    chime: '/assets/games/worlds/summit.svg',
    current: '/assets/games/worlds/nebula.svg',
    silver: '/assets/games/worlds/summit.svg',
    harbour: '/assets/games/worlds/ocean.svg',
    waves: '/assets/games/worlds/ocean.svg',
    shallows: '/assets/games/worlds/shores.svg',
    reef: '/assets/games/worlds/ocean.svg',
    deep: '/assets/games/worlds/ocean.svg',
    abyss: '/assets/games/worlds/nebula.svg',
    trench: '/assets/games/worlds/ocean.svg',
    count: '/assets/games/worlds/nebula.svg',
    take: '/assets/games/worlds/shores.svg',
    times: '/assets/games/worlds/nebula.svg',
    hunt: '/assets/games/worlds/summit.svg',
    rules: '/assets/games/worlds/solar.svg',
    spiral: '/assets/games/worlds/nebula.svg',
    ring: '/assets/games/worlds/moon.svg',
    cluster: '/assets/games/worlds/asteroid.svg',
    field: '/assets/games/worlds/nebula.svg',
    edge: '/assets/games/worlds/summit.svg',
    'lantern-sky': '/assets/games/worlds/aurora-lakes-v2.webp',
    'high-sky': '/assets/games/worlds/nebula.svg'
  };
  [FOCUS_WORLDS, NEBULA_WORLDS, PATTERN_WORLDS, OCEAN_WORLDS, RHYTHM_WORLDS, SHED_WORLDS, NIGHT_WORLDS, CONNECT_WORLDS, SOL_WORLDS, TRUTH_WORLDS].forEach(function (list) {
    list.forEach(function (item) {
      if (!item.art) item.art = SCENE[item.id] || '/assets/games/worlds/nebula.svg';
    });
  });

  var CATALOGS = {
    'cosmic-focus': { legacyKey: 'cosmicFocus', total: 30, level: focusLevel },
    'number-nebula': { legacyKey: 'numberNebula', total: 30, level: nebulaLevel },
    'pattern-galaxy': { legacyKey: 'patternGalaxy', total: 30, level: patternLevel },
    'memory-ocean': { legacyKey: 'memoryOcean', total: 30, level: oceanLevel },
    'rhythm-resonance': { legacyKey: 'rhythmResonance', total: 30, level: rhythmLevel },
    shed: { legacyKey: null, total: 20, level: shedLevel },
    'cosmic-connect': { legacyKey: null, total: 12, level: connectLevel },
    'truth-tag': { legacyKey: null, total: 6, level: truthLevel },
    solitaire: { legacyKey: null, total: 70, level: solLevel },
    'night-table': { legacyKey: null, total: 5, level: nightLevel }
  };

  function keyFor(id) { return 'ps-campaign-v1-' + id; }

  function readLegacyLvl(storage, legacyKey) {
    if (!legacyKey) return null;
    try {
      var raw = storage.getItem(legacyKey);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var lvl = Math.floor(Number(data && data.lvl));
      return lvl > 0 ? lvl : null;
    } catch (e) {
      return null;
    }
  }

  function fresh(total, legacyLvl) {
    var frontier = 1;
    var cleared = [];
    var migratedFrom = null;
    if (legacyLvl) {
      migratedFrom = legacyLvl;
      frontier = Math.min(total, legacyLvl);
      var i;
      var upto = legacyLvl > total ? total : frontier - 1;
      for (i = 1; i <= upto; i += 1) cleared.push(i);
      if (legacyLvl > total) frontier = total;
    }
    return { v: 1, playing: frontier, frontier: frontier, cleared: cleared, migratedFrom: migratedFrom };
  }

  function sanitize(total, data) {
    var cleared = [];
    var seen = {};
    (Array.isArray(data.cleared) ? data.cleared : []).forEach(function (n) {
      n = Math.floor(Number(n));
      if (n >= 1 && n <= total && !seen[n]) { seen[n] = true; cleared.push(n); }
    });
    cleared.sort(function (a, b) { return a - b; });
    var frontier = Math.floor(Number(data.frontier)) || 1;
    if (frontier < 1) frontier = 1;
    if (frontier > total) frontier = total;
    var playing = Math.floor(Number(data.playing)) || frontier;
    if (playing < 1) playing = 1;
    if (playing > frontier) playing = frontier;
    return {
      v: 1,
      playing: playing,
      frontier: frontier,
      cleared: cleared,
      migratedFrom: data.migratedFrom == null ? null : data.migratedFrom
    };
  }

  function bumpLegacy(storage, legacyKey, frontier) {
    if (!legacyKey) return;
    try {
      var data = {};
      var raw = storage.getItem(legacyKey);
      if (raw) data = JSON.parse(raw) || {};
      if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
      var prev = Math.floor(Number(data.lvl)) || 1;
      data.lvl = Math.max(prev, frontier);
      data.ts = Date.now();
      storage.setItem(legacyKey, JSON.stringify(data));
    } catch (e) { /* keep the old key if it cannot be read */ }
  }

  function open(id, storage) {
    var cat = CATALOGS[id];
    if (!cat) throw new Error('Unknown campaign ' + id);
    storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!storage) throw new Error('No storage');
    var storeKey = keyFor(id);
    var state;
    try {
      var raw = storage.getItem(storeKey);
      state = raw ? sanitize(cat.total, JSON.parse(raw)) : fresh(cat.total, readLegacyLvl(storage, cat.legacyKey));
    } catch (e) {
      state = fresh(cat.total, readLegacyLvl(storage, cat.legacyKey));
    }
    var listeners = [];
    var host = null;

    function persist() {
      try { storage.setItem(storeKey, JSON.stringify(state)); } catch (e) { /* private mode */ }
    }
    persist();

    function render() {
      if (!host) return;
      host.innerHTML = '';
      var spec = cat.level(state.playing);
      var section = document.createElement('section');
      section.className = 'ps-camp';
      section.style.setProperty('--ps-camp', spec.world.accent || '#e879f9');
      section.setAttribute('aria-label', 'Level path');

      var guideRow = document.createElement('div');
      guideRow.className = 'ps-camp-guide';
      var img = document.createElement('img');
      img.src = spec.world.portrait;
      img.width = 64;
      img.height = 64;
      img.alt = spec.world.guideName;
      img.decoding = 'async';
      var copy = document.createElement('div');
      var worldName = document.createElement('p');
      worldName.className = 'ps-camp-world';
      worldName.textContent = spec.world.name;
      var line = document.createElement('p');
      line.className = 'ps-camp-line';
      line.textContent = spec.world.guideName + ' — ' + spec.world.line;
      var detail = document.createElement('p');
      detail.className = 'ps-camp-detail';
      detail.textContent = spec.label;
      copy.appendChild(worldName);
      copy.appendChild(line);
      copy.appendChild(detail);
      guideRow.appendChild(img);
      guideRow.appendChild(copy);

      var progress = document.createElement('p');
      progress.className = 'ps-camp-progress';
      progress.setAttribute('aria-live', 'polite');
      var done = state.cleared.length >= cat.total;
      progress.textContent = done
        ? 'All ' + cat.total + ' levels clear. Replay any of them.'
        : 'Level ' + state.playing + ' of ' + cat.total + ' · ' + state.cleared.length + ' clear';

      var nav = document.createElement('div');
      nav.className = 'ps-camp-nav';
      var prev = document.createElement('button');
      prev.type = 'button';
      prev.textContent = 'Previous';
      prev.disabled = state.playing <= 1;
      prev.addEventListener('click', function () { api.select(state.playing - 1); });
      var label = document.createElement('label');
      label.textContent = 'Level';
      var select = document.createElement('select');
      select.setAttribute('aria-label', 'Choose a level');
      var n;
      for (n = 1; n <= cat.total; n += 1) {
        var opt = document.createElement('option');
        var item = cat.level(n);
        opt.value = String(n);
        opt.textContent = n + '. ' + item.world.name + (n > state.frontier ? ' (locked)' : '');
        opt.disabled = n > state.frontier;
        if (n === state.playing) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', function () { api.select(Number(select.value)); });
      label.appendChild(select);
      var next = document.createElement('button');
      next.type = 'button';
      next.textContent = 'Next';
      next.disabled = state.playing >= state.frontier;
      next.addEventListener('click', function () { api.select(state.playing + 1); });
      nav.appendChild(prev);
      nav.appendChild(label);
      nav.appendChild(next);

      section.appendChild(guideRow);
      section.appendChild(progress);
      section.appendChild(nav);
      // Level grid: every level at a glance, with a star for each one
      // cleared, a lock for levels not reached yet, and the level you are
      // on highlighted. Same unlock rules as the dropdown above it.
      var grid = document.createElement('div');
      grid.className = 'ps-camp-grid';
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', 'Choose a level');
      var n2;
      for (n2 = 1; n2 <= cat.total; n2 += 1) {
        var item = cat.level(n2);
        var done = state.cleared.indexOf(n2) >= 0;
        var locked = n2 > state.frontier;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ps-camp-lvl' + (done ? ' is-done' : '') + (n2 === state.playing ? ' is-now' : '');
        b.disabled = locked;
        b.setAttribute('aria-label', 'Level ' + n2 + ', ' + item.world.name + (done ? ', cleared' : locked ? ', locked' : n2 === state.playing ? ', current level' : ''));
        var num = document.createElement('span');
        num.textContent = String(n2);
        var mark = document.createElement('small');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = done ? '\u2605' : locked ? '\uD83D\uDD12' : n2 === state.playing ? '\u25B6' : '\u00B7';
        b.appendChild(num);
        b.appendChild(mark);
        (function (lvl) { b.addEventListener('click', function () { api.select(lvl); }); })(n2);
        grid.appendChild(b);
      }
      section.appendChild(grid);
      if (spec.world.art) {
        var art = document.createElement('img');
        art.className = 'ps-camp-art';
        art.src = spec.world.art;
        art.alt = '';
        art.width = 640;
        art.height = 180;
        section.appendChild(art);
      }
      host.appendChild(section);
      ensureStyle();
    }

    function emit() {
      var spec = cat.level(state.playing);
      listeners.forEach(function (fn) { try { fn(spec); } catch (e) { /* a page hook should not break the save */ } });
    }

    var api = {
      id: id,
      total: function () { return cat.total; },
      state: function () {
        return { v: 1, playing: state.playing, frontier: state.frontier, cleared: state.cleared.slice(), migratedFrom: state.migratedFrom };
      },
      playing: function () { return state.playing; },
      spec: function () { return cat.level(state.playing); },
      level: function (n) { return cat.level(n); },
      select: function (n) {
        n = Math.floor(Number(n));
        if (n < 1 || n > state.frontier) return api.spec();
        state.playing = n;
        persist();
        render();
        emit();
        return api.spec();
      },
      complete: function (n) {
        n = Math.floor(Number(n));
        if (!(n >= 1 && n <= cat.total)) n = state.playing;
        if (state.cleared.indexOf(n) < 0) state.cleared.push(n);
        state.cleared.sort(function (a, b) { return a - b; });
        var advanced = false;
        if (n >= state.frontier && state.frontier < cat.total) {
          state.frontier += 1;
          state.playing = state.frontier;
          advanced = true;
        }
        persist();
        bumpLegacy(storage, cat.legacyKey, state.frontier);
        render();
        return { level: n, next: state.playing, advanced: advanced, done: state.cleared.length >= cat.total, matched: true };
      },
      noteWin: function (mode, n) {
        n = Math.floor(Number(n));
        if (!(n >= 1 && n <= cat.total)) n = state.playing;
        var spec = cat.level(n);
        if (spec.mode && mode && spec.mode !== mode) return { matched: false, spec: spec, level: n };
        return api.complete(n);
      },
      syncFromPrefix: function (count) {
        count = Math.max(0, Math.min(cat.total, Math.floor(Number(count)) || 0));
        var i;
        for (i = 1; i <= count; i += 1) {
          if (state.cleared.indexOf(i) < 0) state.cleared.push(i);
        }
        state.cleared.sort(function (a, b) { return a - b; });
        var frontier = count >= cat.total ? cat.total : count + 1;
        if (frontier > state.frontier) state.frontier = frontier;
        if (state.playing > state.frontier) state.playing = state.frontier;
        persist();
        render();
        return api.state();
      },
      onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
      mount: function (el) {
        host = typeof el === 'string' ? document.querySelector(el) : el;
        render();
        return api;
      }
    };
    return api;
  }

  var styled = false;
  function ensureStyle() {
    if (styled || typeof document === 'undefined') return;
    styled = true;
    var style = document.createElement('style');
    style.textContent = [
      '.ps-camp{margin:12px 0;padding:12px;border:1px solid var(--ps-camp,#e879f9);border-radius:16px;background:#0b0f19;color:#e8eef7}',
      '.ps-camp-guide{display:flex;gap:12px;align-items:center}',
      '.ps-camp-guide img{width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid #e879f9;background:#0b0f19}',
      '.ps-camp-world{margin:0;font-weight:800;color:#e879f9}',
      '.ps-camp-line,.ps-camp-detail,.ps-camp-progress{margin:4px 0 0;color:#e8eef7;line-height:1.4}',
      '.ps-camp-nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}',
      '.ps-camp-nav button,.ps-camp-nav select{min-height:48px;min-width:48px;padding:10px 14px;border-radius:12px;border:1px solid #e879f9;background:#0b0f19;color:#e8eef7;font:600 1rem system-ui,sans-serif}',
      '.ps-camp-nav button:disabled{opacity:.45}',
      '.ps-camp-nav label{display:flex;flex-direction:column;gap:4px;font-size:.85rem;color:#e8eef7;flex:1 1 160px}',
      '.ps-camp-art{display:block;width:100%;max-height:80px;object-fit:cover;border-radius:12px;margin-top:10px;border:1px solid #c084fc}',
      '.ps-camp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:8px;margin-top:12px;max-height:112px;overflow-y:auto}',
      '.ps-camp-lvl{min-height:48px;min-width:44px;padding:6px 2px;border-radius:12px;border:1px solid rgba(168,85,247,.45);background:#12101f;color:#e8eef7;font:700 .9rem/1.2 system-ui,sans-serif;cursor:pointer}',
      '.ps-camp-lvl small{display:block;font-size:.68rem;color:#f0abfc;font-weight:600}',
      '.ps-camp-lvl.is-done{border-color:#ec4899;background:linear-gradient(135deg,rgba(168,85,247,.35),rgba(236,72,153,.35))}',
      '.ps-camp-lvl.is-done small{color:#fbcfe8}',
      '.ps-camp-lvl.is-now{border-color:#f0abfc;box-shadow:0 0 0 2px rgba(236,72,153,.55);background:rgba(168,85,247,.3)}',
      '.ps-camp-lvl:disabled{opacity:.45;cursor:not-allowed}',
      '.ps-camp-lvl:focus-visible{outline:3px solid #ec4899;outline-offset:2px}',
      '@media (prefers-reduced-motion:reduce){.ps-camp,.ps-camp *{animation:none!important;transition:none!important}}'
    ].join('');
    document.head.appendChild(style);
  }

  var api = {
    characters: CHARACTERS,
    catalogs: CATALOGS,
    open: open,
    keyFor: keyFor,
    portrait: portrait
  };
  root.PSCampaign = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);

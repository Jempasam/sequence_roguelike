declare name "card-rain-loop";
declare description "a patter of cards, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

flick(u) = ((sfx.noise.white : sfx.filter.bpf(4000, 1.5)) * 3 + sfx.perc.snare(u) * 0.3) * sfx.env.decay(9, u) * sfx.env.attack(0.05, u);

process(t) = (sfx.rand.scatter(12, seed, 0.9, 0.6, flick) * 0.7) * 0.3105 * 1;

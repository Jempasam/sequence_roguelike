declare name "footprints";
declare description "footprints appear one by one: a few muffled steps";
declare duration "1.3";

import("sfx.lib");

step(u) = sfx.noise.pink * sfx.env.attack(0.05, u) * sfx.env.decay(6, u) * 3;

process(t) = (sfx.sequence.every(4, step, t) : sfx.filter.lpf(700, 0.7)) * 2.9996 * sfx.env.fadeio(0.005, 0.1, t);

declare name "dark-eyes";
declare description "eyes open in the dark: a dull breath and two small wet ticks";
declare duration "1.4";

import("sfx.lib");

tk(u) = sfx.impact.tick(1800, 0.2, u) * 0.6 + sfx.impact.wood(700, 0.2, u) * 0.4;

process(t) = ((sfx.noise.brown : sfx.filter.lpf(150, 0.7)) * 5 * sfx.env.fadeio(0.3, 0.5, t) + sfx.sequence.part(0.35, 0.5, tk, t) + sfx.sequence.part(0.55, 0.7, tk, t) * 0.8) * 0.0703 * sfx.env.fadeio(0.005, 0.1, t);

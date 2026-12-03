declare name "blizzard-out";
declare description "the blizzard falls";
declare duration "1.6";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.sweep_lp(1500, 200, 0.7, t)) * 4 * sfx.env.decay(3, t)) * 1.2796 * sfx.env.fadeio(0.005, 0.1, t);

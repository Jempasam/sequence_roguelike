declare name "cave-tremor-out";
declare description "the last stone falls";
declare duration "1.2";

import("sfx.lib");


process(t) = (sfx.impact.stone(110, 0.8, t) * 1.5 + (sfx.noise.pink : sfx.filter.lpf(400, 0.7)) * 2 * sfx.env.decay(4, t)) * 0.5396 * sfx.env.fadeio(0.005, 0.1, t);

declare name "rain-out";
declare description "the last drops of the rain";
declare duration "1.2";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

drop(u) = sfx.water.drop(900, u) * 0.6;

process(t) = (sfx.rand.scatter(8, seed, 0.5, 0.5, drop) * sfx.env.decay(2, t)) * 2.1235 * sfx.env.fadeio(0.005, 0.1, t);

declare name "rain-splashes";
declare description "drops burst on the heads";
declare duration "1";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

drop(u) = sfx.water.drop(700, u);

process(t) = (sfx.rand.scatter(10, seed, 0.9, 0.6, drop)) * 1.208 * sfx.env.fadeio(0.005, 0.1, t);

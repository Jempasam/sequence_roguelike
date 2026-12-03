declare name "embers";
declare description "embers rise: crackles";
declare duration "1.5";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

pop(u) = sfx.fire.pop(3200, 0.6, u);

process(t) = (sfx.fire.ember(t) * 1.2 + sfx.rand.scatter(8, seed, 0.6, 0.5, pop) * 0.6) * 0.927 * sfx.env.fadeio(0.005, 0.1, t);

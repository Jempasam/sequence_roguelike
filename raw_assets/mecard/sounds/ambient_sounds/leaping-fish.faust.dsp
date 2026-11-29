declare name "leaping-fish";
declare description "fish jump: a plop and drops";
declare duration "1.1";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

dr(u) = sfx.water.drop(900, u);

process(t) = (sfx.water.splash_big(t) * 0.5 + sfx.rand.scatter(8, seed, 0.9, 0.7, dr) * 0.6) * 1.8495 * sfx.env.fadeio(0.005, 0.1, t);

declare name "hail-out";
declare description "a few last hailstones";
declare duration "1.2";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

ice(u) = sfx.impact.plastic(2500, 0.8, u);

process(t) = (sfx.rand.scatter(10, seed, 0.6, 0.7, ice) * sfx.env.decay(2, t) * 0.7) * 0.9163 * sfx.env.fadeio(0.005, 0.1, t);

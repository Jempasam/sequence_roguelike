declare name "giant-bubbles-loop";
declare description "a slow boil, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

big(u) = sfx.water.bubble(120, u) * 2;

process(t) = (sfx.water.bubbling(8, seed, t) * 0.5 + sfx.rand.scatter(3, seed, 0.9, 0.6, big) * 0.8) * 0.5985 * 1;

declare name "fireflies";
declare description "fireflies go out: tiny soft chimes";
declare duration "1.6";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

chime(u) = sfx.inst.bell(sfx.rand.pick(seed + sfx.rand.slot(5), 3, 2600, 3400), u);

process(t) = (sfx.rand.scatter(5, seed, 0.8, 0.9, chime) * 0.5 : sfx.fx.reverb(0.85, 0.3)) * 2.0514 * sfx.env.fadeio(0.005, 0.1, t);

declare name "campfire-out";
declare description "the fire dies";
declare duration "1.5";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

pop(u) = sfx.fire.pop(2600, 0.5, u);

process(t) = (sfx.fire.red(300) * sfx.env.decay(3, t) * 3 + sfx.rand.scatter(6, seed, 0.4, 0.5, pop) * sfx.env.decay(2, t)) * 0.9933 * sfx.env.fadeio(0.005, 0.1, t);

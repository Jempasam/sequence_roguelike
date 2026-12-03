declare name "fire-rain-loop";
declare description "burning drops, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

spark(u) = os.osc(sfx.env.sweep(3000, 800, u)) * sfx.env.ad(0.3, u) * 0.3 + sfx.fire.pop(2800, 0.7, u) * 0.4;

process(t) = (sfx.rand.scatter(7, seed, 0.9, 0.7, spark)) * 1.4861 * 1;

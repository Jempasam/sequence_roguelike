declare name "witch-flight-loop";
declare description "the whistle of a broom, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

spark(u) = sfx.retro.blip(u);

process(t) = ((sfx.noise.pink : sfx.filter.bpf(1200, 2)) * 6 * (0.6 + 0.4 * os.osc(1)) + sfx.rand.scatter(6, seed, 0.5, 0.5, spark) * 0.3) * 0.789 * 1;

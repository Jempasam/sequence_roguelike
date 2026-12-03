declare name "boat-fisher-loop";
declare description "lapping water, a creak and a line, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

creak(u) = sfx.mech.creak(u);
dr(u) = sfx.water.drop(600, u);

process(t) = ((sfx.noise.pink : sfx.filter.lpf(900, 0.7)) * 3 * (0.5 + 0.5 * os.osc(0.5)) + sfx.sequence.part(0.4, 0.8, creak, t) * 0.2 + sfx.rand.scatter(2, seed, 0.5, 0.5, dr) * 0.6) * 1.167 * 1;

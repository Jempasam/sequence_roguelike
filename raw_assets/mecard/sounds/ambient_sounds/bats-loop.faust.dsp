declare name "bats-loop";
declare description "a few small rustles, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

rus(u) = ((sfx.noise.white : sfx.filter.hpf(3000, 0.7)) * 0.6 + os.osc(5500) * 0.3) * sfx.env.decay(8, u) * sfx.env.attack(0.1, u);

process(t) = (sfx.rand.scatter(8, seed, 0.8, 0.6, rus) * 0.6) * 1.7663 * 1;

declare name "lava-geyser";
declare description "lava jets out three times and falls back";
declare duration "2.5";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

burst(u) = sfx.fire.roar(u) * 3 * sfx.env.ad(0.3, u);

process(t) = ((sfx.fire.lava(4, seed, t) * 0.5 + sfx.sequence.seq3(burst, burst, burst, t)) : sfx.filter.lpf(900, 0.7)) * 0.382 * sfx.env.fadeio(0.005, 0.1, t);

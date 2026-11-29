declare name "sky-lanterns-loop";
declare description "a low flame and a soft breath, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (sfx.fire.flame(4, seed, t) * 0.35 + (sfx.noise.pink : sfx.filter.lpf(600, 0.7)) * 1.5 * (0.7 + 0.3 * os.osc(0.3333))) * 1.6675 * 1;

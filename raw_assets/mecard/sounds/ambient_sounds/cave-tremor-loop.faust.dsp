declare name "cave-tremor-loop";
declare description "a rumble of the vault, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (((sfx.noise.rumble(150) * 4 * (0.7 + 0.3 * os.osc(0.6667))) + sfx.impact.roll_hits(3, seed, 0.4, sfx.impact.stone, 100, t) * 0.5) : sfx.fx.dcblock) * 0.1114 * 1;

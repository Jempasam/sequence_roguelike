declare name "dragon-shadow-loop";
declare description "the wind in the wake of a dragon, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(500, 0.7)) * 5 * (0.6 + 0.4 * os.osc(0.6667))) * 1.7663 * 1;

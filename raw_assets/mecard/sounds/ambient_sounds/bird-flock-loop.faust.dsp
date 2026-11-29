declare name "bird-flock-loop";
declare description "wingbeats and chirping, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = (sfx.life.birds(6, seed, 2500, 4200, t) * 0.9 + (sfx.noise.white : sfx.filter.bpf(2000, 1)) * (os.osc(8) * 0.5 + 0.5) * 0.15) * 1.6868 * 1;

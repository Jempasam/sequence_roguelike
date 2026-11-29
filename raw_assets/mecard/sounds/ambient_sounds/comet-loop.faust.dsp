declare name "comet-loop";
declare description "a soft breath that passes, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(1200, 1.5)) * 5 * (0.6 + 0.4 * os.osc(0.3333))) * 0.9933 * 1;

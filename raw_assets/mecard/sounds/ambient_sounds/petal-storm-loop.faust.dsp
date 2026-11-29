declare name "petal-storm-loop";
declare description "a whirling wind with a held far note, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(700, 0.8)) * 5 * (0.6 + 0.4 * os.osc(0.6667)) + os.osc(587) * 0.08 * (0.7 + 0.3 * os.osc(0.3333))) * 1.4691 * 1;

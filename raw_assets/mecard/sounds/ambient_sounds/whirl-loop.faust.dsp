declare name "whirl-loop";
declare description "a whirl of dust, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(900, 1.5)) * 5 * (0.6 + 0.4 * os.osc(1.5))) * 1.1536 * 1;

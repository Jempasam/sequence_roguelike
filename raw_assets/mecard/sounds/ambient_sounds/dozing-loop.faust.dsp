declare name "dozing-loop";
declare description "a soft snore, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.brown : sfx.filter.lpf(250, 0.7)) * 4 * (0.5 + 0.5 * os.osc(0.6667))) * 0.0728 * 1;

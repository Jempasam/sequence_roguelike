declare name "eclipse-loop";
declare description "a dull low hum, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = (((os.osc(48) * 0.9 + sfx.noise.brown * 1.2 : sfx.filter.lpf(150, 0.7)) * (0.8 + 0.2 * os.osc(0.3333))) : sfx.fx.dcblock) * 0.2736 * 1;

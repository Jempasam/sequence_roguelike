declare name "volcano-smoke-loop";
declare description "a far rumble, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = (((sfx.noise.rumble(120) * 3 + os.osc(35) * 0.4) * (0.8 + 0.2 * os.osc(0.3333))) : sfx.fx.dcblock) * 0.1486 * 1;

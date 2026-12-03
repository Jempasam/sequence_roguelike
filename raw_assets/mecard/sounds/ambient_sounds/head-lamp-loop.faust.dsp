declare name "head-lamp-loop";
declare description "a low hum, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.osc.saw(90) : sfx.filter.lpf(300, 0.7) : sfx.fx.tremolo(6, 0.3)) * 2) * 0.2898 * 1;

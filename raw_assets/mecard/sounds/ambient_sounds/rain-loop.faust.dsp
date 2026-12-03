declare name "rain-loop";
declare description "a bed of rain, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = (sfx.weather.rain_rich(0.6, t)) * 0.6715 * 1;

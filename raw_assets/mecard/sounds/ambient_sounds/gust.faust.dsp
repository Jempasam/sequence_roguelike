declare name "gust";
declare description "a gust of wind";
declare duration "2";

import("sfx.lib");


process(t) = ((sfx.weather.gust(t) + (sfx.noise.pink : sfx.filter.sweep_bp(300, 1200, 1, t)) * 0.5) * 0.7) * 1.3869 * sfx.env.fadeio(0.005, 0.1, t);

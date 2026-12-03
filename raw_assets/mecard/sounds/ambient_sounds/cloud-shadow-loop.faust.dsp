declare name "cloud-shadow-loop";
declare description "a low zephyr, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.lpf(300, 0.7)) * 3 * (0.7 + 0.3 * os.osc(0.3333))) * 1.5742 * 1;

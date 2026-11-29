declare name "blizzard-loop";
declare description "a howling wind, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = (sfx.weather.howl(420, t) * 0.5 + (sfx.noise.pink : sfx.filter.bpf(500, 0.5)) * 6 * (0.7 + 0.3 * os.osc(0.3333))) * 1.2944 * 1;

declare name "steam-vent-loop";
declare description "steam hissing, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");


process(t) = (sfx.fire.sizzle(t) * 0.6 + (sfx.noise.white : sfx.filter.bpf(5000, 1)) * 0.2) * 0.789 * 1;

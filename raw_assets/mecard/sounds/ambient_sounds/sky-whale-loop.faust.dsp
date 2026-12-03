declare name "sky-whale-loop";
declare description "a held whale song, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");


process(t) = ((os.osc(sfx.osc.vibrato(150, 0.03, 0.5)) * 0.5 + os.osc(300) * 0.2) * (0.7 + 0.3 * os.osc(0.5))) * 0.7195 * 1;

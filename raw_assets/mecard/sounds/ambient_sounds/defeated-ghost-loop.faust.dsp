declare name "defeated-ghost-loop";
declare description "a held veiled moan, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.voice.source(220, 0.5) : sfx.filter.formant(450, 800, 2800)) * 0.3 * (0.7 + 0.3 * os.osc(0.5))) * 0.454 * 1;

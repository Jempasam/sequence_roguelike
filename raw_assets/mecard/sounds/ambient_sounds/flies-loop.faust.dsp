declare name "flies-loop";
declare description "a buzz that zigzags, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");


process(t) = (((os.osc(sfx.osc.vibrato(180, 0.2, 9)) + sfx.osc.saw(sfx.osc.vibrato(200, 0.15, 13)) * 0.5) : sfx.filter.bpf(900, 1)) * 0.8) * 0.8357 * 1;

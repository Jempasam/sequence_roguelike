declare name "chimney-smoke-loop";
declare description "a breath of factory, to loop";
declare duration "3";
declare fade "0";

import("sfx.lib");


process(t) = ((sfx.mech.engine(55, t) : sfx.filter.lpf(500, 0.7)) * 0.5 + (sfx.noise.white : sfx.filter.bpf(3000, 1)) * 0.3 * (0.6 + 0.4 * os.osc(0.3333))) * 1.0282 * 1;

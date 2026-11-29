declare name "boat-loop";
declare description "lapping water and a creak, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");

creak(u) = sfx.mech.creak(u);

process(t) = ((sfx.noise.pink : sfx.filter.lpf(900, 0.7)) * 3 * (0.5 + 0.5 * os.osc(0.5)) + sfx.sequence.part(0.4, 0.8, creak, t) * 0.2) * 1.3554 * 1;

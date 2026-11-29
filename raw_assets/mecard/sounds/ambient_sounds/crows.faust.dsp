declare name "crows";
declare description "crows: three rough caws";
declare duration "1.6";

import("sfx.lib");

caw(f, u) = sfx.voice.grunt(f * 2.5, u) : sfx.filter.bpf(900, 0.7);

process(t) = (sfx.sequence.seq3(caw(140), caw(120), caw(150), t) : sfx.fx.drive(1.5)) * 1.1017 * sfx.env.fadeio(0.005, 0.1, t);

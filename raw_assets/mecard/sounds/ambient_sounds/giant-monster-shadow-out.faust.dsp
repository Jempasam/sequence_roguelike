declare name "giant-monster-shadow-out";
declare description "the last heavy step and a fall of dust";
declare duration "1.5";

import("sfx.lib");

tread(u) = sfx.perc.thud(u) * 1.2 + sfx.impact.stone(70, 0.3, u) * 0.8 + sfx.perc.boom(u) * 0.4;
dust(u) = sfx.noise.crackle(0.03) : sfx.filter.bpf(1000, 1) : *(sfx.env.decay(4, u) * 2);

process(t) = (sfx.sequence.seqw2(2, tread, 3, dust, t) : sfx.fx.reverb(0.8, 0.25)) * 0.4809 * sfx.env.fadeio(0.005, 0.1, t);

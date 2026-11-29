declare name "weary-sweat-loop";
declare description "panting, to loop";
declare duration "2.4";
declare fade "0";

import("sfx.lib");

pant(u) = (sfx.noise.pink : sfx.filter.bpf(1500, 1)) * 6 * sfx.env.fadeio(0.3, 0.5, u);

process(t) = (sfx.sequence.seq3(pant, pant, pant, t)) * 1.2649 * 1;

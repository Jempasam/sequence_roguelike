declare name "mine-cart-loop";
declare description "a cart rattling on its rails, to loop";
declare duration "2.4";
declare fade "0";

import("sfx.lib");

clack(u) = sfx.impact.metal(300, 0.6, u) * 0.3 + sfx.mech.click(u) * 0.4;

process(t) = (sfx.sequence.every(8, clack, t) + (sfx.noise.pink : sfx.filter.bpf(300, 1)) * 1.5) * 0.3606 * 1;

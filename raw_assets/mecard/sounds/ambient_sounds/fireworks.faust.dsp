declare name "fireworks";
declare description "a rocket goes up and bursts into colors";
declare duration "2.2";

import("sfx.lib");

rocket(u) = os.osc(sfx.env.sweep(400, 2000, u)) * sfx.env.attack(0.1, u) * 0.3;
pop(u) = sfx.perc.clap(u);
crackle(u) = (sfx.noise.crackle(0.05) : sfx.filter.bpf(3000, 1)) * 3 * sfx.env.decay(4, u);

process(t) = (sfx.sequence.seqw3(3, rocket, 1, pop, 4, crackle, t)) * 0.5522 * sfx.env.fadeio(0.005, 0.1, t);

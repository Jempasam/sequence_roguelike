declare name "bat-cloud-loop";
declare description "quick high flutters, to loop";
declare duration "2";
declare fade "0";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);

flit(u) = os.osc(sfx.env.sweep(7000, 5000, u)) * sfx.env.decay(6, u) * sfx.env.attack(0.1, u);

process(t) = (sfx.rand.scatter(14, seed, 0.8, 0.8, flit) * 0.6 + (sfx.noise.white : sfx.filter.hpf(4000, 0.7)) * (os.osc(25) * 0.5 + 0.5) * 0.04) * 1.4357 * 1;

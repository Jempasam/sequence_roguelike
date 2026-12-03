declare name "curious-butterfly";
declare description "a butterfly circles a unit: a short flutter";
declare duration "0.8";

import("sfx.lib");


process(t) = ((sfx.noise.pink : sfx.filter.bpf(2500, 1)) * 5 * (os.osc(12) * 0.5 + 0.5) * sfx.env.fadeio(0.3, 0.5, t) * 0.8) * 2.3554 * sfx.env.fadeio(0.005, 0.1, t);

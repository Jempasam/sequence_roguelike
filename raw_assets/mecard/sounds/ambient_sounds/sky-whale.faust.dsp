declare name "sky-whale";
declare description "an immense whale: a long gliding song";
declare duration "3.5";

import("sfx.lib");


process(t) = ((os.osc(sfx.env.sweep(90, 220, sfx.env.curve(-1, t))) * 0.5 + os.osc(sfx.osc.vibrato(sfx.env.sweep(180, 440, t), 0.02, 5)) * 0.15) * sfx.env.fadeio(0.35, 0.5, t) : sfx.fx.reverb(0.95, 0.4)) * 0.1611 * sfx.env.fadeio(0.005, 0.1, t);

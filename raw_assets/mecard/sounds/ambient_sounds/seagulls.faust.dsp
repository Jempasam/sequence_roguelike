declare name "seagulls";
declare description "seagulls over the harbor: two calls";
declare duration "1.6";

import("sfx.lib");

call(u) = os.osc(sfx.osc.vibrato(sfx.env.sweep(1700, 950, u), 0.03, 22)) * sfx.env.ad(0.2, u) * 0.6;
call2(u) = os.osc(sfx.osc.vibrato(sfx.env.sweep(1900, 1100, u), 0.03, 25)) * sfx.env.ad(0.2, u) * 0.5;

process(t) = (sfx.sequence.seq2(call, call2, t) : sfx.fx.reverb(0.6, 0.2)) * 0.5334 * sfx.env.fadeio(0.005, 0.1, t);

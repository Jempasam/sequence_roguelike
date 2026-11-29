declare name "witch-flight";
declare description "a witch on her broom: a cackle";
declare duration "1.1";

import("sfx.lib");


process(t) = (sfx.voice.word_haha(330, t) * 0.8) * 1.1274 * sfx.env.fadeio(0.005, 0.1, t);

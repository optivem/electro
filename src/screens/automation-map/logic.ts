// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
/** Priority of a process: impact minus effort (each scored 1 to 10). */
export const priority = (impact: number, effort: number) => impact - effort;

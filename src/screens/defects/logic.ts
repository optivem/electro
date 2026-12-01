// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
/** A defect can be reported as closed only with a photo of the fixed work. */
export const canClose = (photos: number) => photos > 0;

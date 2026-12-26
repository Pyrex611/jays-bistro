/** 0 = logo + name, 1 = welcome text, 2 = leaving to the menu. */
export const nextIntroStage = (stage) => (stage === 0 ? 1 : 2);

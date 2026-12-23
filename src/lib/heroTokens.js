import tokenData from "../data/heroTokens.json" with { type: "json" };

/** Does this hero have tokens to show (see src/data/heroTokens.json)? */
export const hasTokens = (slug) => Boolean(tokenData[slug]?.tokens?.length);

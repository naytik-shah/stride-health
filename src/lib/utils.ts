import { createCn } from "cn/config";

/** Joins class names. The later one wins. Knows our own text sizes from theme.css, so they are not mistaken for colours. */
export const cn = createCn({
  extend: { classGroups: {
    "font-size": [{ text: ["small", "body", "title", "head", "number", "giant"] }],
    rounded: [{ rounded: ["corner", "corner-big", "corner-plate"] }],
  } },
});

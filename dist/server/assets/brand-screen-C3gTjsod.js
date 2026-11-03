import { jsx, jsxs } from "react/jsx-runtime";
//#region src/components/brand-screen.tsx
function BrandScreen({ message }) {
	return /* @__PURE__ */ jsxs("div", {
		className: "bg-bg px-6 pt-16 pb-10",
		children: [/* @__PURE__ */ jsx("p", {
			className: "font-display text-5xl text-fg",
			children: "RadiusMeet"
		}), /* @__PURE__ */ jsx("p", {
			className: "mt-2 max-w-xs text-muted",
			children: message ?? "Meet in text. Meet on video. Free to start."
		})]
	});
}
//#endregion
export { BrandScreen as t };

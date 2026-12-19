import { v as cn } from "./app-gate-tzkr4QkR.js";
import { jsx } from "react/jsx-runtime";
//#region src/components/portrait.tsx
function Portrait({ name, photo, hue, className, hideInitial }) {
	if (photo) return /* @__PURE__ */ jsx("img", {
		src: photo,
		alt: "",
		className: cn("h-full w-full object-cover", className)
	});
	const h = hue ?? name.charCodeAt(0) * 17 % 360;
	const initial = name.slice(0, 1).toUpperCase();
	return /* @__PURE__ */ jsx("div", {
		className: cn("grid h-full w-full place-items-center", className),
		style: { background: `radial-gradient(circle at 30% 20%, hsl(${h} 45% 42%), hsl(${h} 40% 16%))` },
		children: hideInitial ? null : /* @__PURE__ */ jsx("span", {
			className: "font-display text-5xl text-primary-fg/90",
			children: initial
		})
	});
}
//#endregion
export { Portrait as t };

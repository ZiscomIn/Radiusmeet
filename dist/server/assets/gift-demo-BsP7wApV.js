import { a as Route } from "./router-BU_9nqRH.js";
import { i as prefetchGift3D, n as Gift3DPopup, r as gift3dThumbUrl, t as GIFT_3D_IDS } from "./gift-3d-Cpdz-eB5.js";
import { useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
//#region src/routes/gift-demo.tsx?tsr-split=component
function GiftDemo() {
	const search = Route.useSearch();
	const initial = GIFT_3D_IDS.includes(search.gift ?? "") ? search.gift : null;
	const [playing, setPlaying] = useState(initial ? {
		id: initial,
		n: 0
	} : null);
	const ms = search.ms && search.ms > 0 ? search.ms : 6e3;
	return /* @__PURE__ */ jsxs("main", {
		className: "mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-5",
		children: [
			/* @__PURE__ */ jsx("h1", {
				className: "text-xl font-semibold",
				children: "3D gift demo"
			}),
			/* @__PURE__ */ jsx("div", {
				className: "grid grid-cols-2 gap-3",
				onPointerEnter: () => prefetchGift3D(),
				children: GIFT_3D_IDS.map((id) => /* @__PURE__ */ jsxs("button", {
					type: "button",
					"data-testid": `gift-demo-${id}`,
					className: "flex flex-col items-center gap-2 rounded-2xl border border-border p-3 text-sm",
					onClick: () => setPlaying((p) => ({
						id,
						n: (p?.n ?? 0) + 1
					})),
					children: [/* @__PURE__ */ jsx("img", {
						src: gift3dThumbUrl(id),
						alt: "",
						className: "h-24 w-24 rounded-xl object-cover"
					}), id]
				}, id))
			}),
			playing && /* @__PURE__ */ jsx(Gift3DPopup, {
				id: playing.id,
				durationMs: ms,
				onDone: () => setPlaying(null)
			}, `${playing.id}-${playing.n}`)
		]
	});
}
//#endregion
export { GiftDemo as component };
